import assert from 'node:assert/strict';
import test from 'node:test';
import { impliedNativeUsd, parseHistory, renderHistory, selectExactMintPair } from './dist/swap/price.mjs';

const mint = '4kShvfhLCUbNHbiG1PoYyi5e318jrUBtj3HSxqtRpump';

test('accepts only an exact Solana base-mint quote', () => {
  const exact = { chainId: 'solana', baseToken: { address: mint }, priceUsd: '0.000002227' };
  const pairs = [
    { chainId: 'ethereum', baseToken: { address: mint }, priceUsd: '100' },
    { chainId: 'solana', baseToken: { address: 'wrong-mint' }, priceUsd: '100' },
    { chainId: 'solana', baseToken: { address: mint }, priceUsd: 'not-a-price' },
    exact,
  ];

  assert.equal(selectExactMintPair(pairs), exact);
});

test('keeps a valid exact-mint quote when liquidity is not reported', () => {
  const exact = { chainId: 'solana', baseToken: { address: mint }, priceUsd: '0.000002227' };
  assert.equal(selectExactMintPair([exact]), exact);
});

test('returns unavailable for malformed, wrong-chain, or wrong-mint data', () => {
  assert.equal(selectExactMintPair(null), null);
  assert.equal(selectExactMintPair([]), null);
  assert.equal(selectExactMintPair([{ chainId: 'solana', baseToken: { address: 'wrong' }, priceUsd: '1' }]), null);
});

test('derives native CATE at exactly 100 times the Catecoin quote', () => {
  assert.equal(impliedNativeUsd('0.000002227'), 0.0002227);
  assert.equal(impliedNativeUsd('invalid'), null);
  assert.equal(impliedNativeUsd(0), null);
});

test('distinguishes empty, unavailable, and stale displays, and preserves observed zero volume', () => {
  const nodes = new Map();
  globalThis.document = { getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, { getBoundingClientRect: () => ({ width: 0, height: 0 }) });
    return nodes.get(id);
  }};
  try {
    renderHistory({status: 'empty', points: []});
    assert.match(nodes.get('price-status').textContent, /Waiting for the first/);
    renderHistory(null);
    assert.equal(nodes.get('catecoin-price').textContent, 'Unavailable');
    assert.match(nodes.get('price-status').textContent, /No valid exact-mint USD quote/);
    renderHistory({status: 'stale', points: [[1000, 0.000002227, null, 0]]});
    assert.equal(nodes.get('native-cate-price').textContent, '$0.0002227');
    assert.equal(nodes.get('volume-day-latest').textContent, '$0.00');
    assert.match(nodes.get('price-status').textContent, /updates delayed/);
  } finally {
    delete globalThis.document;
  }
});

test('validates bounded, timestamped history and rejects duplicates and invalid volume', () => {
  const payload = {status: 'current', start: 100, end: 999, points: [[998, 0.001, null, 0]]};
  assert.deepEqual(parseHistory(payload), payload);
  assert.equal(parseHistory({...payload, points: [payload.points[0], payload.points[0]]}), null);
  assert.equal(parseHistory({...payload, points: [[999, 0.001, null, -1]]}), null);
});
