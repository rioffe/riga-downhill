// Headless check of the words: all three languages have the same ones, none is empty, and everything the game asks for by id is there.
import fs from 'node:fs';
import { WORDS, choose } from '../js/lang.js';
import { WHEELBASE, BEARINGS, BALLAST, RUNNERS, HILLS } from '../js/sim.js';
const bad = [], flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, v]]);
const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), en = new Map(flat(WORDS.en));
for (const [l, words] of Object.entries(WORDS)) {
  const has = new Map(flat(words));
  for (const [k, v] of en) { if (!has.get(k)) bad.push(`${l}: no ${k}`); else if (v.includes('{n}') !== has.get(k).includes('{n}')) bad.push(`${l}: {n} in ${k}`); }
  for (const [k, v] of has) { if (!en.has(k)) bad.push(`${l}: ${k} is not in English`); if (l === 'ru' ? /[A-Za-z]/.test(v.replace(/<[^>]*>|&nbsp;|\{n\}|\b[RB]\b|Esc/g, '')) : /[Ѐ-ӿ]/.test(v)) bad.push(`${l}: wrong alphabet in ${k}: ${v}`); }
  for (const [a, o] of [['wb', WHEELBASE], ['wbHint', WHEELBASE], ['br', BEARINGS], ['brHint', BEARINGS], ['bl', BALLAST], ['blHint', BALLAST], ['winter.wbHint', WHEELBASE], ['winter.br', RUNNERS], ['winter.brHint', RUNNERS], ['winter.blHint', BALLAST], ...['bike', 'ski'].flatMap(w => ['wb', 'wbHint', 'br', 'brHint', 'bl', 'blHint'].map(q => [`${w}.${q}`, q[0] === 'w' ? WHEELBASE : q.startsWith('br') ? BEARINGS : BALLAST])), ['hill', Object.fromEntries(HILLS.map(h => [h.id, 1]))]]) for (const k in o) if (!a.split('.').reduce((o, q) => o[q], words)[k]) bad.push(`${l}: no ${a}.${k}`);
  for (const [, id] of page.matchAll(/\{ id: '(\w+)'/g)) if (words.crew[id]?.length !== 3) bad.push(`${l}: no crew.${id}`);
  for (const w of ['winter', 'bike', 'ski']) for (const [k, v] of Object.entries(words[w])) if (typeof v === 'object' && words[k] && ['page', 'crew', 'hill', 'surface', 'stats', 'tabs'].includes(k)) for (const q in v) if (!(q in words[k])) bad.push(`${l}: ${w}.${k}.${q} stands for nothing`);
  for (const [, k] of page.matchAll(/data-t="(\w+)"/g)) if (!words.page[k]) bad.push(`${l}: no page.${k}`);
  for (const [, k] of page.matchAll(/\bW\.(\w+)/g)) if (!(k in words) && ![words.winter, words.bike, words.ski].some(o => k in o)) bad.push(`${l}: index.html uses W.${k}`);
}
for (const [w, l] of [[['lv-LV'], 'lv'], [[null, 'ru', 'en'], 'ru'], [['de', 'fr'], 'en'], [['xx', null, 'de', 'lv'], 'lv'], [[], 'en']]) if (choose(w) !== l) bad.push(`choose(${w}) is ${choose(w)}`);
console.log(bad.join('\n') || `${en.size} words and lines in each of ${Object.keys(WORDS).join(', ')}`); process.exit(bad.length ? 1 : 0);
