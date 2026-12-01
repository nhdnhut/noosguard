"""Soundtrack v2 for the NoosGuard launch film, synthesised from scratch (no
samples, no licensed music): a modern tech track (104 BPM, D major — warm pad,
sidechained bass, soft four-on-the-floor, swung hats, plucked arpeggio) plus
soft UI sounds placed on the recorded moments: a gentle mouse "tock", quiet
membrane key presses, a filtered swish on transitions and a marimba chime on
success moments.

Usage: python audio2.py <duration_s> <events.json> <out.wav>
events.json: [{"t": seconds, "type": "click" | "key" | "whoosh" | "chime"}]
"""
import json
import sys
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(11)


def lp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'low', fs=SR, output='sos'), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# D major: Dmaj9, Bm9, Gmaj9, A6/9 — (root for bass, chord tones for pad/arp)
CHORDS = [
    (38, [62, 66, 69, 73, 76]),
    (35, [59, 62, 66, 69, 73]),
    (31, [55, 59, 62, 66, 69]),
    (33, [57, 61, 64, 66, 71]),
]


def music(dur):
    bpm = 104
    beat = 60 / bpm
    bar = beat * 4
    n = int(dur * SR)
    t = np.arange(n) / SR
    L = np.zeros(n)
    R = np.zeros(n)
    intro, outro = 7.5, dur - 11.0

    def section_gain(x):  # 0 → intro, 1 → main
        return np.clip((x - intro + 2) / 2, 0, 1) * np.clip((outro + 2 - x) / 2, 0, 1)

    # Kick positions and the sidechain envelope they drive
    duck = np.ones(n)
    kicks = []
    tk = 0.0
    while tk < dur:
        if intro <= tk < outro:
            kicks.append(tk)
        tk += beat
    for k in kicks:
        i0 = int(k * SR)
        m = min(int(0.35 * SR), n - i0)
        if m <= 0:
            continue
        tt = np.arange(m) / SR
        duck[i0:i0 + m] = np.minimum(duck[i0:i0 + m], 1 - 0.55 * np.exp(-tt * 9))

    nbars = int(np.ceil(dur / bar))
    for b in range(nbars):
        root, tones = CHORDS[b % 4]
        b0 = b * bar
        i0 = int(b0 * SR)
        m = min(int(bar * SR), n - i0)
        if m <= 0:
            break
        tt = np.arange(m) / SR
        # Pad: detuned saws, soft attack, low-passed
        pad = np.zeros(m)
        for tone in tones[:4]:
            f = hz(tone)
            for det in (-0.12, 0.12):
                ph = 2 * np.pi * f * (1 + det / 100) * tt
                pad += np.sin(ph) * 0.5 + np.sin(2 * ph) * 0.12
        env = np.minimum(1, tt / 0.6) * np.minimum(1, (bar - tt) / 0.4)
        pad = lp(pad * env, 2200) * 0.05
        g = 0.75 + 0.25 * section_gain(b0)
        L[i0:i0 + m] += pad * g
        R[i0:i0 + m] += np.roll(pad, 240) * g
        # Bass: root on each beat, eighth-note pulse in the main part
        if section_gain(b0) > 0:
            for k in range(8):
                s0 = b0 + k * beat / 2
                j0 = int(s0 * SR)
                q = min(int(beat / 2 * 0.9 * SR), n - j0)
                if q <= 0:
                    continue
                tq = np.arange(q) / SR
                f = hz(root + (12 if k % 4 == 3 else 0))
                bass = (np.sin(2 * np.pi * f * tq) + 0.35 * np.sin(4 * np.pi * f * tq)) * np.exp(-tq * 3.5)
                bass = lp(bass, 900) * 0.11 * section_gain(s0)
                L[j0:j0 + q] += bass
                R[j0:j0 + q] += bass
        # Pluck arpeggio, sixteenths, filtered
        for k in range(16):
            s0 = b0 + k * beat / 4
            j0 = int(s0 * SR)
            q = min(int(0.32 * SR), n - j0)
            if q <= 0:
                continue
            tq = np.arange(q) / SR
            tone = tones[[0, 2, 4, 1, 3, 2, 4, 0][k % 8]] + (12 if k in (6, 14) else 0)
            f = hz(tone)
            pl = (np.sin(2 * np.pi * f * tq) + 0.25 * np.sin(6 * np.pi * f * tq)) * np.exp(-tq * 14)
            amp = 0.045 * (0.55 + 0.45 * section_gain(s0))
            pan = 0.5 + 0.35 * np.sin(k * 0.9)
            L[j0:j0 + q] += pl * amp * (1 - pan) * 2
            R[j0:j0 + q] += pl * amp * pan * 2

    # Drums (main part only)
    for k in kicks:
        i0 = int(k * SR)
        m = min(int(0.28 * SR), n - i0)
        tt = np.arange(m) / SR
        f = 48 + 70 * np.exp(-tt * 30)
        kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 11) * 0.30
        L[i0:i0 + m] += kick
        R[i0:i0 + m] += kick
    tb = intro
    while tb < outro:
        bi = int(round((tb - intro) / beat))
        # soft clap on 2 and 4
        if bi % 2 == 1:
            i0 = int(tb * SR)
            m = min(int(0.18 * SR), n - i0)
            tt = np.arange(m) / SR
            clap = bp(rng.standard_normal(m), 900, 4500) * np.exp(-tt * 22) * 0.07
            L[i0:i0 + m] += clap
            R[i0:i0 + m] += clap * 0.9
        # swung closed hats on the off-eighths
        for off, a in ((beat * 0.56, 0.035), (0.0, 0.018)):
            i0 = int((tb + off) * SR)
            m = min(int(0.05 * SR), n - i0)
            if m <= 0:
                continue
            tt = np.arange(m) / SR
            hat = hp(rng.standard_normal(m), 7000) * np.exp(-tt * 70) * a
            L[i0:i0 + m] += hat * 0.8
            R[i0:i0 + m] += hat
        tb += beat

    L *= duck
    R *= duck
    fade = np.minimum(1, t / 2.0) * np.clip((dur - t) / 3.5, 0, 1)
    return L * fade, R * fade


def click_sound():
    k = int(0.05 * SR)
    t = np.arange(k) / SR
    tock = np.sin(2 * np.pi * 1350 * t) * np.exp(-t * 180) * 0.35
    body = lp(rng.standard_normal(k), 2500) * np.exp(-t * 260) * 0.25
    return tock + body


def key_sound():
    k = int(0.045 * SR)
    t = np.arange(k) / SR
    p = rng.uniform(0.9, 1.15)
    return bp(rng.standard_normal(k), 700 * p, 3000 * p) * np.exp(-t * 150) * rng.uniform(0.10, 0.16)


def whoosh():
    k = int(0.65 * SR)
    t = np.arange(k) / SR
    env = np.sin(np.pi * t / t[-1]) ** 2
    noise = rng.standard_normal(k)
    lo = bp(noise, 300, 1500) * env * 0.035
    hi = bp(noise, 2500, 7000) * env ** 3 * 0.015
    return lo + hi


def chime():
    k = int(1.1 * SR)
    t = np.arange(k) / SR
    out = np.zeros(k)
    for i, f in enumerate((hz(81), hz(88))):  # A5, E6 — marimba-like
        o = int(i * 0.11 * SR)
        tt = t[: k - o]
        out[o:] += (np.sin(2 * np.pi * f * tt) + 0.22 * np.sin(2 * np.pi * 4 * f * tt) * np.exp(-tt * 18)) * np.exp(-tt * 6) * 0.09
    return out


def main():
    dur = float(sys.argv[1])
    events = json.load(open(sys.argv[2]))
    L, R = music(dur)
    n = len(L)
    for e in events:
        j = int(e['t'] * SR)
        typ = e['type']
        s = click_sound() if typ == 'click' else key_sound() if typ == 'key' else chime() if typ == 'chime' else whoosh()
        k = min(len(s), n - j)
        if j < 0 or k <= 0:
            continue
        L[j:j + k] += s[:k] * 0.95
        R[j:j + k] += s[:k]
    mix = np.stack([L, R], axis=1)
    mix = np.tanh(mix * 1.15) / np.tanh(1.15)
    mix /= max(1e-9, np.abs(mix).max()) / 0.88
    pcm = (mix * 32767).astype('<i2')
    with wave.open(sys.argv[3], 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('wrote', sys.argv[3], f'{dur:.1f}s', len(events), 'events')


if __name__ == '__main__':
    main()
