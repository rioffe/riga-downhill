# Riga Downhill

A Three.js game about the plywood go-karts we built as kids in 1980s Riga: bearings for wheels, a rope on the front axle for steering, painted in Formula 1 colours, raced down the hills of the city's parks.

**Play:** https://rioffe.github.io/riga-downhill/

1. **Build** – wheelbase, bearings and ballast, each a trade-off.
2. **Paint** – colour scheme, stripes, race number.
3. **Crew** – your racing name and three rivals from the block.
4. **Hill** – Arkādijas parks, Mežaparks or Bastejkalns.

**Winter:** the switch at the top of the garage turns the karts into sleds and puts snow on all three hills. A sled has no steering: you lean and dig a heel into the snow, and only hold on to the rope. Everyone gets winter clothes: a puffer jacket, a ski suit, a sheepskin or a patterned sweater, a coat with a fur collar for girls, fur hats, scarves, felt boots or moon boots, and mittens. Best times are kept apart from the summer ones.

**Bicycles and skis:** a second switch, under the season, gives summer karts or bicycles and winter sleds or skis. The bicycle is the Orlyonok, in your colours; girls ride the Lastochka, with a low frame, a chain case and a net over the back wheel. The skis are wooden cross-country ones with bamboo poles. These races go up as well as down through the same three parks, and nobody pushes you: hold ↑ to pedal or stride, and let go to get your breath back. Sprocket, tyres and fittings, or ski length, wax and bindings, are the trade-offs. Each ride has its own best times.

## Controls

| Key | Action |
| --- | --- |
| ← → / A D | Pull the rope (steer). On a sled: lean and dig in a heel. On a bicycle or skis: steer |
| ↓ / S | Drag your feet, or both heels (brake). Back-pedal, or snowplough |
| Space / ↑ | Tap at the start so your friend pushes you off. On a bicycle or skis: hold to pedal or stride |
| B | Bicycle bell |
| R | Back onto the path |
| Esc / P | Pause |

Gamepads and on-screen touch buttons work too.

The game speaks English, Latvian and Russian: it starts in your browser's language, and EN, LV and RU in the garage change it. A link can ask for one, `?lang=lv`.

## Development

No build step: plain ES modules. Serve the folder with `python3 -m http.server` and open `localhost:8000` (opening the file directly won't work, browsers block modules on `file://`).

| File | What's in it |
| --- | --- |
| `index.html` | UI, input, sound, race loop, camera |
| `js/sim.js` | Physics, tracks, AI. No rendering |
| `js/world.js` | The parks: terrain, path, furniture, crowd |
| `js/riga.js` | Riga on the horizon: a small model of the Old Town, drawn once into the backdrop |
| `js/foliage.js` | Procedural trees, grass, wind |
| `js/kart.js` | Karts and kids (posed with IK) |
| `js/sled.js` | Sleds, and how you ride one |
| `js/bike.js` | The Orlyonok and the Lastochka, and how you ride them. The Orlyonok's design, and the way fingers close round a handlebar (`js/driver.js`), come from [Kashtan](https://github.com/rioffe/kashtan) (MIT) |
| `js/seat.js` | Clothes on a saddle: trousers give way to it, a dress falls over it as cloth |
| `js/ski.js` | Wooden skis, bindings and poles; striding, double poling, the crouch and the snowplough |
| `js/winter.js`, `js/fur.js` | Winter clothes, boots, mittens, scarves; fur |
| `js/scarf.js` | The scarf: one knitted band, simulated as a chain that hangs, rests on the coat and flies in the wind. Snowmen wear the same one |
| `js/braids.js` | Two braids over winter clothes: chains like the scarf, which hang over it and lie on the coat |
| `js/snow.js`, `js/trails.js` | Snow on the ground and on everything else, snowmen, the New Year's tree; the tracks sleds leave |
| `js/hats.js` | Helmets, caps, knitted beanies and fur hats, fitted to the head, with the hair pressed under them |
| `js/clothes.js` | A dress, dungarees, a cardigan, two braids, ribbons, socks, sandals and beads, cut from the models' own shirts and jeans |
| `js/driver.js` | Optional realistic people: skinned characters, posed with the same targets |
| `js/lang.js` | Every word on the screen, in English, Latvian and Russian |
| `js/garage.js` | The shed |
| `js/render.js` | Quality levels, sky, haze, bloom, sun shafts, film grade |
| `js/assets.js`, `js/fx.js` | Texture loading; dust, sparks, pollen |

- `node test/sim.mjs` races AI karts, sleds, bicycles and skis on every hill headlessly and fails if any of them doesn't finish. `node test/sim.mjs bike` races only one kind.
- `node test/trees.mjs` rolls karts, sleds, bicycles and skis at every tree, lamp and bench and fails if any part of one gets inside.
- `node test/lang.mjs` checks that no language is missing any words.
- `index.html?race&auto&sim=600` skips the garage, puts your kart on autopilot and fast-forwards 600 frames. Add `&season=winter` for sleds, `&ride=bike` or `&ride=ski` for those, `&hill=meza` to choose a hill and `&q=low|medium|high` to fix the graphics quality.
- `python3 trailer/make_trailer.py` makes the trailer from the game itself. The script, the score and how it works are in [trailer/SCRIPT.md](trailer/SCRIPT.md). There are three more: `--film winter` has sleds and New Year's Eve ([trailer/WINTER.md](trailer/WINTER.md)), `--film bike` the bicycles ([trailer/BIKE.md](trailer/BIKE.md)) and `--film ski` the skis ([trailer/SKI.md](trailer/SKI.md)).
- The realistic people are not under this repository's MIT licence, see [their terms](assets/people/LICENSE.txt). The game uses modelled kids for anyone missing. `assets/kid.glb` and `assets/kid-girl.glb` drive the player's kart, built with `hair=none tops=tee,knit,flannel`. Their hairstyles for the Rider tab are separate models in `assets/people/hair/`, built with `only=hair` and listed in its `index.json`; the game dyes them. `assets/people/index.json` lists the others by id (the rivals' ids, plus `toms`, `liga`, `edgars` and `dace`, who push the karts), and each needs `<id>.glb` and a light `<id>-lite.glb` for standing beside the road. Build them from [Humanoit](https://github.com/azakhary/humanoit) "Game-ready GLB" exports (plain bone names): `node tools/shrink-character.mjs export.glb assets/people/ilze.glb <folder with node_modules> [lite] size=0.955 girth=0.94 head=1.03 scalp=#a98a52`. Add `tops=tee,knit,flannel wardrobe=<folder>` for sweaters and flannels, where the folder's `knit.glb` is an export of the same body wearing the Slouch knit; a look picks one with `top`, and `knit` sets the sweater's pattern. It needs `three`, `meshoptimizer` and ffmpeg. Then `node tools/pack-character.mjs <folder with node_modules> <model.glb>...` compresses them for the web (needs cwebp). `assets/legs.glb` is the bare lower leg that shows under a dress and in sandals: `node tools/legs.mjs export.glb assets/legs.glb <folder with node_modules>`.
- The models share one head. `js/faces.js` gives each girl a face, a height and a build of her own as she is loaded. Blinks, smiles, frowns and teeth (`js/expressions.js`, only used by the trailers so far) come from one full Humanoit export with its face shapes: `node tools/faces.mjs export.glb assets/expressions.bin <folder with node_modules>`.

The original idea is in [setting.md](setting.md).

## License
[MIT](LICENSE), except any character made with Humanoit (`assets/kid.glb`, `assets/kid-girl.glb`, `assets/legs.glb`, `assets/expressions.bin`, `assets/people/`), which contains Epic Games material under the [Unreal Engine EULA](https://www.unrealengine.com/eula/unrealengine) and is included only as part of this game, see [assets/people/LICENSE.txt](assets/people/LICENSE.txt). Three.js (MIT) and the Google Fonts the page loads (SIL OFL) keep their own licences. Textures and sky are CC0 from Poly Haven, see [assets/CREDITS.md](assets/CREDITS.md).
