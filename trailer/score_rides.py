#!/usr/bin/env python3
"""The music and the sounds of the bicycle film ("Zvaniņš", for a courtyard band and a bicycle bell) and of the ski film ("Sliedes", for a small
orchestra). The lead lines and chords come from the ABC in BIKE.md and SKI.md; the players and the filters are those of score.py, the mastering is that of score_winter.py.

    python3 score_rides.py bike|ski [--soundfont SF]     # -> work/bike/ or work/ski/: score.wav (music alone), score.mp3, sound.wav (with everything else)
"""
import argparse, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import score as S
import score_winter as W

SR = S.SR; rng = np.random.default_rng(52)
S.KEYS.update({'D': {'F': 1, 'C': 1}, 'E': {'F': 1, 'C': 1, 'G': 1, 'D': 1}, 'Am': {}, 'A': {'F': 1, 'C': 1, 'G': 1}}); S.CH.update({'Am': (9, 0, 4), 'Dm': (2, 5, 9), 'F': (5, 9, 0), 'F#m': (6, 9, 1), 'E7': (4, 8, 11, 2)})
near = lambda pc, lo: lo + (pc - lo) % 12
voic = lambda c, lo: sorted(near(p, lo) for p in c[:3])

class Score:
    """What both arrangements write into: E is the list of notes."""
    def __init__(self, bars): self.bars, self.E, self.Q = bars, [], bars[0]['d'] / 4; self.CS = [c for b in bars for c in b['chords']]
    def at(self, b, x=0): return self.bars[b - 1]['t'] + x * self.Q
    def n(self, p, t, d, m, v): self.E.append((p, t, d, int(m), int(max(1, min(127, v)))))
    def chord(self, t): return S.CH[[c for ct, c in self.CS if ct <= t + 1e-6][-1]]
    def lead(self, a, b): return [x for k in range(a, b + 1) for x in self.bars[k - 1]['notes']]
    def tune(self, p, a, b, tr, v, leg=.85):
        for t, d, ps in self.lead(a, b):
            for m in ps: self.n(p, t, d * leg, m + tr, v + (7 if abs((t / self.Q) % 2) < .01 else 0))
    def hold(self, p, a, b, lo, v, leg=.98):
        for k in range(a, b + 1): [self.n(p, self.at(k), 4 * self.Q * leg, m, v) for m in voic(self.chord(self.at(k)), lo)]

# ---------------------------------------------------------------- the bicycles
BIKE = {'acc': ('lead', 0, 21, 112, 52), 'whis': ('lead', 1, 78, 88, 72), 'sq': ('lead', 2, 80, 66, 84), 'tpt': ('lead', 3, 56, 100, 46), 'clar': ('lead', 4, 71, 112, 78), 'vib': ('lead', 5, 11, 112, 60),
        'gtr': ('band', 0, 27, 96, 26), 'gtr2': ('band', 1, 25, 88, 102), 'squeeze': ('band', 2, 21, 76, 90), 'tbn': ('band', 3, 57, 110, 56), 'brass': ('band', 4, 61, 92, 64),
        'bass': ('bass', 0, 33, 118, 64), 'syn': ('bass', 1, 38, 78, 64), 'str': ('strings', 0, 48, 100, 46), 'str2': ('strings', 1, 50, 72, 86), 'kokle': ('strings', 2, 15, 116, 58), 'glock': ('strings', 3, 9, 104, 72), 'kit': ('kit', 9, 0, 118, 64)}
BIKE_LEVEL = {'lead': -19.5, 'band': -24, 'bass': -20.5, 'strings': -24.5, 'kit': -21.5}

def bike(bars):
    s = Score(bars); at, n, chord, tune, Q = s.at, s.n, s.chord, s.tune, s.Q
    # 1-4 the shed: somebody tries the tune on a kokle
    tune('kokle', 2, 4, 0, 112, 1.6); tune('glock', 2, 2, 12, 70, 2); [n('str', at(1), 5.9, m, 54) for m in (50, 57)]
    for t, d, ps in s.lead(3, 4): n('whis', t, d * .9, ps[0], 72)
    for x in range(8): n('kit', at(4) + x * Q / 2, .1, 37, 40 + 7 * x)
    # 5-8 and 9-12: bass, claps, a guitar; then four players, one bar each
    def light(a, b, claps=True):
        for k in range(a, b + 1):
            for x in range(4):
                t = at(k, x); c = chord(t); r = near(c[0], 31); n('bass', t, .22, (r, r + 12, near(c[2], r), r + 12)[x], 112 if x % 2 == 0 else 88); n('kit', t + Q / 2, .1, 42, 78); n('kit', t, .1, 42, 60)
                if x % 2 == 0: n('kit', t, .2, 36, 104)
                elif claps: n('kit', t, .2, 39, 104); n('kit', t, .1, 37, 80)
                [n('gtr', t + Q / 2, .13, m, 86) for m in voic(c, 57)]
    light(5, 12); tune('vib', 5, 8, 0, 112); tune('gtr2', 5, 8, -12, 92); tune('clar', 7, 8, 0, 92)
    for p, b, tr, v in (('whis', 9, 0, 127), ('tbn', 10, -24, 127), ('clar', 11, 0, 127), ('acc', 12, 0, 124)): tune(p, b, b, tr, v, .7)
    # 13-16 the start
    for b, i in ((13, 0), (14, 1), (15, 2)):
        for p, m in (('acc', 69), ('tpt', 69), ('sq', 81), ('bass', 33), ('tbn', 45)): n(p, at(b), .3, m, 100 + 8 * i)
        n('kit', at(b), .3, 36, 110); n('kit', at(b), .2, 76, 104); n('kit', at(b, 2), .2, 76, 60 + 10 * i); [n('kit', at(b) + x * Q / 2, .1, 42, 34 + 8 * i + 3 * x) for x in range(8)]
    for m in (45, 52, 57): n('str', at(13), 4.4, m, 60)
    t = at(16); [n('brass', t, 1.0, m, 118) for m in (57, 64, 67, 73, 76)]; [n('tpt', t, .9, m, 118) for m in (76, 81)]; n('kit', t, 2, 49, 122); n('kit', t, .3, 36, 126)
    for i in range(8): n('kit', t + i * Q / 2, .1, 38, 66 + 7 * i); n('bass', t + i * Q / 2, .16, 33 if i < 4 else 33 + (0, 0, 2, 4, 7, 9, 11, 12)[i], 100); n('acc', t + i * Q / 2, .14, (69, 71, 73, 74, 76, 78, 79, 81)[i], 70 + 6 * i)

    def ride(a, b, big=False):
        """the band on the road: a walking bass, chords off the beat, brushes; big: with everything"""
        for k in range(a, b + 1):
            for x in range(4):
                t = at(k, x); c = chord(t); r = near(c[0], 31); n('bass', t, .3, (r, near(c[1], r), near(c[2], r), r + 12)[x], 116 if x % 2 == 0 else 100); n('syn', t, .16, r, 84); n('syn', t + Q / 2, .12, r + 12, 66)
                for m in voic(c, 57): n('gtr', t + Q / 2, .12, m, 92); n('squeeze', t + Q / 2, .11, m + 12, 78)
                if big: [n('gtr2', t + j * Q / 4, .1, m, 70 if j else 88) for j in range(4) for m in voic(c, 52)[:2]]
                n('kit', t, .1, 42, 82); n('kit', t + Q / 2, .1, 46 if big else 42, 72); n('kit', t + Q / 4, .1, 70, 56); n('kit', t + Q * .75, .1, 70, 48)
                n('kit', t, .2, 36 if x % 2 == 0 else 38, 118 if x % 2 == 0 else 110)
                if x % 2: n('kit', t, .2, 39, 92 if big else 72)
            n('kit', at(k, 2.5), .2, 36, 96)
            if (k - a) % 4 == 0: n('kit', at(k), 1.5, 49, 108)
            if (k - a) % 4 == 3 or k == b: [n('kit', at(k, 3) + i * Q / 4, .2, m, 92 + 6 * i) for i, m in enumerate((38, 48, 45, 41))]
    # 17-24 the tune
    ride(17, 24); tune('acc', 17, 24, 0, 118); tune('whis', 17, 20, 0, 88); tune('clar', 21, 24, 0, 104); tune('sq', 21, 24, 0, 74); tune('glock', 17, 24, 12, 58, .6); s.hold('str', 21, 24, 55, 62)
    # 25-28 the pines
    ride(25, 28); tune('sq', 25, 28, 0, 104, .98); tune('tpt', 25, 28, 0, 108, .97); tune('clar', 25, 28, -12, 96, .98); s.hold('str', 25, 28, 57, 86); s.hold('str2', 25, 28, 69, 62)
    for b in range(25, 29): c = voic(chord(at(b)), 69); [n('kokle', at(b) + i * Q / 2, .3, (c + [c[0] + 12])[(0, 2, 1, 3, 2, 1, 0, 2)[i]], 84) for i in range(8)]
    # 29-32 uphill: a heavy foot on every other beat
    for b in range(29, 33):
        for x in (0, 2):
            t = at(b, x); c = chord(t); r = near(c[0], 28); n('bass', t, .6, r if x == 0 else near(c[2], r), 118); n('tbn', t, .5, near(c[0], 40), 88 + 6 * (b - 29)); n('kit', t, .3, 41 if x == 0 else 43, 104); n('kit', t, .3, 36, 108); n('kit', t + Q, .1, 37, 84); n('kit', t + Q * 1.5, .1, 70, 60)
            [n('squeeze', t, .55, m, 70 + 6 * (b - 29)) for m in voic(c, 57)]
    tune('acc', 29, 32, -12, 112, .95); tune('clar', 29, 32, -12, 112, .95); tune('tpt', 31, 32, 0, 88, .9); s.hold('str', 29, 32, 52, 74)
    for i in range(8): n('kit', at(32) + i * Q / 2, .1, 38, 52 + 8 * i); n('str2', at(32) + i * Q / 2, .2, (69, 71, 73, 74, 76, 78, 79, 81)[i], 70 + 6 * i)
    # 33-36 down
    ride(33, 36, True)
    for p, tr, v in (('tpt', 0, 118), ('sq', 0, 92), ('acc', 0, 108), ('whis', 0, 80)): tune(p, 33, 36, tr, v, .97)
    s.hold('str', 33, 36, 62, 92); s.hold('str2', 33, 36, 74, 70); s.hold('brass', 33, 36, 50, 74)
    # 37-40 the bell has the tune: the band waits for it
    light(37, 38, False); tune('glock', 37, 38, 0, 80, 1.5); light(39, 40); tune('clar', 39, 40, 0, 116, .7); tune('whis', 40, 40, 0, 92); [n('kit', at(40, 2) + i * Q / 4, .1, 38, 62 + 7 * i) for i in range(8)]
    # 41-50 a step higher, everybody
    ride(41, 50, True)
    for p, tr, v in (('acc', 0, 112), ('tpt', 0, 112), ('sq', 0, 76), ('glock', 12, 62)): tune(p, 41, 50, tr, v)
    tune('clar', 45, 50, 0, 100); tune('whis', 41, 46, 0, 76); s.hold('str', 41, 50, 59, 84); s.hold('brass', 47, 50, 52, 84)
    for i in range(16): n('kit', at(50) + i * Q / 4, .1, 38, 54 + 4 * i)
    # 51-52 the line
    t = at(51); [n(p, t, 2.6, m, 118) for p, m in (('brass', 52), ('brass', 59), ('brass', 64), ('brass', 68), ('tpt', 76), ('tpt', 80), ('acc', 76), ('acc', 80), ('acc', 83), ('str', 64), ('str', 68), ('str', 71), ('str', 76))]
    n('bass', t, 2, 28, 122); n('kit', t, 3, 49, 124); n('kit', t, 3, 57, 104); n('kit', t, .3, 36, 127)
    for i, m in enumerate((88, 83, 80, 76, 71, 68)): n('glock', t + (i + 2) * Q, 2, m, 84 - 8 * i); n('kit', at(52) + i * Q / 2, .1, 39, 74 - 8 * i)
    # 53-60 home
    tune('acc', 53, 60, -12, 108, .98); tune('kokle', 53, 60, 0, 104, 1.6); tune('whis', 57, 60, 0, 78, .95); s.hold('str', 53, 60, 54, 62); s.hold('str2', 57, 60, 66, 46)
    for b in range(53, 60):
        c = chord(at(b)); r = near(c[0], 31); n('bass', at(b), 1.1, r, 92); n('bass', at(b, 2), .6, near(c[2], r), 78)
        for i, m in enumerate((r + 12, near(c[2], r + 13), near(c[0], r + 20), near(c[1], r + 20), near(c[2], r + 20), near(c[1], r + 20), near(c[0], r + 20), near(c[2], r + 13))): n('gtr2', at(b) + i * Q / 2, 1, m, 76 if i % 4 == 0 else 60)
        [n('kit', at(b, x), .1, 70, 44) for x in range(4)]; n('kit', at(b, 2), .1, 37, 52)
    for i, m in enumerate((38, 45, 50, 54, 57, 62, 66, 69, 74)): n('kokle', at(60) + .07 * i, 2, m, 92); n('gtr2', at(60) + .07 * i, 2, m, 72)
    n('bass', at(60), 1.4, 38, 88); return s.E

# ---------------------------------------------------------------- the skis
SKI = {'vln': ('lead', 0, 40, 104, 44), 'clar': ('lead', 1, 71, 112, 70), 'fl': ('lead', 2, 73, 104, 58), 'hn': ('lead', 3, 60, 122, 84), 'tpt': ('lead', 4, 56, 98, 74), 'xylo': ('lead', 5, 13, 96, 92), 'picc': ('lead', 6, 72, 80, 50),
       'fag': ('band', 0, 70, 118, 76), 'run': ('band', 1, 48, 92, 36), 'pizz': ('band', 2, 45, 124, 80), 'tbn': ('band', 3, 57, 92, 88), 'ob': ('band', 4, 68, 92, 60),
       'cb': ('bass', 0, 43, 118, 64), 'tuba': ('bass', 1, 58, 104, 64), 'timp': ('bass', 2, 47, 116, 64), 'str': ('strings', 0, 49, 104, 56), 'harp': ('strings', 1, 46, 112, 40), 'cel': ('bells', 0, 8, 120, 54), 'glock': ('bells', 1, 9, 100, 74), 'tub': ('bells', 2, 14, 104, 64), 'kit': ('kit', 9, 48, 118, 64)}
SKI_LEVEL = {'lead': -21, 'band': -23, 'bass': -21.5, 'strings': -24.5, 'bells': -24, 'kit': -24}

def ski(bars):
    s = Score(bars); at, n, chord, tune, Q = s.at, s.n, s.chord, s.tune, s.Q
    jingle = lambda t, v: n('kit', t, .25, 83, v)
    # 1-4 snow
    tune('cel', 1, 4, 0, 118, 2); tune('glock', 1, 4, 12, 44, 2); [n('str', 0, 2.35, m, 62) for m in (45, 57, 64)]; [n('str', 2.4, 2.35, m, 66) for m in (50, 57, 65)]; n('harp', at(4), 2, 52, 80); n('harp', at(4) + .3, 2, 64, 72); n('harp', at(4) + .6, 2, 68, 72)
    # 5-10 the shed, 11-14 four players
    def tiptoe(a, b):
        for k in range(a, b + 1):
            for x in range(4):
                t = at(k, x); c = chord(t); r = near(c[0], 36)
                if x % 2 == 0: n('pizz', t, .2, r if x == 0 else near(c[2], 36), 120); n('cb', t, .2, near(c[0], 28) if x == 0 else near(c[2], 28), 84)
                else: [n('pizz', t, .15, m, 98) for m in voic(c, 55)]
                if x == 3: n('kit', t, .1, 76, 58)
    tiptoe(5, 14); tune('clar', 5, 6, 0, 114, .75); tune('fag', 7, 8, -24, 124, .75); tune('fl', 9, 10, 0, 112); tune('clar', 9, 10, -12, 92)
    for p, b, tr, v in (('clar', 11, 0, 124), ('fag', 12, -24, 127), ('fl', 13, 0, 122), ('vln', 14, 0, 122)): tune(p, b, b, tr, v, .75)
    [jingle(at(b, x), 46) for b in range(11, 15) for x in (0, 2)]
    # 15-20 the start
    for b, i in ((15, 0), (16, 1), (17, 2)):
        [n(p, at(b), .25, m, 100 + 8 * i) for p, m in (('hn', 52), ('tpt', 64), ('tbn', 40), ('clar', 76), ('cb', 28))]; n('timp', at(b), .8, 40, 96 + 10 * i); n('kit', at(b, 2), .1, 76, 80)
    [n('str', at(15), 3.5, m, 56) for m in (52, 59, 64)]
    t = at(18); [n('tpt', t, .9, m, 118) for m in (68, 71, 76)]; [n('hn', t, .9, m, 118) for m in (56, 62)]; n('timp', t, 1.2, 40, 122); n('kit', t, 2, 49, 116); n('kit', t, .3, 36, 122)
    for i in range(24):
        u = t + i * Q / 2; n('run', u, .11, (64, 68, 71, 74)[i % 4] + 12 * (i // 12), 62 + 2.4 * i)
        if i % 2 == 0: jingle(u, 60 + 2 * i); n('kit', u, .1, 38, 44 + 3 * i)
        if i % 4 == 0: n('cb', u, .3, (40, 45)[i // 4 % 2] - 12, 100); n('timp', u, .3, (40, 45)[i // 4 % 2], 80)

    def trot(a, b, big=False):
        """a stride on every other beat: low strings on the foot, chords between, sixteenths running under it, sleigh bells"""
        for k in range(a, b + 1):
            c = chord(at(k)); v4 = voic(c, 57); v4 = v4 + [v4[0] + 12]
            for x in range(4):
                t = at(k, x); r = near(c[0], 28)
                if x % 2 == 0: m = r if x == 0 else near(c[2], r); n('cb', t, .3, m, 116); n('tuba', t, .2, m + 12 * (m < 31), 92); n('kit', t, .2, 36, 104); n('timp', t, .3, near(m, 36), 66 if not big else 92)
                else: [n('pizz', t, .15, m, 104) for m in voic(c, 55)]; [n('tbn', t, .12, m, 58 if not big else 80) for m in voic(c, 48)]; n('kit', t, .1, 38, 62 if not big else 88)
                jingle(t, 92 if x % 2 == 0 else 68); jingle(t + Q / 2, 50)
                for j in range(2): n('run', t + j * Q / 2, .11, v4[(0, 1, 2, 3, 2, 1, 2, 1)[(x * 2 + j) % 8]], 84 if j == 0 else 70)
            if (k - a) % 4 == 0: n('kit', at(k), 1.5, 49, 92 if not big else 112)
            if (k - a) % 4 == 3: [n('kit', at(k, 2) + i * Q / 4, .1, 38, 50 + 7 * i) for i in range(8)]
    # 21-28 the tune
    trot(21, 28); tune('vln', 21, 28, 0, 118, .8); tune('clar', 21, 24, 0, 100, .8); tune('fl', 25, 28, 0, 112, .8); tune('xylo', 25, 28, 0, 80, .4)
    # 29-36 the pines
    trot(29, 36)
    for p, tr, v in (('hn', -12, 126), ('vln', 0, 116), ('clar', -12, 96)): tune(p, 29, 36, tr, v, .98)
    tune('tpt', 33, 36, 0, 92, .95); s.hold('str', 29, 36, 57, 84)
    for b in (30, 32, 34, 36): [n('glock', at(b, 2) + i * Q / 2, .5, m, 70) for i, m in enumerate((lambda c: c + [c[0] + 12])(voic(chord(at(b)), 76)))]
    # 37-40 uphill, 41-44 the top
    for b in range(37, 41):
        for x in (0, 2):
            t = at(b, x); c = chord(t); n('cb', t, .4, near(c[0], 28), 116); n('timp', t, .5, near(c[0], 36), 90); n('kit', t, .2, 36, 92); jingle(t, 60); [n('run', t, .35, m, 80 + 5 * (b - 37)) for m in voic(c, 52)]; n('fag', t + Q, .3, near(c[2], 40), 92)
    tune('hn', 37, 40, -12, 118, .9); tune('vln', 37, 40, -12, 112, .9); tune('clar', 37, 40, -12, 100, .9)
    for b, ms in ((41, (53, 60, 69)), (42, (52, 60, 67)), (43, (50, 57, 65)), (44, (52, 56, 62))): [n('str', at(b), 1.18, m, 58 + (14 if b == 44 else 0)) for m in ms]
    tune('ob', 41, 44, 0, 112, .97); tune('cel', 43, 44, 12, 78, 1.5)
    for i in range(16): n('run', at(44) + i * Q / 4, .07, (64, 68, 71, 74, 76, 80, 83, 86)[i // 2], 46 + 4.5 * i)
    for i in range(8): n('timp', at(44) + i * Q / 2, .15, 40, 44 + 8 * i)
    # 45-48 down
    trot(45, 48, True)
    for p, tr, v in (('vln', 0, 120), ('fl', 0, 112), ('xylo', 0, 92), ('picc', 0, 88)): tune(p, 45, 48, tr, v, .7)
    s.hold('hn', 45, 48, 55, 92)
    # 49-52 Ilze goes by
    tiptoe(49, 52); tune('fl', 49, 52, 0, 118, .7); tune('clar', 51, 52, 0, 100, .7); [jingle(at(b, x), 70 if x % 2 == 0 else 50) for b in range(49, 53) for x in range(4)]; [n('kit', at(52, 2) + i * Q / 4, .1, 38, 50 + 8 * i) for i in range(8)]
    # 53-62 in the major
    trot(53, 62, True)
    for p, tr, v in (('vln', 0, 116), ('tpt', 0, 106), ('clar', 0, 96), ('xylo', 0, 72)): tune(p, 53, 62, tr, v, .8)
    tune('hn', 57, 62, -12, 112, .9); s.hold('str', 53, 62, 57, 78)
    for i in range(16): n('timp', at(62) + i * Q / 4, .1, 40, 60 + 4 * i)
    # 63-64 the line
    t = at(63); [n(p, t, 2.1, m, 118) for p, m in (('tpt', 69), ('tpt', 73), ('tpt', 76), ('hn', 57), ('hn', 61), ('hn', 64), ('tbn', 45), ('tbn', 52), ('vln', 81), ('vln', 85), ('str', 57), ('str', 64), ('str', 69), ('str', 73))]
    n('cb', t, 1.6, 33, 118); n('tuba', t, 1.2, 33, 112); n('timp', t, 2, 45, 122); n('kit', t, 3, 49, 122); n('kit', t, .3, 36, 126); n('tub', t, 2.4, 69, 96)
    for i in range(8): jingle(t + i * Q, 92 - 9 * i)
    # 65-68 dusk
    tune('vln', 65, 68, -12, 92, .98); tune('clar', 65, 68, -12, 84, .98); s.hold('str', 65, 68, 50, 72); [jingle(at(b, x), 34) for b in range(65, 69) for x in (0, 2)]; [n('cb', at(b), 1.1, near(chord(at(b))[0], 28), 80) for b in range(65, 69)]
    # 69-76 night
    tune('cel', 69, 75, 0, 118, 1.8); tune('hn', 71, 75, -12, 88, .98); tune('vln', 73, 75, 0, 76, .98); s.hold('str', 69, 74, 52, 68)
    for b in range(69, 75):
        c = chord(at(b)); r = near(c[0], 40); n('cb', at(b), 1.15, r - 12, 80); jingle(at(b), 40); jingle(at(b, 2), 32)
        for i, m in enumerate((r, near(c[2], r), r + 12, near(c[1], r + 12), near(c[2], r + 12), near(c[1], r + 12), r + 12, near(c[2], r))): n('harp', at(b) + i * Q / 2, .8, m, 80 if i == 0 else 62)
    for b in (69, 71, 73): n('tub', at(b), 2.4, 69 if b != 71 else 64, 66)
    t = at(75); [n('str', t, 2.2, m, 80) for m in (45, 57, 61, 64, 69)]; n('cb', t, 2.2, 33, 88); n('tub', t, 2.3, 69, 84); n('timp', t, 1.5, 45, 74)
    for i, m in enumerate((57, 61, 64, 69, 73, 76, 81, 85, 88)): n('harp', t + .06 * i, 2, m, 88); 
    for i, m in enumerate((81, 85, 88, 93)): n('glock', at(75, 2 + i), 2, m, 60 - 7 * i)
    return s.E

# ---------------------------------------------------------------- the sounds
noise = W.noise
def env(n, *pts): return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts])

class Track:
    def __init__(self, total): self.N = int(total * SR); self.out = np.zeros((self.N, 2))
    def put(self, x, at, db, pan=0.):
        i = int(at * SR); x = x[:max(0, self.N - i)]; p = (pan + 1) * np.pi / 4; g = 10 ** (db / 20) * 1.414; self.out[i:i + len(x), 0] += x * np.cos(p) * g; self.out[i:i + len(x), 1] += x * np.sin(p) * g
    def hiss(self, a, b, db, lo, hi, pan=0., v0=1., v1=1., grain=0.):
        n = int((b - a) * SR); t = np.arange(n) / SR; self.put(noise(n, lo, hi) * (1 - grain + grain * np.sin(2 * np.pi * 11 * t)) * np.linspace(v0, v1, n) * env(n, (0, 0), (.08, 1), (b - a - .08, 1), (b - a, 0)), a, db, pan)
    def air(self, a, b, db): n = int((b - a) * SR); t = np.arange(n) / SR; self.put(noise(n, 220, 1100) * (.75 + .25 * np.sin(t * 1.9)) * env(n, (0, 0), (.8, 1), (b - a - 1, 1), (b - a, 0)), a, db)
    def pant(self, a, b, every, db, pan=0.):
        """breathing hard: out, and in"""
        t = a
        while t < b:
            for d, w, lo, hi, g in ((0, .24, 500, 2300, 0), (every * .52, .2, 900, 3600, -5)): n = int(w * SR); self.put(noise(n, lo, hi) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.4, t + d, db + g, pan)
            t += every * rng.uniform(.94, 1.06)
    def crowd(self, a, b, db, *pts, voices=26, pan=0.):
        n = int((b - a) * SR); t = np.arange(n) / SR; L = np.zeros(n)
        for _ in range(voices):
            f0 = rng.uniform(270, 480); w = rng.uniform(.6, 1.3); s = rng.random() * .5; gl = f0 * (1 + .18 * np.sin(np.pi * np.clip((t - s) / w, 0, 1))) * (1 + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * t)); ph = 2 * np.pi * np.cumsum(gl) / SR
            L += sum(np.sin(ph * k) / k * sum(np.exp(-((k * f0 - c) / 420) ** 2 * .5) for c in (900, 1450, 2800)) for k in range(1, 11)) * (.55 + .45 * np.sin(np.pi * np.clip((t - s) / w, 0, 1)))
        self.put((L / (np.sqrt((L ** 2).mean()) + 1e-9) + .3 * noise(n, 800, 3800)) * env(n, *pts), a, db, pan)

def bike_sounds():
    T = Track(90); put = T.put
    def bell(at, db, pan=0.):
        """a bicycle bell: a thumb on the lever, and the little hammer runs round inside the dome"""
        n = int(1.6 * SR); t = np.arange(n) / SR; x = np.zeros(n)
        for i, a in enumerate((1, .8, .9, .7, .75, .55, .5, .35)):
            k = int((i * .034 + rng.uniform(0, .004)) * SR); u = t[:n - k]; x[k:] += a * sum(g * np.sin(2 * np.pi * f * u) * np.exp(-u * d) for f, g, d in ((2090, 1, 5), (2106, .7, 5.5), (4310, .55, 8), (6950, .3, 13), (9400, .14, 22)))
        put(x * np.minimum(1, t / .0006) * .5, at, db, pan)
    def wheel(a, b, r0, r1, db, pan=0., pan1=None):
        """the freewheel: pawls ticking over the teeth, r0 to r1 of them a second"""
        t, m = a, int(.012 * SR); k = np.arange(m) / SR
        while t < b:
            u = (t - a) / (b - a); f = rng.choice([2900, 3400, 4100]) * rng.uniform(.98, 1.02); put((np.sin(2 * np.pi * f * k) + .6 * rng.normal(0, 1, m)) * np.exp(-k * 520) * rng.uniform(.6, 1), t, db, pan if pan1 is None else pan + (pan1 - pan) * u); t += 1 / (r0 + (r1 - r0) * u) * rng.uniform(.96, 1.04)
    def tyres(a, b, db, pan=0., v0=1., v1=1.): T.hiss(a, b, db, 180, 1500, pan, v0, v1); T.hiss(a, b, db - 9, 2500, 7000, pan, v0, v1)
    def chain(a, b, rate, db, pan=0.):
        t, m = a, int(.02 * SR); k = np.arange(m) / SR
        while t < b: put(noise(m, 1400, 6000) * np.exp(-k * 260), t, db + rng.uniform(-4, 0), pan); t += 1 / rate * rng.uniform(.9, 1.1)
    def bird(at, db, pan):
        for i in range(rng.integers(3, 6)): n = int(rng.uniform(.06, .13) * SR); u = np.linspace(0, 1, n); f = rng.uniform(3300, 4700); put(np.sin(2 * np.pi * np.cumsum(f * (1 + rng.choice([-.22, .2]) * u)) / SR) * np.sin(np.pi * u), at + i * .16, db, pan)
    wheel(0, 5.4, 46, 11, -27, -.2, .1); bell(3.05, -21, -.1)
    for i in range(8): put(noise(int(.05 * SR), 200, 2600) * np.exp(-np.arange(int(.05 * SR)) / SR * 70), 6 + i * .75, -24, rng.uniform(-.2, .2))      # the next one, set down on the boards
    T.air(12, 24, -46); [bird(t, -34, p) for t, p in ((12.4, .6), (13.9, -.5), (15.6, .4), (17.2, -.7), (19.0, .5), (20.6, -.4))]
    put(noise(int(.3 * SR), 300, 2400) * env(int(.3 * SR), (0, 0), (.02, 1), (.3, 0)), 20.55, -28); wheel(19.7, 20.5, 20, 26, -30)                                          # the pedal comes round
    T.crowd(22.5, 25.4, -24, (0, 0), (.12, 1), (1.3, .6), (2.9, 0)); tyres(22.7, 25.5, -34, 0, .1, 1); chain(22.6, 25.5, 17, -31)
    tyres(25.5, 30, -30, 0, .5, 1.2); chain(25.5, 30, 24, -32); tyres(30, 33, -28); chain(33, 36, 25, -24, .1); tyres(33, 36, -30); tyres(36, 39, -34, 0, .5, 1); tyres(39, 42, -30); chain(39, 42, 24, -30)
    tyres(42, 48, -37); chain(42, 45, 12, -28); T.pant(42.2, 45, .72, -29, .1); T.pant(45.05, 47.2, .62, -22); chain(45, 48, 9, -31)
    tyres(48, 54, -25, 0, .7, 1.2); T.hiss(48, 54, -32, 300, 1000, 0, .6, 1.3); wheel(48, 51, 92, 100, -34, .1); wheel(51, 54, 100, 106, -33, 0); T.crowd(48.7, 50.8, -30, (0, 0), (.3, 1), (1.4, .7), (2.1, 0), voices=5)
    tyres(54, 60, -31); chain(54, 60, 24, -32); bell(54.75, -16, .3); bell(55.3, -16, .3); tyres(55.2, 57, -27, .5, .5, 1.3)
    tyres(60, 63, -29, -.2, .5, 1.3); tyres(63, 66, -30, -.2, .4, 1.3); T.crowd(63, 66.1, -24, (0, .4), (1.6, 1), (2.6, .9), (3.1, 0), pan=.3); bell(64.6, -24, .1); tyres(66, 73.5, -28); chain(66, 73.5, 28, -30); T.pant(69.1, 73.4, .55, -30)
    T.crowd(73.5, 78, -22, (0, .15), (1.4, .8), (1.6, 1), (3, .6), (4.5, 0), voices=34); wheel(75.1, 78, 90, 38, -30); [bell(t, -23, p) for t, p in ((75.5, -.3), (75.95, .4), (76.5, 0))]
    T.air(78, 90, -46); wheel(78.7, 82.5, 34, 33, -33, -.2); tyres(78, 90, -40); chain(82.5, 88.5, 9, -36); [bird(t, -35, p) for t, p in ((78.8, -.6), (80.7, .5), (82.9, -.3), (84.8, .7), (86.9, -.5))]; bell(88.55, -22, .1); bell(89.0, -25, .1)
    return T.out

def ski_sounds():
    T = Track(91.2); put = T.put; B = .6
    def stride(a, b, db, pan=0., rate=1):
        """one glide to a beat, and the prick of a pole at the start of each"""
        k = int(np.ceil(a / B - 1e-6)); i = 0
        while (k + i) * B < b - .01:
            t = (k + i) * B; w = min(B * rate, b - t); n = int(w * SR); u = np.linspace(0, 1, n); put((.8 * noise(n, 1900, 7600) + .5 * noise(n, 260, 1000)) * np.minimum(1, u / .12) * (1 - .75 * u) * np.minimum(1, (1 - u) / .1), t, db, pan + (.12 if i % 2 else -.12))
            m = int(.07 * SR); q = np.arange(m) / SR; put((noise(m, 900, 5000) + .8 * np.sin(2 * np.pi * 640 * q)) * np.exp(-q * 75), t + .02, db + 1, pan + (-.35 if i % 2 else .35)); i += max(1, int(rate))
    def run(a, b, db, pan=0., v0=1., v1=1.): T.hiss(a, b, db, 2100, 8000, pan, v0, v1, .15); T.hiss(a, b, db - 4, 240, 900, pan, v0, v1, .2)
    def plough(at, d, db, pan=0.): n = int(d * SR); put((noise(n, 500, 3800) + .6 * noise(n, 110, 480)) * env(n, (0, 0), (.2, 1), (d * .7, .85), (d, 0)), at, db, pan)
    T.air(0, 5.4, -43); stride(0, 4.8, -31, .1)
    for t, f, db in ((4.85, 340, -22), (5.0, 300, -25), (7.25, 900, -26), (7.38, 820, -29), (9.7, 280, -23)): m = int(.16 * SR); q = np.arange(m) / SR; put((np.sin(2 * np.pi * f * q) + .5 * np.sin(2 * np.pi * f * 2.76 * q) + .25 * noise(m, 400, 3000)) * np.exp(-q * 42), t, db)       # wood on wood, bamboo on wood
    T.hiss(10.0, 11.6, -36, 600, 2600, 0, 1, .4, .5); T.air(12, 24, -45)
    T.crowd(20.4, 23.4, -24, (0, 0), (.12, 1), (1.3, .6), (3, 0)); stride(20.4, 24, -28); stride(20.7, 24, -31, .4)
    stride(24, 28.8, -25); stride(24.3, 28.8, -30, .4); stride(28.8, 33.6, -22, 0); T.air(33.6, 43.2, -45); stride(33.6, 38.4, -31, 0, 2); stride(38.4, 43.2, -24, 0, 2); run(38.4, 43.2, -32)
    stride(43.2, 48, -29); T.pant(43.4, 48, 1.2, -29, .1); T.pant(48.1, 50.6, 1.2, -21); T.air(48, 53, -40)
    run(52.8, 57.6, -23, 0, .7, 1.2); T.hiss(52.8, 57.6, -31, 300, 1000, 0, .6, 1.3); T.crowd(53.3, 55.2, -30, (0, 0), (.3, 1), (1.2, .7), (1.9, 0), voices=5)
    stride(57.6, 62.4, -26, -.3); stride(57.9, 62.4, -25, .4); run(62.4, 63.4, -27, -.2, .6, 1); plough(63.1, 2.9, -20, -.1); plough(63.5, 2.7, -22, .3); stride(66.6, 69.6, -28, 0, 2)
    T.crowd(67.2, 69.7, -23, (0, .5), (1.2, 1), (2.1, .9), (2.5, 0), pan=.3); stride(69.6, 74.4, -26, 0, 2); run(69.6, 74.4, -29); T.pant(69.7, 74.2, 1.2, -31)
    T.crowd(72, 76.8, -21, (0, .12), (2.3, .75), (2.55, 1), (3.6, .6), (4.8, 0), voices=34); run(74.4, 76.4, -27, 0, 1, .15); T.air(76.8, 91.2, -44); stride(76.8, 81.6, -29); stride(81.6, 88.8, -32); stride(81.9, 88.8, -36, .3)
    return T.out

FILMS = {'bike': ('BIKE.md', bike, bike_sounds, BIKE, BIKE_LEVEL, 60, 1.5, 'Zvaniņš', (('the tune', 24, 36), ('the pines', 36, 42), ('uphill', 42, 48), ('down', 48, 54), ('higher', 60, 75), ('home', 78, 88))),
         'ski': ('SKI.md', ski, ski_sounds, SKI, SKI_LEVEL, 76, 1.2, 'Sliedes', (('the tune', 24, 33.6), ('the pines', 33.6, 43.2), ('uphill', 43.2, 48), ('down', 52.8, 57.6), ('major', 62.4, 74.4), ('night', 81.6, 90)))}

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('film', choices=FILMS); ap.add_argument('--soundfont'); a = ap.parse_args(); sf = a.soundfont or next((f for f in S.SF if os.path.exists(f)), None)
    if not sf: sys.exit('No SoundFont: put MuseScore_General.sf3 in work/soundfont/ or give --soundfont')
    md, arrange, sounds, S.PARTS, level, count, bar, title, places = FILMS[a.film]; S.TOTAL = count * bar; work = os.path.join(S.HERE, 'work', a.film); stems = os.path.join(work, 'stems'); os.makedirs(stems, exist_ok=True)
    bars = S.parse(md); assert len(bars) == count and all(abs(b['t'] - i * bar) < 1e-6 for i, b in enumerate(bars)), 'the bars have moved'
    E = arrange(bars); names = sorted({p[0] for p in S.PARTS.values()})
    def one(s): mid = os.path.join(stems, s + '.mid'); S.midi(E, s, mid); return S.play(sf, mid, os.path.join(stems, s + '.wav'))
    with ThreadPoolExecutor(6) as ex: fx = ex.submit(sounds); X = dict(zip(names, ex.map(one, names))); fx = fx.result()
    for s, x in X.items(): w = SR // 2; e = np.sqrt((x[:len(x) // w * w].reshape(-1, w, 2) ** 2).mean(axis=(1, 2))); X[s] = x * 10 ** (level[s] / 20) / np.sqrt((e[e > e.max() * .12] ** 2).mean())
    cut = lambda x, p, q: x[int(p * SR):int(q * SR)]; mix = S.band(sum(X.values()), 30, 19000, .5); loud = 10 ** (-15.5 / 20) / S.rms(cut(mix, 24, 74))
    for name, p, q in places:
        P = lambda ks: S.rms(S.band(sum(cut(X[k], p, q) for k in ks), 400, 3500)); print(f'  {name}: tune over band {20 * np.log10(P(["lead"]) / P([k for k in X if k != "lead"])):+.1f} dB, sounds under music {20 * np.log10(S.rms(cut(mix, p, q)) * loud / S.rms(cut(fx, p, q))):.1f} dB')
    end = int(1.1 * SR); tail = (np.linspace(1, 0, end) ** 1.4)[:, None]; mix[-end:] *= tail; fx[-end:] *= tail
    out = os.path.join(work, 'score.wav'); l1 = W.master(mix, out); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out, '-b:a', '256k', '-metadata', f'title={title}', '-metadata', 'album=Riga Downhill', out[:-3] + 'mp3'], check=True)
    l2 = W.master(mix * loud + fx, os.path.join(work, 'sound.wav')); print(f'{len(E)} notes, {len(bars)} bars; music {l1:.1f} LUFS, with sounds {l2:.1f} LUFS')
if __name__ == '__main__': main()
