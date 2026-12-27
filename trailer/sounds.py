#!/usr/bin/env python3
"""The game's own sounds for the trailer, made in numpy the way the game makes them in Web Audio, and mixed under score.wav.
   python3 trailer/sounds.py        -> work/sounds.wav (alone) and work/sound.wav (the film's soundtrack, -14 LUFS)
Times are the film's, as in SCRIPT.md and film/shots.js. Needs numpy and ffmpeg; run score.py first."""
import os, re, subprocess, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.join(HERE, 'work'); SR = 48000; TOTAL = 92.0; N = int(SR * TOTAL)
rng = np.random.default_rng(1986); mix = np.zeros((N, 2)); T = np.arange(N) / SR

def noise(n): return rng.standard_normal(n)
def band(x, lo, hi, q=.3):
    """Keeps lo..hi Hz, with soft edges q octaves wide."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-9; g = np.ones_like(f)
    if lo: g *= 1 / (1 + (lo / f) ** (2 / q))
    if hi: g *= 1 / (1 + (f / hi) ** (2 / q))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def unit(x): return x / (np.sqrt((x ** 2).mean()) + 1e-12)
def env(points, t): xs, ys = zip(*points); return np.interp(t, xs, ys)
def put(x, at, gain_db, pan=0.):
    """Lays a sound in at a time; pan -1..1, a number or one for every sample."""
    i = int(round(at * SR)); a, b = max(0, i), min(N, i + len(x)); 
    if b <= a: return
    x = x[a - i:b - i] * 10 ** (gain_db / 20); p = (np.broadcast_to(pan, (len(x) if np.ndim(pan) == 0 else len(pan),))[a - i:b - i] if np.ndim(pan) else np.full(len(x), pan)); th = (p + 1) * np.pi / 4
    mix[a:b, 0] += x * np.cos(th) * 1.2; mix[a:b, 1] += x * np.sin(th) * 1.2
def fade(n, a=.02, b=.05): t = np.arange(n) / SR; return np.clip(t / a, 0, 1) * np.clip((n / SR - t) / b, 0, 1)
def span(a, b): return int((b - a) * SR)

# ---------------------------------------------------------------- the park: wind in the leaves, birds
def park(a, b, db, ins=.4, out=.5):
    n = span(a, b); t = np.arange(n) / SR
    for pan in (-.8, .8): put(unit(band(noise(n), 250, 2600, .8)) * (.7 + .3 * np.sin(t * .9 + pan * 2)) * fade(n, ins, out), a, db, pan)
def bird(at, db, pan):
    f0 = 2300 + rng.random() * 1900; out = []
    for _ in range(3 + int(rng.random() * 6)):
        d = .05 + rng.random() * .1; n = int(d * SR); f = f0 * (.85 + rng.random() * .45); g = f * (.75 + rng.random() * .6); u = np.arange(n) / n
        out += [np.sin(2 * np.pi * np.cumsum(f * (g / f) ** u) / SR) * np.sin(np.pi * u) ** 1.2, np.zeros(int((.03 + rng.random() * .07) * SR))]
    x = np.concatenate(out); far = np.convolve(x, np.exp(-np.arange(int(.25 * SR)) / (.06 * SR)) * rng.standard_normal(int(.25 * SR)) * .02)  # a little of the wood round it
    far[:len(x)] += x; put(far, at, db, pan)
def birds(a, b, every, db):
    t = a + rng.random() * every * .5
    while t < b: bird(t, db - rng.random() * 8, rng.random() * 1.6 - .8); t += every * (.5 + rng.random())

# ---------------------------------------------------------------- karts
def roll(a, b, speed, db, near=.5, pan=0., ins=.03, out=.03):
    """Steel bearings on asphalt. speed: [(film time, m/s)…]; near: 0 far off … 1 a hand's width away."""
    n = span(a, b); t = a + np.arange(n) / SR; v = env(speed, t); s = np.clip(v / 16, 0, 1.2)
    low, mid, high = unit(band(noise(n), 40, 260)), unit(band(noise(n), 260, 1300)), unit(band(noise(n), 2200, 7000))
    ph = 2 * np.pi * np.cumsum(v / (2 * np.pi * .09) * 9) / SR  # nine balls to a turn
    rattle = np.clip(np.sin(ph), 0, 1) ** 6 * (1 + .4 * np.sin(ph / 9)); whine = np.sin(ph * 3 + 1.5 * np.sin(ph / 9)) * .5 + np.sin(ph * 5.02) * .3
    x = low * s * .9 + mid * s * (.45 + .3 * rattle) + (high * .3 * rattle + whine * .16) * s ** 1.5 * (.25 + 1.2 * near); jolt = np.convolve((rng.random(n) < 5 / SR) * rng.random(n), np.exp(-np.arange(2400) / 500) * noise(2400), 'full')[:n]
    put((x + band(jolt, 80, 1500) * s) * fade(n, ins, out), a, db, pan)
def skid(a, b, db, pan=0., lo=1500, hi=4200):
    n = span(a, b); t = np.arange(n) / SR; x = unit(band(noise(n), lo, hi)) + .6 * unit(band(noise(n), 300, 900)); f = 2100 + 260 * np.sin(t * 31) + 180 * np.sin(t * 77)
    put((x * (.75 + .25 * unit(band(noise(n), 3, 25))) + .35 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * fade(n, .04, .18), a, db, pan)
def thunk(at, f, db, pan=0., dur=.3, bright=900):
    n = int(dur * SR); t = np.arange(n) / SR; put((np.sin(2 * np.pi * f * t * np.exp(-t * 3)) * np.exp(-t * 14) + .5 * unit(band(noise(n), 60, bright)) * np.exp(-t * 28)) * fade(n, .001, .03), at, db, pan)
def step(at, db, pan=0.):
    n = int(.12 * SR); t = np.arange(n) / SR; put(unit(band(noise(n), 180, 2600, .6)) * (np.exp(-t * 60) + .35 * np.exp(-((t - .045) / .012) ** 2)) * fade(n, .001, .02), at, db, pan)
def ting(at, db, pan=0., f=3100, dur=.5):
    n = int(dur * SR); t = np.arange(n) / SR; put(sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * d) for k, a, d in [(1, 1, 9), (1.51, .6, 13), (2.33, .4, 20), (3.17, .25, 30)]) * fade(n, .0005, .02), at, db, pan)

# ---------------------------------------------------------------- the crowd: many voices saying "aaa", none of them the same
def crowd(a, b, db, shape, pan=0., voices=26):
    n = span(a, b); t = np.arange(n) / SR; x = np.zeros((n, 2))
    for i in range(voices):
        f0 = rng.uniform(230, 430); gl = f0 * (1 + .16 * np.sin(np.pi * np.clip((t - rng.random() * .3) / (b - a), 0, 1))) * (1 + .012 * np.sin(2 * np.pi * rng.uniform(4, 7) * t + rng.random() * 6)); ph = 2 * np.pi * np.cumsum(gl) / SR
        saw = sum(np.sin(ph * k) / k * np.exp(-((k * f0 - c) / 420) ** 2 * .5 + .0) for c in (850, 1350, 2700) for k in range(1, 12)); v = (saw + .25 * unit(band(noise(n), 700, 3500))) * np.clip(np.sin(np.pi * np.clip((t - rng.random() * .35) / (rng.uniform(.6, 1.) * (b - a)), 0, 1)), 0, 1) ** .6
        p = (rng.random() + 1 - .5) * np.pi / 4; x[:, 0] += v * np.cos(p); x[:, 1] += v * np.sin(p)
    x *= (env(shape, a + t) * 10 ** (db / 20) / np.sqrt((x ** 2).mean()))[:, None]; i = int(a * SR); m = min(n, N - i); mix[i:i + m] += x[:m] * fade(n, .05, .15)[:m, None]
def whistle(at, db, pan):
    n = int(.55 * SR); t = np.arange(n) / SR; f = 1900 + 900 * np.clip(t / .12, 0, 1) - 700 * np.clip((t - .3) / .2, 0, 1); put(np.sin(2 * np.pi * np.cumsum(f) / SR) * fade(n, .03, .1), at, db, pan)

# ================================================================ the film
# the hill (1, 2). The score has the rolling bearing itself.
park(0, 8, -43, .6, .15); birds(.4, 7.6, 1.1, -31)
# the shed (3): what lands with each hammer stroke of the score
for at, f, db in [(8.5, 95, -19), (9.5, 160, -24), (10.5, 150, -24), (11.5, 210, -25), (14.5, 85, -21), (15.5, 240, -30)]: thunk(at, f, db)
for at in (12.5, 13.5):  # bearings, spun as they go on
    ting(at, -30, .2, 2800); n = int(1.3 * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(34 * np.exp(-t * 1.6)) / SR * 3; put(np.clip(np.sin(ph), 0, 1) ** 8 * unit(band(noise(n), 2500, 8000)) * np.exp(-t * 1.5), at, -33, .2)
for i in range(2): thunk(15.5 + (i + 1) / 6, 300, -31)
# the start (6, 7, 8)
park(32, 40, -39, .25, .3); birds(32.2, 36.8, 1.0, -30)
n = int(.9 * SR); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(30 * np.exp(-t * .9)) * 3 / SR; ting(35.2, -27, .1, 2600); put((np.clip(np.sin(ph), 0, 1) ** 8 * unit(band(noise(n), 2300, 8000)) + .12 * np.sin(ph * 5)) * np.exp(-t * .7) * fade(n, .004, .15), 35.2, -27, .1)
n = int(.25 * SR); put(unit(band(noise(n), 500, 1800)) * (.5 + .5 * np.sign(np.sin(np.arange(n) / SR * 2 * np.pi * 38))) * np.sin(np.pi * np.arange(n) / n), 34.12, -31)  # fists closing on the rope
for i, f in enumerate([440, 440, 440, 880]):  # the game's own countdown
    n = int([.18, .18, .18, .4][i] * SR); t = np.arange(n) / SR; sq = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 16, 2)); put(sq * np.exp(-t * (38 if i < 3 else 14) * .6) * fade(n, .002, .02), 34 + i, -23)
crowd(37.0, 39.6, -31, [(37, 0), (37.15, 1), (38.4, .7), (39.6, .2)]); roll(37, 40, [(37, .3), (40, 4.5)], -28, .5)
for i in range(8):
    for k in range(4): step(37 + i * .375 + (k and rng.normal(0, .012)), -20 if k == 3 else -29, [-.5, -.2, .2, .05][k])
# downhill (9 … 15)
roll(40, 43, [(40, 6), (43, 9.5)], -24, .3, 0, .03, .03); roll(41.6, 43, [(41.6, 8), (43, 9.5)], -16, .9, np.interp(np.arange(span(41.6, 43)) / SR, [0, 1, 1.35], [0, -.2, .8]), .9, .25)
park(43, 58, -47); roll(43, 46, [(43, 13), (46, 13)], -23, .4); roll(46, 49, [(46, 14), (49, 14)], -19.5, 1.0); skid(47.45, 48.95, -19)
roll(49, 52, [(49, 12), (52, 13)], -27, .3, 0, .03, .03); roll(50.6, 52, [(50.6, 12), (52, 13)], -19, .7, np.interp(np.arange(span(50.6, 52)) / SR, [0, 1.4], [-.1, .6]), 1.1, .04); skid(49.2, 51.4, -29, .2)
roll(52, 58, [(52, 14), (58, 14)], -35, .1, 0, .3, .03); roll(54.8, 58, [(54.8, 14), (58, 14)], -20, .5, 0, 2.4, .03)
n = span(58, 61); t = np.arange(n) / SR; tree = 1 - .75 * sum(np.exp(-((t - c) / .045) ** 2) for c in np.arange(.19, 3, .375)); x0 = mix.copy(); roll(58, 61, [(58, 12.6), (61, 12.6)], -23, .4); i = int(58 * SR); mix[i:i + n] = x0[i:i + n] + (mix[i:i + n] - x0[i:i + n]) * tree[:, None]  # trunks passing
roll(61, 64, [(61, 14.4), (64, 14.4)], -18.5, .8); roll(62, 64, [(62, 13.3), (64, 13.3)], -20, .7, .55, 1.4, .01)
# the touch (16 … 19): steel on steel, then nothing for two seconds
ting(64, -16, .1, 2350, .9); ting(64.012, -19, -.2, 1720, .7); thunk(64, 70, -11, 0, .5, 1600)
for i, (at, db) in enumerate([(67.32, -15), (67.5, -20)]): thunk(at, 60, db, .1, .4, 500)
n = span(67.35, 69.6); t = np.arange(n) / SR; put(unit(band(noise(n), 90, 700)) * (.6 + .4 * unit(band(noise(n), 4, 14)) * .5) * np.interp(t, [0, .1, 1.1, 1.7, 2.25], [0, 1, .8, 1, 0]), 67.35, -25)  # a sole on asphalt, slowed down
skid(68.9, 69.75, -20, .1, 900, 3300); roll(68.6, 70, [(68.6, 1.5), (69.5, 9), (70, 11)], -18, .7, 0, .3, .03); n = span(69.3, 69.95); put(unit(band(noise(n), 200, 1500)) * np.sin(np.pi * np.arange(n) / n) ** 3, 69.3, -21, np.linspace(.1, .9, n))  # the bench goes by
# Bastejkalns (20 … 25)
roll(70, 73, [(70, 10), (73, 10)], -24, .3); skid(70.3, 72.6, -23); roll(73, 74.5, [(73, 12.6), (74.5, 12.6)], -19, .6, np.linspace(-.8, .8, span(73, 74.5))); crowd(73, 74.75, -21, [(73, .6), (73.5, 1), (74.75, .5)]); whistle(73.35, -30, .4)
roll(74.5, 76, [(74.5, 14), (76, 14)], -20, .6); roll(76, 79, [(76, 14), (79, 14.5)], -18.5, .8); roll(79, 80.5, [(79, 14.5), (80.5, 14.5)], -18, .6); crowd(79, 80.5, -23, [(79, .15), (80.3, 1), (80.5, 1)], voices=22)
n = int(.09 * SR); t = np.arange(n) / SR; put(unit(band(noise(n), 1200, 6000)) * (np.exp(-t * 140) + .6 * np.exp(-((t - .05) / .004) ** 2)), 80.5, -15); crowd(80.52, 82, -25, [(80.5, 1), (81.1, .35), (82, .1)])  # the shutter
# coda (26, 27)
park(82, 91.8, -39, .4, .8); birds(82.4, 91, 1.15, -30); roll(82, 84, [(82, 5.6), (84, .2)], -21, .5, 0, .05, .2); n = span(82, 83.6); put(unit(band(noise(n), 90, 700)) * np.linspace(1, .1, n) * fade(n, .1, .2), 82, -29); crowd(82, 83.6, -30, [(82, 1), (83.6, .1)])
n = span(84, 86); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(15 * np.exp(-(t + .4) * .42)) * 9 / 6.283 / SR; put((np.clip(np.sin(ph), 0, 1) ** 8 * unit(band(noise(n), 2300, 7500))) * fade(n, .02, .1), 84, -31, .4)
for i in range(11):
    for k in range(4): step(86 + i * .5 + (i and rng.normal(0, .02)) + [0, .02, 0, .03][k], -33 - 2 * (k > 1) - max(0, i - 7) * 2, [-.3, -.1, .1, .3][k])
roll(86, 91.6, [(86, 1.05), (91.6, 1.05)], -17, .15, 0, .3, 1.2)

# ---------------------------------------------------------------- under the music
def write(path, x):
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
def read(path):  # any bit depth: ffmpeg turns it into floats
    return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).astype(float)
score = read(os.path.join(WORK, 'score.wav')); s = np.zeros((N, 2)); m = min(N, len(score)); s[:m] = score[:m]
write(os.path.join(WORK, 'sounds.wav'), mix); x = s + mix
top = 10 ** (-1.6 / 20)  # a gentle limiter: 5 ms of look-ahead, 120 ms to let go
def limit(x):
    p = np.abs(x).max(1); w = int(.005 * SR); need = np.minimum(1, top / np.maximum(p, 1e-9)); pad = np.pad(need, (0, w), constant_values=1); k = np.lib.stride_tricks.sliding_window_view(pad, w + 1).min(1); g = np.empty(N); a = 1 - np.exp(-1 / (.12 * SR)); q = 1.
    for i in range(N): q = k[i] if k[i] < q else q + (k[i] - q) * a; g[i] = q
    return x * np.convolve(np.pad(g, (w // 2, w - w // 2 - 1), mode='edge'), np.ones(w) / w, 'valid')[:, None]
def loud(path): return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr)[-1])
out = os.path.join(WORK, 'sound.wav'); write(out, limit(x)); gain = -14 - loud(out)
if abs(gain) > .1: write(out, limit(x * 10 ** (gain / 20)))
print(f'sound.wav {loud(out):.1f} LUFS, peak {20 * np.log10(np.abs(read(out)).max()):.1f} dBFS')
