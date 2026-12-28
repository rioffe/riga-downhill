# Riga Downhill: the ski trailer

*1:31. Rīga, winter 1986.*

Birch skis with a strap round the toe, bamboo poles, wax from a tin. Ilze, Juris, Līga and you go out into the snow, one stride to every beat of the music:
long gliding steps on the flat, both arms together where it is quick, a hill that takes your breath, a crouch down the other side, and heels
out before the bend. Then the sun goes, and they ski home towards the lights.

Made like the other films (`SCRIPT.md`, `WINTER.md`), with the same tools:

```
python3 trailer/make_trailer.py --film ski              # -> trailer/work/ski/riga-downhill-ski-trailer-en.mp4
python3 trailer/make_trailer.py --film ski --stills     # only look at the shots
python3 trailer/make_trailer.py --film ski --size portrait    # 1080x1920, for phones; --size ultrawide for 2580x1080 (2.39:1)
```

The shots are in `film/ski.js` (what they share with the bicycles in `film/ride.js`), the words in `film/cards-rides.js`, the music and the sounds in
`score_rides.py`. `drive()` in `film/stage.js` keeps the strides on the beat.

**The grid.** 100 strides a minute, written as ♩ = 200, 4/4: 76 bars of 1.2 s, two strides in each.

| bars | time | picture | music |
|---|---|---|---|
| 1–4 | 0:00 | snow, and somebody going away through it | celesta, a held string |
| 5–10 | 0:04.8 | the shed: birch, bamboo, and who is standing on it | plucked strings, clarinet |
| 11–14 | 0:12 | Ilze · Juris · Līga · you | one bar each: clarinet, bassoon, flute, violins |
| 15–20 | 0:16.8 | 3 · 2 · 1: the line, the tips, the eyes. AIZIET! at 0:20.4 | three knocks, a shout, sleigh bells |
| 21–28 | 0:24 | Arkādijas parks: the stride, from the front and from the side | the tune |
| 29–36 | 0:33.6 | Mežaparks: from above, then both arms at once | the second tune: horns over running strings |
| 37–40 | 0:43.2 | uphill | one step, and another |
| 41–44 | 0:48 | the top: no breath, and then the view | almost nothing |
| 45–48 | 0:52.8 | down | a rush |
| 49–52 | 0:57.6 | Ilze goes by and waves | the tune, lightly |
| 53–58 | 1:02.4 | Bastejkalns: heels out, the crowd | the tune, in the major |
| 59–64 | 1:09.6 | four abreast; the line at 1:14.4 | climbing, and one chord |
| 65–68 | 1:16.8 | one behind the other, the sun going | strings |
| 69–76 | 1:21.6 | night, the lamps, the Old Town | celesta, horn, bells |

## The score

*Sliedes* ("tracks"). Original, written for this film. `score_rides.py` reads the lead line and the chords from here.

```abc
X:1
T:Sliedes
C:Original score for the Riga Downhill ski trailer
M:4/4
L:1/8
Q:1/4=200
K:Am
% 1-4 snow
"Am" a4 e4 |"F" c'4 a4 |"Dm" d'4 a4 |"E7" b8 |
% 5-10 the shed
"Am" a2 e a c' b a2 |"Dm" d' c' b a f4 |"Am" a2 e a c' b a2 |"E7" b2 ^g2 e4 |"F" a2 c'2 f'2 c'2 |"E7" e'4 z4 |
% 11-14 four skiers
"Am" a2 e a c' b a2 |"Dm" d' c' b a f2 a2 |"E7" ^g a b ^g e2 b2 |"Am" c' b a ^g a2 z2 |
% 15-20 three, two, one, AIZIET
"E" e4 z4 |"E" e4 z4 |"E" e4 z4 |"E7" e'4 z4 |"Am" a2 e2 a2 c'2 |"E7" b c' d' b e'2 z2 |
% 21-28 the tune
"Am" a2 e a c' b a2 |"Dm" d' c' b a f2 a2 |"E7" ^g a b ^g e2 b2 |"Am" c' b a ^g a4 |
"Am" a2 e a c' b a2 |"F" f a c' f' e' c' a2 |"E7" b e' d' c' b ^g e2 |"Am" a2 e2 a4 |
% 29-36 the pines
"C" g4 c'4 |"G" e' d' c' b d'4 |"Am" c'6 a2 |"F" a4 c'4 |"Dm" d'4 f'4 |"C" e'6 c'2 |"E7" b4 ^g4 |"E7" e'8 |
% 37-44 uphill, and the top
"Am" a2 z2 a2 z2 |"Dm" a2 z2 b2 z2 |"F" c'2 z2 c'2 z2 |"E7" d'2 z2 e'2 z2 |"F" c'8 |"C" g8 |"Dm" a4 d'4 |"E7" e'8 |
% 45-52 down; and Ilze
"C" e' g' e' c' g c' e' g' |"G" d' b g b d' g' d'2 |"Am" c' e' c' a e a c' e' |"E7" b e' d' b ^g b e'2 |
"Am" a2 e a c' b a2 |"Dm" d' c' b a f2 a2 |"E7" ^g a b ^g e2 b2 |"E7" e ^f ^g a b c' d' e' |
% 53-58 the major
[K:A]
"A" a2 e a c' b a2 |"D" d' c' b a f2 a2 |"E7" g a b g e2 b2 |"A" c' b a g a4 |"F#m" f' e' c' a f a c'2 |"D" d' f' d' a f a d'2 |
% 59-64 four abreast, and the line
"A" e'2 e'2 c' e' c'2 |"D" f'2 f'2 d' f' d'2 |"E7" b c' d' e' f' e' d' b |"E7" g b d' e' g'4 |"A" [c'e'a']8 |"A" z8 |
% 65-68 dusk
"D" a4 f4 |"A" e4 c'4 |"Bm" d'4 b4 |"E7" b2 g2 e4 |
% 69-76 night
"A" a4 e4 |"D" c'2 b2 a4 |"E7" g4 b4 |"A" c'6 a2 |"D" f'4 d'4 |"E7" b4 e'4 |"A" a8 |"A" z8 |]
```

## The words

| | en | lv | ru |
|---|---|---|---|
| 0:01 | Rīga, winter 1986. | Rīga, 1986. gada ziema. | Рига, зима 1986. |
| 0:05 | Birch. Bamboo. And wax from a tin. | Bērzs. Bambuss. Un smēre no bundžiņas. | Берёза. Бамбук. И мазь из баночки. |
| 0:24 | Left, right, left, right. | Kreisā, labā, kreisā, labā. | Левой, правой, левой, правой. |
| 0:43 | No lift. Just you. | Pacēlāja nav. Tikai tu. | Подъёмника нет. Есть ты. |
| 0:53 | Down is free. | Lejup par brīvu. | Вниз бесплатно. |
| 1:17 | There is tea at home. | Mājās gaida tēja. | Дома ждёт чай. |
| 1:23 | Now on skis. | Tagad uz slēpēm. | Теперь на лыжах. |

The Latvian and the Russian are first drafts and want a native reader.
