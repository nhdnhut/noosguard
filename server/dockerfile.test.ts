import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/* The runtime image copies only server/ plus a few shared files from src/.
   A server import of any other src/ file works in tests but crashes the
   container at start (this happened once). Every such import must be copied
   by the Dockerfile. */

const root = path.join(import.meta.dirname, '..');
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : files(path.join(dir, e.name))) : e.name.endsWith('.ts') && !e.name.endsWith('.test.ts') ? [path.join(dir, e.name)] : []));

describe('runtime image', () => {
  it('copies every src/ file the server imports', () => {
    const dockerfile = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
    const needed = new Set<string>();
    for (const f of files(path.join(root, 'server'))) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/from '(\.\.\/[^']+)'/g)) {
        const target = path.relative(root, path.resolve(path.dirname(f), m[1]));
        if (target.startsWith('src/')) needed.add(`${target}.ts`);
      }
    }
    expect([...needed].filter((t) => !dockerfile.includes(`COPY ${t}`))).toEqual([]);
  });
});
