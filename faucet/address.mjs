import { createHash } from 'node:crypto';
import { networkConfig } from './networks.mjs';

const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const sha256 = value => createHash('sha256').update(value).digest();

export function validAddress(address, network = 'mainnet') {
  const { prefix } = networkConfig(network);
  if (typeof address !== 'string' || address.length < 26 || address.length > 60) return false;
  let number = 0n;
  for (const character of address) {
    const digit = alphabet.indexOf(character);
    if (digit < 0) return false;
    number = number * 58n + BigInt(digit);
  }
  const hex = number.toString(16).padStart(2, '0');
  const bytes = Buffer.concat([
    Buffer.alloc((address.match(/^1*/) ?? [''])[0].length),
    Buffer.from(hex.length % 2 ? `0${hex}` : hex, 'hex')
  ]);
  if (bytes.length !== 26 || bytes[0] !== prefix[0] || bytes[1] !== prefix[1]) return false;
  const payload = bytes.subarray(0, 22);
  return bytes.subarray(22).equals(sha256(sha256(payload)).subarray(0, 4));
}

export const validMainnetAddress = address => validAddress(address, 'mainnet');
