import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { Readable } from 'node:stream';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger } from '../faucet/ledger.mjs';
import { createHolderServer } from './server.mjs';
import { CATECASH_MINT, SOLANA_GENESIS, TOKEN_2022_PROGRAM } from './verification.mjs';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(bytes) {
  let value = BigInt(`0x${bytes.toString('hex')}`), result = '';
  while (value) { result = alphabet[Number(value % 58n)] + result; value /= 58n; }
  return '1'.repeat(bytes.findIndex(byte => byte !== 0)) + result;
}

test('closed holder API verifies wallet proof but offers no claim endpoint', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const owner = base58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
  const fetchImpl = async (_url, options) => {
    const { id, method } = JSON.parse(options.body);
    const result = method === 'getGenesisHash' ? SOLANA_GENESIS : method === 'getSlot' ? 123 :
      method === 'getAccountInfo' ? { value: { owner: TOKEN_2022_PROGRAM, data: { parsed: { type: 'mint', info: { decimals: 6, isInitialized: true } } } } } :
      { context: { slot: 123 }, value: [{ pubkey: '11111111111111111111111111111111', account: { owner: TOKEN_2022_PROGRAM, data: { parsed: { type: 'account', info: {
        owner, mint: CATECASH_MINT, tokenAmount: { amount: '2500000', decimals: 6 }
      } } } } }] };
    return { ok: true, text: async () => JSON.stringify({ id, result }) };
  };
  const server = createHolderServer({ fetchImpl });
  const request = (path, body, origin = 'https://catecash.com') => new Promise(resolve => {
    const req = Readable.from(body == null ? [] : [JSON.stringify(body)]);
    Object.assign(req, { method: body == null ? 'GET' : 'POST', url: path,
      headers: { origin, 'content-type': 'application/json' }, socket: { remoteAddress: '127.0.0.1' } });
    const res = { writeHead(status) { this.status = status; }, end(text) { resolve({ status: this.status, body: JSON.parse(text) }); } };
    server.emit('request', req, res);
  });
  const destination = 'CaCpd4bhjmi3CfRrN1Jij5v4CUv5DhUNW97';
  assert.equal((await request('/api/holder/status')).body.claimsOpen, false);
  assert.equal((await request('/api/holder/challenge', { solanaAddress: owner, cateAddress: destination }, 'https://evil.example')).status, 403);
  const challenge = (await request('/api/holder/challenge', { solanaAddress: owner, cateAddress: destination })).body;
  const signature = sign(null, Buffer.from(challenge.message), privateKey).toString('base64url');
  const proof = await request('/api/holder/verify', { nonce: challenge.nonce, signature });
  assert.equal(proof.status, 200);
  assert.equal(proof.body.tokenAtoms, '2500000');
  assert.equal(proof.body.claimsOpen, false);
  assert.equal((await request('/api/holder/verify', { nonce: challenge.nonce, signature })).status, 401);
  assert.equal((await request('/api/holder/claim', { nonce: challenge.nonce, signature })).status, 503);
  server.close();
});

test('configured claim route pays only a fresh claim-purpose holder proof', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-api-'));
  try {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const owner = base58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
    const destination = 'CaCpd4bhjmi3CfRrN1Jij5v4CUv5DhUNW97';
    const ledger = new Ledger(directory);
    let payoutCalls = 0;
    const server = createHolderServer({ ledger, policy: {
      transferRule: 'token_account_idle_24h',
      rewardMode: 'proportional', minimumAtoms: 1_000_000_000_000n, rateAtomsPerMillion: 10_000_000n,
      cooldownMs: 86_400_000, payoutUrl: 'http://127.0.0.1:3081/holder-claim',
      payoutToken: 'test-token', turnstileSecret: 'test-secret', turnstileSiteKey: 'test-site-key'
    }, fetchImpl: async (_url, options) => {
      const { id, method } = JSON.parse(options.body);
      const result = method === 'getGenesisHash' ? SOLANA_GENESIS : method === 'getSlot' ? 100 :
        method === 'getBlockTime' ? Math.floor(Date.now() / 1000) - 30 :
        method === 'getSignaturesForAddress' ? [{ slot: 90, blockTime: Math.floor(Date.now() / 1000) - 86_500, confirmationStatus: 'finalized' }] :
        method === 'getAccountInfo' ? { value: { owner: TOKEN_2022_PROGRAM, data: { parsed: { type: 'mint', info: { decimals: 6, isInitialized: true } } } } } :
        { context: { slot: 100 }, value: [{ pubkey: '11111111111111111111111111111111', account: { owner: TOKEN_2022_PROGRAM, data: { parsed: { type: 'account', info: {
          owner, mint: CATECASH_MINT, tokenAmount: { amount: '2500000000000', decimals: 6 }
        } } } } }] };
      return { ok: true, text: async () => JSON.stringify({ id, result }), json: async () => ({ id, result }) };
    }, humanFetchImpl: async () => ({ ok: true, json: async () => ({ success: true, hostname: 'catecash.com', action: 'holder_claim' }) }),
    payoutFetchImpl: async () => {
      payoutCalls++;
      return payoutCalls === 1
        ? { status: 503, ok: false, json: async () => ({ error: 'Faucet wallet has insufficient spendable balance' }) }
        : { status: 200, ok: true, json: async () => ({ txid: 'a'.repeat(64) }) };
    } });
    const request = (path, body) => new Promise(resolve => {
      const req = Readable.from(body == null ? [] : [JSON.stringify(body)]);
      Object.assign(req, { method: body == null ? 'GET' : 'POST', url: path, headers: { origin: 'https://catecash.com',
        'content-type': 'application/json', 'x-holder-client-ip': '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' } });
      server.emit('request', req, { writeHead(status) { this.status = status; }, end(text) { resolve({ status: this.status, body: JSON.parse(text) }); } });
    });
    assert.equal((await request('/api/holder/status')).body.claimsOpen, true);
    const verifyChallenge = (await request('/api/holder/challenge', { solanaAddress: owner, cateAddress: destination, purpose: 'verify' })).body;
    const verifySignature = sign(null, Buffer.from(verifyChallenge.message), privateKey).toString('base64url');
    const verified = await request('/api/holder/verify', { nonce: verifyChallenge.nonce, signature: verifySignature });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.claimsOpen, true);
    const wrong = (await request('/api/holder/challenge', { solanaAddress: owner, cateAddress: destination, purpose: 'verify' })).body;
    const wrongSig = sign(null, Buffer.from(wrong.message), privateKey).toString('base64url');
    assert.equal((await request('/api/holder/claim', { nonce: wrong.nonce, signature: wrongSig, turnstileToken: 'human' })).status, 403);
    assert.equal(payoutCalls, 0);
    const challenge = (await request('/api/holder/challenge', { solanaAddress: owner, cateAddress: destination, purpose: 'claim' })).body;
    const signature = sign(null, Buffer.from(challenge.message), privateKey).toString('base64url');
    const oversized = await request('/api/holder/claim', { nonce: challenge.nonce, signature, turnstileToken: 'human' });
    assert.equal(oversized.status, 503);
    assert.equal(oversized.body.state, 'depleted');
    assert.equal((await request('/api/holder/status')).body.claimsOpen, true);
    const retryChallenge = (await request('/api/holder/challenge', { solanaAddress: owner, cateAddress: destination, purpose: 'claim' })).body;
    const retrySignature = sign(null, Buffer.from(retryChallenge.message), privateKey).toString('base64url');
    const result = await request('/api/holder/claim', { nonce: retryChallenge.nonce, signature: retrySignature, turnstileToken: 'human' });
    assert.equal(result.status, 200);
    assert.equal(result.body.txid, 'a'.repeat(64));
    assert.equal(payoutCalls, 2);
    assert.equal(ledger.claims[0].state, 'failed');
    assert.equal(ledger.claims[1].state, 'submitted');
    assert.equal((await request('/api/holder/claim', { nonce: retryChallenge.nonce, signature: retrySignature, turnstileToken: 'human' })).status, 403);
    server.close();
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
