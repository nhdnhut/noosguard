"""Writes <clip>/skips.json: raw time ranges where the page is blank (loading), to be cut from the film."""
import json, os, sys
import numpy as np
from PIL import Image
R = sys.argv[1]
for clip in sorted(os.listdir(R)):
    p = os.path.join(R, clip, 'log.json')
    if not os.path.exists(p): continue
    d = json.load(open(p)); fr = sorted(d['frames'], key=lambda f: f['t'])
    blank = []
    for f in fr:
        a = np.asarray(Image.open(os.path.join(R, clip, f['f'])).convert('L').resize((240, 135)), dtype=np.float32)
        area = a[20:125, 30:230] if d['viewport']['width'] > 800 else a[25:120, 20:220]
        blank.append(float(area.std()) < 5)
    skips, start = [], None
    for i, f in enumerate(fr):
        if blank[i] and start is None: start = f['t']
        if not blank[i] and start is not None:
            skips.append([start, f['t'] - 0.02]); start = None
    if start is not None: skips.append([start, fr[-1]['t']])
    json.dump(skips, open(os.path.join(R, clip, 'skips.json'), 'w'))
    print(clip, [round(b - a, 2) for a, b in skips])
