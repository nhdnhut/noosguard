import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/* Migrations are immutable once committed: production only runs files it has
   not seen, so editing an applied file silently never reaches it (this is how
   pending_outcomes went missing). Change the schema with a new file instead.
   A new file is added to server/migrations.lock.json in the same commit. */

const dir = path.join(import.meta.dirname, 'migrations');
const lock = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'migrations.lock.json'), 'utf8')) as Record<string, string>;

describe('migrations lock', () => {
  it('no committed migration was edited, and every migration is locked', () => {
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
    const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex');
    expect(files.filter((f) => !lock[f]), 'add new migrations to migrations.lock.json').toEqual([]);
    expect(files.filter((f) => lock[f] && lock[f] !== sha(f)), 'never edit an applied migration; add a new one').toEqual([]);
    expect(Object.keys(lock).filter((f) => !files.includes(f)), 'a locked migration was deleted').toEqual([]);
  });
});
