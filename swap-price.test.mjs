import assert from 'node:assert/strict';
import test from 'node:test';
import { impliedNativeUsd, selectExactMintPair } from './dist/swap/price.mjs';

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

test('renders a clear unavailable state when no exact quote is returned', async () => {
  const nodes = new Map([
    ['#catecoin-price', { textContent: '' }],
    ['#native-cate-price', { textContent: '' }],
    ['#price-status', { textContent: '' }],
    ['#price-source', { href: '' }],
  ]);
  globalThis.document = { querySelector: (selector) => nodes.get(selector) };
  globalThis.fetch = async () => ({ ok: true, json: async () => [] });

  await import(`./dist/swap/price.mjs?unavailable-test=${Date.now()}`);
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(nodes.get('#catecoin-price').textContent, 'Unavailable');
  assert.equal(nodes.get('#native-cate-price').textContent, 'Unavailable');
  assert.match(nodes.get('#price-status').textContent, /No valid exact-mint USD quote/);
  delete globalThis.document;
  delete globalThis.fetch;
});
