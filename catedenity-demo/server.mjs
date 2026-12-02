import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { verifySignIn } from '@catecash/catedenity';

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const HANDLE = /^[a-zA-Z0-9_]{3,20}$/;
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
export const bioLength = value => [...segmenter.segment(value)].length;
export const validProfile = ({ handle, bio }) => typeof handle === 'string' && HANDLE.test(handle) && typeof bio === 'string' && bioLength(bio) <= 140;

const token = () => randomBytes(24).toString('hex');
const json = (res, status, data, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(data));
};
async function input(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 8192) throw new Error('Request is too large');
  }
  return JSON.parse(text || '{}');
}

export async function makeApp({ origin = 'http://localhost:8081', dataFile = './data/profiles.json', now = () => Date.now() } = {}) {
  const site = new URL(origin);
  const pending = new Map();
  const sessions = new Map();
  let profiles;
  try { profiles = JSON.parse(await readFile(dataFile, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; profiles = []; }
  if (!Array.isArray(profiles)) throw new Error('Invalid profile store');
  let writing = Promise.resolve();
  const save = async () => {
    await mkdir(dirname(dataFile), { recursive: true });
    const temp = `${dataFile}.${process.pid}.tmp`;
    await writeFile(temp, JSON.stringify(profiles, null, 2), { mode: 0o600 });
    await rename(temp, dataFile);
  };
  const transact = action => {
    const result = writing.then(action);
    writing = result.catch(() => {});
    return result;
  };
  const session = req => {
    const value = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('catedenity_session='))?.split('=')[1];
    const entry = sessions.get(value);
    if (!entry || entry.expires <= now()) return null;
    return entry.address;
  };
  const cookie = (value, maxAge) => `catedenity_session=${value}; Path=/api/catedenity; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${site.protocol === 'https:' ? '; Secure' : ''}`;

  return createServer(async (req, res) => {
    const path = new URL(req.url, site).pathname;
    if (!path.startsWith('/api/catedenity/')) return json(res, 404, { error: 'Not found' });
    if (req.method === 'POST' && req.headers.origin !== site.origin) return json(res, 403, { error: 'Origin mismatch' });
    try {
      if (req.method === 'POST' && path === '/api/catedenity/challenge') {
        const { address, chainId } = await input(req);
        if (!ADDRESS.test(address || '') || !/^[1-9]\d{0,15}$/.test(String(chainId))) return json(res, 400, { error: 'Invalid wallet account or chain' });
        const challenge = { domain: site.host, uri: `${site.origin}/catedenity/`, address, chainId: String(chainId), nonce: token(), issuedAt: new Date(now()).toISOString(), expirationTime: new Date(now() + 5 * 60_000).toISOString(), statement: 'Sign in to Catedenity.' };
        pending.set(challenge.nonce, challenge);
        return json(res, 200, challenge);
      }
      if (req.method === 'POST' && path === '/api/catedenity/verify') {
        const { message, signature } = await input(req);
        const nonce = typeof message === 'string' ? /\nNonce: ([A-Za-z0-9]{8,})\n/.exec(message)?.[1] : null;
        const challenge = pending.get(nonce);
        if (!challenge) return json(res, 401, { error: 'Challenge unavailable' });
        pending.delete(nonce);
        const identity = verifySignIn({ message, signature, challenge, now: new Date(now()) });
        const id = token();
        sessions.set(id, { address: identity.address, expires: now() + 24 * 60 * 60_000 });
        return json(res, 200, { address: identity.address, profile: profiles.find(p => p.address.toLowerCase() === identity.address.toLowerCase()) || null }, { 'Set-Cookie': cookie(id, 86400) });
      }
      if (req.method === 'GET' && path === '/api/catedenity/me') {
        const address = session(req);
        return json(res, 200, { address, profile: address ? profiles.find(p => p.address.toLowerCase() === address.toLowerCase()) || null : null });
      }
      if (req.method === 'POST' && path === '/api/catedenity/profile') {
        const address = session(req);
        if (!address) return json(res, 401, { error: 'Sign in first' });
        const fields = await input(req);
        if (!validProfile(fields)) return json(res, 400, { error: 'Handle must be 3–20 letters, numbers, or underscores; bio must be at most 140 characters.' });
        return transact(async () => {
          const handle = fields.handle.toLowerCase();
          const owner = profiles.find(p => p.handle.toLowerCase() === handle);
          if (owner && owner.address.toLowerCase() !== address.toLowerCase()) return json(res, 409, { error: 'That handle is taken' });
          const own = profiles.find(p => p.address.toLowerCase() === address.toLowerCase());
          const profile = { address, handle: fields.handle, bio: fields.bio, updatedAt: new Date(now()).toISOString() };
          if (own) Object.assign(own, profile); else profiles.push(profile);
          await save();
          return json(res, 200, { profile });
        });
      }
      if (req.method === 'POST' && path === '/api/catedenity/logout') {
        const value = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('catedenity_session='))?.split('=')[1];
        sessions.delete(value);
        return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
      }
      if (req.method === 'GET' && path.startsWith('/api/catedenity/handle/')) {
        const handle = decodeURIComponent(path.slice('/api/catedenity/handle/'.length));
        const profile = HANDLE.test(handle) ? profiles.find(p => p.handle.toLowerCase() === handle.toLowerCase()) : null;
        return json(res, profile ? 200 : 404, profile ? { profile } : { error: 'Handle not found' });
      }
      return json(res, 404, { error: 'Not found' });
    } catch (error) {
      return json(res, error instanceof SyntaxError ? 400 : 400, { error: error.message || 'Request failed' });
    }
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const server = await makeApp({ origin: process.env.SITE_ORIGIN || 'https://catecash.com', dataFile: process.env.PROFILE_FILE || '/app/data/profiles.json' });
  server.listen(Number(process.env.PORT || 3000), '0.0.0.0');
}
