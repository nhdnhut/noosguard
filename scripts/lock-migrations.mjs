// Adds new migration files to server/migrations.lock.json. Never rewrites an
// existing entry: an applied migration must not change (see migrations-lock.test.ts).
import crypto from 'node:crypto';
import fs from 'node:fs';
const dir = 'server/migrations';
const lockPath = 'server/migrations.lock.json';
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
let added = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
  if (lock[f]) continue;
  lock[f] = crypto.createHash('sha256').update(fs.readFileSync(`${dir}/${f}`)).digest('hex');
  added++;
}
fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
console.log(`${added} migration(s) added to the lock`);
