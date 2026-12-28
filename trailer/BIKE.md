# Riga Downhill: the bicycle trailer

*1:30. Rīga, summer 1986.*

Three Orlyonoks and a Lastochka go out of the shed and round three parks. A bicycle has one gear and nobody pushes you, so what goes up here is
as important as what goes down: they start, they race, they run out of breath on a hill, they fly down the other side of it, somebody
rings a bell behind you, and four of them cross the line with no hands on the bars. Then they ride home.

Made like the other films (`SCRIPT.md`, `WINTER.md`), with the same tools:

```
python3 trailer/make_trailer.py --film bike              # -> trailer/work/bike/riga-downhill-bike-trailer-en.mp4
python3 trailer/make_trailer.py --film bike --stills     # only look at the shots
python3 trailer/make_trailer.py --film bike --size portrait    # 1080x1920, for phones; --size ultrawide for 2580x1080 (2.39:1)
```

The shots are in `film/bike.js` (what they share with the skis in `film/ride.js`), the words in `film/cards-rides.js`, the music and the sounds in
`score_rides.py`. The pedals turn as fast as the chain and the back wheel say, except where nobody pedals.

**The grid.** ♩ = 160, 4/4, 60 bars of 1.5 s.

| bars | time | picture | music |
|---|---|---|---|
| 1–4 | 0:00 | the shed: a wheel spinning, the bars and the bell | ticking freewheel, a bell, the first notes |
| 5–8 | 0:06 | the Orlyonok in four colours, the Lastochka in four | bass, claps and a guitar find the beat |
| 9–12 | 0:12 | Ilze · Andris · Inga · you | one bar each: whistle, trombone, clarinet, accordion |
| 13–16 | 0:18 | 3 · 2 · 1: the line, the pedal, the eyes. AIZIET! at 0:22.5 | three knocks, a shout, and a run up |
| 17–24 | 0:24 | Arkādijas parks: off, the chase, the pedals | the tune |
| 25–28 | 0:36 | Mežaparks: from above, then between the trunks | the second tune, long notes |
| 29–32 | 0:42 | the hill, and a red face | half as fast, a step at a time |
| 33–36 | 0:48 | down | everything at once |
| 37–40 | 0:54 | ding, ding: Ilze goes by and waves | the bell has the tune |
| 41–46 | 1:00 | Bastejkalns: the bend, the crowd, wheel to wheel | the tune, a step higher |
| 47–50 | 1:09 | four abreast | climbing |
| 51–52 | 1:15 | the line; no hands | one chord |
| 53–60 | 1:18 | home, with the sun going down | the tune, slowly |

## The score

*Zvaniņš* ("the little bell"). Original, written for this film. `score_rides.py` reads the lead line and the chords from here. The
first two notes of the tune are the bell.

```abc
X:1
T:Zvaniņš
C:Original score for the Riga Downhill bicycle trailer
M:4/4
L:1/8
Q:1/4=160
K:D
% 1-4 the shed
"D" z8 | "D" d' d' z4 z2 |"G" d' d' z a b a g2 |"A" e2 f2 a4 |
% 5-8 two bicycles
"D" d' d' z a f a d2 |"G" b b z g d g b2 |"D" d' d' z a f a d'2 |"A" c' b a g e4 |
% 9-12 four riders
"D" d' d' z a f a d'2 |"G" b b z g d g b2 |"Em" g g z e B e g2 |"A7" a b c' d' e'2 z2 |
% 13-16 three, two, one, AIZIET
"A" a4 z4 |"A" a4 z4 |"A" a4 z4 |"A7" e'4 z4 |
% 17-24 the tune
"D" d' d' z a f a d'2 |"G" b b z g d g b2 |"A" c' c' z a e a c'2 |"D" d' a f e d4 |
"Bm" d' d' z b f b d'2 |"G" b b z g d g b2 |"A7" a b c' d' e' c' a2 |"D" d'2 f'2 d'4 |
% 25-28 the pines
"Bm" f4 b4 |"G" d' c' b a g4 |"D" f4 a4 |"A" e' d' c' b a4 |
% 29-32 uphill
"Em" e2 z2 e2 z2 |"Bm" f2 z2 f2 z2 |"G" g2 z2 b2 z2 |"A7" a2 b2 c'2 e'2 |
% 33-36 down
"D" f'4 e' d' a2 |"G" d'6 b2 |"Bm" f'4 e' d' b2 |"A" e'8 |
% 37-40 ding, ding
"D" z4 d' d' z2 |"G" z4 b b z2 |"A" c' c' z a e a c'2 |"A7" a b c' d' e'4 |
% 41-46 a step higher
[K:E]
"E" e' e' z b g b e'2 |"A" c' c' z a e a c'2 |"B7" d' d' z b f b d'2 |"E" e' b g f e4 |"C#m" e' e' z c' g c' e'2 |"A" c' c' z a e a c'2 |
% 47-52 four abreast, and the line
"E" b2 b2 g' g' e'2 |"A" a2 a2 e' e' c'2 |"B7" f g a b c' d' e' f' |"B7" b2 d'2 f'2 a'2 |"E" [e'g'b']8 |"E" z8 |
% 53-60 home
[K:D]
"D" d'4 a4 |"G" b4 g4 |"A" c'4 e4 |"D" f4 d4 |"Bm" d'4 b4 |"G" b4 d'4 |"A7" c'2 a2 e2 c'2 |"D" d'8 |]
```

## The words

| | en | lv | ru |
|---|---|---|---|
| 0:03 | Rīga, summer 1986. | Rīga, 1986. gada vasara. | Рига, лето 1986. |
| 0:06 | The Orlyonok. Any colour you can find. | Orļonok. Jebkurā krāsā, kādu vari dabūt. | Орлёнок. Любого цвета, какой найдёшь. |
| 0:09 | The Lastochka. The same, for girls. Just as fast. | Lastočka. Tas pats meitenēm. Tikpat ātrs. | Ласточка. То же для девочек. И такая же быстрая. |
| 0:33 | One gear. Two legs. | Viens ātrums. Divas kājas. | Одна передача. Две ноги. |
| 0:42 | Nobody pushes you up a hill. | Kalnā neviens nestumj. | В гору никто не толкает. |
| 0:48 | Down is free. | Lejup par brīvu. | Вниз бесплатно. |
| 0:55 | Ding, ding. | Dzin, dzin. | Дзинь, дзинь. |
| 1:18 | Home before dark. | Mājās pirms tumsas. | Домой до темноты. |
| 1:24 | Now with pedals. | Tagad ar pedāļiem. | Теперь с педалями. |

The Latvian and the Russian are first drafts and want a native reader.
