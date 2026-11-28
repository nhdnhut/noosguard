import { useEffect, useMemo, useState } from 'react';

/* A figure built cell by cell on the construction grid (5×7 cells per
   glyph). When the text changes, the cells switch on in reading order:
   the decision "assembles" rather than fades in. Reduced motion shows
   the finished figure at once. The text itself is exposed to assistive
   technology; the cells are decoration. */

const G: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  '0': ['01110', '10011', '10101', '10101', '10101', '11001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};

function reducedMotion() {
  if (typeof window === 'undefined') return true;
  return (
    document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  );
}

export function CellFigure({
  text,
  cell = 6,
  className = '',
  label,
}: {
  text: string;
  /** Cell size in px. */
  cell?: number;
  className?: string;
  /** Accessible text when it differs from `text`. */
  label?: string;
}) {
  const glyphs = useMemo(() => [...text.toUpperCase()].map((ch) => G[ch] ?? G[' ']), [text]);
  const total = glyphs.reduce((n, g) => n + g.join('').replace(/0/g, '').length, 0);
  const [lit, setLit] = useState(() => (reducedMotion() ? Number.POSITIVE_INFINITY : 0));

  useEffect(() => {
    if (reducedMotion()) {
      setLit(Number.POSITIVE_INFINITY);
      return;
    }
    setLit(0);
    let n = 0;
    const step = Math.max(1, Math.ceil(total / 14)); // ~14 frames to assemble
    const id = window.setInterval(() => {
      n += step;
      setLit(n);
      if (n >= total) window.clearInterval(id);
    }, 28);
    return () => window.clearInterval(id);
  }, [text, total]);

  let order = 0;
  return (
    <span className={`inline-flex items-end ${className}`} role="img" aria-label={label ?? text}>
      {glyphs.map((g, gi) => (
        <span
          key={gi}
          aria-hidden="true"
          className="g-cells"
          style={{
            gridTemplateColumns: `repeat(${g[0].length}, ${cell}px)`,
            gridAutoRows: `${cell}px`,
            marginRight: gi < glyphs.length - 1 ? cell : 0,
          }}
        >
          {g.join('').split('').map((bit, i) => {
            const on = bit === '1';
            const idx = on ? order++ : -1;
            return <span key={i} className="g-cell" data-on={on && idx < lit ? '1' : '0'} />;
          })}
        </span>
      ))}
    </span>
  );
}
