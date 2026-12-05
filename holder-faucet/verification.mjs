import { randomBytes } from 'node:crypto';
import { validAddress } from '../faucet/address.mjs';
import { decodeSolanaAddress, verifySolanaMessage } from '../catedenity/src/solana.js';

export const SOLANA_GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
export const CATECASH_MINT = '5wZHKNWLCBMoSaM5ZYYCinP1muTQiAS5fzwxeZ2Gpump';
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const MAX_TOKEN_ATOMS = (1n << 64n) - 1n;
const CHALLENGE_MS = 5 * 60_000;

export function decodeBase58(value, expectedLength) {
  if (expectedLength !== 32) throw new Error('Only Solana public keys are supported');
  return decodeSolanaAddress(value);
}

export function challengeMessage({ origin = 'https://catecash.com', purpose = 'verify', solanaAddress, cateAddress, nonce, issuedAt, expiresAt }) {
  if (!['verify', 'claim'].includes(purpose)) throw new Error('Invalid holder challenge purpose');
  return [
    purpose === 'claim' ? 'Catecash holder claim v1' : 'Catecash holder verification v1',
    purpose === 'claim' ? 'Authorize one reward claim to the bound Catecash destination.' : 'No reward claim or transfer is authorized by this signature.',
    `Origin: ${origin}`,
    `Solana genesis: ${SOLANA_GENESIS}`,
    `Solana mint: ${CATECASH_MINT}`,
    `Solana account: ${solanaAddress}`,
    'Catecash network: catecash-mainnet',
    `Catecash destination: ${cateAddress}`,
    `Nonce: ${nonce}`,
    `Issued at: ${issuedAt}`,
    `Expires at: ${expiresAt}`
  ].join('\n');
}

export class ChallengeStore {
  constructor({ now = Date.now, random = randomBytes, limit = 10_000, origin = 'https://catecash.com' } = {}) {
    this.now = now;
    this.random = random;
    this.limit = limit;
    const url = new URL(origin);
    if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) || url.origin !== origin) throw new Error('Invalid holder site origin');
    this.origin = origin;
    this.pending = new Map();
  }

  issue(solanaAddress, cateAddress, purpose = 'verify') {
    decodeBase58(solanaAddress, 32);
    if (!['verify', 'claim'].includes(purpose)) throw new Error('Invalid holder challenge purpose');
    if (!validAddress(cateAddress, 'mainnet')) throw new Error('Invalid Catecash mainnet destination');
    const issuedAt = this.now();
    if (!Number.isSafeInteger(issuedAt)) throw new Error('Invalid clock');
    for (const [nonce, challenge] of this.pending) {
      if (challenge.expiresAt <= issuedAt) this.pending.delete(nonce);
    }
    if (this.pending.size >= this.limit) throw new Error('Too many pending challenges');
    const nonce = this.random(32).toString('base64url');
    if (!/^[A-Za-z0-9_-]{43}$/.test(nonce) || this.pending.has(nonce)) throw new Error('Invalid challenge nonce');
    const challenge = { origin: this.origin, purpose, solanaAddress, cateAddress, nonce, issuedAt, expiresAt: issuedAt + CHALLENGE_MS };
    challenge.message = challengeMessage(challenge);
    this.pending.set(nonce, challenge);
    return { ...challenge };
  }

  consume(nonce, signature, purpose = 'verify') {
    const challenge = this.pending.get(nonce);
    this.pending.delete(nonce);
    if (!challenge || this.now() >= challenge.expiresAt) throw new Error('Challenge expired or already used');
    if (challenge.purpose !== purpose) throw new Error('Challenge purpose mismatch');
    if (!verifyHolderSignature(challenge, signature)) throw new Error('Invalid Solana signature');
    return { solanaAddress: challenge.solanaAddress, cateAddress: challenge.cateAddress };
  }
}

export function verifyHolderSignature(challenge, signature) {
  return verifySolanaMessage({ address: challenge.solanaAddress, message: challenge.message, signature });
}

export async function currentHolderBalance(solanaAddress, { rpcUrl = 'https://api.mainnet-beta.solana.com', fetchImpl = fetch } = {}) {
  decodeBase58(solanaAddress, 32);
  const url = new URL(rpcUrl);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '::1'].includes(url.hostname))) {
    throw new Error('Solana RPC must use HTTPS or loopback');
  }
  const rpc = async (method, params = []) => {
    const response = await fetchImpl(url, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: method, method, params }), signal: AbortSignal.timeout(8_000)
    });
    if (!response.ok) throw new Error('Solana RPC unavailable');
    const text = await response.text();
    if (text.length > 1_000_000) throw new Error('Oversized Solana RPC response');
    const body = JSON.parse(text);
    if (body.error || body.id !== method || body.result == null) throw new Error('Invalid Solana RPC response');
    return body.result;
  };
  if (await rpc('getGenesisHash') !== SOLANA_GENESIS) throw new Error('Wrong Solana cluster');
  const mint = (await rpc('getAccountInfo', [CATECASH_MINT, { encoding: 'jsonParsed', commitment: 'finalized' }])).value;
  if (mint?.owner !== TOKEN_2022_PROGRAM || mint.data?.parsed?.type !== 'mint' ||
      mint.data.parsed.info?.decimals !== 6 || mint.data.parsed.info?.isInitialized !== true) throw new Error('Unexpected CATECASH mint');
  const minSlot = await rpc('getSlot', [{ commitment: 'finalized' }]);
  if (!Number.isSafeInteger(minSlot) || minSlot < 1) throw new Error('Invalid Solana slot');
  const accounts = await rpc('getTokenAccountsByOwner', [solanaAddress, { mint: CATECASH_MINT },
    { encoding: 'jsonParsed', commitment: 'finalized', minContextSlot: minSlot }]);
  if (!Number.isSafeInteger(accounts?.context?.slot) || accounts.context.slot < minSlot ||
      !Array.isArray(accounts.value) || accounts.value.length > 100) throw new Error('Invalid holder account response');
  let atoms = 0n;
  for (const row of accounts.value) {
    const info = row?.account?.data?.parsed?.info;
    const amount = info?.tokenAmount?.amount;
    if (row?.account?.owner !== TOKEN_2022_PROGRAM || row.account.data?.parsed?.type !== 'account' ||
        info?.owner !== solanaAddress || info?.mint !== CATECASH_MINT || info.tokenAmount?.decimals !== 6 ||
        typeof amount !== 'string' || !/^(?:0|[1-9]\d*)$/.test(amount) || BigInt(amount) > MAX_TOKEN_ATOMS) {
      throw new Error('Invalid holder token account');
    }
    atoms += BigInt(amount);
  }
  return { atoms, slot: accounts.context.slot };
}

export async function verifyCurrentHolder({ store, nonce, signature, minimumAtoms, rpcUrl, fetchImpl, purpose = 'verify' }) {
  if (typeof minimumAtoms !== 'bigint' || minimumAtoms <= 0n) throw new Error('A positive holder threshold is required');
  const { solanaAddress, cateAddress } = store.consume(nonce, signature, purpose);
  const { atoms, slot } = await currentHolderBalance(solanaAddress, { rpcUrl, fetchImpl });
  if (atoms < minimumAtoms) throw new Error('CATECASH holding is below the required amount');
  return { solanaAddress, cateAddress, atoms, slot };
}

export async function proveCurrentHolding({ store, nonce, signature, rpcUrl, fetchImpl }) {
  const { solanaAddress, cateAddress } = store.consume(nonce, signature);
  const { atoms, slot } = await currentHolderBalance(solanaAddress, { rpcUrl, fetchImpl });
  return { solanaAddress, cateAddress, atoms, slot };
}
