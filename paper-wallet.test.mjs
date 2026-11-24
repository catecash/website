import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addressAndWif, networks, newSecret } from './dist/paper-wallet/address.mjs';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const contracts = {
  devnet: JSON.parse(readFileSync(new URL('../source/catecash-zebra/docs/catecash/devnet-wallet-contract.json', import.meta.url))),
  testnet: JSON.parse(readFileSync(new URL('../source/catecash-zebra/docs/catecash/testnet-network-v1.json', import.meta.url))),
  mainnet: JSON.parse(readFileSync(new URL('../source/catecash-zebra/docs/catecash/mainnet-network-candidate.json', import.meta.url))),
};

function decodeChecked(encoded) {
  let value = 0n;
  for (const char of encoded) {
    const digit = alphabet.indexOf(char);
    assert.notEqual(digit, -1);
    value = value * 58n + BigInt(digit);
  }
  const bytes = [];
  while (value > 0n) {
    bytes.unshift(Number(value & 255n));
    value >>= 8n;
  }
  const data = Buffer.from(bytes);
  const payload = data.subarray(0, -4);
  const sha256 = input => createHash('sha256').update(input).digest();
  assert.deepEqual(data.subarray(-4), sha256(sha256(payload)).subarray(0, 4));
  return payload;
}

test('addresses and WIFs match the node network contracts and independent key derivation', async () => {
  const secret = Buffer.alloc(32, 0x42);
  const ecdh = createECDH('secp256k1');
  ecdh.setPrivateKey(secret);
  const publicKey = ecdh.getPublicKey(undefined, 'compressed');
  const hash = createHash('ripemd160').update(createHash('sha256').update(publicKey).digest()).digest();
  for (const [id, network] of Object.entries(networks)) {
    const contract = id === 'devnet' ? contracts.devnet.address_encodings : contracts[id];
    assert.equal(Buffer.from(network.address).toString('hex'), contract.transparent_p2pkh_prefix);
    assert.equal(network.wif.toString(16), contract.transparent_secret_key_prefix);
    const { address, wif } = await addressAndWif(secret, id);
    assert.deepEqual(decodeChecked(address), Buffer.concat([Buffer.from(network.address), hash]));
    assert.deepEqual(decodeChecked(wif), Buffer.concat([Buffer.from([network.wif]), secret, Buffer.from([1])]));
  }
});

test('fresh secrets are valid and invalid secrets are rejected', async () => {
  const first = newSecret();
  const second = newSecret();
  assert.equal(first.length, 32);
  assert.notDeepEqual(first, second);
  await assert.rejects(addressAndWif(new Uint8Array(32), 'devnet'));
  await assert.rejects(addressAndWif(first, 'unknown'));
  first.fill(0);
  second.fill(0);
});
