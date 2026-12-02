#!/usr/bin/env python3
"""Embed TrueType fonts in a .pptx so it opens with the right fonts on machines
that do not have them installed (PowerPoint: File → Options → Save → "Embed fonts").

PowerPoint keeps embedded fonts as Embedded OpenType parts (ppt/fonts/fontN.fntdata),
listed in <p:embeddedFontLst>. We write uncompressed EOT (version 2.1) around each TTF.
Only fonts whose OS/2 fsType allows embedding are accepted (the SIL OFL fonts used
here are installable, fsType 0).

  python3 embed-fonts.py deck.pptx FONT_DIR
Needs fontTools. FONT_DIR holds the TTFs named in FAMILIES below.
"""
import re
import struct
import sys
import zipfile
from pathlib import Path

from fontTools.ttLib import TTFont

FAMILIES = {  # typeface as written in the slides → files for regular / bold / italic / boldItalic
    'Chakra Petch': {'regular': 'ChakraPetch-Regular.ttf', 'bold': 'ChakraPetch-Bold.ttf'},
    'Be Vietnam Pro': {'regular': 'BeVietnamPro-Regular.ttf', 'bold': 'BeVietnamPro-Bold.ttf',
                       'italic': 'BeVietnamPro-Italic.ttf', 'boldItalic': 'BeVietnamPro-BoldItalic.ttf'},
    'JetBrains Mono': {'regular': 'JetBrainsMono-Regular.ttf', 'bold': 'JetBrainsMono-Bold.ttf'},
}
FONT_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/font'


def eot(ttf_path: Path) -> bytes:
    data = ttf_path.read_bytes()
    f = TTFont(str(ttf_path))
    os2, head, name = f['OS/2'], f['head'], f['name']
    if os2.fsType & 0x0002:
        raise SystemExit(f'{ttf_path.name}: the font licence forbids embedding (fsType {os2.fsType:#x})')

    def nm(i):
        n = name.getName(i, 3, 1, 0x409) or name.getName(i, 1, 0, 0)
        return str(n) if n else ''

    def s(text):
        b = text.encode('utf-16-le')
        return struct.pack('<H', len(b)) + b

    panose = os2.panose
    pan = bytes([panose.bFamilyType, panose.bSerifStyle, panose.bWeight, panose.bProportion, panose.bContrast,
                 panose.bStrokeVariation, panose.bArmStyle, panose.bLetterForm, panose.bMidline, panose.bXHeight])
    italic = 1 if os2.fsSelection & 1 else 0
    body = (struct.pack('<LL', len(data), 0x00020001) + struct.pack('<L', 0) + pan
            + struct.pack('<BBLHH', 1, italic, os2.usWeightClass, os2.fsType, 0x504C)
            + struct.pack('<LLLL', os2.ulUnicodeRange1, os2.ulUnicodeRange2, os2.ulUnicodeRange3, os2.ulUnicodeRange4)
            + struct.pack('<LL', getattr(os2, 'ulCodePageRange1', 0), getattr(os2, 'ulCodePageRange2', 0))
            + struct.pack('<L', head.checkSumAdjustment) + struct.pack('<LLLL', 0, 0, 0, 0)
            + struct.pack('<H', 0) + s(nm(1)) + struct.pack('<H', 0) + s(nm(2))
            + struct.pack('<H', 0) + s(nm(5)) + struct.pack('<H', 0) + s(nm(4))
            + struct.pack('<H', 0) + struct.pack('<H', 0))  # empty RootString
    # body starts at FontDataSize; EOTSize (4 bytes) comes first.
    header = struct.pack('<L', 4 + len(body)) + body
    # EOTSize must count the font data too.
    total = len(header) + len(data)
    return struct.pack('<L', total) + header[4:] + data


def main(pptx: str, font_dir: str):
    src = Path(pptx)
    fd = Path(font_dir)
    with zipfile.ZipFile(src) as z:
        items = {i.filename: z.read(i.filename) for i in z.infolist()}
    pres = items['ppt/presentation.xml'].decode('utf-8')
    rels = items['ppt/_rels/presentation.xml.rels'].decode('utf-8')
    ctypes = items['[Content_Types].xml'].decode('utf-8')
    if '<p:embeddedFontLst>' in pres:
        raise SystemExit('fonts are already embedded')

    used = set(int(n) for n in re.findall(r'Id="rId(\d+)"', rels))
    next_id = max(used, default=0) + 1
    entries, n = [], 1
    for face, files in FAMILIES.items():
        parts = []
        for style in ('regular', 'bold', 'italic', 'boldItalic'):
            if style not in files:
                continue
            part = f'ppt/fonts/font{n}.fntdata'
            items[part] = eot(fd / files[style])
            rid = f'rId{next_id}'
            rels = rels.replace('</Relationships>',
                                f'<Relationship Id="{rid}" Type="{FONT_REL}" Target="fonts/font{n}.fntdata"/></Relationships>')
            parts.append(f'<p:{style} r:id="{rid}"/>')
            n += 1
            next_id += 1
        entries.append(f'<p:embeddedFont><p:font typeface="{face}" pitchFamily="2" charset="0"/>{"".join(parts)}</p:embeddedFont>')

    lst = '<p:embeddedFontLst>' + ''.join(entries) + '</p:embeddedFontLst>'
    # Schema order: … sldSz, notesSz, smartTags?, embeddedFontLst, custShowLst? … defaultTextStyle …
    m = re.search(r'<p:notesSz[^>]*/>(\s*<p:smartTags[^>]*/>)?', pres)
    if not m:
        raise SystemExit('presentation.xml has no <p:notesSz>')
    pres = pres[:m.end()] + lst + pres[m.end():]
    pres = re.sub(r'<p:presentation\b', '<p:presentation embedTrueTypeFonts="1"', pres, count=1)
    if 'Extension="fntdata"' not in ctypes:
        ctypes = ctypes.replace('<Default ', '<Default Extension="fntdata" ContentType="application/x-fontdata"/><Default ', 1)

    items['ppt/presentation.xml'] = pres.encode('utf-8')
    items['ppt/_rels/presentation.xml.rels'] = rels.encode('utf-8')
    items['[Content_Types].xml'] = ctypes.encode('utf-8')
    tmp = src.with_suffix('.tmp.pptx')
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', items.pop('[Content_Types].xml'))
        for k, v in items.items():
            z.writestr(k, v)
    tmp.replace(src)
    print(f'embedded {n - 1} font files into {src}')


if __name__ == '__main__':
    main(*sys.argv[1:3])
