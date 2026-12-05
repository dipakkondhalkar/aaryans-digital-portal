import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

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

function mapCardRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    title: row.title,
    email: row.email,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at,
  };
}

app.post("/api/admin/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res
        .status(400)
        .json({ message: "Username and password required." });
    }

    const [rows] = await pool.query(
      "SELECT * FROM admins WHERE username = ? LIMIT 1",
      [username.trim()],
    );

    const admin = rows[0];
    if (!admin) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const token = jwt.sign(
      { id: admin.id, username: admin.username },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "7d" },
    );

    res.json({
      token,
      admin: { id: admin.id, username: admin.username },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error during login." });
  }
});

app.put("/api/admin/credentials", requireAdmin, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || username.trim().length < 4) {
      return res
        .status(400)
        .json({ message: "Username must be at least 4 characters." });
    }

    if (password && password.length > 0) {
      if (password.length < 8) {
        return res
          .status(400)
          .json({ message: "Password must be at least 8 characters." });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      await pool.query(
        "UPDATE admins SET username = ?, password_hash = ? WHERE id = ?",
        [username.trim(), passwordHash, req.admin.id],
      );
    } else {
      await pool.query("UPDATE admins SET username = ? WHERE id = ?", [
        username.trim(),
        req.admin.id,
      ]);
    }

    res.json({ message: "Credentials updated.", username: username.trim() });
  } catch (err) {
    console.error("Credentials update error:", err);
    res.status(500).json({ message: "Failed to update credentials." });
  }
});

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

app.post("/api/cards", requireAdmin, async (req, res) => {
  try {
    const { id, fullName, title, email, phone, address } = req.body;
    const cardId = id || String(Date.now());

    await pool.query(
      `INSERT INTO business_cards (id, full_name, title, email, phone, address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cardId, fullName, title, email, phone, address],
    );

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [cardId],
    );
    res.status(201).json(mapCardRow(rows[0]));
  } catch (err) {
    console.error("Create card error:", err);
    res.status(500).json({ message: "Failed to save card." });
  }
});

app.put("/api/cards/:id", requireAdmin, async (req, res) => {
  try {
    const { fullName, title, email, phone, address } = req.body;
    await pool.query(
      `UPDATE business_cards
       SET full_name = ?, title = ?, email = ?, phone = ?, address = ?
       WHERE id = ?`,
      [fullName, title, email, phone, address, req.params.id],
    );

    const [rows] = await pool.query(
      "SELECT * FROM business_cards WHERE id = ?",
      [req.params.id],
    );
    res.json(mapCardRow(rows[0]));
  } catch (err) {
    console.error("Update card error:", err);
    res.status(500).json({ message: "Failed to update card." });
  }
});

app.delete("/api/cards/:id", requireAdmin, async (req, res) => {
  try {
    await pool.query("DELETE FROM business_cards WHERE id = ?", [
      req.params.id,
    ]);
    res.json({ message: "Card deleted." });
  } catch (err) {
    console.error("Delete card error:", err);
    res.status(500).json({ message: "Failed to delete card." });
  }
});

app.get("/api/public/cards/:slugOrId", async (req, res) => {
  try {
    const target = String(req.params.slugOrId || "").toLowerCase();
    const [rows] = await pool.query("SELECT * FROM business_cards");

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
    res.status(500).json({ message: "Failed to fetch public card." });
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
