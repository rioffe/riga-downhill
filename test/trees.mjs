// Headless check that nothing solid lets a kart through: karts, sleds, bicycles and skis of every length are rolled at every tree, lamp, bench and urn from all round,
// and no wheel, corner of the deck or bumper may end a step inside it. Also: nothing solid reaches the asphalt.
import * as sim from '../js/sim.js';
let fail = 0;
for (const hill of sim.HILLS) {
  const T = sim.buildTrack(hill), scen = sim.placeScenery(T, hill), tmp = {}; let deep = 0, runs = 0, hits = 0, near = 9;
  for (const o of scen.obstacles) { T.sample(o.x, o.z, T.nearest(o.x, o.z), tmp); near = Math.min(near, Math.abs(tmp.d) - o.r - sim.PATH_HALF); }
  scen.obstacles.forEach((o, n) => {
    const near = T.nearest(o.x, o.z); T.sample(o.x, o.z, near, tmp); if (Math.abs(tmp.d) > sim.WALL - 3 || tmp.s > T.total - 12) return;
    for (let a = 0; a < 8; a++) {
      const wb = ['short', 'medium', 'long'][(n + a) % 3], k = sim.makeRacer({ wb, br: 'medium', bl: 'sandbag', sled: a === 4 || a === 5, ride: ['bike', 'ski'][a - 6] }, T, 20, 0), L = k.st.L, go = n + a * Math.PI / 3, turn = a % 2 ? 1.3 : 0, miss = ((n * 7 + a) % 5 - 2) * .2; // some come sideways, some off centre
      Object.assign(k, { th: go + turn, x: o.x - Math.sin(go) * 3 + Math.cos(go) * miss, z: o.z - Math.cos(go) * 3 - Math.sin(go) * miss, vx: Math.sin(go) * 9, vz: Math.cos(go) * 9, idx: near }); runs++;
      // the start may stand in something else: let it be pushed clear first
      const shape = (a > 5 ? [[k.st.wide - .05, L / 2], [k.st.wide - .05, -L / 2], [k.st.wide - .05, 0]] : [[.44, L / 2], [.44, -L / 2], [.23, L / 2 + .3], [.25, -L / 2 - .19], [.25, 0], [.25, L / 4], [.25, -L / 4]]).flatMap(([x, z]) => [[x, z], [-x, z]]);
      for (let s = 0; s < 90; s++) {
        sim.stepKart(k, 1 / 120, T, scen, 0);
        const c = Math.cos(k.th), q = Math.sin(k.th); for (const [x, z] of shape) deep = Math.max(deep, o.r - Math.hypot(k.x + q * z + c * x - o.x, k.z + c * z - q * x - o.z));
      }
      if (k.crashes) hits++;
    }
  });
  const ok = deep < .1 && near > 0 && hits > runs * .8; if (!ok) fail++;
  const r = scen.trees.map(t => t.r); console.log(`${ok ? 'ok  ' : 'FAIL'} ${hill.name}: ${scen.obstacles.length} solid things, trunks ${Math.min(...r).toFixed(2)}–${Math.max(...r).toFixed(2)} m, ${runs} runs, ${hits} hit, deepest ${(deep * 100).toFixed(0)} cm, clear of the asphalt by ${(near * 100).toFixed(0)} cm`);
}
process.exit(fail ? 1 : 0);
