import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const sslConfig = {
  rejectUnauthorized: true,
  minVersion: "TLSv1.2",
};

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD ?? "",
  ssl: sslConfig,
  waitForConnections: true,
  connectionLimit: 10,
};

const dbName = process.env.DB_NAME || "aaryans_cards";

export const pool = mysql.createPool({
  ...dbConfig,
  database: dbName,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  maxIdle: 5,
  idleTimeout: 60000,
});

export async function initializeDatabase() {
  const adminConn = await mysql.createConnection(dbConfig);
  try {
    await adminConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  } finally {
    await adminConn.end();
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS departments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS business_cards (
      id VARCHAR(64) PRIMARY KEY,
      full_name VARCHAR(150) NOT NULL,
      title VARCHAR(150) NOT NULL,
      department VARCHAR(120) NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      address TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [rows] = await pool.query("SELECT COUNT(*) AS count FROM admins");
  if (rows[0].count === 0) {
    const defaultUser = process.env.DEFAULT_ADMIN_USERNAME || "admin";
    const defaultPass = process.env.DEFAULT_ADMIN_PASSWORD || "Admin@12345";
    const passwordHash = await bcrypt.hash(defaultPass, 10);

    await pool.query(
      "INSERT INTO admins (username, password_hash) VALUES (?, ?)",
      [defaultUser, passwordHash],
    );
    console.log(`Seeded default admin user: ${defaultUser}`);
  }
}
