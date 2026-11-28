const HEX_HASH = /^[0-9a-f]{64}$/i;
const NETWORKS = new Set(['mainnet', 'testnet', 'devnet']);

class IdentityMismatch extends Error {}

function requireMatch(condition) {
  if (!condition) throw new IdentityMismatch();
}

async function readJson(path) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(path, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('Explorer unavailable');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function verifyNetwork(panel) {
  const card = panel.closest('.identity');
  const expected = role => card.querySelector(`[data-role="${role}"]`).textContent.trim();
  const network = panel.dataset.network;
  const chain = expected('chain');
  const genesis = expected('genesis').toLowerCase();
  const checkpointHeight = Number(expected('checkpoint-height'));
  const checkpointHash = expected('checkpoint-hash').toLowerCase();
  const result = panel.querySelector('[data-role="result"]');
  const tip = panel.querySelector('[data-role="tip"]');
  const tipHash = panel.querySelector('[data-role="tip-hash"]');

  try {
    requireMatch(NETWORKS.has(network) && chain === `catecash-${network}`);
    requireMatch(HEX_HASH.test(genesis) && HEX_HASH.test(checkpointHash));
    requireMatch(Number.isSafeInteger(checkpointHeight) && checkpointHeight > 0);

    const base = `/verify/api/${network}`;
    const [status, checkpoint, recent] = await Promise.all([
      readJson(`${base}/status`),
      readJson(`${base}/block/${checkpointHeight}`),
      readJson(`${base}/blocks?size=10`),
    ]);
    requireMatch(status.connected === true && status.chain === chain);
    requireMatch(status.genesisHash?.toLowerCase() === genesis);
    requireMatch(checkpoint.height === checkpointHeight && checkpoint.hash?.toLowerCase() === checkpointHash);
    requireMatch(Number.isSafeInteger(status.height) && status.height >= checkpointHeight);
    requireMatch(Number.isSafeInteger(recent.tip) && recent.tip >= checkpointHeight);
    requireMatch(Array.isArray(recent.blocks) && recent.blocks.length >= 2);
    requireMatch(Math.abs(status.height - recent.tip) <= 2);

    const blocks = recent.blocks;
    requireMatch(blocks[0].height === recent.tip);
    for (let index = 0; index < blocks.length; index++) {
      const block = blocks[index];
      requireMatch(Number.isSafeInteger(block.height) && HEX_HASH.test(block.hash));
      if (index > 0) {
        requireMatch(blocks[index - 1].height === block.height + 1);
        requireMatch(blocks[index - 1].previousblockhash?.toLowerCase() === block.hash.toLowerCase());
      }
    }
    const statusBlock = blocks.find(block => block.height === status.height);
    if (statusBlock) requireMatch(statusBlock.hash.toLowerCase() === status.bestBlockHash?.toLowerCase());

    const latest = blocks[0];
    requireMatch(Number.isSafeInteger(latest.time) && latest.time > 0);
    const ageSeconds = Math.floor(Date.now() / 1000) - latest.time;
    const time = new Date(latest.time * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
    tip.textContent = `Latest observed block: ${latest.height} · ${time} UTC`;
    tipHash.textContent = latest.hash;
    tip.hidden = false;
    tipHash.hidden = false;
    if (ageSeconds < -300 || ageSeconds > 1800) {
      panel.dataset.state = 'warning';
      result.textContent = 'Chain and checkpoint match, but no recent block was confirmed. Check the explorer before acting.';
    } else {
      panel.dataset.state = 'match';
      result.textContent = 'Live match: chain, genesis, pinned checkpoint, and linked recent blocks.';
    }
  } catch (error) {
    panel.dataset.state = error instanceof IdentityMismatch ? 'mismatch' : 'warning';
    result.textContent = error instanceof IdentityMismatch
      ? 'Identity mismatch. Do not trust this listing; compare the source and explorer directly.'
      : 'Live check unavailable. Do not rely on this page alone; compare the source and explorer directly.';
    tip.hidden = true;
    tipHash.hidden = true;
  }
}

for (const panel of document.querySelectorAll('.live-check')) verifyNetwork(panel);
