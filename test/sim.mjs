// Headless check: extracts the SIM section of index.html and races AI karts on every hill.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.split('// ==SIM-BEGIN==')[1].replace(/^.*\n/, '').split('// ==SIM-END==')[0];
const sim = new Function(src + '\nreturn {HILLS,buildTrack,placeScenery,makeRacer,stepKart,collideKarts,aiControl,kartStats,STEP,PATH_HALF};')();
const builds = [
  { wb: 'short', br: 'small', bl: 'light', skill: 0.95 },
  { wb: 'medium', br: 'medium', bl: 'sandbag', skill: 0.93 },
  { wb: 'long', br: 'large', bl: 'brick', skill: 0.9 },
  { wb: 'medium', br: 'large', bl: 'sandbag', skill: 0.98 },
];
let fail = 0;
for (const hill of sim.HILLS) {
  const T = sim.buildTrack(hill), scen = sim.placeScenery(T, hill);
  const slots = [[T.pre - 3, 1.6], [T.pre - 3, -1.6], [T.pre - 7.5, 1.6], [T.pre - 7.5, -1.6]];
  const rs = builds.map((b, i) => sim.makeRacer(b, T, slots[i][0], slots[i][1], { skill: b.skill, laneTarget: slots[i][1] }));
  let t = 0, maxD = 0, vmax = 0, grassT = 0;
  const dt = 1 / 60, sub = 2;
  while (t < 400 && !rs.every(k => k.finished)) {
    for (const k of rs) sim.aiControl(k, dt, T, rs);
    for (let s = 0; s < sub; s++) { for (const k of rs) sim.stepKart(k, dt / sub, T, scen, t); sim.collideKarts(rs); }
    t += dt;
    for (const k of rs) { maxD = Math.max(maxD, Math.abs(k.d)); vmax = Math.max(vmax, k.speed); if (k.grass) grassT += dt; }
  }
  let kmax = 0; for (let i = 0; i < T.N; i++) kmax = Math.max(kmax, Math.abs(T.K[i]));
  console.log(`${hill.name}: ${T.N} samples, drop ${(T.H[0] - T.H[T.N - 1]).toFixed(0)} m, min radius ${(1 / kmax).toFixed(0)} m, ${scen.trees.length} trees, ${scen.props.length} props`);
  rs.forEach((k, i) => console.log(`  kart${i} ${builds[i].wb}/${builds[i].br}/${builds[i].bl}: ${k.finished ? k.time.toFixed(1) + 's' : 'DNF at s=' + k.s.toFixed(0)}  crashes=${k.crashes} walls=${k.walls}`));
  console.log(`  max |d| ${maxD.toFixed(1)} m, top speed ${(vmax * 3.6).toFixed(0)} km/h, total grass time ${grassT.toFixed(1)}s`);
  if (!rs.every(k => k.finished)) fail++;
}
process.exit(fail ? 1 : 0);
