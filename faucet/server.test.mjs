import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { validAddress, validMainnetAddress } from './address.mjs';
import { Ledger } from './ledger.mjs';
import { configFromEnv, createFaucet } from './server.mjs';

const address = 'CaGoTLXeYqiyzhQVT2kgy1TwpTqP2okCHZX';
const other = 'CaGoTLXeYqiyzhQVT2kgy1TwpTqP2okCHZY';
const txid = 'a'.repeat(64);
const origin = 'https://faucet.catecash.com';
const env = { PUBLIC_ORIGIN: origin, TURNSTILE_SITE_KEY: 'public', TURNSTILE_SECRET_KEY: 'private', PAYOUT_URL: 'https://payout.internal/claim', PAYOUT_TOKEN: 'payout-secret', FAUCET_ENABLED: 'true' };

async function invoke(server, { method = 'POST', address: destination = address, ip = '192.0.2.1', requestOrigin = origin } = {}) {
  const request = Readable.from([JSON.stringify({ address: destination, turnstileToken: 'token' })]);
  request.method = method;
  request.url = '/api/claim';
  request.headers = { origin: requestOrigin, 'content-type': 'application/json', 'x-faucet-client-ip': ip };
  return new Promise(resolve => {
    const response = {
      headers: {},
      setHeader(name, value) { this.headers[name] = value; },
      writeHead(status) { this.status = status; },
      end(body) { resolve({ status: this.status, body: JSON.parse(body) }); }
    };
    server.emit('request', request, response);
  });
}

test('validates the Catecash mainnet prefix and checksum', () => {
  assert.equal(validMainnetAddress(address), true);
  assert.equal(validMainnetAddress(other), false);
  assert.equal(validMainnetAddress('t1YF9mWQ'), false);
});

test('separates address formats and payout networks', async () => {
  const examples = {
    devnet: 'yPeC241BhV8S3oRB58xPobSFzJXkhYxwhKK',
    testnet: 'EMHKsQKxJbucJ4NBdJ9xZ9ZdDayLWutX19e',
    mainnet: address
  };
  for (const [network, destination] of Object.entries(examples)) {
    assert.equal(validAddress(destination, network), true);
    for (const other of Object.keys(examples).filter(name => name !== network)) assert.equal(validAddress(destination, other), false);
    const directory = mkdtempSync(join(tmpdir(), `cate-${network}-`));
    const requestOrigin = `https://faucet${network === 'mainnet' ? '' : `-${network}`}.catecash.com`;
    const calls = [];
    const fetchImpl = async (url, options) => {
      if (url.includes('siteverify')) return { ok: true, json: async () => ({ success: true, hostname: new URL(requestOrigin).hostname, action: 'claim' }) };
      calls.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ txid }) };
    };
    const server = createFaucet(configFromEnv({ ...env, CATE_NETWORK: network, PUBLIC_ORIGIN: requestOrigin, DATA_DIR: directory }), { fetchImpl });
    try {
      assert.equal((await invoke(server, { address: examples[network === 'devnet' ? 'testnet' : 'devnet'], requestOrigin })).status, 400);
      assert.equal((await invoke(server, { address: destination, requestOrigin })).status, 200);
      assert.equal(calls[0].network, `catecash-${network}`);
    } finally { rmSync(directory, { recursive: true, force: true }); }
  }
});

test('requires complete configuration before opening', () => {
  assert.throws(() => configFromEnv({ ...env, TURNSTILE_SECRET_KEY: '' }));
  assert.throws(() => configFromEnv({ ...env, PAYOUT_URL: 'http://example.com/pay' }));
});

test('reads mounted secrets in preference to environment values', () => {
  const directory = mkdtempSync(join(tmpdir(), 'faucet-secrets-'));
  try {
    const turnstileFile = join(directory, 'turnstile');
    const payoutFile = join(directory, 'payout');
    writeFileSync(turnstileFile, 'mounted-turnstile\n');
    writeFileSync(payoutFile, 'mounted-payout\n');
    const config = configFromEnv({
      ...env,
      TURNSTILE_SECRET_KEY_FILE: turnstileFile,
      PAYOUT_TOKEN_FILE: payoutFile
    });
    assert.equal(config.secretKey, 'mounted-turnstile');
    assert.equal(config.payoutToken, 'mounted-payout');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('ledger enforces cooldowns, daily cap, lifetime cap, and ambiguous payout lock', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-faucet-'));
  try {
    const ledger = new Ledger(directory);
    const time = Date.UTC(2026, 10, 24);
    const request = { address, ipHash: 'one', now: time, amountAtoms: 10_000_000n, addressCooldownMs: 86_400_000, ipCooldownMs: 86_400_000, dailyCapAtoms: 20_000_000n, totalCapAtoms: 30_000_000n };
    assert.equal(ledger.evaluate(request).allowed, true);
    ledger.reserve({ id: 'first', address, ipHash: 'one', amountAtoms: '10000000', createdAt: time });
    assert.equal(ledger.evaluate(request).reason, 'cooldown');
    assert.equal(ledger.evaluate({ ...request, address: 'other', ipHash: 'two' }).reason, 'busy');
    ledger.mark('first', 'submitted', txid);
    assert.equal(new Ledger(directory).evaluate({ ...request, address: 'other', ipHash: 'two' }).allowed, true);
    ledger.reserve({ id: 'second', address: 'other', ipHash: 'two', amountAtoms: '10000000', createdAt: time });
    ledger.mark('second', 'submitted', txid);
    assert.equal(ledger.evaluate({ ...request, address: 'third', ipHash: 'three' }).reason, 'daily_limit');
    assert.equal(ledger.evaluate({ ...request, address: 'third', ipHash: 'three', now: time + 86_400_000 }).allowed, true);
    ledger.reserve({ id: 'third', address: 'third', ipHash: 'three', amountAtoms: '10000000', createdAt: time + 86_400_000 });
    ledger.mark('third', 'submitted', txid);
    assert.equal(ledger.evaluate({ ...request, address: 'fourth', ipHash: 'four', now: time + 86_400_000 }).reason, 'total_limit');
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('claim verifies Turnstile, pays once, then applies cooldown', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-faucet-'));
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.includes('siteverify')) return { ok: true, json: async () => ({ success: true, hostname: 'faucet.catecash.com', action: 'claim' }) };
    return { ok: true, json: async () => ({ txid }) };
  };
  const server = createFaucet(configFromEnv({ ...env, DATA_DIR: directory }), { fetchImpl });
  try {
    const first = await invoke(server, { address });
    assert.equal(first.status, 200);
    assert.equal(first.body.txid, txid);
    assert.equal(calls.length, 2);
    assert.equal(JSON.parse(calls[1].options.body).amountAtoms, '10000000');
    const second = await invoke(server, { address });
    assert.equal(second.status, 429);
    assert.equal(calls.length, 2);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('a timed out or ambiguous payout stays reserved across restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-faucet-'));
  let calls = 0;
  const fetchImpl = async url => {
    calls++;
    if (url.includes('siteverify')) return { ok: true, json: async () => ({ success: true, hostname: 'faucet.catecash.com', action: 'claim' }) };
    throw new Error('network timeout');
  };
  const config = configFromEnv({ ...env, DATA_DIR: directory });
  const server = createFaucet(config, { fetchImpl });
  try {
    const response = await invoke(server, { address, ip: '192.0.2.2' });
    assert.equal(response.status, 503);
    assert.equal(new Ledger(directory).claims[0].state, 'reserved');
    assert.equal(calls, 2);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
