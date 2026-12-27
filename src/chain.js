// The hanging chain. Position based, in the plane of the arch: x along the gap, y up, anchors on the beam.
// Every link weighs as much as one arch stone, and a bag weighs as much as the thing it stands for,
// so the shape the chain finds is the shape in which the flipped stones only push on each other.
export class Chain {
  // a, b: anchor points [x, y]; len: chain length; n: number of links (stones)
  constructor(a, b, len, n) {
    this.a = a; this.b = b; this.n = n; this.len = len; this.p = []; this.bags = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 1.5; this.p.push({ x, y, px: x, py: y }); }
  }
  get span() { return Math.hypot(this.b[0] - this.a[0], this.b[1] - this.a[1]); }
  // weights carried at each joint: half of both links next to it, plus the bags, shared between the two nearest joints
  masses() {
    const m = new Float64Array(this.n + 1).fill(1);
    for (const b of this.bags) { const f = Math.max(0.5, Math.min(this.n - 0.5, b.at)), i = Math.floor(f), t = f - i; m[i] += b.w * (1 - t); m[Math.min(this.n, i + 1)] += b.w * t; }
    return m;
  }
  step(dt, drag = 0.985, iters = 40) {
    const p = this.p, n = this.n, m = this.masses(), l = this.len / n, g = 22;
    for (let i = 1; i < n; i++) { const q = p[i], vx = (q.x - q.px) * drag, vy = (q.y - q.py) * drag; q.px = q.x; q.py = q.y; q.x += vx; q.y += vy - g * dt * dt; }
    for (let k = 0; k < iters; k++) {
      p[0].x = this.a[0]; p[0].y = this.a[1]; p[n].x = this.b[0]; p[n].y = this.b[1];
      for (let j = 0; j < n; j++) {
        const i = k & 1 ? n - 1 - j : j, u = p[i], v = p[i + 1], wu = i ? 1 / m[i] : 0, wv = i + 1 < n ? 1 / m[i + 1] : 0, dx = v.x - u.x, dy = v.y - u.y, d = Math.hypot(dx, dy) || 1e-6, s = (d - l) / d / (wu + wv);
        u.x += dx * s * wu; u.y += dy * s * wu; v.x -= dx * s * wv; v.y -= dy * s * wv;
      }
    }
  }
  settle(steps = 900) { for (let i = 0; i < steps; i++) this.step(1 / 60, 0.97, 60); return this; }
  // the same curve turned over, resting on two points
  flipped(a) { return this.p.map(q => [q.x - this.a[0] + a[0], this.a[1] - q.y + a[1]]); }
}
