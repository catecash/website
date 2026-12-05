import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger } from '../faucet/ledger.mjs';
import { holderClaimPolicyFromEnv, holderRewardAtoms, payVerifiedHolder } from './claim.mjs';

const proof = { solanaAddress: '11111111111111111111111111111111', cateAddress: 'CaCpd4bhjmi3CfRrN1Jij5v4CUv5DhUNW97', atoms: 2_500_000_000_000n, slot: 123 };
const policy = { rewardMode: 'proportional', rateAtomsPerMillion: 10_000_000n,
  minimumAtoms: 1_000_000_000_000n, cooldownMs: 86_400_000,
  payoutUrl: 'http://127.0.0.1:3081/holder-claim', payoutToken: 'test-token' };

test('holder payouts stay disabled until every policy and secret is supplied', () => {
  assert.equal(holderClaimPolicyFromEnv({}), null);
  assert.throws(() => holderClaimPolicyFromEnv({ HOLDER_CLAIMS_ENABLED: 'true' }), /transfer-free rule/);
});

test('configured holder payout URL is pinned to the existing mainnet gateway', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-config-'));
  try {
    const payoutToken = join(directory, 'payout-token'), turnstile = join(directory, 'turnstile');
    writeFileSync(payoutToken, 'test-token'); writeFileSync(turnstile, 'test-secret');
    const env = { HOLDER_CLAIMS_ENABLED: 'true', HOLDER_TRANSFER_RULE: 'token_account_idle_24h', HOLDER_REWARD_MODE: 'proportional',
      HOLDER_RATE_ATOMS_PER_MILLION: '10000000', HOLDER_MIN_TOKEN_ATOMS: '1000000000000', HOLDER_COOLDOWN_HOURS: '24',
      HOLDER_PAYOUT_URL: 'https://wallet.catecash.com/api/faucet/holder-payout', PAYOUT_TOKEN_FILE: payoutToken,
      HOLDER_TURNSTILE_SECRET_FILE: turnstile, HOLDER_TURNSTILE_SITE_KEY: 'test-public-key', HOLDER_LEDGER_DIR: directory };
    assert.equal(holderClaimPolicyFromEnv(env).payoutUrl, env.HOLDER_PAYOUT_URL);
    const scaled = holderClaimPolicyFromEnv(env);
    assert.equal(holderRewardAtoms(2_000_000_000_000n, scaled), 20_000_000n);
    assert.throws(() => holderClaimPolicyFromEnv({ ...env, HOLDER_MIN_TOKEN_ATOMS: '999999999999' }), /Unsafe holder claim policy/);
    assert.throws(() => holderClaimPolicyFromEnv({ ...env, HOLDER_TRANSFER_RULE: 'balance_only' }), /transfer-free rule/);
    assert.throws(() => holderClaimPolicyFromEnv({ ...env, HOLDER_PAYOUT_URL: 'https://evil.example/holder-claim' }), /Invalid holder payout URL/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('proportional reward uses exact atoms without a wallet ceiling', () => {
  const proportional = { rewardMode: 'proportional', rateAtomsPerMillion: 10_000_000n,
    minimumAtoms: 1_000_000_000_000n };
  assert.equal(holderRewardAtoms(1_000_000_000_000n, proportional), 10_000_000n);
  assert.equal(holderRewardAtoms(2_000_000_000_000n, proportional), 20_000_000n);
  assert.equal(holderRewardAtoms(3_500_000_000_000n, proportional), 35_000_000n);
  assert.equal(holderRewardAtoms(1_234_567_890_123n, proportional), 12_345_678n);
  assert.equal(holderRewardAtoms(1_000_000_000_000_000n, proportional), 10_000_000_000n);
  assert.throws(() => holderRewardAtoms(999_999_999_999n, proportional), /minimum/);
});

test('holder reservation sends through existing payout API with one ID and blocks repeat claims', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-ledger-'));
  try {
    const ledger = new Ledger(directory);
    const requests = [];
    const fetchImpl = async (_url, options) => {
      requests.push({ body: JSON.parse(options.body), headers: options.headers });
      return { ok: true, json: async () => ({ txid: 'a'.repeat(64) }) };
    };
    const result = await payVerifiedHolder({ proof, clientIp: '127.0.0.1', policy, ledger, fetchImpl });
    assert.equal(result.state, 'submitted');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].body.amountAtoms, '25000000');
    assert.equal(requests[0].headers['idempotency-key'], result.claimId);
    assert.equal(ledger.claims[0].solanaAddress, proof.solanaAddress);
    await assert.rejects(payVerifiedHolder({ proof, clientIp: '127.0.0.1', policy, ledger, fetchImpl }), /cooldown/);
    assert.equal(requests.length, 1);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('ambiguous payout retains the reservation and cannot be retried as a fresh claim', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-ledger-'));
  try {
    const ledger = new Ledger(directory);
    const result = await payVerifiedHolder({ proof, clientIp: '127.0.0.1', policy, ledger,
      fetchImpl: async () => { throw new Error('broadcast timeout'); } });
    assert.equal(result.state, 'reserved');
    assert.equal(new Ledger(directory).claims[0].state, 'reserved');
    await assert.rejects(payVerifiedHolder({ proof: { ...proof, solanaAddress: '22222222222222222222222222222222' },
      clientIp: '127.0.0.2', policy, ledger }), /busy|cooldown|daily_limit|total_limit/);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('empty shared payout wallet releases the holder reservation', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cate-holder-depleted-'));
  try {
    const ledger = new Ledger(directory);
    const result = await payVerifiedHolder({ proof, clientIp: '127.0.0.1', policy, ledger,
      fetchImpl: async () => ({ ok: false, status: 503,
        json: async () => ({ error: 'Faucet wallet has insufficient spendable balance' }) }) });
    assert.equal(result.state, 'depleted');
    assert.equal(new Ledger(directory).claims[0].state, 'failed');
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
