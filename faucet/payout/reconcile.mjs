import { PayoutLedger } from './service.mjs';

const [id, state, txid] = process.argv.slice(2);
if (!/^[0-9a-f-]{36}$/.test(id || '') || !['submitted', 'failed'].includes(state) ||
    (state === 'submitted' && !/^[0-9a-fA-F]{64}$/.test(txid || '')) ||
    (state === 'failed' && txid !== undefined)) {
  console.error('Usage: node reconcile.mjs CLAIM_ID submitted TXID | CLAIM_ID failed');
  process.exit(2);
}
const ledger = new PayoutLedger(process.env.PAYOUT_LEDGER_FILE || '/var/lib/catecash-faucet-payout/payouts.json');
const record = ledger.records.find(item => item.id === id);
if (!record || !['reserved', 'signed'].includes(record.state)) throw new Error('Payout is not awaiting reconciliation');
ledger.update(id, { state, txid: txid?.toLowerCase() || null, rawHex: undefined });
console.log(`Reconciled payout ${id} as ${state}`);
