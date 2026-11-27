import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.NODE_ENV = 'test';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_only';
process.env.ORDER_DIR = await mkdtemp(join(tmpdir(), 'catecash-merch-test-'));
process.env.APPLICATION_DIR = await mkdtemp(join(tmpdir(), 'catecash-app-test-'));
process.env.VALIDATOR_STANDARD_PRICE_ID = 'price_test_standard';
process.env.VALIDATOR_EXPEDITED_PRICE_ID = 'price_test_expedited';
const { validSignature, orderFromSession, fulfill, applicationInput, validatorSession, recordApplication, validatorTiers } = await import('./merch-server.mjs');

function paidSession(overrides = {}) {
  return {
    id: 'cs_test_catecash_1', payment_status: 'paid', currency: 'usd', amount_total: 4195,
    metadata: { store: 'catecash-merch', printify_product_id: '6b04d28d5be9c21c540d5967', size: 'L', quantity: '1', printify_variant_id: '73207' },
    customer_details: { email: 'buyer@example.com' },
    shipping_details: { name: 'Jane Buyer', address: { country: 'US', line1: '123 Main St', city: 'Seattle', state: 'WA', postal_code: '98101' } },
    ...overrides,
  };
}

test('accepts a recent signed Stripe payload and rejects altered or stale payloads', () => {
  const body = Buffer.from('{"type":"checkout.session.completed"}');
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = t => `t=${t},v1=${createHmac('sha256', 'whsec_test_only').update(`${t}.${body}`).digest('hex')}`;
  assert.equal(validSignature(body, signature(timestamp)), true);
  assert.equal(validSignature(Buffer.from('altered'), signature(timestamp)), false);
  assert.equal(validSignature(body, signature(timestamp - 600)), false);
});

test('maps a paid shirt session to one Printify order and rejects unpaid or mismatched sessions', () => {
  const order = orderFromSession(paidSession());
  assert.equal(order.external_id, 'cs_test_catecash_1');
  assert.deepEqual(order.line_items, [{ product_id: '6b04d28d5be9c21c540d5967', variant_id: 73207, quantity: 1 }]);
  assert.equal(order.address_to.email, 'buyer@example.com');
  assert.throws(() => orderFromSession(paidSession({ payment_status: 'unpaid' })));
  assert.throws(() => orderFromSession(paidSession({ amount_total: 100 })));
  assert.throws(() => orderFromSession(paidSession({ metadata: { size: 'L', quantity: '1', printify_variant_id: '73207' } })));
});

test('submits a paid order once even if Stripe retries the webhook', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    calls++;
    const sent = JSON.parse(options.body);
    assert.equal(sent.external_id, 'cs_test_catecash_1');
    assert.equal(sent.address_to.country, 'US');
    return { ok: true, status: 200, json: async () => ({ id: 'printify_order_1' }) };
  };
  try {
    await fulfill(paidSession());
    await fulfill(paidSession());
    assert.equal(calls, 1);
    const record = JSON.parse(await readFile(join(process.env.ORDER_DIR, 'cs_test_catecash_1.json'), 'utf8'));
    assert.equal(record.printify_order_id, 'printify_order_1');
  } finally {
    globalThis.fetch = originalFetch;
    await rm(process.env.ORDER_DIR, { recursive: true, force: true });
  }
});

test('validates the application tier and details', () => {
  const good = { tier: 'expedited', operator: 'Jane Operator', email: 'jane@example.com', nodePlan: 'Dedicated node with monitoring and backups.' };
  assert.equal(applicationInput(good).tier, 'expedited');
  assert.equal(validatorTiers.standard.amount, 250000);
  assert.equal(validatorTiers.expedited.amount, 280000);
  assert.throws(() => applicationInput({ ...good, tier: 'unknown' }));
  assert.throws(() => applicationInput({ ...good, nodePlan: 'short' }));
});

test('creates operator checkout with the selected Stripe price and application metadata', async () => {
  const originalFetch = globalThis.fetch;
  const application = { tier: 'standard', operator: 'Jane Operator', email: 'jane@example.com', nodePlan: 'Dedicated node with monitoring and backups.' };
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ url: 'https://checkout.stripe.com/test-session' }) };
  };
  try {
    assert.equal(await validatorSession(application), 'https://checkout.stripe.com/test-session');
    assert.equal(calls.length, 1);
    const body = new URLSearchParams(calls[0].options.body);
    assert.equal(body.get('line_items[0][price]'), 'price_test_standard');
    assert.equal(body.get('metadata[store]'), 'catecash-validator-application');
    assert.equal(body.get('metadata[node_plan]'), application.nodePlan);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('records a paid validator application once and rejects incorrect payment amounts', async () => {
  const session = {
    id: 'cs_test_validator_1', payment_status: 'paid', currency: 'usd', amount_total: 280000,
    metadata: { store: 'catecash-validator-application', tier: 'expedited', operator: 'Jane Operator',
      email: 'jane@example.com', organization: 'Example Co', node_plan: 'Dedicated node with monitoring and backups.' },
    customer_details: { email: 'jane@example.com' },
  };
  try {
    await recordApplication(session);
    await recordApplication(session);
    const record = JSON.parse(await readFile(join(process.env.APPLICATION_DIR, 'cs_test_validator_1.json'), 'utf8'));
    assert.equal(record.status, 'pending_review');
    assert.equal(record.amount_cents, 280000);
    assert.equal(record.nodePlan, session.metadata.node_plan);
    await assert.rejects(recordApplication({ ...session, id: 'cs_test_validator_bad', amount_total: 250000 }));
  } finally {
    await rm(process.env.APPLICATION_DIR, { recursive: true, force: true });
  }
});
