# Catedenity

Wallet sign-in building blocks for MetaMask and other EIP-1193 Ethereum wallets. This package does **not** connect to the Catecash browser extension, and a wallet signature alone is not a login session.

The server-side `@catecash/catedenity/solana` export also verifies Ed25519 signatures from Solana accounts. It does not create a challenge, session, or browser wallet connection. The application must compare the signed message to its stored, single-use challenge and consume that challenge atomically. Do not treat an Ethereum SIWE session as proof of Solana account ownership.

## Install

```sh
npm install @catecash/catedenity
```

## Flow

1. On the server, generate a cryptographically random, single-use alphanumeric nonce, store it with the requested address, chain ID, domain, URI, issue time, and a short expiry.
2. Return that stored challenge to the browser. Call `signIn` only from a user click.
3. The browser requests accounts and signs the exact SIWE message with `personal_sign`.
4. On the server, look up the pending challenge by nonce, call `verifySignIn`, atomically consume the nonce, and create a secure, HttpOnly session cookie.

```js
import { signIn } from '@catecash/catedenity/browser';

// Browser: callbacks call your own server endpoints.
const session = await signIn({
  getChallenge: body => fetch('/api/auth/challenge', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), credentials: 'same-origin'
  }).then(r => r.json()),
  submit: body => fetch('/api/auth/verify', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), credentials: 'same-origin'
  }).then(r => r.json())
});

// Server, after loading the matching stored challenge:
import { verifySignIn } from '@catecash/catedenity';
const identity = verifySignIn({ message, signature, challenge });
// Atomically consume the nonce and create the session here.
```

`verifySignIn` supports EOA signatures. Contract wallets need EIP-1271 verification before they can be accepted. Bind the session to the verified address; do not trust the address supplied by the browser. Restrict accepted domains, URIs, chain IDs, and CORS origins at your server boundary. The [Catedenity demo](https://github.com/catecash/website/tree/main/catedenity-demo) shows a basic site endpoint; the library does not host or manage sessions for other sites.

The message format follows [ERC-4361](https://eips.ethereum.org/EIPS/eip-4361), and the provider API follows [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193).
