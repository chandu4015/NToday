const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const SECURITY_CONFIG_FILE = 'network_security_config.xml';

/**
 * Extracts hostname from EXPO_PUBLIC_AUTH_API_URL only if it uses plain http://
 * (for local LAN dev/preview testing before deploying backend over HTTPS).
 */
function getLocalHttpHost() {
  const raw = (process.env.EXPO_PUBLIC_AUTH_API_URL || '').trim();
  if (!raw.startsWith('http://')) {
    return null;
  }
  try {
    return new URL(raw).hostname || null;
  } catch {
    return null;
  }
}

module.exports = function withLocalDevNetworkSecurity(config) {
  const httpHost = getLocalHttpHost();
  if (!httpHost) {
    return config;
  }

  const hosts = Array.from(new Set(['10.0.2.2', 'localhost', '127.0.0.1', httpHost]));

  const withManifest = withAndroidManifest(config, (modConfig) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(modConfig.modResults);
    mainApplication.$['android:networkSecurityConfig'] = '@xml/network_security_config';
    return modConfig;
  });

  return withDangerousMod(withManifest, [
    'android',
    async (modConfig) => {
      const xmlDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml'
      );
      fs.mkdirSync(xmlDir, { recursive: true });
      const domainsXml = hosts
        .map((host) => `    <domain includeSubdomains="false">${host}</domain>`)
        .join('\n');
      const xmlContent = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
${domainsXml}
  </domain-config>
</network-security-config>
`;
      fs.writeFileSync(path.join(xmlDir, SECURITY_CONFIG_FILE), xmlContent, 'utf8');
      return modConfig;
    },
  ]);
};
