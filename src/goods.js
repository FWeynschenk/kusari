// Goods as real objects: they tumble out of a workshop, pile up in its yard, and fly to you when swiped.
import * as THREE from 'three';
import * as M from './models.js';
import { solid } from './world.js';
import { plots, islets } from './layout.js';
import { BUILD, RES } from './data.js';
const MAX = 90;
export class Goods {
  constructor(R, gfx) {
    this.R = R; this.gfx = gfx; this.w = new R.World({ x: 0, y: -12, z: 0 }); this.items = []; this.fly = []; this.acc = 0; this.box = new Map(); this.im = {}; this.on = () => { };
    for (const s of islets) { const [v, f] = solid(s); this.w.createCollider(R.ColliderDesc.trimesh(v, f).setFriction(0.9)); }
    for (const r in RES) { const m = new THREE.InstancedMesh(M.item(r), gfx.mat, MAX); m.castShadow = true; m.frustumCulled = false; m.count = 0; gfx.scene.add(m); this.im[r] = m; }
    this.X = new THREE.Object3D(); this.V = new THREE.Vector3();
  }
  sync(town) { // solid buildings
    const keep = new Set(); for (const b of town.b) { const key = b.id + ':' + b.p; keep.add(key); if (!this.box.has(key)) { const p = plots[b.p], low = ['garden', 'tea', 'orchard', 'clay'].includes(b.t); this.box.set(key, this.w.createCollider(this.R.ColliderDesc.cylinder(low ? 0.1 : 0.7, low ? 0.8 : 0.72).setTranslation(p.x, p.y + (low ? 0.1 : 0.7), p.z).setFriction(0.5))); } }
    for (const [k, c] of this.box) if (!keep.has(k)) { this.w.removeCollider(c, false); this.box.delete(k); }
    for (const i of [...this.items]) if (!town.b.some(b => b.id === i.id)) this.drop(i);
  }
  drop(i) { this.w.removeRigidBody(i.b); this.items.splice(this.items.indexOf(i), 1); }
  make(b, calm) {
    const r = BUILD[b.t].makes, p = plots[b.p], R = this.R, a = Math.random() * 6.28, out = p.r < 1 ? a : p.a + (Math.random() - 0.5) * 2.4, c = Math.cos(out), s = Math.sin(out);
    const d = R.RigidBodyDesc.dynamic().setTranslation(p.x + c * 0.86, p.y + (calm ? 0.4 : 1.1), p.z + s * 0.86).setRotation({ x: Math.sin(a) * 0.3, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }).setLinearDamping(0.25).setAngularDamping(0.7); if (!calm) d.setLinvel(c * 0.7, 2.6, s * 0.7).setAngvel({ x: Math.random() * 6 - 3, y: 0, z: Math.random() * 6 - 3 });
    const body = this.w.createRigidBody(d), C = R.ColliderDesc; const col = { wood: () => C.capsule(0.1, 0.09).setRotation({ x: 0, y: 0, z: 0.7071, w: 0.7071 }), stone: () => C.cuboid(0.13, 0.1, 0.11), food: () => C.ball(0.13), clay: () => C.ball(0.14), tile: () => C.cuboid(0.16, 0.05, 0.13), tea: () => C.cylinder(0.12, 0.1), glass: () => C.ball(0.13), copper: () => C.cuboid(0.15, 0.06, 0.08) }[r](); this.w.createCollider(col.setFriction(0.8).setRestitution(r === 'food' || r === 'glass' ? 0.45 : 0.2), body); this.items.push({ b: body, r, id: b.id, p, age: 0 });
  }
  fill(town) { for (const b of town.b) if (BUILD[b.t].makes) for (let i = 0; i < b.yard; i++) this.make(b, true); }
  // one item leaves the yard: to = null flies to the counter, else to a point
  send(b, n = 1, to = null, delay = 0) { let k = 0; for (const i of [...this.items]) { if (i.id !== b.id) continue; const p = i.b.translation(), q = i.b.rotation(); this.fly.push({ r: i.r, a: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], to, t: -k * 0.045 - delay }); this.drop(i); if (++k >= n) break; } return k; }
  near(ray, r = 0.55) { let best = null, bd = r; for (const i of this.items) { const p = i.b.translation(); this.V.set(p.x, p.y, p.z); const d = ray.distanceToPoint(this.V); if (d < bd) { bd = d; best = i; } } return best; }
  step(dt, aim) {
    this.acc += Math.min(dt, 0.05); this.w.timestep = 1 / 60; while (this.acc > 1 / 60) { this.acc -= 1 / 60; if (this.items.length) this.w.step(); }
    const n = {}, X = this.X; for (const r in this.im) n[r] = 0;
    for (const i of [...this.items]) { const p = i.b.translation(), q = i.b.rotation(); if (p.y < -0.6) { this.on('splash', p); const c = i.p, a = Math.random() * 6.28; i.b.setTranslation({ x: c.x + Math.cos(a) * 0.9, y: c.y + 0.8, z: c.z + Math.sin(a) * 0.9 }, true); i.b.setLinvel({ x: 0, y: 0, z: 0 }, true); continue; } i.age += dt; const s = Math.min(1, i.age * 5); if (n[i.r] >= MAX) continue; X.position.set(p.x, p.y, p.z); X.quaternion.set(q.x, q.y, q.z, q.w); X.scale.setScalar(s * 1.12); X.updateMatrix(); this.im[i.r].setMatrixAt(n[i.r]++, X.matrix); }
    for (const f of this.fly) { f.t += dt * 1.9; if (f.t >= 1) { this.on(f.to ? 'carried' : 'landed', f); continue; } const t = Math.max(0, f.t), e = t * t * (3 - 2 * t), to = f.to || aim(f.r); X.position.set(f.a[0] + (to.x - f.a[0]) * e, f.a[1] + (to.y - f.a[1]) * e + Math.sin(t * Math.PI) * 1.4, f.a[2] + (to.z - f.a[2]) * e); X.quaternion.set(...f.q); X.rotateY(t * 6); X.scale.setScalar(f.to ? 1.1 - t * 0.5 : 1.2 * (1 - e * 0.86)); X.updateMatrix(); if (n[f.r] < MAX) this.im[f.r].setMatrixAt(n[f.r]++, X.matrix); }
    this.fly = this.fly.filter(f => f.t < 1); for (const r in this.im) { this.im[r].count = n[r]; this.im[r].instanceMatrix.needsUpdate = true; }
  }
}
