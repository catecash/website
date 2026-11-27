import { createECDH, createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { networkConfig } from '../networks.mjs';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const sha256 = bytes => createHash('sha256').update(bytes).digest();

function base58check(payload) {
  const full = Buffer.concat([payload, sha256(sha256(payload)).subarray(0, 4)]);
  let value = BigInt(`0x${full.toString('hex')}`);
  let result = '';
  while (value > 0n) { result = alphabet[Number(value % 58n)] + result; value /= 58n; }
  for (const byte of full) { if (byte !== 0) break; result = `1${result}`; }
  return result;
}

export function addressFromSecret(secret, network = 'mainnet') {
  if (!Buffer.isBuffer(secret) || secret.length !== 32) throw new Error('Expected 32-byte wallet key');
  const ecdh = createECDH('secp256k1');
  ecdh.setPrivateKey(secret);
  const publicKey = ecdh.getPublicKey(undefined, 'compressed');
  const hash = createHash('ripemd160').update(sha256(publicKey)).digest();
  return base58check(Buffer.concat([Buffer.from(networkConfig(network).prefix), hash]));
}

export function readWallet(path, network = 'mainnet') {
  const hex = readFileSync(path, 'utf8').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) throw new Error('Invalid faucet wallet key file');
  const secret = Buffer.from(hex, 'hex');
  return { secret, address: addressFromSecret(secret, network) };
}

export function provisionWallet(path, network = 'mainnet') {
  let secret, address;
  do {
    secret = randomBytes(32);
    try { address = addressFromSecret(secret, network); }
    catch { secret.fill(0); }
  } while (!address);
  try { writeFileSync(path, `${secret.toString('hex')}\n`, { flag: 'wx', mode: 0o600 }); }
  finally { secret.fill(0); }
  return address;
}
