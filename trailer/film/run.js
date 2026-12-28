// Runs a film: puts each shot's scene together, draws it frame by frame for ../make.mjs, and clears it away. Shared by the films
// (shots.js, winter.js), which call start() with their shots and the function that draws their words.
import { U, clock, seed, loadGame, hill, cam, fx, renderFrame, gaps, trails } from './stage.js';
import { canvas, resize } from '../../js/render.js';

let props = [], SHOTS = [], drawCards = null; // props: what this shot has put into a scene, taken out again after it
export const add = (scene, ...list) => { for (const o of list) { const q = o.m?.group || o; scene.add(q); props.push([scene, q]); } };
export const undo = []; // things to put back after the shot

let cur = null, fps = 60;
export const film = {
  shots: [], ready: false,
  begin(i, rate = 60) {
    this.end(); fps = rate; const S = SHOTS[i]; seed(100 + i); fx.clear(); trails.clear(); U.uTime.value = clock.a = S.a; cur = { S, frame: null }; cur.frame = S.set();
    const warm = Math.round((S.warm ?? .8) * 60); for (let w = warm; w > 0; w--) cur.frame(-w / 60, 1 / 60);
  },
  /** Draws frame f of the shot. */
  frame(f) {
    const dt = 1 / fps, t = f / fps; U.uTime.value = cur.S.a + t; const r = cur.frame(t, f ? dt : 1e-4);
    const W = worldOf(r.scene); if (W) { W.W.update(cam, r.focus, U.uTime.value); W.city.position.y += W.cityUp; } if (f === 0) renderFrame(r.scene, cam, r.post); // (the first picture twice: shaders, shadows)
    renderFrame(r.scene, cam, r.post);
  },
  step(f) { U.uTime.value = cur.S.a + f / fps; cur.frame(f / fps, f ? 1 / fps : 1e-4); },
  end() { for (const [s, o] of props) s.remove(o); props = []; for (const u of undo.splice(0)) u(); cur = null; },
  jpeg: q => canvas.toDataURL('image/jpeg', q).slice(23), cards: (t, lang) => drawCards(document.querySelector('#cards').getContext('2d'), t, lang),
};
let active = null; const seen = new Map();
function worldOf(scene) { if (!seen.size || !seen.has(scene)) seen.set(scene, [...worldList()].find(H => H.W.scene === scene) || null); const H = seen.get(scene); if (H !== active) { active = H; H?.W.activate(); } return H; }
function* worldList() { yield* hill.all(); }

export async function start(shots, cards) {
  SHOTS = shots; drawCards = cards; film.shots = SHOTS.map(({ id, a, b }) => ({ id, a, b }));
  await loadGame(); resize(); await Promise.all(['500', '700'].map(w => document.fonts.load(`${w} 40px Oswald`, 'AĪŠŅž Ришта')));
  film.ready = true; window.film = film; film.props = () => props; film.gaps = gaps;
  const at = new URLSearchParams(location.search).get('t'); if (at != null) { const i = SHOTS.findIndex(s => +at < s.b); film.begin(i); film.frame(0); for (let f = 1; f <= (at - SHOTS[i].a) * 60; f++) film.frame(f); film.cards(+at, 'en'); }
}
