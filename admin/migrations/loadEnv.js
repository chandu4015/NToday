const fs = require('fs');
const path = require('path');

/**
 * Parses and loads .env.local and .env files from admin root without overwriting
 * variables already defined in the OS shell environment.
 */
function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const content = fs.readFileSync(filePath, 'utf8');
  const parsed = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    parsed[key] = val;
  }
  return parsed;
}

function loadAdminEnv(baseDir = path.resolve(__dirname, '..')) {
  const candidates = [
    path.join(baseDir, '.env'),
    path.join(baseDir, '.env.local'),
  ];
  const merged = {};
  for (const candidate of candidates) {
    Object.assign(merged, parseEnvFile(candidate));
  }
  for (const [key, value] of Object.entries(merged)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

module.exports = {
  loadAdminEnv,
  parseEnvFile,
};
