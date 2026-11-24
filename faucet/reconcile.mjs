import { Ledger } from './ledger.mjs';

const [id, state, txid] = process.argv.slice(2);
if (!/^[0-9a-f-]{36}$/.test(id || '') || !['submitted', 'failed'].includes(state) ||
    (state === 'submitted' && !/^[0-9a-fA-F]{64}$/.test(txid || '')) ||
    (state === 'failed' && txid !== undefined)) {
  console.error('Usage: node reconcile.mjs CLAIM_ID submitted TXID | CLAIM_ID failed');
  process.exit(2);
}
const ledger = new Ledger(process.env.DATA_DIR || './data');
const claim = ledger.claims.find(item => item.id === id);
if (!claim || claim.state !== 'reserved') throw new Error('Claim is not reserved');
ledger.mark(id, state, txid?.toLowerCase() || null);
console.log(`Reconciled claim ${id} as ${state}`);
