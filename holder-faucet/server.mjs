import { createServer } from 'node:http';
import { Ledger } from '../faucet/ledger.mjs';
import { ChallengeStore, proveCurrentHolding, stableHolderBalance, verifyCurrentHolder } from './verification.mjs';
import { holderClaimPolicyFromEnv, payVerifiedHolder, verifyHuman } from './claim.mjs';

function respond(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw new Error('JSON required');
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 8192) throw new Error('Request too large');
  }
  return JSON.parse(text);
}

export function createHolderServer({ origin = 'https://catecash.com', rpcUrl, fetchImpl, now = Date.now,
  policy = null, ledger = policy ? new Ledger(policy.ledgerDir) : null,
  humanFetchImpl = fetch, payoutFetchImpl = fetch } = {}) {
  if (policy && (policy.transferRule !== 'token_account_idle_24h' || policy.cooldownMs < 86_400_000)) throw new Error('24-hour transfer-free rule and daily cooldown are required');
  const store = new ChallengeStore({ origin, now });
  const recent = new Map();
  let claimsDepleted = false;
  const handle = async (req, res) => {
    const path = new URL(req.url, origin).pathname;
    if (req.method === 'GET' && path === '/api/holder/status') return respond(res, 200, { claimsOpen: Boolean(policy && !claimsDepleted), proofAvailable: true,
      turnstileSiteKey: policy?.turnstileSiteKey || null, rewardMode: policy?.rewardMode || null,
      amountAtoms: policy?.amountAtoms?.toString() || null,
      rateAtomsPerMillion: policy?.rateAtomsPerMillion?.toString() || null,
      minimumAtoms: policy?.minimumAtoms?.toString() || null,
      cooldownHours: policy ? policy.cooldownMs / 3_600_000 : null });
    if (req.method !== 'POST' || !['/api/holder/challenge', '/api/holder/verify', '/api/holder/claim'].includes(path)) return respond(res, 404, { error: 'Not found' });
    if (path === '/api/holder/claim' && (!policy || claimsDepleted)) return respond(res, 503, { error: 'Holder claims are closed' });
    if (req.headers.origin !== origin) return respond(res, 403, { error: 'Origin mismatch' });
    const ip = req.headers['x-holder-client-ip'] || req.socket.remoteAddress || 'unknown';
    const window = recent.get(ip) || { since: now(), count: 0 };
    if (now() - window.since >= 60_000) { window.since = now(); window.count = 0; }
    if (++window.count > 20) return respond(res, 429, { error: 'Too many requests' });
    recent.set(ip, window);
    if (recent.size > 10_000) for (const [key, value] of recent) if (now() - value.since >= 60_000) recent.delete(key);
    let input;
    try { input = await readJson(req); }
    catch { return respond(res, 400, { error: 'Invalid request' }); }
    if (path === '/api/holder/challenge') {
      if (input.purpose === 'claim' && (!policy || claimsDepleted)) return respond(res, 503, { error: 'Holder claims are closed' });
      try { return respond(res, 200, store.issue(input.solanaAddress, input.cateAddress, input.purpose || 'verify')); }
      catch { return respond(res, 400, { error: 'Invalid holder addresses' }); }
    }
    if (path === '/api/holder/claim') {
      const clientIp = req.headers['x-holder-client-ip'];
      if (typeof clientIp !== 'string' || !/^[0-9a-fA-F:.]{3,45}$/.test(clientIp)) return respond(res, 503, { error: 'Client address unavailable' });
      try {
        await verifyHuman(input.turnstileToken, clientIp, policy, humanFetchImpl);
        const proof = await verifyCurrentHolder({ store, nonce: input.nonce, signature: input.signature,
          minimumAtoms: policy.minimumAtoms, rpcUrl, fetchImpl, purpose: 'claim' });
        const stable = await stableHolderBalance({ tokenAccounts: proof.tokenAccounts, minimumAtoms: policy.minimumAtoms,
          minSlot: proof.slot, rpcUrl, fetchImpl, now });
        const receipt = await payVerifiedHolder({ proof: { ...proof, atoms: stable.stableAtoms, slot: stable.finalizedSlot },
          clientIp, policy, ledger, now, fetchImpl: payoutFetchImpl });
        // A large reward may exceed the remaining wallet balance while smaller claims still fit.
        if (receipt.state === 'depleted' && stable.stableAtoms === policy.minimumAtoms) claimsDepleted = true;
        return respond(res, receipt.state === 'submitted' ? 200 : 503, receipt);
      } catch (error) {
        const status = /cooldown|daily_limit|total_limit|busy/i.test(error.message) ? 429 :
          /Human verification|signature|Challenge|below the minimum/i.test(error.message) ? 403 : 503;
        return respond(res, status, { error: status === 429 ? 'Holder claim limit reached' :
          status === 403 ? 'Holder claim proof rejected' : 'Holder claim unavailable' });
      }
    }
    try {
      const proof = await proveCurrentHolding({ store, nonce: input.nonce, signature: input.signature, rpcUrl, fetchImpl });
      return respond(res, 200, { solanaAddress: proof.solanaAddress, cateAddress: proof.cateAddress,
        tokenAtoms: proof.atoms.toString(), observedSlot: proof.slot, claimsOpen: Boolean(policy && !claimsDepleted) });
    } catch (error) {
      const status = /Challenge|signature|already used|expired/i.test(error.message) ? 401 : 503;
      return respond(res, status, { error: status === 401 ? 'Holder signature unavailable or invalid' : 'Holder verification unavailable' });
    }
  };
  return createServer((req, res) => { handle(req, res).catch(() => respond(res, 500, { error: 'Holder service error' })); });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  createHolderServer({ origin: process.env.SITE_ORIGIN || 'https://catecash.com', rpcUrl: process.env.SOLANA_RPC_URL,
    policy: holderClaimPolicyFromEnv() }).listen(
    Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0');
}
