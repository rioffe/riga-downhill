// Skinned characters made in Humanoit, posed with the same targets as the modelled kids. All of them are optional:
// assets/kid.glb and kid-girl.glb drive the player's kart, with a hairstyle from assets/people/hair (its index.json lists them), assets/people/index.json lists the rest, e.g. ["andris", "ilze"], each with a
// full andris.glb for the karts and a light andris-lite.glb for the roadside. Whoever is missing stays a modelled kid.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { press } from './hats.js';
import { wear, twoBraids, iron, mend, undercoat, setLegs, hasLegs, TOPS } from './clothes.js';
import { COATS, mittens } from './winter.js';
import { PEOPLE, reface } from './faces.js';
import { expressive } from './expressions.js';
import { yieldTo, fallingSkirt } from './seat.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const PALM_ = .065, SOLE_ = .058; // how far the grip sits past the wrist, and the foot target past the ankle
const sources = new Map(), hatHair = new Map();
/** Which model a look gets: its `driver` (true is the player), light if `lite`. */
const keyOf = look => look.driver === true ? (look.girl ? 'kid-girl' : 'kid') : look.driver ? look.driver + (look.lite ? '-lite' : '') : '';
/** How a model was reshaped: {size, girth, head}. Its vertices are stored in units of `unit` metres. */
export const buildOf = look => ({ size: 1, girth: 1, head: 1, unit: 1, ...shape(sources.get(keyOf(look))) });
const shape = s => { let u; s?.traverse(o => { if (o.userData.size) u = o.userData; }); return u; };
export let cuts = []; // hairstyles the player can pick
export let people = []; // ids with a model, for the crowd to draw from

// All the models have one body, a broad-shouldered one. The girls get a slighter build here: shoulders further in, everything but the head thinner.
const GIRLS = new Set(['kid-girl', 'ilze', 'inga', 'liga', 'dace']);
/** For the bones whose name matches: how wide, how deep and (limbs) how thick what hangs on them becomes, or the size of the whole. */
const SLIGHT = [[/^Hips$/, { x: .86, z: .86 }], [/^Spine$/, { x: .8, z: .82 }], [/^Spine1$/, { x: .77, z: .82 }], [/^Spine2$/, { x: .76, z: .84 }], [/^Neck$/, { x: .86, z: .9 }], [/Shoulder$/, { thick: .8 }], [/ForeArm$/, { thick: .8 }], [/Arm$/, { thick: .73 }], [/Hand/, { all: .9 }], [/UpLeg$/, { thick: .83 }], [/Leg$/, { thick: .83 }], [/Foot|Toe/, { x: .92, z: .97 }]];
const NARROW = { Arm: .75, UpLeg: .9 }; // how far out the shoulders and hips are
function slighter(scene, me = {}) { // me: one of PEOPLE, with a height and build of her own
  const tall = me.size || 1, big = me.head || 1, torso = me.torso || 1, limbs = me.limbs || 1, out = { Arm: NARROW.Arm * (me.shoulders || 1), UpLeg: NARROW.UpLeg * (me.hips || 1) };
  scene.updateMatrixWorld(true); const info = shape(scene) || {}, girth = info.girth || 1, soft = f => Math.min(1, f / girth), bones = new Set(), meshes = [], M = new THREE.Matrix4(), one = V(1, 1, 1);
  scene.traverse(o => { if (o.isSkinnedMesh) { meshes.push(o); for (const b of o.skeleton.bones) bones.add(b); } });
  const J = new Map(), how = b => SLIGHT.find(([re]) => re.test(b.name))?.[1];
  const visit = (o, up) => { // parents first: where each joint was, and where it goes
    let j = up; if (bones.has(o)) {
      const was = o.getWorldPosition(V()), to = was.clone().multiplyScalar(tall), q = o.getWorldQuaternion(Q());
      if (up) { to.copy(was).sub(up.was).multiplyScalar(tall); const n = /^(Left|Right)(Arm|UpLeg)$/.exec(o.name); if (n) to.x *= out[n[2]]; else if (/Hand./.test(o.name)) to.multiplyScalar(.9); to.add(up.to); }
      j = { was, to, q, how: o.name === 'Head' ? { all: big } : how(o) }; J.set(o, j);
    }
    for (const c of o.children) visit(c, j);
  };
  visit(scene, null);
  for (const [b, j] of J) { const c = b.children.find(c => J.has(c) && /ForeArm$|Hand$|Arm$|Leg$|Foot$/.test(c.name)); if (j.how?.thick && c) { j.axis = J.get(c).was.clone().sub(j.was); j.len = J.get(c).to.clone().sub(j.to).length() / j.axis.length(); j.axis.normalize(); j.turn = Q().setFromUnitVectors(j.axis, J.get(c).to.clone().sub(j.to).normalize()); } }
  const v = V(), d = V(), a = V(), sum = V(), back = new THREE.Matrix4(), stored = new Map(); // (the parts share a skeleton: its bones are set once)
  for (const { skeleton: k } of meshes) if (!stored.has(k)) stored.set(k, new THREE.Matrix4().multiplyMatrices(k.bones[0].matrixWorld, k.boneInverses[0]));
  for (const m of meshes) {
    const B = m.skeleton.bones, js = B.map(b => J.get(b)), { position: p, skinIndex: I, skinWeight: G } = m.geometry.attributes, U = stored.get(m.skeleton); back.copy(U).invert(); // the stored vertices, in metres
    const still = js.map(j => (!j.how || j.how.all === 1) && tall === 1 && j.was.distanceTo(j.to) < 1e-6);
    for (let i = 0; i < p.count; i++) {
      let w = 0, moved = false; for (let c = 0; c < 4; c++) { const g = G.getComponent(i, c); w += g; if (g > 0 && !still[I.getComponent(i, c)]) moved = true; } if (!moved) continue;
      v.fromBufferAttribute(p, i).applyMatrix4(U); sum.set(0, 0, 0);
      for (let c = 0; c < 4; c++) {
        const g = G.getComponent(i, c) / w; if (!g) continue; const j = js[I.getComponent(i, c)], h = j.how; d.subVectors(v, j.was).multiplyScalar(j.axis ? 1 : tall);
        if (h?.all) d.multiplyScalar(h.all); else if (h?.x) { d.x *= soft(h.x) * torso; d.z *= soft(h.z) * torso; } else if (j.axis) { const l = d.dot(j.axis); a.copy(j.axis).multiplyScalar(l); d.sub(a).multiplyScalar(soft(h.thick) * limbs * tall).addScaledVector(j.axis, l * j.len).applyQuaternion(j.turn); }
        sum.addScaledVector(d.add(j.to), g);
      }
      sum.applyMatrix4(back); p.setXYZ(i, sum.x, sum.y, sum.z);
    }
  }
  for (const [k, U] of stored) k.boneInverses = k.bones.map(b => M.compose(J.get(b).to, J.get(b).q, one).invert().clone().multiply(U));
  for (const [b, j] of J) { const up = J.get(b.parent); if (up) b.position.copy(j.to).sub(up.to).applyQuaternion(up.q.clone().invert()); else b.position.copy(b.parent.worldToLocal(j.to.clone())); }
  scene.traverse(o => { if (o.userData.size) o.userData = { ...o.userData, size: info.size * tall, head: info.head * big, girth: girth * soft(.84) * torso, hand: .9, torso, limbs }; }); scene.updateMatrixWorld(true);
}

/** Whether a look is a girl's: the models have their own say. */
export const isGirl = look => look.driver && look.driver !== true ? GIRLS.has(look.driver) : !!look.girl;

/** Whether a look's model has what its `top` is made from. */
export const canWear = look => (look.top !== 'dress' || hasLegs()) && (COATS.includes(look.top) ? hasDriver(look) : (TOPS[look.top] || []).every(n => sources.get(keyOf(look))?.getObjectByName(n))); // (what a winter coat is made of can be borrowed)

export const hasDriver = look => sources.has(keyOf(look));
/** Settles once the rivals and the crowd are in; the garage only needs the player. */
export let castReady = Promise.resolve();
export async function loadDriver() {
  const url = f => new URL('../assets/' + f, import.meta.url).href, loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = (key, f) => loader.loadAsync(url(f)).then(g => { const who = key.replace('-lite', ''), me = PEOPLE[who]; if (me) reface(g.scene, me, shape(g.scene)); if (GIRLS.has(who)) slighter(g.scene, me); if (!key.endsWith('-lite')) { const k = shape(g.scene)?.unit || 1, [jeans, shirt, ...top] = ['jeans', 'tee', 'knit', 'knitSleeves'].map(n => { const o = g.scene.getObjectByName(n); return o?.isSkinnedMesh ? o : null; }); if (jeans) mend([jeans], k); if (shirt) mend([shirt], k); if (top[0] && top[1]) mend(top, k); }
    const tee = g.scene.getObjectByName('tee'); if (tee) iron(tee, shape(g.scene)?.unit || 1); sources.set(key, g.scene); return true; }, () => { console.info(`No assets/${f}, using a modelled kid.`); return false; });
  const cast = () => fetch(url('people/index.json')).then(r => r.ok ? r.json() : []).catch(() => []).then(async ids => {
    const ok = await Promise.all(ids.map(async id => (await Promise.all([load(id, `people/${id}.glb`), load(id + '-lite', `people/${id}-lite.glb`)])).every(Boolean))); people = ids.filter((_, i) => ok[i]);
  });
  const player = Promise.all([load('kid', 'kid.glb'), loader.loadAsync(url('legs.glb')).then(g => setLegs(g.scene), () => console.info('No assets/legs.glb: no dresses, sandals or patterned socks.'))]).then(async ([ok]) => { // the rest is only worth asking for if there is a player model
    if (!ok) return; const ids = await fetch(url('people/hair/index.json')).then(r => r.ok ? r.json() : []).catch(() => []);
    const [, ...got] = await Promise.all([load('kid-girl', 'kid-girl.glb'), ...ids.map(id => load('hair-' + id, `people/hair/${id}.glb`))]); cuts = ids.filter((_, i) => got[i]);
    if (cuts.includes('braid')) { let neck = 1.385; sources.get('kid-girl')?.traverse(o => { if (o.name === 'Head') neck = o.getWorldPosition(V()).y; }); sources.set('hair-plaits', twoBraids(sources.get('hair-braid'), 2, neck)); cuts.push('plaits'); }
  });
  await player; castReady = cast(); // the player first, so the garage opens sooner
}

/** Rotation taking a rest frame (direction, pole) to a posed one. */
const basis = (dir, pole, q) => {
  const y = basis.y.copy(dir).normalize(), z = basis.z.copy(pole).addScaledVector(y, -pole.dot(y)).normalize(), x = basis.x.crossVectors(y, z);
  return q.setFromRotationMatrix(basis.m.makeBasis(x, y, z));
};
basis.x = V(); basis.y = V(); basis.z = V(); basis.m = new THREE.Matrix4();

/** Lights both faces of a strand alike; otherwise those seen from behind go dark, which shows in fair hair. */
const strands = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };

const SCALE = 1.04; // of headgear, for a head of size 1
/** Hair as it lies under a hat. `c` is the hat's middle in the rest pose, s the size of the head. */
function flattened(geo, c, s, hat, unit) {
  const g = geo.clone(), p = g.attributes.position, v = V(), get = i => v.fromBufferAttribute(p, i).multiplyScalar(unit).sub(c).divideScalar(SCALE * s);
  let far = 0, wide = 0; for (let i = 0; i < p.count; i += 5) if (get(i).z < -.15) { far++; wide = Math.max(wide, Math.abs(v.x)); } const tail = far > 40 && wide < .075; // only a plait or a ponytail reaches that far back and stays narrow
  const free = g.attributes.free; for (let i = 0; i < p.count; i++) { if (free?.getX(i)) continue; press(get(i), hat, tail).multiplyScalar(SCALE * s).add(c).divideScalar(unit); p.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

const scalps = new Map();
/** Skin tinted under the hair, so gaps between the strands don't look bald. */
function scalped(key, skin, hair, head, colour, unit) {
  const C = .009, p = skin.attributes.position, v = V();
  if (!scalps.has(key)) {
    const cells = new Set(), h = hair.attributes.position, id = (x, y, z) => `${x},${y},${z}`, at = i => { v.fromBufferAttribute(h, i).multiplyScalar(unit); return id(Math.floor(v.x / C), Math.floor(v.y / C), Math.floor(v.z / C)); };
    for (let i = 0; i < h.count; i++) cells.add(at(i));
    const mask = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiplyScalar(unit); if (v.y < head.y + (v.z > head.z + .035 ? .085 : .02)) continue;
      let n = 0; const out = v.z < head.z - .025 ? 4 : 1, dx = v.x - head.x, dy = v.y - head.y - .09, dz = v.z - head.z, l = .012 / Math.hypot(dx, dy, dz); // behind the ears hair stands further off, so look further out
      for (let k = 0; k < out; k++) { const x = Math.floor((v.x + dx * l * k) / C), y = Math.floor((v.y + dy * l * k) / C), z = Math.floor((v.z + dz * l * k) / C); let q = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (cells.has(id(x + a, y + b, z + c))) q++; n = Math.max(n, q); }
      mask[i] = Math.min(1, n / 5);
    }
    scalps.set(key, mask);
  }
  const g = skin.clone(), mask = scalps.get(key), c = new Float32Array(p.count * 3), t = [colour.r / .62, colour.g / .4, colour.b / .3];
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = 1 + (Math.min(1, t[k]) - 1) * mask[i] * .85;
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

const lent = new Map();
/** Most of the big models come with only one top. For winter clothes, which are cut from a sweater, the others borrow one: from the kid most like them, taken in to fit, bone by bone. */
function borrow(key, model) {
  if (!lent.has(key)) {
    const me = shape(sources.get(key)) || {}, girl = GIRLS.has(key.replace('-lite', '')), full = s => s.getObjectByName('knit')?.isSkinnedMesh && s.getObjectByName('knitSleeves')?.isSkinnedMesh, odd = k => Math.abs((shape(sources.get(k))?.girth || 1) - (me.girth || 1)) + (k.endsWith('-lite') !== key.endsWith('-lite') ? 1 : 0);
    const from = [...sources.keys()].filter(k => !k.startsWith('hair-') && GIRLS.has(k.replace('-lite', '')) === girl && k !== 'kid' && k !== 'kid-girl' && full(sources.get(k))).sort((a, b) => odd(a) - odd(b))[0], jeans = sources.get(key).getObjectByName('jeans');
    for (const k of [from, key]) sources.get(k)?.updateMatrixWorld(true);
    lent.set(key, !from || !jeans ? null : ['knit', 'knitSleeves'].map(n => {
      const lender = shape(sources.get(from)) || {}, T = (me.torso || 1) / (lender.torso || 1), L = (me.limbs || 1) / (lender.limbs || 1); // let out, or taken in, for how thick each of them is
      const stout = b => { const p = b.getWorldPosition(V()), S = new THREE.Matrix4(); if (/^(Hips|Spine)/.test(b.name)) S.makeScale(T, 1, T); else if (/Shoulder$|Arm$|Leg$/.test(b.name)) { const c = b.children.find(q => q.isBone), a = c ? c.getWorldPosition(V()).sub(p).normalize() : V(0, 1, 0), k = 1 - L; S.set(L + k * a.x * a.x, k * a.x * a.y, k * a.x * a.z, 0, k * a.x * a.y, L + k * a.y * a.y, k * a.y * a.z, 0, k * a.x * a.z, k * a.y * a.z, L + k * a.z * a.z, 0, 0, 0, 0, 1); } return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); };
      const src = sources.get(from).getObjectByName(n), A = src.skeleton.bones, by = Object.fromEntries(jeans.skeleton.bones.map((b, i) => [b.name, i])), size = (me.size || 1) / (shape(sources.get(from))?.size || 1), put = b => new THREE.Matrix4().compose(b.getWorldPosition(V()), b.getWorldQuaternion(Q()), V(1, 1, 1));
      const metres = (o, m = new THREE.Matrix4()) => m.multiplyMatrices(o.skeleton.bones[0].matrixWorld, o.skeleton.boneInverses[0]), back = metres(jeans).invert(), M = A.map(b => stout(jeans.skeleton.bones[by[b.name]]).multiply(put(jeans.skeleton.bones[by[b.name]])).multiply(new THREE.Matrix4().makeScale(size, size, size)).multiply(put(b).invert()).multiply(metres(src)).premultiply(back));
      const g = src.geometry.clone(), P = src.geometry.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight, out = new Float32Array(P.count * 3), idx = new Uint16Array(P.count * 4), v = V(), sum = V();
      for (let i = 0; i < P.count; i++) { sum.set(0, 0, 0); let w = 0; for (let c = 0; c < 4; c++) { const j = I.getComponent(i, c), k = W.getComponent(i, c); idx[i * 4 + c] = by[A[j].name]; if (k) { sum.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(M[j]), k); w += k; } } sum.divideScalar(w || 1).toArray(out, i * 3); }
      g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); return [n, g];
    }));
  }
  const like = model.getObjectByName('jeans'); for (const [n, g] of lent.get(key) || []) { const o = new THREE.SkinnedMesh(g, like.material); o.name = n; o.position.copy(like.position); o.quaternion.copy(like.quaternion); o.scale.copy(like.scale); like.parent.add(o); o.bind(like.skeleton, like.bindMatrix); }
}

/** Same interface as makeKid: {group, pose, head, dispose}. Two extras in the pose: `hips` tilts the pelvis, and with
 *  `sole` (the way the soles face) the feet targets are the ankles, so a foot can be planted on something; toeL, toeR, soleL, soleR, kneeOutL and kneeOutR are for one leg.
 *   mats: {shirt, denim} and maybe {knit, knitSleeves, collar}
 *  for a look whose `top` is 'knit' or 'flannel'; dress(head) adds the headgear, in metres for a head of size 1. */
export function makeDriver(look, mats, dress) {
  const key = keyOf(look), source = sources.get(key); let hairKey = key; if (!source) return null;
  const build = buildOf(look), PALM = PALM_ * build.size * (build.hand || 1), SOLE = SOLE_ * build.size, hs = build.size * build.head;
  const act = look.acts && expressive(source, PEOPLE[key.replace('-lite', '')], build); // (before the copy is made)
  const group = new THREE.Group(), model = clone(source), B = {}, rest = {}, at = {}, own = []; group.add(model); model.updateMatrixWorld(true);
  model.traverse(o => { if (o.isBone || /^(Hips|Spine|Head|Neck)/.test(o.name)) { B[o.name] = o; rest[o.name] = o.getWorldQuaternion(Q()); at[o.name] = o.getWorldPosition(V()); } });
  const hips = at.Hips.clone(); const lift = look.stands ? hips.y - .79 : 0; model.position.sub(hips).y += lift; // origin at the hips, like the modelled kid; on their feet, taller ones have higher hips
  const skull = at.Head.clone().add(V(0, .098, .004).multiplyScalar(hs)), hat = look.hat || 'helmet', hatted = hat !== 'none';
  if (look.driver === true && cuts.length) { // the player's hair is a model of its own, on the same bones
    const cut = 'hair-' + (cuts.includes(look.cut) ? look.cut : cuts[0]), from = sources.get(cut); let wig, skin, grey = 1;
    from.traverse(o => { if (o.isSkinnedMesh) wig = o; if (o.userData.grey) grey = o.userData.grey; }); model.traverse(o => { if (o.name === 'skin') skin = o; });
    const hair = new THREE.SkinnedMesh(wig.geometry, wig.material.clone()), colour = new THREE.Color(look.hair || '#6b4423'); own.push(hair.material); hair.name = 'hair';
    hair.material.color.copy(colour).multiplyScalar(1 / grey); hair.position.copy(wig.position); hair.quaternion.copy(wig.quaternion); hair.scale.copy(wig.scale); skin.parent.add(hair);
    hair.bind(new THREE.Skeleton(wig.skeleton.bones.map(b => B[b.name]), wig.skeleton.boneInverses), wig.bindMatrix);
    skin.geometry = scalped(key + cut, skin.geometry, wig.geometry, at.Head, colour, build.unit); own.push(skin.geometry); const { onBeforeCompile, customProgramCacheKey } = skin.material; skin.material = Object.assign(skin.material.clone(), { onBeforeCompile, customProgramCacheKey }); skin.material.vertexColors = true; own.push(skin.material);
    hairKey = cut;
    const coat = undercoat(key, cut, skin, wig.geometry, skull, build.unit); coat.material.color.copy(colour); own.push(coat.material); skin.parent.add(coat);
  }
  if (COATS.includes(look.top) && !model.getObjectByName('knitSleeves')) borrow(key, model);
  const has = n => !!model.getObjectByName(n), own_ = TOPS[look.top]?.every(has), top = own_ ? look.top : look.top === 'flannel' && has('collar') ? 'flannel' : has('knit') && (look.top === 'knit' || !has('tee')) ? 'knit' : 'tee', hidden = { tee: ['knit', 'knitSleeves', 'collar'], knit: ['tee', 'arms', 'collar'], flannel: ['tee', 'arms'], cardigan: ['arms', 'collar'], dress: ['knit', 'knitSleeves', 'collar'], overalls: ['knit', 'knitSleeves', 'collar'] }[top] || ['tee', 'arms', 'collar'];
  model.traverse(o => {
    if (!o.isMesh) return; if (hidden.includes(o.name)) { o.visible = false; return; } if (mats[o.name]) o.material = mats[o.name];
    o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    if (o.name === 'tee') o.material = mats.shirt; else if (o.name === 'jeans') o.material = mats.denim;
    if (o.name === 'eyes' || o.name === 'lashes' || o.name === 'hair') o.castShadow = false; // strands would streak each other
    if (o.name === 'hair') o.material.onBeforeCompile = strands;
    if (o.name === 'undercoat') { o.castShadow = false; if (hatted) { const k = 'coat' + key + hairKey + hat; if (!hatHair.has(k)) hatHair.set(k, flattened(o.geometry, skull, hs, hat, build.unit)); o.geometry = hatHair.get(k); } }
    if (o.name === 'hair' && hatted) { const k = hairKey + hat; if (!hatHair.has(k)) hatHair.set(k, flattened(o.geometry, skull, hs, hat, build.unit)); o.geometry = hatHair.get(k); }
  });
  // headgear hangs from the skull, upright in the rest pose
  const head = new THREE.Group(); head.quaternion.copy(rest.Head).invert(); head.position.copy(skull).sub(at.Head).applyQuaternion(head.quaternion); B.Head.add(head); head.scale.setScalar(SCALE * hs); dress(head);
  const worn = wear({ look: { ...look, top }, model, build, at, key, bones: B, rest, head, skull, inHead: SCALE * hs, mats, own });

  // Bones are turned in the driver's own space, parents first.
  const now = {}, q = Q(), e = new THREE.Euler();
  const place = (name, parent, world) => { now[name] = (now[name] ||= Q()).copy(world); B[name].quaternion.copy(q.copy(now[parent] || rest[parent] || Q()).invert()).multiply(world); };
  const turn = (name, parent, by) => place(name, parent, turn.q.copy(by).multiply(rest[name])); turn.q = Q();
  const len = (a, b) => at[a].distanceTo(at[b]), LIMB = {};
  for (const [k, S] of [['L', 'Left'], ['R', 'Right']]) {
    const dir = (a, b) => at[b].clone().sub(at[a]).normalize(), inv = (d, p) => basis(d, p, Q()).invert(), back = V(0, 0, -1), fwd = V(0, 0, 1);
    LIMB[k] = {
      arm: [S + 'Arm', S + 'ForeArm', S + 'Hand'], leg: [S + 'UpLeg', S + 'Leg', S + 'Foot'], shoulder: S + 'Shoulder',
      a1: len(S + 'Arm', S + 'ForeArm'), a2: len(S + 'ForeArm', S + 'Hand') + PALM, l1: len(S + 'UpLeg', S + 'Leg'), l2: len(S + 'Leg', S + 'Foot'),
      A1: inv(dir(S + 'Arm', S + 'ForeArm'), back), A2: inv(dir(S + 'ForeArm', S + 'Hand'), back), L1: inv(dir(S + 'UpLeg', S + 'Leg'), fwd), L2: inv(dir(S + 'Leg', S + 'Foot'), fwd), F: inv(V(0, -1, 0), fwd),
      armOff: at[S + 'Arm'].clone().sub(at[S + 'Shoulder']), shOff: at[S + 'Shoulder'].clone().sub(at.Spine2), hip: at[S + 'UpLeg'].clone().sub(hips),
    };
    if (look.bar) { // hands on a handlebar `bar` metres thick, as in Kashtan: it lies in the crook of the fingers, and every joint past the knuckles is put on a circle round it, as far out as a finger is thick; the thumb goes the other way round to meet them
      const h = build.size * (build.hand || 1), l = LIMB[k], hand = at[S + 'Hand'], ac = l.across = at[S + 'HandPinky1'].clone().sub(at[S + 'HandIndex1']).normalize(), yy = dir(S + 'Hand', S + 'HandMiddle1'); l.H = inv(yy, ac); yy.addScaledVector(ac, -yy.dot(ac)).normalize();
      const zz = V().crossVectors(ac, yy), rel = n => at[n].clone().sub(hand); if (rel(S + 'HandThumb3').dot(zz) < 0) zz.negate(); // out of the palm
      const r = look.bar, kn = rel(S + 'HandMiddle1').add(rel(S + 'HandRing1')).multiplyScalar(.5), cy = kn.dot(yy) - .012 * h, cz = kn.dot(zz) + .0115 * h + r; l.grip = ac.clone().multiplyScalar(kn.dot(ac)).addScaledVector(yy, cy).addScaledVector(zz, cz);
      const wrap = (names, tip, thick, way, squeeze) => {
        const p = rel(names[0]), par = B[names[0]].parent; let py = p.dot(yy) - cy, pz = p.dot(zz) - cz, up = rest[par.name];
        names.forEach((n, i) => {
          const d = names[i + 1] ? at[names[i + 1]].clone().sub(at[n]) : at[n].clone().sub(at[names[i - 1]]).setLength(tip), side = d.dot(ac) * squeeze, len = Math.sqrt(Math.max(1e-8, d.lengthSq() - side * side)), r0 = Math.hypot(py, pz), r1 = THREE.MathUtils.clamp(r + thick, Math.abs(r0 - len) + 1e-4, r0 + len - 1e-4);
          const a = Math.atan2(pz, py) + way * Math.acos(THREE.MathUtils.clamp((r0 * r0 + r1 * r1 - len * len) / (2 * r0 * r1), -1, 1)), ny = Math.cos(a) * r1, nz = Math.sin(a) * r1, to = ac.clone().multiplyScalar(side).addScaledVector(yy, ny - py).addScaledVector(zz, nz - pz).normalize();
          const q = Q().setFromUnitVectors(d.normalize(), to).multiply(rest[n]); B[n].quaternion.copy(up.clone().invert().multiply(q)); up = q; py = ny; pz = nz;
        });
      };
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) wrap([1, 2, 3].map(i => `${S}Hand${f}${i}`), .02 * h, (f === 'Pinky' ? .0065 : .0078) * h, 1, .15);
      wrap([2, 3].map(i => `${S}HandThumb${i}`), .024 * h, .0095 * h, -1, .6); continue;
    }
    // fingers closed round the rope; remember where it runs through the fist, from the hand's own point of view
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const i of [1, 2, 3]) B[`${S}Hand${f}${i}`]?.quaternion.multiply(Q().setFromAxisAngle(V(0, 0, 1), i === 1 ? 1.0 : 1.15));
    B[`${S}HandThumb2`]?.quaternion.multiply(Q().setFromAxisAngle(V(0, 0, 1), .5));
    const hand = B[S + 'Hand'], l = LIMB[k], inRest = v => v.applyQuaternion(rest[S + 'Hand']), knuckle = f => at[`${S}Hand${f}1`]; hand.updateWorldMatrix(true, true);
    l.grip = V(); for (const f of ['Middle', 'Ring']) for (const i of [1, 3]) l.grip.add(hand.worldToLocal(B[`${S}Hand${f}${i}`].getWorldPosition(V()))); inRest(l.grip.multiplyScalar(.25));
    l.across = knuckle('Pinky').clone().sub(knuckle('Index')).normalize(); l.H = inv(dir(S + 'Hand', S + 'HandMiddle1'), l.across);
  }
  if (COATS.includes(top)) mittens({ model, bones: B, key, look, mine: x => (own.push(x), x), size: build.size });
  const d = V(), pv = V(), j = V(), up = V(), lo = V(), R1 = Q(), R2 = Q(), R3 = Q(), sh = V(), bend = Q(), full = Q(), tilt = Q(), hip = V(), t = V(), t2 = V(), lo2 = V(), d2 = V();
  const solve = (a, b, l1, l2, pole) => { // leaves the two bone directions in up and lo, and the joint's side in pv
    d.subVectors(b, a); const n = THREE.MathUtils.clamp(d.length(), .05, l1 + l2 - .002); d.normalize();
    const u = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - u * u)); pv.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    j.copy(a).addScaledVector(d, u).addScaledVector(pv, h); up.subVectors(j, a); lo.copy(a).addScaledVector(d, n).sub(j);
  };
  const SP = ['Spine', 'Spine1', 'Spine2'], spOff = [at.Spine.clone().sub(hips), at.Spine1.clone().sub(at.Spine), at.Spine2.clone().sub(at.Spine1)], pole = V(), front = V(0, 1, .25), down = V(0, -.6, 0);
  /** Where the legs will be in pose p, without moving anything: fills p.hipL, p.kneeL, p.hipR and p.kneeR, in the kid's own space. */
  function legs(p) { tilt.setFromEuler(e.set(p.hips || 0, 0, 0)); for (const [k, s] of [['L', 1], ['R', -1]]) { leg(p, k, s); p['hip' + k].copy(hip); p['knee' + k].copy(j); } }
  const leg = (p, k, s) => { const l = LIMB[k]; hip.copy(l.hip).applyQuaternion(tilt).y += lift; solve(hip, p['foot' + k], l.l1, p['sole' + k] || p.sole ? l.l2 : l.l2 + SOLE, pole.set(s * (p['kneeOut' + k] ?? p.kneeOut ?? .25), p.kneeUp ?? 1, p.kneeFwd ?? .2)); };
  function pose(p) {
    full.setFromEuler(e.set(p.pitch || 0, p.twist || 0, p.lean || 0)); tilt.setFromEuler(e.set(p.hips || 0, 0, 0)); turn('Hips', '', tilt);
    sh.set(0, lift, 0); SP.forEach((n, i) => { t.copy(spOff[i]).applyQuaternion(i ? bend : tilt); sh.add(t); bend.copy(tilt).slerp(full, (i + 1) / 3); turn(n, i ? SP[i - 1] : 'Hips', bend); });
    const chest = pose.c.copy(sh);
    R1.setFromEuler(e.set(p.headPitch ?? -(p.pitch || 0) * .8, p.look || 0, -(p.lean || 0) * .8)); R1.premultiply(full); R2.copy(full).slerp(R1, .4); turn('Neck', 'Spine2', R2); turn('Head', 'Neck', R1);
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const l = LIMB[k], soleOf = p['sole' + k] || p.sole; turn(l.shoulder, 'Spine2', full); sh.copy(l.shOff).add(l.armOff).applyQuaternion(full).add(chest);
      solve(sh, p['hand' + k], l.a1, l.a2, pole.set(s * .8, -1, -.35));
      turn(l.arm[0], l.shoulder, basis(up, pv, R1).multiply(l.A1)); basis(lo, pv, R2).multiply(l.A2);
      if (look.bar) { // the fist sits square on the bar, in line with the forearm as far as that lets it
        const out = lo2.copy(p['rope' + k]).normalize(), way = t2.set(-s * .1, -.5, 1), a2 = l.a2 - PALM;
        for (let i = 0; i < 3; i++) { basis(way.addScaledVector(out, -out.dot(way)), out, R3).multiply(l.H); t.copy(p['hand' + k]).sub(d2.copy(l.grip).applyQuaternion(R3)); solve(sh, t, l.a1, a2, pole.set(s * .8, -1, -.35)); if (i < 2) way.normalize().lerp(d2.copy(lo).normalize(), .75); }
        turn(l.arm[0], l.shoulder, basis(up, pv, R1).multiply(l.A1)); basis(lo, pv, R2).multiply(l.A2); turn(l.arm[1], l.arm[0], R2); turn(l.arm[2], l.arm[1], R3);
        p['grip' + k].copy(l.grip).applyQuaternion(R3).add(sh).add(up).add(lo); p['ax' + k].copy(l.across).applyQuaternion(R3);
      } else if (p['rope' + k]) { // roll the fist so the rope comes in under the little finger and leaves by the thumb; the forearm shares the roll
        basis(lo, t.copy(p['rope' + k]).add(down), R3).multiply(l.H); lo.normalize(); t.set(0, 0, -1).applyQuaternion(R3).addScaledVector(pv, 1); basis(lo, t, R2).multiply(l.A2); turn(l.arm[1], l.arm[0], R2); turn(l.arm[2], l.arm[1], R3);
        p['grip' + k].copy(l.grip).applyQuaternion(R3).add(t.copy(sh).add(up)).addScaledVector(lo, l.a2 - PALM); p['ax' + k].copy(l.across).applyQuaternion(R3);
      } else { turn(l.arm[1], l.arm[0], R2); turn(l.arm[2], l.arm[1], R2); }
      leg(p, k, s);
      turn(l.leg[0], 'Hips', basis(up, pv, R1).multiply(l.L1)); turn(l.leg[1], l.leg[0], basis(lo, pv, R2).multiply(l.L2)); turn(l.leg[2], l.leg[1], basis(soleOf || lo, p['toe' + k] || p.toe || front, R3).multiply(l.F));
    }
    worn?.drape?.(group);
  }
  pose.c = V(); const mood = act ? act(model) : null;
  /** On a bicycle: {top, back, nose, wide, wheel}, see seat.js. Returns what moves the cloth, if any does. */
  const sit = seat => {
    let skirt; model.traverse(o => { if (o.name === 'skirt') skirt = o; }); yieldTo(seat, model, group, own); if (!skirt || top !== 'dress') return null;
    const g = skirt.geometry.attributes.position, u = build.unit, a = [0, 0, -9, 9]; for (let i = 0; i < g.count; i++) { const y = g.getY(i) * u; if (Math.abs(y - .87 * build.size) < .03 * build.size) { a[0] = Math.max(a[0], Math.abs(g.getX(i) * u)); a[2] = Math.max(a[2], g.getZ(i) * u); a[3] = Math.min(a[3], g.getZ(i) * u); } }
    return fallingSkirt({ seat, skirt, bones: B, group, size: build.size, girth: build.size * (1 + (build.girth - 1) * .8), hips: { x: a[0] + .004, y: .15 * build.size, z: (a[2] - a[3]) / 2 + .004, off: V(0, .87 * build.size - hips.y, (a[2] + a[3]) / 2 - hips.z) }, rest, own });
  };
  return { group, pose, legs, mood, head, sit, seated: true, wind: worn?.wind,  dispose() { model.traverse(o => o.skeleton?.dispose()); for (const x of own) x.dispose(); } };
}
