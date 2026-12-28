// The words of the bicycle film and of the ski film, set as in cards.js.
import { page, EASE, RED, text, width, show, fit, foot, line, slap, disc } from './cards.js';
export const WORDS = {
  bike: {
    en: { riga: 'Rīga, summer 1986.', a: ['The Orlyonok.', 'Any colour you can find.'], b: ['The Lastochka.', 'The same, for girls. Just as fast.'], who: [['Lightning', 'Small bicycle, huge nerve.'], ['Iron Andris', "Last summer's champion."], ['Fox', 'Knows every crack in the path.'], ['And you.', '']], l: ['One gear. Two legs.', 'Nobody pushes you up a hill.', 'Down is free.', 'Ding, ding.'], home: 'Home before dark.', tag: 'Now with pedals.', play: 'Play it free in your browser' },
    lv: { riga: 'Rīga, 1986. gada vasara.', a: ['Orļonok.', 'Jebkurā krāsā, kādu vari dabūt.'], b: ['Lastočka.', 'Tas pats meitenēm. Tikpat ātrs.'], who: [['Zibens', 'Mazs ritenis, liela drosme.'], ['Dzelzs Andris', 'Pagājušās vasaras čempions.'], ['Lapsa', 'Zina katru plaisu celiņā.'], ['Un tu.', '']], l: ['Viens ātrums. Divas kājas.', 'Kalnā neviens nestumj.', 'Lejup par brīvu.', 'Dzin, dzin.'], home: 'Mājās pirms tumsas.', tag: 'Tagad ar pedāļiem.', play: 'Spēlē bez maksas pārlūkā' },
    ru: { riga: 'Рига, лето 1986.', a: ['Орлёнок.', 'Любого цвета, какой найдёшь.'], b: ['Ласточка.', 'То же для девочек. И такая же быстрая.'], who: [['Молния', 'Велосипед маленький, смелость большая.'], ['Железный Андрис', 'Чемпион прошлого лета.'], ['Лиса', 'Знает каждую трещину на дорожке.'], ['И ты.', '']], l: ['Одна передача. Две ноги.', 'В гору никто не толкает.', 'Вниз бесплатно.', 'Дзинь, дзинь.'], home: 'Домой до темноты.', tag: 'Теперь с педалями.', play: 'Играй бесплатно в браузере' },
  },
  ski: {
    en: { riga: 'Rīga, winter 1986.', l: ['Birch.', 'Bamboo.', 'And wax from a tin.', 'Left, right, left, right.', 'No lift. Just you.', 'Down is free.'], who: [['Lightning', 'Short skis, huge nerve.'], ['The Professor', 'Has a theory about wax.'], ['Līga', 'Waves. Then wins.'], ['And you.', '']], home: 'There is tea at home.', tag: 'Now on skis.', play: 'Play it free in your browser' },
    lv: { riga: 'Rīga, 1986. gada ziema.', l: ['Bērzs.', 'Bambuss.', 'Un smēre no bundžiņas.', 'Kreisā, labā, kreisā, labā.', 'Pacēlāja nav. Tikai tu.', 'Lejup par brīvu.'], who: [['Zibens', 'Īsas slēpes, liela drosme.'], ['Profesors', 'Viņam ir teorija par smēri.'], ['Līga', 'Pamāj. Tad uzvar.'], ['Un tu.', '']], home: 'Mājās gaida tēja.', tag: 'Tagad uz slēpēm.', play: 'Spēlē bez maksas pārlūkā' },
    ru: { riga: 'Рига, зима 1986.', l: ['Берёза.', 'Бамбук.', 'И мазь из баночки.', 'Левой, правой, левой, правой.', 'Подъёмника нет. Есть ты.', 'Вниз бесплатно.'], who: [['Молния', 'Лыжи короткие, смелость большая.'], ['Профессор', 'У него теория про мазь.'], ['Лига', 'Помашет. И обгонит.'], ['И ты.', '']], home: 'Дома ждёт чай.', tag: 'Теперь на лыжах.', play: 'Играй бесплатно в браузере' },
  },
};
const E11 = ['11', '#1f4fbf', '#ffd400'], Y7 = ['7', '#c8102e', '#ffffff'], NUM = { bike: [E11, ['1', '#121212', '#d4a32a'], ['5', '#1d2b4f', '#ff7a1a'], Y7], ski: [E11, ['3', '#0c7c7a', '#b9bec4'], ['14', '#1f7a5a', '#f0e6cf'], Y7] };
/** What both have: the place and year, four names, three-two-one, the place names, the title. o says when. */
function common(g, t, L, num, o) {
  const { W, H, TALL, black } = page(g), wide = W / H > 2; if (t < .4) black(1 - t / .4);
  show(g, t, o.riga[0], o.riga[1], u => text(g, L.riga, W / 2, TALL ? H * .3 : 300, fit(g, L.riga, 100, 940), { align: 'center', space: 2 + 3 * EASE(u / 1.2), shadow: .7 }), { quick: .5, out: .3 });
  L.who.forEach(([name, sub], i) => show(g, t, o.who + i * o.each, o.who + (i + 1) * o.each, u => {
    const k = 1 + .5 * (1 - EASE(u / .12)), e = EASE((u - .05) / .2), N = name.toUpperCase(), Y = TALL ? foot() - 40 : 880, X = TALL ? 150 : 215, x = X + 135, px = fit(g, N, 100, W - x - 80), ps = sub ? fit(g, sub, 46, W - x - 80, 500) : 46, w = Math.max(width(g, N, px), sub ? width(g, sub, ps, 500) : 0), h = sub ? 216 : 160;
    g.save(); g.globalAlpha *= Math.max(0, e); g.fillStyle = o.plate; g.beginPath(); g.roundRect(X - 5, Y - h / 2, (w + 200) * e, h, 14); g.fill(); g.clip(); text(g, N, x, Y + (sub ? 12 : 40), px, { shadow: 0 }); if (sub) text(g, sub, x + 2, Y + 74, ps, { w: 500, col: '#eee6d6', shadow: 0 }); g.restore(); disc(g, X, Y, 98 * k, num[i], -.12);
  }, { quick: .04, out: .06 }));
  ['3', '2', '1'].forEach((n, i) => show(g, t, o.count + i * o.tick, o.count + (i + 1) * o.tick - .05, u => { const k = 1 + .35 * (1 - EASE(u / .14)); g.translate(TALL ? W / 2 : W - 230, TALL ? H * .8 : 250); g.scale(k, k); disc(g, 0, 0, 104, [n, RED, '#fff'], -.08); }, { quick: .04, out: .2 }));
  const go = o.count + 3 * o.tick; slap(g, t, go, go + 1.3, 'AIZIET!', TALL ? fit(g, 'AIZIET!', 430, 900) : wide ? 300 : 380, TALL ? H * .74 : wide ? 360 : 400, { tilt: -.045, shadow: .8, out: .3, x: wide ? W * .175 : W / 2 });
  for (const [a, b, s, px] of o.lines) line(g, t, a, b, s, px || 84);
  show(g, t, o.title, o.end - .5, u => { const e = EASE(u / .4), sp = 6, a = 'RIGA ', b = 'DOWNHILL'; g.translate(0, 20 * (1 - e));
    if (TALL) ['RIGA', b].forEach((s, i) => text(g, s, W / 2, H * .14 + 60 + i * 210, fit(g, b, 230, 930, 700, sp), { align: 'center', space: sp, col: i ? '#ff3b55' : '#fff', shadow: .8 }));
    else { const px = 200, wa = width(g, a, px, 700, sp), x = W / 2 - (wa + width(g, b, px, 700, sp)) / 2; text(g, a, x, 235, px, { space: sp, shadow: .8 }); text(g, b, x + wa, 235, px, { space: sp, col: '#ff3b55', shadow: .8 }); }
    const y = TALL ? H * .14 + 370 : 320; text(g, L.tag, W / 2, y, 66, { align: 'center', w: 500, alpha: EASE((u - .6) / .3), shadow: .8 }); const s = 'rioffe.github.io/riga-downhill', px = 50, w = width(g, s, px, 500, 1), q = TALL ? H * .8 : 1006; g.globalAlpha *= EASE((u - 1.8) / .4);
    const wp = TALL ? 0 : width(g, L.play, 54) + 36, x0 = W / 2 - (wp + w + 52) / 2, y0 = TALL ? q + 85 : q; if (TALL) text(g, L.play, W / 2, q, fit(g, L.play, 74, 900), { align: 'center', shadow: .8 }); else text(g, L.play, x0, q, 54, { shadow: .9 });
    g.fillStyle = RED; g.beginPath(); g.roundRect(x0 + wp, y0 - 57, w + 52, 78, 10); g.fill(); text(g, s, x0 + wp + 26, y0, px, { w: 500, space: 1, shadow: 0 }); }, { quick: .3, out: .35 });
  if (t > o.end - 1) black(Math.min(1, (t - o.end + 1) / .9)); return { W, H, TALL, black };
}
export function drawBikeCards(g, t, lang = 'en') {
  const L = WORDS.bike[lang]; const { W, H, TALL } = common(g, t, L, NUM.bike, { riga: [3.2, 5.8], who: 12, each: 1.5, count: 18, tick: 1.5, title: 83.2, end: 90, plate: 'rgba(16,13,11,.62)',
    lines: [[25.8, 28.4, 'Arkādijas parks.'], [33.3, 35.8, L.l[0]], [36.3, 38.7, 'Mežaparks.'], [42.3, 44.8, L.l[1]], [48.3, 50.7, L.l[2]], [55.2, 56.8, L.l[3]], [60.3, 62.7, 'Bastejkalns.'], [78.5, 81.8, L.home]] });
  [[6.1, 8.9, L.a], [9.1, 11.9, L.b]].forEach(([a, b, [n, s]]) => show(g, t, a, b, u => { const e = EASE(u / .3), x = TALL ? 80 : 120, y = foot() - 60; g.fillStyle = RED; g.fillRect(x, y - 92, 9, 170 * e); text(g, n, x + 36 - 26 * (1 - e), y, fit(g, n, 104, W - x - 120)); text(g, s, x + 38, y + 68, fit(g, s, 50, W - x - 120, 500), { w: 500, alpha: EASE((u - .35) / .3) }); }, { quick: .15, out: .15 }));
}
export function drawSkiCards(g, t, lang = 'en') {
  const L = WORDS.ski[lang]; common(g, t, L, NUM.ski, { riga: [1.2, 4.6], who: 12, each: 1.2, count: 16.8, tick: 1.2, title: 82.8, end: 91.2, plate: 'rgba(18,30,48,.72)',
    lines: [[5, 7, L.l[0], 92], [7.4, 9.4, L.l[1], 92], [9.8, 11.8, L.l[2], 92], [24.3, 28.4, L.l[3]], [33.9, 37.4, 'Mežaparks.'], [43.5, 47.4, L.l[4]], [53, 55, L.l[5]], [62.7, 65.8, 'Bastejkalns.'], [77.2, 80.8, L.home]] });
}
