// The tracks the sleds leave: two grooves behind each, laid piece by piece on the snow as it is drawn. The oldest pieces go first.
import * as THREE from 'three';

const PIECES = 3200, W = .021; // pieces of groove in all; half the width of one
export class Trails {
  constructor() {
    const g = this.g = new THREE.BufferGeometry(), idx = new Uint32Array(PIECES * 6); for (let i = 0; i < PIECES; i++) idx.set([0, 1, 2, 2, 1, 3].map(q => q + i * 4), i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PIECES * 12), 3)); g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(PIECES * 8), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); this.at = new WeakMap(); this.n = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -14,
      vertexShader: 'attribute vec2 aE; varying vec2 e; varying float d; void main(){ e = aE; vec4 v = modelViewMatrix * vec4(position, 1.); d = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 e; varying float d; void main(){ float x = abs(e.x); float a = smoothstep(1., .55, x) * e.y * smoothstep(75., 30., d); gl_FragColor = vec4(mix(vec3(.10, .16, .30), vec3(.75, .8, .92), smoothstep(-.2, 1., e.x)), a); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  clear() { this.at = new WeakMap(); this.n = 0; this.g.attributes.position.array.fill(0); this.g.attributes.position.needsUpdate = true; }
  /** Goes on with the grooves behind racer k. half: from its middle to a runner; deep: in loose snow. */
  lay(k, group, half, deep, floor) {
    const L = k.st.L / 2 - .02, s = Math.sin(k.th), c = Math.cos(k.th), last = this.at.get(k), x = k.x - s * L, z = k.z - c * L; if (last && Math.hypot(x - last.x, z - last.z) < .22) return;
    const w = W * (deep ? 1.9 : 1), pts = [1, -1].map(q => [-w, w].map(e => { const X = x + c * (q * half + e), Z = z - s * (q * half + e); return [X, floor(X, Z) + .006, Z]; })), P = this.g.attributes.position, E = this.g.attributes.aE;
    if (last && Math.hypot(x - last.x, z - last.z) < 1.5) pts.forEach((p, i) => { const o = (this.n++ % PIECES) * 4, a = deep ? .75 : .38; [last.pts[i][0], last.pts[i][1], p[0], p[1]].forEach((v, j) => { P.setXYZ(o + j, ...v); E.setXY(o + j, j % 2 ? 1 : -1, a); }); });
    P.needsUpdate = E.needsUpdate = true; this.at.set(k, { x, z, pts });
  }
}
