#!/usr/bin/env python3
"""Make the Riga Downhill trailer, straight from the game: music, sounds, pictures, words, all in one go.

    python3 trailer/make_trailer.py                       # 1920x1080, 60 fps, English
    python3 trailer/make_trailer.py --size 4k --best      # a master
    python3 trailer/make_trailer.py --size portrait       # 1080x1920, for phones
    python3 trailer/make_trailer.py --size ultrawide      # 2580x1080 (2.39:1); 5160x2160 for a big one
    python3 trailer/make_trailer.py --lang lv             # other words; add --reuse to keep the pictures already drawn
    python3 trailer/make_trailer.py --stills              # just look at the shots first
    python3 trailer/make_trailer.py --shots 08,26b        # draw only these again and put the film back together
    python3 trailer/make_trailer.py --list-shots
    python3 trailer/make_trailer.py --film winter         # the other films: sleds and New Year, 60 s (WINTER.md); they take the same options
    python3 trailer/make_trailer.py --film bike           # bicycles, 90 s (BIKE.md)
    python3 trailer/make_trailer.py --film ski            # cross-country skis, 91 s (SKI.md)

It runs score.py, sounds.py and make.mjs, which can also be run one at a time. The film is 92 s, cut to its music. It is
framed for 16:9, and most shots have a framing of their own for tall frames (see `tall` in film/shots.js). Needs numpy, FluidSynth, the MuseScore General SoundFont, ffmpeg, node, puppeteer and Chrome.
"""
import argparse, fcntl, os, re, shutil, subprocess, sys, threading, time

HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.join(HERE, 'work')
SIZES = {'720p': (1280, 720), '1080p': (1920, 1080), '1440p': (2560, 1440), '4k': (3840, 2160), '2160p': (3840, 2160),
         'portrait': (1080, 1920), 'square': (1080, 1080), 'ultrawide': (2580, 1080)}

def die(msg): sys.exit(f'make_trailer: {msg}')
def newer(out, *sources): return os.path.exists(out) and all(os.path.getmtime(out) >= os.path.getmtime(s) for s in sources)
def shots(film='summer'):
    """[(id, start, end)], read from film/shots.js or film/winter.js"""
    t = open(os.path.join(HERE, 'film', 'shots.js' if film == 'summer' else film + '.js'), encoding='utf-8').read(); long = {'winter': 1.6, 'bike': 1.5, 'ski': 1.2}.get(film, 2)
    return sorted([(i, float(a), float(b)) for i, a, b in re.findall(r"\{ id: '([^']+)', a: ([\d.]+), b: ([\d.]+)", t)] + [(i, float(a), float(b or float(a) + long)) for i, a, b in re.findall(r"(?:portrait|parade)\('([^']+)', ([\d.]+)(?:, ([\d.]+))?", t)], key=lambda q: q[1])

def run(*cmd):
    """Runs one step, passing on what it says but for the missing favicon."""
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
    for line in p.stdout:
        if '404 (Not Found)' not in line: print('  ' + line.rstrip().split('\r')[-1], flush=True)
    if p.wait(): raise RuntimeError(f'{os.path.basename(cmd[1])} {cmd[2] if len(cmd) > 2 else ""} failed')

def main():
    ap = argparse.ArgumentParser(description='Make the Riga Downhill trailer.', formatter_class=argparse.ArgumentDefaultsHelpFormatter)
    ap.add_argument('--film', default='summer', choices=['summer', 'winter', 'bike', 'ski'], help='which film: karts (SCRIPT.md), sleds and New Year (WINTER.md), bicycles (BIKE.md) or skis (SKI.md)')
    ap.add_argument('--size', default='1080p', help='720p, 1080p, 1440p, 4k, portrait, square, ultrawide or WIDTHxHEIGHT, from 9:16 to 2.4:1')
    ap.add_argument('--fps', type=int, default=60, choices=[30, 60], help='frames per second')
    ap.add_argument('--lang', default='en', choices=['en', 'lv', 'ru'], help='language of the words')
    ap.add_argument('--best', action='store_true', help='highest quality: a bigger file, slower to make')
    ap.add_argument('--jobs', type=int, help='how many Chromes draw at once (default: 4, or 2 for frames larger than 1440p)')
    ap.add_argument('--shots', help='draw only these again, comma-separated, and use the others as they are')
    ap.add_argument('--reuse', action='store_true', help='draw no shots: use the ones already drawn at this size')
    ap.add_argument('--silent', action='store_true', help='no soundtrack')
    ap.add_argument('--stills', action='store_true', help='only a few frames of every shot, on contact sheets')
    ap.add_argument('--list-shots', action='store_true', help='list the shots and exit')
    ap.add_argument('--out', help='output file (default: work/riga-downhill-trailer-LANG.mp4, with the size and speed if not 1080p60)')
    a = ap.parse_args(); film = shots(a.film); first = a.film == 'summer'; WORK = os.path.join(HERE, 'work', *([] if first else [a.film])); long = {'summer': 92, 'winter': 60, 'bike': 90, 'ski': 91.2}[a.film]; name = 'riga-downhill-trailer' if first else f'riga-downhill-{a.film}-trailer'
    if a.list_shots:
        for i, s, e in film: print(f'  {i:<14} {int(s // 60)}:{s % 60:04.1f}  {e - s:.1f} s')
        return
    a.size = a.size.lower().replace('×', 'x').replace('х', 'x')  # (the multiplication sign, and the Cyrillic letter)
    m = re.fullmatch(r'(\d+)x(\d+)', a.size); w, h = SIZES.get(a.size) or (m and (int(m[1]), int(m[2]))) or die(f'--size {a.size}: want {", ".join(SIZES)} or WIDTHxHEIGHT')
    if w % 2 or h % 2: die(f'--size {a.size}: both must be even')
    if not 720 <= min(w, h) <= 2160: die('--size: the short side must be from 720 to 2160')
    if not .56 <= w / h <= 2.4: die(f'--size {a.size}: the shape must be between 9:16 (1080x1920) and 2.4:1 (2580x1080)')
    big = w * h > 4096 * 2304 or max(w, h) > 4096; jobs = a.jobs or (2 if w * h > 2560 * 1440 else 4)  # H.264 stops there on most machines
    want = [s.strip() for s in a.shots.split(',') if s.strip()] if a.shots else []
    for q in want:
        if not any(i.startswith(q) for i, *_ in film): die(f'--shots {q}: no such shot (see --list-shots)')
    for tool in ['node', 'ffmpeg'] + ([] if a.silent or a.stills else ['fluidsynth']):
        if not shutil.which(tool): die(f'{tool} is not installed')
    kind = f'-{w}x{h}p{a.fps}' if w * 9 != h * 16 else '' if (h, a.fps) == (1080, 60) else f'-{h}p{a.fps}'; clips = os.path.join(WORK, 'clips' + kind)
    out = os.path.abspath(a.out) if a.out else os.path.join(WORK, f'{name}-{a.lang}{kind}.mp4')
    make = lambda cmd, *o: run('node', os.path.join(HERE, 'make.mjs'), cmd, *o, '--film', a.film, '--size', f'{w}x{h}', '--fps', str(a.fps), '--lang', a.lang, '--jobs', str(max(1, jobs)))
    os.makedirs(WORK, exist_ok=True); t0 = time.time()
    if a.stills: make('stills', *want); print(f'\n{os.path.join(WORK, "stills" + kind)}/sheet*.jpg'); return
    missing = [i for i, *_ in film if not os.path.exists(os.path.join(clips, i + '.mp4')) and not any(i.startswith(w) for w in want)]
    if (want or a.reuse) and missing: die(f'these shots have not been drawn at {w}x{h}, {a.fps} fps yet: {", ".join(missing)}. Run it once without --shots or --reuse')
    print(f'{w}x{h} at {a.fps} fps, {long} s, {len(film)} shots, words in {a.lang}', flush=True); wrong = []
    def sound():  # beside the pictures: it hardly uses the graphics card
        try:
            py = lambda f: os.path.join(HERE, f); score, mix = os.path.join(WORK, 'score.wav'), os.path.join(WORK, 'sound.wav')
            with open(os.path.join(WORK, 'sound.lock'), 'w') as lock:  # two films made at once share the sound: one makes it, the other waits
                fcntl.flock(lock, fcntl.LOCK_EX)
                if a.film in ('bike', 'ski'):
                    if not newer(mix, py('score_rides.py'), py('score_winter.py'), py('score.py'), py(a.film.upper() + '.md')): run(sys.executable, py('score_rides.py'), a.film)
                    return
                if a.film == 'winter':
                    if not newer(mix, py('score_winter.py'), py('score.py'), py('WINTER.md')): run(sys.executable, py('score_winter.py'))
                    return
                if not newer(score, py('score.py'), py('SCRIPT.md')): run(sys.executable, py('score.py'))
                if not newer(mix, py('sounds.py'), score): run(sys.executable, py('sounds.py'))
        except Exception as e: wrong.append(e)
    th = threading.Thread(target=sound)
    if not a.silent: th.start()
    try:
        if not a.reuse: print('\npictures', flush=True); make('render', *want)
        print('\nwords', flush=True); make('cards')
    finally:
        if not a.silent: th.join()
    if wrong: raise wrong[0]
    if big: print('\n(larger than H.264 plays on most machines: this one is HEVC, 10-bit)')
    print('\ntogether', flush=True); make('film', '--out', out, '--codec', 'hevc' if big else 'h264', '--crf', '14' if a.best else '20', '--preset', ('slow' if big else 'slower') if a.best else 'medium', *(['--silent', 'yes'] if a.silent else []))
    print(f'\n{out}\n{w}x{h}, {long} s, {os.path.getsize(out) / 1e6:.0f} MB, made in {time.time() - t0:.0f} s')

if __name__ == '__main__':
    try: main()
    except RuntimeError as e: die(e)
    except KeyboardInterrupt: die('stopped')
