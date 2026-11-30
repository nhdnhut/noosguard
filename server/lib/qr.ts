import QRCode from 'qrcode';

/* QR codes drawn as one filled path of whole modules (no strokes on half-pixel
   lines), with the standard 4-module quiet zone, so they stay crisp and
   scannable at any size and on any background. */

export function qrSvg(text: string, dark = '#0b1b33'): string {
  const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const n = q.modules.size;
  const quiet = 4;
  const size = n + quiet * 2;
  let d = '';
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!q.modules.get(y, x)) {
        x++;
        continue;
      }
      const start = x;
      while (x < n && q.modules.get(y, x)) x++;
      d += `M${start + quiet} ${y + quiet}h${x - start}v1h${start - x}z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 8}" height="${size * 8}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path fill="${dark}" d="${d}"/></svg>`;
}

/** The QR as a data: URL — shown by any page whatever its image policy, and the payload never travels in a URL. */
export function qrDataUrl(text: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(qrSvg(text)).toString('base64')}`;
}
