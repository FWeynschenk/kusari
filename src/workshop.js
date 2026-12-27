// The chain workshop: hang, weigh, flip, let go.
import * as THREE from 'three';
import { Kit, K, box, tube, cyl } from './geo.js';
import * as M from './models.js';
import { tinted } from './gfx.js';
import { works, LINK } from './layout.js';
import { Arch, check, makeChains, minLinks, height, DEPTH } from './arch.js';
import { Chain } from './chain.js';
import { clamp, lerp, damp, back } from './util.js';
import { sfx } from './audio.js';

const place = (w) => { const g = new THREE.Group(); g.position.set(w.ox, w.oy, w.oz); g.rotation.y = Math.atan2(-w.uz, w.ux); return g; };
function stoneGeo(s) { // eight corners -> wedge with its own colour
  const v = s.v, P = (j, a, b) => { const o = (j * 4 + a * 2 + b) * 3; return [v[o], v[o + 1], v[o + 2]]; }, q = [], face = (a, b, c, d) => q.push(...a, ...b, ...c, ...c, ...b, ...d);
  face(P(0, 0, 1), P(1, 0, 1), P(0, 1, 1), P(1, 1, 1)); face(P(1, 0, 0), P(0, 0, 0), P(1, 1, 0), P(0, 1, 0)); face(P(0, 1, 1), P(1, 1, 1), P(0, 1, 0), P(1, 1, 0)); face(P(0, 0, 0), P(1, 0, 0), P(0, 0, 1), P(1, 0, 1)); face(P(0, 0, 0), P(0, 0, 1), P(0, 1, 0), P(0, 1, 1)); face(P(1, 0, 1), P(1, 0, 0), P(1, 1, 1), P(1, 1, 0));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.map(c => c * 0.985), 3)); g.computeVertexNormals(); return g;
}
const TINT = ['#f6e3c2', '#f3d2a8', '#fbeed6', '#eec9a2'];
const stoneKit = (s) => { const k = new Kit(); k.add(stoneGeo(s), TINT[(s.i * 7 + s.k) % 4], { k: K.mosaic, s: 5 }); return k; };
// the arch as it stays in the world
export function finished(id, curves) {
  const w = works[id], g = place(w), k = new Kit(), h = w.thick / 2;
  for (const P of curves) {
    const n = P.length - 1, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    for (let i = 0; i < n; i++) { const cx = (P[i][0] + P[i + 1][0]) / 2, cy = (P[i][1] + P[i + 1][1]) / 2, v = []; for (const j of [i, i + 1]) for (const s of [-h, h]) for (const z of [-DEPTH / 2, DEPTH / 2]) v.push(P[j][0] + N[j][0] * s - cx, P[j][1] + N[j][1] * s - cy, z); k.add(stoneGeo({ v }), TINT[(i * 7) % 4], { k: K.mosaic, s: 5, at: [cx, cy, 0] }); }
    for (const s of [-1, 1]) { k.add(tube(P.map((p, i) => [p[0] + N[i][0] * (h + 0.12), p[1] + N[i][1] * (h + 0.12), s * (DEPTH / 2 - 0.06)]), 0.13, n * 3, 8), '#fff', { k: K.rainbow, s: 5 }); if (!w.temple) for (let i = 2; i < n - 1; i += 3) M.lantern(k, P[i][0] + N[i][0] * (h + 0.4), P[i][1] + N[i][1] * (h + 0.4), s * (DEPTH / 2 - 0.06), 0.9, i % 2 ? '#ffb04a' : '#ff8a6a'); }
  }
  if (w.pier) pier(k, w);
  const m = new THREE.Mesh(k.done(), WS.mat); m.castShadow = m.receiveShadow = true; g.add(m);
  for (const l of w.loads) { const x = l.x * w.span, o = loadMesh(l, w); o.position.set(x, topOf(curves, x) + h * 0.9, w.temple ? 0 : side(l)); g.add(o); } return g;
}
const side = (l) => l.kind === 'torii' ? 0 : l.kind === 'lamp' ? -0.48 : -0.35;   // leave room to walk
const scale = (l) => l.kind === 'torii' ? 1.05 : l.kind === 'lamp' ? 0.95 : l.kind === 'pagoda' ? 0.8 : l.kind === 'roof' ? 0.82 : 0.85;
function loadMesh(l, w) { const m = new THREE.Mesh(M.load(l.kind), WS.mat); m.scale.setScalar(scale(l)); if (l.kind === 'torii') m.rotation.y = Math.PI / 2 - 0.45; m.castShadow = m.receiveShadow = true; return m; }
function pier(k, w) { const x = w.span * w.pier; k.add(tube([[x, -3, 0], [x, -1.2, 0], [x, -0.1, 0]], (t) => 0.95 - t * 0.35 + 0.25 * Math.pow(t, 6), 10, 12), '#f3d2a8', { k: K.mosaic, s: 4 }); k.add(box(1.3, 0.24, DEPTH + 0.3, 0.1), '#fff', { k: K.rainbow, s: 5, at: [x, -0.08, 0] }); }
const topOf = (curves, x) => { let b = 0; for (const p of curves) if (x >= p[0][0] - 0.01 && x <= p[p.length - 1][0] + 0.01) b = height(p, x); return b; };

export class WS {
  static mat;
  constructor(R, gfx, id, prev, labels) {
    const w = this.w = works[id]; this.id = id; this.R = R; this.gfx = gfx; this.mode = 'hang'; this.t = 0; this.labels = labels; this.sel = 0; this.tries = 0; this.speed = 1; this.g = place(w); gfx.scene.add(this.g);
    const lo = w.spans.map((_, k) => minLinks(w, k)); this.ns = prev?.ns || (w.spans.length > 1 ? lo.map(n => n + 1) : [Math.max(lo[0], w.start)]); this.lo = lo;
    this.bags = w.bags.map((b, i) => ({ w: b, i, span: prev?.bags?.[i]?.[0] ?? -1, at: prev?.bags?.[i]?.[1] ?? 0, x: 0, y: 0 })); this.chains = makeChains(w, this.ns, []); this.share(); for (const c of this.chains) c.settle(160);
    // chain
    this.cg = new THREE.Group(); this.g.add(this.cg); this.links = new THREE.InstancedMesh(M.prop('link'), WS.mat, 90); this.links.castShadow = true; this.links.frustumCulled = false; this.cg.add(this.links);
    this.bm = this.bags.map(b => { const m = new THREE.Mesh(M.prop('bag'), WS.mat); m.castShadow = true; m.scale.setScalar(0.55 + Math.cbrt(b.w) * 0.33); m.visible = false; this.cg.add(m); return m; });
    const kb = new Kit(); kb.add(cyl(0.13, 0.13, w.span + 1.8, 10).rotateZ(Math.PI / 2), '#f2571f', { at: [w.span / 2, 0.16, 0] }); for (const x of [-0.7, w.span + 0.7]) kb.add(cyl(0.2, 0.2, 0.2, 10).rotateZ(Math.PI / 2), '#ffb21e', { at: [x, 0.16, 0] }); for (const s of w.spans) for (const x of s) kb.add(cyl(0.035, 0.035, 0.2, 6), '#3d2430', { at: [x, 0.05, 0] }); this.beam = new THREE.Mesh(kb.done(), WS.mat); this.beam.castShadow = true; this.cg.add(this.beam);
    this.poles = [-0.7, w.span + 0.7].map(x => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1, 8).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#7fae4a' })); m.position.set(x, 0, -0.25); m.castShadow = true; this.g.add(m); return m; });
    // the arch it will become
    this.gm = tinted({ transparent: true, opacity: 0.86 }); this.gm.depthWrite = false; this.ghost = new THREE.Group(); this.g.add(this.ghost); this.gmesh = this.chains.map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.gm); m.frustumCulled = false; this.ghost.add(m); return m; });
    this.loads = w.loads.map(l => { const m = loadMesh(l, w); this.g.add(m); return m; });
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffd24a' }), 160); this.beads.frustumCulled = false; this.g.add(this.beads);
    const ks = new Kit(); if (w.pier) pier(ks, w); if (ks.parts.length) { const m = new THREE.Mesh(ks.done(), WS.mat); m.castShadow = m.receiveShadow = true; this.g.add(m); }
    if (w.boat) { this.boat = new THREE.Group(); const m = new THREE.Mesh(M.prop('boat'), WS.mat); m.scale.set(1.05, w.boat.h / 2.65, 1.05); m.castShadow = true; m.rotation.y = 0.12; this.boat.add(m); this.boat.position.set(w.boat.x * w.span - 0.5, -w.oy + 0.1, -0.1); this.g.add(this.boat); }
    if (w.reach) { this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, w.span + 2.4, 6).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb21e' })); this.line.position.set(w.span / 2, w.reach, 0); this.g.add(this.line); }
    this.dar = new THREE.Mesh(M.prop('daruma'), WS.mat); this.dar.castShadow = true; this.dar.visible = false; this.dar.rotation.y = 0.5; this.g.add(this.dar); this.X = new THREE.Object3D(); this.top = this.rise() + 2.8; this.yB = this.beamY(); this.splash = []; this.bad = null;
  }
  get n() { return this.ns.reduce((a, b) => a + b); }
  share() { this.chains.forEach((c, k) => c.bags = this.bags.filter(b => b.span === k)); }
  rise() { let y = 1; for (const c of this.chains) for (const p of c.p) y = Math.max(y, -p.y); return y; }
  head() { let y = this.rise(); this.w.loads.forEach((l) => { y = Math.max(y, topOf(this.curves(), l.x * this.w.span) + (l.kind === 'pagoda' || l.kind === 'crown' ? 2.1 : l.kind === 'lamp' ? 1.4 : 1.7)); }); return Math.max(y, this.w.reach ? this.w.reach + 0.3 : 0); }
  beamY() { return this.head() + this.rise() + 2.1; }
  curves() { return this.chains.map(c => c.flipped([c.a[0], 0])); }
  // longer or shorter by one link, keeping the shape and the bags
  links_(k, d) {
    const w = this.w, n = this.ns[k] + d; if (this.mode !== 'hang' || n < this.lo[k] || (d > 0 && this.n >= w.max)) return false; const old = this.chains[k], c = new Chain(old.a, old.b, n * LINK, n);
    for (let i = 0; i <= n; i++) { const f = i / n * old.n, j = Math.min(old.n - 1, Math.floor(f)), t = f - j, a = old.p[j], b = old.p[j + 1]; c.p[i].x = c.p[i].px = lerp(a.x, b.x, t); c.p[i].y = c.p[i].py = lerp(a.y, b.y, t); }
    for (const b of this.bags) if (b.span === k) b.at = b.at / old.n * n; this.ns[k] = n; this.chains[k] = c; this.share(); this.sel = k; this.bad = null; sfx.link(n); return true;
  }
  // the point on a chain nearest to a point in the plane
  nearest(x, y) { let best = null; this.chains.forEach((c, k) => { for (let i = 0; i < c.n; i++) { const a = c.p[i], b = c.p[i + 1], dx = b.x - a.x, dy = b.y - a.y, t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)), d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y); if (!best || d < best.d) best = { d, k, at: clamp(i + t, 0.5, c.n - 0.5) }; } }); return best; }
  toPlane(ray) { const o = ray.origin.clone(), d = ray.direction.clone(); this.g.updateMatrixWorld(); const m = this.g.matrixWorld.clone().invert(); o.applyMatrix4(m); d.transformDirection(m); const t = -o.z / d.z; return { x: o.x + d.x * t, y: o.y + d.y * t - this.yB }; }
  bagAt(p) { let best = null, bd = 0.95; for (const b of this.bags) { if (b.span < 0) continue; const d = Math.hypot(b.x - p.x, b.y - 0.75 - p.y); if (d < bd) { bd = d; best = b; } } return best; }
  hold(b, p) { this.bad = null; const q = this.nearest(p.x, p.y + 0.9), was = b.span; if (q.d < 1.9) { b.span = q.k; b.at = q.at; if (was < 0) sfx.link(8); } else b.span = -1; b.free = b.span < 0 ? p : null; this.share(); this.sel = Math.max(0, b.span); }
  letGo(b) { b.free = null; }
  problem() { return check(this.w, this.curves()); }
  state() { return { ns: [...this.ns], bags: this.bags.map(b => [b.span, +b.at.toFixed(2)]) }; }
  flip() { if (this.mode !== 'hang' || this.problem()) return false; this.mode = 'flip'; this.t = 0; this.tries++; for (const c of this.chains) c.settle(200); this.cur = this.curves(); sfx.flip(); return true; }
  start() {
    this.mode = 'test'; this.t = 0; this.arch = new Arch(this.R, this.w, this.cur); this.sm = this.arch.stones.map(s => { const mt = tinted(), m = new THREE.Mesh(stoneKit(s).done(), mt); m.castShadow = m.receiveShadow = true; m.visible = false; m.position.set(s.cx, s.cy, 0); this.g.add(m); return m; }); this.cg.visible = false; this.poles.forEach(p => p.visible = false); this.ghost.visible = false; this.beads.count = 0; this.hit = 0; this.free = this.arch.tFree; for (const m of this.loads) m.visible = false;
    const k = new Kit(), w = this.w; this.cur.forEach((P) => { const n = P.length - 1; for (let i = 2; i < n - 1; i += 2) { const h = P[i][1] - w.thick / 2; for (const z of [-0.5, 0.5]) k.add(cyl(0.05, 0.05, h + (w.temple ? 0 : 1.2), 5), '#c99656', { at: [P[i][0], (h - (w.temple ? 0 : 1.2)) / 2, z] }); } }); this.scaf = new THREE.Mesh(k.done(), WS.mat); this.g.add(this.scaf);
  }
  back() { this.arch?.free(); this.arch = null; for (const m of this.sm || []) { this.g.remove(m); m.geometry.dispose(); m.material.dispose(); } this.sm = null; if (this.scaf) { this.g.remove(this.scaf); this.scaf = null; } this.mode = 'hang'; this.cg.visible = true; this.cg.rotation.x = 0; this.cg.position.set(0, this.yB, 0); this.poles.forEach(p => p.visible = true); this.ghost.visible = true; this.dar.visible = false; for (const m of this.loads) { m.visible = true; m.rotation.x = m.rotation.z = 0; m.userData.v = null; } this.gfx.sway = 0; }
  drawGhost(red) {
    const h = this.w.thick / 2; this.chains.forEach((c, k) => { const P = c.p, n = c.n, g = this.gmesh[k].geometry, need = (n) * 18; if (!g.attributes.position || g.attributes.position.count !== need) { g.dispose(); const G = this.gmesh[k].geometry = new THREE.BufferGeometry(), A = (s) => new THREE.BufferAttribute(new Float32Array(need * s), s); G.setAttribute('position', A(3)); G.setAttribute('normal', A(3)); G.setAttribute('uv', A(2)); G.setAttribute('aK', A(2)); G.setAttribute('color', A(3)); G.attributes.color.array.fill(0.93); for (let i = 0; i < need; i++) G.attributes.aK.setXY(i, 1, 5); }
      const G = this.gmesh[k].geometry, p = G.attributes.position, N = G.attributes.normal; let o = 0; const nn = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y); return [(b.y - a.y) / l, (b.x - a.x) / l]; }), z = DEPTH / 2, quad = (a, b, c, d, nx, ny, nz) => { for (const q of [a, b, c, c, b, d]) { p.setXYZ(o, q[0], q[1], q[2]); N.setXYZ(o++, nx, ny, nz); } };
      for (let i = 0; i < n; i++) { const e = (j, s, zz) => [P[j].x + nn[j][0] * s, -P[j].y + nn[j][1] * s, zz]; quad(e(i, -h, z), e(i + 1, -h, z), e(i, h, z), e(i + 1, h, z), 0, 0, 1); quad(e(i, h, z), e(i + 1, h, z), e(i, h, -z), e(i + 1, h, -z), nn[i][0], nn[i][1], 0); quad(e(i, -h, -z), e(i + 1, -h, -z), e(i, -h, z), e(i + 1, -h, z), -nn[i][0], -nn[i][1], 0); } p.needsUpdate = N.needsUpdate = true; });
    this.gm.hot.set(0.95, 0.12, 0.18, damp(this.gm.hot.w, red ? 0.65 : 0, 8, 0.016));
  }
  step(dt) {
    const w = this.w, X = this.X; this.t += dt; const lab = [];
    if (this.mode === 'hang' || this.mode === 'flip') {
      if (this.mode === 'hang') { for (let i = 0; i < 2; i++) for (const c of this.chains) c.step(1 / 60); }
      this.yB = damp(this.yB, this.beamY(), 6, dt); let n = 0;
      for (const c of this.chains) for (let i = 0; i < c.n; i++) { const a = c.p[i], b = c.p[i + 1], s = LINK / 2 / 0.52; for (let j = 0; j < 2; j++) { const t = (j + 0.5) / 2; X.position.set(lerp(a.x, b.x, t), lerp(a.y, b.y, t), 0); X.rotation.set(0, 0, Math.atan2(b.y - a.y, b.x - a.x)); X.rotateX((i * 2 + j) % 2 ? Math.PI / 2 : 0); X.scale.setScalar(s); X.updateMatrix(); if (n < 90) this.links.setMatrixAt(n++, X.matrix); } } this.links.count = n; this.links.instanceMatrix.needsUpdate = true;
      this.bags.forEach((b, i) => { const m = this.bm[i]; if (b.span >= 0) { const c = this.chains[b.span], j = Math.min(c.n - 1, Math.floor(b.at)), t = b.at - j; b.x = lerp(c.p[j].x, c.p[j + 1].x, t); b.y = lerp(c.p[j].y, c.p[j + 1].y, t); } else if (b.free) { b.x = b.free.x; b.y = b.free.y + 0.9; } m.visible = b.span >= 0 || !!b.free; const s = m.scale.x; m.position.set(b.x, b.y - 0.28 * s, 0.12); if (m.visible && this.mode === 'hang') lab.push({ x: b.x, y: this.yB + b.y - 0.48 * s, z: 0.5, t: b.w, c: 'bagn' }); });
      this.poles.forEach(p => p.scale.y = this.yB + 0.2);
      if (this.mode === 'hang') {
        this.cg.position.set(0, this.yB, 0); this.cg.rotation.x = 0; const pr = this.problem(); this.drawGhost(pr); this.prob = pr; const cur = this.curves(); let q = 0;
        w.loads.forEach((l, i) => { const x = l.x * w.span, y = topOf(cur, x) + w.thick / 2, m = this.loads[i]; m.position.set(x, y, 0); const top = y + (l.kind === 'pagoda' || l.kind === 'crown' ? 1.85 : 1.45), end = this.yB - topOf(cur, x); lab.push({ x, y: top + 0.3, z: 0.3, t: l.w, c: 'loadn' }); for (let yy = top + 0.75; yy < end - 0.1 && q < 160; yy += 0.24) { X.position.set(x, yy + ((this.t * 0.4) % 1) * 0.24, 0); X.rotation.set(0, 0, 0); X.scale.setScalar(1); X.updateMatrix(); this.beads.setMatrixAt(q++, X.matrix); } }); this.beads.count = q; this.beads.instanceMatrix.needsUpdate = true;
        if (w.reach) lab.push({ x: w.span / 2, y: w.reach, z: 0, t: 'At least this high', c: 'reachn' + (pr === 'reach' ? ' bad' : '') }); if (this.bad) lab.push({ x: this.bad.x, y: this.yB - topOf(cur, this.bad.x), z: 0.4, t: this.bad.up ? 'Rose here' : 'Sank here', c: 'badn' });
      } else {
        const k = clamp(this.t / 1.15), e = k * k * (3 - 2 * k), mid = this.yB / 2, a = Math.PI * e; this.cg.position.set(0, mid + Math.cos(a) * mid, Math.sin(a) * mid); this.cg.rotation.x = a; this.poles.forEach(p => p.scale.y = Math.max(0.01, (this.yB + 0.2) * (1 - e))); this.gm.hot.w = 0; if (this.t > 1.3) { this.start(); sfx.stone(0); }
      }
    } else if (this.arch) {
      const A = this.arch; const show = clamp(this.t / 1.0); let built = true; this.sm.forEach((m, i) => { const s = A.stones[i], u = Math.abs((s.i + 0.5) / s.n * 2 - 1), k = clamp((show * 1.5 - (1 - u)) * 3); if (k < 1) built = false; if (k > 0 && !m.visible) { m.visible = true; if (i % 2) sfx.stone(1 - u); } if (m.visible) { const q = s.b.translation(), r = s.b.rotation(); m.position.set(q.x, q.y + (1 - back(k)) * 0.8, q.z); m.quaternion.set(r.x, r.y, r.z, r.w); m.scale.setScalar(Math.max(0.01, back(k))); m.material.hot.set(0.96, 0.1, 0.12, clamp((s.off - 0.12) * 1.6) * 0.75); } });
      if (built && show >= 1) {
        const sl = A.state === 'fell' ? (A.t - A.fellAt < 0.7 ? 0.38 : 1) : 1; A.step(dt * sl);
        A.loads.forEach((l, i) => { const m = this.loads[i]; if (A.t > l.at - 0.3) { if (!m.visible) { m.visible = true; } const q = l.s.b.translation(), r = l.s.b.rotation(), da = 2 * Math.atan2(r.z, r.w); if (A.state !== 'fell') { const k = clamp((A.t - l.at + 0.3) / 0.3), dx = l.x * w.span - l.s.cx, base = topOf(this.cur, l.x * w.span) + w.thick / 2; m.position.set(l.x * w.span + q.x - l.s.cx, base + (q.y - l.s.cy) + (1 - k * k) * 3, 0); m.rotation.z = m.rotation.z * 0.9 + (r.w === 1 ? 0 : (da) * 0.0); if (k >= 1 && !(this.hit >> i & 1)) { this.hit |= 1 << i; sfx.thud(l.w); this.gfx.kick = 0.12; } } else { const v = m.userData.v ||= { x: (Math.random() - 0.5) * 1.5, y: 0, z: Math.random() * 1.2, r: (Math.random() - 0.5) * 3 }; v.y -= 9.8 * dt * sl; m.position.x += v.x * dt * sl; m.position.y += v.y * dt * sl; m.position.z += v.z * dt * sl; m.rotation.z += v.r * dt * sl; m.rotation.x += v.r * 0.6 * dt * sl; if (m.position.y < -4) m.visible = false; } } });
        if (this.scaf && !A.held) { const k = this.sk = (this.sk || 0) + dt; this.scaf.position.y = -k * k * 7; if (k < dt * 1.5) sfx.scaffold(); if (k > 1) { this.g.remove(this.scaf); this.scaf = null; this.sk = 0; } }
        const W = A.walker; this.dar.visible = !!W && A.state !== 'fell'; if (W) { const k = Math.abs(Math.sin(A.t * 5)), y = topOf(this.cur, W.x) + w.thick / 2 + (W.s.b.translation().y - W.s.cy); this.dar.position.set(W.x, y + k * 0.28 - 0.02, 0); this.dar.rotation.z = Math.sin(A.t * 5) * 0.14; this.dar.scale.set(1.05, 0.95 + k * 0.12, 1.05); if (k < 0.16 && !this.dn) { this.dn = 1; sfx.hop(); } if (k > 0.5) this.dn = 0; }
        this.gfx.sway = A.shake; if (A.shake && !this.qk) { this.qk = 1; sfx.rumble(); }
        for (const s of A.stones) if (!s.wet && s.b.translation().y < -w.oy) { s.wet = 1; if (!w.temple) { this.onSplash?.(this.world(s.b.translation())); } if (this.splashN = (this.splashN || 0) + 1, this.splashN % 3 === 1) sfx.splash(); }
        if (A.state === 'fell' && this.mode === 'test') { this.mode = 'fell'; this.t = 5; let dn = null, up = null; for (const s of A.stones) { const d = s.b.translation().y - s.cy; if (!dn || d < dn.d) dn = { d, x: s.cx }; if (!up || d > up.d) up = { d, x: s.cx }; } const use = -dn.d > up.d * 0.8 ? { x: dn.x, up: false } : { x: up.x, up: true }; this.why = use; sfx.crash(); this.gfx.kick = 0.4; this.onEnd?.(false); }
        if (A.state === 'stood' && this.mode === 'test') { this.mode = 'stood'; this.gfx.sway = 0; this.onEnd?.(true); }
        if (this.mode === 'fell' && A.t - A.fellAt > 3.2) { const y = this.why; this.back(); this.bad = y; this.qk = 0; this.splashN = 0; this.onBack?.(y); }
      }
    }
    this.lab = lab;
  }
  world(p) { return new THREE.Vector3(p.x, p.y, p.z || 0).applyMatrix4(this.g.matrixWorld); }
  // camera: everything in view, seen from the side
  frame(asp, top, bot) { // top, bot: part of the screen covered by panels
    const w = this.w, hang = this.mode === 'hang' || this.mode === 'flip', H = hang ? this.yB + 1.2 : Math.max(this.head() + 1.6, w.reach || 0), lo = w.temple ? -0.6 : -w.oy - 0.8, W = w.span + (hang ? 2.6 : 4.4), fov = Math.tan(this.gfx.cam.fov * Math.PI / 360), free = 1 - top - bot, d = Math.max((H - lo) / 2 / fov / free, W / 2 / fov / asp), mid = (H + lo) / 2 + (top - bot) / 2 * d * fov * 2 * 1; return { d: d + 1.5, x: w.span / 2, y: mid };
  }
  end() { if (this.arch) this.back(); this.gfx.scene.remove(this.g); this.gfx.sway = 0; }
}
