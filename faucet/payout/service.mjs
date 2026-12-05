import { createServer } from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validAddress } from '../address.mjs';
import { networkConfig } from '../networks.mjs';
import { readWallet } from './wallet.mjs';
import { loadSigner } from './signer.mjs';

const AMOUNT_ATOMS = '10000000';
const TXID = /^[0-9a-fA-F]{64}$/;
const HEX = /^[0-9a-fA-F]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class PayoutLedger {
  constructor(path) {
    this.path = path;
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    try { this.records = JSON.parse(readFileSync(path, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.records = [];
    }
    if (!Array.isArray(this.records)) throw new Error('Invalid payout ledger');
  }
  save() {
    const temporary = `${this.path}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    writeFileSync(temporary, JSON.stringify(this.records) + '\n', { flag: 'wx', mode: 0o600 });
    const fileFd = openSync(temporary, 'r');
    try { fsyncSync(fileFd); } finally { closeSync(fileFd); }
    renameSync(temporary, this.path);
    const dirFd = openSync(dirname(this.path), 'r');
    try { fsyncSync(dirFd); } finally { closeSync(dirFd); }
  }
  reserve(record) { this.records.push({ ...record, state: 'reserved' }); this.save(); }
  update(id, patch) {
    const record = this.records.find(item => item.id === id);
    if (!record) throw new Error('Unknown payout');
    Object.assign(record, patch);
    this.save();
  }
}

export function createRpc({ url, cookieFile, fetchImpl = fetch }) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url)) throw new Error('RPC must be local Zebra');
  return async (method, params = []) => {
    const cookie = cookieFile ? readFileSync(cookieFile, 'utf8').trim() : null;
    if (cookieFile && !/^[^:\s]+:.+$/.test(cookie)) throw new Error('Invalid Zebra RPC cookie');
    const response = await fetchImpl(url, {
      method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { authorization: `Basic ${Buffer.from(cookie).toString('base64')}` } : {}) },
      body: JSON.stringify({ jsonrpc: '2.0', id: 'catecash-faucet', method, params }),
      signal: AbortSignal.timeout(10_000)
    });
    if (!response.ok) throw new Error(`Zebra RPC HTTP ${response.status}`);
    const raw = await response.text();
    const data = JSON.parse(raw.replace(/"satoshis"\s*:\s*(\d+)/g, '"satoshis":"$1"'));
    if (data.error) throw new Error(`Zebra RPC rejected ${method}`);
    return data.result;
  };
}

async function verifiedUtxos(rpc, address, network) {
  const expected = networkConfig(network);
  const [info, genesis] = await Promise.all([rpc('getblockchaininfo'), rpc('getblockhash', [0])]);
  if (info?.chain !== expected.chain || String(genesis).toLowerCase() !== expected.genesis || !Number.isSafeInteger(info.blocks) || info.blocks < 1) throw new Error('Wrong or inactive Catecash network');
  const tip = info.blocks;
  const rows = await rpc('getaddressutxos', [{ addresses: [address] }]);
  if (!Array.isArray(rows) || rows.length > 100) throw new Error('Invalid UTXO response');
  const utxos = [];
  for (const item of rows) {
    if (item.address !== address || !TXID.test(String(item.txid)) || !HEX.test(String(item.script)) ||
      !Number.isSafeInteger(item.outputIndex) || item.outputIndex < 0 ||
      !Number.isSafeInteger(item.height) || item.height < 1 || item.height > tip ||
      !/^[1-9]\d*$/.test(String(item.satoshis))) throw new Error('Invalid UTXO data');
    const tx = await rpc('getrawtransaction', [item.txid, 1]);
    const coinbase = Boolean(tx?.vin?.[0]?.coinbase);
    if (tip - item.height + 1 < (coinbase ? 240 : 10)) continue;
    utxos.push({ txid: item.txid, index: item.outputIndex, script_hex: item.script, value: String(item.satoshis), height: item.height, coinbase });
  }
  utxos.sort((a, b) => BigInt(a.value) > BigInt(b.value) ? -1 : BigInt(a.value) < BigInt(b.value) ? 1 : 0);
  return { tip, utxos: utxos.slice(0, 20) };
}

function authorized(actual, expected) {
  if (typeof actual !== 'string' || !actual.startsWith('Bearer ')) return false;
  const left = createHash('sha256').update(actual.slice(7)).digest();
  const right = createHash('sha256').update(expected).digest();
  return timingSafeEqual(left, right);
}

async function readBody(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024) throw new Error('Oversized payout request');
  }
  return JSON.parse(body);
}

export function createPayoutService({ token, wallet, ledger, rpc, signer, network = 'mainnet', maxDailyAtoms = 100_000_000n, maxTotalAtoms = 1_000_000_000n, holderPolicy = null }) {
  const expected = networkConfig(network);
  if (!token || !wallet?.address || !wallet?.secret || !ledger || !rpc || !signer) throw new Error('Incomplete payout configuration');
  if (!validAddress(wallet.address, network) || maxDailyAtoms > 100_000_000n || maxTotalAtoms > 1_000_000_000n) throw new Error('Unsafe payout configuration');
  if (holderPolicy?.enabled && (network !== 'mainnet' || typeof holderPolicy.maxClaimAtoms !== 'bigint' || holderPolicy.maxClaimAtoms <= 0n ||
      typeof holderPolicy.maxDailyAtoms !== 'bigint' || holderPolicy.maxDailyAtoms < holderPolicy.maxClaimAtoms || holderPolicy.maxDailyAtoms > maxDailyAtoms ||
      typeof holderPolicy.maxTotalAtoms !== 'bigint' || holderPolicy.maxTotalAtoms < holderPolicy.maxDailyAtoms || holderPolicy.maxTotalAtoms > maxTotalAtoms)) {
    throw new Error('Unsafe holder payout policy');
  }
  return createServer(async (request, response) => {
    const send = (status, value) => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      response.end(JSON.stringify(value));
    };
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket?.remoteAddress)) return send(403, { error: 'Local access only' });
    const holder = request.url === '/holder-claim';
    if (request.method !== 'POST' || (!holder && request.url !== '/claim')) return send(404, { error: 'Not found' });
    if (!authorized(request.headers.authorization, token)) return send(401, { error: 'Unauthorized' });
    if (holder && !holderPolicy?.enabled) return send(503, { error: 'Holder payouts are closed' });
    if (request.headers['content-type']?.split(';')[0] !== 'application/json') return send(415, { error: 'JSON required' });
    try {
      const body = await readBody(request);
      const amountAtoms = holder ? body?.amountAtoms : AMOUNT_ATOMS;
      if (!UUID.test(body?.id) || request.headers['idempotency-key'] !== body.id || body.network !== expected.chain ||
          body.amountAtoms !== amountAtoms || (holder && (!/^[1-9]\d*$/.test(amountAtoms || '') || BigInt(amountAtoms) > holderPolicy.maxClaimAtoms)) ||
          !validAddress(body.address, network) || body.address === wallet.address) return send(400, { error: 'Invalid payout request' });
      const prior = ledger.records.find(item => item.id === body.id);
      if (prior) {
        if (prior.address !== body.address || prior.amountAtoms !== body.amountAtoms || Boolean(prior.kind === 'holder') !== holder) return send(409, { error: 'Idempotency conflict' });
        return prior.state === 'submitted' ? send(200, { txid: prior.txid }) : send(409, { error: 'Payout needs reconciliation' });
      }
      if (ledger.records.some(item => item.state === 'reserved' || item.state === 'signed')) return send(503, { error: 'Earlier payout needs reconciliation' });
      const active = ledger.records.filter(item => item.state !== 'failed');
      const currentDay = Math.floor(Date.now() / 86_400_000);
      const daily = active.filter(item => Math.floor(item.createdAt / 86_400_000) === currentDay)
        .reduce((sum, item) => sum + BigInt(item.amountAtoms), 0n);
      const total = active.reduce((sum, item) => sum + BigInt(item.amountAtoms), 0n);
      if (daily + BigInt(amountAtoms) > maxDailyAtoms || total + BigInt(amountAtoms) > maxTotalAtoms) return send(503, { error: 'Payout budget exhausted' });
      if (holder) {
        const holderActive = active.filter(item => item.kind === 'holder');
        const holderDaily = holderActive.filter(item => Math.floor(item.createdAt / 86_400_000) === currentDay)
          .reduce((sum, item) => sum + BigInt(item.amountAtoms), 0n);
        const holderTotal = holderActive.reduce((sum, item) => sum + BigInt(item.amountAtoms), 0n);
        if (holderDaily + BigInt(amountAtoms) > holderPolicy.maxDailyAtoms || holderTotal + BigInt(amountAtoms) > holderPolicy.maxTotalAtoms) return send(503, { error: 'Holder payout budget exhausted' });
      }
      ledger.reserve({ id: body.id, kind: holder ? 'holder' : 'starter', address: body.address, amountAtoms, createdAt: Date.now() });
      try {
        const { tip, utxos } = await verifiedUtxos(rpc, wallet.address, network);
        const signed = signer({ network, secret_hex: wallet.secret.toString('hex'), destination: body.address, amount: amountAtoms, tip_height: tip, utxos });
        if (signed.network !== network || signed.source_address !== wallet.address || signed.destination !== body.address || signed.amount !== amountAtoms ||
            !HEX.test(signed.raw_hex) || signed.raw_hex.length % 2 || signed.raw_hex.length > 200_000 ||
            !/^[0-9]+$/.test(String(signed.fee)) || BigInt(signed.fee) > 1_000_000n) throw new Error('Signer output mismatch');
        ledger.update(body.id, { state: 'signed', rawHex: signed.raw_hex, feeAtoms: signed.fee });
        const txid = await rpc('sendrawtransaction', [signed.raw_hex]);
        if (!TXID.test(String(txid))) throw new Error('Invalid broadcast result');
        ledger.update(body.id, { state: 'submitted', txid: txid.toLowerCase(), rawHex: undefined });
        return send(200, { txid: txid.toLowerCase() });
      } catch {
        // The request is retained. A timeout could follow a successful broadcast.
        return send(503, { error: 'Payout needs reconciliation', id: body.id });
      }
    } catch { return send(400, { error: 'Invalid payout request' }); }
  });
}

export function holderPolicyFromEnv(env = process.env) {
  if (env.HOLDER_PAYOUT_ENABLED !== 'true') return null;
  const parse = name => {
    const value = env[name];
    if (!/^[1-9]\d*$/.test(value || '')) throw new Error(`Invalid ${name}`);
    return BigInt(value);
  };
  return { enabled: true, maxClaimAtoms: parse('HOLDER_PAYOUT_MAX_CLAIM_ATOMS'),
    maxDailyAtoms: parse('HOLDER_PAYOUT_MAX_DAILY_ATOMS'), maxTotalAtoms: parse('HOLDER_PAYOUT_MAX_TOTAL_ATOMS') };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const network = process.env.CATE_NETWORK || 'mainnet';
  networkConfig(network);
  const wallet = readWallet(process.env.FAUCET_WALLET_KEY_FILE || '/etc/catecash/faucet.key', network);
  const token = readFileSync(process.env.PAYOUT_TOKEN_FILE || '/etc/catecash/faucet-payout.token', 'utf8').trim();
  const ledger = new PayoutLedger(process.env.PAYOUT_LEDGER_FILE || '/var/lib/catecash-faucet-payout/payouts.json');
  const rpc = createRpc({ url: process.env.CATE_RPC_URL || 'http://127.0.0.1:34332/', cookieFile: process.env.CATE_RPC_COOKIE_FILE || undefined });
  const signer = await loadSigner(process.env.CATE_SIGNER_WASM || fileURLToPath(new URL('./catecash_signer.wasm', import.meta.url)));
  const port = Number(process.env.PAYOUT_PORT || 3081);
  createPayoutService({ token, wallet, ledger, rpc, signer, network, holderPolicy: holderPolicyFromEnv() }).listen(port, '127.0.0.1', () => console.log(`Catecash ${network} payout signer on 127.0.0.1:${port}, wallet ${wallet.address}`));
}
