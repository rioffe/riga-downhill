#!/usr/bin/env python3
"""The music of the Riga Downhill trailer. Reads the lead line and chords from the ABC in SCRIPT.md, arranges them, plays each group of
instruments through FluidSynth (MuseScore General SoundFont) and mixes. The bearings and the radio's crackle are made here, in numpy.

    python3 score.py [OUT.wav] [--soundfont SF]        # -> work/score.wav, work/score.mp3 and the stems in work/stems/
"""
import argparse, os, random, re, shutil, struct, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
from fractions import Fraction as Fr
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); SR = 48000; TOTAL = 92.0
SF = [os.path.join(HERE, 'work', 'soundfont', 'MuseScore_General.sf3'), os.path.join(HERE, '..', '..', 'kashtan', 'trailer', 'work', 'soundfont', 'MuseScore_General.sf3')]

# ---------------------------------------------------------------- the score, read from the script
NAT = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
KEYS = {'Dmix': {'F': 1}, 'Emix': {'F': 1, 'C': 1, 'G': 1}}
CH = {'D': (2, 6, 9), 'C': (0, 4, 7), 'G': (7, 11, 2), 'A': (9, 1, 4), 'A7': (9, 1, 4, 7), 'Bm': (11, 2, 6), 'Em': (4, 7, 11), 'Bb': (10, 2, 5), 'B7': (11, 3, 6, 9), 'E': (4, 8, 11), 'C#m': (1, 4, 8)}

def parse(script='SCRIPT.md'):
    """[{'t', 'd', 'notes': [(t, dur, [midi])], 'chords': [(t, name)]}], one a bar, in seconds; every bar must add up to 4/4"""
    abc = open(os.path.join(HERE, script), encoding='utf-8').read().split('```abc', 1)[1].split('```', 1)[0]
    head, body = abc.split('\nK:', 1); name, body = body.split('\n', 1); key, q = KEYS[name.strip()], int((re.search(r'\nQ:1/4=(\d+)', head) or [0, 120])[1])
    body = '\n'.join(l for l in body.splitlines() if not l.startswith('%')); bars, t = [], Fr(0)
    for raw in re.split(r'\|\]?', body):
        for f, v in re.findall(r'\[([QK]):([^\]]*)\]', raw):
            if f == 'Q': q = int(v.split('=')[1])
            else: key = KEYS[v.strip()]
        s = re.sub(r'\[[QK]:[^\]]*\]', '', raw).strip()
        if not s: continue
        e, acc, t0, bar = Fr(30, q), {}, t, {'t': float(t), 'notes': [], 'chords': []}
        def pitch(n):
            a, l, o = re.match(r"([_^=]*)([A-Ga-g])([,']*)", n).groups(); L = l.upper(); k = (L, l.islower(), o)
            if a: acc[k] = {'^': 1, '_': -1, '=': 0}[a]
            return 60 + NAT[L] + 12 * l.islower() + 12 * o.count("'") - 12 * o.count(',') + acc.get(k, key.get(L, 0))
        for tk in re.findall(r'"[^"]*"|\[[^\]]*\]\d*|[_^=]*[A-Ga-gz][,\']*\d*', s):
            if tk[0] == '"': bar['chords'].append((float(t), tk[1:-1])); continue
            ln = Fr(re.search(r'(\d*)$', tk).group(1) or 1) * e
            ps = [pitch(n) for n in re.findall(r"[_^=]*[A-Ga-g][,']*", tk)] if tk[0] != 'z' else []
            if ps: bar['notes'].append((float(t), float(ln), ps))
            t += ln
        bar['d'] = float(t - t0); assert t - t0 == 8 * e, f'bar {len(bars) + 1} does not add up: {s}'
        bars.append(bar)
    return bars

# ---------------------------------------------------------------- the instruments: stem, channel, program, volume, pan
PARTS = {
    'dulc': ('kokle', 0, 15, 112, 56), 'nylon': ('kokle', 1, 24, 96, 74), 'pad': ('kokle', 2, 89, 70, 64), 'cello': ('kokle', 3, 42, 96, 70),
    'tools': ('tools', 9, 0, 118, 64), 'shedbass': ('tools', 0, 33, 100, 64), 'tbn': ('tools', 1, 57, 74, 52), 'flute': ('tools', 2, 73, 112, 78), 'glock': ('tools', 3, 9, 127, 60), 'whis': ('tools', 4, 78, 92, 64), 'pizz': ('tools', 5, 45, 127, 60),
    'racc': ('radio', 0, 21, 104, 64), 'rwhis': ('radio', 1, 78, 92, 64), 'rbass': ('radio', 2, 32, 112, 64), 'rdrums': ('radio', 9, 40, 100, 64),
    'sbass': ('bass', 0, 38, 118, 64), 'ebass': ('bass', 1, 34, 104, 64),
    'gtrL': ('guitars', 0, 29, 96, 18), 'gtrR': ('guitars', 1, 30, 84, 110),
    'saw': ('lead', 0, 81, 92, 58), 'saw2': ('lead', 1, 80, 60, 78), 'tpt': ('lead', 2, 56, 104, 48), 'hn': ('lead', 3, 60, 104, 84), 'brass': ('lead', 4, 61, 100, 64),
    'str': ('strings', 0, 48, 104, 44), 'str2': ('strings', 1, 50, 80, 88), 'arp': ('strings', 2, 80, 52, 100), 'timp': ('strings', 3, 47, 118, 64),
    'kit': ('kit', 9, 16, 120, 64), 'snare': ('snare', 9, 16, 124, 64)}

def arrange(bars):
    E = []; at = lambda b: bars[b - 1]['t']; beat = lambda b: bars[b - 1]['d'] / 4
    def n(p, t, d, m, v): E.append((p, t, d, int(m), int(max(1, min(127, v)))))
    lead = lambda a, b: [x for k in range(a, b + 1) for x in bars[k - 1]['notes']]
    CS = [c for b in bars for c in b['chords']]
    chord = lambda t: CH[[c for ct, c in CS if ct <= t + 1e-6][-1]]
    near = lambda pc, lo: lo + (pc - lo) % 12
    voic = lambda c, lo: sorted(near(p, lo) for p in c[:3])
    def tune(p, a, b, tr, v, leg=.94):
        for t, d, ps in lead(a, b):
            for m in ps: n(p, t, d * leg, m + tr, v)
    def kokle(a, b, v, tr=0, low=True):    # plucked, left to ring; an open chord under each bar
        for t, d, ps in lead(a, b):
            for m in ps: n('dulc', t, d + 1.2, m + tr, v); n('nylon', t + .012, d + .6, m + tr, v - 22); n('dulc', t + .02, d + .8, m + tr + 12, v - 42)
        if low:
            for k in range(a, b + 1):
                c = chord(at(k)); r = near(c[0], 38); q = beat(k)
                for i, m in enumerate((r, near(c[2], r + 1), r + 12, near(c[1], r + 12), near(c[2], r + 13))): n('nylon', at(k) + (i * q / 2 if i else 0), 2.2, m, v - 26 - 3 * (i > 0))
    tool = lambda t, k, v: n('tools', t, .12, k, v)

    # ---- 0. the hill
    kokle(1, 4, 84)
    for m in (38, 45, 50): n('pad', at(1), 7.6, m, 46)
    # ---- I. the shed: hammer on 2 and 4, then saw, sandpaper, bass
    for b in range(5, 17):
        q = beat(b); loud = 1 if b < 9 else .55 if b < 13 else .8
        for k in (1, 3):
            t = at(b) + k * q; tool(t, 76, 118 * loud); tool(t, 37, 104 * loud); tool(t, 77, 84 * loud)
            if b < 9: tool(t, 36, 70); 
            if b in (6, 8): tool(t + q * .5, 76, 58)      # the hammer bounces
        if 6 <= b < 9 or b >= 13:
            tool(at(b), 74, 80 * loud); tool(at(b) + 1.5 * q, 73, 66 * loud); tool(at(b) + 2 * q, 74, 78 * loud)     # the saw: a long stroke and a short one
        if 7 <= b < 9 or b >= 13:
            for i in range(16): tool(at(b) + i * q / 4, 69, (64 if i % 4 == 2 else 44 if i % 2 == 0 else 32) * loud)   # sandpaper
        if b == 8 or b >= 13:
            r = near(chord(at(b))[0], 31)
            for x, m, v in ((0, r, 96), (1.5, r, 78), (2, near(chord(at(b))[2], r), 84), (3, r + 12, 80), (3.5, r + 12, 66)): n('shedbass', at(b) + x * q, q * .45, m, v)
    kokle(6, 8, 96, low=False)
    # the radio: an accordion and somebody whistling, a small band behind them
    tune('racc', 9, 12, 0, 104, .85); tune('rwhis', 9, 12, 12, 78, .9)
    for b in range(9, 13):
        c, q = chord(at(b)), beat(b); r = near(c[0], 36)
        for k in range(4):
            n('rbass', at(b) + k * q, q * .6, r if k % 2 == 0 else near(c[2], r - 5), 104)
            for m in voic(c, 57): n('racc', at(b) + (k + .5) * q, q * .22, m, 62)
            n('rdrums', at(b) + k * q, .1, 36 if k % 2 == 0 else 38, 84); n('rdrums', at(b) + (k + .5) * q, .1, 42, 58)
    # the block: each plays the call in their own manner
    for t, d, ps in lead(13, 13): n('tbn', t, d * .9, ps[0] - 24, 122); n('tbn', t, d * .9, ps[0] - 12, 112)
    for m in (26, 38): n('tbn', at(13) + .5, 1.3, m, 100)
    for t, d, ps in lead(14, 14): n('flute', t, d * .6, ps[0] + 12, 112)
    for t, d, ps in lead(15, 15): n('glock', t, d, ps[0] + 24, 104); n('pizz', t, d * .5, ps[0], 98)
    for t, d, ps in lead(16, 16): n('whis', t, d * .95, ps[0], 104)
    # ---- II. the start: one low string note; the countdown; eight steps, which are the new beat
    for m in (38, 45): n('cello', at(17), 4.9, m, 60)
    for m in (62, 69): n('str', at(18), 2.95, m, 34)
    for i, (t, d, ps) in enumerate(lead(18, 19)):
        go = i == 3; n('saw2', t, .16 if not go else 1.0, ps[0], 96 if not go else 120); n('dulc', t, 1.5, ps[0], 88); n('timp', t, .8, 45 if not go else 38, 74 + 12 * i)
    go = at(19) + 1.0; step = .375; n('kit', go, 1.5, 49, 104); n('kit', go, .3, 36, 120)
    for m in (57, 64, 69, 73): n('brass', go, 1.0, m, 96); n('str2', go, 3.0, m, 80)
    for i in range(8):
        t = go + i * step; v = 74 + 6 * i; n('kit', t, .3, 36, v); n('kit', t, .2, 41 if i % 2 else 43, v); n('sbass', t, .2, 33, v)
        if i >= 4: n('kit', t + step / 2, .2, 45, v - 24); n('snare', t + step / 2, .1, 38, v - 34)
        if i >= 6:
            for k in range(4): n('snare', t + k * step / 4, .1, 38, 62 + 10 * (i - 6) + 5 * k)
    for i, m in enumerate((57, 61, 64, 67, 69, 73, 76, 79)): n('arp', go + i * step, step * .9, m, 80 + 4 * i)

    # ---- III. and V. the race
    def drive(a, b, big=False, pines=False):
        for k in range(a, b + 1):
            q, t0 = beat(k), at(k)
            if k in (a, a + 4): n('kit', t0, 2, 49, 112)
            fill = k == b or (k - a) % 4 == 3
            for i in range(8):
                t = t0 + i * q / 2; c = chord(t); r = near(c[0], 28); m = r + (12 if i in (3, 6) else 0)
                n('sbass', t, q * .42, m, 112 if i % 2 == 0 else 94)
                if i % 2 == 0: n('ebass', t, q * .9, r + 12 * (r < 31), 88)
                n('kit', t, .1, 46 if (big and i % 2) else 42, 84 if i % 2 == 0 else 64)
                if pines or big:                         # a sixteenth-note arpeggio: the trunks going by
                    v3 = voic(c, 62); 
                    for j in range(2): n('arp', t + j * q / 4, q * .22, (v3 + [v3[0] + 12])[(i * 2 + j) % 4], 74)
            for x in ((0, 2, 2.5) if not big else (0, 1.5, 2, 2.5)): n('kit', t0 + x * q, .3, 36, 120)
            for x in (1, 3): n('snare', t0 + x * q, .2, 40, 120); n('snare', t0 + x * q, .2, 38, 104)
            if fill:
                for i, m in enumerate((48, 48, 45, 45, 43, 41)): n('kit', t0 + (2.5 + i / 4) * q, .3, m, 96 + 4 * i)
            # guitars: the chord let ring under the tune, chopped under the long notes
            hits = (0, 1.5, 3) if not pines else (0, .5, 1, 1.5, 2, 2.5, 3, 3.5)
            for x in hits:
                c = chord(t0 + x * q); r = near(c[0], 40); d = q * (1.35 if not pines else .3)
                for g in ('gtrL', 'gtrR'):
                    for m, v in ((r, 104), (r + 7, 98), (r + 12, 88)): n(g, t0 + x * q + (.008 if g == 'gtrR' else 0), min(d, bars[k - 1]['d'] - x * q), m, v - (12 if pines else 0))
    def pads(a, b, v, lo=55):
        for k in range(a, b + 1):
            cs = [x for x in bars[k - 1]['chords']] or [(at(k), None)]
            for i, (t, _) in enumerate(cs):
                e = cs[i + 1][0] if i + 1 < len(cs) else at(k) + bars[k - 1]['d']
                for m in voic(chord(t), lo): n('str', t, e - t, m, v); n('str2', t, e - t, m + 12, v - 26)
    drive(21, 28); pads(21, 28, 66)
    tune('saw', 21, 28, 0, 124); tune('saw2', 21, 28, 12, 96); tune('tpt', 21, 24, 0, 110); tune('tpt', 25, 28, 0, 120); tune('hn', 25, 28, -12, 96)
    drive(29, 36, pines=True); pads(29, 36, 82)
    tune('hn', 29, 36, -12, 116, .99); tune('str', 29, 36, 0, 104, .99); tune('str2', 33, 36, 12, 86, .99); tune('tpt', 33, 36, 0, 92, .97)
    # ---- IV. the bad moment: the wrong chord, and nothing; the call, climbing; the roll
    t = at(37)
    for m in (34, 46, 53, 58, 62, 65): n('brass', t, .3, m, 122)
    for g in ('gtrL', 'gtrR'):
        for m in (34, 41, 46): n(g, t, .3, m, 120)
    n('sbass', t, .3, 34, 122); n('kit', t, .3, 36, 126); n('kit', t, 2.5, 57, 112); n('snare', t, .2, 40, 124); n('timp', t, 1.6, 34, 118)
    kokle(38, 39, 90, low=False)
    for b, ms in ((38, (46, 53)), (39, (48, 55))):
        for m in ms: n('cello', at(b), 1.45, m, 66)
        for x in (0, 1.0): n('timp', at(b) + x * beat(b) * 2, .5, ms[0] - 12, 62)          # a heart
    for t, d, ps in lead(40, 40): n('hn', t, d, ps[0] - 12, 100 + 4); n('saw', t, d, ps[0], 88); n('dulc', t, 1, ps[0], 90)
    for m in (47, 54, 59, 63): n('str', at(40), 1.48, m, 84); n('brass', at(40) + beat(40) * 2, beat(40) * 1.95, m, 96)
    for i in range(16): n('snare', at(40) + i * beat(40) / 4, .08, 38, 46 + 5 * i)
    for i in range(8): n('timp', at(40) + i * beat(40) / 2, .2, 35, 60 + 7 * i)
    # ---- V. a step higher, everybody
    drive(41, 47, big=True); pads(41, 47, 88)
    for p, tr, v in (('saw', 0, 114), ('saw2', 12, 88), ('tpt', 0, 118), ('hn', -12, 112), ('str', 12, 92)): tune(p, 41, 47, tr, v)
    t = at(48)                                                                                 # the line: the last chord, cut dead
    for m in (52, 59, 64, 68, 71, 76): n('brass', t, .34, m, 124); n('str', t, .34, m, 110)
    for t1, d, ps in lead(48, 48):
        for m in ps: n('tpt', t1, .34, m, 118); n('saw', t1, .34, m, 108)
    for g in ('gtrL', 'gtrR'):
        for m in (40, 47, 52): n(g, t, .34, m, 122)
    n('sbass', t, .34, 28, 124); n('kit', t, .3, 36, 127); n('kit', t, .5, 49, 122); n('snare', t, .2, 40, 126); n('timp', t, .9, 40, 120)
    # ---- coda
    kokle(49, 52, 88)
    for b in (49, 50): [n('pad', at(b), 1.95, m, 48) for m in (40, 47, 52, 56)]
    for m in (38, 45, 54): n('pad', at(51), 1.95, m, 52)
    for m in (40, 47, 52, 56, 59): n('pad', at(52), 3.4, m, 58)
    n('cello', at(49), 3.9, 40, 60); n('cello', at(51), 1.95, 38, 64); n('cello', at(52), 3.2, 40, 70)
    for i, m in enumerate((40, 47, 52, 56, 59, 64, 68, 71, 76)): n('dulc', at(52) + .09 * i, 3.5, m, 66 + 2 * i)
    return E

# ---------------------------------------------------------------- MIDI and FluidSynth
def vlq(v):
    out = [v & 127]; v >>= 7
    while v: out.append(128 | v & 127); v >>= 7
    return bytes(reversed(out))

def midi(E, stem, path):
    rng, tk, ev = random.Random(1986), lambda s: max(0, round(s * 1920)), []                   # 960 ticks a quarter at 120: time is already in seconds
    for p, (s, ch, prog, vol, pan) in PARTS.items():
        if s != stem: continue
        ev += [(0, 0, bytes([0xc0 | ch, prog]))] + [(0, 0, bytes([0xb0 | ch, c, v])) for c, v in ((7, vol), (10, pan), (91, 40), (93, 0))]
        last = {}
        for t, d, m, v in sorted(e[1:] for e in E if e[0] == p):
            a, b = tk(t + (0 if ch == 9 else rng.random() * .005)), tk(t + d)
            if m in last and last[m][0] > a: last[m][0] = max(last[m][1] + 1, a - 1)           # the same key again: let go of it first
            last[m] = x = [b, a]; ev += [(a, 2, bytes([0x90 | ch, m, max(1, min(127, round(v * (.96 + .08 * rng.random()))))])), (x, 1, bytes([0x80 | ch, m, 0]))]
    ev = sorted(((t[0] if isinstance(t, list) else t), o, b) for t, o, b in ev); body, now = bytearray(b'\0\xff\x51\x03' + (500000).to_bytes(3, 'big')), 0
    for t, _, b in ev: body += vlq(t - now) + b; now = t
    body += vlq(max(0, tk(TOTAL + 1) - now)) + b'\xff\x2f\0'
    open(path, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 960) + b'MTrk' + struct.pack('>I', len(body)) + bytes(body))

def play(sf, mid, wav):
    subprocess.run(['fluidsynth', '-ni', '-q', '-F', wav, '-r', str(SR), '-g', '0.4', '-o', 'synth.polyphony=512', '-o', 'synth.reverb.room-size=0.55', '-o', 'synth.reverb.damp=0.4',
                    '-o', 'synth.reverb.level=0.5', '-o', 'synth.chorus.active=0', sf, mid], check=True, stdout=subprocess.DEVNULL)
    with wave.open(wav) as w: x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768
    L = int(TOTAL * SR); return np.vstack([x[:L], np.zeros((max(0, L - len(x)), 2))])

# ---------------------------------------------------------------- made here: filters, the bearings, the radio
def band(x, lo, hi, soft=.35):
    """keeps lo..hi Hz, with rounded shoulders"""
    F = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9; g = 1 / (1 + (lo / f) ** (2 / soft)) / (1 + (f / hi) ** (2 / soft))
    return np.fft.irfft(F * g[:, None], len(x), axis=0)

def convolve(x, h):
    N = len(x) + len(h); return np.fft.irfft(np.fft.rfft(x, N, axis=0) * np.fft.rfft(h, N, axis=0), N, axis=0)[:len(x)]

def bearings():
    """balls ticking round in their race: (start, end, ticks a second then and now, loudness then and now, pan then and now)"""
    out, rng = np.zeros((int(TOTAL * SR), 2)), np.random.default_rng(86); n = int(.05 * SR); t = np.arange(n) / SR
    for t0, t1, r0, r1, v0, v1, p0, p1 in ((0.0, 4.2, 26, 34, .5, .35, .2, .5), (4.2, 7.9, 34, 5, .35, .1, .5, .8), (12.5, 13.9, 60, 14, .3, .1, .35, .35), (13.5, 14.9, 60, 14, .3, .1, .65, .65),
                                           (35.0, 36.9, 80, 40, .35, .15, .5, .5), (64.4, 67.0, 42, 9, .4, .1, .4, .6), (80.55, 90.0, 70, 1.5, .62, .16, .45, .55)):
        x = t0
        while x < t1:
            u = (x - t0) / (t1 - t0); f = rng.choice([3150, 4210, 5230, 6890]) * rng.uniform(.98, 1.02); a = (v0 + (v1 - v0) * u) * rng.uniform(.6, 1); p = p0 + (p1 - p0) * u
            s = a * np.exp(-t * 130) * (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 1.51 * t)); i = int(x * SR); out[i:i + n] += np.outer(s, (np.cos(p * np.pi / 2), np.sin(p * np.pi / 2)))[:len(out) - i]
            x += 1 / (r0 * (r1 / r0) ** u) * rng.uniform(.9, 1.1)
    return out

def radio(x, t0, t1):
    """through a saucer-sized speaker: narrow, driven, one channel, with a click, a hiss and a crackle"""
    rng = np.random.default_rng(7); m = band(x.mean(axis=1, keepdims=True), 330, 3000); m = np.tanh(m / (np.abs(m).max() + 1e-9) * 2.4) * .6; on = np.zeros(len(m)); a, b = int(t0 * SR), int(t1 * SR); on[a:b] = 1
    hiss = band(rng.normal(0, 1, (len(m), 1)), 900, 4200) * .035; crack = np.zeros((len(m), 1)); k = rng.integers(a, b, 70); crack[k, 0] = rng.uniform(-1, 1, 70); crack = band(crack, 700, 5000) * 6
    y = (m + hiss + crack) * on[:, None]
    for c in (a, b): y[c:c + 240, 0] += np.exp(-np.arange(240) / 30) * np.sin(np.arange(240) * .35) * .8        # the switch
    return y * np.array([[.8, 1.0]])

def gated(x):
    """the drum sound of 1986: a big bright room, shut after a sixth of a second"""
    n = int(.19 * SR); rng = np.random.default_rng(5); h = rng.normal(0, 1, (n, 2)) * np.linspace(1, .55, n)[:, None]; h[-600:] *= np.linspace(1, 0, 600)[:, None]
    return x + band(convolve(x, h / np.sqrt((h ** 2).sum(axis=0))), 250, 7500) * .75

def rms(x): return float(np.sqrt((x ** 2).mean()))

# loudness of each stem where it plays, dB against the race's lead; set by measuring: the tune should stand a couple of dB over the band wherever it has the lead
LEVEL = {'kokle': -23, 'tools': -21, 'radio': -21, 'bass': -20, 'guitars': -23.5, 'lead': -18.5, 'strings': -24, 'kit': -20.5, 'snare': -21, 'bearings': -34}

def make(out, sf):
    work = os.path.join(HERE, 'work', 'stems'); os.makedirs(work, exist_ok=True)
    bars = parse(); assert len(bars) == 52 and (bars[20]['t'], bars[48]['t'], bars[-1]['t']) == (40, 82, 88), 'the bars have moved'
    E = arrange(bars); stems = sorted({p[0] for p in PARTS.values()})
    def one(s): mid = os.path.join(work, s + '.mid'); midi(E, s, mid); return play(sf, mid, os.path.join(work, s + '.wav'))
    with ThreadPoolExecutor(5) as ex: S = dict(zip(stems, ex.map(one, stems)))
    S['radio'] = radio(S['radio'], 16.0, 24.0); S['snare'] = gated(S['snare']); S['bearings'] = bearings()
    for s, x in S.items():
        w = SR // 2; e = np.sqrt((x[:len(x) // w * w].reshape(-1, w, 2) ** 2).mean(axis=(1, 2))); act = e[e > e.max() * .12]      # only the half-seconds where it plays
        S[s] = x * 10 ** (LEVEL[s] / 20) / np.sqrt((act ** 2).mean())
    mix = sum(S.values())
    for name, a, b, tune in (('tune', 40, 52, ('lead',)), ('pines', 52, 64, ('lead', 'strings')), ('last', 70, 80, ('lead',))):       # how far the tune stands out, where the ear looks for it
        part = lambda ks: rms(band(sum(S[k][a * SR:b * SR] for k in ks), 400, 3500)); print(f'  {name}: tune over band {20 * np.log10(part(tune) / part([k for k in S if k not in tune])):+.1f} dB')
    # everything stops dead at the touch and at the line, but for what is meant to go on
    keep = S['kokle'] + S['bearings']
    for t0, t1 in ((64.42, 65.5), (80.98, 82.0)):
        a, b = int(t0 * SR), int(t1 * SR); f = int(.4 * SR); g = np.zeros(b - a); g[:f] = np.linspace(1, 0, f) ** 3; mix[a:b] = (mix[a:b] - keep[a:b]) * g[:, None] + keep[a:b]
    end = int(1.2 * SR); mix[-end:] *= (np.linspace(1, 0, end) ** 1.5)[:, None]; mix = band(mix, 28, 19000, .5)
    raw = os.path.join(HERE, 'work', 'mix.wav')
    with wave.open(raw, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); pk = np.abs(mix).max(); w.writeframes((mix / pk * 32000).astype('<i2').tobytes())
    lufs = lambda f: float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
    glue = 'acompressor=threshold=0.18:ratio=2:attack=20:release=220'; gain = -14 - lufs(raw)
    for _ in range(3):      # the limiter takes a little back: ask again
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'{glue},volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=60:level=0,aresample={SR}', '-c:a', 'pcm_s24le', out], check=True); gain += -14 - lufs(out)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out, '-b:a', '256k', '-metadata', 'title=Aiziet!', '-metadata', 'album=Riga Downhill', os.path.splitext(out)[0] + '.mp3'], check=True)
    print(f'{len(E)} notes, {len(bars)} bars, {TOTAL:.0f} s, {lufs(out):.1f} LUFS -> {out}')

if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('out', nargs='?', default=os.path.join(HERE, 'work', 'score.wav')); ap.add_argument('--soundfont'); a = ap.parse_args()
    sf = a.soundfont or next((f for f in SF if os.path.exists(f)), None)
    if not sf: sys.exit('No SoundFont: put MuseScore_General.sf3 in work/soundfont/ or give --soundfont')
    if not shutil.which('fluidsynth'): sys.exit('brew install fluid-synth')
    make(os.path.abspath(a.out), sf)
