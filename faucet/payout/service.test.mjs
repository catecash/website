import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createECDH, createHash, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { validAddress, validMainnetAddress } from '../address.mjs';
import { PayoutLedger, createPayoutService } from './service.mjs';
import { addressFromSecret } from './wallet.mjs';
import { loadSigner } from './signer.mjs';

const destination = 'CaGoTLXeYqiyzhQVT2kgy1TwpTqP2okCHZX';
const txid = 'a'.repeat(64);
const fundedUtxo = wallet => ({ address: wallet.address, txid: 'b'.repeat(64), outputIndex: 0,
  script: '76a914' + '1'.repeat(40) + '88ac', satoshis: '100000000000', height: 1 });

function invoke(server, body, token = 'secret', path = '/claim') {
  const request = Readable.from([JSON.stringify(body)]);
  request.method = 'POST';
  request.url = path;
  request.socket = { remoteAddress: '127.0.0.1' };
  request.headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': body.id };
  return new Promise(resolve => server.emit('request', request, {
    writeHead(status) { this.status = status; },
    end(value) { resolve({ status: this.status, body: JSON.parse(value) }); }
  }));
}

test('holder route uses the existing wallet and shared ledger only after explicit policy', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-payout-'));
  try {
    const wallet = { secret: Buffer.alloc(32, 1), address: addressFromSecret(Buffer.alloc(32, 1)) };
    const ledger = new PayoutLedger(join(directory, 'payouts.json'));
    const rpc = async method => {
      if (method === 'getblockchaininfo') return { chain: 'catecash-mainnet', blocks: 300 };
      if (method === 'getblockhash') return '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
      if (method === 'getaddressutxos') return [fundedUtxo(wallet)];
      if (method === 'getrawtransaction') return { vin: [{}] };
      if (method === 'sendrawtransaction') return txid;
      throw new Error('Unexpected RPC');
    };
    const signer = input => ({ network: 'mainnet', source_address: wallet.address, destination,
      amount: input.amount, raw_hex: 'aabb', fee: '10000' });
    const body = { id: randomUUID(), network: 'catecash-mainnet', address: destination, amountAtoms: '5000000' };
    const closed = createPayoutService({ token: 'secret', wallet, ledger, rpc, signer });
    assert.equal((await invoke(closed, body, 'secret', '/holder-claim')).status, 503);
    assert.equal(ledger.records.length, 0);
    const server = createPayoutService({ token: 'secret', wallet, ledger, rpc, signer,
      holderPolicy: { enabled: true } });
    assert.equal((await invoke(server, body, 'secret', '/holder-claim')).status, 200);
    assert.equal(ledger.records[0].kind, 'holder');
    assert.equal(ledger.records[0].amountAtoms, '5000000');
    assert.equal((await invoke(server, body, 'secret', '/holder-claim')).body.txid, txid);
    assert.equal((await invoke(server, { ...body, id: randomUUID() }, 'secret', '/holder-claim')).status, 200);
    assert.equal((await invoke(server, { ...body, amountAtoms: '10000000', id: randomUUID() }, 'secret', '/holder-claim')).status, 200);
    assert.equal((await invoke(server, { ...body, amountAtoms: '10000000', id: randomUUID() })).status, 200);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('holder signer accepts variable amounts without consuming the starter budget', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-variable-'));
  try {
    const wallet = { secret: Buffer.alloc(32, 1), address: addressFromSecret(Buffer.alloc(32, 1)) };
    const ledger = new PayoutLedger(join(directory, 'payouts.json'));
    const rpc = async method => {
      if (method === 'getblockchaininfo') return { chain: 'catecash-mainnet', blocks: 300 };
      if (method === 'getblockhash') return '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
      if (method === 'getaddressutxos') return [fundedUtxo(wallet)];
      if (method === 'getrawtransaction') return { vin: [{}] };
      if (method === 'sendrawtransaction') return txid;
      throw new Error('Unexpected RPC');
    };
    const signer = input => ({ network: 'mainnet', source_address: wallet.address,
      destination, amount: input.amount, raw_hex: 'aabb', fee: '10000' });
    const server = createPayoutService({ token: 'secret', wallet, ledger, rpc, signer,
      holderPolicy: { enabled: true } });
    const body = amountAtoms => ({ id: randomUUID(), network: 'catecash-mainnet',
      address: destination, amountAtoms: String(amountAtoms) });
    assert.equal((await invoke(server, body(10_000_000), 'secret', '/holder-claim')).status, 200);
    assert.equal((await invoke(server, body(20_000_000), 'secret', '/holder-claim')).status, 200);
    assert.equal((await invoke(server, body(20_000_001), 'secret', '/holder-claim')).status, 200);
    assert.equal((await invoke(server, body(10_000_000))).status, 200);
    assert.deepEqual(ledger.records.map(item => item.amountAtoms), ['10000000', '20000000', '20000001', '10000000']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('depleted wallet refuses payout before reserving and does not block starter faucet', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-empty-'));
  try {
    const wallet = { secret: Buffer.alloc(32, 1), address: addressFromSecret(Buffer.alloc(32, 1)) };
    const ledger = new PayoutLedger(join(directory, 'payouts.json'));
    const rpc = async method => {
      if (method === 'getblockchaininfo') return { chain: 'catecash-mainnet', blocks: 300 };
      if (method === 'getblockhash') return '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
      if (method === 'getaddressutxos') return [];
      throw new Error('Unexpected RPC');
    };
    const server = createPayoutService({ token: 'secret', wallet, ledger, rpc,
      signer: () => { throw new Error('Signer must not run'); }, holderPolicy: { enabled: true } });
    const body = { id: randomUUID(), network: 'catecash-mainnet', address: destination, amountAtoms: '10000000' };
    const first = await invoke(server, body, 'secret', '/holder-claim');
    assert.equal(first.status, 503);
    assert.equal(first.body.error, 'Faucet wallet has insufficient spendable balance');
    assert.equal(ledger.records.length, 0);
    assert.equal((await invoke(server, { ...body, id: randomUUID() })).status, 503);
    assert.equal(ledger.records.length, 0);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('payout service signs and broadcasts once per claim ID', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-payout-'));
  try {
    const wallet = { secret: Buffer.alloc(32, 1), address: addressFromSecret(Buffer.alloc(32, 1)) };
    const ledger = new PayoutLedger(join(directory, 'payouts.json'));
    const calls = [];
    const rpc = async (method, params) => {
      calls.push(method);
      if (method === 'getblockchaininfo') return { chain: 'catecash-mainnet', blocks: 300 };
      if (method === 'getblockhash') return '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
      if (method === 'getaddressutxos') return [{ address: wallet.address, txid: 'b'.repeat(64), outputIndex: 0, script: '76a914' + '1'.repeat(40) + '88ac', satoshis: '20000000', height: 1 }];
      if (method === 'getrawtransaction') return { vin: [{ coinbase: '01' }] };
      if (method === 'sendrawtransaction') { assert.equal(params[0], 'aabb'); return txid; }
      throw new Error('Unexpected RPC');
    };
    const signer = input => {
      assert.equal(input.network, 'mainnet');
      assert.equal(input.amount, '10000000');
      assert.equal(input.utxos.length, 1);
      return { network: 'mainnet', source_address: wallet.address, destination, amount: '10000000', raw_hex: 'aabb', fee: '10000' };
    };
    const server = createPayoutService({ token: 'secret', wallet, ledger, rpc, signer });
    const body = { id: randomUUID(), network: 'catecash-mainnet', address: destination, amountAtoms: '10000000' };
    assert.equal(validMainnetAddress(wallet.address), true);
    const first = await invoke(server, body);
    assert.equal(first.status, 200);
    assert.equal(first.body.txid, txid);
    assert.equal(ledger.records[0].state, 'submitted');
    assert.equal(ledger.records[0].rawHex, undefined);
    const repeat = await invoke(server, body);
    assert.equal(repeat.status, 200);
    assert.equal(repeat.body.txid, txid);
    assert.equal(calls.filter(method => method === 'sendrawtransaction').length, 1);
    assert.equal((await invoke(server, { ...body, amountAtoms: '20000000' })).status, 400);
    assert.equal((await invoke(server, { ...body, id: randomUUID() }, 'wrong')).status, 401);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('uncertain broadcast keeps signed transaction for reconciliation and blocks new payouts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-payout-'));
  try {
    const wallet = { secret: Buffer.alloc(32, 1), address: addressFromSecret(Buffer.alloc(32, 1)) };
    const ledger = new PayoutLedger(join(directory, 'payouts.json'));
    const rpc = async method => {
      if (method === 'getblockchaininfo') return { chain: 'catecash-mainnet', blocks: 300 };
      if (method === 'getblockhash') return '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
      if (method === 'getaddressutxos') return [fundedUtxo(wallet)];
      if (method === 'getrawtransaction') return { vin: [{}] };
      if (method === 'sendrawtransaction') throw new Error('timeout');
      throw new Error('Unexpected RPC');
    };
    const signer = () => ({ network: 'mainnet', source_address: wallet.address, destination, amount: '10000000', raw_hex: 'aabb', fee: '10000' });
    const server = createPayoutService({ token: 'secret', wallet, ledger, rpc, signer });
    const body = { id: randomUUID(), network: 'catecash-mainnet', address: destination, amountAtoms: '10000000' };
    assert.equal((await invoke(server, body)).status, 503);
    assert.equal(new PayoutLedger(join(directory, 'payouts.json')).records[0].state, 'signed');
    assert.equal((await invoke(server, { ...body, id: randomUUID() })).status, 503);
    assert.equal(ledger.records.length, 1);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('testnet signer rejects wrong-chain requests and RPC genesis before signing', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-testnet-payout-'));
  try {
    const wallet = { secret: Buffer.alloc(32, 1), address: addressFromSecret(Buffer.alloc(32, 1), 'testnet') };
    const ledger = new PayoutLedger(join(directory, 'payouts.json'));
    const rpc = async method => {
      if (method === 'getblockchaininfo') return { chain: 'catecash-testnet', blocks: 300 };
      if (method === 'getblockhash') return '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
      throw new Error('RPC should not reach payout');
    };
    const signer = () => { throw new Error('Wrong-chain signer must never run'); };
    const server = createPayoutService({ token: 'secret', wallet, ledger, rpc, signer, network: 'testnet' });
    const body = { id: randomUUID(), network: 'catecash-testnet', address: 'EMHKsQKxJbucJ4NBdJ9xZ9ZdDayLWutX19e', amountAtoms: '10000000' };
    assert.equal((await invoke(server, { ...body, network: 'catecash-mainnet' })).status, 400);
    assert.equal(ledger.records.length, 0);
    assert.equal((await invoke(server, body)).status, 503);
    assert.equal(ledger.records.length, 0);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('bundled WASM signs a transaction on each isolated network', async () => {
  const secret = Buffer.alloc(32);
  secret[31] = 1;
  const ecdh = createECDH('secp256k1');
  ecdh.setPrivateKey(secret);
  const sha = createHash('sha256').update(ecdh.getPublicKey(undefined, 'compressed')).digest();
  const hash = createHash('ripemd160').update(sha).digest('hex');
  const signer = await loadSigner(new URL('./catecash_signer.wasm', import.meta.url));
  const destinations = {
    devnet: 'yPeC241BhV8S3oRB58xPobSFzJXkhYxwhKK',
    testnet: 'EMHKsQKxJbucJ4NBdJ9xZ9ZdDayLWutX19e',
    mainnet: destination
  };
  for (const [network, target] of Object.entries(destinations)) {
    const source = addressFromSecret(secret, network);
    assert.equal(validAddress(source, network), true);
    const result = signer({ network, secret_hex: secret.toString('hex'), destination: target,
      amount: '10000000', tip_height: 300,
      utxos: [{ txid: 'b'.repeat(64), index: 0, script_hex: `76a914${hash}88ac`, value: '20000000', height: 1, coinbase: true }] });
    assert.equal(result.network, network);
    assert.equal(result.source_address, source);
    assert.equal(result.destination, target);
    assert.equal(result.amount, '10000000');
    assert.match(result.raw_hex, /^[0-9a-f]+$/);
    if (network === 'mainnet') {
      const holder = signer({ network, secret_hex: secret.toString('hex'), destination: target,
        amount: '5000000', tip_height: 300,
        utxos: [{ txid: 'b'.repeat(64), index: 0, script_hex: `76a914${hash}88ac`, value: '20000000', height: 1, coinbase: true }] });
      assert.equal(holder.amount, '5000000');
      assert.match(holder.raw_hex, /^[0-9a-f]+$/);
      const fullSupplyHolder = signer({ network, secret_hex: secret.toString('hex'), destination: target,
        amount: '10000000000', tip_height: 300,
        utxos: [{ txid: 'c'.repeat(64), index: 0, script_hex: `76a914${hash}88ac`, value: '20000000000', height: 1, coinbase: true }] });
      assert.equal(fullSupplyHolder.amount, '10000000000');
      assert.throws(() => signer({ network, secret_hex: secret.toString('hex'), destination: target,
        amount: '10000000000', tip_height: 300,
        utxos: [{ txid: 'd'.repeat(64), index: 0, script_hex: `76a914${hash}88ac`, value: '10000000000', height: 1, coinbase: true }] }),
      /insufficient confirmed CATE/);
    }
  }
  secret.fill(0);
});
