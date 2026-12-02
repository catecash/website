import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Wallet } from 'ethers';
import { createMessage } from '../../catedenity/src/browser.js';
import { makeApp } from '../server.mjs';

test('wallet sign-in, unique handles, Unicode bio limit, and persistence', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'catedenity-test-'));
  const dataFile = join(dir, 'profiles.json');
  const server = await makeApp({ origin: 'http://localhost:8081', dataFile });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = async (path, body, cookie = '') => {
    const response = await fetch(base + path, { method: 'POST', headers: { Origin: 'http://localhost:8081', Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const login = async wallet => {
    const challenge = (await post('/api/catedenity/challenge', { address: wallet.address, chainId: '1' })).data;
    const message = createMessage(challenge);
    const signature = await wallet.signMessage(message);
    const result = await post('/api/catedenity/verify', { message, signature });
    assert.equal(result.status, 200);
    assert.equal((await post('/api/catedenity/verify', { message, signature })).status, 401);
    return result.cookie;
  };
  try {
    const first = Wallet.createRandom();
    const second = Wallet.createRandom();
    const firstCookie = await login(first);
    assert.equal((await post('/api/catedenity/profile', { handle: 'Kitty_Cat', bio: '🐈'.repeat(140) }, firstCookie)).status, 200);
    assert.equal((await post('/api/catedenity/profile', { handle: 'Kitty_Cat', bio: '🐈'.repeat(141) }, firstCookie)).status, 400);
    const secondCookie = await login(second);
    assert.equal((await post('/api/catedenity/profile', { handle: 'kitty_cat', bio: 'hello' }, secondCookie)).status, 409);
    assert.equal((await post('/api/catedenity/profile', { handle: 'other_cat', bio: 'hello\nworld' }, secondCookie)).status, 200);
    const stored = JSON.parse(await readFile(dataFile, 'utf8'));
    assert.deepEqual(stored.map(p => p.handle), ['Kitty_Cat', 'other_cat']);
    assert.equal((await post('/api/catedenity/profile', { handle: 'bad', bio: 'x' })).status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
