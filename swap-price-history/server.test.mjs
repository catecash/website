import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { collector, database, historyServer, readQuote } from './server.mjs';
import { OFFICIAL_MINT } from '../dist/swap/quote.mjs';

const pair = { chainId: 'solana', baseToken: { address: OFFICIAL_MINT }, priceUsd: '0.000002227',
  volume: { h6: 0, h24: 125.5 } };
const epoch = 1_800_000_000_000;

test('records only exact-mint quotes and keeps missing and zero rolling volume distinct', async () => {
  const check = (response) => readQuote(async (url) => {
    assert.equal(url, 'https://api.dexscreener.com/token-pairs/v1/solana/' + OFFICIAL_MINT);
    return Response.json(response);
  }, () => epoch);
  await assert.rejects(check([{...pair, chainId: 'ethereum'}]), /exact-mint/);
  await assert.rejects(check([{...pair, baseToken: { address: 'other' }}]), /exact-mint/);
  assert.deepEqual(await check([pair]), { second: epoch / 1000, usd: 0.000002227, volume6h: 0, volume24h: 125.5 });
  assert.deepEqual(await check([{...pair, volume: { h24: -1 }}]),
    { second: epoch / 1000, usd: 0.000002227, volume6h: null, volume24h: null });
});

test('waits for the one active request and backs off on 429', async () => {
  const pending = [];
  const store = database(':memory:');
  let now = epoch;
  let resolveQuote;
  let calls = 0;
  const stop = collector(store, {
    fetchQuote: async () => {
      calls++;
      return new Promise(resolve => { resolveQuote = resolve; });
    },
    clock: () => now,
    monotonic: () => now - epoch,
    schedule: (fn, delay) => pending.push({fn, delay}),
    cancel: () => {},
  });
  try {
    pending.shift().fn();
    assert.equal(calls, 1);
    assert.equal(pending.length, 0);
    resolveQuote(Response.json([pair]));
    await new Promise(setImmediate);
    assert.equal(pending[0].delay, 1000);
    now += 1000;
    pending.shift().fn();
    resolveQuote(new Response(null, {status: 429, headers: {'Retry-After': '65'}}));
    await new Promise(setImmediate);
    assert.equal(calls, 2);
    assert.equal(pending[0].delay, 65_000);
    assert.equal(store.state().resume_at, now + 65_000);
    assert.equal(store.history(now).status, 'stale');
  } finally {
    await stop();
    store.close();
  }
});

test('public reads are bounded, read-only and independent of collection', async () => {
  const store = database(':memory:');
  const server = historyServer(store, () => epoch);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/swap/api/price-history`;
  try {
    const first = await (await fetch(url)).json();
    assert.equal(first.status, 'empty');
    store.fail(1, epoch + 30_000);
    assert.equal((await fetch(url)).status, 503);
    const second = epoch / 1000;
    const sample = {second, usd: 0.1, volume6h: null, volume24h: 0};
    store.record(sample);
    store.record({...sample, usd: 0.2});
    const results = await Promise.all(Array.from({length: 20}, async () => (await fetch(url)).json()));
    for (const result of results) {
      assert.equal(result.status, 'current');
      assert.deepEqual(result.points, [[second, 0.1, null, 0]]);
      assert.equal(result.end - result.start + 1, 900);
    }
    assert.equal((await fetch(url, {method: 'POST'})).status, 405);
    assert.equal((await fetch(url + '?mint=arbitrary')).status, 404);
  } finally {
    server.close();
    await once(server, 'close');
    store.close();
  }
});
