import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { qrDataUrl, qrSvg } from './lib/qr';

/* The QR is drawn module by module: reading the path back must give exactly
   the library's matrix, with a 4-module quiet zone, as an inline data: URL. */
describe('QR codes', () => {
  it('draws every module of the code, and nothing else', () => {
    const text = 'https://id.noosguard.workers.dev/id/approve/3f1c2a9e-1111-4222-8333-944455556666';
    const svg = qrSvg(text);
    const m = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
    const size = m.size + 8;
    expect(svg).toContain(`viewBox="0 0 ${size} ${size}"`);
    const drawn = new Set<string>();
    for (const [, x, y, w] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(w); i++) drawn.add(`${Number(x) + i - 4},${Number(y) - 4}`);
    let dark = 0;
    for (let y = 0; y < m.size; y++)
      for (let x = 0; x < m.size; x++) {
        expect(drawn.has(`${x},${y}`), `${x},${y}`).toBe(Boolean(m.get(y, x)));
        if (m.get(y, x)) dark++;
      }
    expect(drawn.size).toBe(dark);
    expect(qrDataUrl(text)).toMatch(/^data:image\/svg\+xml;base64,/);
  });
});
