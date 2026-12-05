import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const integer = (value, name) => {
  if (!/^[1-9]\d*$/.test(value || '')) throw new Error(`Invalid ${name}`);
  return BigInt(value);
};

export function holderClaimPolicyFromEnv(env = process.env) {
  if (env.HOLDER_CLAIMS_ENABLED !== 'true') return null;
  if (env.HOLDER_TRANSFER_RULE !== 'token_account_idle_24h') throw new Error('24-hour transfer-free rule is required');
  const rewardMode = env.HOLDER_REWARD_MODE;
  if (!['fixed', 'proportional'].includes(rewardMode)) throw new Error('Invalid holder reward mode');
  const rateAtomsPerMillion = rewardMode === 'proportional' ? integer(env.HOLDER_RATE_ATOMS_PER_MILLION, 'holder rate') : null;
  const amountAtoms = rewardMode === 'fixed' ? integer(env.HOLDER_AMOUNT_ATOMS, 'holder amount') : null;
  const maxClaimAtoms = integer(env.HOLDER_MAX_CLAIM_ATOMS, 'holder maximum claim');
  const minimumAtoms = integer(env.HOLDER_MIN_TOKEN_ATOMS, 'holder minimum balance');
  const dailyCapAtoms = integer(env.HOLDER_DAILY_CAP_ATOMS, 'holder daily cap');
  const totalCapAtoms = integer(env.HOLDER_TOTAL_CAP_ATOMS, 'holder total cap');
  const cooldownHours = Number(env.HOLDER_COOLDOWN_HOURS);
  if (!Number.isSafeInteger(cooldownHours) || cooldownHours < 24 || cooldownHours > 8760 ||
      minimumAtoms > 1_000_000_000_000_000n ||
      (amountAtoms && amountAtoms !== maxClaimAtoms) || maxClaimAtoms > dailyCapAtoms || dailyCapAtoms > totalCapAtoms ||
      (rateAtomsPerMillion && (rateAtomsPerMillion > 100_000_000n ||
        minimumAtoms * rateAtomsPerMillion < 1_000_000_000_000n ||
        minimumAtoms * rateAtomsPerMillion / 1_000_000_000_000n > maxClaimAtoms)) ||
      dailyCapAtoms > 100_000_000n || totalCapAtoms > 1_000_000_000n) throw new Error('Unsafe holder claim policy');
  const payoutUrl = new URL(env.HOLDER_PAYOUT_URL);
  if (payoutUrl.href !== 'https://wallet.catecash.com/api/faucet/holder-payout' &&
      !(payoutUrl.protocol === 'http:' && ['127.0.0.1', 'localhost', '::1'].includes(payoutUrl.hostname) &&
        payoutUrl.pathname === '/holder-claim' && !payoutUrl.search && !payoutUrl.hash)) throw new Error('Invalid holder payout URL');
  if (!env.PAYOUT_TOKEN_FILE || !env.HOLDER_TURNSTILE_SECRET_FILE || !env.HOLDER_TURNSTILE_SITE_KEY || !env.HOLDER_LEDGER_DIR) throw new Error('Missing holder claim configuration');
  const payoutToken = readFileSync(env.PAYOUT_TOKEN_FILE, 'utf8').trim();
  const turnstileSecret = readFileSync(env.HOLDER_TURNSTILE_SECRET_FILE, 'utf8').trim();
  if (!payoutToken || !turnstileSecret) throw new Error('Empty holder claim secret');
  return { rewardMode, rateAtomsPerMillion, amountAtoms, maxClaimAtoms, minimumAtoms, dailyCapAtoms, totalCapAtoms,
    cooldownMs: cooldownHours * 3_600_000, payoutUrl: payoutUrl.href, payoutToken,
    turnstileSecret, turnstileSiteKey: env.HOLDER_TURNSTILE_SITE_KEY, ledgerDir: env.HOLDER_LEDGER_DIR,
    transferRule: 'token_account_idle_24h' };
}

export function holderRewardAtoms(holdingAtoms, policy) {
  if (typeof holdingAtoms !== 'bigint' || holdingAtoms < policy.minimumAtoms) throw new Error('Holder balance is below the minimum');
  const amount = policy.rewardMode === 'proportional'
    ? holdingAtoms * policy.rateAtomsPerMillion / 1_000_000_000_000n
    : policy.rewardMode === 'fixed' ? policy.amountAtoms : null;
  if (typeof amount !== 'bigint' || amount <= 0n) throw new Error('Invalid holder reward');
  return amount > policy.maxClaimAtoms ? policy.maxClaimAtoms : amount;
}

export async function verifyHuman(token, clientIp, policy, fetchImpl = fetch) {
  if (typeof token !== 'string' || token.length < 1 || token.length > 2048) throw new Error('Human verification required');
  const response = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret: policy.turnstileSecret, response: token, remoteip: clientIp }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error('Human verification unavailable');
  const result = await response.json();
  if (result.success !== true || result.hostname !== 'catecash.com' || result.action !== 'holder_claim') throw new Error('Human verification failed');
}

export async function payVerifiedHolder({ proof, clientIp, policy, ledger, now = Date.now, fetchImpl = fetch }) {
  const amountAtoms = holderRewardAtoms(proof.atoms, policy);
  const time = now();
  const ipHash = createHmac('sha256', policy.payoutToken).update(clientIp).digest('hex');
  const active = ledger.claims.filter(claim => claim.state !== 'failed');
  if (active.some(claim => claim.solanaAddress === proof.solanaAddress && time < claim.createdAt + policy.cooldownMs)) throw new Error('Holder cooldown active');
  const limits = { address: proof.cateAddress, ipHash, now: time, amountAtoms,
    addressCooldownMs: policy.cooldownMs, ipCooldownMs: policy.cooldownMs,
    dailyCapAtoms: policy.dailyCapAtoms, totalCapAtoms: policy.totalCapAtoms };
  const allowed = ledger.evaluate(limits);
  if (!allowed.allowed) throw new Error(`Holder claim ${allowed.reason}`);
  const claim = { id: randomUUID(), solanaAddress: proof.solanaAddress, address: proof.cateAddress,
    ipHash, amountAtoms: amountAtoms.toString(), tokenAtoms: proof.atoms.toString(),
    observedSlot: proof.slot, createdAt: time };
  ledger.reserve(claim);
  try {
    const response = await fetchImpl(policy.payoutUrl, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${policy.payoutToken}`,
        'idempotency-key': claim.id },
      body: JSON.stringify({ id: claim.id, network: 'catecash-mainnet', address: claim.address, amountAtoms: claim.amountAtoms }),
      signal: AbortSignal.timeout(30_000)
    });
    const receipt = await response.json();
    if (!response.ok || !/^[0-9a-fA-F]{64}$/.test(receipt.txid || '')) throw new Error('Payout needs reconciliation');
    ledger.mark(claim.id, 'submitted', receipt.txid.toLowerCase());
    return { state: 'submitted', txid: receipt.txid.toLowerCase(), claimId: claim.id };
  } catch {
    // Never retry an ambiguous broadcast with a new ID. The signer and holder ledgers retain this reservation.
    return { state: 'reserved', claimId: claim.id };
  }
}
