#!/usr/bin/env python3
"""The music and the sounds of the winter trailer: "Ragaviņas", a polka for a small street band with sleigh bells. The lead line and chords
come from the ABC in WINTER.md; the players, the synthesiser and the filters are those of score.py.

    python3 score_winter.py [--soundfont SF]     # -> work/winter/score.wav (music alone), score.mp3, sound.wav (with sleds, crowd, fireworks)
"""
import argparse, os, re, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import score as S

SR, TOTAL, BAR = S.SR, 60.0, 1.6; S.TOTAL = TOTAL; WORK = os.path.join(S.HERE, 'work', 'winter'); Q = BAR / 4
S.KEYS.update({'G': {'F': 1}, 'A': {'F': 1, 'C': 1, 'G': 1}}); S.CH.update({'Am': (9, 0, 4), 'D7': (2, 6, 9, 0), 'E7': (4, 8, 11, 2)})
S.PARTS = {  # stem, channel, program, volume, pan
    'clar': ('lead', 0, 71, 112, 52), 'fidd': ('lead', 1, 40, 96, 80), 'whis': ('lead', 2, 78, 84, 64), 'xylo': ('lead', 3, 13, 116, 88), 'tpt': ('lead', 4, 56, 100, 44), 'picc': ('lead', 5, 72, 84, 72),
    'acc': ('band', 0, 21, 96, 40), 'banjo': ('band', 1, 105, 84, 92), 'tbn': ('band', 2, 57, 92, 50), 'fag': ('band', 3, 70, 118, 70), 'hn': ('band', 4, 60, 96, 84),
    'tuba': ('bass', 0, 58, 120, 64), 'cbass': ('bass', 1, 32, 100, 64),
    'glock': ('bells', 0, 9, 112, 70), 'cel': ('bells', 1, 8, 116, 50), 'tub': ('bells', 2, 14, 110, 64),
    'str': ('strings', 0, 48, 100, 44), 'pizz': ('strings', 1, 45, 112, 84), 'timp': ('strings', 2, 47, 112, 64),
    'kit': ('kit', 9, 0, 118, 64)}
LEVEL = {'lead': -20, 'band': -23.5, 'bass': -21, 'bells': -24, 'strings': -25, 'kit': -22.5}

def arrange(bars):
    E = []; at = lambda b, x=0: bars[b - 1]['t'] + x * Q; lead = lambda a, b: [x for k in range(a, b + 1) for x in bars[k - 1]['notes']]
    def n(p, t, d, m, v): E.append((p, t, d, int(m), int(max(1, min(127, v)))))
    CS = [c for b in bars for c in b['chords']]; chord = lambda t: S.CH[[c for ct, c in CS if ct <= t + 1e-6][-1]]; near = lambda pc, lo: lo + (pc - lo) % 12; voic = lambda c, lo: sorted(near(p, lo) for p in c[:3])
    def tune(p, a, b, tr, v, leg=.8):
        for t, d, ps in lead(a, b):
            for m in ps: n(p, t, d * leg, m + tr, v + (8 if abs((t / Q) % 2) < .01 else 0))
    def jingle(t, v): n('kit', t, .3, 83, v * (.62 if t > at(9) else 1))      # behind the band, once there is one
    # 1-2 snow
    for t, d, ps in lead(1, 2): n('glock', t, d + 1, ps[0], 118); n('cel', t, d + .6, ps[0] - 12, 104)
    for x in range(8): jingle(at(1, x), 58 + 6 * (x % 2 == 0) + 3 * x)
    for m in (43, 50, 59): n('str', 0, 3.1, m, 78)
    # 3-6 four girls, four players, over a tiptoeing band
    for p, b, tr, v in (('clar', 3, 0, 124), ('fag', 4, -24, 127), ('xylo', 5, 12, 127), ('whis', 6, 0, 126)): tune(p, b, b, tr, v, .7)
    for b in range(3, 7):
        c = chord(at(b)); r = near(c[0], 36)
        for x in range(4):
            n('pizz', at(b, x), .2, (r, near(c[2], 36))[x // 2 % 2] if x % 2 == 0 else voic(c, 55)[1], 118 if x % 2 == 0 else 100); jingle(at(b, x), 58 if x % 2 == 0 else 44)
            if x % 2: [n('banjo', at(b, x), .15, m, 92) for m in voic(c, 55)]
        n('kit', at(b), .2, 36, 70); n('kit', at(b, 3), .1, 37, 70); n('kit', at(b, 3.5), .1, 76, 62)
    n('tbn', at(6, 3), .55, 50, 104)                                                                            # a cheeky slide up to the line
    # 7-9 the start
    for i, (t, d, ps) in enumerate(lead(7, 8)):
        go = i == 3; [n(p, t, .22 if not go else 1.1, ps[0] + tr, 100 + 20 * go) for p, tr in (('clar', 0), ('tpt', 0), ('acc', 0), ('tuba', -36))]; n('timp', t, .5, 38, 84 + 12 * i); n('kit', t, .2, 76, 100)
    t = at(8, 2); [n('tpt', t, 1.1, m, 112) for m in (66, 69, 72)]; n('kit', t, 1.6, 49, 112); n('kit', t, .3, 36, 122)
    for i in range(12):
        t = at(8, 2) + i * Q / 2; n('kit', t, .1, 38, 50 + 5 * i); jingle(t, 60 + 4 * i)
        if i % 2 == 0: n('tuba', t, .18, (38, 45)[i // 2 % 2], 90 + 3 * i); n('kit', t, .2, 36, 92)
        if i > 3: n('xylo', t, .15, (62, 66, 69, 72, 74, 78, 81, 84)[i - 4], 84 + 4 * i)
    n('picc', at(9, 3), .36, 86, 104)

    def polka(a, b, big=False):
        for k in range(a, b + 1):
            for x in range(4):
                t = at(k, x); c = chord(t); r = near(c[0], 31); n('tuba', t, .22, r if x % 2 == 0 else near(c[2], 26), 116 if x % 2 == 0 else 98); n('cbass', t, .3, r + 12 * (r < 34), 84); n('kit', t, .2, 36, 112 if x % 2 == 0 else 92)
                for m in voic(c, 58): n('acc', t + Q / 2, .13, m, 88); n('banjo', t + Q / 2, .13, m + (0 if x % 2 else 12), 82)
                n('kit', t + Q / 2, .1, 38, 88 if not big else 104); n('kit', t + Q / 2, .1, 42, 74); jingle(t, 92); jingle(t + Q / 2, 66)
                if big: n('kit', t, .1, 54, 74); n('kit', t + Q * .75, .1, 38, 56)
            if (k - a) % 4 == 3 or k == b:
                for i, m in enumerate((38, 38, 48, 47, 45, 43)): n('kit', at(k, 2.5) + i * Q / 4, .2, m, 86 + 6 * i)
            if (k - a) % 4 == 0: n('kit', at(k), 1.5, 49, 104)
            if k % 2: # the trombone comments
                c = chord(at(k, 2)); n('tbn', at(k, 2), .3, near(c[0], 45), 90); n('tbn', at(k, 3), .32, near(c[1], 45), 96)
    # 10-17 the polka
    polka(10, 17); tune('clar', 10, 17, 0, 112); tune('fidd', 10, 17, 0, 92); tune('xylo', 14, 17, 12, 92, .5); tune('picc', 14, 17, 12, 84); tune('whis', 10, 13, 0, 76)
    # 18-21 the pines: long notes, and the sleds running underneath
    polka(18, 21)
    tune('hn', 18, 21, -12, 124, .98); tune('fidd', 18, 21, 0, 126, .98); tune('clar', 18, 21, 0, 112, .98); tune('tpt', 20, 21, 0, 92, .95)
    for b in range(18, 22):
        for i in range(16): c = voic(chord(at(b)), 67); n('xylo', at(b) + i * Q / 4, .09, (c + [c[0] + 12])[(0, 1, 2, 3, 2, 1, 2, 3)[i % 8]], 66)
        for m in voic(chord(at(b)), 55): n('str', at(b), BAR * .97, m, 84)
    # 22-26 a step higher, and the line
    polka(22, 25, True)
    for p, tr, v in (('clar', 0, 112), ('tpt', 0, 112), ('fidd', 12, 88), ('picc', 12, 92), ('xylo', 12, 92)): tune(p, 22, 25, tr, v)
    t = at(26); [n(p, t, .5, m, 122) for p, m in (('tpt', 73), ('tpt', 76), ('clar', 81), ('hn', 57), ('hn', 64), ('tbn', 45), ('tuba', 33), ('acc', 69), ('acc', 73), ('fidd', 88))]; n('kit', t, 1.5, 49, 120); n('kit', t, .3, 36, 126); n('timp', t, 1, 45, 116)
    for i in range(4): jingle(t + i * Q, 84 - 18 * i)
    n('glock', t + 2 * Q, 1.5, 81, 70); n('glock', t + 3 * Q, 1.5, 88, 60)
    # 27-29 evening
    for t, d, ps in lead(27, 29): n('cel', t, d + 1.2, ps[0], 122); n('glock', t + .02, d + 1, ps[0] + 12, 40); n('fidd', t, d * .98, ps[0] - 12, 50)
    for b, ms in ((27, (38, 50, 57, 66)), (28, (45, 52, 57, 61)), (29, (40, 52, 56, 62))):
        for m in ms: n('str', at(b), BAR * .99, m, 90)
        for x in (0, 2): jingle(at(b, x), 38)
        n('tub', at(b), 3, 57, 76)
    for i in range(8): n('kit', at(29) + i * Q / 2, .1, 38, 24 + 8 * i); jingle(at(29) + i * Q / 2, 40 + 6 * i)
    # 30-32 round the tree
    polka(30, 32, True)
    for p, tr, v in (('clar', 0, 114), ('fidd', 0, 104), ('xylo', 12, 96), ('whis', 12, 76), ('picc', 12, 84)): tune(p, 30, 32, tr, v)
    # 33-36 midnight: everything, and the bells of the town
    polka(33, 35, True)
    for p, tr, v in (('tpt', 0, 122), ('clar', 0, 110), ('hn', -12, 116), ('fidd', 12, 96), ('glock', 12, 92)): tune(p, 33, 35, tr, v, .95)
    for b in range(33, 36):
        for m in voic(chord(at(b)), 57): n('str', at(b), BAR * .98, m, 96); n('str', at(b), BAR * .98, m + 12, 80)
        for x in (0, 2): n('tub', at(b, x), 3, near(chord(at(b))[0 if x == 0 else 2], 60), 104)
    t = at(36); [n(p, t, 3.0, m, 116) for p, m in (('tpt', 69), ('tpt', 73), ('tpt', 76), ('hn', 57), ('hn', 64), ('tbn', 45), ('str', 57), ('str', 61), ('str', 64), ('str', 69), ('str', 81), ('clar', 81), ('acc', 69), ('acc', 73))]
    n('tuba', t, 1.4, 33, 118); n('kit', t, 3, 49, 120); n('kit', t, 3, 57, 104); n('timp', t, 2, 45, 118); n('tub', t, 3.5, 69, 112)
    for i, m in enumerate((81, 85, 88, 93, 97, 100)): n('glock', t + (i + 1) * Q / 2, 2, m, 92 - 6 * i); jingle(t + i * Q / 2, 92 - 10 * i)
    for x, m in ((4.5, 64), (5, 69)): n('tuba', t + x * Q, .25, m - 24, 104); n('picc', t + x * Q, .25, m + 24, 92); n('kit', t + x * Q, .2, 36, 104)      # "rum-pum"
    return E

# ---------------------------------------------------------------- the sounds
rng = np.random.default_rng(31); N = int(TOTAL * SR)
def noise(n, lo, hi): x = S.band(rng.normal(0, 1, (n, 1)), lo, hi); return x[:, 0] / np.sqrt((x ** 2).mean())
def sounds():
    out = np.zeros((N, 2))
    def put(x, at, db, pan=0.):
        i = int(at * SR); x = x[:max(0, N - i)]; p = (pan + 1) * np.pi / 4; out[i:i + len(x)] += np.outer(x * 10 ** (db / 20), (np.cos(p), np.sin(p))) * 1.414
    def env(n, *pts): return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts])
    def slide(a, b, db, pan=0., v0=1., v1=1.):     # runners: a hiss, with a grain in it
        n = int((b - a) * SR); t = np.arange(n) / SR; v = np.linspace(v0, v1, n); x = .75 * noise(n, 2300, 8000) + .55 * noise(n, 240, 900) * (.7 + .3 * np.sin(2 * np.pi * 13 * t)); put(x * v * env(n, (0, 0), (.06, 1), ((b - a) - .06, 1), (b - a, 0)), a, db, pan)
    def carve(at, dur, db, pan=0.): n = int(dur * SR); put((noise(n, 500, 3600) + .5 * noise(n, 120, 500)) * env(n, (0, 0), (.07, 1), (dur * .6, .8), (dur, 0)), at, db, pan)   # a heel
    def crunch(at, db, pan=0.): n = int(.16 * SR); t = np.arange(n) / SR; put(noise(n, 700, 4200) * (np.exp(-t * 30) + .6 * np.exp(-((t - .07) / .02) ** 2)) * np.minimum(1, t / .006), at, db, pan)   # a step in snow
    def crowd(a, b, db, pts, voices=22, pan=0.):
        n = int((b - a) * SR); t = np.arange(n) / SR; L = np.zeros(n)
        for _ in range(voices):
            f0 = rng.uniform(270, 480); w = rng.uniform(.6, 1.3); s = rng.random() * .4; gl = f0 * (1 + .18 * np.sin(np.pi * np.clip((t - s) / w, 0, 1))) * (1 + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * t)); ph = 2 * np.pi * np.cumsum(gl) / SR
            L += sum(np.sin(ph * k) / k * sum(np.exp(-((k * f0 - c) / 420) ** 2 * .5) for c in (900, 1450, 2800)) for k in range(1, 11)) * (.55 + .45 * np.sin(np.pi * np.clip((t - s) / w, 0, 1)))
        L /= np.sqrt((L ** 2).mean()) + 1e-9; put((L + .3 * noise(n, 800, 3800)) * env(n, *[(x - a, v) for x, v in pts]), a, db, pan)
    def boom(at, db, pan):
        n = int(2.2 * SR); t = np.arange(n) / SR; put((1.6 * noise(n, 35, 170) * np.exp(-t * 4.5) + .35 * noise(n, 300, 2500) * np.exp(-t * 9)) * np.minimum(1, t / .004), at + .12, db, pan)
        c = np.zeros(n); k = (rng.beta(1.6, 3, 90) * n * .8).astype(int)
        for i in k: m = min(260, n - i); c[i:i + m] += rng.normal(0, 1, m) * np.exp(-np.arange(m) / 45) * rng.uniform(.3, 1)
        put(S.band(c[:, None], 1500, 9000)[:, 0], at + .45, db - 4, -pan * .5)
    n = int(9.6 * SR); put(noise(n, 250, 900) * env(n, (0, 0), (1, 1), (8, .7), (9.6, 0)) * (.8 + .2 * np.sin(np.arange(n) / SR * 1.7)), 0, -47)               # winter air
    crowd(12.0, 14.4, -27, [(12, 0), (12.12, 1), (13.2, .6), (14.4, 0)]); [crunch(12 + i * .3 + rng.normal(0, .02), -23, p) for i in range(8) for p in (-.5, -.1, .3, .6)]
    slide(12.3, 14.4, -33, .1, .1, 1); slide(14.4, 17.6, -29, 0, .4, 1); [slide(16.1 + i * .25, 17.1 + i * .25, -24, p) for i, p in enumerate((.6, -.4, .8, -.8))]; slide(17.6, 20.8, -26)
    slide(20.8, 24, -26); [carve(a, .75, -19, p) for a, p in ((21.0, .5), (22.6, -.5))]; slide(24, 27.2, -27, 0); slide(25.4, 27.2, -24, .5, .5, 1); slide(27.2, 30.4, -36, 0, .4, 1.6); slide(30.4, 33.6, -26, 0)
    slide(33.6, 36.8, -28, -.3, .4, 1.2); crowd(33.6, 36.9, -24, [(33.6, .4), (35.4, 1), (36.3, .9), (36.9, 0)], pan=.3); slide(36.8, 40, -25)
    crowd(38.6, 41.6, -21, [(38.6, .15), (39.9, .8), (40.1, 1), (41.2, .5), (41.6, 0)], 30); carve(40.1, 1.2, -17)
    for i in range(9): [crunch(41.9 + i * .5 + d, -30 - j, p) for j, (d, p) in enumerate(((0, -.3), (.12, 0), (.23, .2), (.35, .4)))]
    n = int(4.8 * SR); fizz = noise(n, 4200, 13000) * (.6 + .4 * np.clip(noise(n, 5, 30), -1, 1)); put(fizz * env(n, (0, .5), (3.2, .6), (3.25, 1.4), (4.8, 1.2)), 46.4, -37, .2); n = int(7 * SR); put(noise(n, 4200, 13000) * env(n, (0, 1), (5, .6), (7, 0)), 51.2, -42)
    for i, (at, x) in enumerate(((51.2, -.2), (52, .6), (52.8, -.7), (53.4, .2), (54.4, -.5), (55.2, .6), (56, 0), (56.8, -.7), (57.2, .5), (57.6, -.1), (58, .7), (58.4, -.5))): boom(at, -17 if i in (0, 9) else -20, x)
    crowd(51.25, 54.8, -21, [(51.25, 0), (51.4, 1), (53, .7), (54.8, 0)], 30); crowd(57.5, 59.8, -27, [(57.5, 0), (57.8, 1), (59.8, 0)], 24)
    return out

def write(path, x):
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def lufs(f): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
def master(x, out):
    raw = out + '.raw.wav'; write(raw, x / np.abs(x).max() * .97); gain = -14 - lufs(raw)
    for _ in range(3): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'acompressor=threshold=0.2:ratio=1.8:attack=20:release=200,volume={gain:.2f}dB,aresample=192000,alimiter=limit=0.84:attack=3:release=60:level=0,aresample={SR}', '-c:a', 'pcm_s16le', out], check=True); gain += -14 - lufs(out)
    os.remove(raw); return lufs(out)

def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0]); ap.add_argument('--soundfont'); a = ap.parse_args(); sf = a.soundfont or next((f for f in S.SF if os.path.exists(f)), None)
    if not sf: sys.exit('No SoundFont: put MuseScore_General.sf3 in work/soundfont/ or give --soundfont')
    stems = os.path.join(WORK, 'stems'); os.makedirs(stems, exist_ok=True); bars = S.parse('WINTER.md'); assert len(bars) == 36 and abs(bars[-1]['t'] - 56) < 1e-6, 'the bars have moved'
    E = arrange(bars); names = sorted({p[0] for p in S.PARTS.values()})
    def one(s): mid = os.path.join(stems, s + '.mid'); S.midi(E, s, mid); return S.play(sf, mid, os.path.join(stems, s + '.wav'))
    with ThreadPoolExecutor(6) as ex: fx = ex.submit(sounds); X = dict(zip(names, ex.map(one, names))); fx = fx.result()
    for s, x in X.items(): w = SR // 2; e = np.sqrt((x[:len(x) // w * w].reshape(-1, w, 2) ** 2).mean(axis=(1, 2))); X[s] = x * 10 ** (LEVEL[s] / 20) / np.sqrt((e[e > e.max() * .12] ** 2).mean())
    for name, a_, b_ in (('polka', 14.4, 27.2), ('pines', 27.2, 33.6), ('last', 33.6, 40)):
        P = lambda ks: S.rms(S.band(sum(X[k][int(a_ * SR):int(b_ * SR)] for k in ks), 400, 3500)); print(f'  {name}: tune over band {20 * np.log10(P(["lead"]) / P([k for k in X if k != "lead"])):+.1f} dB')
    mix = S.band(sum(X.values()), 30, 19000, .5); end = int(1.1 * SR); tail = (np.linspace(1, 0, end) ** 1.4)[:, None]; mix[-end:] *= tail; fx[-end:] *= tail
    out = os.path.join(WORK, 'score.wav'); l1 = master(mix, out); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out, '-b:a', '256k', '-metadata', 'title=Ragaviņas', '-metadata', 'album=Riga Downhill', out[:-3] + 'mp3'], check=True)
    level = 10 ** (-15.5 / 20) / S.rms(mix[int(14 * SR):int(40 * SR)]); l2 = master(mix * level + fx, os.path.join(WORK, 'sound.wav')); print(f'{len(E)} notes, {len(bars)} bars; music {l1:.1f} LUFS, with sounds {l2:.1f} LUFS')
if __name__ == '__main__': main()
