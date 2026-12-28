// Headless check: races AI karts, sleds, bicycles and skis on every hill. One kind only: node test/sim.mjs bike
import * as sim from '../js/sim.js';
const only = process.argv[2];
const builds = [
  { wb: 'short', br: 'small', bl: 'light', skill: 0.95 },
  { wb: 'medium', br: 'medium', bl: 'sandbag', skill: 0.93 },
  { wb: 'long', br: 'large', bl: 'brick', skill: 0.9 },
  { wb: 'medium', br: 'large', bl: 'sandbag', skill: 0.98 },
];
let fail = 0;
for (const ride of ['kart', 'sled', 'bike', 'ski'].filter(r => !only || r === only)) for (const h of sim.HILLS) {
  const sled = ride === 'sled', own = ride === 'bike' || ride === 'ski', cold = sled || ride === 'ski', hill = own ? { ...h, course: ride } : h;
  const T = sim.buildTrack(hill), scen = sim.placeScenery(T, hill);
  const slots = sim.startGrid(T);
  const rs = builds.map((b, i) => sim.makeRacer({ ...b, sled, ride }, T, slots[i][0], slots[i][1], { skill: b.skill, laneTarget: slots[i][1] }));
  let t = 0, maxD = 0, vmax = 0, grassT = 0;
  const dt = 1 / 60, sub = 2;
  const breath = [1, 0];
  while (t < 400 && !rs.every(k => k.finished)) {
    for (const k of rs) sim.aiControl(k, dt, T, rs, scen);
    for (let s = 0; s < sub; s++) { for (const k of rs) sim.stepKart(k, dt / sub, T, scen, t); sim.collideKarts(rs); }
    t += dt;
    for (const k of rs) { maxD = Math.max(maxD, Math.abs(k.d)); vmax = Math.max(vmax, k.speed); if (k.grass) grassT += dt; breath[0] = Math.min(breath[0], k.breath); }
  }
  let kmax = 0; for (let i = 0; i < T.N; i++) kmax = Math.max(kmax, Math.abs(T.K[i]));
  console.log(`${hill.name}, ${ride}: ${T.N} samples, drop ${(T.H[0] - T.H[T.N - 1]).toFixed(0)} m, climbs ${T.climb.toFixed(0)} m, steepest up ${(T.steep * 100).toFixed(1)}%, min radius ${(1 / kmax).toFixed(0)} m, ${scen.trees.length} trees, ${scen.props.length} props`);
  rs.forEach((k, i) => console.log(`  ${ride}${i} ${builds[i].wb}/${builds[i].br}/${builds[i].bl}: ${k.finished ? k.time.toFixed(1) + 's' : 'DNF at s=' + k.s.toFixed(0)}  crashes=${k.crashes} walls=${k.walls}`));
  console.log(`  max |d| ${maxD.toFixed(1)} m, top speed ${(vmax * 3.6).toFixed(0)} km/h, total ${cold ? 'deep snow' : 'grass'} time ${grassT.toFixed(1)}s${own ? `, breath down to ${breath[0].toFixed(2)}` : ''}`);
  if (!rs.every(k => k.finished)) fail++;
}
process.exit(fail ? 1 : 0);
