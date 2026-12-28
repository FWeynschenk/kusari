// The bridge site: scaffold between two islands, stones that appear as the plan fills, and what happens when the scaffold goes.
import * as THREE from 'three';
import { Kit, K, box, tube, cyl } from './geo.js';
import * as M from './models.js';
import { works, curves, height } from './layout.js';
import { turned } from './fit.js';
import { clamp, lerp, damp, back } from './util.js';
import { sfx } from './audio.js';

export const DEPTH = 1.5;
export const HUES = ['#f2571f', '#1f6fc4', '#ffb21e', '#12857a', '#e8447a', '#7a4fc0', '#63b545', '#38b6d0', '#a63a1e', '#f7a3b8', '#26366f'];   // one per stone of a plan
const place = (w) => { const g = new THREE.Group(); g.position.set(w.ox, w.oy, w.oz); g.rotation.y = Math.atan2(-w.uz, w.ux); return g; };
function stoneGeo(v) { // eight corners -> wedge
  const P = (j, a, b) => { const o = (j * 4 + a * 2 + b) * 3; return [v[o], v[o + 1], v[o + 2]]; }, q = [], face = (a, b, c, d) => q.push(...a, ...b, ...c, ...c, ...b, ...d);
  face(P(0, 0, 1), P(1, 0, 1), P(0, 1, 1), P(1, 1, 1)); face(P(1, 0, 0), P(0, 0, 0), P(1, 1, 0), P(0, 1, 0)); face(P(0, 1, 1), P(1, 1, 1), P(0, 1, 0), P(1, 1, 0)); face(P(0, 0, 0), P(1, 0, 0), P(0, 0, 1), P(1, 0, 1)); face(P(0, 0, 0), P(0, 0, 1), P(0, 1, 0), P(0, 1, 1)); face(P(1, 0, 1), P(1, 0, 0), P(1, 1, 1), P(1, 1, 0));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.map(c => c * 0.985), 3)); g.computeVertexNormals(); return g;
}
const TINT = ['#f6e3c2', '#f3d2a8', '#fbeed6', '#eec9a2'];
const normals = (P) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
function stones(w, cur) { // centre and corners of every stone
  const out = [], h = w.thick / 2; for (const P of cur) { const N = normals(P); for (let i = 0; i < P.length - 1; i++) { const cx = (P[i][0] + P[i + 1][0]) / 2, cy = (P[i][1] + P[i + 1][1]) / 2, v = []; for (const j of [i, i + 1]) for (const s of [-h, h]) for (const z of [-DEPTH / 2, DEPTH / 2]) v.push(P[j][0] + N[j][0] * s - cx, P[j][1] + N[j][1] * s - cy, z); out.push({ cx, cy, v, i }); } } return out;
}
// lanterns along the edge
const lampsOf = (w, cur) => w.temple ? [] : cur.flatMap(P => { const N = normals(P), h = w.thick / 2, o = []; for (let i = 2; i < P.length - 2; i += 3) o.push([P[i][0] + N[i][0] * (h + 0.4), P[i][1] + N[i][1] * (h + 0.4), i % 2 ? '#ffb04a' : '#ff8a6a']); return o; });
const EDGE = DEPTH / 2 - 0.06;
// the arch as it stays in the world. col: which stone of the plan each stone of the arch came from; older towns have none
export function finished(id, cur, col) {
  const w = works[id], g = place(w), k = new Kit(), h = w.thick / 2;
  stones(w, cur).forEach((s, i) => k.add(stoneGeo(s.v), col ? HUES[col[i] ?? 0] : TINT[(s.i * 7) % 4], { k: K.mosaic, s: 5, at: [s.cx, s.cy, 0] }));
  for (const P of cur) { const N = normals(P); for (const s of [-1, 1]) k.add(tube(P.map((p, i) => [p[0] + N[i][0] * (h + 0.12), p[1] + N[i][1] * (h + 0.12), s * EDGE]), 0.13, (P.length - 1) * 3, 8), '#fff', { k: K.rainbow, s: 5 }); }
  for (const l of lampsOf(w, cur)) for (const s of [-1, 1]) M.lantern(k, l[0], l[1], s * EDGE, 0.9, l[2]);
  if (w.pier) pier(k, w);
  const m = new THREE.Mesh(k.done(), WS.mat); m.castShadow = m.receiveShadow = true; g.add(m);
  for (const l of w.loads) { const x = l.x * w.span, o = loadMesh(l); o.position.set(x, topOf(cur, x) + h * 0.9, w.temple ? 0 : side(l)); g.add(o); } return g;
}
const side = (l) => l.kind === 'torii' ? 0 : l.kind === 'lamp' ? -0.48 : -0.35;   // leave room to walk
const SCALE = { torii: 1.05, lamp: 0.95, pagoda: 0.8, roof: 0.82 };
function loadMesh(l) { const m = new THREE.Mesh(M.load(l.kind), WS.mat); m.scale.setScalar(SCALE[l.kind] || 0.85); if (l.kind === 'torii') m.rotation.y = Math.PI / 2 - 0.45; m.castShadow = m.receiveShadow = true; return m; }
function pier(k, w) { const x = w.span * w.pier; k.add(tube([[x, -3, 0], [x, -1.2, 0], [x, -0.1, 0]], (t) => 0.95 - t * 0.35 + 0.25 * Math.pow(t, 6), 10, 12), '#f3d2a8', { k: K.mosaic, s: 4 }); k.add(box(1.3, 0.24, DEPTH + 0.3, 0.1), '#fff', { k: K.rainbow, s: 5, at: [x, -0.08, 0] }); }
const topOf = (cur, x) => { let b = 0; for (const p of cur) if (x >= p[0][0] - 0.01 && x <= p[p.length - 1][0] + 0.01) b = height(p, x); return b; };

export class WS {
  static mat;
  constructor(gfx, id, fit) {
    const w = this.w = works[id]; this.id = id; this.gfx = gfx; this.fit = fit; this.mode = 'plan'; this.t = 0; this.speed = 1; this.g = place(w); gfx.scene.add(this.g); this.cur = curves(w); this.hits = [];
    // every stone of the plan becomes a run of stones in the arch, from left to right as they lie in the plan
    const S = stones(w, this.cur), mid = w.puz.pieces.map((c, i) => { const [r, x] = w.puz.key[i], q = turned(c, r); return { i, n: c.length, m: x + q.reduce((a, p) => a + p[0], 0) / q.length }; }).sort((a, b) => a.m - b.m), all = mid.reduce((a, p) => a + p.n, 0); this.col = [];
    { let c = 0, j = 0; for (const p of mid) { c += p.n; const end = Math.max(j + 1, Math.round(c / all * S.length)); while (j < end && j < S.length) { this.col.push(p.i); j++; } } while (this.col.length < S.length) this.col.push(mid.at(-1).i); }
    this.st = S.map((s, i) => { const k = new Kit(); k.add(stoneGeo(s.v), HUES[this.col[i]], { k: K.mosaic, s: 5 }); const m = this.add(k.done()); m.position.set(s.cx, s.cy, 0); m.visible = false; return { ...s, m, k: 0, p: this.col[i], d: 0 }; });
    // scaffold: posts, ledgers and two curved ribs that carry the stones
    const k = new Kit(), wood = '#c99656', low = w.temple ? 0 : -1.3; for (const P of this.cur) { const N = normals(P), n = P.length - 1, U = P.map((p, i) => [p[0] - N[i][0] * (w.thick / 2 + 0.09), p[1] - N[i][1] * (w.thick / 2 + 0.09)]); for (const z of [-0.5, 0.5]) { k.add(tube(U.map(u => [u[0], u[1], z]), 0.075, n * 2, 6), '#a86f42'); for (let i = 2; i < n - 1; i += 2) k.add(cyl(0.05, 0.05, U[i][1] - low, 5), wood, { at: [U[i][0], (U[i][1] + low) / 2, z] }); } for (let i = 1; i < n; i++) k.add(box(0.1, 0.06, 1.3, 0.01), wood, { at: [U[i][0], U[i][1] + 0.05, 0] }); }
    this.scaf = this.add(k.done()); if (w.pier) { const q = new Kit(); pier(q, w); this.add(q.done()); }
    this.loads = w.loads.map((l) => { const m = loadMesh(l); m.visible = false; this.g.add(m); return { ...l, m, X: l.x * w.span, Y: topOf(this.cur, l.x * w.span) + w.thick / 2 * 0.9 }; });
    this.lamps = lampsOf(w, this.cur).map(l => { const q = new Kit(); for (const s of [-1, 1]) M.lantern(q, 0, 0, s * EDGE, 1, l[2]); const m = this.add(q.done()); m.position.set(l[0], l[1], 0); m.visible = false; return { x: l[0], m, k: 0 }; });
    if (w.boat) { this.boat = this.add(M.prop('boat')); this.boat.scale.set(1.05, w.boat.h / 2.65, 1.05); this.boat.rotation.y = Math.PI / 2; this.boat.position.set(w.boat.x * w.span, -w.oy + 0.1, -7); }
    this.dar = this.add(M.prop('daruma')); this.dar.visible = false; this.dar.rotation.y = 0.5; this.sync(true);
  }
  add(geo) { const m = new THREE.Mesh(geo, WS.mat); m.castShadow = m.receiveShadow = true; this.g.add(m); return m; }
  // stones follow the plan
  sync(now) { for (const s of this.st) { const on = !!this.fit.p[s.p].on; if (on !== s.on) { s.on = on; if (now) s.k = on ? 1 : 0; } } }
  // take the scaffold away
  start() {
    this.mode = 'show'; this.t = 0; const w = this.w, n = this.loads.length; this.did = new Set(); this.tLoad = 1.15; this.tFree = this.tLoad + n * 0.45 + 0.5; this.tWalk = this.tFree + 1.2; this.tQuake = this.tWalk + 3.3; this.tEnd = this.tQuake + (w.quake ? 2.6 : 0) + 0.3;
  }
  once(k, f) { if (!this.did.has(k)) { this.did.add(k); f(); } }
  hit(x, a) { this.hits.push({ x, a, t: 0 }); }
  sag(x) { let y = 0; for (const h of this.hits) y -= h.a * Math.exp(-h.t * 4.5) * Math.sin(h.t * 15 + 0.5) * Math.exp(-Math.pow((x - h.x) / 2.6, 2)); return y; }
  step(dt) {
    dt *= this.speed; const w = this.w; this.t += dt; const t = this.t, show = this.mode !== 'plan'; for (const h of this.hits) h.t += dt; this.hits = this.hits.filter(h => h.t < 1.6);
    let shake = 0; if (show && w.quake && t > this.tQuake && t < this.tQuake + 2.4) { shake = w.quake * Math.sin(Math.PI * (t - this.tQuake) / 2.4); this.once('quake', () => sfx.rumble()); } if (show) this.gfx.sway = shake;
    this.st.forEach((s, i) => {
      s.k = clamp(s.k + (s.on ? dt * 3.2 : -dt * 6)); s.m.visible = s.k > 0; if (!s.m.visible) return; let pop = 0; if (show) { const a = t - 0.05 - i / this.st.length * 0.85; if (a > 0) this.once('s' + i, () => sfx.stone(i / this.st.length)); pop = a > 0 && a < 0.35 ? Math.sin(a / 0.35 * Math.PI) * 0.14 : 0; }
      const e = back(s.k); s.m.scale.setScalar(Math.max(0.01, e) * (1 + pop)); s.m.position.set(s.cx + shake * 1.2 * Math.sin(t * 13 + s.cx * 0.9), s.cy + (1 - e) * 1.4 + this.sag(s.cx) + shake * 0.8 * Math.sin(t * 17 + s.cx * 1.4), 0); s.m.rotation.z = shake * 0.4 * Math.sin(t * 15 + i);
    });
    if (show) {
      this.loads.forEach((l, i) => { const a = (t - this.tLoad - i * 0.45) / 0.32; if (a < 0) return; const k = clamp(a); l.m.visible = true; l.m.position.set(l.X + shake * Math.sin(t * 13 + l.X * 0.9), l.Y + (1 - k * k) * 4 + this.sag(l.X), w.temple ? 0 : side(l)); l.m.rotation.z = shake * 0.8 * Math.sin(t * 12 + i); if (k >= 1) this.once('l' + i, () => { sfx.thud(l.w); this.gfx.kick = 0.12; this.hit(l.X, 0.05 + l.w * 0.012); }); });
      if (t > this.tFree) { const k = t - this.tFree; this.once('free', () => { sfx.scaffold(); for (const P of this.cur) this.hit((P[0][0] + P.at(-1)[0]) / 2, 0.24); }); this.scaf.position.y = -k * k * 7; this.scaf.rotation.z = k * 0.05; if (k > 0.45 && !w.temple) this.once('wet', () => { sfx.splash(); this.g.updateMatrixWorld(); for (let i = 1; i < 5; i++) this.onSplash?.(this.world({ x: w.span * i / 5, y: -1 })); }); if (k > 1.2) this.scaf.visible = false; }
      const u = clamp((t - this.tWalk) / 3.1), x = u * w.span; if (w.walk && u > 0 && u < 1) { const k = Math.abs(Math.sin(t * 6)); this.dar.visible = true; this.dar.position.set(x, topOf(this.cur, x) + w.thick / 2 + this.sag(x) + k * 0.3 - 0.02, 0); this.dar.rotation.z = Math.sin(t * 6) * 0.14; this.dar.scale.set(1.05, 0.95 + k * 0.12, 1.05); if (k < 0.18 && !this.dn) { this.dn = 1; sfx.hop(); this.hit(x, 0.035); } if (k > 0.5) this.dn = 0; } else this.dar.visible = false;
      this.lamps.forEach((l, i) => { if (u > 0 && x >= l.x) this.once('p' + i, () => { l.on = 1; sfx.lit(i); }); l.k = clamp(l.k + (l.on ? dt * 3 : 0)); l.m.visible = l.k > 0; l.m.scale.set(1, Math.max(0.01, back(l.k)), 1); l.m.position.y = topOf(this.cur, l.x) + w.thick / 2 + 0.4 + this.sag(l.x); });
      if (this.boat) this.boat.position.z = lerp(-7, 6.5, clamp((t - this.tFree - 0.4) / 5));
      if (t > this.tEnd && this.mode === 'show') { this.mode = 'stood'; this.gfx.sway = 0; this.onEnd?.(); }
    }
    if (this.boat) this.boat.position.y = -w.oy + 0.1 + Math.sin(this.t * 1.4) * 0.05;
  }
  world(p) { return new THREE.Vector3(p.x, p.y, p.z || 0).applyMatrix4(this.g.matrixWorld); }
  // camera: everything in view, seen from the side. top, bot: part of the screen covered by panels
  frame(asp, top, bot) {
    const w = this.w, H = w.rise + (this.mode === 'plan' ? 0.7 : 2.8), lo = w.temple ? -0.4 : -w.oy - 0.3, W = w.span + (this.mode === 'plan' ? 2.4 : 3.6), fov = Math.tan(this.gfx.cam.fov * Math.PI / 360), free = 1 - top - bot, d = Math.max((H - lo) / 2 / fov / free, W / 2 / fov / asp), mid = (H + lo) / 2 + (top - bot) * d * fov; return { d: d + 1.5, x: w.span / 2, y: mid };
  }
  end() { this.gfx.scene.remove(this.g); for (const s of this.st) s.m.geometry.dispose(); this.scaf.geometry.dispose(); this.gfx.sway = 0; }
}
