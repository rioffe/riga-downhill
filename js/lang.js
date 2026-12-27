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
    season: { summer: 'Summer', winter: 'Winter' },
    winter: { // what is said otherwise when there is snow
      page: { sub: 'Winter 1986. Bent steel, five slats, a bit of rope. Build it, paint it, hold on.', drag: 'Drag to turn the sled', rope: 'LEAN', keys: '<b>←</b><b>→</b> lean and dig a heel in &nbsp; <b>↓</b> both heels<br><b>Space</b> push start &nbsp; <b>R</b> reset &nbsp; <b>Esc</b> pause', feet: 'HEELS', mum: 'Mum is calling from the balcony. Your mittens are soaked. Five more minutes?', garage: 'Shed' },
      walking: 'Pulling the sleds up the hill…', wheelbase: 'Length', bearings: 'Runners', runs: "How she'll slide",
      wbHint: { short: 'Spins round your heel. Skittish at speed.', medium: 'Room for one, and for a sister if she insists.', long: 'Steady as a tram. Lean early.' },
      br: { small: 'Iron', medium: 'Tube', large: 'Waxed' }, brHint: { small: 'Rough edges that bite. Holds a bend, hates to hurry.', medium: 'Bent from water pipe by the school caretaker. Good all round.', large: "Rubbed with a candle from grandma's drawer. Fast, slippery." },
      blHint: { light: 'Light and twitchy. Easy to push off.', sandbag: 'A sack from the sandpit, frozen solid, tied under the seat.', brick: 'Four bricks. Heavy to push, flies downhill.' },
      top: { puffer: 'Puffer', ski: 'Ski suit', sheep: 'Sheepskin', nordic: 'Sweater', coat: 'Fur-collar coat' }, clothesHint: 'In your team colours from the Paint tab. The sheepskin stays brown: it was your cousin’s.',
      hat: { ushanka: 'Fur hat', knit: 'Beanie', helmet: 'Helmet', none: 'None' }, scarves: 'Scarf', scarf: { yes: 'Striped scarf', no: 'No scarf' }, footwear: 'On your feet', boots: { felt: 'Felt boots', moon: 'Moon boots' }, ribbonHint: 'Bows show on braids and ponytails, under the hat.', ribbon: { none: 'Nothing', bows: 'Bows' },
      crew: { andris: ['Andris', 'Iron Andris', "Last summer's champion. Says snow is no excuse."], ilze: ['Ilze', 'Lightning', 'Tiny sled, huge nerve. Takes the inside line.'], juris: ['Juris', 'The Professor', 'Has a theory about candle wax. It works.'], inga: ['Inga', 'Fox', 'Knows every bump under the snow.'], maris: ['Māris', 'The Brick', 'Loaded with bricks. Unstoppable in a straight line.'], peteris: ['Pēteris', 'Little Pēteris', "Borrowed his brother's sled. And his boots."] },
      hill: { arkadijas: ['Arkādijas parks', 'Twisty paths between frosted birches and white benches.'], meza: ['Mežaparks', 'Long sweeping run through snowy pines. Fast.'], bastejkalns: ['Bastejkalns', 'Short, steep and tight. Hold on to the rope.'] },
      surface: { grass: 'deep snow!', slide: 'sliding', brake: 'heels down', road: 'packed snow' },
    },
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
    season: { summer: 'Vasara', winter: 'Ziema' },
    winter: {
      page: { sub: '1986. gada ziema. Liekts tērauds, piecas līstes, gabals virves. Uzbūvē, nokrāso, turies!', drag: 'Velc, lai pagrieztu ragavas', rope: 'SVERIES', keys: '<b>←</b><b>→</b> sveries un bremzē ar papēdi &nbsp; <b>↓</b> abi papēži<br><b>Atstarpe</b> iestum &nbsp; <b>R</b> atpakaļ uz ceļa &nbsp; <b>Esc</b> pauze', feet: 'PAPĒŽI', mum: 'Mamma sauc no balkona. Cimdi slapji. Vēl piecas minūtes?', garage: 'Šķūnis' },
      walking: 'Velkam ragavas kalnā…', wheelbase: 'Garums', bearings: 'Slieces', runs: 'Kā tās slīdēs',
      wbHint: { short: 'Griežas ap papēdi. Lielā ātrumā tramīgas.', medium: 'Vieta vienam, un māsai, ja viņa ļoti grib.', long: 'Stabilas kā tramvajs. Sveries laikus.' },
      br: { small: 'Dzelzs', medium: 'Caurule', large: 'Vaskotas' }, brHint: { small: 'Asas malas, kas kožas sniegā. Turas līkumā, bet nesteidzas.', medium: 'Skolas sētnieks izlieca no ūdensvada caurules. Labas visam.', large: 'Ieziestas ar sveci no vecmāmiņas atvilktnes. Ātras un slidenas.' },
      blHint: { light: 'Vieglas un nervozas. Viegli iestumt.', sandbag: 'Maiss no smilšu kastes, sasalis akmenī, piesiets zem sēdekļa.', brick: 'Četri ķieģeļi. Grūti iestumt, lejup lido.' },
      top: { puffer: 'Dūnu jaka', ski: 'Slēpotāja tērps', sheep: 'Kažoks', nordic: 'Džemperis', coat: 'Mētelis' }, clothesHint: 'Tavas komandas krāsās no cilnes “Krāsa”. Kažoks paliek brūns: tas bija brālēna.',
      hat: { ushanka: 'Ausaine', knit: 'Adīta', helmet: 'Ķivere', none: 'Nekā' }, scarves: 'Šalle', scarf: { yes: 'Svītraina šalle', no: 'Bez šalles' }, footwear: 'Kājās', boots: { felt: 'Velteņi', moon: 'Dutiki' }, ribbonHint: 'Bantes redz pie bizēm un zirgastes, zem cepures.', ribbon: { none: 'Nekas', bows: 'Bantes' },
      crew: { andris: ['Andris', 'Dzelzs Andris', 'Pagājušās vasaras čempions. Saka, ka sniegs nav attaisnojums.'], ilze: ['Ilze', 'Zibens', 'Mazas ragavas, liela drosme. Brauc pa iekšpusi.'], juris: ['Juris', 'Profesors', 'Viņam ir teorija par sveču vasku. Tā strādā.'], inga: ['Inga', 'Lapsa', 'Zina katru kupenu zem sniega.'], maris: ['Māris', 'Ķieģelis', 'Piekrauts ar ķieģeļiem. Taisnē neapturams.'], peteris: ['Pēteris', 'Mazais Pēteris', 'Aizņēmās brāļa ragavas. Un zābakus.'] },
      hill: { arkadijas: ['Arkādijas parks', 'Līkumoti celiņi starp apsarmojušiem bērziem un baltiem soliņiem.'], meza: ['Mežaparks', 'Garš, plašs brauciens cauri sniegotām priedēm. Ātrs.'], bastejkalns: ['Bastejkalns', 'Īss, stāvs un šaurs. Turies pie virves.'] },
      surface: { grass: 'dziļš sniegs!', slide: 'slīd', brake: 'papēži sniegā', road: 'blīvs sniegs' },
    },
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
    season: { summer: 'Лето', winter: 'Зима' },
    winter: {
      page: { sub: 'Зима 1986-го. Гнутая сталь, пять реек, кусок верёвки. Собери, покрась, держись!', drag: 'Потяни, чтобы повернуть санки', rope: 'НАКЛОН', keys: '<b>←</b><b>→</b> наклон и пятка в снег &nbsp; <b>↓</b> обе пятки<br><b>Пробел</b> толчок &nbsp; <b>R</b> обратно на дорожку &nbsp; <b>Esc</b> пауза', feet: 'ПЯТКИ', mum: 'Мама зовёт с балкона. Варежки насквозь мокрые. Ещё пять минут?', garage: 'Сарай' },
      walking: 'Тащим санки на горку…', wheelbase: 'Длина', bearings: 'Полозья', runs: 'Как поедут',
      wbHint: { short: 'Крутятся вокруг пятки. На скорости нервные.', medium: 'Место для одного, и для сестры, если очень просится.', long: 'Устойчивые, как трамвай. Наклоняйся заранее.' },
      br: { small: 'Железные', medium: 'Трубка', large: 'С воском' }, brHint: { small: 'Острые края вгрызаются в снег. Держат поворот, но не спешат.', medium: 'Школьный завхоз согнул из водопроводной трубы. Хороши во всём.', large: 'Натёрты свечкой из бабушкиного ящика. Быстрые и скользкие.' },
      blHint: { light: 'Лёгкие и дёрганые. Легко разогнать.', sandbag: 'Мешок из песочницы, промёрз насквозь, привязан под сиденьем.', brick: 'Четыре кирпича. Толкать тяжело, зато вниз летят.' },
      top: { puffer: 'Дутая куртка', ski: 'Лыжный костюм', sheep: 'Дублёнка', nordic: 'Свитер', coat: 'Пальто' }, clothesHint: 'В цветах твоей команды с вкладки «Краска». Дублёнка всегда коричневая: досталась от брата.',
      hat: { ushanka: 'Ушанка', knit: 'Вязаная', helmet: 'Шлем', none: 'Ничего' }, scarves: 'Шарф', scarf: { yes: 'Полосатый шарф', no: 'Без шарфа' }, footwear: 'На ногах', boots: { felt: 'Валенки', moon: 'Дутики' }, ribbonHint: 'Банты видны на косах и хвосте, под шапкой.', ribbon: { none: 'Ничего', bows: 'Банты' },
      crew: { andris: ['Андрис', 'Железный Андрис', 'Чемпион прошлого лета. Говорит, что снег не оправдание.'], ilze: ['Илзе', 'Молния', 'Санки маленькие, смелость большая. Идёт по внутренней.'], juris: ['Юрис', 'Профессор', 'У него теория про свечной воск. Работает.'], inga: ['Инга', 'Лиса', 'Знает каждую кочку под снегом.'], maris: ['Марис', 'Кирпич', 'Гружён кирпичами. На прямой не остановить.'], peteris: ['Петерис', 'Маленький Петерис', 'Взял санки у брата. И сапоги тоже.'] },
      hill: { arkadijas: ['Парк Аркадия', 'Извилистые дорожки среди берёз в инее и белых скамеек.'], meza: ['Межапарк', 'Длинный широкий спуск среди заснеженных сосен. Быстрый.'], bastejkalns: ['Бастионная горка', 'Коротко, круто и тесно. Держись за верёвку.'] },
      surface: { grass: 'сугроб!', slide: 'занос', brake: 'пятки в снегу', road: 'укатанный снег' },
    },
  },
};
const KEY = 'rigaDownhill.lang';
/** The first of the wishes (language tags, "lv-LV") that the game speaks, else English. */
export const choose = wishes => wishes.map(w => String(w || '').slice(0, 2).toLowerCase()).find(w => Object.hasOwn(WORDS, w)) || 'en';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
export let lang = typeof document === 'undefined' ? 'en' : choose([new URLSearchParams(location.search).get('lang'), saved(), ...(navigator.languages || [navigator.language])]);
/** The words in the language now chosen. */
export let W;
let snow = false;
/** The words of the season: in winter some are said otherwise, the lists of winter clothes in full. */
const LISTS = ['top', 'hat', 'ribbon', 'br'], choice = () => { const all = WORDS[lang]; if (!snow) return all; const out = { ...all }; for (const [k, v] of Object.entries(all.winter)) out[k] = typeof v === 'object' && !LISTS.includes(k) ? { ...all[k], ...v } : v; return out; };
W = choice();
export function setSnow(on) { snow = on; W = choice(); writePage(); }
/** Puts n in the place kept for it. */
export const put = (s, n) => s.replace('{n}', () => n);
/** Writes the words of the page itself: every element with data-t. */
export function writePage() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll('[data-t]')) e.innerHTML = W.page[e.dataset.t];
  for (const b of document.querySelectorAll('[data-lang]')) { const on = b.dataset.lang === lang; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
}
export function setLang(l) { lang = choose([l]); W = choice(); try { localStorage.setItem(KEY, JSON.stringify(lang)); } catch (e) { } writePage(); }
