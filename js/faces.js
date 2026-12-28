// What makes one kid look unlike another. The models all have one head and one body, so everybody gets a face, a height and a build of
// their own here, as the model is loaded. A face is a handful of soft pushes on the skin, the eyes and the lashes together.
import * as THREE from 'three';

/** size, head: of the whole, and of the head to the body. torso, limbs: thicker or thinner. shoulders, hips: how far out. The rest is the face, 0 being the
 *  model's own: see `warp`. tone: the skin; freckles and red cheeks: 0 to 1. */
export const PEOPLE = {
  'kid-girl': { torso: 1.08, limbs: 1.07, hips: 1.04, wide: -.02, cheeks: .01, jaw: -.01, long: .075, chin: .003, nose: [.05, 0, .001, .001], eyes: [1.01, .0008, .02], brows: [.0012, .0006], mouth: [.06, .18], tone: '#fff7f0', blush: .35, freckles: 0 },
  ilze: { size: .97, head: .97, torso: .95, limbs: .93, wide: -.025, cheeks: .01, jaw: -.06, long: .055, chin: .002, nose: [-.08, .002, -.0005, -.002], eyes: [1.02, .001, -.02], brows: [.0018, -.001], mouth: [-.04, .10], tone: '#fffaf6', blush: .4, freckles: .4 },
  inga: { size: .99, torso: .93, limbs: .93, wide: -.02, cheeks: .03, jaw: -.05, long: .035, chin: .001, nose: [-.08, 0, .001, .001], eyes: [1.0, .0004, .05], brows: [.001, .001], mouth: [.05, .06], tone: '#fffaf5', blush: .4, freckles: 1 },
  liga: { size: 1.05, head: .98, torso: 1.03, limbs: 1.03, shoulders: 1.08, wide: -.03, cheeks: -.02, jaw: -.02, long: .065, chin: .002, nose: [-.04, -.001, .003, .0022], eyes: [1.03, .0012, -.05], brows: [-.0008, 0], mouth: [.12, .32], tone: '#fbeee2', blush: .3, freckles: 0 },
  dace: { size: .99, head: .96, torso: 1.08, limbs: 1.05, wide: -.015, cheeks: 0, jaw: .035, long: .07, chin: .002, nose: [.03, .001, 0, -.001], eyes: [.99, .001, .02], brows: [.0005, 0], mouth: [.03, .14], tone: '#fff8f2', blush: .45, freckles: .2 },
};

const G = x => Math.exp(-x * x), up = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const near = (p, x, y, z, rx, ry = rx, rz = rx) => G(Math.hypot((p.x - x) / rx, (p.y - y) / ry, (p.z - z) / rz));
const EYE = [.0322, .0622, .088];

/** Moves p, a point of the head: metres from the head's joint, for a head of size 1. The skull stays as it is, hats and hair sit on it. */
export function warp(p, f) {
  const face = (1 - up(.085, .135, p.y)) * up(-.115, -.05, p.y), front = up(-.02, .05, p.z), side = Math.sign(p.x), low = .062 - p.y; let k;
  // the eyes first, each moved whole: size, how far apart, slant (outer corners up)
  { const ex = EYE[0] * side, d = Math.hypot(p.x - ex, p.y - EYE[1], (p.z - EYE[2]) * .8); k = 1 - up(.0165, .036, d); if (k > 0) { const a = f.eyes[2] * k * side, s = 1 + (f.eyes[0] - 1) * k, x = (p.x - ex) * s, y = (p.y - EYE[1]) * s, c = Math.cos(a), n = Math.sin(a); p.x = ex + x * c - y * n + f.eyes[1] * side * k; p.y = EYE[1] + x * n + y * c; } }
  k = near(p, side * .032, .088, .1, .024, .011, .04); p.y += k * (f.brows[0] + f.brows[1] * (Math.abs(p.x) - .032) / .016); // brows: higher, and their outer ends higher
  // the nose: broader, its tip up, its tip out, its bridge out
  k = near(p, 0, .02, .122, .016, .014, .022); p.x *= 1 + f.nose[0] * k;
  k = near(p, 0, .026, .132, .0125, .0125, .02); p.y += f.nose[1] * k; p.z += f.nose[2] * k; k = near(p, 0, .049, .117, .0085, .016, .02); p.z += f.nose[3] * k;
  // the mouth: wider, fuller
  k = near(p, 0, -.012, .115, .034, .015, .03); p.x *= 1 + f.mouth[0] * k; { const q = near(p, 0, -.012, .117, .024, .0105, .02), y = p.y + .012; p.y += y * f.mouth[1] * q; p.z += Math.abs(f.mouth[1]) > 0 ? .006 * f.mouth[1] * q : 0; }
  // the shape of the face
  k = face * front; p.x *= 1 + k * (f.wide * G((p.y - .03) / .07) + f.cheeks * G((p.y - .012) / .03) + f.jaw * G((p.y + .034) / .03)); p.z += f.cheeks * .03 * near(p, side * .042, .012, .09, .024);
  if (low > 0) p.y -= low * f.long * up(-.03, .04, p.z) * up(-.125, -.055, p.y);
  k = near(p, 0, -.045, .1, .03, .024, .035); p.y -= f.chin * k; p.z += f.chin * .55 * k;
}

const V = () => new THREE.Vector3();
/** Gives the head of a model the face f. build: {size, head} as the model was made. */
export function reface(scene, f, build) {
  scene.updateMatrixWorld(true); let joint; scene.traverse(o => { if (o.name === 'Head') joint = o.getWorldPosition(V()); }); if (!joint) return;
  const hs = build.size * build.head, e = 4e-4, p = V(), n = V(), a = V(), b = V(), q = V(), done = new Set();
  scene.traverse(o => {
    if (!o.isSkinnedMesh || !/^(skin|eyes|lashes)$/.test(o.name)) return;
    const { position: P, normal: N } = o.geometry.attributes, U = new THREE.Matrix4().multiplyMatrices(o.skeleton.bones[0].matrixWorld, o.skeleton.boneInverses[0]).premultiply(new THREE.Matrix4().makeTranslation(-joint.x, -joint.y, -joint.z)).premultiply(new THREE.Matrix4().makeScale(1 / hs, 1 / hs, 1 / hs)), I = U.clone().invert(), R = new THREE.Matrix3().getNormalMatrix(U), Ri = new THREE.Matrix3().getNormalMatrix(I);
    const plain = o.geometry.userData.plain ||= new Float32Array(P.count * 3).fill(NaN); // (where everything was before, for expressions.js)
    if (!done.has(o.geometry)) for (let i = done.add(o.geometry) && 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(U); if (p.y < -.125 || p.y > .15) continue; const h = p.clone(); h.toArray(plain, i * 3);
      n.fromBufferAttribute(N, i).applyMatrix3(R).normalize(); a.set(n.y, n.z, n.x).cross(n).normalize(); b.crossVectors(n, a); // two ways along the skin, to see which way it faces afterwards
      q.copy(h).addScaledVector(b, e); warp(q, f); b.copy(q); q.copy(h).addScaledVector(a, e); warp(q, f); a.copy(q); warp(p, f);
      n.copy(a.sub(p).cross(b.sub(p))).normalize().applyMatrix3(Ri).normalize(); N.setXYZ(i, n.x, n.y, n.z); p.applyMatrix4(I); P.setXYZ(i, p.x, p.y, p.z);
    }
    if (o.name === 'skin') paint(o.material, f, U);
  });
}

/** Skin tone, freckles over the nose and cheeks, and red cheeks, laid over the skin's own picture. at: from the stored vertices to the head as in `warp`. */
function paint(m, f, at) {
  const u = { uAt: { value: at.clone() }, uTone: { value: new THREE.Color(f.tone) }, uFace: { value: new THREE.Vector2(f.freckles, f.blush) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'uniform mat4 uAt; varying vec3 vFace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFace = (uAt * vec4(position, 1.)).xyz;');
    s.fragmentShader = `uniform vec3 uTone; uniform vec2 uFace; varying vec3 vFace;
      vec3 fh(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      float speck(vec3 p, float n){ vec3 i = floor(p), f = fract(p); float v = 0.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) for (int c = -1; c < 2; c++) { vec3 o = vec3(a, b, c), h = fh(i + o + 60.); if (h.z < n) v = max(v, (1. - smoothstep(.12, .34, length(o + .2 + h * .6 - f))) * (.45 + h.y * .55)); } return v; }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= uTone; { vec3 p = vFace; float ax = abs(p.x), fr = smoothstep(.03, .07, p.z);
        float cheek = exp(-pow((ax - .04) / .02, 2.) - pow((p.y - .014) / .017, 2.)) * fr; diffuseColor.rgb *= mix(vec3(1.), vec3(1.04, .74, .70), cheek * uFace.y * .75);
        float where = exp(-pow(max(0., ax - .034) / .016, 2.) - pow((p.y - .03) / .019, 2.)) * fr; diffuseColor.rgb *= mix(vec3(1.), vec3(.50, .27, .16), max(speck(p * 215., .55), speck(p * 140. + 9., .22)) * where * uFace.x);
      }`);
  };
  m.customProgramCacheKey = () => 'face';
}
