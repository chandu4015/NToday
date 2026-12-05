const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { hashPassword, verifyPassword } = require('../lib/passwordCore');
const { parseEnvFile } = require('../migrations/loadEnv');

test('hashPassword and verifyPassword work securely with random salts', () => {
  const hash1 = hashPassword('MySecretPass123!');
  const hash2 = hashPassword('MySecretPass123!');

  assert.ok(hash1.startsWith('scrypt$'));
  assert.notEqual(hash1, hash2);
  assert.equal(verifyPassword('MySecretPass123!', hash1), true);
  assert.equal(verifyPassword('WrongPassword', hash1), false);
  assert.equal(verifyPassword('MySecretPass123!', 'invalid-format'), false);
  assert.throws(() => hashPassword('12345'), /at least 6 characters/);
});

test('parseEnvFile strips quotes and skips comments', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ntoday-admin-env-'));
  const envPath = path.join(tmpDir, '.env.local');
  try {
    fs.writeFileSync(
      envPath,
      '# comment\nDB_HOST=127.0.0.1\nDB_NAME="ntoday_news"\nDB_PASSWORD=\'secret123\'\n',
      'utf8'
    );
    const parsed = parseEnvFile(envPath);
    assert.deepEqual(parsed, {
      DB_HOST: '127.0.0.1',
      DB_NAME: 'ntoday_news',
      DB_PASSWORD: 'secret123',
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('admin schema.sql defines required MySQL tables and default categories', () => {
  const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  for (const table of ['channels', 'categories', 'editors', 'articles', 'comments']) {
    assert.match(schemaSql, new RegExp(`CREATE TABLE IF NOT EXISTS\\s+${table}`, 'i'));
  }
  assert.match(schemaSql, /utf8mb4_unicode_ci/);
  assert.match(schemaSql, /'cat-politics'/);
  assert.match(schemaSql, /'cat-andhra'/);
});
