import { randomBytes } from 'node:crypto';
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { provisionWallet } from './wallet.mjs';

const [keyPath, tokenPath] = process.argv.slice(2);
if (!keyPath || !tokenPath) {
  console.error('Usage: node provision.mjs /private/path/wallet.key /private/path/payout.token');
  process.exit(2);
}
process.umask(0o077);
// Refuse to overwrite either secret. Operators should verify both paths are absent first.
if (existsSync(keyPath) || existsSync(tokenPath)) throw new Error('Refusing to overwrite an existing wallet key or token');
const address = provisionWallet(keyPath);
try { writeFileSync(tokenPath, randomBytes(32).toString('hex') + '\n', { flag: 'wx', mode: 0o600 }); }
catch (error) { unlinkSync(keyPath); throw error; }
console.log(`Faucet funding address: ${address}`);
console.log('Back up the wallet key file securely before funding this address.');
