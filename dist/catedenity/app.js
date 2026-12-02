import { signIn } from './library.js';

const $ = id => document.getElementById(id);
const connect = $('connect');
const logout = $('logout');
const form = $('profile-form');
const handle = $('handle');
const bio = $('bio');
const status = $('demo-status');
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const length = text => [...segmenter.segment(text)].length;
let address = null;

async function api(path, options = {}) {
  const response = await fetch(`/api/catedenity/${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Wallet sign-in is currently unavailable.');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function preview() {
  $('preview-handle').textContent = `@${handle.value || 'yourhandle'}`;
  $('preview-bio').textContent = bio.value || 'Your bio appears here.';
  $('preview-address').textContent = address || 'Wallet address appears after sign-in';
  const count = length(bio.value);
  $('bio-count').textContent = `${count} / 140 characters`;
  $('bio-count').style.color = count > 140 ? '#b83927' : '';
}

function render(data) {
  address = data.address || null;
  $('wallet-state').textContent = address ? `Signed in as ${address}` : 'Connect a wallet to create your profile.';
  connect.hidden = Boolean(address);
  logout.hidden = !address;
  form.hidden = !address;
  handle.value = data.profile?.handle || '';
  bio.value = data.profile?.bio || '';
  preview();
}

connect.addEventListener('click', async () => {
  connect.disabled = true;
  status.textContent = 'Waiting for your wallet…';
  try {
    const data = await signIn({
      getChallenge: body => api('challenge', { method: 'POST', body: JSON.stringify(body) }),
      submit: body => api('verify', { method: 'POST', body: JSON.stringify(body) })
    });
    render(data);
    status.textContent = data.profile ? 'Welcome back.' : 'Signed in. Choose your handle and bio.';
  } catch (error) {
    status.textContent = error.message;
  } finally { connect.disabled = false; }
});

logout.addEventListener('click', async () => {
  try { await api('logout', { method: 'POST', body: '{}' }); }
  catch (error) { status.textContent = error.message; return; }
  render({ address: null, profile: null });
  status.textContent = 'Signed out.';
});

handle.addEventListener('input', preview);
bio.addEventListener('input', preview);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  if (length(bio.value) > 140) { status.textContent = 'Bio must be 140 characters or less.'; return; }
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  status.textContent = 'Saving…';
  try {
    const result = await api('profile', { method: 'POST', body: JSON.stringify({ handle: handle.value, bio: bio.value }) });
    render({ address, profile: result.profile });
    status.textContent = `Saved @${result.profile.handle}.`;
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

const wallet = globalThis.ethereum;
wallet?.on?.('accountsChanged', () => {
  if (address) logout.click();
});
wallet?.on?.('chainChanged', () => {
  if (address) logout.click();
});

api('me').then(data => {
  render(data);
  connect.disabled = false;
}).catch(() => { $('wallet-state').textContent = 'Wallet sign-in is currently unavailable.'; });
