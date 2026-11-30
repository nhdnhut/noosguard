"""Soundtrack for the NoosGuard promo, synthesised from scratch (no samples, no
licensed music): an original 112 BPM electronic track in A minor plus
mouse-click and key-press sounds placed on the exact moments recorded.

Usage: python promo-audio.py <duration_s> <events.json> <out.wav>
events.json: [{"t": seconds, "type": "click" | "key" | "whoosh" | "chime"}]
promo4: softer clicks and keys, a fuller whoosh for 3D transitions, a soft chime on success moments.
"""
import json
import sys

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
rng = np.random.default_rng(7)


def lp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'low', fs=SR, output='sos'), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def note(n):
    """MIDI note → Hz."""
    return 440.0 * 2 ** ((n - 69) / 12)


def saw(f, t):
    return 2 * ((f * t) % 1.0) - 1


def env_adsr(n, a, d, s, r, length):
    e = np.ones(n) * s
    A, D, R, L = int(a * SR), int(d * SR), int(r * SR), int(length * SR)
    L = min(L, n)
    A = min(A, n)
    if A:
        e[:A] = np.linspace(0, 1, A)
    if D:
        e[A:A + D] = np.linspace(1, s, len(e[A:A + D]))
    e[L:] = 0
    tail = np.linspace(s, 0, R)[: max(0, n - L)]
    e[L:L + len(tail)] = tail
    return e


def music(dur):
    bpm = 112
    beat = 60 / bpm
    bar = beat * 4
    n = int(dur * SR)
    L = np.zeros(n)
    R = np.zeros(n)
    t_all = np.arange(n) / SR
    # Am – F – C – G, one bar each (roots as MIDI notes) and chord tones.
    prog = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55, 60]), (55, [55, 59, 62])]
    bars = int(np.ceil(dur / bar))

    def section(tsec):
        # 0 intro · 1 build · 2 main · 3 breakdown · 4 main · 5 outro
        if tsec < bar * 4:
            return 0
        if tsec < bar * 8:
            return 1
        if dur - tsec < bar * 3:
            return 5
        if bar * 30 <= tsec < bar * 34:
            return 3
        return 2 if tsec < bar * 30 else 4

    kicks = []
    for b in range(bars):
        t0 = b * bar
        root, chord = prog[b % 4]
        sec = section(t0)
        i0 = int(t0 * SR)
        m = min(n, int((t0 + bar + 0.6) * SR)) - i0
        if m <= 0:
            break
        tt = np.arange(m) / SR
        # Pad: three detuned saws per chord tone, slow swell, low-passed.
        pad = np.zeros(m)
        for k, cn in enumerate(chord):
            f = note(cn + 12)
            for det in (-0.08, 0.0, 0.07):
                pad += saw(f * 2 ** (det / 12), tt + k * 0.13)
        pad = lp(pad, 1400 if sec in (2, 4) else 900) * env_adsr(m, 0.35, 0.2, 0.8, 0.6, bar) * 0.045
        pad_gain = {0: 0.9, 1: 1.0, 2: 0.85, 3: 1.1, 4: 0.85, 5: 0.9}[sec]
        L[i0:i0 + m] += pad * pad_gain
        R[i0:i0 + m] += np.roll(pad, 180) * pad_gain
        # Bass: eighth notes on the root (main sections only).
        if sec in (1, 2, 4):
            for e8 in range(8):
                s = t0 + e8 * beat / 2
                j = int(s * SR)
                k = int(beat / 2 * 0.9 * SR)
                if j + k > n:
                    break
                tb = np.arange(k) / SR
                f = note(root - 12)
                bass = (np.sin(2 * np.pi * f * tb) + 0.35 * lp(saw(f, tb), 600)) * np.exp(-tb * 5) * 0.16
                if sec == 1:
                    bass *= 0.55
                L[j:j + k] += bass
                R[j:j + k] += bass
        # Arp: sixteenth notes over chord tones with a ping-pong echo.
        if sec in (1, 2, 3, 4):
            pattern = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 3 % len(chord), 2, 1, 0, 1]
            for s16 in range(16):
                s = t0 + s16 * beat / 4
                j = int(s * SR)
                k = int(0.32 * SR)
                if j + k > n:
                    break
                tn = np.arange(k) / SR
                f = note(chord[pattern[s16] % len(chord)] + 24)
                pl = (np.sin(2 * np.pi * f * tn) + 0.3 * np.sin(4 * np.pi * f * tn)) * np.exp(-tn * 18) * 0.05
                if sec == 3:
                    pl *= 0.8
                pan = 0.5 + 0.35 * np.sin(s16 * 1.3)
                L[j:j + k] += pl * (1 - pan)
                R[j:j + k] += pl * pan
                d = int(beat * 0.75 * SR)
                if j + d + k <= n:
                    L[j + d:j + d + k] += pl * pan * 0.35
                    R[j + d:j + d + k] += pl * (1 - pan) * 0.35
        # Drums.
        if sec in (2, 4) or (sec == 1 and b % 4 >= 2):
            for q in range(4):
                s = t0 + q * beat
                kicks.append(s)
                j = int(s * SR)
                k = int(0.35 * SR)
                if j + k > n:
                    break
                tk = np.arange(k) / SR
                f = 45 + 75 * np.exp(-tk * 30)
                kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tk * 9) * 0.42
                L[j:j + k] += kick
                R[j:j + k] += kick
                # off-beat hat
                h = int((s + beat / 2) * SR)
                kh = int(0.06 * SR)
                if h + kh <= n:
                    hat = hp(rng.standard_normal(kh), 7000) * np.exp(-np.arange(kh) / SR * 70) * 0.05
                    L[h:h + kh] += hat * 0.8
                    R[h:h + kh] += hat
                # clap on 2 and 4
                if q in (1, 3) and sec in (2, 4):
                    kc = int(0.18 * SR)
                    clap = bp(rng.standard_normal(kc), 900, 2600) * np.exp(-np.arange(kc) / SR * 22) * 0.12
                    L[j:j + kc] += clap
                    R[j:j + kc] += clap
    # Sidechain: duck the mix a little right after each kick.
    duck = np.ones(n)
    for s in kicks:
        j = int(s * SR)
        k = min(int(0.22 * SR), n - j)
        if k > 0:
            duck[j:j + k] = np.minimum(duck[j:j + k], 0.55 + 0.45 * (np.arange(k) / k) ** 0.6)
    L *= duck
    R *= duck
    # Riser into the first drop and a soft fade at both ends.
    rs, re_ = bar * 6, bar * 8
    j, k = int(rs * SR), int((re_ - rs) * SR)
    if j + k < n:
        # A soft filtered-noise sweep (low to high) that swells into the drop.
        raw = rng.standard_normal(k)
        seg = 8
        noise = np.zeros(k)
        for i in range(seg):
            a0, a1 = i * k // seg, (i + 1) * k // seg
            hz = 400 * (12 ** (i / (seg - 1)))
            noise[a0:a1] = bp(raw, hz * 0.7, min(hz * 1.6, 20000))[a0:a1]
        noise *= np.linspace(0, 1, k) ** 2.5 * 0.018
        L[j:j + k] += noise
        R[j:j + k] += noise
    fade_in = np.minimum(1, t_all / 2.5)
    fade_out = np.clip((dur - t_all) / 4.0, 0, 1)
    L *= fade_in * fade_out
    R *= fade_in * fade_out
    return L, R


def click_sound():
    k = int(0.09 * SR)
    t = np.arange(k) / SR
    down = (bp(rng.standard_normal(k), 1800, 6500) * np.exp(-t * 260) + np.sin(2 * np.pi * 3100 * t) * np.exp(-t * 400) * 0.6) * 0.5
    up = np.zeros(k)
    o = int(0.055 * SR)
    up[o:] = bp(rng.standard_normal(k - o), 1500, 5000) * np.exp(-np.arange(k - o) / SR * 320) * 0.25
    return down + up


def key_sound():
    k = int(0.06 * SR)
    t = np.arange(k) / SR
    pitch = rng.uniform(0.85, 1.2)
    clack = bp(rng.standard_normal(k), 1200 * pitch, 5200 * pitch) * np.exp(-t * 170)
    thump = np.sin(2 * np.pi * 190 * pitch * t) * np.exp(-t * 120) * 0.5
    return (clack + thump) * rng.uniform(0.18, 0.28)


def whoosh():
    k = int(0.7 * SR)
    t = np.arange(k) / SR
    env = np.sin(np.pi * t / t[-1]) ** 2
    lo = bp(rng.standard_normal(k), 250, 1400) * env * 0.05
    hi = bp(rng.standard_normal(k), 1800, 6000) * env ** 3 * 0.025
    return lo + hi


def chime():
    k = int(0.9 * SR)
    t = np.arange(k) / SR
    out = np.zeros(k)
    for i, f in enumerate((1318.5, 1975.5)):
        o = int(i * 0.09 * SR)
        tt = t[: k - o]
        out[o:] += (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)) * np.exp(-tt * 5.5) * 0.07
    return out


def main():
    dur = float(sys.argv[1])
    events = json.load(open(sys.argv[2]))
    out = sys.argv[3]
    L, R = music(dur)
    L *= 0.8
    R *= 0.8
    n = len(L)
    for e in events:
        j = int(e['t'] * SR)
        typ = e['type']
        s = click_sound() * 0.42 if typ == 'click' else key_sound() * 0.55 if typ == 'key' else chime() if typ == 'chime' else whoosh()
        k = min(len(s), n - j)
        if j < 0 or k <= 0:
            continue
        L[j:j + k] += s[:k] * 0.9
        R[j:j + k] += s[:k]
    mix = np.stack([L, R], axis=1)
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix /= max(1e-9, np.abs(mix).max()) / 0.89
    pcm = (mix * 32767).astype('<i2')
    import wave

    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('wrote', out, f'{dur:.1f}s', len(events), 'events')


if __name__ == '__main__':
    main()
