// Land, paths, buildings on it, mist over what is not reached yet, people walking.
import * as THREE from 'three';
import { Kit, K, box, cyl, blob, tube } from './geo.js';
import * as M from './models.js';
import { islets, plots, works, height, pathR, STEP, H0 } from './layout.js';
import { ISLETS, BUILD } from './data.js';
import { TAU, rng, angle, clamp, lerp, back } from './util.js';

const at = (s, r, a) => [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r];
const gap = (s, l, a) => { const r = s.levels[l].base; if (!l) for (const d of s.doors) if (Math.abs(angle(a - d.a)) * r < 0.95) return true; return l > 0 && Math.abs(angle(a - s.stair)) * r < 0.55; };

function strip(fn, n, m, closed, level) { // fn(i / n, j / m) -> [x, y, z]
  const pos = [], idx = [], uv = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { pos.push(...fn(i / n, j / m)); uv.push(i, j); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); if (level) { const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); } else if (closed) { const N = g.attributes.normal; for (let j = 0; j <= m; j++) { const e = n * (m + 1) + j; N.setXYZ(e, N.getX(j), N.getY(j), N.getZ(j)); } } return g;
}
function land(s) {
  const k = new Kit(), R = rng(s.i * 13 + 3), N = 96, cols = [];
  s.levels.forEach((L, l) => {
    const y = L.y, lo = l ? y - STEP : -1.6, soft = ['#e8b27c', '#e2a87e', '#e6bd92'][l];
    k.add(strip((u, v) => { const a = u * TAU, p = at(s, L.r(a) * v, a); return [p[0], y, p[1]]; }, N, 3, true, true), '#dfe6cf', { k: K.grass });
    k.add(strip((u, v) => { const a = -u * TAU, f = (1 - v) * (1 - v), p = at(s, L.r(a) + f * (l ? 0.16 : 0.7) + 0.05 * Math.sin(a * 17), a); return [p[0], lerp(lo, y, v), p[1]]; }, N, 5, true), '#c98a6a', { k: K.stone, s: 2.2, c2: soft });
    // the long wavy bench of broken tiles
    let run = []; const flush = () => { if (run.length > 2) { const r = run, n = r.length - 1; k.add(strip((u, v) => { const a = r[Math.round(u * n)], h = 0.27 + 0.09 * Math.sin(a * L.base * 1.7), t = v * TAU, p = at(s, L.r(a) - 0.12 - Math.cos(t) * 0.19, a); return [p[0], y + 0.02 + Math.max(-0.05, h * (0.5 + 0.62 * Math.sin(t))), p[1]]; }, n, 8), '#fff', { k: K.rainbow, s: 3 }); for (const e of [r[0], r[n]]) { const p = at(s, L.r(e) - 0.1, e); k.add(blob(0.2, 1, 0.02), '#fff', { k: K.rainbow, s: 5, at: [p[0], y + 0.16, p[1]] }); } } run = []; };
    const NN = 180; let st = 0; for (let i = 0; i < NN; i++) if (gap(s, l, i / NN * TAU)) { st = i; break; } for (let i = 0; i <= NN; i++) { const a = -(st + i) / NN * TAU; if (gap(s, l, a)) flush(); else run.push(a); } flush();
    // path
    k.add(strip((u, v) => { const a = u * TAU, p = at(s, pathR(s, l, a) + (v - 0.5) * 0.62, a); return [p[0], y + 0.018, p[1]]; }, N, 1, true, true), '#f3dcb0', { k: K.mosaic, s: 4 });
    if (l) { const a = s.stair, r1 = L.r(a) + 0.45, r0 = L.r(a) - 0.75; for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, p = at(s, lerp(r1, r0, t), a), h = STEP * (i + 1) / 7; k.add(box((r1 - r0) / 7 + 0.05, h, 0.85, 0.03), '#f3dcb0', { k: K.mosaic, s: 5, at: [p[0], y - STEP + h / 2 + 0.01, p[1]], r: [0, -a, 0] }); } }
  });
  for (const d of s.doors) { // landing
    const r0 = pathR(s, 0, d.a), r1 = s.levels[0].r(d.a), c = Math.cos(d.a), z = Math.sin(d.a); k.add(box(r1 - r0 + 0.1, 0.04, 0.95, 0.01), '#f3dcb0', { k: K.mosaic, s: 4, at: [s.x + c * (r0 + r1) / 2, H0 + 0.01, s.z + z * (r0 + r1) / 2], r: [0, -d.a, 0] });
    for (const q of [-1, 1]) { const p = [s.x + c * (r1 - 0.25) - z * q * 0.92, s.z + z * (r1 - 0.25) + c * q * 0.92]; M.bone(k, p[0], H0, p[1], 0.85, 0.12, '#fbf0d9', K.mosaic); M.lantern(k, p[0], H0 + 1.0, p[1], 1.3, '#ff9a5a'); }
    k.add(box(0.9, 2.2, 1.9, 0.2), '#d9a27a', { k: K.stone, s: 2.5, at: [s.x + c * (r1 - 0.25), H0 - 1.15, s.z + z * (r1 - 0.25)], r: [0, -d.a, 0] });
  }
  for (const p of s.plots) k.add(new THREE.CircleGeometry(0.98, 26).rotateX(-Math.PI / 2), '#fbffe0', { k: K.grass, at: [p.x, p.y + 0.012, p.z] });
  // trees where nothing else fits: along the edge and in the corners between plots
  if (s.i !== 5) s.levels.forEach((L, l) => { const want = Math.round(s.plots.filter(p => p.l === l && p.r > 1).length * 0.6); for (let t = 0, n = 0; t < 400 && n < want; t++) { const a = R() * TAU, r = t < 250 ? L.r(a) - 0.62 : L.r(a) * (0.4 + R() * 0.5), q = at(s, r, a), m = s.room[l](a, r); if (m.edge < 0.5 || m.way < 0.8 || m.stop < 1.2 || (s.levels[l + 1] && r < s.levels[l + 1].r(a) + 0.5) || s.plots.some(p => p.l === l && Math.hypot(p.x - q[0], p.z - q[1]) < 1.3) || cols.some(c => c.l === l && Math.hypot(c.x - q[0], c.z - q[1]) < 1.1)) continue; n++; const sc = 0.52 + R() * 0.3; k.in([q[0], L.y, q[1]], R() * 6, sc, () => M.tree(k, s.tree[R() < 0.6 ? 0 : 1], 1 + Math.floor(R() * 5))); cols.push({ x: q[0], z: q[1], l, r: 0.62 * sc, top: L.y + 1.5 * sc }); } });
  if (s.i === 5) for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + 0.3, r = s.levels[0].r(a) - 1.6; if (s.doors.some(d => Math.abs(angle(d.a - a)) < 0.25) || Math.sin(a) > 0.75) continue; const q = at(s, r, a); k.in([q[0], H0, q[1]], a, 0.9 + R() * 0.3, () => M.tree(k, s.tree[i % 2], i)); }
  // stray rocks in the water
  for (let i = 0; i < 6; i++) { const a = R() * TAU, r = s.levels[0].r(a) + 1.2 + R() * 1.4, q = at(s, r, a); if (s.doors.some(d => Math.abs(angle(d.a - a)) < 0.5)) continue; k.add(blob(0.3 + R() * 0.45, i, 0.2, 1), '#c9a58e', { k: K.stone, s: 3, at: [q[0], -0.05, q[1]] }); }
  s.trees = cols; return k.done();
}
// triangles for the physics: tops, walls and the bench, coarse
export function solid(s) {
  const v = [], f = [], N = 80; s.levels.forEach((L, l) => { const rows = [[0.001, L.y, 1], [L.r, L.y, 0], [L.r, L.y + 0.24, 0], [L.r, l ? L.y - STEP : -1.5, 0.2]], b = v.length / 3; rows.forEach((r, j) => { for (let i = 0; i < N; i++) { const a = i / N * TAU, q = j === 0 ? 0 : r[0](a) - (j === 1 ? 0.24 : j === 2 ? 0.1 : -0.1), p = at(s, q, a); v.push(p[0], r[1], p[1]); } }); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = b + j * N + i, c = b + j * N + (i + 1) % N; f.push(a, c, a + N, c, c + N, a + N); } }); return [new Float32Array(v), new Uint32Array(f)];
}

export class World {
  constructor(gfx) {
    this.gfx = gfx; this.g = new THREE.Group(); gfx.scene.add(this.g); this.b = new Map(); this.spots = new Map(); this.arches = {}; this.anim = []; this.smoke = []; this.mist = [];
    for (const s of islets) { const m = this.mesh(land(s)); this.g.add(m); s.lampsOf = m.geometry.lamps; }
    for (const p of plots) if (p.spot) { const m = this.mesh(M.spot(p.spot)); this.sit(m, p); this.g.add(m); this.spots.set(p.i, m); }
    this.dot = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.98, 1.02, 0.07, 28), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }), 130); this.dot.frustumCulled = false; this.dot.count = 0; this.g.add(this.dot);
    this.halo = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false })); this.halo.visible = false; this.g.add(this.halo);
    this.makeMist(); this.makeSmoke(); this.makeFolk(); this.cats = [0, 1, 2].map(i => { const m = new THREE.InstancedMesh(M.prop('cat' + i), gfx.mat, 12); m.count = 0; m.castShadow = true; m.frustumCulled = false; this.g.add(m); return m; });
    this.boat = this.mesh(M.prop('boat')); this.boat.visible = false; this.g.add(this.boat);
  }
  mesh(g, mat = this.gfx.mat) { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
  turn(p) { return p.r < 1 ? 0 : Math.atan2(Math.cos(p.a), Math.sin(p.a)); }
  sit(m, p) { m.position.set(p.x, p.y, p.z); m.rotation.y = this.turn(p); }
  // buildings
  sync(town, drop) { // bring the meshes in line with the town
    const keep = new Set(); for (const b of town.b) { keep.add(b.id); const p = plots[b.p], key = b.t + b.lv; let e = this.b.get(b.id); if (!e) { e = { m: this.mesh(M.building(b.t, b.lv)), key }; this.g.add(e.m); this.b.set(b.id, e); this.sit(e.m, p); if (drop) this.drop(e.m); } else if (e.key !== key) { e.m.geometry = M.building(b.t, b.lv); e.key = key; this.sit(e.m, p); this.drop(e.m, 0.4); } e.t = b.t; e.p = p; if (!this.anim.some(a => a.m === e.m)) this.sit(e.m, p); e.m.userData.b = b; }
    for (const [id, e] of this.b) if (!keep.has(id)) { this.g.remove(e.m); this.b.delete(id); }
    const used = new Set(town.b.map(b => b.p)); for (const [i, m] of this.spots) m.visible = !used.has(i); this.lights();
    const c = [0, 0, 0], X = new THREE.Object3D(); for (let i = 0; i < Math.min(36, town.cats); i++) { const s = islets[[0, 1, 2, 0, 3, 4][i % 6]], a = i * 2.4 + 0.7, l = i % 2 && s.tops > 1 ? 1 : 0; let q = a; for (let j = 0; j < 9 && gap(s, l, q); j++) q += 0.2; const P = at(s, s.levels[l].r(q) - 0.1, q); X.position.set(P[0], s.levels[l].y + 0.24, P[1]); X.rotation.y = i * 1.9; X.scale.setScalar(1.25); X.updateMatrix(); this.cats[i % 3].setMatrixAt(c[i % 3]++, X.matrix); } this.cats.forEach((m, i) => { m.count = c[i]; m.instanceMatrix.needsUpdate = true; });
  }
  drop(m, h = 5) { this.anim.push({ m, t: 0, h, y: m.position.y }); }
  lights() {
    const L = [], P = new THREE.Vector3(); this.smoke.length = 0; for (const s of islets) L.push(...s.lampsOf);
    const put = (m) => { m.updateMatrixWorld(); for (const l of m.geometry.lamps || []) { P.set(l.x, l.y, l.z).applyMatrix4(m.matrixWorld); L.push({ x: P.x, y: P.y, z: P.z, s: l.s, c: l.c }); } for (const q of m.geometry.smoke || []) { P.set(...q).applyMatrix4(m.matrixWorld); this.smoke.push([P.x, P.y, P.z, m]); } };
    for (const e of this.b.values()) put(e.m); for (const [, m] of this.spots) if (m.visible) put(m); for (const a of Object.values(this.arches)) a.traverse(o => o.isMesh && put(o)); this.gfx.setHalos(L);
  }
  // plots that fit, while placing
  show(list, pick) { const X = new THREE.Object3D(), C = new THREE.Color(); this.dot.count = list.length; list.forEach((q, i) => { X.position.set(q.p.x, q.p.y + 0.05, q.p.z); X.scale.setScalar(q.p === pick ? 1 : 0.8); X.updateMatrix(); this.dot.setMatrixAt(i, X.matrix); this.dot.setColorAt(i, C.set(q.j > 0 ? '#ffb21e' : q.j < 0 ? '#f0506a' : '#ffffff')); }); this.dot.instanceMatrix.needsUpdate = true; if (this.dot.instanceColor) this.dot.instanceColor.needsUpdate = true; }
  range(p, r) { this.halo.visible = !!p; if (p) { this.halo.position.set(p.x, p.y + 0.12, p.z); this.halo.scale.set(r, 1, r); } }
  // finished arches
  setArch(id, group) { if (this.arches[id]) this.g.remove(this.arches[id]); this.arches[id] = group; this.g.add(group); this.lights(); }
  // mist
  makeMist() {
    const g = M.prop('puff'), mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#8a86b0', emissiveIntensity: 0.25 }); islets.forEach((s, i) => { if (!i) { this.mist.push(null); return; } const R = rng(i * 9), n = 36, m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; const q = []; for (let j = 0; j < n; j++) { const a = j * 2.4, r = Math.sqrt(j / n) * (s.levels[0].r(a) + 1.4), p = at(s, r, a); q.push({ x: p[0], z: p[1], y: 0.7 + (1 - r / s.r) * (s.tops * 1.1) + R() * 0.7, s: 1.5 + R() * 1.5, f: R() * 6 }); } m.userData = { q, k: 1, go: 1 }; this.g.add(m); this.mist.push(m); });
  }
  reveal(i, now) { const m = this.mist[i]; if (!m) return; m.userData.go = 0; if (now) m.userData.k = 0; }
  makeSmoke() { this.sm = new THREE.InstancedMesh(M.prop('puff'), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, emissive: '#ffffff', emissiveIntensity: 0.2, depthWrite: false }), 90); this.sm.frustumCulled = false; this.sp = []; this.g.add(this.sm); }
  burst(x, y, z, n = 8, s = 0.22) { for (let i = 0; i < n; i++) { const a = i / n * TAU; this.sp.push({ x, y, z, vx: Math.cos(a) * 1.3, vz: Math.sin(a) * 1.3, vy: 0.5, t: 0, l: 0.7, s }); } }
  // people
  makeFolk() { this.folk = []; this.fm = []; for (let i = 0; i < M.FOLKS; i++) { const m = new THREE.InstancedMesh(M.folk(i), this.gfx.mat, 10); m.castShadow = true; m.frustumCulled = false; m.count = 0; this.g.add(m); this.fm.push(m); } }
  links(town) { const L = islets.map(() => []); for (const id in town.done) { const w = works[id]; if (w.to !== undefined) { L[w.from].push([w.to, id, 0]); L[w.to].push([w.from, id, 1]); } } return L; }
  route(town, a, b) { // a, b: { s, l, a } on the paths
    const L = this.links(town), pre = { [a.s]: null }, q = [a.s]; while (q.length && !(b.s in pre)) { const s = q.shift(); for (const [t, id, e] of L[s]) if (!(t in pre)) { pre[t] = [s, id, e]; q.push(t); } } if (!(b.s in pre)) return null;
    const hops = []; for (let s = b.s; pre[s]; s = pre[s][0]) hops.unshift(pre[s]); const pts = []; let c = { ...a };
    const put = (s, r, an, y) => { const p = at(s, r, an); pts.push([p[0], y, p[1]]); };
    const arc = (s, l, to) => { const d = angle(to - c.a), n = Math.max(1, Math.round(Math.abs(d) * 5)); for (let i = 1; i <= n; i++) { const an = c.a + d * i / n; put(s, pathR(s, l, an), an, s.levels[l].y); } c.a = to; };
    const level = (s, l) => { while (c.l !== l) { arc(s, c.l, s.stair); const up = l > c.l, hi = up ? c.l + 1 : c.l, r = s.levels[hi].r(s.stair), pr = pathR(s, hi, s.stair), p = [[r + 0.45, s.levels[hi - 1].y], [r - 0.75, s.levels[hi].y], [pr, s.levels[hi].y]]; if (!up) p.reverse(); for (const [x, y] of p) put(s, x, s.stair, y); c.l += up ? 1 : -1; } };
    put(islets[c.s], pathR(islets[c.s], c.l, c.a), c.a, islets[c.s].levels[c.l].y);
    for (const [from, id, e] of hops) { const s = islets[from], w = works[id], d = s.doors.find(q => q.work === id); level(s, 0); arc(s, 0, d.a); const top = this.tops?.[id] || [[0, 0], [w.span, 0]], P = []; for (let i = 0; i <= 14; i++) { const x = i / 14 * w.span; P.push([w.ox + w.ux * x, w.oy + Math.max(0, this.deck(id, x)), w.oz + w.uz * x]); } if (e) P.reverse(); pts.push(...P); const t = islets[e ? w.from : w.to]; c = { s: t.i, l: 0, a: t.doors.find(q => q.work === id).a }; put(t, pathR(t, 0, c.a), c.a, H0); }
    const s = islets[b.s]; level(s, b.l); arc(s, b.l, b.a); return pts;
  }
  deck(id, x) { const c = this.curves?.[id]; if (!c) return 0; const w = works[id]; for (const p of c) if (x >= p[0][0] - 0.01 && x <= p[p.length - 1][0] + 0.01) return height(p, x) + w.thick / 2 * 1.05; return w.thick / 2; }
  walk(town, dt, t) {
    const want = town.b.length ? Math.min(42, town.people + (town.b.length ? 1 : 0)) : 0; while (this.folk.length < want) { const h = town.b[Math.floor(Math.random() * town.b.length)], p = plots[h.p]; this.folk.push({ i: this.folk.length, at: { s: p.s, l: p.l, a: p.a }, pts: null, wait: Math.random() * 3, u: 0, x: 0, y: -9, z: 0, ry: 0 }); } this.folk.length = Math.min(this.folk.length, want);
    const n = this.fm.map(() => 0), X = this.X ||= new THREE.Object3D();
    for (const f of this.folk) {
      if (!f.pts) { f.wait -= dt; if (f.wait <= 0 && town.b.length > 0) { const b = town.b[Math.floor(Math.random() * town.b.length)], p = plots[b.p], to = { s: p.s, l: p.l, a: p.a }, r = p.s === f.at.s || Math.random() < 0.45 ? this.route(town, f.at, to) : null; if (r && r.length > 1) { f.pts = r; f.i0 = 0; f.u = 0; f.at = to; f.v = 0.85 + Math.random() * 0.5; } else f.wait = 0.5; } }
      if (f.pts) { let m = dt * f.v; while (m > 0 && f.pts) { const a = f.pts[f.i0], b = f.pts[f.i0 + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1e-4; if (f.u + m >= d) { m -= d - f.u; f.u = 0; f.i0++; if (f.i0 >= f.pts.length - 1) { [f.x, f.y, f.z] = f.pts[f.pts.length - 1]; f.pts = null; f.wait = 1 + Math.random() * 6; } } else { f.u += m; m = 0; const k = f.u / d; f.x = lerp(a[0], b[0], k); f.y = lerp(a[1], b[1], k); f.z = lerp(a[2], b[2], k); const ry = Math.atan2(b[0] - a[0], b[2] - a[2]); f.ry += angle(ry - f.ry) * Math.min(1, dt * 9); } } }
      const type = f.i % this.fm.length; if (n[type] >= 10 || f.y < -5) continue; const hop = f.pts ? Math.abs(Math.sin(t * 7.5 + f.i)) : 0, side = ((f.i * 0.37) % 1 - 0.5) * 0.36; X.position.set(f.x + Math.cos(f.ry) * side, f.y + hop * 0.09 + 0.02, f.z - Math.sin(f.ry) * side); X.rotation.set(0, f.ry, f.pts ? Math.sin(t * 7.5 + f.i) * 0.09 : 0); X.scale.set(1.02, 1 + (f.pts ? (hop - 0.5) * 0.08 : Math.sin(t * 2 + f.i) * 0.015), 1.02); X.updateMatrix(); this.fm[type].setMatrixAt(n[type]++, X.matrix);
    }
    this.fm.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
  }
  step(town, dt, t) {
    const X = this.X ||= new THREE.Object3D();
    for (const a of this.anim) { a.t += dt * (a.h > 1 ? 2.1 : 2.6); const k = Math.min(1, a.t), hit = 0.5; if (k < hit) { const q = k / hit; a.m.position.y = a.y + a.h * (1 - q * q); a.m.scale.set(0.94, 1.08, 0.94); } else { const q = (k - hit) / (1 - hit), w = Math.sin(q * 9) * Math.exp(-q * 4) * 0.22; a.m.position.y = a.y; a.m.scale.set(1 + w, 1 - w, 1 + w); if (!a.hit) { a.hit = true; this.burst(a.m.position.x, a.y + 0.1, a.m.position.z, 10, 0.26); a.done?.(); this.onLand?.(a.m); } } if (k >= 1) { a.m.scale.setScalar(1); a.m.position.y = a.y; } }
    this.anim = this.anim.filter(a => a.t < 1);
    for (const m of this.mist) { if (!m || (m.userData.k <= 0 && !m.userData.go)) { if (m) m.visible = false; continue; } const d = m.userData; d.k = clamp(d.k + (d.go ? dt : -dt * 0.55)); d.q.forEach((q, i) => { const c = this.clear, k = clamp(d.k * 1.8 - (i % 7) / 9) * (c ? clamp((Math.hypot(q.x - c.x, q.z - c.z) - 3 - q.s) / 2.5) : 1), o = c ? 0 : 1 - k; X.position.set(q.x + Math.sin(t * 0.2 + q.f) * 0.5 + o * (q.x - islets[this.mist.indexOf(m)].x) * 0.9, q.y + Math.sin(t * 0.5 + q.f) * 0.14 + o * 2, q.z + o * (q.z - islets[this.mist.indexOf(m)].z) * 0.9); X.rotation.set(0, q.f, 0); X.scale.set(q.s * k * 1.25, q.s * k * 0.72, q.s * k * 1.1); X.updateMatrix(); m.setMatrixAt(i, X.matrix); }); m.instanceMatrix.needsUpdate = true; }
    this.pt = (this.pt || 0) + dt; if (this.pt > 0.32 && this.smoke.length) { this.pt = 0; for (let j = 0; j < Math.min(3, 1 + this.smoke.length / 8); j++) { const q = this.smoke[Math.floor(Math.random() * this.smoke.length)]; if (this.sp.length < 80) this.sp.push({ x: q[0], y: q[1], z: q[2], vx: 0.12, vz: -0.06, vy: 0.42, t: 0, l: 2.6, s: 0.15 }); } }
    let n = 0; for (const p of this.sp) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.l < 1) { p.vx *= 0.93; p.vz *= 0.93; } if (p.t < p.l && n < 90) { const k = p.t / p.l; X.position.set(p.x, p.y, p.z); X.rotation.set(0, 0, 0); X.scale.setScalar(p.s * (0.4 + k * 1.1) * (1 - k * k * k)); X.updateMatrix(); this.sm.setMatrixAt(n++, X.matrix); } } this.sp = this.sp.filter(p => p.t < p.l); this.sm.count = n; this.sm.instanceMatrix.needsUpdate = true;
    const B = this.boat, o = town.order; B.visible = !!o || (this.bt || 0) > 0; this.bt = clamp((this.bt || 0) + (o ? dt : -dt) * 0.3); if (B.visible) { const s = islets[0], a = 1.15, k = back(1 - Math.pow(1 - this.bt, 2)) * 0.98, e = s.levels[0].r(a), r = lerp(e + 26, e + 2.1, Math.min(1, k)); B.position.set(s.x + Math.cos(a) * r, 0.1 + Math.sin(t * 1.4) * 0.06, s.z + Math.sin(a) * r); B.rotation.set(Math.sin(t * 1.1) * 0.05, 0.25, Math.sin(t * 0.9) * 0.04); }
    this.walk(town, dt, t);
  }
}
