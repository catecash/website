import test from 'node:test';
import assert from 'node:assert/strict';
import { Wallet } from 'ethers';
import { createMessage, signIn, verifySignIn } from '../src/index.js';

const wallet = Wallet.createRandom();
const challenge = {
  domain: 'example.com', uri: 'https://example.com/login', address: wallet.address,
  chainId: '1', nonce: 'Abcd1234efgh5678', issuedAt: '2026-11-30T20:00:00.000Z',
  expirationTime: '2026-11-30T20:05:00.000Z'
};

test('server verifies the exact issued message and signer', async () => {
  const message = createMessage(challenge);
  const signature = await wallet.signMessage(message);
  assert.deepEqual(verifySignIn({ message, signature, challenge, now: new Date('2026-11-30T20:01:00Z') }), { address: wallet.address, chainId: '1' });
  assert.throws(() => verifySignIn({ message, signature, challenge: { ...challenge, nonce: 'DifferentNonce123' }, now: new Date('2026-11-30T20:01:00Z') }), /does not match/);
  assert.throws(() => verifySignIn({ message, signature, challenge, now: new Date('2026-11-30T20:06:00Z') }), /expired/);
  const other = Wallet.createRandom();
  const otherSignature = await other.signMessage(message);
  assert.throws(() => verifySignIn({ message, signature: otherSignature, challenge, now: new Date('2026-11-30T20:01:00Z') }), /address/);
});

test('browser sends the exact signed message to the server', async () => {
  const calls = [];
  const provider = { request: async ({ method, params }) => {
    calls.push(method);
    if (method === 'eth_requestAccounts') return [wallet.address];
    if (method === 'eth_chainId') return '0x1';
    if (method === 'personal_sign') return wallet.signMessage(params[0]);
  } };
  const result = await signIn({ provider, expectedOrigin: 'https://example.com', getChallenge: async () => challenge, submit: async body => body });
  assert.deepEqual(calls, ['eth_requestAccounts', 'eth_chainId', 'personal_sign']);
  assert.equal(result.message, createMessage(challenge));
  assert.ok(result.signature.startsWith('0x'));
  await assert.rejects(signIn({ provider, expectedOrigin: 'https://other.example', getChallenge: async () => challenge, submit: async () => {} }), /origin mismatch/);
});
