const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { loadAdminEnv } = require('./loadEnv');
const { hashPassword } = require('../lib/passwordCore');

function getDbConfig() {
  loadAdminEnv();
  const host = (process.env.DB_HOST || '127.0.0.1').trim();
  const port = Number(process.env.DB_PORT || '3306');
  const user = (process.env.DB_USER || '').trim();
  const password = process.env.DB_PASSWORD ?? '';
  const database = (process.env.DB_NAME || '').trim();

  if (!user || !database) {
    throw new Error(
      'DB_USER and DB_NAME must be configured in admin/.env.local before running migrations.'
    );
  }

  return { host, port, user, password, database };
}

async function ensureCommentModerationColumns(conn) {
  const [cols] = await conn.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'comments'`
  );
  const existing = new Set(cols.map((row) => String(row.COLUMN_NAME).toLowerCase()));

  const additions = [
    { name: 'article_id', ddl: 'ADD COLUMN article_id VARCHAR(128) NULL' },
    { name: 'user_name', ddl: 'ADD COLUMN user_name VARCHAR(255) NULL' },
    { name: 'content', ddl: 'ADD COLUMN content TEXT NULL' },
    { name: 'likes_count', ddl: 'ADD COLUMN likes_count INT NOT NULL DEFAULT 0' },
    {
      name: 'status',
      ddl: "ADD COLUMN status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved'",
    },
  ];

  for (const col of additions) {
    if (!existing.has(col.name)) {
      await conn.query(`ALTER TABLE comments ${col.ddl}`);
      console.log(`[admin-migrate] Added missing column comments.${col.name}`);
    }
  }
}

async function seedDefaultAdminEditor(conn) {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'NTODAY Admin').trim();
  const channelId = (process.env.NEXT_PUBLIC_CHANNEL_ID || 'ntoday-news').trim();

  if (!email || !password) {
    console.log(
      '[admin-migrate] ADMIN_EMAIL or ADMIN_PASSWORD not set — skipped initial editor seed (use `npm run create-editor` later).'
    );
    return;
  }

  const [existingRows] = await conn.execute(
    'SELECT id FROM editors WHERE email = ? LIMIT 1',
    [email]
  );

  if (existingRows.length > 0) {
    console.log(`[admin-migrate] Editor already exists: ${email}`);
    return;
  }

  const passwordHash = hashPassword(password);
  const id = crypto.randomUUID();

  await conn.execute(
    `INSERT INTO editors (id, email, name, password_hash, role, channel_id, is_active)
     VALUES (?, ?, ?, ?, 'admin', ?, 1)`,
    [id, email, name, passwordHash, channelId]
  );
  console.log(`[admin-migrate] Created initial admin editor: ${email}`);
}

async function runMigrations() {
  const cfg = getDbConfig();

  // Attempt creating database if user privileges allow; ignore permission error when shared DB already exists
  const bootstrapConn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    charset: 'utf8mb4',
  });
  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    if (err.code !== 'ER_DBACCESS_DENIED_ERROR') {
      throw err;
    }
  } finally {
    await bootstrapConn.end();
  }

  const conn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  try {
    const schemaPath = path.resolve(__dirname, '..', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await conn.query(schemaSql);
    await ensureCommentModerationColumns(conn);
    await seedDefaultAdminEditor(conn);
    console.log('[admin-migrate] MySQL tables & default channel/categories ready.');
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[admin-migrate] Failed:', err.message);
      process.exit(1);
    });
}

module.exports = { runMigrations };
