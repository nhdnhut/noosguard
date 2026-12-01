/* Shrinks a picked image in the browser before upload: square-cropped (for
   avatars) or fitted (for logos), at most `max` px, re-encoded as WebP (PNG
   fallback). Re-encoding also drops metadata such as GPS position. The server
   still checks the bytes. */

export async function prepareImage(file: File, opts: { max?: number; square?: boolean } = {}): Promise<string> {
  const max = opts.max ?? 256;
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('type');
  if (file.size > 8_000_000) throw new Error('size');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error('read'));
      i.src = url;
    });
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (opts.square) {
      const side = Math.min(sw, sh);
      sx = (sw - side) / 2;
      sy = (sh - side) / 2;
      sw = sh = side;
    }
    const scale = Math.min(1, max / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const webp = canvas.toDataURL('image/webp', 0.9);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
