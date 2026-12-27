// Every word the game shows, in English, Latvian and Russian. The signs painted in the parks and the shout AIZIET! are Latvian in all three.
// The language is ?lang=lv if given, else the one picked in the garage, else the browser's. test/lang.mjs checks that no words are missing.
export const WORDS = {
  en: {
    page: {
      loading: 'Fetching plywood from behind the shop…', sub: 'Summer 1986. Plywood, bearings, a bit of rope. Build it, paint it, race it.', race: 'Race!', legal: 'Credits and terms', drag: 'Drag to turn the kart',
      gfx: 'Graphics', auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low', kmh: 'km/h', rope: 'ROPE', feet: 'FEET', push: 'PUSH',
      keys: '<b>←</b><b>→</b> pull the rope &nbsp; <b>↓</b> drag feet<br><b>Space</b> push start &nbsp; <b>R</b> reset &nbsp; <b>Esc</b> pause',
      paused: 'Paused', mum: 'Mum is calling from the balcony. Five more minutes?', garage: 'Garage', restart: 'Restart', resume: 'Resume', again: 'Race again',
    },
    tabs: ['Build', 'Paint', 'Rider', 'Crew', 'Hill'], next: 'Next →', back: '← Build', walking: 'Walking the karts up the hill…',
    wheelbase: 'Wheelbase', bearings: 'Bearings for wheels', ballast: 'Ballast', runs: "How she'll run", stats: ['Top speed', 'Grip', 'Steering', 'Stability'],
    wb: { short: 'Short', medium: 'Medium', long: 'Long' },
    wbHint: { short: 'Turns on a kopek. Shimmies like mad at speed.', medium: 'One sheet of plywood, cut down the middle. Honest.', long: 'Steady as a tram. Needs room to turn.' },
    br: { small: 'Small', medium: 'Medium', large: 'Large' },
    brHint: { small: 'From a bicycle hub. Grippy, but they grind.', medium: 'Swapped for a stack of stamps. Good all round.', large: "From someone's dad at the tractor factory. Fast, slippery." },
    bl: { light: 'None', sandbag: 'Sandbag', brick: 'Bricks' },
    blHint: { light: 'Light and twitchy. Easy to push off.', sandbag: 'A sack from the sandpit, tied under the seat.', brick: 'Four bricks. Heavy to push, flies downhill.' },
    colours: 'Colours', mix: 'Mix your own', base: 'Base', trim: 'Trim', stripes: 'Stripes', number: 'Race number',
    schemes: ['Scarlet', 'Silver Arrow', 'Black & Gold', 'Papaya', 'Racing Green', 'Blue & Yellow', 'Midnight', 'Bare Plywood'],
    stripe: { none: 'None', center: 'Centre', twin: 'Twin', chevron: 'Arrow', split: 'Split' },
    whoRides: "Who's riding?", who: { boy: 'Boy', girl: 'Girl' }, clothes: 'Clothes', clothesHint: 'In your team colours from the Paint tab.', top: { tee: 'Team tee', knit: 'Sweater', flannel: 'Flannel', cardigan: 'Cardigan', overalls: 'Dungarees', dress: 'Dress' }, knit: { star: 'Star', zigzag: 'Zigzag', stripes: 'Stripes', plain: 'Plain' },
    ribbons: 'In your hair', ribbon: { none: 'Nothing', bows: 'Bows', band: 'Hairband' }, ribbonHint: 'A hat hides the hairband, and bows only show on braids and ponytails.',
    details: 'Details', socks: { none: 'Plain socks', stripes: 'Striped', star: 'Patterned', bare: 'No socks' }, shoes: { keds: 'Gym shoes', sandals: 'Sandals' }, beads: { no: 'No beads', yes: 'Bead necklace' },
    hair: 'Hair', cut: { crew: 'Short', swept: 'Swept', part: 'Side part', curls: 'Curls', bowl: 'Bowl cut', bob: 'Bob', long: 'Long', tail: 'Ponytail', braid: 'Braid', plaits: 'Two braids' }, hairColours: ['Black', 'Brown', 'Chestnut', 'Red', 'Honey', 'Blond'],
    head: 'On your head', hat: { helmet: 'Helmet', cap: 'Cap', knit: 'Beanie', none: 'None' }, headHint: 'Pick None to see all of your hair.',
    racingName: 'Your racing name', rookie: { boy: 'Rookie', girl: 'Rookie' }, nameAsk: 'Who are you today?', nameHint: 'Everyone on the block picks the name of a champion. Pick yours.', pick: "Who's racing today? Pick 3",
    crew: { andris: ['Andris', 'Iron Andris', "Last summer's champion. Hates losing."], ilze: ['Ilze', 'Lightning', 'Tiny kart, huge nerve. Takes the inside line.'], juris: ['Juris', 'The Professor', 'Measured his axle twice. Smooth and fast.'], inga: ['Inga', 'Fox', 'Knows every crack in the path.'], maris: ['Māris', 'The Brick', 'Loaded with bricks. Unstoppable in a straight line.'], peteris: ['Pēteris', 'Little Pēteris', "Borrowed his brother's kart. Wobbly."] },
    which: 'Which hill?', hill: { arkadijas: ['Arkādijas parks', 'Twisty paths between birches and benches.'], meza: ['Mežaparks', 'Long sweeping run through the pines. Fast.'], bastejkalns: ['Bastejkalns', 'Short, steep and tight. Hold on to the rope.'] },
    metres: '{n} m', grade: '{n}% avg grade', best: 'Best {n}', hudBest: 'best {n}', point: '.',
    space: 'SPACE', ready: 'Tap {n} to push off when we go', go: 'GO! Tap {n} to push!', friend: 'Tap {n} — your friend pushes!', reset: 'Back on the path',
    place: 'P{n}', hudPlace: 'P{n}', winner: 'WINNER!', won: 'You won!', finished: 'You finished P{n}', you: 'You', rolling: 'still rolling',
    surface: { grass: 'grass!', slide: 'sliding', brake: 'feet down', road: 'asphalt' },
  },
  lv: {
    page: {
      loading: 'Nesam finieri no veikala pagalma…', sub: '1986. gada vasara. Finieris, gultņi, gabals virves. Uzbūvē, nokrāso, brauc!', race: 'Braucam!', legal: 'Autori un noteikumi (angliski)', drag: 'Velc, lai pagrieztu ratiņus',
      gfx: 'Grafika', auto: 'Automātiska', high: 'Augsta', medium: 'Vidēja', low: 'Zema', kmh: 'km/h', rope: 'VIRVE', feet: 'KĀJAS', push: 'STUM',
      keys: '<b>←</b><b>→</b> velc virvi &nbsp; <b>↓</b> bremzē ar kājām<br><b>Atstarpe</b> iestum &nbsp; <b>R</b> atpakaļ uz ceļa &nbsp; <b>Esc</b> pauze',
      paused: 'Pauze', mum: 'Mamma sauc no balkona. Vēl piecas minūtes?', garage: 'Garāža', restart: 'No jauna', resume: 'Turpināt', again: 'Vēlreiz',
    },
    tabs: ['Būve', 'Krāsa', 'Braucējs', 'Pagalms', 'Kalns'], next: 'Tālāk →', back: '← Būve', walking: 'Stumjam ratiņus kalnā…',
    wheelbase: 'Garenbāze', bearings: 'Gultņi riteņu vietā', ballast: 'Balasts', runs: 'Kā tie brauks', stats: ['Ātrums', 'Saķere', 'Stūrēšana', 'Stabilitāte'],
    wb: { short: 'Īsa', medium: 'Vidēja', long: 'Gara' },
    wbHint: { short: 'Apgriežas uz kapeikas. Lielā ātrumā traki kratās.', medium: 'Viena finiera loksne, pārzāģēta uz pusēm. Godīgi.', long: 'Stabili kā tramvajs. Pagriezienam vajag vietu.' },
    br: { small: 'Mazi', medium: 'Vidēji', large: 'Lieli' },
    brHint: { small: 'No velosipēda rumbas. Labi turas, bet griež zobus.', medium: 'Iemainīti pret kaudzi pastmarku. Labi visam.', large: 'No kāda tēta traktoru rūpnīcā. Ātri un slideni.' },
    bl: { light: 'Bez', sandbag: 'Smiltis', brick: 'Ķieģeļi' },
    blHint: { light: 'Viegli un nervozi. Viegli iestumt.', sandbag: 'Maiss no smilšu kastes, piesiets zem sēdekļa.', brick: 'Četri ķieģeļi. Grūti iestumt, lejup lido.' },
    colours: 'Krāsas', mix: 'Sajauc pats savu', base: 'Pamats', trim: 'Apdare', stripes: 'Svītras', number: 'Starta numurs',
    schemes: ['Koši sarkans', 'Sudraba bulta', 'Melns un zelts', 'Papaija', 'Sacīkšu zaļais', 'Zils un dzeltens', 'Pusnakts', 'Tīrs finieris'],
    stripe: { none: 'Bez', center: 'Vidū', twin: 'Divas', chevron: 'Bulta', split: 'Dalīta' },
    whoRides: 'Kurš brauc?', who: { boy: 'Zēns', girl: 'Meitene' }, clothes: 'Apģērbs', clothesHint: 'Tavas komandas krāsās no cilnes “Krāsa”.', top: { tee: 'T-krekls', knit: 'Džemperis', flannel: 'Flanelis', cardigan: 'Jaka', overalls: 'Kombinezons', dress: 'Kleita' }, knit: { star: 'Zvaigzne', zigzag: 'Zigzags', stripes: 'Svītras', plain: 'Gluds' },
    ribbons: 'Matos', ribbon: { none: 'Nekas', bows: 'Bantes', band: 'Matu stīpa' }, ribbonHint: 'Zem cepures matu stīpu neredz, un bantes redz tikai pie bizēm un zirgastes.',
    details: 'Sīkumi', socks: { none: 'Vienkāršas zeķes', stripes: 'Svītrainas', star: 'Rakstainas', bare: 'Bez zeķēm' }, shoes: { keds: 'Ķedas', sandals: 'Sandales' }, beads: { no: 'Bez krellēm', yes: 'Krelles' },
    hair: 'Mati', cut: { crew: 'Īsi', swept: 'Atglausti', part: 'Celiņš sānā', curls: 'Cirtas', bowl: 'Podiņš', bob: 'Bobs', long: 'Gari', tail: 'Zirgaste', braid: 'Bize', plaits: 'Divas bizes' }, hairColours: ['Melni', 'Brūni', 'Kastaņbrūni', 'Rudi', 'Medus krāsas', 'Gaiši'],
    head: 'Galvā', hat: { helmet: 'Ķivere', cap: 'Cepure', knit: 'Adīta', none: 'Nekā' }, headHint: 'Izvēlies “Nekā”, lai redzētu visus matus.',
    racingName: 'Tavs sacīkšu vārds', rookie: { boy: 'Iesācējs', girl: 'Iesācēja' }, nameAsk: 'Kas tu šodien esi?', nameHint: 'Pagalmā katrs izvēlas kāda čempiona vārdu. Izvēlies savu.', pick: 'Kas šodien brauc? Izvēlies 3',
    crew: { andris: ['Andris', 'Dzelzs Andris', 'Pagājušās vasaras čempions. Necieš zaudēt.'], ilze: ['Ilze', 'Zibens', 'Mazi ratiņi, liela drosme. Brauc pa iekšpusi.'], juris: ['Juris', 'Profesors', 'Asi nomērīja divreiz. Brauc gludi un ātri.'], inga: ['Inga', 'Lapsa', 'Zina katru plaisu celiņā.'], maris: ['Māris', 'Ķieģelis', 'Piekrauts ar ķieģeļiem. Taisnē neapturams.'], peteris: ['Pēteris', 'Mazais Pēteris', 'Aizņēmās brāļa ratiņus. Ļodzās.'] },
    which: 'Kurš kalns?', hill: { arkadijas: ['Arkādijas parks', 'Līkumoti celiņi starp bērziem un soliņiem.'], meza: ['Mežaparks', 'Garš, plašs brauciens cauri priedēm. Ātrs.'], bastejkalns: ['Bastejkalns', 'Īss, stāvs un šaurs. Turies pie virves.'] },
    metres: '{n} m', grade: 'kritums {n}%', best: 'Rekords {n}', hudBest: 'rekords {n}', point: ',',
    space: 'ATSTARPI', ready: 'Pēc starta spied {n}, lai iestumtu', go: 'Spied {n}, lai stumtu!', friend: 'Spied {n} — draugs stumj!', reset: 'Atpakaļ uz ceļa',
    place: '{n}. vieta', hudPlace: '{n}.', winner: 'UZVARA!', won: 'Tu uzvarēji!', finished: 'Tev {n}. vieta', you: 'Tu', rolling: 'vēl brauc',
    surface: { grass: 'zāle!', slide: 'slīd', brake: 'kājas pie zemes', road: 'asfalts' },
  },
  ru: {
    page: {
      loading: 'Тащим фанеру со двора магазина…', sub: 'Лето 1986-го. Фанера, подшипники, кусок верёвки. Собери, покрась, гони!', race: 'Поехали!', legal: 'Авторы и условия (на английском)', drag: 'Потяни, чтобы повернуть тележку',
      gfx: 'Графика', auto: 'Авто', high: 'Высокая', medium: 'Средняя', low: 'Низкая', kmh: 'км/ч', rope: 'ВЕРЁВКА', feet: 'НОГИ', push: 'ТОЛКАЙ',
      keys: '<b>←</b><b>→</b> тяни верёвку &nbsp; <b>↓</b> тормози ногами<br><b>Пробел</b> толчок &nbsp; <b>R</b> обратно на дорожку &nbsp; <b>Esc</b> пауза',
      paused: 'Пауза', mum: 'Мама зовёт с балкона. Ещё пять минут?', garage: 'Гараж', restart: 'Заново', resume: 'Дальше', again: 'Ещё раз',
    },
    tabs: ['Сборка', 'Краска', 'Гонщик', 'Двор', 'Горка'], next: 'Дальше →', back: '← Сборка', walking: 'Закатываем тележки на горку…',
    wheelbase: 'Колёсная база', bearings: 'Подшипники вместо колёс', ballast: 'Балласт', runs: 'Как поедет', stats: ['Скорость', 'Сцепление', 'Руль', 'Устойчивость'],
    wb: { short: 'Короткая', medium: 'Средняя', long: 'Длинная' },
    wbHint: { short: 'Развернётся на копейке. На скорости виляет как бешеная.', medium: 'Лист фанеры, распиленный пополам. Всё по-честному.', long: 'Устойчивая, как трамвай. Для поворота нужно место.' },
    br: { small: 'Малые', medium: 'Средние', large: 'Большие' },
    brHint: { small: 'Из велосипедной втулки. Цепкие, но скрежещут.', medium: 'Выменяны на пачку марок. Хороши во всём.', large: 'От чьего-то папы с тракторного завода. Быстрые и скользкие.' },
    bl: { light: 'Без', sandbag: 'Песок', brick: 'Кирпичи' },
    blHint: { light: 'Лёгкая и дёрганая. Легко разогнать.', sandbag: 'Мешок из песочницы, привязан под сиденьем.', brick: 'Четыре кирпича. Толкать тяжело, зато вниз летит.' },
    colours: 'Цвета', mix: 'Смешай свои', base: 'Основа', trim: 'Отделка', stripes: 'Полосы', number: 'Стартовый номер',
    schemes: ['Алый', 'Серебряный', 'Чёрно-золотой', 'Папайя', 'Зелёный', 'Сине-жёлтый', 'Полночь', 'Голая фанера'],
    stripe: { none: 'Без', center: 'Центр', twin: 'Две', chevron: 'Стрела', split: 'Пополам' },
    whoRides: 'Кто едет?', who: { boy: 'Мальчик', girl: 'Девочка' }, clothes: 'Одежда', clothesHint: 'В цветах твоей команды с вкладки «Краска».', top: { tee: 'Футболка', knit: 'Свитер', flannel: 'Фланель', cardigan: 'Кофта', overalls: 'Комбинезон', dress: 'Платье' }, knit: { star: 'Звезда', zigzag: 'Зигзаг', stripes: 'Полосы', plain: 'Гладкий' },
    ribbons: 'В волосах', ribbon: { none: 'Ничего', bows: 'Банты', band: 'Ободок' }, ribbonHint: 'Под шапкой ободка не видно, а банты видны только на косах и хвосте.',
    details: 'Мелочи', socks: { none: 'Простые носки', stripes: 'В полоску', star: 'С узором', bare: 'Без носков' }, shoes: { keds: 'Кеды', sandals: 'Сандалии' }, beads: { no: 'Без бус', yes: 'Бусы' },
    hair: 'Волосы', cut: { crew: 'Короткие', swept: 'Зачёс', part: 'Пробор', curls: 'Кудри', bowl: 'Горшок', bob: 'Каре', long: 'Длинные', tail: 'Хвост', braid: 'Коса', plaits: 'Две косички' }, hairColours: ['Чёрные', 'Каштановые', 'Светло-каштановые', 'Рыжие', 'Медовые', 'Светлые'],
    head: 'На голове', hat: { helmet: 'Шлем', cap: 'Кепка', knit: 'Шапка', none: 'Ничего' }, headHint: 'Выбери «Ничего», чтобы видеть всю причёску.',
    racingName: 'Твоё гоночное имя', rookie: { boy: 'Новичок', girl: 'Новичок' }, nameAsk: 'Кто ты сегодня?', nameHint: 'Во дворе каждый берёт себе имя чемпиона. Выбери своё.', pick: 'Кто сегодня едет? Выбери троих',
    crew: { andris: ['Андрис', 'Железный Андрис', 'Чемпион прошлого лета. Терпеть не может проигрывать.'], ilze: ['Илзе', 'Молния', 'Тележка маленькая, смелость большая. Идёт по внутренней.'], juris: ['Юрис', 'Профессор', 'Ось измерил дважды. Едет плавно и быстро.'], inga: ['Инга', 'Лиса', 'Знает каждую трещину на дорожке.'], maris: ['Марис', 'Кирпич', 'Гружён кирпичами. На прямой не остановить.'], peteris: ['Петерис', 'Маленький Петерис', 'Взял тележку у брата. Вихляет.'] },
    which: 'Какая горка?', hill: { arkadijas: ['Парк Аркадия', 'Извилистые дорожки среди берёз и скамеек.'], meza: ['Межапарк', 'Длинный широкий спуск среди сосен. Быстрый.'], bastejkalns: ['Бастионная горка', 'Коротко, круто и тесно. Держись за верёвку.'] },
    metres: '{n} м', grade: 'уклон {n}%', best: 'Рекорд {n}', hudBest: 'рекорд {n}', point: ',',
    space: 'ПРОБЕЛ', ready: 'После старта жми {n}, чтобы оттолкнуться', go: 'Жми {n}, чтобы толкать!', friend: 'Жми {n} — друг толкает!', reset: 'Снова на дорожке',
    place: '{n}-е место', hudPlace: '{n}', winner: 'ПОБЕДА!', won: 'Победа!', finished: 'У тебя {n}-е место', you: 'Ты', rolling: 'ещё едет',
    surface: { grass: 'трава!', slide: 'занос', brake: 'ноги на земле', road: 'асфальт' },
  },
};
const KEY = 'rigaDownhill.lang';
/** The first of the wishes (language tags, "lv-LV") that the game speaks, else English. */
export const choose = wishes => wishes.map(w => String(w || '').slice(0, 2).toLowerCase()).find(w => Object.hasOwn(WORDS, w)) || 'en';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
export let lang = typeof document === 'undefined' ? 'en' : choose([new URLSearchParams(location.search).get('lang'), saved(), ...(navigator.languages || [navigator.language])]);
/** The words in the language now chosen. */
export let W = WORDS[lang];
/** Puts n in the place kept for it. */
export const put = (s, n) => s.replace('{n}', () => n);
/** Writes the words of the page itself: every element with data-t. */
export function writePage() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll('[data-t]')) e.innerHTML = W.page[e.dataset.t];
  for (const b of document.querySelectorAll('[data-lang]')) { const on = b.dataset.lang === lang; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
}
export function setLang(l) { lang = choose([l]); W = WORDS[lang]; try { localStorage.setItem(KEY, JSON.stringify(lang)); } catch (e) { } writePage(); }
