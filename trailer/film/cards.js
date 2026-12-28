// The words, drawn over the film in the game's own type. drawCards(g, t, lang) draws whatever stands at t. The page is 1080 high and as wide
// as the frame's shape makes it (1920 for 16:9); for a frame about as tall as it is wide, or taller, it is 1080 wide and laid out anew.
let W = 1920, H = 1080, TALL = false; // the page
const RED = '#c8102e', INK = '#141414', PAPER = '#f3eee0', EASE = u => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
export const WORDS = {
  en: { riga: 'Rīga, 1986.', no: ['No engine.', 'No gears.', 'No brakes.'], made: 'Plywood. Bearings. Rope.', paint: 'And whatever paint there is.', who: [['Iron Andris', "Last summer's champion."], ['Lightning', 'Tiny kart, huge nerve.'], ['The Professor', 'Measured his axle twice.'], ['And you.', '']],
    feet: 'Brakes: your feet.', won: 'Who won?', tag: ['Build it.', 'Paint it.', 'Race it.'], play: 'Play it free in your browser' },
  lv: { riga: 'Rīga, 1986.', no: ['Bez motora.', 'Bez ātrumiem.', 'Bez bremzēm.'], made: 'Finieris. Gultņi. Virve.', paint: 'Un krāsa, kāda nu ir.', who: [['Dzelzs Andris', 'Pagājušās vasaras čempions.'], ['Zibens', 'Mazs ratiņš, liela drosme.'], ['Profesors', 'Asi nomērīja divreiz.'], ['Un tu.', '']],
    feet: 'Bremzes: paša kājas.', won: 'Kurš uzvarēja?', tag: ['Uzbūvē.', 'Nokrāso.', 'Brauc.'], play: 'Spēlē bez maksas pārlūkā' },
  ru: { riga: 'Рига, 1986.', no: ['Без мотора.', 'Без передач.', 'Без тормозов.'], made: 'Фанера. Подшипники. Верёвка.', paint: 'И краска, какая есть.', who: [['Железный Андрис', 'Чемпион прошлого лета.'], ['Молния', 'Тележка маленькая, смелость большая.'], ['Профессор', 'Ось измерил дважды.'], ['И ты.', '']],
    feet: 'Тормоза: свои ноги.', won: 'Кто победил?', tag: ['Собери.', 'Покрась.', 'Гони.'], play: 'Играй бесплатно в браузере' },
};
const NUM = [['1', '#121212', '#d4a32a'], ['11', '#1f4fbf', '#ffd400'], ['3', '#0c7c7a', '#b9bec4'], ['7', '#c8102e', '#ffffff']];

const font = (g, px, w = 700) => { g.font = `${w} ${px}px Oswald, "Arial Narrow", sans-serif`; };
function text(g, s, x, y, px, { w = 700, col = '#fff', align = 'left', space = 0, alpha = 1, shadow = .55 } = {}) {
  g.save(); g.globalAlpha *= alpha; font(g, px, w); g.textAlign = align; g.textBaseline = 'alphabetic'; g.letterSpacing = space + 'px'; g.fillStyle = col; g.shadowColor = `rgba(0,0,0,${shadow})`; g.shadowBlur = px * .28; g.shadowOffsetY = px * .03; g.fillText(s, x, y); g.restore();
}
const width = (g, s, px, w = 700, space = 0) => { g.save(); font(g, px, w); g.letterSpacing = space + 'px'; const v = g.measureText(s).width; g.restore(); return v; };

/** A card that comes in on its beat and goes: draw(u, alpha), u is seconds since a. */
const show = (g, t, a, b, draw, { quick = .12, out = .2 } = {}) => { if (t < a - 1e-4 || t >= b) return; const u = t - a; g.save(); g.globalAlpha = Math.min(1, (u + .02) / quick) * Math.min(1, (b - t) / out); draw(u); g.restore(); };
/** Breaks s into as few lines as fit in `max`, all about as long. */
const wrap = (g, s, px, max, w = 700) => { const all = s.split(' '), fits = m => { const l = ['']; for (const q of all) { const n = (l.at(-1) + ' ' + q).trim(); if (l.at(-1) && width(g, n, px, w) > m) l.push(q); else l[l.length - 1] = n; } return l; }; let best = fits(max); for (let m = max; m > 100; m -= 20) { const l = fits(m); if (l.length > best.length || l.some(q => width(g, q, px, w) > max)) break; best = l; } return best; };
/** The largest size up to px at which s is no wider than max. */
const fit = (g, s, px, max, w = 700, space = 0) => Math.min(px, px * max / width(g, s, px, w, space));
/** How far up the words at the foot stand: in a tall frame clear of what the phone's apps lay over it. */
const foot = () => TALL ? H - Math.max(150, H * .19) : 962;
/** A place or a line of story: lower left, a red rule before it that is drawn as the words come in. */
const line = (g, t, a, b, s, px = 74) => show(g, t, a, b, u => { const e = EASE(u / .35), x = TALL ? 80 : 120, y = foot(), l = TALL ? wrap(g, s, px, W - x - 36 - 120) : [s], dy = px * 1.2, y0 = y - dy * (l.length - 1); g.fillStyle = RED; g.fillRect(x, y0 - px * .92, 9, (px * 1.12 + y - y0) * e); l.forEach((s, i) => text(g, s, x + 36 - 26 * (1 - e), y0 + dy * i, px)); }, { quick: .2, out: .25 });
/** Slapped down in the middle, a little too big at first. */
const slap = (g, t, a, b, s, px, y = 600, o = {}) => show(g, t, a, b, u => { const k = 1 + .22 * (1 - EASE(u / .13)); g.translate(o.x ?? W / 2, y); g.scale(k, k); if (o.tilt) g.rotate(o.tilt); text(g, s, 0, px * .36, px, { align: 'center', shadow: .7, ...o }); }, { quick: .05, out: o.out ?? .12 });
const disc = (g, x, y, r, [n, a, b], turn = 0) => { g.save(); g.translate(x, y); g.rotate(turn); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 24; g.fillStyle = b; g.beginPath(); g.arc(0, 0, r * 1.16, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = a; g.beginPath(); g.arc(0, 0, r * 1.09, 0, 7); g.fill(); g.fillStyle = PAPER; g.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40 * 6.283, e = r * (1 + Math.sin(i * 2.4) * .012); g.lineTo(Math.cos(q) * e, Math.sin(q) * e); } g.fill(); g.fillStyle = INK; g.font = `900 ${r * 1.3}px Impact, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, r * .06); g.restore(); };

/** A clean page of the frame's shape. */
export function page(g) { const cw = g.canvas.width, ch = g.canvas.height; TALL = cw / ch < 1.2; W = TALL ? 1080 : 1080 * cw / ch; H = TALL ? 1080 * ch / cw : 1080; g.setTransform(cw / W, 0, 0, cw / W, 0, 0); g.clearRect(0, 0, W, H); return { W, H, TALL, black: a => { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, W, H); } }; }
export { EASE, RED, text, width, show, wrap, fit, foot, line, slap, disc };

export function drawCards(g, t, lang = 'en') {
  const L = WORDS[lang], { black } = page(g);
  if (t < .35) black(1 - t / .35);
  show(g, t, 5, 7.5, u => { const e = EASE(u / 1.2); text(g, L.riga, W / 2, TALL ? H * .4 : 565, 128, { align: 'center', space: 4 + 5 * e, shadow: .45 }); }, { quick: .7, out: .5 });
  L.no.forEach((s, i) => line(g, t, 10 + i * 2, 11.92 + i * 2, s, 92));
  line(g, t, 16.5, 19.9, L.made, 82); line(g, t, 20, 23.4, L.paint, 82);
  L.who.forEach(([name, sub], i) => show(g, t, 24 + i * 2, 26 + i * 2, u => { // the number slaps on, the name slides out from behind it
    const k = 1 + .5 * (1 - EASE(u / .12)), e = EASE((u - .06) / .22), Y = TALL ? foot() - 40 : 880, X = TALL ? 150 : 215, y = Y - (sub ? 20 : 0), x = X + 115, max = W - x - 80, px = TALL ? fit(g, name.toUpperCase(), 112, max) : 112, ps = TALL && sub ? fit(g, sub, 46, max, 500) : 46;
    g.save(); g.globalAlpha *= Math.max(0, e); const w = Math.max(width(g, name.toUpperCase(), px), sub ? width(g, sub, ps, 500) : 0); g.fillStyle = 'rgba(16,13,11,.62)'; g.beginPath(); const h = sub ? 204 : 160, yy = Y - h / 2; g.roundRect(X - 5, yy, (w + 200) * e, h, 14); g.fill(); g.beginPath(); g.rect(X - 5, yy - 20, (w + 200) * e, h + 40); g.clip();
    text(g, name.toUpperCase(), x + 20, y + (sub ? 20 : 40), px, { shadow: 0 }); if (sub) text(g, sub, x + 22, y + 86, ps, { w: 500, col: '#e9dfca', shadow: 0 }); g.restore();
    disc(g, X, Y, 98 * k, NUM[i], -.12 + .25 * (1 - EASE(u / .16)));
  }, { quick: .04, out: .06 }));
  ['3', '2', '1'].forEach((n, i) => show(g, t, 34 + i, 34.9 + i - (i === 2 ? .1 : 0), u => { const k = 1 + .35 * (1 - EASE(u / .14)); g.translate(TALL ? W / 2 : W - 230, TALL ? H * .8 : 250); g.scale(k, k); disc(g, 0, 0, 104, [n, RED, '#fff'], -.08); }, { quick: .04, out: .3 }));
  if (t >= 37 && t < 38.35) { const u = t - 37, k = 1 + (TALL ? .2 : .55) * (1 - EASE(u / .16)) + u * .05; show(g, t, 37, 38.35, () => { g.translate(W / 2, TALL ? H * .45 : 560); g.scale(k, k); g.rotate(-.045); const px = TALL ? fit(g, 'AIZIET!', 430, 900) : 430; text(g, 'AIZIET!', 0, TALL ? px * .35 : 150, px, { align: 'center', shadow: .8 }); }, { quick: .04, out: .3 }); if (u < .1) { g.fillStyle = `rgba(255,255,255,${.5 * (1 - u / .1)})`; g.fillRect(0, 0, W, H); } }
  line(g, t, 43.375, 45.8, 'Arkādijas parks.'); line(g, t, 53.5, 56.5, 'Mežaparks.'); line(g, t, 67.1, 68.45, L.feet, 84); line(g, t, 70.375, 72.8, 'Bastejkalns.');
  if (t >= 80.5 && t < 80.62) { g.fillStyle = `rgba(255,255,255,${.95 * (1 - (t - 80.5) / .12)})`; g.fillRect(0, 0, W, H); } // the photographer's flash
  slap(g, t, 81.25, 82, L.won, TALL ? fit(g, L.won, 190, 860) : 190, TALL ? H * .24 : 250, { out: .02 });
  show(g, t, 82.25, 85.95, u => { const e = EASE(u / .5), a = 'RIGA ', b = 'DOWNHILL', sp = 6; g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, H); g.translate(0, 24 * (1 - e));
    if (TALL) { const y = H * .15; [['RIGA', '#fff'], [b, '#e3203f']].forEach(([s, col], i) => text(g, s, W / 2 + sp / 2, y + 100 + i * 220, fit(g, b, 236, 930, 700, sp), { align: 'center', space: sp, col, shadow: .6 })); }
    else { const px = 220, wa = width(g, a, px, 700, sp), wb = width(g, b, px, 700, sp), x = W / 2 - (wa + wb) / 2; text(g, a, x, 330, px, { space: sp, shadow: .6 }); text(g, b, x + wa, 330, px, { space: sp, col: '#e3203f', shadow: .6 }); }
    const gap = TALL ? 34 : 46, all = p => L.tag.reduce((q, s) => q + width(g, s, p, 500), 0) + gap * 2, px = TALL ? Math.min(66, 66 * (900 - gap * 2) / (all(66) - gap * 2)) : 66; let q = W / 2 - all(px) / 2; for (const [i, s] of L.tag.entries()) { text(g, s, q, TALL ? H * .15 + 440 : 434, px, { w: 500, alpha: EASE((u - .75 - i * .5) / .25), shadow: .7 }); q += width(g, s, px, 500) + gap; } }, { quick: .4, out: .35 });
  show(g, t, 87, 91.6, u => { const l = TALL ? wrap(g, L.play, 100, 860) : [L.play], y = TALL ? H * .13 + 90 : 122, y1 = y + (l.length - 1) * 118; l.forEach((s, i) => text(g, s, W / 2, y + i * 118, TALL ? 100 : 92, { align: 'center', w: 700, shadow: .6 })); const s = 'rioffe.github.io/riga-downhill', px = 56, w = width(g, s, px, 500, 1); g.globalAlpha *= EASE((u - .5) / .4); g.fillStyle = RED; g.beginPath(); g.roundRect(W / 2 - w / 2 - 34, y1 + 42, w + 68, 88, 10); g.fill(); text(g, s, W / 2, y1 + 105, px, { align: 'center', w: 500, space: 1, shadow: 0 }); }, { quick: .5, out: .4 });
  if (t > 90.9) black(Math.min(1, (t - 90.9) / .95));
}
