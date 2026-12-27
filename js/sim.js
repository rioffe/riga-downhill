// Pure simulation, no rendering or DOM; also run headless by test/sim.mjs
const G = 9.81, PATH_HALF = 4.4, WALL = 33, STEP = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (v, t, r) => v < t ? Math.min(t, v + r) : Math.max(t, v - r);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}

const WHEELBASE = {
  short:  { label: 'Short',  L: 0.95, rate: 9.0, wobble: 1.6, hint: 'Turns on a kopek. Shimmies like mad at speed.' },
  medium: { label: 'Medium', L: 1.15, rate: 7.5, wobble: 1.0, hint: 'One sheet of plywood, cut down the middle. Honest.' },
  long:   { label: 'Long',   L: 1.40, rate: 6.0, wobble: 0.5, hint: 'Steady as a tram. Needs room to turn.' },
};
const BEARINGS = {
  small:  { label: 'Small',  r: 0.070, roll: 0.024, mu: 0.72, hint: 'From a bicycle hub. Grippy, but they grind.' },
  medium: { label: 'Medium', r: 0.090, roll: 0.017, mu: 0.64, hint: 'Swapped for a stack of stamps. Good all round.' },
  large:  { label: 'Large',  r: 0.115, roll: 0.011, mu: 0.56, hint: "From someone's dad at the tractor factory. Fast, slippery." },
};
const BALLAST = {
  light:   { label: 'None',    drag: 0.0052, steer: 1.10, push: 1.15, hint: 'Light and twitchy. Easy to push off.' },
  sandbag: { label: 'Sandbag', drag: 0.0044, steer: 1.00, push: 1.00, hint: 'A sack from the sandpit, tied under the seat.' },
  brick:   { label: 'Bricks',  drag: 0.0037, steer: 0.85, push: 0.80, hint: 'Four bricks. Heavy to push, flies downhill.' },
};
const HILLS = [
  { id: 'arkadijas', name: 'Arkādijas parks', seed: 27, length: 760, grade: 0.11, curv: 1.35, pines: 0.12, density: 0.55, desc: 'Twisty paths between birches and benches.' },
  { id: 'meza', name: 'Mežaparks', seed: 11, length: 1100, grade: 0.095, curv: 0.95, pines: 0.75, density: 0.7, desc: 'Long sweeping run through the pines. Fast.' },
  { id: 'bastejkalns', name: 'Bastejkalns', seed: 2376, length: 480, grade: 0.15, curv: 1.9, pines: 0.08, density: 0.5, desc: 'Short, steep and tight. Hold on to the rope.' },
];

function kartStats(cfg) {
  const wb = WHEELBASE[cfg.wb], br = BEARINGS[cfg.br], bl = BALLAST[cfg.bl];
  const w = wb.rate * bl.steer;
  return { L: wb.L, wheelR: br.r, mu: br.mu, roll: br.roll, drag: bl.drag, maxSteer: 0.42,
    steerK: w * w, steerC: 2 * 0.75 * w, wobble: wb.wobble, push: bl.push };
}

function profile(d, s) {
  const a = Math.abs(d);
  if (a <= PATH_HALF) return 0.04 * (1 - (a / PATH_HALF) ** 2);
  const e = a - PATH_HALF;
  let y = 0.010 * e * e + (a > 24 ? 0.12 * Math.pow(a - 24, 1.5) : 0);
  y += (vnoise(s * 0.05, d * 0.12) - 0.5) * 1.2 * Math.min(1, e / 8);
  return y;
}

function buildTrack(hill) {
  const rnd = mulberry32(hill.seed * 7919 + 1);
  const pre = 24, post = 100, len = hill.length;
  const N = Math.ceil((pre + len + post) / STEP) + 1;
  const A = () => new Float64Array(N);
  const px = A(), pz = A(), tx = A(), tz = A(), sx = A(), sz = A(), H = A(), K = A();
  const ph = [0, 0, 0, 0, 0].map(() => rnd() * Math.PI * 2);
  const gMain = sc => Math.max(0.03, hill.grade * (1 + 0.45 * Math.sin(sc / 80 + ph[3]) + 0.22 * Math.sin(sc / 27 + ph[4])));
  let x = 0, z = 0, th = 0, h = 0;
  for (let i = 0; i < N; i++) {
    const sc = i * STEP - pre;
    let k = 0;
    if (sc > 15 && sc < len - 20) {
      k = hill.curv * (0.016 * Math.sin(sc / 62 + ph[0]) + 0.011 * Math.sin(sc / 29 + ph[1]) + 0.006 * Math.sin(sc / 13 + ph[2]));
      k *= Math.min(1, (sc - 15) / 40) * Math.min(1, (len - 20 - sc) / 40);
      k = clamp(k, -1 / 22, 1 / 22);
    }
    let g;
    if (sc < 0) g = 0.03;
    else if (sc < 20) g = lerp(0.03, gMain(20), sc / 20);
    else if (sc < len) g = gMain(sc);
    else g = lerp(gMain(len), -0.07, clamp((sc - len) / 40, 0, 1));
    const tm = th + k * STEP / 2;
    px[i] = x; pz[i] = z; H[i] = h; K[i] = k;
    tx[i] = Math.sin(tm); tz[i] = Math.cos(tm); sx[i] = tz[i]; sz[i] = -tx[i]; // side = left of travel
    th += k * STEP; x += Math.sin(th) * STEP; z += Math.cos(th) * STEP; h -= g * STEP;
  }
  const T = { N, px, pz, tx, tz, sx, sz, H, K, pre, len, finishS: pre + len, total: (N - 1) * STEP };
  T.sample = function (x, z, hint, out) {
    hint = clamp(hint | 0, 0, N - 1);
    let lo = Math.max(0, hint - 10), hi = Math.min(N - 1, hint + 10), best = hint, bd = Infinity;
    for (let it = 0; it < 10; it++) {
      for (let i = lo; i <= hi; i++) { const dx = x - px[i], dz = z - pz[i], d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
      if (best === lo && lo > 0) { hi = lo - 1; lo = Math.max(0, lo - 20); }
      else if (best === hi && hi < N - 1) { lo = hi + 1; hi = Math.min(N - 1, hi + 20); }
      else break;
    }
    const i = best, dx = x - px[i], dz = z - pz[i];
    const u = dx * tx[i] + dz * tz[i], d = dx * sx[i] + dz * sz[i];
    const s = clamp(i * STEP + u, 0, T.total);
    const f = s / STEP, i0 = Math.min(N - 2, Math.floor(f)), t = f - i0;
    out.i = i; out.s = s; out.d = d; out.h = H[i0] + (H[i0 + 1] - H[i0]) * t + profile(d, s);
    return out;
  };
  const tmp = { i: 0, s: 0, d: 0, h: 0 };
  T.heightAt = (x, z, hint) => T.sample(x, z, hint, tmp).h;
  T.nearest = function (x, z) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < N; i += 3) { const dx = x - px[i], dz = z - pz[i], d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
    return best;
  };
  T.headingAt = i => Math.atan2(tx[i], tz[i]);
  return T;
}

function placeScenery(T, hill) {
  const rnd = mulberry32(hill.seed * 104729 + 7);
  const trees = [], props = [], bushes = [], tmp = { i: 0, s: 0, d: 0, h: 0 };
  const place = (i, d, along) => {
    const x = T.px[i] + T.sx[i] * d + T.tx[i] * along, z = T.pz[i] + T.sz[i] * d + T.tz[i] * along;
    T.sample(x, z, T.nearest(x, z), tmp);
    return { x, z, y: tmp.h, i: tmp.i, d: tmp.d };
  };
  const insideOk = (i, d, f) => { const k = T.K[i]; return !(k * d > 0 && Math.abs(d) > f / Math.abs(k)); };
  for (let i = 2; i < T.N - 2; i += 2) {
    for (const side of [-1, 1]) {
      const n = rnd() < hill.density ? 2 : 1;
      for (let c = 0; c < n; c++) {
        const d = side * (PATH_HALF + 1.4 + Math.pow(rnd(), 1.5) * 32);
        if (!insideOk(i, d, 0.7)) continue;
        const p = place(i, d, (rnd() - 0.5) * STEP * 2);
        if (Math.abs(p.d) < PATH_HALF + 1.1) continue;
        const pine = rnd() < hill.pines;
        trees.push({ ...p, pine, sc: 0.75 + rnd() * 0.6, rot: rnd() * 6.283, r: pine ? 0.28 : 0.2 });
      }
      if (rnd() < 0.7) {
        const d = side * (PATH_HALF + 2.5 + rnd() * 30);
        if (insideOk(i, d, 0.7)) { const p = place(i, d, 0); if (Math.abs(p.d) > PATH_HALF + 1.5) bushes.push({ ...p, sc: 0.6 + rnd() * 1.2 }); }
      }
    }
  }
  for (let s = T.pre + 30; s < T.finishS - 15; s += 26 + rnd() * 22) {
    const i = Math.round(s / STEP), side = rnd() < 0.5 ? -1 : 1;
    if (rnd() < 0.55) props.push({ type: 'lamp', ...place(i, side * (PATH_HALF + 0.7), 0), r: 0.1, side, th: T.headingAt(i) });
    else props.push({ type: 'bench', ...place(i, side * (PATH_HALF + 1.4), 0), r: 0.55, side, th: T.headingAt(i) });
  }
  const obstacles = [...trees, ...props];
  const buckets = new Map();
  for (const o of obstacles) { const b = o.i >> 3; if (!buckets.has(b)) buckets.set(b, []); buckets.get(b).push(o); }
  return { trees, props, bushes, obstacles, buckets };
}

function makeRacer(cfg, T, s, d, extra) {
  const i = Math.round(s / STEP);
  const k = {
    cfg, st: kartStats(cfg), x: T.px[i] + T.sx[i] * d, z: T.pz[i] + T.sz[i] * d, th: T.headingAt(i),
    vx: 0, vz: 0, vf: 0, del: 0, delv: 0, rope: 0, idx: i, s, d, speed: 0, slide: 0, grass: false, brake: false,
    finished: false, time: 0, wob: Math.random() * 10, lane: d, laneTarget: d, laneT: 1, skill: 1, isPlayer: false,
    dragMul: 1, still: 0, hit: 0, spin: 0, walls: 0, crashes: 0, ai: true,
  };
  return Object.assign(k, extra || {});
}

function pushKart(k, dv) {
  const fx = Math.sin(k.th), fz = Math.cos(k.th);
  k.vx += fx * dv; k.vz += fz * dv;
}

const _S = { i: 0, s: 0, d: 0, h: 0 };
function stepKart(k, dt, T, scen, raceTime) {
  const st = k.st;
  // rope -> front axle (spring-damper; the rope is never perfectly tight)
  const spd = Math.hypot(k.vx, k.vz);
  k.wob += dt * (5 + spd * 0.8);
  const wobble = Math.sin(k.wob) * Math.sin(k.wob * 0.37 + 1) * st.wobble * 0.02 * Math.min(1.5, (spd / 12) ** 2);
  const target = st.maxSteer * Math.sign(k.rope) * k.rope * k.rope + wobble;
  k.delv += ((target - k.del) * st.steerK - k.delv * st.steerC) * dt;
  k.del = clamp(k.del + k.delv * dt, -0.5, 0.5);

  const fx = Math.sin(k.th), fz = Math.cos(k.th), rx = -fz, rz = fx;
  let vf = k.vx * fx + k.vz * fz, vl = k.vx * rx + k.vz * rz;
  T.sample(k.x, k.z, k.idx, _S);
  k.idx = _S.i; k.s = _S.s; k.d = _S.d;
  const d0 = _S.d;
  const grass = Math.abs(d0) > PATH_HALF;
  const hF = T.heightAt(k.x + fx * 0.6, k.z + fz * 0.6, k.idx), hB = T.heightAt(k.x - fx * 0.6, k.z - fz * 0.6, k.idx);
  const hR = T.heightAt(k.x + rx * 0.6, k.z + rz * 0.6, k.idx), hL = T.heightAt(k.x - rx * 0.6, k.z - rz * 0.6, k.idx);
  const aF = -G * (hF - hB) / 1.2, aL = -G * (hR - hL) / 1.2;
  const roll = (st.roll + (grass ? 0.085 : 0)) * G;
  const brake = (k.brake || k.finished) ? 4.2 : 0;
  vf += (aF - st.drag * k.dragMul * vf * Math.abs(vf)) * dt;
  const res = (roll + brake) * dt;
  vf = Math.abs(vf) <= res ? 0 : vf - Math.sign(vf) * res;
  vl += aL * dt;
  const grip = st.mu * (grass ? 0.75 : 1) * G * dt;
  if (Math.abs(vl) <= grip) { vl = 0; k.slide = 0; }
  else { k.slide = (Math.abs(vl) - grip) / dt / G; vl -= Math.sign(vl) * grip; vf -= Math.sign(vf) * Math.min(Math.abs(vf), grip * 0.25); }
  k.vx = fx * vf + rx * vl; k.vz = fz * vf + rz * vl;
  k.th -= vf * Math.tan(k.del) / st.L * dt;
  k.x += k.vx * dt; k.z += k.vz * dt;
  k.vf = vf; k.grass = grass; k.spin += vf * dt / st.wheelR;

  // hedges / steep banks at the edge of the park
  if (Math.abs(d0) > WALL) {
    const i = k.idx, sgn = Math.sign(d0), over = Math.abs(d0) - WALL;
    k.x -= T.sx[i] * sgn * over; k.z -= T.sz[i] * sgn * over;
    const vn = (k.vx * T.sx[i] + k.vz * T.sz[i]) * sgn;
    if (vn > 0) { k.vx -= T.sx[i] * sgn * vn * 1.3; k.vz -= T.sz[i] * sgn * vn * 1.3; k.walls++; }
  }
  // end of the run-out: hay bales
  if (k.s > T.total - 6) {
    const i = Math.min(T.N - 1, k.idx), vt = k.vx * T.tx[i] + k.vz * T.tz[i];
    if (vt > 0) { k.vx -= T.tx[i] * vt; k.vz -= T.tz[i] * vt; }
  }
  // trees, lamp posts, benches: two circles along the kart
  const b0 = k.idx >> 3;
  for (let b = b0 - 1; b <= b0 + 1; b++) {
    const list = scen.buckets.get(b); if (!list) continue;
    for (const o of list) {
      for (const off of [0.42, -0.42]) {
        const cx = k.x + Math.sin(k.th) * off * st.L, cz = k.z + Math.cos(k.th) * off * st.L;
        const dx = cx - o.x, dz = cz - o.z, rr = o.r + 0.38, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-6) continue;
        const dd = Math.sqrt(d2), nx = dx / dd, nz = dz / dd;
        k.x += nx * (rr - dd); k.z += nz * (rr - dd);
        const vn = k.vx * nx + k.vz * nz;
        if (vn < 0) {
          k.vx -= 1.35 * vn * nx; k.vz -= 1.35 * vn * nz;
          k.vx *= 0.8; k.vz *= 0.8;
          k.delv += (Math.random() - 0.5) * 8;
          k.hit = Math.max(k.hit, -vn); k.crashes++;
        }
      }
    }
  }
  k.speed = Math.hypot(k.vx, k.vz);
  if (!k.finished && k.s >= T.finishS) { k.finished = true; k.time = raceTime; }
}

function collideKarts(rs) {
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
    const A = rs[a], B = rs[b], dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz, R = 1.15;
    if (d2 >= R * R || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = (R - d) / 2;
    A.x -= nx * push; A.z -= nz * push; B.x += nx * push; B.z += nz * push;
    const rel = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
    if (rel < 0) {
      const j = -rel * 0.65;
      A.vx -= nx * j; A.vz -= nz * j; B.vx += nx * j; B.vz += nz * j;
      A.hit = Math.max(A.hit, -rel * 0.6); B.hit = Math.max(B.hit, -rel * 0.6);
      A.delv += (Math.random() - 0.5) * 4; B.delv += (Math.random() - 0.5) * 4;
    }
  }
}

// AI: pure pursuit on a wandering lane, braking with its feet before tight bends
function aiControl(k, dt, T, racers) {
  const st = k.st, spd = k.speed;
  const fx = Math.sin(k.th), fz = Math.cos(k.th), rx = -fz, rz = fx;
  k.laneT -= dt;
  if (k.laneT < 0) { k.laneT = 2 + Math.random() * 3; k.laneTarget = (Math.random() - 0.5) * 4.6; }
  // prefer the inside of upcoming bends
  const ia = Math.min(T.N - 1, k.idx + 8);
  const inside = clamp(T.K[ia] * 90, -1.8, 1.8);
  k.lane = approach(k.lane, clamp(k.laneTarget * 0.6 + inside, -3, 3), dt * 1.2);
  for (const o of racers) {
    if (o === k) continue;
    const ox = o.x - k.x, oz = o.z - k.z, ahead = ox * fx + oz * fz, side = ox * rx + oz * rz;
    if (ahead > 0 && ahead < 7 && Math.abs(side) < 1.8) k.lane = clamp(k.lane + (side > 0 ? 1 : -1) * dt * 2.5, -3.4, 3.4);
  }
  const ld = clamp(5 + spd * 0.7, 5, 18);
  const j = Math.min(T.N - 1, k.idx + Math.round(ld / STEP));
  const tx = T.px[j] + T.sx[j] * k.lane, tz = T.pz[j] + T.sz[j] * k.lane;
  const dx = tx - k.x, dz = tz - k.z, dist = Math.max(1, Math.hypot(dx, dz));
  const alpha = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  const want = Math.atan(2 * st.L * Math.sin(alpha) / dist);
  const r = clamp(want / st.maxSteer, -1, 1);
  k.rope = approach(k.rope, Math.sign(r) * Math.sqrt(Math.abs(r)), dt * 3.5);
  let kmax = 1e-4;
  for (let m = 0; m < 22; m++) kmax = Math.max(kmax, Math.abs(T.K[Math.min(T.N - 1, k.idx + m)]));
  const safe = Math.sqrt(st.mu * G * 0.8 / kmax) * k.skill;
  k.brake = !k.finished && spd > safe + 0.6;
  // stranded against a tree or across the path: turn the kart back towards it and scoot with the feet, backing off now and then
  const freed = spd > 2.2 && !k.grass;
  k.still = k.finished || k.s < T.pre + 16 || (k.still > 1 ? freed : spd > 0.6) ? 0 : k.still + dt;
  if (k.still > 1) {
    k.th -= clamp(alpha, -1, 1) * 1.6 * dt; k.brake = false;
    const back = k.still % 5 > 4;
    if (spd < 2.4 && (back || Math.abs(alpha) < 1)) pushKart(k, (back ? -3.5 : 3.5) * dt);
  }
  // a friend runs alongside and pushes at the start
  if (k.s < T.pre + 16 && spd < 5.6 * k.skill * st.push) pushKart(k, 4.2 * st.push * dt);
}

export {
  G, PATH_HALF, WALL, STEP, clamp, lerp, approach, mulberry32, hash2, vnoise, WHEELBASE, BEARINGS, BALLAST, HILLS, kartStats, profile, buildTrack, placeScenery, makeRacer, pushKart, stepKart, collideKarts, aiControl,
};
