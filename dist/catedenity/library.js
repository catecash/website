const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const NONCE = /^[A-Za-z0-9]{8,}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

function required(value, label) {
  if (typeof value !== 'string' || !value) throw new TypeError(`${label} is required`);
  return value;
}

export function chainId(value) {
  const number = typeof value === 'string' && value.startsWith('0x') ? BigInt(value) : BigInt(value);
  if (number <= 0n || number > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Invalid chain ID');
  return String(number);
}

export function createMessage({ domain, address, uri, chainId: chain, nonce, issuedAt = new Date().toISOString(), expirationTime, statement = 'Sign in to Catedenity.' }) {
  required(domain, 'domain');
  required(uri, 'uri');
  if (!ADDRESS.test(address)) throw new TypeError('Invalid Ethereum address');
  if (!NONCE.test(nonce)) throw new TypeError('Nonce must have at least eight alphanumeric characters');
  if (/\r|\n/.test(domain + uri + statement) || !/^https?:\/\//.test(uri)) throw new TypeError('Invalid SIWE field');
  if (!TIMESTAMP.test(issuedAt) || !Number.isFinite(Date.parse(issuedAt)) || (expirationTime && (!TIMESTAMP.test(expirationTime) || !Number.isFinite(Date.parse(expirationTime))))) throw new TypeError('Invalid timestamp');
  return `${domain} wants you to sign in with your Ethereum account:\n${address}\n\n${statement}\n\nURI: ${uri}\nVersion: 1\nChain ID: ${chainId(chain)}\nNonce: ${nonce}\nIssued At: ${issuedAt}${expirationTime ? `\nExpiration Time: ${expirationTime}` : ''}`;
}

// The server issues the nonce, remembers it, and consumes it only after verification.
export async function signIn({ provider = globalThis.ethereum, getChallenge, submit, expectedOrigin = globalThis.location?.origin }) {
  if (!provider?.request) throw new Error('An EIP-1193 wallet is required');
  if (typeof getChallenge !== 'function' || typeof submit !== 'function') throw new TypeError('Challenge and submit callbacks are required');
  const accounts = await provider.request({ method: 'eth_requestAccounts' });
  const address = accounts?.[0];
  if (!ADDRESS.test(address || '')) throw new Error('Wallet did not return an Ethereum address');
  const selectedChain = chainId(await provider.request({ method: 'eth_chainId' }));
  const challenge = await getChallenge({ address, chainId: selectedChain });
  if (!challenge || challenge.address?.toLowerCase() !== address.toLowerCase() || chainId(challenge.chainId) !== selectedChain) throw new Error('Challenge does not match the wallet');
  if (expectedOrigin && (challenge.domain !== new URL(expectedOrigin).host || new URL(challenge.uri).origin !== expectedOrigin)) throw new Error('Challenge origin mismatch');
  const message = createMessage(challenge);
  const signature = await provider.request({ method: 'personal_sign', params: [message, address] });
  return submit({ message, signature });
}
