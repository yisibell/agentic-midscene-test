import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { config } from 'dotenv';

config({ quiet: true });

const refreshWindow = 10 * 60 * 1000;

async function checkSession() {
  if (process.env.MIDSCENE_MODEL_AUTH_MODE?.trim() !== 'siwc') return;

  // Midscene 1.20.1 only exposes the atomic credential store and token
  // manager internally. Resolve the same core installation as the web agent.
  const require = createRequire(import.meta.url);
  const web = createRequire(require.resolve('@midscene/web/playwright/agent'));
  const dir = join(dirname(web.resolve('@midscene/core')), 'ai-model/service-caller/openai/siwc');
  const { getCredentialStorage } = require(join(dir, 'credential-storage.js'));
  const { siwcTokenManager } = require(join(dir, 'token-manager.js'));
  const storage = await getCredentialStorage();
  const { credentials } = await storage.read();
  if (Number.isFinite(credentials.expires_at) &&
      credentials.expires_at > Date.now() + refreshWindow) {
    console.log('[pretest] Midscene session valid.');
    return;
  }

  console.log('[pretest] Refreshing Midscene session...');
  await siwcTokenManager.refreshAccessToken(credentials.access_token, {
    httpProxy: process.env.MIDSCENE_MODEL_HTTP_PROXY?.trim(),
    socksProxy: process.env.MIDSCENE_MODEL_SOCKS_PROXY?.trim(),
  });
  const saved = await storage.read();
  if (!(saved.credentials.expires_at > Date.now())) {
    throw new Error('Invalid session expiry');
  }
  console.log('[pretest] Midscene session refreshed.');
}

try {
  await checkSession();
} catch (error) {
  // Raw OAuth errors can contain sensitive response bodies.
  if (error.code === 'MODULE_NOT_FOUND') {
    console.error('[pretest] Cannot load Midscene SIWC modules. Check the installed Midscene version.');
  } else {
    const status = error.message?.match(/HTTP status: \d{3}/)?.[0];
    console.error('[pretest] Midscene session check failed.', status ?? '',
      'Check the proxy and network, or sign in again with midscene model siwc login.');
  }
  process.exitCode = 1;
}
