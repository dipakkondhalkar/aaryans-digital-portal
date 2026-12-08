import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import * as OTPAuth from "otpauth";

import { pool, initializeDatabase } from "./db.js";
import { requireAdmin } from "./middleware/auth.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
  }),
);
app.use(express.json());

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

function mapCardRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    title: row.title,
    email: row.email || "",
    phone: row.phone || "",
    address: row.address || "",
    bloodGroup: row.blood_group || "",
    emergencyNumber: row.emergency_number || "",
    status: row.status || "approved",
    createdAt: row.created_at,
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
      process.env.JWT_SECRET,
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
1B. ADMIN LOGIN — STEP 2 (VERIFY 6-DIGIT AUTHENTICATOR OTP)
   ========================================================= */
app.post("/api/admin/verify-otp", async (req, res) => {
  try {
    const { pendingToken, otp } = req.body || {};

    if (!pendingToken || !otp) {
      return res
        .status(400)
        .json({ message: "Session token and 6-digit OTP are required." });
    }

    let decoded;
    try {
      decoded = jwt.verify(pendingToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
    } catch {
      return res
        .status(401)
        .json({ message: "Login step timed out. Please sign in again." });
    }

    if (decoded?.stage !== "totp_pending" || !decoded?.id) {
      return res.status(401).json({ message: "Invalid authentication step." });
    }

    const [rows] = await pool.query(
      "SELECT id, username, totp_secret FROM admins WHERE id = ? LIMIT 1",
      [decoded.id],
    );

    const admin = rows[0];
    if (!admin || !admin.totp_secret) {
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

    const token = jwt.sign(
      { id: admin.id, username: admin.username },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "7d" },
    );

    return res.json({
      token,
      admin: { id: admin.id, username: admin.username },
    });
  } catch (err) {
    console.error("OTP verification error:", err);
    return res
      .status(500)
      .json({ message: "Server error verifying authenticator OTP." });
  }
});

/* =========================================================
2. UPDATE ADMIN CREDENTIALS (Protected)
   ========================================================= */
app.put("/api/admin/credentials", requireAdmin, async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || String(username).trim().length < 4) {
      return res
        .status(400)
        .json({ message: "Username must be at least 4 characters." });
    }

    if (password && String(password).length > 0) {
      if (String(password).length < 8) {
        return res
          .status(400)
          .json({ message: "Password must be at least 8 characters." });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      await pool.query(
        "UPDATE admins SET username = ?, password_hash = ? WHERE id = ?",
        [String(username).trim(), passwordHash, req.admin.id],
      );
    } else {
      await pool.query("UPDATE admins SET username = ? WHERE id = ?", [
        String(username).trim(),
        req.admin.id,
      ]);
    }

    res.json({
      message: "Credentials updated.",
      username: String(username).trim(),
    });
  } catch (err) {
    console.error("Credentials update error:", err);
    res.status(500).json({ message: "Failed to update credentials." });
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
    const {
      id,
      fullName,
      full_name,
      title,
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
    const cleanPhone = String(phone || "").trim();
    const cleanBlood = String(bloodGroup || blood_group || "").trim();
    const cleanEmergency = String(
      emergencyNumber || emergency_number || "",
    ).trim();

    if (!cleanName || !cleanTitle || !cleanPhone) {
      return res
        .status(400)
        .json({ message: "Full name, designation, and phone are required." });
    }

    const cardId = id || String(Date.now());
    const nextStatus = ["pending", "approved", "rejected"].includes(status)
      ? status
      : "approved";

    await pool.query(
      `INSERT INTO business_cards
         (id, full_name, title, email, phone, address, blood_group, emergency_number, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cardId,
        cleanName,
        cleanTitle,
        email ? String(email).trim() : "",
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
    console.error("Create card error:", err);
    res.status(500).json({ message: err?.message || "Failed to save card." });
  }
});

/* =========================================================
5. UPDATE CARD BY ADMIN (Protected)
   ========================================================= */
app.put("/api/cards/:id", requireAdmin, async (req, res) => {
  try {
    const {
      fullName,
      full_name,
      title,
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
    const cleanPhone = String(phone || existingRows[0].phone || "").trim();
    const cleanBlood = String(
      bloodGroup ?? blood_group ?? existingRows[0].blood_group ?? "",
    ).trim();
    const cleanEmergency = String(
      emergencyNumber ??
        emergency_number ??
        existingRows[0].emergency_number ??
        "",
    ).trim();

    await pool.query(
      `UPDATE business_cards
       SET full_name = ?, title = ?, email = ?, phone = ?, address = ?,
           blood_group = ?, emergency_number = ?, status = ?
       WHERE id = ?`,
      [
        cleanName,
        cleanTitle,
        email !== undefined
          ? String(email).trim()
          : existingRows[0].email || "",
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
8. PUBLIC FORM SUBMISSION (Always saved as 'pending')
   ========================================================= */
app.post("/api/public/cards", async (req, res) => {
  try {
    const {
      fullName,
      full_name,
      title,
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
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    const cleanEmail = email ? String(email).trim() : "";
    const cleanAddress = address ? String(address).trim() : "";
    const cleanBlood = String(bloodGroup || blood_group || "").trim();
    const cleanEmergency = String(
      emergencyNumber || emergency_number || "",
    ).replace(/\D/g, "");

    if (!cleanName || !cleanTitle || cleanPhone.length !== 10) {
      return res.status(400).json({
        message:
          "Full name, designation, and a valid 10-digit phone number are required.",
      });
    }

    const cardId = String(Date.now());

    await pool.query(
      `INSERT INTO business_cards
         (id, full_name, title, email, phone, address, blood_group, emergency_number, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        cardId,
        cleanName,
        cleanTitle,
        cleanEmail,
        cleanPhone,
        cleanAddress,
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
    console.error("Public card submit error:", err);
    res.status(500).json({ message: err?.message || "Failed to submit card." });
  }
});

/* =========================================================
9. PUBLIC CARD LOOKUP BY ID OR NAME SLUG (Approved only)
   ========================================================= */
app.get("/api/public/cards/:slugOrId", async (req, res) => {
  try {
    const target = String(req.params.slugOrId || "").toLowerCase();
    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE status = 'approved'",
    );

    const matched = rows.find((row) => {
      const rowId = String(row.id || "").toLowerCase();
      const nameSlug = String(row.full_name || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "");
      return rowId === target || nameSlug === target;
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
