// The words of the winter film, set as in cards.js.
import { page, EASE, RED, text, width, show, wrap, fit, foot, line, slap, disc } from './cards.js';
export const WORDS = {
  en: { riga: 'Rīga, 31 December 1986.', who: [['Lightning', 'Tiny sled, huge nerve.'], ['Fox', 'Knows every bump under the snow.'], ['Līga', 'Waves. Then wins.'], ['And you.', '']], no: 'No engine. No wheels.', steer: 'Lean. Dig in a heel.', hold: 'And hold on to the rope.', won: 'All of them.', eve: 'Same evening.', year: 'Laimīgu Jauno gadu!', happy: 'Happy New Year!', tag: 'Now with snow.', play: 'Play it free in your browser' },
  lv: { riga: 'Rīga, 1986. gada 31. decembris.', who: [['Zibens', 'Mazas ragavas, liela drosme.'], ['Lapsa', 'Zina katru kupenu.'], ['Līga', 'Pamāj. Tad uzvar.'], ['Un tu.', '']], no: 'Bez motora. Bez riteņiem.', steer: 'Sveries. Papēdi sniegā.', hold: 'Un turies pie virves.', won: 'Visas.', eve: 'Tovakar.', year: 'Laimīgu Jauno gadu!', happy: '', tag: 'Tagad ar sniegu.', play: 'Spēlē bez maksas pārlūkā' },
  ru: { riga: 'Рига, 31 декабря 1986.', who: [['Молния', 'Санки маленькие, смелость большая.'], ['Лиса', 'Знает каждую кочку под снегом.'], ['Лига', 'Помашет. И обгонит.'], ['И ты.', '']], no: 'Без мотора. Без колёс.', steer: 'Наклон. Пятку в снег.', hold: 'И держись за верёвку.', won: 'Все сразу.', eve: 'Тем же вечером.', year: 'Laimīgu Jauno gadu!', happy: 'С Новым годом!', tag: 'Теперь со снегом.', play: 'Играй бесплатно в браузере' },
};
const NUM = [['11', '#1f4fbf', '#ffd400'], ['5', '#1d2b4f', '#ff7a1a'], ['14', '#1f7a5a', '#f0e6cf'], ['7', '#c8102e', '#ffffff']];
export function drawWinterCards(g, t, lang = 'en') {
  const L = WORDS[lang], { W, H, TALL, black } = page(g); if (t < .4) black(1 - t / .4);
  show(g, t, .7, 3.05, u => { const px = TALL ? 0 : 96; if (TALL) { const l = L.riga.split(/(?<=,) /), q = Math.min(...l.map(s => fit(g, s, 118, 920))); l.forEach((s, i) => text(g, s, W / 2, H * .3 + i * 140, i ? q : 150, { align: 'center' })); } else text(g, L.riga, W / 2, 330, px, { align: 'center', space: 2 + 3 * EASE(u / 1.2), shadow: .6 }); }, { quick: .5, out: .3 });
  L.who.forEach(([name, sub], i) => show(g, t, 3.2 + i * 1.6, 4.8 + i * 1.6, u => {
    const k = 1 + .5 * (1 - EASE(u / .12)), e = EASE((u - .05) / .2), N = name.toUpperCase(), Y = TALL ? foot() - 40 : 880, X = TALL ? 150 : 215, x = X + 135, px = fit(g, N, 100, W - x - 80), ps = sub ? fit(g, sub, 46, W - x - 80, 500) : 46, w = Math.max(width(g, N, px), sub ? width(g, sub, ps, 500) : 0), h = sub ? 216 : 160;
    g.save(); g.globalAlpha *= Math.max(0, e); g.fillStyle = 'rgba(18,30,48,.72)'; g.beginPath(); g.roundRect(X - 5, Y - h / 2, (w + 200) * e, h, 14); g.fill(); g.clip(); text(g, N, x, Y + (sub ? 12 : 40), px, { shadow: 0 }); if (sub) text(g, sub, x + 2, Y + 74, ps, { w: 500, col: '#dbe7f5', shadow: 0 }); g.restore(); disc(g, X, Y, 98 * k, NUM[i], -.12);
  }, { quick: .04, out: .06 }));
  ['3', '2', '1'].forEach((n, i) => show(g, t, 9.6 + i * .8, 10.36 + i * .8, u => { const k = 1 + .35 * (1 - EASE(u / .14)); g.translate(TALL ? W / 2 : W - 230, TALL ? H * .8 : 250); g.scale(k, k); disc(g, 0, 0, 104, [n, RED, '#fff'], -.08); }, { quick: .04, out: .2 }));
  slap(g, t, 12, 13.3, 'AIZIET!', TALL ? fit(g, 'AIZIET!', 430, 900) : W / H > 2 ? 300 : 400, TALL ? H * .74 : W / H > 2 ? 360 : 420, { tilt: -.045, shadow: .8, out: .3, x: W / H > 2 ? W * .175 : W / 2 });
  line(g, t, 17.7, 20.6, L.no, 84); line(g, t, 20.9, 23.8, L.steer, 92); line(g, t, 24.1, 27, L.hold, 84); line(g, t, 27.4, 30.2, 'Mežaparks.'); line(g, t, 33.8, 36.5, 'Bastejkalns.');
  slap(g, t, 40.15, 41.6, L.won, TALL ? fit(g, L.won, 200, 860) : 190, TALL ? H * .2 : W / H > 2 ? 165 : 210, { shadow: .75, out: .1 });
  if (t > 41.35 && t < 42.2) black(t < 41.6 ? (t - 41.35) / .25 : 1 - (t - 41.6) / .6); line(g, t, 42.6, 45.6, L.eve, 80);
  show(g, t, 51.3, 54.3, u => { const px = fit(g, L.year, TALL ? 150 : 170, W - 160), e = EASE(u / .5); text(g, L.year, W / 2, (TALL ? H * .2 : W / H > 2 ? 175 : 215) + 20 * (1 - e), px, { align: 'center', space: 2, shadow: .8 }); if (L.happy) text(g, L.happy, W / 2, (TALL ? H * .2 : W / H > 2 ? 175 : 215) + 76, 56, { align: 'center', w: 500, alpha: EASE((u - .5) / .4), col: '#ffe2ae', shadow: .8 }); }, { quick: .15, out: .25 });
  show(g, t, 54.4, 59.5, u => { const e = EASE(u / .4), sp = 6, a = 'RIGA ', b = 'DOWNHILL'; g.translate(0, 20 * (1 - e));
    if (TALL) ['RIGA', b].forEach((s, i) => text(g, s, W / 2, H * .14 + 60 + i * 210, fit(g, b, 230, 930, 700, sp), { align: 'center', space: sp, col: i ? '#ff3b55' : '#fff', shadow: .8 }));
    else { const px = 200, wa = width(g, a, px, 700, sp), x = W / 2 - (wa + width(g, b, px, 700, sp)) / 2; text(g, a, x, 225, px, { space: sp, shadow: .8 }); text(g, b, x + wa, 225, px, { space: sp, col: '#ff3b55', shadow: .8 }); }
    const y = TALL ? H * .14 + 370 : 300; text(g, L.tag, W / 2, y, 62, { align: 'center', w: 500, alpha: EASE((u - .5) / .3), shadow: .8 }); const s = 'rioffe.github.io/riga-downhill', px = 50, w = width(g, s, px, 500, 1), q = TALL ? H * .8 : 1006, a_ = EASE((u - 1.4) / .4); g.globalAlpha *= a_;
    const wp = TALL ? 0 : width(g, L.play, 54) + 36, x0 = W / 2 - (wp + w + 52) / 2, y0 = TALL ? q + 85 : q; if (TALL) text(g, L.play, W / 2, q, fit(g, L.play, 74, 900), { align: 'center', shadow: .8 }); else text(g, L.play, x0, q, 54, { shadow: .9 });
    g.fillStyle = RED; g.beginPath(); g.roundRect(x0 + wp, y0 - 57, w + 52, 78, 10); g.fill(); text(g, s, x0 + wp + 26, y0, px, { w: 500, space: 1, shadow: 0 }); }, { quick: .3, out: .3 });
  if (t > 59) black(Math.min(1, (t - 59) / .9));
}
