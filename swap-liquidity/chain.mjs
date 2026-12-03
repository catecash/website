import { createHash } from 'node:crypto';
import { getProgramDerivedAddress } from '@solana/addresses';
import { getBase58Decoder, getBase58Encoder } from '@solana/codecs-strings';

// Mainnet pins and offer layouts shared with the iOS wallet's solanaSwap.ts.
export const PROGRAM = '6AgT9VcmLgLESMxqAGXyt82U8FMf68YmgBLSf5azsbZH';
export const MINT = '4kShvfhLCUbNHbiG1PoYyi5e318jrUBtj3HSxqtRpump';
const TOKEN = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const LOADER = 'BPFLoaderUpgradeab1e11111111111111111111111';
const CATE_GENESIS = '050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323';
const SOLANA_GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
const AUTHORITY = '2UxeCco8B2DxhQDYEG3EG3b38MVZ4RYZNv4HMSjr2oEA';
const PROGRAM_HASH = '15c7744ca6cdd2ebb88148109d98aa7d7af4ec327f911a4b216fcd1e2b9e8479';
const from58 = (key) => getBase58Encoder().encode(key);
const to58 = (bytes) => getBase58Decoder().decode(bytes);
const query = { commitment: 'finalized', encoding: 'base64' };
const pda = async (...seeds) => (await getProgramDerivedAddress({ programAddress: PROGRAM, seeds }))[0];

function accountData(account, owner, size, executable = false, exact = true) {
  if (account?.owner !== owner || account.executable !== executable ||
      !Array.isArray(account.data) || account.data[1] !== 'base64' || typeof account.data[0] !== 'string') {
    throw new Error('Unexpected account owner or encoding');
  }
  const raw = Buffer.from(account.data[0], 'base64');
  if (raw.toString('base64') !== account.data[0] || (exact ? raw.length !== size : raw.length < size)) {
    throw new Error('Unexpected account size or encoding');
  }
  return raw;
}

function context(result, minSlot = 1) {
  if (!Number.isSafeInteger(result?.context?.slot) || result.context.slot < minSlot || !('value' in result)) {
    throw new Error('Invalid finalized account response');
  }
  return { slot: result.context.slot, value: result.value };
}

function list(result, minSlot, length) {
  const { slot, value } = context(result, minSlot);
  if (!Array.isArray(value) || (length !== undefined && value.length !== length)) {
    throw new Error('Incomplete finalized account response');
  }
  return { slot, value };
}

function decodeOffer(account) {
  const raw = accountData(account, PROGRAM, 360);
  const cateAtoms = raw.readBigUInt64LE(162);
  const tokenAtoms = raw.readBigUInt64LE(170);
  const expiry = Number(raw.readBigInt64LE(243));
  const refund = Number(raw.readBigInt64LE(251));
  if (raw[0] !== 1 || raw[1] > 4 || to58(raw.subarray(66, 98)) !== MINT ||
      raw.toString('hex', 130, 162) !== CATE_GENESIS ||
      cateAtoms < 1_000_000n || cateAtoms > 20_000_000_000_000n || tokenAtoms !== cateAtoms ||
      ![2, 3].includes(raw[178]) || !raw.subarray(211, 243).some(Boolean) ||
      (raw[1] !== 0 && ![2, 3].includes(raw[323])) ||
      !Number.isSafeInteger(expiry) || !Number.isSafeInteger(refund)) {
    throw new Error('Unexpected swap offer layout or terms');
  }
  return {
    status: raw[1], id: raw.subarray(2, 34), maker: raw.subarray(34, 66),
    vault: to58(raw.subarray(98, 130)), tokenAtoms, expiry, refund,
  };
}

export function withinAcceptanceWindow(offer, now) {
  return offer.status === 0 && offer.expiry >= now + 65 * 60 &&
    offer.refund >= offer.expiry + 6 * 60 * 60 + 15 * 60;
}

async function verifyProgram(rpc) {
  const genesis = await rpc('getGenesisHash', []);
  if (genesis !== SOLANA_GENESIS) throw new Error('Unexpected Solana cluster');
  const program = context(await rpc('getAccountInfo', [PROGRAM, query]));
  const raw = accountData(program.value, LOADER, 36, true);
  if (raw.readUInt32LE() !== 2) throw new Error('Unexpected swap program loader');
  const data = context(await rpc('getAccountInfo', [to58(raw.subarray(4)),
    { ...query, minContextSlot: program.slot }]), program.slot);
  const bytes = accountData(data.value, LOADER, 45, false, false);
  if (bytes.readUInt32LE() !== 3 || bytes[12] !== 1 || to58(bytes.subarray(13, 45)) !== AUTHORITY ||
      createHash('sha256').update(bytes.subarray(45)).digest('hex') !== PROGRAM_HASH) {
    throw new Error('The pinned iOS swap program changed');
  }
  return data.slot;
}

export async function observeLiquidity(rpc, clock = Date.now) {
  const programSlot = await verifyProgram(rpc);
  return observeVerifiedProgram(rpc, programSlot, clock);
}

export async function observeVerifiedProgram(rpc, programSlot, clock) {
  const config = { ...query, minContextSlot: programSlot };
  const asset = await pda('asset', from58(MINT));
  const [scan, metadata] = await Promise.all([
    rpc('getProgramAccounts', [PROGRAM, { ...config, withContext: true, filters: [
      { dataSize: 360 }, { memcmp: { offset: 1, bytes: '1' } },
      { memcmp: { offset: 66, bytes: MINT } },
    ] }]).then((result) => list(result, programSlot)),
    rpc('getMultipleAccounts', [[asset, MINT], config]).then((result) => list(result, programSlot, 2)),
  ]);
  const [assetAccount, mintAccount] = metadata.value;
  const assetData = accountData(assetAccount, PROGRAM, 67);
  const mintData = accountData(mintAccount, TOKEN, 82, false, false);
  if (assetData[0] !== 1 || to58(assetData.subarray(1, 33)) !== MINT ||
      to58(assetData.subarray(33, 65)) !== TOKEN || assetData[65] !== 0 ||
      ![0, 1].includes(assetData[66]) || mintData[44] !== 6 || mintData[45] !== 1) {
    throw new Error('Unexpected Catecoin asset configuration');
  }
  const candidates = [];
  const seen = new Set();
  const scanTime = clock() / 1000;
  for (const entry of scan.value) {
    const address = entry?.pubkey;
    if (typeof address !== 'string' || seen.has(address)) throw new Error('Invalid or duplicate offer address');
    seen.add(address);
    const offer = decodeOffer(entry.account);
    if (offer.status !== 0) throw new Error('Unexpected closed offer in open scan');
    if (withinAcceptanceWindow(offer, scanTime)) candidates.push(address);
  }

  const offers = [];
  const assetEnabled = assetData[66] === 1;
  const minContextSlot = Math.max(scan.slot, metadata.slot);
  // Re-read each candidate with its vault and the asset in one finalized account batch.
  for (let start = 0; assetEnabled && start < candidates.length; start += 49) {
    const batch = candidates.slice(start, start + 49);
    const vaults = await Promise.all(batch.map((address) => pda('vault', from58(address))));
    const result = list(await rpc('getMultipleAccounts', [[asset, ...batch, ...vaults],
      { ...query, minContextSlot }]), minContextSlot, 1 + batch.length * 2);
    const currentAsset = accountData(result.value[0], PROGRAM, 67);
    if (!currentAsset.equals(assetData)) throw new Error('Asset changed during observation');
    for (const [index, address] of batch.entries()) {
      const currentOrder = result.value[1 + index];
      if (currentOrder === null) continue; // Closed since discovery.
      const offer = decodeOffer(currentOrder);
      if (!withinAcceptanceWindow(offer, clock() / 1000)) continue;
      const [expected, authority] = await Promise.all([
        pda('order', offer.maker, offer.id), pda('authority', from58(address)),
      ]);
      if (address !== expected || offer.vault !== vaults[index]) throw new Error('Unexpected escrow derivation');
      const vault = accountData(result.value[1 + batch.length + index], TOKEN, 165, false, false);
      if (to58(vault.subarray(0, 32)) !== MINT || to58(vault.subarray(32, 64)) !== authority ||
          vault[108] !== 1 || vault.readBigUInt64LE(64) !== offer.tokenAtoms) {
        throw new Error('Unverified Catecoin escrow');
      }
      offers.push({ address, vault: offer.vault, atoms: offer.tokenAtoms.toString(),
        expiresAt: offer.expiry, slot: result.slot });
    }
  }
  const observedAt = clock();
  const eligible = offers.filter((offer) => offer.expiresAt >= observedAt / 1000 + 65 * 60);
  return { observedAt, slot: scan.slot, assetEnabled, offers: eligible,
    atoms: eligible.reduce((total, offer) => total + BigInt(offer.atoms), 0n).toString() };
}
