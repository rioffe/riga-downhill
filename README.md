# Riga Downhill

A Three.js game about the plywood go-karts we built as kids in 1980s Riga: bearings for wheels, a rope on the front axle for steering, painted in Formula 1 colours, raced down the hills of the city's parks.

**Play:** https://rioffe.github.io/riga-downhill/

1. **Build** – wheelbase, bearings and ballast, each a trade-off.
2. **Paint** – colour scheme, stripes, race number.
3. **Crew** – your racing name and three rivals from the block.
4. **Hill** – Arkādijas parks, Mežaparks or Bastejkalns.

## Controls

| Key | Action |
| --- | --- |
| ← → / A D | Pull the rope (steer) |
| ↓ / S | Drag your feet (brake) |
| Space / ↑ | Tap at the start so your friend pushes you off |
| R | Back onto the path |
| Esc / P | Pause |

Gamepads and on-screen touch buttons work too.

## Development

No build step: plain ES modules. Serve the folder with `python3 -m http.server` and open `localhost:8000` (opening the file directly won't work, browsers block modules on `file://`).

| File | What's in it |
| --- | --- |
| `index.html` | UI, input, sound, race loop, camera |
| `js/sim.js` | Physics, tracks, AI. No rendering |
| `js/world.js` | The parks: terrain, path, furniture, crowd, skyline |
| `js/foliage.js` | Procedural trees, grass, wind |
| `js/kart.js` | Karts and kids (posed with IK) |
| `js/garage.js` | The shed |
| `js/render.js` | Quality levels, sky, haze, bloom, sun shafts, film grade |
| `js/assets.js`, `js/fx.js` | Texture loading; dust, sparks, pollen |

- `node test/sim.mjs` races AI karts on every hill headlessly and fails if any kart doesn't finish.
- `index.html?race&auto&sim=600` skips the garage, puts your kart on autopilot and fast-forwards 600 frames. Add `&hill=meza` to choose a hill and `&q=low|medium|high` to fix the graphics quality.

The original idea is in [setting.md](setting.md).

## License
[MIT](LICENSE). Three.js (MIT) and the Google Fonts the page loads (SIL OFL) keep their own licences. Textures and sky are CC0 from Poly Haven, see [assets/CREDITS.md](assets/CREDITS.md).
