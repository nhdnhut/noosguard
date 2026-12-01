/* Renders the submission documents (docs/submission/*.html) to PDF with Chromium. */
import { chromium } from 'playwright';
const [src, out, w, h] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome' });
const p = await b.newPage();
await p.goto('file://' + src, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
const over = await p.evaluate(() => ({ sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, ih: innerHeight }));
console.log('overflow check', JSON.stringify(over));
await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true, ...(w ? { width: w, height: h } : {}) });
await b.close();
