# Riga Downhill: the winter trailer

*1:00. Rīga, 31 December 1986.*

Four girls, four sleds, one afternoon before New Year. Ilze, Inga, Līga and you. There's no engine and there are no wheels: you lean, you
dig in a heel, and you hold on to the rope. They race down three hills and cross the last line side by side, arms up. Then it gets dark, the tree is
lit, they dance round it with sparklers, and at midnight there are fireworks over the Old Town.

Made like the summer film (`SCRIPT.md`), with the same tools:

```
python3 trailer/make_trailer.py --film winter              # -> trailer/work/winter/riga-downhill-winter-trailer-en.mp4
python3 trailer/make_trailer.py --film winter --stills     # only look at the shots
python3 trailer/make_trailer.py --film winter --size portrait    # 1080x1920, for phones; --size ultrawide for 2580x1080 (2.39:1)
```

Everybody blinks by themselves; what they feel is `feel` in each shot, made of the feelings in `FEEL` (`film/stage.js`).

The shots are in `film/winter.js`, the words in `film/cards-winter.js`, and the music and sounds in `score_winter.py`.

**The grid.** ♩ = 150, 4/4, 36 bars of 1.6 s, and a last chord that rings to 1:00.

| bars | time | picture | music |
|---|---|---|---|
| 1–2 | 0:00 | the empty path, snow falling | glockenspiel and sleigh bells: the tune, half awake |
| 3–6 | 0:03.2 | Ilze · Inga · Līga · you | the same phrase four ways: clarinet, bassoon, xylophone, whistling |
| 7–8 | 0:09.6 | 3 · 2 · 1: the line, the mittens, the eyes. AIZIET! at 0:12 | three knocks and a shout; everybody runs |
| 9 | 0:12.8 | the push | tuba and drum find the beat |
| 10–17 | 0:14.4 | Arkādijas parks: off, the chase, heels, Ilze goes by and waves | the polka |
| 18–21 | 0:27.2 | Mežaparks: from above, then between the trunks | the second tune, long notes |
| 22–25 | 0:33.6 | Bastejkalns: the crowd, four abreast, the line at 0:40 | the polka, a step higher |
| 26 | 0:40 | "All of them." | one chord, and bells left ringing |
| 27–29 | 0:41.6 | evening: they walk to the tree | celesta and strings, quiet; a clock begins to strike |
| 30–32 | 0:46.4 | dancing round the tree; two faces, two sparklers | the polka again, all of it |
| 33–36 | 0:51.2 | midnight | brass, bells, fireworks |

## The score

*Ragaviņas* ("the little sled"). Original, written for this film. `score_winter.py` reads the lead line and the chords from here.

```abc
X:1
T:Ragaviņas
C:Original score for the Riga Downhill winter trailer
M:4/4
L:1/8
Q:1/4=150
K:G
% 1-2 snow
"G" d2 B2 g4 |"C" e2 g2 "D" f4 |
% 3-6 four girls, one phrase
"G" d B d g b2 g2 |"C" c' g e g c'2 e2 |"Am" a e c e a2 c'2 |"D7" f a c' a f'2 z2 |
% 7-9 three, two, one, AIZIET, and the run
"D" d4 d4 | d4 "D7" d'4 | z8 |
% 10-17 the polka
"G" d B d g b2 g2 |"C" a g e c' g4 |"D" f e f a d'2 c'2 |"G" b a g f g4 |
"G" d B d g b2 d'2 |"C" e' d' c' a g2 e2 |"D7" f a c' b a f e f |"G" g2 b2 g4 |
% 18-21 the pines
"Em" b4 g4 |"C" c' b a g e4 |"G" d g b d' b4 |"D" a g f e d4 |
% 22-26 a step higher
[K:A]
"A" e c e a c'2 a2 |"D" b a f d' a4 |"E7" g b d' c' b g f g |"A" a2 c'2 e'4 |"A" [ac'e']2 z6 |
% 27-29 evening
"D" a4 f4 |"A" e4 c4 |"E7" B2 d2 g2 b2 |
% 30-32 round the tree
"A" e c e a c'2 a2 |"D" b a f d' a4 |"E7" g b d' c' b g e'2 |
% 33-36 midnight
"A" c'4 e'4 |"D" d' c' b a f4 |"E7" g b e' d' c' b a g |"A" a8 |]
```

## The words

| | en | lv | ru |
|---|---|---|---|
| 0:00 | Rīga, 31 December 1986. | Rīga, 1986. gada 31. decembris. | Рига, 31 декабря 1986. |
| 0:17 | No engine. No wheels. | Bez motora. Bez riteņiem. | Без мотора. Без колёс. |
| 0:21 | Lean. Dig in a heel. | Sveries. Papēdi sniegā. | Наклон. Пятку в снег. |
| 0:24 | And hold on to the rope. | Un turies pie virves. | И держись за верёвку. |
| 0:40 | All of them. | Visas. | Все сразу. |
| 0:51 | Laimīgu Jauno gadu! *Happy New Year!* | Laimīgu Jauno gadu! | Laimīgu Jauno gadu! *С Новым годом!* |
| 0:54 | Now with snow. | Tagad ar sniegu. | Теперь со снегом. |

The Latvian and the Russian are first drafts and want a native reader.
