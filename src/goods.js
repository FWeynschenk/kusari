// Goods as real objects: they tumble out of a workshop into its own yard, on the side you can see, and fly to you when swiped.
import * as THREE from 'three';
import * as M from './models.js';
import { solid } from './world.js';
import { plots, islets, ground } from './layout.js';
import { BUILD, RES } from './data.js';
import { angle } from './util.js';
const MAX = 240, LOW = ['garden', 'tea', 'orchard', 'clay'];
const body = (t) => LOW.includes(t) ? 0.8 : 0.7, fence = (t) => body(t) + 0.46;   // the yard is the ring between the two
export class Goods {
  constructor(R, gfx, world) {
    this.R = R; this.gfx = gfx; this.world = world; this.w = new R.World({ x: 0, y: -12, z: 0 }); this.items = []; this.fly = []; this.acc = 0; this.box = new Map(); this.im = {}; this.on = () => { }; this.wall = []; this.look = 0;
    for (const s of islets) { const [v, f] = solid(s); this.w.createCollider(R.ColliderDesc.trimesh(v, f).setFriction(0.9)); }
    for (const r in RES) { const m = new THREE.InstancedMesh(M.item(r), gfx.mat, MAX); m.castShadow = true; m.frustumCulled = false; m.count = 0; gfx.scene.add(m); this.im[r] = m; }
    this.X = new THREE.Object3D(); this.V = new THREE.Vector3();
  }
  sync(town) { // solid buildings, a fence nobody sees around each yard, and everything that can hide goods
    const keep = new Set(), C = this.R.ColliderDesc; for (const b of town.b) { const key = b.id + ':' + b.p; keep.add(key); if (this.box.has(key)) continue; const p = plots[b.p], l = [this.w.createCollider(C.cylinder(1.2, body(b.t)).setTranslation(p.x, p.y + 1.2, p.z).setFriction(0.3))];
      if (BUILD[b.t].makes) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = fence(b.t) + 0.1; l.push(this.w.createCollider(C.cuboid(0.1, 1.5, 0.27).setTranslation(p.x + Math.cos(a) * r, p.y + 1.4, p.z + Math.sin(a) * r).setRotation({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) }).setFriction(0.1))); } this.box.set(key, l); }
    for (const [k, l] of this.box) if (!keep.has(k)) { for (const c of l) this.w.removeCollider(c, false); this.box.delete(k); }
    for (const i of [...this.items]) { const b = town.b.find(b => b.id === i.id); if (!b) this.drop(i); else if (plots[b.p] !== i.p) { i.p = plots[b.p]; this.put(i); } }
    this.wall = []; for (const s of islets) this.wall.push(...s.trees);
    for (const b of town.b) { const p = plots[b.p], g = this.world.b.get(b.id)?.m.geometry; if (!g) continue; if (!g.boundingBox) g.computeBoundingBox(); this.wall.push({ x: p.x, z: p.z, r: body(b.t) - 0.05, top: p.y + g.boundingBox.max.y * 0.85 }); }
  }
  // is a point hidden from the camera by a building, a tree or a terrace?
  hidden(x, y, z) { const c = this.gfx.cam.position, dx = c.x - x, dz = c.z - z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, up = (c.y - y) / l; for (let t = 0.6; t < 3.2; t += 0.4) if ((ground(x + ux * t, z + uz * t) || 0) > y + up * t) return true; for (const w of this.wall) { const ax = w.x - x, az = w.z - z, t = ax * ux + az * uz; if (t < -w.r || t > 7 + w.r) continue; const o = Math.abs(ax * uz - az * ux); if (o >= w.r) continue; const near = Math.max(0, t - Math.sqrt(w.r * w.r - o * o)); if (t > 0 && y + up * near < w.top) return true; } return false; }
  // the emptiest spot in the yard that can be seen, nearest to the camera
  spot(p, t, me) { const c = this.gfx.cam.position, a0 = Math.atan2(c.z - p.z, c.x - p.x), r = (body(t) + fence(t)) / 2; let best = a0, bs = 1e9; for (let i = 0; i < 24; i++) { const a = a0 + (i - 12) / 24 * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; let s = Math.abs(angle(a - a0)) * 0.5 + (this.hidden(x, p.y + 0.15, z) ? 9 : 0) + Math.random() * 0.2; for (const o of this.items) if (o.p === p && o !== me) { const q = o.b.translation(), d = Math.hypot(q.x - x, q.z - z); if (d < 0.34) s += 1.4 * (1 - d / 0.4); } if (s < bs) { bs = s; best = a; } } return { x: p.x + Math.cos(best) * r, z: p.z + Math.sin(best) * r }; }
  // height at which a thing lands on what already lies there instead of inside it
  above(p, s, me) { let y = p.y + 0.18; for (const o of this.items) if (o.p === p && o !== me) { const q = o.b.translation(); if (Math.hypot(q.x - s.x, q.z - s.z) < 0.3) y = Math.max(y, q.y + 0.3); } return y; }
  // move a stray or hidden thing to a good spot; it is seen hopping there
  put(i) { const q = i.b.translation(), s = this.spot(i.p, i.t, i), y = this.above(i.p, s, i); i.hop = { x: q.x - s.x, y: q.y - y, z: q.z - s.z, t: 0 }; i.b.setTranslation({ x: s.x, y, z: s.z }, true); i.b.setLinvel({ x: 0, y: 0, z: 0 }, true); i.b.setAngvel({ x: 0, y: 0, z: 0 }, true); i.b.setAngularDamping(8); }   // it stays where it lands
  drop(i) { this.w.removeRigidBody(i.b); this.items.splice(this.items.indexOf(i), 1); }
  make(b, calm) {
    const r = BUILD[b.t].makes, p = plots[b.p], R = this.R, a = Math.random() * 6.28, s = this.spot(p, b.t);
    const d = R.RigidBodyDesc.dynamic().setTranslation(s.x, calm ? this.above(p, s) : p.y + 1.1, s.z).setRotation({ x: Math.sin(a) * 0.3, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }).setLinearDamping(0.25).setAngularDamping(0.7); if (!calm) d.setLinvel(0, 2.4, 0).setAngvel({ x: Math.random() * 6 - 3, y: 0, z: Math.random() * 6 - 3 });
    const o = this.w.createRigidBody(d), C = R.ColliderDesc; const col = { wood: () => C.capsule(0.1, 0.09).setRotation({ x: 0, y: 0, z: 0.7071, w: 0.7071 }), stone: () => C.cuboid(0.13, 0.1, 0.11), food: () => C.ball(0.13), clay: () => C.ball(0.14), tile: () => C.cuboid(0.16, 0.05, 0.13), tea: () => C.cylinder(0.12, 0.1), glass: () => C.ball(0.13), copper: () => C.cuboid(0.15, 0.06, 0.08) }[r](); this.w.createCollider(col.setFriction(0.8).setRestitution(r === 'food' || r === 'glass' ? 0.45 : 0.2), o); this.items.push({ b: o, r, t: b.t, id: b.id, p, age: 0 });
  }
  fill(town) { for (const b of town.b) if (BUILD[b.t].makes) for (let i = 0; i < b.yard; i++) this.make(b, true); }
  // one item leaves the yard: to = null flies to the counter, else to a point
  send(b, n = 1, to = null, delay = 0) { let k = 0; for (const i of [...this.items]) { if (i.id !== b.id) continue; const p = i.b.translation(), q = i.b.rotation(); this.fly.push({ r: i.r, a: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], to, t: -k * 0.045 - delay }); this.drop(i); if (++k >= n) break; } return k; }
  near(ray, r = 0.55) { let best = null, bd = r; for (const i of this.items) { const p = i.b.translation(); this.V.set(p.x, p.y, p.z); const d = ray.distanceToPoint(this.V); if (d < bd) { bd = d; best = i; } } return best; }
  // now and then, once the camera rests: whatever is hidden hops to where it can be seen
  tidy(dt) { this.look += dt; if (this.look < 0.4) return; this.look = 0; const c = this.gfx.cam.position, k = this.eye ? c.distanceTo(this.eye) : 9; (this.eye ||= new THREE.Vector3()).copy(c); if (k > 0.3) { for (const i of this.items) i.hid = 0; return; } for (const i of this.items) { if (i.age < 1.2 || i.hop) continue; const p = i.b.translation(); if (!this.hidden(p.x, p.y + 0.05, p.z)) { i.hid = 0; continue; } i.hid = (i.hid || 0) + 1; if (i.hid <= 13 && i.hid % 3 === 1) this.put(i); } }   // a few times only, some yards have no better side
  step(dt, aim) {
    this.acc += Math.min(dt, 0.05); this.w.timestep = 1 / 60; while (this.acc > 1 / 60) { this.acc -= 1 / 60; if (this.items.length) this.w.step(); } this.tidy(dt);
    const n = {}, X = this.X; for (const r in this.im) n[r] = 0;
    for (const i of this.items) { let p = i.b.translation(); if (p.y < i.p.y || Math.hypot(p.x - i.p.x, p.z - i.p.z) > fence(i.t) + 0.1) { this.put(i); p = i.b.translation(); } const q = i.b.rotation(); if (i.age < 1 && i.age + dt >= 1) { i.b.setAngularDamping(8); i.b.setLinearDamping(1.5); } i.age += dt; const s = Math.min(1, i.age * 5), h = i.hop; if (h && (h.t += dt * 2.6) >= 1) i.hop = null; if (n[i.r] >= MAX) continue; X.position.set(p.x, p.y, p.z); if (i.hop) { const e = 1 - h.t; X.position.x += h.x * e; X.position.y += h.y * e + Math.sin(h.t * Math.PI) * 0.9; X.position.z += h.z * e; } X.quaternion.set(q.x, q.y, q.z, q.w); X.scale.setScalar(s * 1.12); X.updateMatrix(); this.im[i.r].setMatrixAt(n[i.r]++, X.matrix); }
    for (const f of this.fly) { f.t += dt * 1.9; if (f.t >= 1) { this.on(f.to ? 'carried' : 'landed', f); continue; } const t = Math.max(0, f.t), e = t * t * (3 - 2 * t), to = f.to || aim(f.r); X.position.set(f.a[0] + (to.x - f.a[0]) * e, f.a[1] + (to.y - f.a[1]) * e + Math.sin(t * Math.PI) * 1.4, f.a[2] + (to.z - f.a[2]) * e); X.quaternion.set(...f.q); X.rotateY(t * 6); X.scale.setScalar(f.to ? 1.1 - t * 0.5 : 1.2 * (1 - e * 0.86)); X.updateMatrix(); if (n[f.r] < MAX) this.im[f.r].setMatrixAt(n[f.r]++, X.matrix); }
    this.fly = this.fly.filter(f => f.t < 1); for (const r in this.im) { this.im[r].count = n[r]; this.im[r].instanceMatrix.needsUpdate = true; }
  }
}
