import express from "express";
import cors from "cors";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import * as OTPAuth from "otpauth";
import { pool, initializeDatabase } from "./db.js";
import { requireAdmin } from "./middleware/auth.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const jwtSecret = process.env.JWT_SECRET || "dev-only-change-jwt-secret";
const emailRecoveryStore = new Map();

const allowedOrigins = (
  process.env.CLIENT_URL ||
  "https://evp.aaryansgroup.org,https://aaryans-digital-portal.vercel.app,http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Place CORS and JSON body parser right here — after allowedOrigins and before your routes
app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (such as curl, health checks, or server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
  }),
);
app.use(express.json());

// ... helper functions and API routes come after this ...

const mailTransporter =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
    ? nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 465),
        secure: process.env.SMTP_SECURE !== "false",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })
    : null;

function buildTotpInstance(username, base32Secret) {
  return new OTPAuth.TOTP({
    issuer: "Aaryans Group",
    label: username,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(base32Secret),
  });
}

function hashRecoveryCode(adminId, code) {
  return crypto
    .createHmac("sha256", jwtSecret)
    .update(`${adminId}:${code}`)
    .digest("hex");
}

function verifyPendingAdminToken(pendingToken) {
  const decoded = jwt.verify(pendingToken, jwtSecret, {
    algorithms: ["HS256"],
  });
  if (decoded?.stage !== "totp_pending" || !decoded?.id) {
    throw new Error("Invalid authentication step.");
  }
  return decoded;
}

async function sendRecoveryOtpEmail(recipient, code) {
  const subject = "Admin Login Recovery OTP";
  const text = `Your 6-digit admin recovery code is ${code}. It expires in 10 minutes.`;
  const html = `<p>Your 6-digit admin recovery code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`;

  if (process.env.RESEND_API_KEY) {
    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || "onboarding@resend.dev",
        to: [recipient],
        subject,
        text,
        html,
      }),
    });

    if (!mailRes.ok) {
      const errBody = await mailRes.text();
      throw new Error(`Resend API error (${mailRes.status}): ${errBody}`);
    }
    return;
  }

  if (mailTransporter) {
    await mailTransporter.sendMail({
      from: `"Aaryans Admin Recovery" <${process.env.SMTP_USER}>`,
      to: recipient,
      subject,
      text,
      html,
    });
    return;
  }

  throw new Error("Email recovery is not configured on the server.");
}

async function ensureVenturesSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ventures (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [columns] = await pool.query(
    "SHOW COLUMNS FROM business_cards LIKE 'venture'",
  );
  if (!Array.isArray(columns) || columns.length === 0) {
    await pool.query(
      "ALTER TABLE business_cards ADD COLUMN venture VARCHAR(120) NULL",
    );
  }
}

function normalizeSecretCode(rawValue) {
  if (rawValue === undefined || rawValue === null) return "";
  return String(rawValue).replace(/\D/g, "").trim();
}

function hashSecretCode(rawValue) {
  const cleanDigits = normalizeSecretCode(rawValue);
  if (!cleanDigits) return null;
  return crypto
    .createHmac("sha256", jwtSecret)
    .update(`secret_code:${cleanDigits}`)
    .digest("hex");
}

function mapCardRow(row) {
  if (!row) return null;
  const dept = row.department || row.dep || "";
  const storedSecretHash = String(row.secret_code || "").trim();
  return {
    id: row.id,
    fullName: row.full_name,
    title: row.title,
    department: dept,
    dep: dept,
    venture: row.venture || "",
    secretCode: "",
    secret_code: "",
    hasSecretCode: Boolean(storedSecretHash),
    email: row.email || "",
    phone: row.phone || "",
    address: row.address || "",
    bloodGroup: row.blood_group || "",
    emergencyNumber: row.emergency_number || "",
    status: row.status || "approved",
    createdAt: row.created_at,
  };
}

function normalizePhone10(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function normalizeEmail(value) {
  const cleaned = String(value || "")
    .trim()
    .toLowerCase();
  return cleaned || null;
}

async function findDuplicateCard({
  phone,
  email,
  secretCode = "",
  excludeId = null,
}) {
  const cleanPhone = normalizePhone10(phone);
  const cleanEmail = normalizeEmail(email);
  const cleanSecretHash = hashSecretCode(secretCode);

  if (!cleanPhone && !cleanEmail && !cleanSecretHash) {
    return null;
  }

  const [rows] = await pool.query(
    "SELECT id, full_name, phone, email, secret_code, status FROM business_cards",
  );

  for (const row of rows) {
    if (excludeId && String(row.id) === String(excludeId)) {
      continue;
    }

    const rowPhone = normalizePhone10(row.phone);
    const rowEmail = normalizeEmail(row.email);
    const rowSecretHash = String(row.secret_code || "").trim() || null;

    const phoneMatch = Boolean(
      cleanPhone && rowPhone && cleanPhone === rowPhone,
    );
    const emailMatch = Boolean(
      cleanEmail && rowEmail && cleanEmail === rowEmail,
    );
    const secretMatch = Boolean(
      cleanSecretHash && rowSecretHash && cleanSecretHash === rowSecretHash,
    );

    if (secretMatch) {
      return { field: "secret_code", card: row };
    }
    if (phoneMatch && emailMatch) {
      return { field: "both", card: row };
    }
    if (phoneMatch) {
      return { field: "phone", card: row };
    }
    if (emailMatch) {
      return { field: "email", card: row };
    }
  }

  return null;
}

function formatDuplicateMessage(dup) {
  if (!dup) {
    return "Already exist: this email or mobile number is already registered.";
  }
  if (dup.field === "secret_code") {
    return "Already exist: this secret code is already assigned to another card.";
  }
  if (dup.field === "both") {
    return "Already exist: this email and mobile number are already registered.";
  }
  if (dup.field === "phone") {
    return "Already exist: this mobile number is already registered.";
  }
  return "Already exist: this email is already registered.";
}

function getSqlDuplicateMessage(err) {
  const details =
    `${err?.sqlMessage || ""} ${err?.message || ""}`.toLowerCase();
  if (details.includes("secret_code") || details.includes("secret code")) {
    return "Already exist: this secret code is already assigned to another card.";
  }
  if (details.includes("email")) {
    return "Already exist: this email is already registered.";
  }
  if (details.includes("phone")) {
    return "Already exist: this mobile number is already registered.";
  }
  return "Already exist: this email, mobile number, or secret code is already registered.";
}

/* =========================================================
1A. ADMIN LOGIN — STEP 1 (USERNAME + PASSWORD -> QR / OTP)
   ========================================================= */
app.post("/api/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res
        .status(400)
        .json({ message: "Username and password required." });
    }

    const [rows] = await pool.query(
      "SELECT * FROM admins WHERE username = ? LIMIT 1",
      [String(username).trim()],
    );

    const admin = rows[0];
    if (!admin) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    let secretBase32 = admin.totp_secret;
    const needsQrSetup = !secretBase32 || !admin.totp_enabled;

    if (!secretBase32) {
      secretBase32 = new OTPAuth.Secret({ size: 20 }).base32;
      await pool.query(
        "UPDATE admins SET totp_secret = ?, totp_enabled = 0 WHERE id = ?",
        [secretBase32, admin.id],
      );
    }

    const totp = buildTotpInstance(admin.username, secretBase32);
    const pendingToken = jwt.sign(
      { id: admin.id, username: admin.username, stage: "totp_pending" },
      jwtSecret,
      { algorithm: "HS256", expiresIn: "5m" },
    );

    return res.json({
      requiresOtp: true,
      needsQrSetup,
      pendingToken,
      otpauthUrl: needsQrSetup ? totp.toString() : undefined,
      manualKey: needsQrSetup ? secretBase32 : undefined,
      message: needsQrSetup
        ? "Scan the QR code in your authenticator app and enter the 6-digit OTP."
        : "Enter the 6-digit OTP from your authenticator app.",
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Server error during login." });
  }
});

/* =========================================================
1B-1. SEND 6-DIGIT EMAIL RECOVERY OTP (FOR LOST PHONE / 2FA)
   ========================================================= */
app.post("/api/admin/send-recovery-otp", async (req, res) => {
  try {
    const { pendingToken } = req.body || {};
    if (!pendingToken) {
      return res.status(400).json({ message: "Login session token required." });
    }

    let decoded;
    try {
      decoded = verifyPendingAdminToken(pendingToken);
    } catch {
      return res
        .status(401)
        .json({ message: "Login step timed out. Please sign in again." });
    }

    const [rows] = await pool.query(
      "SELECT id, username, recovery_email FROM admins WHERE id = ? LIMIT 1",
      [decoded.id],
    );

    const admin = rows[0];
    if (!admin) {
      return res.status(400).json({ message: "Admin account not found." });
    }

    const recipient =
      (admin.recovery_email && admin.recovery_email.trim()) ||
      process.env.ADMIN_RECOVERY_EMAIL ||
      "";

    if (!recipient) {
      return res.status(400).json({
        message:
          "No recovery email is configured for this admin account. Set one in Admin Settings first.",
      });
    }

    if (!process.env.RESEND_API_KEY && !mailTransporter) {
      return res
        .status(500)
        .json({ message: "Email recovery is not configured on the server." });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    emailRecoveryStore.set(admin.id, {
      codeHash: hashRecoveryCode(admin.id, code),
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    await sendRecoveryOtpEmail(recipient, code);

    return res.json({
      message: "6-digit recovery OTP sent to your recovery email.",
    });
  } catch (err) {
    console.error("Send recovery OTP error:", err);
    return res
      .status(500)
      .json({ message: "Failed to send recovery OTP email." });
  }
});

/* =========================================================
1B-2. ADMIN LOGIN — STEP 2 (VERIFY AUTH OTP OR EMAIL RECOVERY OTP)
   ========================================================= */
app.post("/api/admin/verify-otp", async (req, res) => {
  try {
    const { pendingToken, otp, emailOtp } = req.body || {};

    if (!pendingToken || (!otp && !emailOtp)) {
      return res.status(400).json({
        message: "Enter the 6-digit authenticator OTP or email recovery OTP.",
      });
    }

    let decoded;
    try {
      decoded = verifyPendingAdminToken(pendingToken);
    } catch {
      return res
        .status(401)
        .json({ message: "Login step timed out. Please sign in again." });
    }

    const [rows] = await pool.query(
      "SELECT id, username, totp_secret FROM admins WHERE id = ? LIMIT 1",
      [decoded.id],
    );

    const admin = rows[0];
    if (!admin) {
      return res.status(400).json({ message: "Admin account not found." });
    }

    if (emailOtp) {
      const record = emailRecoveryStore.get(admin.id);
      if (!record) {
        return res
          .status(401)
          .json({ message: "Request a recovery OTP first." });
      }
      if (Date.now() > record.expiresAt) {
        emailRecoveryStore.delete(admin.id);
        return res
          .status(401)
          .json({ message: "Recovery OTP expired. Request a new one." });
      }
      if (record.attempts >= 5) {
        emailRecoveryStore.delete(admin.id);
        return res
          .status(429)
          .json({ message: "Too many invalid attempts. Request a new OTP." });
      }

      const cleanCode = String(emailOtp).replace(/\s+/g, "");
      const expectedHash = hashRecoveryCode(admin.id, cleanCode);
      const actualBuf = Buffer.from(record.codeHash, "hex");
      const expectedBuf = Buffer.from(expectedHash, "hex");
      const isValidEmailOtp =
        actualBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(actualBuf, expectedBuf);

      if (!isValidEmailOtp) {
        record.attempts += 1;
        return res
          .status(401)
          .json({ message: "Invalid 6-digit email recovery OTP." });
      }

      emailRecoveryStore.delete(admin.id);
    } else {
      if (!admin.totp_secret) {
        return res
          .status(400)
          .json({ message: "Authenticator setup missing for this admin." });
      }

      const totp = buildTotpInstance(admin.username, admin.totp_secret);
      const cleanOtp = String(otp).replace(/\s+/g, "");
      const delta = totp.validate({ token: cleanOtp, window: 1 });

      if (delta === null) {
        return res
          .status(401)
          .json({ message: "Invalid or expired 6-digit OTP code." });
      }

      await pool.query("UPDATE admins SET totp_enabled = 1 WHERE id = ?", [
        admin.id,
      ]);
    }

    const token = jwt.sign(
      { id: admin.id, username: admin.username },
      jwtSecret,
      { algorithm: "HS256", expiresIn: "7d" },
    );

    return res.json({
      token,
      admin: { id: admin.id, username: admin.username },
    });
  } catch (err) {
    console.error("OTP verification error:", err);
    return res.status(500).json({ message: "Server error verifying login." });
  }
});

/* =========================================================
2. UPDATE ADMIN CREDENTIALS & RECOVERY EMAIL (Protected)
   ========================================================= */
app.put("/api/admin/credentials", requireAdmin, async (req, res) => {
  try {
    const { username, password, recoveryEmail } = req.body || {};
    const cleanUsername = String(username || "").trim();

    if (!cleanUsername || cleanUsername.length < 4) {
      return res
        .status(400)
        .json({ message: "Username must be at least 4 characters." });
    }

    let cleanRecoveryEmail = null;
    if (recoveryEmail !== undefined) {
      const trimmedEmail = String(recoveryEmail || "").trim();
      if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res
          .status(400)
          .json({ message: "Enter a valid recovery email address." });
      }
      cleanRecoveryEmail = trimmedEmail || null;
    }

    if (password && String(password).length > 0) {
      if (String(password).length < 8) {
        return res
          .status(400)
          .json({ message: "Password must be at least 8 characters." });
      }
      const passwordHash = await bcrypt.hash(password, 10);

      if (recoveryEmail !== undefined) {
        await pool.query(
          "UPDATE admins SET username = ?, password_hash = ?, recovery_email = ? WHERE id = ?",
          [cleanUsername, passwordHash, cleanRecoveryEmail, req.admin.id],
        );
      } else {
        await pool.query(
          "UPDATE admins SET username = ?, password_hash = ? WHERE id = ?",
          [cleanUsername, passwordHash, req.admin.id],
        );
      }
    } else if (recoveryEmail !== undefined) {
      await pool.query(
        "UPDATE admins SET username = ?, recovery_email = ? WHERE id = ?",
        [cleanUsername, cleanRecoveryEmail, req.admin.id],
      );
    } else {
      await pool.query("UPDATE admins SET username = ? WHERE id = ?", [
        cleanUsername,
        req.admin.id,
      ]);
    }

    const [rows] = await pool.query(
      "SELECT id, username, recovery_email FROM admins WHERE id = ? LIMIT 1",
      [req.admin.id],
    );

    res.json({
      message: "Credentials updated.",
      username: rows[0]?.username || cleanUsername,
      recoveryEmail: rows[0]?.recovery_email || "",
    });
  } catch (err) {
    console.error("Credentials update error:", err);
    res.status(500).json({ message: "Failed to update credentials." });
  }
});

/* =========================================================
2B. DEPARTMENTS — LIST, CREATE, RENAME & DELETE
   ========================================================= */
app.get("/api/departments", async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, name FROM departments ORDER BY name ASC",
    );
    res.json(rows);
  } catch (err) {
    console.error("Fetch departments error:", err);
    res.status(500).json({ message: "Failed to load departments." });
  }
});

app.post("/api/departments", requireAdmin, async (req, res) => {
  try {
    const cleanName = String(req.body?.name || "").trim();
    if (!cleanName) {
      return res.status(400).json({ message: "Department name is required." });
    }
    if (cleanName.length > 120) {
      return res
        .status(400)
        .json({ message: "Department name must be 120 characters or fewer." });
    }

    const [existing] = await pool.query(
      "SELECT id, name FROM departments WHERE LOWER(name) = LOWER(?) LIMIT 1",
      [cleanName],
    );
    if (existing[0]) {
      return res.status(409).json({ message: "Department already exists." });
    }

    const [result] = await pool.query(
      "INSERT INTO departments (name) VALUES (?)",
      [cleanName],
    );
    res.status(201).json({ id: result.insertId, name: cleanName });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Department already exists." });
    }
    console.error("Create department error:", err);
    res.status(500).json({ message: "Failed to create department." });
  }
});

app.put("/api/departments/:id", requireAdmin, async (req, res) => {
  try {
    const cleanName = String(req.body?.name || "").trim();
    if (!cleanName) {
      return res.status(400).json({ message: "Department name is required." });
    }

    const [existingRows] = await pool.query(
      "SELECT id, name FROM departments WHERE id = ?",
      [req.params.id],
    );
    if (!existingRows[0]) {
      return res.status(404).json({ message: "Department not found." });
    }

    const oldName = existingRows[0].name;

    await pool.query("UPDATE departments SET name = ? WHERE id = ?", [
      cleanName,
      req.params.id,
    ]);

    await pool.query(
      "UPDATE business_cards SET department = ? WHERE LOWER(TRIM(department)) = LOWER(?)",
      [cleanName, oldName],
    );

    res.json({
      id: existingRows[0].id,
      name: cleanName,
      previousName: oldName,
    });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "Department name already exists." });
    }
    console.error("Update department error:", err);
    res.status(500).json({ message: "Failed to update department." });
  }
});

app.delete("/api/departments/:id", requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query("DELETE FROM departments WHERE id = ?", [
      req.params.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Department not found." });
    }
    res.json({ message: "Department deleted." });
  } catch (err) {
    console.error("Delete department error:", err);
    res.status(500).json({ message: "Failed to delete department." });
  }
});

/* =========================================================
2C. VENTURES — LIST, CREATE, RENAME & DELETE
   ========================================================= */
app.get("/api/ventures", async (_req, res) => {
  try {
    await ensureVenturesSchema();
    const [rows] = await pool.query(
      "SELECT id, name FROM ventures ORDER BY name ASC",
    );
    res.json(rows);
  } catch (err) {
    console.error("Fetch ventures error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to fetch ventures." });
  }
});

app.post("/api/ventures", requireAdmin, async (req, res) => {
  try {
    await ensureVenturesSchema();
    const name = String(req.body?.name || "").trim();
    if (!name) {
      return res.status(400).json({ message: "Venture name is required." });
    }
    if (name.length > 120) {
      return res
        .status(400)
        .json({ message: "Venture name must be 120 characters or fewer." });
    }

    const [existing] = await pool.query(
      "SELECT id, name FROM ventures WHERE LOWER(name) = LOWER(?) LIMIT 1",
      [name],
    );
    if (existing[0]) {
      return res.status(409).json({ message: "Venture already exist." });
    }

    const [result] = await pool.query(
      "INSERT INTO ventures (name) VALUES (?)",
      [name],
    );
    res.status(201).json({ id: result.insertId, name });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Venture already exist." });
    }
    console.error("Create venture error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to create venture." });
  }
});

app.put("/api/ventures/:id", requireAdmin, async (req, res) => {
  try {
    await ensureVenturesSchema();
    const name = String(req.body?.name || "").trim();
    if (!name) {
      return res.status(400).json({ message: "Venture name is required." });
    }
    if (name.length > 120) {
      return res
        .status(400)
        .json({ message: "Venture name must be 120 characters or fewer." });
    }

    const [existingRows] = await pool.query(
      "SELECT id, name FROM ventures WHERE id = ?",
      [req.params.id],
    );
    if (!existingRows[0]) {
      return res.status(404).json({ message: "Venture not found." });
    }

    const oldName = existingRows[0].name;

    await pool.query("UPDATE ventures SET name = ? WHERE id = ?", [
      name,
      req.params.id,
    ]);

    await pool.query(
      "UPDATE business_cards SET venture = ? WHERE LOWER(TRIM(venture)) = LOWER(?)",
      [name, oldName],
    );

    res.json({ id: existingRows[0].id, name, previousName: oldName });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Venture already exist." });
    }
    console.error("Update venture error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to update venture." });
  }
});

app.delete("/api/ventures/:id", requireAdmin, async (req, res) => {
  try {
    await ensureVenturesSchema();
    const [result] = await pool.query("DELETE FROM ventures WHERE id = ?", [
      req.params.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Venture not found." });
    }
    res.json({ deleted: true, message: "Venture deleted." });
  } catch (err) {
    console.error("Delete venture error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to delete venture." });
  }
});

/* =========================================================
3. GET ALL CARDS FOR ADMIN DASHBOARD (Protected)
   ========================================================= */
app.get("/api/cards", requireAdmin, async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM business_cards ORDER BY created_at DESC",
    );
    res.json(rows.map(mapCardRow));
  } catch (err) {
    console.error("Fetch cards error:", err);
    res.status(500).json({ message: "Failed to fetch records." });
  }
});

/* =========================================================
4. CREATE NEW CARD BY ADMIN (Protected)
   ========================================================= */
app.post("/api/cards", requireAdmin, async (req, res) => {
  try {
    await ensureVenturesSchema();
    const {
      id,
      fullName,
      full_name,
      title,
      department,
      dep,
      venture,
      venture_name,
      secretCode,
      secret_code,
      email,
      phone,
      address,
      bloodGroup,
      blood_group,
      emergencyNumber,
      emergency_number,
      status,
    } = req.body || {};

    const cleanName = String(fullName || full_name || "").trim();
    const cleanTitle = String(title || "").trim();
    const cleanDepartment = String(department ?? dep ?? "").trim();
    const cleanVenture = String(venture ?? venture_name ?? "").trim();
    const rawSecretCode = normalizeSecretCode(secretCode ?? secret_code);
    const secretCodeHash = hashSecretCode(rawSecretCode);
    const cleanPhone = normalizePhone10(phone);
    const cleanEmail = normalizeEmail(email);
    const cleanBlood = String(bloodGroup || blood_group || "").trim();
    const cleanEmergency = String(
      emergencyNumber || emergency_number || "",
    ).trim();

    if (!cleanName || !cleanTitle || cleanPhone.length !== 10) {
      return res.status(400).json({
        message:
          "Full name, designation, and a valid 10-digit phone number are required.",
      });
    }

    const duplicate = await findDuplicateCard({
      phone: cleanPhone,
      email: cleanEmail,
      secretCode: rawSecretCode,
    });
    if (duplicate) {
      return res.status(409).json({
        message: formatDuplicateMessage(duplicate),
      });
    }

    const cardId = id || String(Date.now());
    const nextStatus = ["pending", "approved", "rejected"].includes(status)
      ? status
      : "approved";

    await pool.query(
      `INSERT INTO business_cards
         (id, full_name, title, department, venture, secret_code, email, phone, address, blood_group, emergency_number, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cardId,
        cleanName,
        cleanTitle,
        cleanDepartment || null,
        cleanVenture || null,
        secretCodeHash,
        cleanEmail,
        cleanPhone,
        address ? String(address).trim() : "",
        cleanBlood || null,
        cleanEmergency || null,
        nextStatus,
      ],
    );

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [cardId],
    );
    res.status(201).json(mapCardRow(rows[0]));
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: getSqlDuplicateMessage(err),
      });
    }
    console.error("Create card error:", err);
    res.status(500).json({ message: err?.message || "Failed to save card." });
  }
});

/* =========================================================
5. UPDATE CARD BY ADMIN (Protected)
   ========================================================= */
app.put("/api/cards/:id", requireAdmin, async (req, res) => {
  try {
    await ensureVenturesSchema();
    const {
      fullName,
      full_name,
      title,
      department,
      dep,
      venture,
      venture_name,
      secretCode,
      secret_code,
      email,
      phone,
      address,
      bloodGroup,
      blood_group,
      emergencyNumber,
      emergency_number,
      status,
    } = req.body || {};

    const [existingRows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [req.params.id],
    );
    if (!existingRows[0]) {
      return res.status(404).json({ message: "Card not found." });
    }

    const nextStatus = ["pending", "approved", "rejected"].includes(status)
      ? status
      : existingRows[0].status || "approved";

    const cleanName = String(
      fullName || full_name || existingRows[0].full_name || "",
    ).trim();
    const cleanTitle = String(title || existingRows[0].title || "").trim();
    const cleanDepartment = String(
      department ?? dep ?? existingRows[0].department ?? "",
    ).trim();
    const cleanVenture = String(
      venture ?? venture_name ?? existingRows[0].venture ?? "",
    ).trim();

    const hasSecretCodeInput =
      secretCode !== undefined || secret_code !== undefined;
    const rawSecretCode = hasSecretCodeInput
      ? normalizeSecretCode(secretCode ?? secret_code)
      : "";
    const nextSecretCodeHash = hasSecretCodeInput
      ? rawSecretCode
        ? hashSecretCode(rawSecretCode)
        : null
      : existingRows[0].secret_code || null;

    const cleanPhone = normalizePhone10(
      phone !== undefined ? phone : existingRows[0].phone,
    );
    const cleanEmail =
      email !== undefined
        ? normalizeEmail(email)
        : normalizeEmail(existingRows[0].email);
    const cleanBlood = String(
      bloodGroup ?? blood_group ?? existingRows[0].blood_group ?? "",
    ).trim();
    const cleanEmergency = String(
      emergencyNumber ??
        emergency_number ??
        existingRows[0].emergency_number ??
        "",
    ).trim();

    if (!cleanName || !cleanTitle || cleanPhone.length !== 10) {
      return res.status(400).json({
        message:
          "Full name, designation, and a valid 10-digit phone number are required.",
      });
    }

    const duplicate = await findDuplicateCard({
      phone: cleanPhone,
      email: cleanEmail,
      secretCode: rawSecretCode,
      excludeId: req.params.id,
    });
    if (duplicate) {
      return res.status(409).json({
        message: formatDuplicateMessage(duplicate),
      });
    }

    await pool.query(
      `UPDATE business_cards
       SET full_name = ?, title = ?, department = ?, venture = ?, secret_code = ?,
           email = ?, phone = ?, address = ?, blood_group = ?, emergency_number = ?, status = ?
       WHERE id = ?`,
      [
        cleanName,
        cleanTitle,
        cleanDepartment || null,
        cleanVenture || null,
        nextSecretCodeHash,
        cleanEmail,
        cleanPhone,
        address !== undefined
          ? String(address).trim()
          : existingRows[0].address || "",
        cleanBlood || null,
        cleanEmergency || null,
        nextStatus,
        req.params.id,
      ],
    );

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [req.params.id],
    );
    res.json(mapCardRow(rows[0]));
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: getSqlDuplicateMessage(err),
      });
    }
    console.error("Update card error:", err);
    res.status(500).json({ message: err?.message || "Failed to update card." });
  }
});

/* =========================================================
6. APPROVE OR REJECT CARD BY ADMIN (Protected)
   ========================================================= */
app.patch("/api/cards/:id/status", requireAdmin, async (req, res) => {
  try {
    const nextStatus = String(req.body?.status || "").toLowerCase();
    if (!["approved", "rejected"].includes(nextStatus)) {
      return res
        .status(400)
        .json({ message: "Status must be 'approved' or 'rejected'." });
    }

    const [result] = await pool.query(
      "UPDATE business_cards SET status = ? WHERE id = ?",
      [nextStatus, req.params.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Card not found." });
    }

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [req.params.id],
    );
    res.json(mapCardRow(rows[0]));
  } catch (err) {
    console.error("Card status update error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to update card status." });
  }
});

/* =========================================================
7. DELETE CARD BY ADMIN (Protected)
   ========================================================= */
app.delete("/api/cards/:id", requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM business_cards WHERE id = ?", [
      req.params.id,
    ]);
    res.json({ message: "Card deleted." });
  } catch (err) {
    console.error("Delete card error:", err);
    res.status(500).json({ message: err?.message || "Failed to delete card." });
  }
});

/* =========================================================
8. PUBLIC FORM SUBMISSION (Always saved as 'pending', secret_code = NULL)
   ========================================================= */
app.post("/api/public/cards", async (req, res) => {
  try {
    await ensureVenturesSchema();
    const {
      fullName,
      full_name,
      title,
      department,
      dep,
      venture,
      venture_name,
      email,
      phone,
      address,
      bloodGroup,
      blood_group,
      emergencyNumber,
      emergency_number,
    } = req.body || {};

    const cleanName = String(fullName || full_name || "").trim();
    const cleanTitle = String(title || "").trim();
    const cleanDepartment = String(department ?? dep ?? "").trim();
    const cleanVenture = String(venture ?? venture_name ?? "").trim();
    const cleanPhone = normalizePhone10(phone);
    const cleanEmail = normalizeEmail(email);
    const cleanBlood = String(bloodGroup || blood_group || "").trim();
    const cleanEmergency = String(
      emergencyNumber || emergency_number || "",
    ).trim();

    if (!cleanName || !cleanTitle || cleanPhone.length !== 10) {
      return res.status(400).json({
        message:
          "Full name, designation, and a valid 10-digit phone number are required.",
      });
    }

    const duplicate = await findDuplicateCard({
      phone: cleanPhone,
      email: cleanEmail,
    });
    if (duplicate) {
      return res.status(409).json({
        message: formatDuplicateMessage(duplicate),
      });
    }

    const cardId = String(Date.now());

    await pool.query(
      `INSERT INTO business_cards
         (id, full_name, title, department, venture, secret_code, email, phone, address, blood_group, emergency_number, status)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 'pending')`,
      [
        cardId,
        cleanName,
        cleanTitle,
        cleanDepartment || null,
        cleanVenture || null,
        cleanEmail,
        cleanPhone,
        address ? String(address).trim() : "",
        cleanBlood || null,
        cleanEmergency || null,
      ],
    );

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [cardId],
    );
    res.status(201).json(mapCardRow(rows[0]));
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: getSqlDuplicateMessage(err),
      });
    }
    console.error("Public card submit error:", err);
    res.status(500).json({ message: err?.message || "Failed to submit card." });
  }
});

/* =========================================================
9. PUBLIC CARD LOOKUP BY ID OR NAME SLUG (Approved only)
   ========================================================= */
app.get("/api/public/cards/:slugOrId", async (req, res) => {
  try {
    const target = String(req.params.slugOrId || "")
      .trim()
      .toLowerCase();
    const normalizedNameTarget = target.replace(/-\d+$/, "");

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE status = 'approved'",
    );

    const matched = rows.find((row) => {
      const rowId = String(row.id || "").toLowerCase();
      const nameSlug = String(row.full_name || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");

      if (!nameSlug) return rowId === target;

      return (
        rowId === target ||
        nameSlug === target ||
        (normalizedNameTarget && nameSlug === normalizedNameTarget) ||
        (normalizedNameTarget.length >= 3 &&
          nameSlug.startsWith(normalizedNameTarget))
      );
    });

    if (!matched) {
      return res.status(404).json({ message: "Card not found." });
    }

    res.json(mapCardRow(matched));
  } catch (err) {
    console.error("Public card lookup error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to fetch public card." });
  }
});

initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Database initialization failed:", err);
    process.exit(1);
  });
