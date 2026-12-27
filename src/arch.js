// The arch as real stones: rigid bodies that only touch, no glue. Runs without graphics.
import { Chain } from './chain.js';
import { LINK } from './layout.js';
const G = 9.81;
export const DEPTH = 1.5;
export function makeChains(w, ns, bags) {               // ns: links per span, bags: [{ w, x }] along the line
  return w.spans.map((s, k) => { const c = new Chain([s[0], 0], [s[1], 0], ns[k] * LINK, ns[k]); c.bags = bags.filter(b => b.span === k); return c; });
}
export const minLinks = (w, k) => Math.ceil((w.spans[k][1] - w.spans[k][0]) * 1.06 / LINK);
export const height = (pts, x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0] || i === pts.length - 1) { const a = pts[i - 1], b = pts[i], t = (x - a[0]) / (b[0] - a[0] || 1e-6); return a[1] + (b[1] - a[1]) * t; } return 0; };
// what stands in the way before a single stone is laid; null when fine
export function check(w, curves) {
  if (w.boat) { const x = w.boat.x * w.span; for (const p of curves) { if (p[0][0] > x || p[p.length - 1][0] < x) continue; for (const e of [-0.5, -0.25, 0, 0.25, 0.5]) { const y = height(p, x + e * w.boat.w * (e === 0 ? 1 : 0.9)); if (y - w.thick / 2 < (e === 0 ? w.boat.h : w.boat.h * (Math.abs(e) > 0.3 ? 0.45 : 0.75))) return 'boat'; } } }
  if (w.reach) for (const p of curves) if (Math.max(...p.map(q => q[1])) < w.reach) return 'reach';
  return null;
}
export class Arch {
  constructor(R, w, curves) {
    this.R = R; this.w = w; this.t = 0; this.state = 'test'; this.acc = 0; this.stones = []; this.loose = []; this.worst = 0; this.shake = 0; this.walker = null;
    const W = this.phys = new R.World({ x: 0, y: -G, z: 0 }); W.timestep = 1 / 120; W.integrationParameters.numSolverIterations = 10;
    curves.forEach((P, k) => {
      const n = P.length - 1, h = w.thick / 2, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
      for (let i = 0; i < n; i++) {
        const cx = (P[i][0] + P[i + 1][0]) / 2, cy = (P[i][1] + P[i + 1][1]) / 2, v = [];
        for (const j of [i, i + 1]) for (const s of [-h, h]) for (const z of [-DEPTH / 2, DEPTH / 2]) v.push(P[j][0] + N[j][0] * s - cx, P[j][1] + N[j][1] * s - cy, z);
        const fixed = i === 0 || i === n - 1, b = W.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(cx, cy, 0).setCanSleep(false));   // the scaffold holds every stone at first
        W.createCollider(R.ColliderDesc.convexHull(new Float32Array(v)).setFriction(1).setRestitution(0), b);
        this.stones.push({ b, v, cx, cy, k, i, n, fixed, a: Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), off: 0 });
      }
    });
    { const q = this.stones[1], c = W.createRigidBody(R.RigidBodyDesc.dynamic()); W.createCollider(R.ColliderDesc.convexHull(new Float32Array(q.v)), c); this.m = c.mass(); W.removeRigidBody(c); }
    this.loads = w.loads.map((l, i) => { const x = l.x * w.span; let s = null, d = 1e9; for (const q of this.stones) if (Math.abs(q.cx - x) < d) { d = Math.abs(q.cx - x); s = q; } return { ...l, s, at: 0.6 + i * 0.6, on: 0 }; });
    this.held = true; this.tFree = 1.2 + this.loads.length * 0.6; this.tWalk = this.tFree + 2.4; this.tQuake = this.tWalk + (w.walk ? 4.6 : 0); this.tEnd = this.tQuake + (w.quake ? 3.4 : 0) + 0.8;
  }
  step(dt) {
    this.acc += Math.min(dt, 0.05); while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.tick(1 / 120); }
  }
  tick(h) {
    this.t += h; const { w, m, t } = this, S = this.stones, live = this.state !== 'fell';
    if (this.held && t > this.tFree) { this.held = false; for (const s of S) if (!s.fixed) s.b.setBodyType(this.R.RigidBodyType.Dynamic, true); }
    if (live) {
      for (const s of S) if (!s.fixed && !this.held) s.b.resetForces(true);
      for (const l of this.loads) { l.on = Math.max(0, Math.min(1, (t - l.at) / 0.35)); if (!l.s.fixed && !this.held) l.s.b.addForce({ x: 0, y: -G * m * l.w * l.on, z: 0 }, true); }
      this.walker = null;
      if (w.walk && t > this.tWalk && t < this.tWalk + 4.4) {
        const x = (t - this.tWalk) / 4.4 * w.span; let s = null, d = 1e9; for (const q of S) { const e = Math.abs(q.b.translation().x - x); if (e < d) { d = e; s = q; } }
        this.walker = { x, s }; if (!s.fixed) s.b.addForce({ x: 0, y: -G * m * w.walk, z: 0 }, true);
      }
      this.shake = w.quake && t > this.tQuake && t < this.tQuake + 3 ? w.quake * Math.sin(Math.PI * (t - this.tQuake) / 3) : 0;
      this.phys.gravity = { x: G * this.shake * Math.sin(t * 11), y: -G, z: 0 };
    }
    this.phys.step(); this.worst = 0; let bad = null;
    for (const s of S) { const q = s.b.translation(); s.off = Math.hypot(q.x - s.cx, q.y - s.cy); if (s.off > this.worst) { this.worst = s.off; bad = s; } }
    if (this.state === 'test') {
      if (this.worst > 0.9) this.fall(bad); else if (t > this.tEnd) this.state = 'stood';
    }
  }
  fall(bad) { this.state = 'fell'; this.bad = bad; this.fellAt = this.t; for (const s of this.stones) s.b.resetForces(true); this.phys.gravity = { x: 0, y: -G, z: 0 }; }
  free() { this.phys.free(); }
}
