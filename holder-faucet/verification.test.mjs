import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import {
  CATECASH_MINT, ChallengeStore, SOLANA_GENESIS, TOKEN_2022_PROGRAM,
  currentHolderBalance, verifyCurrentHolder, verifyHolderSignature
} from './verification.mjs';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(bytes) {
  let number = BigInt(`0x${bytes.toString('hex')}`);
  let result = '';
  while (number) { result = alphabet[Number(number % 58n)] + result; number /= 58n; }
  return '1'.repeat(bytes.findIndex(byte => byte !== 0)) + result;
}
const destination = 'CaCpd4bhjmi3CfRrN1Jij5v4CUv5DhUNW97';

test('Solana ownership signature binds the destination and nonce and cannot be replayed', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const owner = base58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
  let now = 1_800_000_000_000;
  const store = new ChallengeStore({ now: () => now });
  const challenge = store.issue(owner, destination);
  const signature = sign(null, Buffer.from(challenge.message), privateKey).toString('base64url');
  assert.equal(verifyHolderSignature(challenge, signature), true);
  assert.equal(verifyHolderSignature({ ...challenge, cateAddress: 'wrong', message: challenge.message + 'x' }, signature), false);
  assert.deepEqual(store.consume(challenge.nonce, signature), { solanaAddress: owner, cateAddress: destination });
  assert.throws(() => store.consume(challenge.nonce, signature), /already used/);
  const rejected = store.issue(owner, destination);
  assert.throws(() => store.consume(rejected.nonce, signature), /Invalid Solana signature/);
  now += 300_001;
  const expired = store.issue(owner, destination);
  now += 300_001;
  assert.throws(() => store.consume(expired.nonce, signature), /expired/);
  const claim = store.issue(owner, destination, 'claim');
  const claimSignature = sign(null, Buffer.from(claim.message), privateKey).toString('base64url');
  assert.throws(() => store.consume(claim.nonce, claimSignature), /purpose mismatch/);
  const allowedClaim = store.issue(owner, destination, 'claim');
  const allowedSignature = sign(null, Buffer.from(allowedClaim.message), privateKey).toString('base64url');
  assert.deepEqual(store.consume(allowedClaim.nonce, allowedSignature, 'claim'), { solanaAddress: owner, cateAddress: destination });
});

test('finalized CATECASH token balance checks mint, account owner, and RPC slot', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const owner = base58(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
  const replies = {
    getGenesisHash: SOLANA_GENESIS,
    getAccountInfo: { value: { owner: TOKEN_2022_PROGRAM, data: { parsed: { type: 'mint', info: { decimals: 6, isInitialized: true } } } } },
    getSlot: 100,
    getTokenAccountsByOwner: { context: { slot: 100 }, value: [
      { account: { owner: TOKEN_2022_PROGRAM, data: { parsed: { type: 'account', info: {
        owner, mint: CATECASH_MINT, tokenAmount: { amount: '2500000', decimals: 6 }
      } } } } }
    ] }
  };
  const fetchImpl = async (_url, options) => {
    const { id, method } = JSON.parse(options.body);
    return { ok: true, text: async () => JSON.stringify({ id, result: replies[method] }) };
  };
  assert.deepEqual(await currentHolderBalance(owner, { fetchImpl }), { atoms: 2_500_000n, slot: 100 });
  const store = new ChallengeStore();
  const proof = store.issue(owner, destination);
  const signature = sign(null, Buffer.from(proof.message), privateKey).toString('base64url');
  assert.deepEqual(await verifyCurrentHolder({ store, nonce: proof.nonce, signature, minimumAtoms: 2_000_000n, fetchImpl }),
    { solanaAddress: owner, cateAddress: destination, atoms: 2_500_000n, slot: 100 });
  const insufficient = store.issue(owner, destination);
  const insufficientSignature = sign(null, Buffer.from(insufficient.message), privateKey).toString('base64url');
  await assert.rejects(verifyCurrentHolder({ store, nonce: insufficient.nonce, signature: insufficientSignature,
    minimumAtoms: 3_000_000n, fetchImpl }), /below the required amount/);
  replies.getTokenAccountsByOwner.value[0].account.data.parsed.info.owner = base58(Buffer.alloc(32, 1));
  await assert.rejects(currentHolderBalance(owner, { fetchImpl }), /Invalid holder token account/);
  replies.getTokenAccountsByOwner.value[0].account.data.parsed.info.owner = owner;
  replies.getTokenAccountsByOwner.context.slot = 99;
  await assert.rejects(currentHolderBalance(owner, { fetchImpl }), /Invalid holder account response/);
  replies.getTokenAccountsByOwner.context.slot = 100;
  replies.getTokenAccountsByOwner.value[0].account.data.parsed.info.mint = '11111111111111111111111111111111';
  await assert.rejects(currentHolderBalance(owner, { fetchImpl }), /Invalid holder token account/);
  replies.getTokenAccountsByOwner.value[0].account.data.parsed.info.mint = CATECASH_MINT;
  replies.getAccountInfo.value.data.parsed.info.decimals = 9;
  await assert.rejects(currentHolderBalance(owner, { fetchImpl }), /Unexpected CATECASH mint/);
  replies.getAccountInfo.value.data.parsed.info.decimals = 6;
  replies.getGenesisHash = 'wrong-cluster';
  await assert.rejects(currentHolderBalance(owner, { fetchImpl }), /Wrong Solana cluster/);
});
