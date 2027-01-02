import express from "express";
import cors from "cors";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import * as OTPAuth from "otpauth";

import { pool, initializeDatabase } from "./db.js";
import { requireAdmin } from "./middleware/auth.js";
import {
  sendEmployeeCardEmail,
  sendEmployeeVerificationPendingEmail,
  buildCardUrl,
  buildCardSlug,
  buildOtherInfoUrl,
  createOtherInfoToken,
  generateBrandedQrPng,
} from "./mailer.js";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const emailRecoveryStore = new Map();
const sentSubmissionEmails = new Set();

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getJwtSecret() {
  return process.env.JWT_SECRET || "dev-only-change-jwt-secret";
}

function normalizeOrigin(value = "") {
  return String(value)
    .trim()
    .replace(/^\[|\]$/g, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

const allowedOrigins = new Set(
  (
    process.env.CLIENT_URL ||
    "https://evp.aaryansgroup.org,https://aaryans-digital-portal.vercel.app,http://localhost:5173,http://localhost:5000,http://127.0.0.1:5000"
  )
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean),
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const clean = normalizeOrigin(origin);
      return callback(null, allowedOrigins.has(clean));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "2mb" }));

async function queryWithTimeout(sql, params = [], timeoutMs = 8000) {
  let timerId;
  try {
    return await Promise.race([
      pool.query(sql, params),
      new Promise((_, reject) => {
        timerId = setTimeout(
          () => reject(new Error("DB_QUERY_TIMEOUT")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timerId);
  }
}

async function sendRecoveryOtpEmail(recipient, code) {
  const subject = "Admin Login Recovery OTP";
  const text = `Your 6-digit admin recovery code is ${code}. It expires in 10 minutes.`;
  const html = `<p>Your 6-digit admin recovery code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`;

  if (!process.env.RESEND_API_KEY) {
    throw new Error("Email recovery is not configured on the server.");
  }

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
    signal: AbortSignal.timeout(10000),
  });

  if (!mailRes.ok) {
    const errBody = await mailRes.text();
    throw new Error(`Resend API error (${mailRes.status}): ${errBody}`);
  }
}

async function sendCardEmailBrevo({ toEmail, toName, subject, htmlContent }) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    throw new Error("BREVO_API_KEY is not configured.");
  }

  const senderEmail =
    process.env.BREVO_SENDER_EMAIL || "kondhalkardipak22@gmail.com";
  const senderName = process.env.BREVO_SENDER_NAME || "Aaryans Group";

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail, name: toName || "" }],
      subject,
      htmlContent,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Brevo API error (${res.status}): ${errText}`);
  }

  return res.json();
}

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
    .createHmac("sha256", getJwtSecret())
    .update(`${adminId}:${code}`)
    .digest("hex");
}

function verifyPendingAdminToken(pendingToken) {
  const decoded = jwt.verify(pendingToken, getJwtSecret(), {
    algorithms: ["HS256"],
  });
  if (decoded?.stage !== "totp_pending" || !decoded?.id) {
    throw new Error("Invalid authentication step.");
  }
  return decoded;
}

function verifyOtherInfoToken(token) {
  const raw = String(token || "").trim();
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return null;

  const payload = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getJwtSecret())
    .update(`other_info:${payload}`)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const decoded = Buffer.from(payload, "base64url").toString("utf8").trim();
    return decoded || null;
  } catch {
    return null;
  }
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

async function ensureOtherInformationSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS employee_other_information (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      card_id VARCHAR(64) NOT NULL,
      full_name VARCHAR(150) NOT NULL,
      email VARCHAR(255) NOT NULL,
      mobile VARCHAR(20) NOT NULL,
      pan_no VARCHAR(20) NOT NULL,
      personal_json JSON NOT NULL,
      contact_json JSON NOT NULL,
      bank_financial_json JSON NOT NULL,
      advisors_declaration_json JSON NOT NULL,
      family_json JSON NOT NULL,
      extra_details_json JSON NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT uq_other_info_card UNIQUE (card_id),
      CONSTRAINT fk_other_info_business_card
        FOREIGN KEY (card_id) REFERENCES business_cards(id)
        ON DELETE CASCADE
    )
  `);
}

async function ensureEmployeeCodeSchema() {
  const [columns] = await pool.query(
    "SHOW COLUMNS FROM business_cards LIKE 'employee_code'",
  );
  if (!Array.isArray(columns) || columns.length === 0) {
    await pool.query(
      "ALTER TABLE business_cards ADD COLUMN employee_code VARCHAR(32) NULL AFTER id",
    );
  }
}

function normalizeEmployeeCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

async function generateNextEmployeeCode(db = pool) {
  const [rows] = await db.query(
    `SELECT employee_code
     FROM business_cards
     WHERE employee_code REGEXP '^ARY[0-9]+$'
     ORDER BY CAST(SUBSTRING(employee_code, 4) AS UNSIGNED) DESC
     LIMIT 1`,
  );
  const lastNum = rows[0]?.employee_code
    ? parseInt(String(rows[0].employee_code).replace(/\D/g, ""), 10)
    : 100;
  const nextNum = Number.isNaN(lastNum) ? 101 : lastNum + 1;
  return `ARY${String(nextNum).padStart(5, "0")}`;
}

function parseJsonField(value, fallback = null) {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeSecretCode(rawValue) {
  if (rawValue === undefined || rawValue === null) return "";
  return String(rawValue).replace(/\D/g, "").trim();
}

function resolveCardSlug(row) {
  const saved = String(row?.public_slug || "").trim();
  if (saved) return saved;
  const built = String(buildCardSlug(row) || "").trim();
  return built || String(row?.id || "").trim();
}

function mapCardRow(row) {
  if (!row) return null;
  const dept = row.department || row.dep || "";
  const secretCode = normalizeSecretCode(row.secret_code);
  const publicSlug = resolveCardSlug(row);
  return {
    id: row.id,
    employeeCode: row.employee_code || "",
    employee_code: row.employee_code || "",
    publicSlug,
    public_slug: publicSlug,
    fullName: row.full_name,
    title: row.title,
    department: dept,
    dep: dept,
    venture: row.venture || "",
    secretCode,
    secret_code: secretCode,
    hasSecretCode: Boolean(secretCode),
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

function slugifyNamePart(fullName = "") {
  const cleaned = String(fullName)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "card";
}

function buildPermanentSlugCandidate(fullName, cardId, attempt = 0) {
  const base = slugifyNamePart(fullName);
  if (attempt >= 8 && cardId) {
    return `${base}-${String(cardId)}`;
  }
  const suffix = String(crypto.randomInt(100000, 1000000));
  return `${base}-${suffix}`;
}

function isPublicSlugDuplicateError(err) {
  const details =
    `${err?.sqlMessage || ""} ${err?.message || ""}`.toLowerCase();
  return (
    err?.code === "ER_DUP_ENTRY" &&
    (details.includes("public_slug") ||
      details.includes("uq_business_cards_public_slug"))
  );
}

function normalizeCardSlugMatch(row, target, normalizedNameTarget) {
  const rowId = String(row.id || "").toLowerCase();
  const savedSlug = String(row.public_slug || "")
    .trim()
    .toLowerCase();
  const fullSlug = String(buildCardSlug(row) || "").toLowerCase();
  const nameSlug = String(row.full_name || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

  if (
    savedSlug &&
    (savedSlug === target || savedSlug === normalizedNameTarget)
  ) {
    return true;
  }
  if (rowId === target || fullSlug === target) {
    return true;
  }
  if (rowId && target.endsWith(`-${rowId}`)) {
    return true;
  }
  return Boolean(nameSlug && nameSlug === target);
}

async function findDuplicateCard({
  phone,
  email,
  secretCode = "",
  excludeId = null,
}) {
  const cleanPhone = normalizePhone10(phone);
  const cleanEmail = normalizeEmail(email);
  const cleanSecretCode = normalizeSecretCode(secretCode) || null;

  if (!cleanPhone && !cleanEmail && !cleanSecretCode) {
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
    const rowSecretCode = normalizeSecretCode(row.secret_code) || null;

    const phoneMatch = Boolean(
      cleanPhone && rowPhone && cleanPhone === rowPhone,
    );
    const emailMatch = Boolean(
      cleanEmail && rowEmail && cleanEmail === rowEmail,
    );
    const secretMatch = Boolean(
      cleanSecretCode && rowSecretCode && cleanSecretCode === rowSecretCode,
    );

    if (secretMatch) return { field: "secret_code", card: row };
    if (phoneMatch && emailMatch) return { field: "both", card: row };
    if (phoneMatch) return { field: "phone", card: row };
    if (emailMatch) return { field: "email", card: row };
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
  if (details.includes("employee_code")) {
    return "Already exist: this employee code is already assigned to another card.";
  }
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

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FAKE_WORDS = new Set([
  "test",
  "testing",
  "asdf",
  "qwerty",
  "na",
  "n/a",
  "none",
  "null",
  "fake",
  "dummy",
  "abc",
  "xyz",
  "demo",
]);

function hasFakeText(value = "") {
  const trimmed = String(value).trim().toLowerCase();
  if (!trimmed) return false;
  if (FAKE_WORDS.has(trimmed)) return true;
  if (/^(.)\1{2,}$/.test(trimmed.replace(/\s+/g, ""))) return true;
  return false;
}

async function findCardByOtherInfoCode(code) {
  const raw = String(code || "").trim();
  if (!raw) return { card: null, usedToken: false };

  const verifiedId = verifyOtherInfoToken(raw);
  if (verifiedId) {
    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ? LIMIT 1",
      [verifiedId],
    );
    return { card: rows[0] || null, usedToken: true };
  }

  const [directRows] = await pool.query(
    "SELECT * FROM business_cards WHERE id = ? OR LOWER(public_slug) = LOWER(?) LIMIT 1",
    [raw, raw],
  );
  if (directRows[0]) return { card: directRows[0], usedToken: false };

  const target = raw.toLowerCase();
  const normalizedNameTarget = target.replace(/-\d+$/, "");
  const [rows] = await pool.query("SELECT * FROM business_cards");
  const matched =
    rows.find((row) =>
      normalizeCardSlugMatch(row, target, normalizedNameTarget),
    ) || null;
  return { card: matched, usedToken: false };
}

function validateOtherInfoPayload(body = {}) {
  const errors = {};
  const fullName = String(body.fullName || body.personal?.name || "").trim();
  const email = normalizeEmail(body.email || body.contact?.emailId || "") || "";
  const mobile = normalizePhone10(
    body.mobile || body.contact?.mobileNumber || "",
  );
  const panNo = String(body.panNo || body.personal?.panNo || "")
    .trim()
    .toUpperCase();
  const address = String(
    body.contact?.residentialAddress || body.contact?.address || "",
  ).trim();
  const accountNumber = String(
    body.bankAndFinancial?.bankAccount01 || "",
  ).replace(/\D/g, "");
  const ifscCode = String(body.bankAndFinancial?.ifscCode || "")
    .trim()
    .toUpperCase();

  if (fullName.length < 2 || hasFakeText(fullName)) {
    errors["personal.name"] = "Valid full name is required.";
  }
  if (!EMAIL_REGEX.test(email)) {
    errors["contact.emailId"] = "Valid email is required.";
  }
  if (!/^[6-9]\d{9}$/.test(mobile) || /^(\d)\1{9}$/.test(mobile)) {
    errors["contact.mobileNumber"] =
      "Valid 10-digit mobile number is required.";
  }
  if (!PAN_REGEX.test(panNo)) {
    errors["personal.panNo"] = "Valid PAN is required (e.g., ABCDE1234F).";
  }
  if (address.length < 8 || hasFakeText(address)) {
    errors["contact.residentialAddress"] =
      "Valid residential address is required.";
  }
  if (
    accountNumber.length < 9 ||
    accountNumber.length > 18 ||
    /^(\d)\1+$/.test(accountNumber)
  ) {
    errors["bankAndFinancial.bankAccount01"] =
      "Primary bank account must be 9-18 digits.";
  }
  if (!IFSC_REGEX.test(ifscCode)) {
    errors["bankAndFinancial.ifscCode"] = "Valid IFSC code is required.";
  }

  const sanitizedPersonal = { ...(body.personal || {}) };
  delete sanitizedPersonal.aadhaarNo;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    clean: {
      fullName,
      email,
      mobile,
      panNo,
      personal: sanitizedPersonal,
      contact: body.contact || {},
      bankAndFinancial: body.bankAndFinancial || {},
      advisorsAndDeclaration: body.advisorsAndDeclaration || {},
      family: body.family || {},
      extraDetails: body.extraDetails || {},
    },
  };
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
      getJwtSecret(),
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

    if (!process.env.RESEND_API_KEY) {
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
      getJwtSecret(),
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
    if (err?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Username already exists." });
    }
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

app.get("/api/cards/:id/other-info-link", requireAdmin, async (req, res) => {
  try {
    const cardId = String(req.params.id || "").trim();
    const [rows] = await pool.query(
      "SELECT id FROM business_cards WHERE id = ? LIMIT 1",
      [cardId],
    );
    if (!rows[0]) {
      return res.status(404).json({ message: "Card not found." });
    }

    const token = createOtherInfoToken(rows[0].id);
    const url = buildOtherInfoUrl(rows[0].id);
    return res.json({ token, url });
  } catch (err) {
    console.error("Other info link error:", err);
    return res.status(500).json({ message: "Failed to generate link." });
  }
});

/* =========================================================
4. CREATE NEW CARD BY ADMIN (Protected)
   ========================================================= */
app.post("/api/cards", requireAdmin, async (req, res) => {
  try {
    await ensureVenturesSchema();
    await ensureEmployeeCodeSchema();
    const {
      id,
      employeeCode,
      employee_code,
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
    const storedSecretCode = rawSecretCode || null;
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
    const resolvedEmployeeCode =
      normalizeEmployeeCode(employeeCode ?? employee_code) ||
      (await generateNextEmployeeCode(pool));

    let inserted = false;
    for (let attempt = 0; attempt <= 10; attempt++) {
      const publicSlug = buildPermanentSlugCandidate(
        cleanName,
        cardId,
        attempt,
      );
      try {
        await pool.query(
          `INSERT INTO business_cards
             (id, employee_code, public_slug, full_name, title, department, venture, secret_code, email, phone, address, blood_group, emergency_number, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            cardId,
            resolvedEmployeeCode,
            publicSlug,
            cleanName,
            cleanTitle,
            cleanDepartment || null,
            cleanVenture || null,
            storedSecretCode,
            cleanEmail,
            cleanPhone,
            address ? String(address).trim() : "",
            cleanBlood || null,
            cleanEmergency || null,
            nextStatus,
          ],
        );
        inserted = true;
        break;
      } catch (err) {
        if (isPublicSlugDuplicateError(err) && attempt < 10) {
          continue;
        }
        throw err;
      }
    }

    if (!inserted) {
      return res
        .status(409)
        .json({ message: "Could not allocate a unique card slug." });
    }

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [cardId],
    );
    const createdCard = rows[0];

    const emailKey = `admin_create:${cardId}`;
    if (cleanEmail && !sentSubmissionEmails.has(emailKey)) {
      sentSubmissionEmails.add(emailKey);
      try {
        const cardSlug = resolveCardSlug(createdCard);
        if (nextStatus === "approved") {
          await sendEmployeeCardEmail({
            to: cleanEmail,
            employeeName: cleanName,
            cardSlugOrId: cardSlug,
            cardId,
            otherInfoUrl: buildOtherInfoUrl(cardId),
            thankYouMessage:
              "Thank you! Your digital card has been approved and is now live.",
          });
        } else {
          await sendEmployeeVerificationPendingEmail({
            to: cleanEmail,
            employeeName: cleanName,
            designation: cleanTitle,
            companyOrDivision: cleanVenture || cleanDepartment || "-",
          });
        }
      } catch (mailErr) {
        sentSubmissionEmails.delete(emailKey);
        console.error("Admin create card email failed:", mailErr.message);
      }
    }

    res.status(201).json(mapCardRow(createdCard));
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
5. UPDATE CARD BY ADMIN (Protected — public_slug & id immutable)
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
    const nextSecretCode = hasSecretCodeInput
      ? rawSecretCode || null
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
        nextSecretCode,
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

    const [existingRows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [req.params.id],
    );
    const previousCard = existingRows[0];
    if (!previousCard) {
      return res.status(404).json({ message: "Card not found." });
    }

    await pool.query("UPDATE business_cards SET status = ? WHERE id = ?", [
      nextStatus,
      req.params.id,
    ]);

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [req.params.id],
    );
    const card = rows[0];

    if (
      nextStatus === "approved" &&
      previousCard.status !== "approved" &&
      card?.email
    ) {
      try {
        const cardSlug = resolveCardSlug(card);
        await sendEmployeeCardEmail({
          to: card.email,
          employeeName: card.full_name,
          cardSlugOrId: cardSlug,
          cardId: card.id,
          otherInfoUrl: buildOtherInfoUrl(card.id),
          thankYouMessage:
            "Thank you! Your digital card has been approved and is now live.",
        });
      } catch (mailErr) {
        console.error("Approval card email failed:", mailErr.message);
      }
    }

    res.json(mapCardRow(card));
  } catch (err) {
    console.error("Card status update error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to update card status." });
  }
});

/* =========================================================
6B. RESEND CARD EMAIL BY ADMIN (Protected)
   ========================================================= */
app.post("/api/cards/:id/resend-email", requireAdmin, async (req, res) => {
  try {
    const cardLookup = String(req.params.id || "").trim();
    if (!cardLookup) {
      return res.status(400).json({ message: "Card ID or slug is required." });
    }

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ? OR LOWER(public_slug) = LOWER(?) LIMIT 1",
      [cardLookup, cardLookup],
    );

    if (!rows.length) {
      return res.status(404).json({ message: "Card not found." });
    }

    const cardRow = rows[0];
    const cleanEmail = normalizeEmail(cardRow.email);

    if (!cleanEmail) {
      return res
        .status(400)
        .json({ message: "This employee does not have an email saved." });
    }

    const cardSlug = resolveCardSlug(cardRow);
    const employeeName = cardRow.full_name || "Employee";

    if (String(cardRow.status || "").toLowerCase() === "approved") {
      await sendEmployeeCardEmail({
        to: cleanEmail,
        employeeName,
        cardSlugOrId: cardSlug,
        cardId: cardRow.id,
        otherInfoUrl: buildOtherInfoUrl(cardRow.id),
        thankYouMessage: "Here is your digital business card link and QR code.",
      });
    } else {
      await sendEmployeeVerificationPendingEmail({
        to: cleanEmail,
        employeeName,
        designation: cardRow.title || "-",
        companyOrDivision: cardRow.venture || cardRow.department || "-",
      });
    }

    res.json({
      ok: true,
      message: `Email resent to ${cleanEmail}.`,
      publicSlug: cardSlug,
    });
  } catch (err) {
    console.error("Resend card email error:", err);
    res
      .status(500)
      .json({ message: err?.message || "Failed to resend email." });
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
    await ensureEmployeeCodeSchema();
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
    const resolvedEmployeeCode = await generateNextEmployeeCode(pool);
    let assignedSlug = null;

    for (let attempt = 0; attempt <= 10; attempt++) {
      const publicSlug = buildPermanentSlugCandidate(
        cleanName,
        cardId,
        attempt,
      );
      try {
        await pool.query(
          `INSERT INTO business_cards
             (id, employee_code, public_slug, full_name, title, department, venture, secret_code, email, phone, address, blood_group, emergency_number, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 'pending')`,
          [
            cardId,
            resolvedEmployeeCode,
            publicSlug,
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
        assignedSlug = publicSlug;
        break;
      } catch (err) {
        if (isPublicSlugDuplicateError(err) && attempt < 10) {
          continue;
        }
        throw err;
      }
    }

    if (!assignedSlug) {
      return res
        .status(409)
        .json({ message: "Could not allocate a unique card slug." });
    }

    const emailKey = `submit:${cardId}`;
    let emailSentForSubmission = sentSubmissionEmails.has(emailKey);

    if (cleanEmail && !emailSentForSubmission) {
      emailSentForSubmission = true;
      sentSubmissionEmails.add(emailKey);
      try {
        await sendEmployeeVerificationPendingEmail({
          to: cleanEmail,
          employeeName: cleanName,
          designation: cleanTitle,
          companyOrDivision: cleanVenture || cleanDepartment || "-",
        });
      } catch (mailErr) {
        sentSubmissionEmails.delete(emailKey);
        console.error("Public card email failed:", mailErr.message);
      }
    }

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
   8B. PUBLIC QR CODE PNG DOWNLOAD (Matches Admin Dashboard & Email)
   ========================================================= */
app.get("/api/public/cards/:slugOrId/qr.png", async (req, res) => {
  try {
    const rawParam = String(req.params.slugOrId || "").trim();
    if (!rawParam) {
      return res.status(400).send("Invalid card id or slug.");
    }

    const target = rawParam.toLowerCase();
    const normalizedNameTarget = target.replace(/-\d+$/, "");

    const [rows] = await queryWithTimeout(
      "SELECT id, public_slug, full_name FROM business_cards",
    );
    const matched = rows.find((row) =>
      normalizeCardSlugMatch(row, target, normalizedNameTarget),
    );

    if (!matched) {
      return res.status(404).send("Card not found.");
    }

    const matchedSlug = resolveCardSlug(matched);
    const cardUrl = buildCardUrl(matchedSlug);
    const qrBuffer = await generateBrandedQrPng(cardUrl, 320);

    const safeSlug = String(matchedSlug).replace(/[^a-zA-Z0-9_-]+/g, "-");
    res.setHeader("Content-Type", "image/png");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeSlug}-qr.png"`,
    );
    res.setHeader("Cache-Control", "no-store");
    return res.send(qrBuffer);
  } catch (err) {
    console.error("QR PNG generation failed:", err);
    const status = err?.message === "DB_QUERY_TIMEOUT" ? 504 : 500;
    return res.status(status).send("Failed to generate QR code.");
  }
});

/* =========================================================
   8C. PUBLIC OTHER INFORMATION (Prefill & Upsert by Token / Code)
   ========================================================= */
app.get("/api/public/other-information/by-code/:code", async (req, res) => {
  try {
    await ensureOtherInformationSchema();
    const code = String(req.params.code || "").trim();
    if (!code) {
      return res.status(400).json({ message: "Code is required." });
    }

    const { card, usedToken } = await findCardByOtherInfoCode(code);
    if (!card) {
      return res
        .status(404)
        .json({ message: `Card not found for code: ${code}` });
    }

    const [existingRows] = await pool.query(
      "SELECT * FROM employee_other_information WHERE card_id = ? LIMIT 1",
      [card.id],
    );

    const mapped = mapCardRow(card);
    return res.json({
      card: {
        ...mapped,
        id: usedToken ? "verified" : mapped.id,
      },
      otherInformation: existingRows[0] || null,
    });
  } catch (err) {
    console.error("GET other-information error:", err);
    return res
      .status(500)
      .json({ message: "Failed to load other information." });
  }
});

app.post("/api/public/other-information/by-code/:code", async (req, res) => {
  try {
    await ensureOtherInformationSchema();
    const code = String(req.params.code || "").trim();
    if (!code) {
      return res.status(400).json({ message: "Code is required." });
    }

    const { card } = await findCardByOtherInfoCode(code);
    if (!card) {
      return res
        .status(404)
        .json({ message: `Card not found for code: ${code}` });
    }

    const { valid, errors, clean } = validateOtherInfoPayload(req.body);
    if (!valid) {
      return res.status(422).json({ message: "Validation failed.", errors });
    }

    await pool.query(
      `
      INSERT INTO employee_other_information (
        card_id, full_name, email, mobile, pan_no,
        personal_json, contact_json, bank_financial_json,
        advisors_declaration_json, family_json, extra_details_json
      )
      VALUES (?, ?, ?, ?, ?, CAST(? AS JSON), CAST(? AS JSON), CAST(? AS JSON), CAST(? AS JSON), CAST(? AS JSON), CAST(? AS JSON))
      ON DUPLICATE KEY UPDATE
        full_name = VALUES(full_name),
        email = VALUES(email),
        mobile = VALUES(mobile),
        pan_no = VALUES(pan_no),
        personal_json = VALUES(personal_json),
        contact_json = VALUES(contact_json),
        bank_financial_json = VALUES(bank_financial_json),
        advisors_declaration_json = VALUES(advisors_declaration_json),
        family_json = VALUES(family_json),
        extra_details_json = VALUES(extra_details_json),
        updated_at = CURRENT_TIMESTAMP
      `,
      [
        card.id,
        clean.fullName,
        clean.email,
        clean.mobile,
        clean.panNo,
        JSON.stringify(clean.personal),
        JSON.stringify(clean.contact),
        JSON.stringify(clean.bankAndFinancial),
        JSON.stringify(clean.advisorsAndDeclaration),
        JSON.stringify(clean.family),
        JSON.stringify(clean.extraDetails),
      ],
    );

    return res.json({ ok: true, cardId: card.id });
  } catch (err) {
    console.error("POST other-information error:", err);
    return res
      .status(500)
      .json({ message: "Failed to save other information." });
  }
});

/* =========================================================
   EXTERNAL TOKEN AUTH MIDDLEWARE
   ========================================================= */
function timingSafeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireExternalToken(req, res, next) {
  const expected = String(
    process.env.EXTERNAL_API_TOKEN || process.env.EXTERNAL_API_KEY || "",
  ).trim();

  if (!expected) {
    return res
      .status(500)
      .json({ message: "External API token is not configured." });
  }

  const authHeader = String(req.headers.authorization || "");
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const apiKeyHeader = String(req.headers["x-api-key"] || "").trim();
  const provided = bearerToken || apiKeyHeader;

  if (!provided || !timingSafeEqualString(provided, expected)) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  return next();
}

/* =========================================================
   8D. SHARED EXTERNAL EMPLOYEE LOOKUP HELPER
   ========================================================= */
async function lookupExternalPerson(rawQuery, wantsSummary, res) {
  const cleaned = String(rawQuery || "").trim();
  if (!cleaned) {
    return res.status(400).json({
      message: "Employee code, mobile number, or email is required.",
    });
  }

  await ensureEmployeeCodeSchema();
  await ensureVenturesSchema();
  await ensureOtherInformationSchema();

  const normalizedCode = normalizeEmployeeCode(cleaned);
  const normalizedEmail = cleaned.toLowerCase();
  const phoneDigits = cleaned.replace(/\D/g, "");
  const hasEmail = cleaned.includes("@");
  const phoneSuffix = phoneDigits.length >= 7 ? phoneDigits.slice(-10) : "";

  const conditions = [];
  const params = [];

  if (normalizedCode && !hasEmail && phoneDigits.length < 7) {
    conditions.push(
      "UPPER(REPLACE(COALESCE(bc.employee_code, ''), '-', '')) = ?",
    );
    params.push(normalizedCode);
  }

  if (hasEmail) {
    conditions.push("LOWER(TRIM(COALESCE(bc.email, ''))) = ?");
    params.push(normalizedEmail);
    conditions.push("LOWER(TRIM(COALESCE(eoi.email, ''))) = ?");
    params.push(normalizedEmail);
  }

  if (phoneSuffix) {
    const phoneSql =
      "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(?, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')";
    conditions.push(
      `${phoneSql.replace("?", "COALESCE(bc.phone, '')")} LIKE ?`,
    );
    params.push(`%${phoneSuffix}`);
    conditions.push(
      `${phoneSql.replace("?", "COALESCE(eoi.mobile, '')")} LIKE ?`,
    );
    params.push(`%${phoneSuffix}`);
  }

  if (!conditions.length) {
    return res
      .status(400)
      .json({ message: "Invalid employee code, mobile number, or email." });
  }

  const [cardRows] = await pool.query(
    `SELECT DISTINCT bc.*
     FROM business_cards bc
     LEFT JOIN employee_other_information eoi ON eoi.card_id = bc.id
     WHERE ${conditions.join(" OR ")}
     ORDER BY CASE WHEN bc.status = 'approved' THEN 0 ELSE 1 END
     LIMIT 1`,
    params,
  );

  const cardRow = cardRows[0];
  if (!cardRow) {
    return res
      .status(404)
      .json({ message: "No employee record found for this input." });
  }

  const departmentName = String(cardRow.department || "").trim();
  const ventureName = String(cardRow.venture || "").trim();

  const [otherRows] = await pool.query(
    `SELECT id, card_id, full_name, email, mobile, pan_no,
            personal_json, contact_json, bank_financial_json,
            advisors_declaration_json, family_json, extra_details_json,
            created_at, updated_at
     FROM employee_other_information
     WHERE card_id = ?
     LIMIT 1`,
    [cardRow.id],
  );
  const otherRow = otherRows[0] || null;

  const summary = {
    employeeCode: cardRow.employee_code || normalizedCode || "",
    fullName: cardRow.full_name || "",
    title: cardRow.title || "",
    department: departmentName,
    venture: ventureName,
    email: cardRow.email || otherRow?.email || "",
    phone: cardRow.phone || otherRow?.mobile || "",
    bloodGroup: cardRow.blood_group || "",
    emergencyNumber: cardRow.emergency_number || "",
    status: cardRow.status || "approved",
  };

  if (wantsSummary) {
    return res.json(summary);
  }

  const [deptRows] = departmentName
    ? await pool.query(
        "SELECT id, name, created_at FROM departments WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1",
        [departmentName],
      )
    : [[]];

  const [ventureRows] = ventureName
    ? await pool.query(
        "SELECT id, name, created_at FROM ventures WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1",
        [ventureName],
      )
    : [[]];

  return res.json({
    ...summary,
    card: mapCardRow(cardRow),
    organizationAssignment: {
      assignedTo: {
        cardId: cardRow.id,
        employeeCode: cardRow.employee_code || "",
        fullName: cardRow.full_name,
        email: cardRow.email || "",
        phone: cardRow.phone || "",
      },
      department: {
        name: departmentName,
        catalogId: deptRows[0]?.id ?? null,
        catalogCreatedAt: deptRows[0]?.created_at ?? null,
      },
      venture: {
        name: ventureName,
        catalogId: ventureRows[0]?.id ?? null,
        catalogCreatedAt: ventureRows[0]?.created_at ?? null,
      },
    },
    otherInformation: otherRow
      ? {
          id: otherRow.id,
          cardId: otherRow.card_id,
          fullName: otherRow.full_name,
          email: otherRow.email,
          mobile: otherRow.mobile,
          panNo: otherRow.pan_no,
          personal: parseJsonField(otherRow.personal_json, {}),
          contact: parseJsonField(otherRow.contact_json, {}),
          bankAndFinancial: parseJsonField(otherRow.bank_financial_json, {}),
          advisorsAndDeclaration: parseJsonField(
            otherRow.advisors_declaration_json,
            {},
          ),
          family: parseJsonField(otherRow.family_json, {}),
          extraDetails: parseJsonField(otherRow.extra_details_json, {}),
          createdAt: otherRow.created_at,
          updatedAt: otherRow.updated_at,
        }
      : null,
  });
}
/* =========================================================
   8E. EXTERNAL EMPLOYEE LOOKUP (POST BODY - NO URL PII)
   ========================================================= */
const LOOKUP_COOLDOWN_MS = 30000;
const lastExternalLookupAt = new Map();

function enforceExternalLookupCooldown(req, res) {
  const authHeader = String(req.get("authorization") || "").trim();
  const callerKey = authHeader || `ip:${req.ip || "unknown"}`;

  const now = Date.now();

  // Opportunistic cleanup so long-running Render instances don't leak memory
  if (lastExternalLookupAt.size > 500) {
    for (const [key, timestamp] of lastExternalLookupAt.entries()) {
      if (now - timestamp >= LOOKUP_COOLDOWN_MS) {
        lastExternalLookupAt.delete(key);
      }
    }
  }

  const prev = lastExternalLookupAt.get(callerKey) || 0;
  const remaining = LOOKUP_COOLDOWN_MS - (now - prev);

  if (prev > 0 && remaining > 0) {
    const retryAfterSec = Math.ceil(remaining / 1000);
    res.set("Retry-After", String(retryAfterSec));
    res.status(429).json({
      message: "Too many lookup requests. Please wait before retrying.",
      retryAfterSeconds: retryAfterSec,
    });
    return false;
  }

  lastExternalLookupAt.set(callerKey, now);
  return true;
}

app.post(
  "/api/external/person/lookup",
  requireExternalToken,
  async (req, res) => {
    try {
      if (!enforceExternalLookupCooldown(req, res)) return;

      const rawQuery = req.body?.query;
      const wantsSummary =
        req.body?.summary === true ||
        String(req.query.summary || "").toLowerCase() === "true";

      return await lookupExternalPerson(rawQuery, wantsSummary, res);
    } catch (err) {
      console.error("External person lookup error:", err);
      return res
        .status(500)
        .json({ message: "Failed to fetch employee details." });
    }
  },
);

/* =========================================================
   8F. EXTERNAL EMPLOYEE LOOKUP BY CODE / PHONE / EMAIL (GET)
   ========================================================= */
app.get(
  "/api/external/person/:uniqueNumber",
  requireExternalToken,
  async (req, res) => {
    try {
      if (!enforceExternalLookupCooldown(req, res)) return;

      const wantsSummary =
        String(req.query.summary || "").toLowerCase() === "true";
      return await lookupExternalPerson(
        req.params.uniqueNumber,
        wantsSummary,
        res,
      );
    } catch (err) {
      console.error("External person lookup error:", err);
      return res
        .status(500)
        .json({ message: "Failed to fetch employee details." });
    }
  },
);

/* =========================================================
   PUBLIC CARD LOOKUP
   ========================================================= */
app.get("/api/public/cards/:slugOrId", async (req, res) => {
  try {
    const rawParam = String(req.params.slugOrId || "").trim();
    if (!rawParam) {
      return res.status(400).json({ message: "Invalid card slug or ID." });
    }

    const target = rawParam.toLowerCase();
    const normalizedNameTarget = target.replace(/-\d+$/, "");

    const [directRows] = await queryWithTimeout(
      `SELECT *
       FROM business_cards
       WHERE id = ? OR LOWER(public_slug) = ?
       LIMIT 5`,
      [rawParam, target],
    );

    let matched = directRows[0] || null;

    if (!matched) {
      const [allRows] = await queryWithTimeout("SELECT * FROM business_cards");
      matched =
        allRows.find((row) =>
          normalizeCardSlugMatch(row, target, normalizedNameTarget),
        ) || null;
    }

    if (!matched) {
      return res.status(404).json({ message: "Card not found." });
    }

    return res.json(mapCardRow(matched));
  } catch (err) {
    console.error(
      "GET /api/public/cards/:slugOrId failed:",
      err?.message || err,
    );
    const status = err?.message === "DB_QUERY_TIMEOUT" ? 504 : 500;
    return res.status(status).json({ message: "Failed to load card." });
  }
});

// JSON error handler for CORS (and fallback for other errors)
app.use((err, _req, res, next) => {
  if (err?.message?.startsWith("Not allowed by CORS")) {
    return res.status(403).json({ message: err.message });
  }
  if (res.headersSent) {
    return next(err);
  }
  console.error("Unhandled Express error:", err);
  return res
    .status(err?.status || 500)
    .json({ message: err?.message || "Internal server error." });
});

// Keep this single startup block at the very bottom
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
