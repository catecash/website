import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getProgramDerivedAddress } from '@solana/addresses';
import { getBase58Encoder } from '@solana/codecs-strings';
import { MINT, PROGRAM, observeVerifiedProgram } from './chain.mjs';

const token = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const from58 = (address) => getBase58Encoder().encode(address);
const derive = async (...seeds) => (await getProgramDerivedAddress({ programAddress: PROGRAM, seeds }))[0];
const now = 1_800_000_000;
const account = (owner, raw) => ({ owner, executable: false, data: [raw.toString('base64'), 'base64'] });
const result = (value) => ({ context: { slot: 100 }, value });

async function fixture({ expired = false, enabled = true, underfunded = false } = {}) {
  const id = Buffer.alloc(32, 7);
  const maker = Buffer.alloc(32, 8);
  const address = await derive('order', maker, id);
  const vaultAddress = await derive('vault', from58(address));
  const authority = await derive('authority', from58(address));
  const assetAddress = await derive('asset', from58(MINT));
  const asset = Buffer.from([1, ...from58(MINT), ...from58(token), 0, Number(enabled)]);
  const mint = Buffer.alloc(82);
  mint.set([6, 1], 44);
  const order = Buffer.alloc(360);
  order.set([1, 0, ...id, ...maker, ...from58(MINT), ...from58(vaultAddress)], 0);
  order.set(Buffer.from('050bf7476db81684aeb38337fc931bd8bc4480fde43fb0a14fef172f85c5c323', 'hex'), 130);
  order.writeBigUInt64LE(2_500_000n, 162);
  order.writeBigUInt64LE(2_500_000n, 170);
  order[178] = 2;
  order[211] = 1;
  const expiry = now + (expired ? 50 : 66) * 60;
  order.writeBigInt64LE(BigInt(expiry), 243);
  order.writeBigInt64LE(BigInt(expiry + 375 * 60), 251);
  const vault = Buffer.alloc(165);
  vault.set([...from58(MINT), ...from58(authority)]);
  vault.writeBigUInt64LE(underfunded ? 1n : 2_500_000n, 64);
  vault[108] = 1;
  const calls = [];
  const rpc = async (method, [keys]) => {
    calls.push(method);
    if (method === 'getProgramAccounts') {
      assert.equal(keys, PROGRAM);
      return result([{ pubkey: address, account: account(PROGRAM, order) }]);
    }
    assert.equal(method, 'getMultipleAccounts');
    assert.equal(keys[0], assetAddress);
    if (keys[1] === MINT) return result([account(PROGRAM, asset), account(token, mint)]);
    assert.deepEqual(keys, [assetAddress, address, vaultAddress]);
    return result([account(PROGRAM, asset), account(PROGRAM, order), account(token, vault)]);
  };
  return { run: () => observeVerifiedProgram(rpc, 100, () => now * 1000), calls, address };
}

test('only a funded, initialized, eligible escrow contributes its exact token atoms', async () => {
  const { run, address } = await fixture();
  const snapshot = await run();
  assert.equal(snapshot.atoms, '2500000');
  assert.equal(snapshot.offers[0].address, address);
});

test('expired offers and a disabled asset yield verified zero', async () => {
  for (const options of [{ expired: true }, { enabled: false }]) {
    const { run, calls } = await fixture(options);
    assert.equal((await run()).atoms, '0');
    assert.equal(calls.length, 2);
  }
});

test('an escrow validation failure fails the observation', async () => {
  const { run } = await fixture({ underfunded: true });
  await assert.rejects(run(), /Unverified Catecoin escrow/);
});
