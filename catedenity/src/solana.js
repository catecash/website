import { createPublicKey, verify } from 'node:crypto';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const ED25519_SPKI = Buffer.from('302a300506032b6570032100', 'hex');

export function decodeSolanaAddress(value) {
  if (typeof value !== 'string' || value.length < 32 || value.length > 44) throw new Error('Invalid Solana address');
  let number = 0n;
  for (const char of value) {
    const digit = ALPHABET.indexOf(char);
    if (digit < 0) throw new Error('Invalid Solana address');
    number = number * 58n + BigInt(digit);
  }
  const bytes = [];
  while (number > 0n) { bytes.unshift(Number(number & 255n)); number >>= 8n; }
  const result = Buffer.from([...new Array(value.match(/^1*/)[0].length).fill(0), ...bytes]);
  if (result.length !== 32) throw new Error('Invalid Solana address');
  return result;
}

// The caller must compare message with its stored challenge and consume that challenge atomically.
export function verifySolanaMessage({ address, message, signature }) {
  if (typeof message !== 'string' || typeof signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(signature)) return false;
  let bytes;
  try { bytes = Buffer.from(signature, 'base64url'); }
  catch { return false; }
  if (bytes.length !== 64 || bytes.toString('base64url') !== signature) return false;
  try {
    const publicKey = createPublicKey({ key: Buffer.concat([ED25519_SPKI, decodeSolanaAddress(address)]), format: 'der', type: 'spki' });
    return verify(null, Buffer.from(message, 'utf8'), publicKey, bytes);
  } catch { return false; }
}
