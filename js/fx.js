// Dust, sparks off the steel bearings, and pollen drifting in the sun.
import * as THREE from 'three';
import { U } from './render.js';

const MAX = 700;
export class Particles {
  constructor() {
    const g = this.g = new THREE.BufferGeometry(); this.p = []; this.i = 0;
    for (const [k, n] of [['position', 3], ['aCol', 4], ['aS', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 aCol; attribute vec2 aS; varying vec4 c; varying float k; uniform float h; void main(){ c = aCol; k = aS.y; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(300., aS.x * h * projectionMatrix[1][1] * .5 / max(.3, -m.z)); }',
      fragmentShader: 'varying vec4 c; varying float k; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float a = k > .5 ? exp(-r * 5.) : pow(1. - r, 1.4); a *= c.a; gl_FragColor = vec4(c.rgb * a, k > .5 ? 0. : a); }',
    })); this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  emit(x, y, z, vx, vy, vz, o) { this.p[this.i++ % MAX] = { x, y, z, vx, vy, vz, t: 0, ...o }; }
  clear() { this.p.length = 0; this.i = 0; }
  dust(x, y, z, vx, vz, col, n = 1) { for (let i = 0; i < n; i++) this.emit(x + (Math.random() - .5) * .2, y + .04, z + (Math.random() - .5) * .2, vx * .25 + (Math.random() - .5) * .8, .3 + Math.random() * .7, vz * .25 + (Math.random() - .5) * .8, { life: .7 + Math.random() * .8, s0: .12, s1: .7, col, a: .22, g: -.1, drag: 1.6, spark: 0 }); }
  sparks(x, y, z, vx, vz, n) { for (let i = 0; i < n; i++) this.emit(x, y + .02, z, vx * .7 + (Math.random() - .5) * 2.4, .6 + Math.random() * 1.8, vz * .7 + (Math.random() - .5) * 2.4, { life: .2 + Math.random() * .35, s0: .035, s1: .012, col: [9, 4.2, 1.1], a: 1, g: 9, drag: .4, spark: 1 }); }
  update(dt) {
    const { position: P, aCol: C, aS: S } = this.g.attributes; let n = 0;
    for (const p of this.p) {
      p.t += dt; if (p.t >= p.life) continue; const q = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      P.setXYZ(n, p.x, p.y, p.z); C.setXYZW(n, ...p.col, p.a * (1 - q) * Math.min(1, q * 8 + p.spark)); S.setXY(n, p.s0 + (p.s1 - p.s0) * Math.sqrt(q), p.spark); n++;
    }
    this.g.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = S.needsUpdate = true;
    this.points.material.uniforms.h.value = innerHeight * devicePixelRatio * .6;
  }
}

/** Specks wrapped around the camera: pollen, midges and the odd bit of linden fluff. */
export function motes(count, box, size, gain) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(count * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random() * box; g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, box: { value: box }, size: { value: size }, gain: { value: gain } },
    vertexShader: `uniform float uTime, box, size, gain; uniform vec3 uSunDir; varying float a; void main(){
      vec3 p = position + vec3(uTime * .35, sin(uTime * .4 + position.x * 9.) * .4 - uTime * .06, uTime * .2 + sin(uTime * .7 + position.y * 7.) * .3);
      p = mod(p - cameraPosition, box) - box * .5; float d = length(p); vec4 v = viewMatrix * vec4(p + cameraPosition, 1.);
      a = gain * smoothstep(box * .5, box * .25, d) * smoothstep(.6, 2., d) * (.25 + pow(max(0., dot(normalize(p), uSunDir)), 3.) * 2.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(size / max(.4, -v.z), 1., 9.); }`,
    fragmentShader: 'varying float a; void main(){ vec2 p = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(vec3(1., .92, .7) * a * max(0., 1. - dot(p, p)), 1.); }',
  })); m.frustumCulled = false; m.renderOrder = 6; return m;
}
