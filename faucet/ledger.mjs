import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomBytes } from 'node:crypto';

export class Ledger {
  constructor(directory) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    this.file = join(directory, 'claims.json');
    try { this.claims = JSON.parse(readFileSync(this.file, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.claims = [];
    }
    if (!Array.isArray(this.claims)) throw new Error('Invalid faucet ledger');
  }

  save() {
    const temporary = `${this.file}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    writeFileSync(temporary, JSON.stringify(this.claims) + '\n', { flag: 'wx', mode: 0o600 });
    const fileFd = openSync(temporary, 'r');
    try { fsyncSync(fileFd); } finally { closeSync(fileFd); }
    renameSync(temporary, this.file);
    const dirFd = openSync(dirname(this.file), 'r');
    try { fsyncSync(dirFd); } finally { closeSync(dirFd); }
  }

  evaluate({ address, ipHash, now, amountAtoms, addressCooldownMs, ipCooldownMs, dailyCapAtoms, totalCapAtoms }) {
    const active = this.claims.filter(claim => claim.state !== 'failed');
    const addressClaim = active.findLast(claim => claim.address === address);
    const ipClaim = active.findLast(claim => claim.ipHash === ipHash);
    const nextAt = Math.max(
      addressClaim ? addressClaim.createdAt + addressCooldownMs : 0,
      ipClaim ? ipClaim.createdAt + ipCooldownMs : 0
    );
    if (now < nextAt) return { allowed: false, reason: 'cooldown', nextAt };
    const today = Math.floor(now / 86_400_000);
    const daily = active.filter(claim => Math.floor(claim.createdAt / 86_400_000) === today)
      .reduce((sum, claim) => sum + BigInt(claim.amountAtoms), 0n);
    const total = active.reduce((sum, claim) => sum + BigInt(claim.amountAtoms), 0n);
    if (dailyCapAtoms != null && daily + amountAtoms > dailyCapAtoms) return { allowed: false, reason: 'daily_limit' };
    if (totalCapAtoms != null && total + amountAtoms > totalCapAtoms) return { allowed: false, reason: 'total_limit' };
    if (active.some(claim => claim.state === 'reserved')) return { allowed: false, reason: 'busy' };
    return { allowed: true };
  }

  reserve(claim) { this.claims.push({ ...claim, state: 'reserved' }); this.save(); }
  mark(id, state, txid = null) {
    const claim = this.claims.find(item => item.id === id);
    if (!claim) throw new Error('Unknown claim');
    claim.state = state;
    claim.txid = txid;
    this.save();
  }
}
