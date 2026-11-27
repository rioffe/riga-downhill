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

Everything is in `index.html` (no build step). Serve the folder with `python3 -m http.server` and open `localhost:8000`.

- `node test/sim.mjs` races AI karts on every hill headlessly and fails if any kart doesn't finish.
- `index.html?race&auto&sim=600` skips the garage, puts your kart on autopilot and fast-forwards 600 frames.

The original idea is in [setting.md](setting.md).

## License
[MIT](LICENSE). Three.js (MIT) and the Google Fonts the page loads (SIL OFL) keep their own licences.
