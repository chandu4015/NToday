const crypto = require('crypto');
const mysql = require('mysql2/promise');
const { loadAdminEnv } = require('../migrations/loadEnv');
const { hashPassword } = require('../lib/passwordCore');

function parseCliArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      result[key] = next;
      i += 1;
    } else {
      result[key] = 'true';
    }
  }
  return result;
}

async function main() {
  loadAdminEnv();
  const args = parseCliArgs(process.argv.slice(2));

  const email = String(args.email || '').trim().toLowerCase();
  const password = String(args.password || '');
  const name = String(args.name || 'NTODAY Editor').trim();
  const role = args.role === 'admin' ? 'admin' : 'editor';
  const channelId = String(args.channel || process.env.NEXT_PUBLIC_CHANNEL_ID || 'ntoday-news').trim();

  if (!email || !password) {
    console.error(
      'Usage: npm run create-editor -- --email editor@ntodaynews.com --password "StrongPassword" [--role admin|editor] [--name "Reporter Name"]'
    );
    process.exit(1);
  }

  const conn = await mysql.createConnection({
    host: (process.env.DB_HOST || '127.0.0.1').trim(),
    port: Number(process.env.DB_PORT || '3306'),
    user: (process.env.DB_USER || '').trim(),
    password: process.env.DB_PASSWORD ?? '',
    database: (process.env.DB_NAME || '').trim(),
    charset: 'utf8mb4',
  });

  try {
    const passwordHash = hashPassword(password);
    const [existing] = await conn.execute('SELECT id FROM editors WHERE email = ? LIMIT 1', [email]);

    if (existing.length > 0) {
      await conn.execute(
        'UPDATE editors SET name = ?, password_hash = ?, role = ?, channel_id = ?, is_active = 1 WHERE email = ?',
        [name, passwordHash, role, channelId, email]
      );
      console.log(`[create-editor] Updated editor account: ${email} (${role})`);
    } else {
      const id = crypto.randomUUID();
      await conn.execute(
        `INSERT INTO editors (id, email, name, password_hash, role, channel_id, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [id, email, name, passwordHash, role, channelId]
      );
      console.log(`[create-editor] Created editor account: ${email} (${role})`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('[create-editor] Error:', err.message);
  process.exit(1);
});
