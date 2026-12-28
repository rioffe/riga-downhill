#!/usr/bin/env node
// Makes the trailer. From the repository's root:
//   node trailer/make.mjs stills [id…]     a few frames of every shot (or of these) on contact sheets -> work/stills/
//   node trailer/make.mjs render [id…]     every shot, drawn frame by frame -> work/clips/<id>.mp4
//   node trailer/make.mjs cards            the words, as a film with a see-through background -> work/cards-<lang>.mov
//   node trailer/make.mjs film             clips + cards + sound -> work/riga-downhill-trailer-<lang>.mp4
//   node trailer/make.mjs serve            only serves it, for looking at one frame: film/index.html?t=43.5
//   --film winter|bike|ski (the other films, WINTER.md, BIKE.md and SKI.md; their files go to work/winter/ and so on)
//   --at 5 (stills: this many frames of a shot)
//   --size 1920x1080 (any shape from 1080x1920 to 2580x1080, any size up to 5160x2160)   --out FILE   --crf 20   --preset medium   --silent yes (film)
//   --codec h264|hevc (film)   --lang en|lv|ru   --fps 60   --jobs 3 (Chromes at once)   --scale 1.75 (drawn this much larger, then scaled down)
// The game is not changed: this script serves it with the hooks below added on the way out.
// Needs Chrome, ffmpeg and puppeteer (npm i -g puppeteer). The sound comes from score.py and sounds.py.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { execSync, spawn, spawnSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const FILM = opt('film', 'summer'), FIRST = FILM === 'summer', LONG = { summer: 92, winter: 60, bike: 90, ski: 91.2 }[FILM], WORK = path.join(HERE, 'work', FIRST ? '' : FILM), NAME = `riga-downhill-${FIRST ? '' : FILM + '-'}trailer`;
const LANG = opt('lang', 'en'), FPS = +opt('fps', 60), JOBS = +opt('jobs', 3), [WIDE, TALL] = opt('size', '1920x1080').split('x').map(Number), SCALE = +opt('scale', 1.75), SILENT = !!opt('silent', ''), OUT = opt('out', ''), CODEC = opt('codec', 'h264'), CRF = opt('crf', '20'), PRESET = opt('preset', 'medium'), AT = +opt('at', 3), [cmd = 'help', ...ids] = args;
const SHAPE = WIDE / TALL, UP = SHAPE < 1.2, W = UP ? 1080 : Math.round(1080 * SHAPE), H = UP ? Math.round(1080 / SHAPE) : 1080; // the page: 1080 the short way
const DRAW = Math.min(SCALE * WIDE / W, Math.sqrt(26e6 / (W * H))); // no more than Chrome will draw: past 7680x4320 it crops
const KIND = WIDE * 9 !== TALL * 16 ? `-${WIDE}x${TALL}p${FPS}` : TALL === 1080 && FPS === 60 ? '' : `-${TALL}p${FPS}`, CLIPS = path.join(WORK, 'clips' + KIND), CARDS = path.join(WORK, `cards-${LANG}${KIND}.mov`); // each size and speed keeps its own

// ---------------------------------------------------------------- the game, with hooks: [file, what is there, what is served instead]
const HOOKS = [
  ['js/kart.js', 'if (sits) sit(del, sx);', 'if (sits) sit(del, sx); o.act?.(P);'],                                    // a shot may change the rider's pose
  ['js/kart.js', 'wl.copy(g).add(kp);', "wl.copy(o.hold?.[s > 0 ? 'L' : 'R'] || g).add(kp);"],                          // ...and where the ropes are held
  ['js/kart.js', 'return { group, grab, wheels, update, dispose() { kid.dispose();', 'return { group, grab, wheels, kid, front, ropes, ends, flagPivot, update, dispose() { kid.dispose();'],
  ['js/sled.js', 'kid.pose(P);', 'o.act?.(P); kid.pose(P);'],
  ['js/bike.js', 'kid.pose(POSE);\n    if (sits) for', 'o.act?.(POSE); kid.pose(POSE);\n    if (sits) for'],                    // the same on a bicycle, where a hand may let go of the bars
  ['js/bike.js', '[1, POSE.gripR]]) {', '[1, POSE.gripR]]) { if (o.free?.[i]) continue;'],
  ['js/ski.js', 'kid.pose(POSE); [POSE', 'o.act?.(POSE); kid.pose(POSE); [POSE'],
  ['js/garage.js', 'scene, turntable,\n', 'scene, turntable, cans: [canA, canB, floorA, floorB],\n'],
];
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', hdr: 'application/octet-stream', glb: 'model/gltf-binary' };
function serve(port = 0) {
  const patched = {}; for (const [f, a, b] of HOOKS) { patched[f] ??= fs.readFileSync(path.join(ROOT, f), 'utf8'); if (patched[f].split(a).length !== 2) throw new Error(`the game has changed: ${f} no longer has exactly one “${a.trim()}” (see HOOKS)`); patched[f] = patched[f].replace(a, () => b); }
  const s = http.createServer((q, r) => {
    const f = path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/+/, ''), file = path.join(ROOT, f); if (!file.startsWith(ROOT + path.sep) || /(^|\/)\./.test(f)) { r.writeHead(403).end(); return; }
    r.setHeader('Content-Type', TYPES[f.split('.').pop()] || 'application/octet-stream'); r.setHeader('Cache-Control', 'no-store'); if (patched[f]) { r.end(patched[f]); return; }
    fs.createReadStream(file).on('error', () => r.writeHead(404).end()).pipe(r);
  });
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok(s)));
}

// ---------------------------------------------------------------- Chrome
async function puppeteer() { try { return (await import('puppeteer')).default; } catch { return (await import(pathToFileURL(path.join(execSync('npm root -g').toString().trim(), 'puppeteer/lib/puppeteer/puppeteer.js')).href)).default; } }
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
async function open(P, port, tag, scale, quiet) {
  const browser = await P.launch({ executablePath: CHROME, headless: 'new', protocolTimeout: 900000, args: ['--use-angle=metal', '--ignore-gpu-blocklist', `--window-size=${W},${H}`] });
  const page = await browser.newPage(); await page.setViewport({ width: W, height: H, deviceScaleFactor: scale });
  page.on('pageerror', e => console.log(`[${tag}] page error:`, e.message)); page.on('console', m => { if (m.type() === 'error' || /THREE|Error/.test(m.text())) console.log(`[${tag}]`, m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/trailer/film/index.html?film=${FILM}`); await page.waitForFunction(() => window.film?.ready, { timeout: 240000, polling: 200 }); await page.evaluate(() => { const c = document.querySelector('#cards'); c.width = innerWidth; c.height = innerHeight; }); return { browser, page };
}
/** Closes Chrome; now and then it goes without saying so, and is not waited for. */
const shut = async b => { await Promise.race([b.close().catch(() => {}), new Promise(r => setTimeout(r, 4000))]); b.process()?.kill('SIGKILL'); };
const run = (bin, a) => { const r = spawnSync(bin, a, { stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) throw new Error(bin + ' failed'); };
const pipe = a => { const p = spawn('ffmpeg', ['-loglevel', 'error', '-y', ...a], { stdio: ['pipe', 'inherit', 'inherit'] }); return { put: b => new Promise(ok => p.stdin.write(b) ? ok() : p.stdin.once('drain', ok)), end: () => { p.stdin.end(); return new Promise((ok, no) => p.on('close', c => c ? no(new Error('ffmpeg failed')) : ok())); } }; };
/** Draws a frame; again if it comes back black, as the first one after loading now and then does. */
const grab = (page, f) => page.evaluate(f => { for (let k = 0; ; k++) { film.frame(f); const j = film.jpeg(.95); if (j.length > 60000 || k > 2) return j; } }, f);

async function shots(mode) {
  const P = await puppeteer(), srv = await serve(), port = srv.address().port, out = path.join(WORK, mode === 'stills' ? 'stills' + KIND : path.basename(CLIPS)); if (mode === 'stills') fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const text = fs.readFileSync(path.join(HERE, 'film', FIRST ? 'shots.js' : FILM + '.js'), 'utf8'), pick = s => !ids.length || ids.some(i => s.id.startsWith(i)), t0 = Date.now(); let queue = null, total = 0, done = 0;
  await Promise.all(Array.from({ length: Math.max(1, JOBS) }, async (_, j) => {
    await new Promise(r => setTimeout(r, j * 1500)); const { browser, page } = await open(P, port, 'j' + j, mode === 'stills' ? 1 : DRAW);
    try {
      const list = await page.evaluate(() => film.shots); if (!queue) { queue = list.map((s, i) => ({ ...s, i, n: Math.round((s.b - s.a) * FPS) })).filter(pick); total = queue.reduce((p, s) => p + s.n, 0); queue.sort((a, b) => b.n - a.n); }
      for (let s; (s = queue.shift());) {
        const ts = Date.now(); await page.evaluate((i, r) => film.begin(i, r), s.i, FPS);
        if (mode === 'stills') { const at = Array.from({ length: AT }, (_, k) => Math.round(k / (AT - 1) * (s.n - 1))); for (let f = 0, k = 0; f < s.n; f++) if (at.includes(f)) fs.writeFileSync(path.join(out, `${s.id}-${'abcdefghijkl'[k++]}.jpg`), Buffer.from(await page.evaluate((f, t, lang) => { film.frame(f); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; const g = c.getContext('2d'); g.drawImage(document.querySelector('#c'), 0, 0, c.width, c.height); film.cards(t, lang); g.drawImage(document.querySelector('#cards'), 0, 0); return c.toDataURL('image/jpeg', .9).slice(23); }, f, s.a + f / FPS, LANG), 'base64')); else await page.evaluate(f => film.step(f), f); }
        else {
          const ff = pipe(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${WIDE}:${TALL}:flags=lanczos:in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv${FIRST && s.id.startsWith('25') ? ',hue=s=0,eq=contrast=1.22:brightness=0.02' : ''},setsar=1`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-pix_fmt', 'yuv444p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', path.join(out, s.id + '.mp4')]);
          for (let f = 0; f < s.n; f++) await ff.put(Buffer.from(await grab(page, f), 'base64')); await ff.end();
        }
        done += s.n; const el = (Date.now() - t0) / 1000; console.log(`${s.id.padEnd(14)} ${String(s.n).padStart(4)} frames ${((Date.now() - ts) / 1000).toFixed(0).padStart(4)} s   ${Math.round(100 * done / total)}% after ${el.toFixed(0)} s`);
      }
    } finally { await shut(browser); }
  }));
  srv.close();
  if (mode === 'stills') { const fl = fs.readdirSync(out).filter(f => /-[a-l]\.jpg$/.test(f) && (!ids.length || ids.some(i => f.startsWith(i)))).sort(); const cols = AT * (UP ? 3 : 1), N = cols * (UP ? 4 : 5); for (let k = 0; k * N < fl.length; k++) { const part = fl.slice(k * N, k * N + N), lst = path.join(out, 'list.txt'); fs.writeFileSync(lst, part.map(f => `file '${f}'\nduration 1\n`).join('')); run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', lst, '-vf', `scale=${Math.round(1920 / cols)}:-1,tile=${cols}x${Math.ceil(part.length / cols)}:padding=4`, '-frames:v', '1', '-q:v', '3', path.join(out, `sheet${k + 1}.jpg`)]); } }
}

async function cards() { // shared out among the Chromes, a stretch of the film each
  const P = await puppeteer(), srv = await serve(), all = Math.round(LONG * FPS), J = Math.max(1, JOBS), part = j => CARDS.replace('.mov', `-${j}.mov`);
  await Promise.all(Array.from({ length: J }, async (_, j) => {
    const { browser, page } = await open(P, srv.address().port, 'cards' + j, 1); await page.evaluate((w, h) => { const c = document.querySelector('#cards'); c.width = w; c.height = h; }, WIDE, TALL); const ff = pipe(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'qtrle', part(j)]);
    for (let f = Math.round(all * j / J); f < Math.round(all * (j + 1) / J); f++) await ff.put(Buffer.from(await page.evaluate((t, l) => { film.cards(t, l); return document.querySelector('#cards').toDataURL('image/png').slice(22); }, f / FPS, LANG), 'base64'));
    await ff.end(); await shut(browser);
  }));
  srv.close(); const txt = CARDS.replace('.mov', '.txt'), parts = Array.from({ length: J }, (_, j) => part(j)); fs.writeFileSync(txt, parts.map(f => `file '${f}'\n`).join(''));
  run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', txt, '-c', 'copy', CARDS]); for (const f of [txt, ...parts]) fs.rmSync(f); console.log(path.basename(CARDS));
}

function film() {
  const list = fs.readdirSync(CLIPS).filter(f => f.endsWith('.mp4')).sort(), txt = path.join(CLIPS, 'list.txt'); fs.writeFileSync(txt, list.map(f => `file '${f}'\n`).join(''));
  const out = OUT || path.join(WORK, `${NAME}-${LANG}${KIND}.mp4`), part = path.join(path.dirname(out), 'part-' + path.basename(out)), sound = SILENT ? [] : ['-i', path.join(WORK, 'sound.wav')], audio = SILENT ? [] : ['-map', '2:a', '-c:a', 'aac', '-b:a', '256k'];
  run('ffmpeg', ['-loglevel', 'error', ...(process.stdout.isTTY ? ['-stats'] : []), '-y', '-f', 'concat', '-i', txt, '-i', CARDS, ...sound, '-filter_complex', '[1:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva444p[c];[0:v][c]overlay=format=yuv444,format=' + (CODEC === 'hevc' ? 'yuv420p10le' : 'yuv420p') + '[v]', '-map', '[v]', ...audio, ...(CODEC === 'hevc' ? ['-c:v', 'libx265', '-pix_fmt', 'yuv420p10le', '-tag:v', 'hvc1', '-x265-params', 'log-level=error'] : ['-c:v', 'libx264']), '-preset', PRESET, '-crf', CRF, '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-t', String(LONG), part]); fs.renameSync(part, out); console.log(path.basename(out));
}

fs.mkdirSync(WORK, { recursive: true });
if (cmd === 'stills' || cmd === 'render') await shots(cmd); else if (cmd === 'cards') await cards(); else if (cmd === 'film') film(); else if (cmd !== 'serve') help();
if (cmd !== 'serve') process.exit(0);
if (cmd === 'serve') { const s = await serve(8010); console.log(`http://127.0.0.1:${s.address().port}/trailer/film/index.html?t=43.5`); }
function help() { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 15).join('\n')); }
