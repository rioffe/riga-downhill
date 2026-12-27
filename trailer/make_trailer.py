#!/usr/bin/env python3
"""Make the Riga Downhill trailer, straight from the game: music, sounds, pictures, words, all in one go.

    python3 trailer/make_trailer.py                       # 1920x1080, 60 fps, English
    python3 trailer/make_trailer.py --size 4k --best      # a master
    python3 trailer/make_trailer.py --lang lv             # other words; add --reuse to keep the pictures already drawn
    python3 trailer/make_trailer.py --stills              # just look at the shots first
    python3 trailer/make_trailer.py --shots 08,26b        # draw only these again and put the film back together
    python3 trailer/make_trailer.py --list-shots

It runs score.py, sounds.py and make.mjs, which can also be run one at a time. The film is 92 s, cut to its music, and framed for
16:9. Needs numpy, FluidSynth, the MuseScore General SoundFont, ffmpeg, node, puppeteer and Chrome.
"""
import argparse, os, re, shutil, subprocess, sys, threading, time

HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.join(HERE, 'work')
SIZES = {'720p': 720, '1080p': 1080, '1440p': 1440, '4k': 2160, '2160p': 2160}

def die(msg): sys.exit(f'make_trailer: {msg}')
def newer(out, *sources): return os.path.exists(out) and all(os.path.getmtime(out) >= os.path.getmtime(s) for s in sources)
def shots():
    """[(id, start, end)], read from film/shots.js"""
    t = open(os.path.join(HERE, 'film', 'shots.js'), encoding='utf-8').read()
    return sorted([(i, float(a), float(b)) for i, a, b in re.findall(r"\{ id: '([^']+)', a: ([\d.]+), b: ([\d.]+)", t)] + [(i, float(a), float(a) + 2) for i, a in re.findall(r"portrait\('([^']+)', ([\d.]+)", t)], key=lambda q: q[1])

def run(*cmd):
    """Runs one step, passing on what it says but for the missing favicon."""
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
    for line in p.stdout:
        if '404 (Not Found)' not in line: print('  ' + line.rstrip().split('\r')[-1], flush=True)
    if p.wait(): raise RuntimeError(f'{os.path.basename(cmd[1])} {cmd[2] if len(cmd) > 2 else ""} failed')

def main():
    ap = argparse.ArgumentParser(description='Make the Riga Downhill trailer.', formatter_class=argparse.ArgumentDefaultsHelpFormatter)
    ap.add_argument('--size', default='1080p', help='720p, 1080p, 1440p, 4k or WIDTHxHEIGHT (16:9)')
    ap.add_argument('--fps', type=int, default=60, choices=[30, 60], help='frames per second')
    ap.add_argument('--lang', default='en', choices=['en', 'lv', 'ru'], help='language of the words')
    ap.add_argument('--best', action='store_true', help='highest quality: a bigger file, slower to make')
    ap.add_argument('--jobs', type=int, default=4, help='how many Chromes draw at once')
    ap.add_argument('--shots', help='draw only these again, comma-separated, and use the others as they are')
    ap.add_argument('--reuse', action='store_true', help='draw no shots: use the ones already drawn at this size')
    ap.add_argument('--silent', action='store_true', help='no soundtrack')
    ap.add_argument('--stills', action='store_true', help='only a few frames of every shot, on contact sheets')
    ap.add_argument('--list-shots', action='store_true', help='list the shots and exit')
    ap.add_argument('--out', help='output file (default: work/riga-downhill-trailer-LANG.mp4, with the size and speed if not 1080p60)')
    a = ap.parse_args(); film = shots()
    if a.list_shots:
        for i, s, e in film: print(f'  {i:<14} {int(s // 60)}:{s % 60:04.1f}  {e - s:.1f} s')
        return
    m = re.fullmatch(r'(\d+)x(\d+)', a.size.lower()); h = SIZES.get(a.size.lower()) or (m and int(m[2])) or die(f'--size {a.size}: want 720p, 1080p, 1440p, 4k or WIDTHxHEIGHT')
    if m and int(m[1]) * 9 != h * 16 or h % 18: die(f'--size {a.size}: the shots are framed for 16:9, e.g. 1920x1080')
    if not 720 <= h <= 2160: die('--size: from 720p to 4k')
    want = [s.strip() for s in a.shots.split(',') if s.strip()] if a.shots else []
    for w in want:
        if not any(i.startswith(w) for i, *_ in film): die(f'--shots {w}: no such shot (see --list-shots)')
    for tool in ['node', 'ffmpeg'] + ([] if a.silent or a.stills else ['fluidsynth']):
        if not shutil.which(tool): die(f'{tool} is not installed')
    kind = '' if (h, a.fps) == (1080, 60) else f'-{h}p{a.fps}'; clips = os.path.join(WORK, 'clips' + kind)
    out = os.path.abspath(a.out) if a.out else os.path.join(WORK, f'riga-downhill-trailer-{a.lang}{kind}.mp4')
    make = lambda cmd, *o: run('node', os.path.join(HERE, 'make.mjs'), cmd, *o, '--height', str(h), '--fps', str(a.fps), '--lang', a.lang, '--jobs', str(max(1, a.jobs)))
    os.makedirs(WORK, exist_ok=True); t0 = time.time()
    if a.stills: make('stills', *want); print(f'\n{os.path.join(WORK, "stills")}/sheet*.jpg'); return
    missing = [i for i, *_ in film if not os.path.exists(os.path.join(clips, i + '.mp4')) and not any(i.startswith(w) for w in want)]
    if (want or a.reuse) and missing: die(f'these shots have not been drawn at {h}p, {a.fps} fps yet: {", ".join(missing)}. Run it once without --shots or --reuse')
    print(f'{h * 16 // 9}x{h} at {a.fps} fps, 92 s, {len(film)} shots, words in {a.lang}', flush=True); wrong = []
    def sound():  # beside the pictures: it hardly uses the graphics card
        try:
            py = lambda f: os.path.join(HERE, f); score, mix = os.path.join(WORK, 'score.wav'), os.path.join(WORK, 'sound.wav')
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
    print('\ntogether', flush=True); make('film', '--out', out, '--crf', '14' if a.best else '20', '--preset', 'slower' if a.best else 'medium', *(['--silent', 'yes'] if a.silent else []))
    print(f'\n{out}\n{h * 16 // 9}x{h}, 92 s, {os.path.getsize(out) / 1e6:.0f} MB, made in {time.time() - t0:.0f} s')

if __name__ == '__main__':
    try: main()
    except RuntimeError as e: die(e)
    except KeyboardInterrupt: die('stopped')
