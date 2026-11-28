// Rename the CommonJS build to .cjs so it loads inside a "type": "module" package.
import fs from 'node:fs';
fs.renameSync('dist/cjs/index.js', 'dist/cjs/index.cjs');
