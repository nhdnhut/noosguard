import { memo, useEffect, useMemo, useState } from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 639px)';

export function useIsMobileAsciiViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_MEDIA_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(MOBILE_MEDIA_QUERY);
    setIsMobile(mql.matches);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  return isMobile;
}

/* ============================================================================
   2D MULTI-TONE ASCII BUFFER & CELL-LOCKED 1ch RENDERER
   ============================================================================ */

export type AsciiTone =
  | 'dust'
  | 'line'
  | 'violet'
  | 'cyan'
  | 'glow'
  | 'teal'
  | 'amber'
  | 'rose'
  | 'label';

const TONE_CLASS_MAP: Record<AsciiTone, string> = {
  dust: 'ng-tone-dust',
  line: 'ng-tone-line',
  violet: 'ng-tone-violet',
  cyan: 'ng-tone-cyan',
  glow: 'ng-tone-glow',
  teal: 'ng-tone-teal',
  amber: 'ng-tone-amber',
  rose: 'ng-tone-rose',
  label: 'ng-tone-label',
};

export interface AsciiRun {
  text: string;
  tone: AsciiTone;
  isGlyph?: boolean;
}

export interface AsciiBuffer {
  readonly rows: number;
  readonly cols: number;
  set: (r: number, c: number, ch: string, tone?: AsciiTone) => void;
  text: (r: number, c: number, str: string, tone?: AsciiTone) => void;
  centerText: (r: number, str: string, tone?: AsciiTone) => void;
  hline: (r: number, c1: number, c2: number, ch?: string, tone?: AsciiTone) => void;
  vline: (c: number, r1: number, r2: number, ch?: string, tone?: AsciiTone) => void;
  box: (
    r: number,
    c: number,
    w: number,
    h: number,
    tone?: AsciiTone,
    style?: 'unicode' | 'ascii',
  ) => void;
  doubleBox: (r: number, c: number, w: number, h: number, tone?: AsciiTone) => void;
  roundBox: (r: number, c: number, w: number, h: number, tone?: AsciiTone) => void;
  bar: (
    r: number,
    c: number,
    width: number,
    ratio: number,
    fillTone?: AsciiTone,
    emptyTone?: AsciiTone,
  ) => void;
  toRows: () => AsciiRun[][];
  toPlainText: () => string;
}

/**
 * One caption voice across every ASCII drawing: "A E G I S   ·   S H I E L D"
 * becomes "AEGIS · SHIELD". Plain captions pass through untouched.
 */
export function normalizeCaption(raw: string): string {
  const trimmed = raw.trim();
  if (!/^\S( \S){3,}/.test(trimmed)) return trimmed;
  return trimmed
    .split(/\s{2,}/)
    .map((token) => (/^\S( \S)*$/.test(token) ? token.replace(/ /g, '') : token))
    .join(' ');
}

export function fitAsciiCaption(raw: string, cols: number): string {
  const budget = Math.max(8, cols - 2);
  if (raw.length <= budget) return raw;
  const compactGaps = raw.replace(/ {3}/g, ' · ');
  const compactLetters = compactGaps.replace(/(?<=\S) (?=\S)/g, '');
  return compactLetters.length <= budget
    ? compactLetters
    : compactLetters.slice(0, budget);
}

export function createAsciiBuffer(rows: number, cols: number): AsciiBuffer {
  const safeRows = Math.max(1, Math.floor(rows));
  const safeCols = Math.max(1, Math.floor(cols));
  const chars: string[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => ' '),
  );
  const tones: AsciiTone[][] = Array.from({ length: safeRows }, () =>
    Array.from({ length: safeCols }, () => 'line'),
  );

  const set = (r: number, c: number, ch: string, tone: AsciiTone = 'line') => {
    const ri = Math.round(r);
    const ci = Math.round(c);
    if (ri < 0 || ri >= safeRows || ci < 0 || ci >= safeCols || !ch) return;
    chars[ri][ci] = ch[0];
    tones[ri][ci] = tone;
  };

  const text = (r: number, c: number, str: string, tone: AsciiTone = 'label') => {
    const ri = Math.round(r);
    const startCol = Math.round(c);
    if (ri < 0 || ri >= safeRows) return;
    for (let i = 0; i < str.length; i++) {
      const ci = startCol + i;
      if (ci >= 0 && ci < safeCols) {
        chars[ri][ci] = str[i];
        tones[ri][ci] = tone;
      }
    }
  };

  const centerText = (r: number, str: string, tone: AsciiTone = 'label') => {
    const fitted = fitAsciiCaption(normalizeCaption(str), safeCols);
    const start = Math.floor((safeCols - fitted.length) / 2);
    text(r, start, fitted, tone);
  };

  const hline = (r: number, c1: number, c2: number, ch = '─', tone: AsciiTone = 'line') => {
    const from = Math.min(Math.round(c1), Math.round(c2));
    const to = Math.max(Math.round(c1), Math.round(c2));
    for (let c = from; c <= to; c++) {
      set(r, c, ch, tone);
    }
  };

  const vline = (c: number, r1: number, r2: number, ch = '│', tone: AsciiTone = 'line') => {
    const from = Math.min(Math.round(r1), Math.round(r2));
    const to = Math.max(Math.round(r1), Math.round(r2));
    for (let r = from; r <= to; r++) {
      set(r, c, ch, tone);
    }
  };

  const box = (
    r: number,
    c: number,
    w: number,
    h: number,
    tone: AsciiTone = 'line',
    style: 'unicode' | 'ascii' = 'unicode',
  ) => {
    if (w < 2 || h < 2) return;
    const tl = style === 'unicode' ? '┌' : '+';
    const tr = style === 'unicode' ? '┐' : '+';
    const bl = style === 'unicode' ? '└' : '+';
    const br = style === 'unicode' ? '┘' : '+';
    const hz = style === 'unicode' ? '─' : '-';
    const vt = style === 'unicode' ? '│' : '|';
    const r2 = r + h - 1;
    const c2 = c + w - 1;
    hline(r, c + 1, c2 - 1, hz, tone);
    hline(r2, c + 1, c2 - 1, hz, tone);
    vline(c, r + 1, r2 - 1, vt, tone);
    vline(c2, r + 1, r2 - 1, vt, tone);
    set(r, c, tl, tone);
    set(r, c2, tr, tone);
    set(r2, c, bl, tone);
    set(r2, c2, br, tone);
  };

  const doubleBox = (r: number, c: number, w: number, h: number, tone: AsciiTone = 'line') => {
    if (w < 2 || h < 2) return;
    const r2 = r + h - 1;
    const c2 = c + w - 1;
    hline(r, c + 1, c2 - 1, '═', tone);
    hline(r2, c + 1, c2 - 1, '═', tone);
    vline(c, r + 1, r2 - 1, '║', tone);
    vline(c2, r + 1, r2 - 1, '║', tone);
    set(r, c, '╔', tone);
    set(r, c2, '╗', tone);
    set(r2, c, '╚', tone);
    set(r2, c2, '╝', tone);
  };

  const roundBox = (r: number, c: number, w: number, h: number, tone: AsciiTone = 'line') => {
    if (w < 2 || h < 2) return;
    const r2 = r + h - 1;
    const c2 = c + w - 1;
    hline(r, c + 1, c2 - 1, '─', tone);
    hline(r2, c + 1, c2 - 1, '─', tone);
    vline(c, r + 1, r2 - 1, '│', tone);
    vline(c2, r + 1, r2 - 1, '│', tone);
    set(r, c, '╭', tone);
    set(r, c2, '╮', tone);
    set(r2, c, '╰', tone);
    set(r2, c2, '╯', tone);
  };

  const bar = (
    r: number,
    c: number,
    width: number,
    ratio: number,
    fillTone: AsciiTone = 'cyan',
    emptyTone: AsciiTone = 'dust',
  ) => {
    const safeWidth = Math.max(1, Math.round(width));
    const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const exact = clamped * safeWidth;
    const full = Math.floor(exact);
    const rem = exact - full;
    // Line-alphabet meter: a drawn run, a head node, a dotted remainder.
    const head = Math.min(safeWidth - 1, rem >= 0.35 ? full : Math.max(0, full - 1));
    for (let i = 0; i < safeWidth; i++) {
      if (clamped > 0 && i === head) {
        set(r, c + i, '●', fillTone);
      } else if (clamped > 0 && i < head) {
        set(r, c + i, '━', fillTone);
      } else {
        set(r, c + i, '·', emptyTone);
      }
    }
  };

  const toRows = (): AsciiRun[][] =>
    chars.map((rowChars, rIdx) => {
      const rowTones = tones[rIdx];
      const runs: AsciiRun[] = [];
      let currentRun: AsciiRun | null = null;

      for (let c = 0; c < safeCols; c++) {
        const ch = rowChars[c];
        const tone = rowTones[c];
        const isUnicodeSymbol = ch.charCodeAt(0) >= 0x80 && ch !== ' ';

        if (isUnicodeSymbol) {
          if (currentRun) {
            runs.push(currentRun);
            currentRun = null;
          }
          runs.push({ text: ch, tone, isGlyph: true });
          continue;
        }

        if (currentRun && !currentRun.isGlyph && currentRun.tone === tone) {
          currentRun.text += ch;
        } else {
          if (currentRun) runs.push(currentRun);
          currentRun = { text: ch, tone };
        }
      }

      if (currentRun) runs.push(currentRun);
      return runs;
    });

  const toPlainText = () => chars.map((row) => row.join('')).join('\n');

  return {
    rows: safeRows,
    cols: safeCols,
    set,
    text,
    centerText,
    hline,
    vline,
    box,
    doubleBox,
    roundBox,
    bar,
    toRows,
    toPlainText,
  };
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'text-[9.5px] leading-[1.22]',
  sm: 'text-[10px] leading-[1.2] sm:text-[10.5px]',
  md: 'text-[10.5px] leading-[1.2] sm:text-[11px]',
  lg: 'text-[10.5px] leading-[1.18] sm:text-[11.5px]',
};

export function AsciiBufferPre({
  buffer,
  size,
  align,
  fontClassName,
}: {
  buffer: AsciiBuffer;
  size: 'xs' | 'sm' | 'md' | 'lg';
  align: 'left' | 'center';
  fontClassName?: string;
}) {
  const rows = useMemo(() => buffer.toRows(), [buffer]);

  return (
    <pre
      className={`ng-ascii-art ${fontClassName ?? SIZE_CLASSES[size]} ${
        align === 'center' ? 'mx-auto w-fit' : 'w-fit'
      }`}
    >
      {rows.map((runs, rIdx) => (
        <div key={rIdx}>
          {runs.map((run, idx) =>
            run.isGlyph ? (
              <span key={idx} className={`ng-ascii-glyph ${TONE_CLASS_MAP[run.tone]}`}>
                {run.text}
              </span>
            ) : (
              <span key={idx} className={TONE_CLASS_MAP[run.tone]}>
                {run.text}
              </span>
            ),
          )}
        </div>
      ))}
    </pre>
  );
}

export const AsciiCanvas = memo(function AsciiCanvas({
  buffer,
  mobileBuffer,
  size = 'sm',
  mobileSize = 'xs',
  align = 'center',
  className = '',
}: {
  buffer: AsciiBuffer;
  mobileBuffer?: AsciiBuffer;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  mobileSize?: 'xs' | 'sm';
  align?: 'left' | 'center';
  className?: string;
}) {
  const isMobile = useIsMobileAsciiViewport();
  const useMobile = isMobile && Boolean(mobileBuffer);
  const activeBuffer = useMobile && mobileBuffer ? mobileBuffer : buffer;
  const activeSize = useMobile ? mobileSize : size;

  return (
    <div
      aria-hidden="true"
      className={`ng-ascii-scroll min-w-0 max-w-full overflow-x-auto overflow-y-hidden py-0.5 select-none ${className}`}
    >
      <AsciiBufferPre buffer={activeBuffer} size={activeSize} align={align} />
    </div>
  );
});
