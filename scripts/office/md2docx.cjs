// Small Markdown → .docx converter for the team's own docs (headings, paragraphs, nested
// bullet/numbered lists, tables, code blocks, quotes, bold/italic/code/links).
//   NODE_PATH=<dir with node_modules of docx> node scripts/office/md2docx.cjs in.md out.docx "Header text"
const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, ExternalHyperlink, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, LevelFormat, AlignmentType, HeadingLevel, Header, Footer, PageNumber, TabStopType,
} = require('docx');

const BLUE = '0A5CFF', BLUE_T = '0047D6', INK = '111111', INK2 = '3A4250', MUTED = '5B6474', RULE = 'DFE5EE', WASH = 'EBF1FF', INSET = 'F5F7FA';
const FONT = 'Arial', MONO = 'Courier New';
const PAGE_W = 11906, MARGIN = 1134; // A4, 2 cm margins
const CONTENT_W = PAGE_W - 2 * MARGIN;

function inline(text, base = {}) {
  const out = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\))/g;
  let last = 0, m;
  const push = (t, o = {}) => t && out.push(new TextRun({ text: t, font: FONT, ...base, ...o }));
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index));
    if (m[2]) out.push(...inline(m[2], { ...base, bold: true, color: base.color || INK }));
    else if (m[3]) push(m[3], { italics: true });
    else if (m[4]) push(m[4], { font: MONO, size: (base.size || 21) - 1, color: BLUE_T, shading: { type: ShadingType.CLEAR, color: 'auto', fill: INSET } });
    else if (m[5]) {
      const url = /^https?:/.test(m[6]) ? m[6] : null;
      if (url) out.push(new ExternalHyperlink({ link: url, children: [new TextRun({ text: m[5], font: FONT, style: 'Hyperlink', ...base })] }));
      else push(m[5], { color: BLUE_T });
    }
    last = re.lastIndex;
  }
  push(text.slice(last));
  return out;
}

function convert(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const blocks = [];
  let i = 0, listInstance = 0;
  const para = (t, o = {}) => blocks.push(new Paragraph({ children: inline(t, o.run), spacing: { after: 120, line: 288 }, ...o.p }));
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      i++;
      code.forEach((c, k) => blocks.push(new Paragraph({
        children: [new TextRun({ text: c || ' ', font: MONO, size: 17, color: INK })],
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: INSET },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 6 } },
        indent: { left: 120 },
        spacing: { before: k === 0 ? 60 : 0, after: k === code.length - 1 ? 160 : 0, line: 240 },
        keepNext: k < code.length - 1, keepLines: true,
      })));
      continue;
    }
    let h = l.match(/^(#{1,3}) (.*)/);
    if (h) {
      const lvl = h[1].length;
      blocks.push(new Paragraph({ heading: [HeadingLevel.TITLE, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2][lvl - 1], children: inline(h[2]) }));
      i++; continue;
    }
    if (/^---+\s*$/.test(l)) {
      blocks.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 1 } }, spacing: { after: 160 } }));
      i++; continue;
    }
    if (/^\|/.test(l)) {
      const rows = [];
      for (; i < lines.length && /^\|/.test(lines[i]); i++) {
        if (/^\|[\s:|-]+\|\s*$/.test(lines[i])) continue;
        rows.push(lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim()));
      }
      const n = rows[0].length;
      const lens = Array.from({ length: n }, (_, c) => Math.max(...rows.map((r) => (r[c] || '').length)));
      const tot = lens.reduce((a, b) => a + Math.max(b, 8), 0);
      const widths = lens.map((x) => Math.round(CONTENT_W * Math.max(x, 8) / tot));
      widths[n - 1] = CONTENT_W - widths.slice(0, -1).reduce((a, b) => a + b, 0);
      const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
      blocks.push(new Table({
        width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: widths,
        rows: rows.map((r, ri) => new TableRow({
          tableHeader: ri === 0, cantSplit: true,
          children: widths.map((w, c) => new TableCell({
            width: { size: w, type: WidthType.DXA },
            margins: { top: 60, bottom: 60, left: 100, right: 100 },
            borders: { top: border, bottom: border, left: border, right: border },
            shading: ri === 0 ? { type: ShadingType.CLEAR, color: 'auto', fill: WASH } : undefined,
            children: [new Paragraph({ children: inline((r[c] || '').replace(/\\\|/g, '|'), ri === 0 ? { bold: true, size: 18, color: BLUE_T } : { size: 19 }), spacing: { after: 0 } })],
          })),
        })),
      }));
      blocks.push(new Paragraph({ spacing: { after: 80 } }));
      continue;
    }
    if (/^>/.test(l)) {
      const q = [];
      for (; i < lines.length && /^>/.test(lines[i]); i++) q.push(lines[i].replace(/^> ?/, ''));
      q.join('\n').split(/\n\s*\n/).forEach((t) => blocks.push(new Paragraph({
        children: inline(t.replace(/\n/g, ' '), { color: INK }),
        indent: { left: 280 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 10 } },
        spacing: { after: 100, line: 300 },
      })));
      continue;
    }
    let li = l.match(/^(\s*)([-*]|\d+\.) (.*)/);
    if (li) {
      listInstance++;
      const inst = listInstance;
      for (; i < lines.length; i++) {
        const m = lines[i].match(/^(\s*)([-*]|\d+\.) (.*)/);
        if (!m) {
          if (lines[i].trim() && /^\s{2,}/.test(lines[i])) continue; // wrapped continuation: rare, skip
          break;
        }
        const level = Math.min(2, Math.floor(m[1].length / 2));
        const numbered = /\d/.test(m[2]);
        blocks.push(new Paragraph({
          children: inline(m[3]),
          numbering: numbered ? { reference: 'num', level, instance: inst * 10 + level } : { reference: 'bul', level },
          spacing: { after: 60, line: 276 },
        }));
      }
      continue;
    }
    if (!l.trim()) { i++; continue; }
    const pl = [];
    for (; i < lines.length && lines[i].trim() && !/^(#|```|\||>|\s*([-*]|\d+\.) |---)/.test(lines[i]); i++) pl.push(lines[i].trim());
    if (pl.length) { const t = pl.join(' '); para(t, /^\*\*[^*]+\*\*$/.test(t) ? { p: { keepNext: true } } : {}); }
    else i++;
  }
  return blocks;
}

function build(blocks, headerText) {
  const lvl = (fmt, text) => [0, 1, 2].map((level) => ({
    level, format: fmt, text: typeof text === 'function' ? text(level) : text, alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 360 + level * 360, hanging: 300 } } },
  }));
  return new Document({
    creator: 'Noosforge', title: headerText,
    styles: {
      default: { document: { run: { font: FONT, size: 21, color: INK2 } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 40, bold: true, color: INK }, paragraph: { spacing: { before: 0, after: 200 }, keepNext: true } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: INK }, paragraph: { spacing: { before: 320, after: 120 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 24, bold: true, color: BLUE_T }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
      ],
    },
    numbering: {
      config: [
        { reference: 'bul', levels: lvl(LevelFormat.BULLET, (l) => ['•', '–', '·'][l]) },
        { reference: 'num', levels: lvl(LevelFormat.DECIMAL, (l) => `%${l + 1}.`) },
      ],
    },
    sections: [{
      properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
      headers: { default: new Header({ children: [new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: CONTENT_W }], border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: BLUE, space: 4 } }, children: [new TextRun({ text: 'NOOSGUARD', bold: true, size: 16, color: INK, font: FONT }), new TextRun({ text: '\t' + headerText, size: 16, color: BLUE_T, font: FONT })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: ['Trang ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], size: 16, color: MUTED, font: FONT })] })] }) },
      children: blocks,
    }],
  });
}

module.exports = { convert, build, inline };
if (require.main === module) {
  const [, , inp, out, head] = process.argv;
  Packer.toBuffer(build(convert(fs.readFileSync(inp, 'utf8')), head || '')).then((b) => { fs.writeFileSync(out, b); console.log('wrote', out); });
}
