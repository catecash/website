import { verifyMessage } from 'ethers';
import { createMessage, chainId } from './browser.js';
export { createMessage, signIn } from './browser.js';

export function verifySignIn({ message, signature, challenge, now = new Date() }) {
  if (typeof message !== 'string' || typeof signature !== 'string' || !challenge) throw new TypeError('Message, signature, and challenge are required');
  if (!challenge.issuedAt) throw new Error('Stored challenge must have an issue time');
  const expected = createMessage(challenge);
  if (message !== expected) throw new Error('Message does not match the issued challenge');
  const origin = new URL(challenge.uri);
  if (origin.host !== challenge.domain || !['https:', 'http:'].includes(origin.protocol)) throw new Error('Invalid challenge origin');
  if (!challenge.expirationTime || Date.parse(challenge.expirationTime) <= now.getTime() || Date.parse(challenge.issuedAt) > now.getTime() + 60_000) throw new Error('Challenge is expired or not yet valid');
  const recovered = verifyMessage(message, signature);
  if (recovered.toLowerCase() !== challenge.address.toLowerCase()) throw new Error('Signature does not match the address');
  return { address: recovered, chainId: chainId(challenge.chainId) };
}
