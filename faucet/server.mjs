import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createHmac, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { validAddress } from './address.mjs';
import { networkConfig } from './networks.mjs';
import { Ledger } from './ledger.mjs';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/cat.webp', ['cat.webp', 'image/webp']]
]);
const atoms = value => {
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(String(value))) throw new Error('Invalid CATE amount');
  const [whole, part = ''] = String(value).split('.');
  return BigInt(whole) * 100_000_000n + BigInt(part.padEnd(8, '0'));
};
const positiveHours = value => {
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 8760) throw new Error('Invalid cooldown');
  return hours * 3_600_000;
};

export function configFromEnv(env = process.env) {
  const network = env.CATE_NETWORK || 'mainnet';
  networkConfig(network);
  const secret = name => env[`${name}_FILE`] ? readFileSync(env[`${name}_FILE`], 'utf8').trim() : env[name];
  const origin = new URL(env.PUBLIC_ORIGIN || 'https://faucet.catecash.com');
  if (origin.protocol !== 'https:' || origin.pathname !== '/') throw new Error('PUBLIC_ORIGIN must be HTTPS origin');
  const config = {
    host: env.HOST || '127.0.0.1', port: Number(env.PORT || 3080), origin: origin.origin,
    siteKey: env.TURNSTILE_SITE_KEY || '', secretKey: secret('TURNSTILE_SECRET_KEY') || '',
    payoutUrl: env.PAYOUT_URL || '', payoutToken: secret('PAYOUT_TOKEN') || '',
    network, enabled: env.FAUCET_ENABLED === 'true', dataDir: resolve(env.DATA_DIR || './data'),
    amountAtoms: atoms(env.CLAIM_CATE || '0.1'),
    addressCooldownMs: positiveHours(env.ADDRESS_COOLDOWN_HOURS || '24'),
    ipCooldownMs: positiveHours(env.IP_COOLDOWN_HOURS || '24'),
    dailyCapAtoms: atoms(env.MAX_CATE_PER_DAY || '1'),
    totalCapAtoms: atoms(env.MAX_CATE_TOTAL || '10')
  };
  if (!Number.isSafeInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error('Invalid port');
  if (config.amountAtoms !== 10_000_000n || config.dailyCapAtoms > 100_000_000n || config.totalCapAtoms > 1_000_000_000n ||
      config.amountAtoms > config.dailyCapAtoms || config.dailyCapAtoms > config.totalCapAtoms) throw new Error('Invalid payout limits');
  if (config.enabled) {
    if (!config.siteKey || !config.secretKey || !config.payoutUrl || !config.payoutToken) throw new Error('Enabled faucet needs Turnstile and payout credentials');
    const payout = new URL(config.payoutUrl);
    if (payout.protocol !== 'https:' && !(payout.protocol === 'http:' && ['127.0.0.1', 'localhost', '::1'].includes(payout.hostname))) throw new Error('Payout URL must use HTTPS or loopback');
  }
  return config;
}

async function bodyJson(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') throw Object.assign(new Error('JSON required'), { status: 415 });
  let content = '';
  for await (const chunk of request) {
    content += chunk;
    if (content.length > 4096) throw Object.assign(new Error('Request too large'), { status: 413 });
  }
  try { return JSON.parse(content); }
  catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}

export function createFaucet(config, { fetchImpl = fetch, ledger = new Ledger(config.dataDir), now = Date.now } = {}) {
  const send = (response, status, value, headers = {}) => {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers });
    response.end(JSON.stringify(value));
  };
  return createServer(async (request, response) => {
    const url = new URL(request.url, config.origin);
    response.setHeader('referrer-policy', 'no-referrer');
    response.setHeader('x-frame-options', 'DENY');
    response.setHeader('content-security-policy', "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data:; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    if (request.method === 'GET' && assets.has(url.pathname)) {
      const [name, contentType] = assets.get(url.pathname);
      try {
        const data = await readFile(join(publicDir, name));
        response.writeHead(200, { 'content-type': contentType, 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' });
        response.end(data);
      } catch { send(response, 500, { error: 'Page unavailable' }); }
      return;
    }
    if (request.method === 'GET' && url.pathname === '/api/config') {
      send(response, 200, { enabled: config.enabled, network: config.network, networkLabel: networkConfig(config.network).label, siteKey: config.siteKey, amount: Number(config.amountAtoms) / 100_000_000, addressCooldownHours: config.addressCooldownMs / 3_600_000, maxPerDay: Number(config.dailyCapAtoms) / 100_000_000 });
      return;
    }
    if (request.method !== 'POST' || url.pathname !== '/api/claim') { send(response, 404, { error: 'Not found' }); return; }
    if (!config.enabled) { send(response, 503, { error: 'Faucet is not open yet' }); return; }
    if (request.headers.origin !== config.origin) { send(response, 403, { error: 'Invalid origin' }); return; }
    const clientIp = request.headers['x-faucet-client-ip'];
    if (typeof clientIp !== 'string' || !/^[0-9a-fA-F:.]{3,45}$/.test(clientIp)) { send(response, 503, { error: 'Client address unavailable' }); return; }
    try {
      const input = await bodyJson(request);
      const address = input?.address?.trim();
      const token = input?.turnstileToken;
      if (!validAddress(address, config.network)) { send(response, 400, { error: `Enter a valid Catecash ${config.network} transparent address` }); return; }
      if (typeof token !== 'string' || token.length < 1 || token.length > 2048) { send(response, 400, { error: 'Complete the verification' }); return; }
      const ipHash = createHmac('sha256', config.payoutToken).update(clientIp).digest('hex');
      const limits = { address, ipHash, now: now(), amountAtoms: config.amountAtoms, addressCooldownMs: config.addressCooldownMs, ipCooldownMs: config.ipCooldownMs, dailyCapAtoms: config.dailyCapAtoms, totalCapAtoms: config.totalCapAtoms };
      const early = ledger.evaluate(limits);
      if (!early.allowed) { send(response, early.reason === 'cooldown' ? 429 : 503, early); return; }
      const verification = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret: config.secretKey, response: token, remoteip: clientIp }),
        signal: AbortSignal.timeout(10_000)
      });
      if (!verification.ok) throw new Error('Verification service unavailable');
      const result = await verification.json();
      if (result.success !== true || result.hostname !== new URL(config.origin).hostname || result.action !== 'claim') { send(response, 403, { error: 'Verification failed. Please try again.' }); return; }
      const final = ledger.evaluate({ ...limits, now: now() });
      if (!final.allowed) { send(response, final.reason === 'cooldown' ? 429 : 503, final); return; }
      const claim = { id: randomUUID(), address, ipHash, createdAt: now(), amountAtoms: config.amountAtoms.toString() };
      ledger.reserve(claim);
      try {
        const payout = await fetchImpl(config.payoutUrl, {
          method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${config.payoutToken}`, 'idempotency-key': claim.id },
          body: JSON.stringify({ id: claim.id, network: networkConfig(config.network).chain, address, amountAtoms: claim.amountAtoms }),
          signal: AbortSignal.timeout(30_000)
        });
        const receipt = await payout.json();
        if (!payout.ok || !/^[0-9a-fA-F]{64}$/.test(receipt.txid || '')) throw new Error('Payout needs reconciliation');
        ledger.mark(claim.id, 'submitted', receipt.txid.toLowerCase());
        send(response, 200, { state: 'submitted', txid: receipt.txid.toLowerCase(), amount: Number(config.amountAtoms) / 100_000_000 });
      } catch {
        // Keep the reservation. A timed out signer may have broadcast; never retry blindly.
        send(response, 503, { error: 'Claim pending operator review', claimId: claim.id });
      }
    } catch (error) {
      send(response, error.status || 503, { error: error.status ? error.message : 'Faucet service unavailable' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = configFromEnv();
  createFaucet(config).listen(config.port, config.host, () => console.log(`Catecash faucet listening on ${config.host}:${config.port} (${config.enabled ? 'enabled' : 'closed'})`));
}
