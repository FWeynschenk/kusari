// Shapes. A Kit collects coloured parts and merges them into one geometry.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { K } from './gfx.js';
import { clamp, rng } from './util.js';
const C = new THREE.Color(), D = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
export class Kit {
  constructor() { this.parts = []; this.lamps = []; this.smoke = []; this.off = new THREE.Matrix4(); }
  // c: colour, c2: colour at the top, k: surface, s: scale or sort
  add(g, c, { k = 0, s = 1, c2, at = [0, 0, 0], r = [0, 0, 0], z = 1 } = {}) {
    if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); }
    const n = g.attributes.position.count, col = new Float32Array(n * 3), kk = new Float32Array(n * 2), p = g.attributes.position; let lo = 0, hi = 1;
    if (c2) { g.computeBoundingBox(); lo = g.boundingBox.min.y; hi = g.boundingBox.max.y; }
    for (let i = 0; i < n; i++) { C.set(c); if (c2) C.lerp(D.set(c2), (p.getY(i) - lo) / (hi - lo || 1)); if (g.attributes.tint) { const t = g.attributes.tint; C.setRGB(t.getX(i), t.getY(i), t.getZ(i)); } col.set([C.r, C.g, C.b], i * 3); kk[i * 2] = k; kk[i * 2 + 1] = s; }
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aK', new THREE.BufferAttribute(kk, 2)); g.morphAttributes = {};
    M.compose(P.set(...at), Q.setFromEuler(E.set(...r)), Array.isArray(z) ? S.set(...z) : S.set(z, z, z)); g.applyMatrix4(M).applyMatrix4(this.off); this.parts.push(g); return this;
  }
  lamp(x, y, z, s = 2.4, c) { P.set(x, y, z).applyMatrix4(this.off); this.lamps.push({ x: P.x, y: P.y, z: P.z, s, c }); }
  puff(x, y, z) { P.set(x, y, z).applyMatrix4(this.off); this.smoke.push([P.x, P.y, P.z]); }
  // do fn with everything moved
  in(at, ry, z, fn) { const o = this.off.clone(); this.off.multiply(M.compose(P.set(...at), Q.setFromEuler(E.set(0, ry, 0)), S.set(z, z, z))); fn(this); this.off.copy(o); return this; }
  done() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); g.lamps = this.lamps; g.smoke = this.smoke; return g; }
}
export const v2 = (a) => a.map(p => new THREE.Vector2(p[0], p[1]));
export const ball = (r, d = 2) => new THREE.SphereGeometry(r, 6 + d * 4, 4 + d * 3);
export const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
export const lathe = (p, n = 14) => new THREE.LatheGeometry(v2(p), n);
export const ring = (r, t, n = 18, m = 6) => new THREE.TorusGeometry(r, t, m, n);
// box with soft edges; bulge pushes the walls out in the middle
export function box(w, h, d, r = 0.06, bulge = 0) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, bulge ? 5 : 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H);
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], a = v.map((q, j) => { const big = Math.abs(q) > 0.45, s = Math.sign(q); return big ? s * H[j] : j === 1 && bulge ? q / 0.3 * (H[1] - r) : s * (H[j] - r); }), c = a.map((q, j) => clamp(q, -(H[j] - r), H[j] - r)), e = a.map((q, j) => q - c[j]), l = Math.hypot(...e) || 1;
    const b = bulge ? 1 + bulge * Math.cos(clamp(a[1] / H[1], -1, 1) * Math.PI / 2) : 1; p.setXYZ(i, (c[0] + e[0] / l * r) * b, c[1] + e[1] / l * r, (c[2] + e[2] / l * r) * b); n.setXYZ(i, e[0] / l, e[1] / l, e[2] / l);
  }
  return g;
}
// blob of leaves or rock
export function blob(r, seed = 1, rough = 0.16, d = 2) { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position; g.deleteAttribute('uv'); for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i); const k = 1 + rough * (Math.sin(P.x / r * 3.1 + seed * 5) * Math.sin(P.y / r * 2.7 + seed * 3) + 0.6 * Math.sin(P.z / r * 4.3 + seed * 7)); p.setXYZ(i, P.x * k, P.y * k, P.z * k); } g.computeVertexNormals(); if (d > 1) { const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i).normalize(); S.fromBufferAttribute(n, i).lerp(P, 0.75).normalize(); n.setXYZ(i, S.x, S.y, S.z); } } return g; }
export function tube(pts, r, n = 12, m = 7) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, n, 1, m), p = g.attributes.position, N = g.attributes.normal; for (let i = 0; i <= n; i++) { const o = c.getPointAt(i / n), k = typeof r === 'function' ? r(i / n) : r; for (let j = 0; j <= m; j++) { const q = i * (m + 1) + j; p.setXYZ(q, o.x + N.getX(q) * k, o.y + N.getY(q) * k, o.z + N.getZ(q) * k); } } return g; }
// surface over a grid, closed below, fn(u, v) -> [x, y, z], u and v from -1 to 1
export function sheet(fn, nu, nv, thick, tint) {
  const pos = [], uv = [], idx = [], col = [], W = nu + 1; let acc = [];
  for (let s = 0; s < 2; s++) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu * 2 - 1, v = j / nv * 2 - 1, p = fn(u, v); pos.push(p[0], p[1] - s * thick, p[2]); uv.push(p[0], s ? 0 : Math.abs(v) * Math.hypot(fn(0, 1)[2], fn(0, 0)[1] - fn(0, 1)[1])); if (tint) { C.set(tint(u, v, s)); col.push(C.r, C.g, C.b); } }
  const T = W * (nv + 1), q = (a, b, c, d) => idx.push(a, b, c, c, b, d);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; q(a, a + W, a + 1, a + W + 1); q(T + a, T + a + 1, T + a + W, T + a + W + 1); }
  for (let i = 0; i < nu; i++) { q(i + 1, T + i + 1, i, T + i); const a = nv * W + i; q(a, T + a, a + 1, T + a + 1); } for (let j = 0; j < nv; j++) { const a = j * W, b = a + nu; q(a, T + a, a + W, T + a + W); q(b + W, T + b + W, b, T + b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (tint) g.setAttribute('tint', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// shape of an arch opening: hanging chain, upside down
export function archShape(w, h) { const s = new THREE.Shape(), n = 14, f = (x) => h * (1 - (Math.cosh(2.2 * x) - 1) / (Math.cosh(2.2) - 1)); s.moveTo(-w / 2, 0); for (let i = 1; i <= n; i++) { const x = i / n * 2 - 1; s.lineTo(x * w / 2, f(x)); } s.lineTo(-w / 2, 0); return s; }
export const flat = (s) => new THREE.ShapeGeometry(s, 10);
export const slab = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
export { THREE, K, rng };
