// The bridge puzzle: fill the plan of an arch with cut stones. No graphics here, so the maker and the checks can use it too.
// A shape is a list of cells [column, row]; the first cell of a shape with a lantern carries the lantern.
export const cellsOf = (plan) => plan.flatMap((r, y) => [...r].flatMap((c, x) => c === '#' ? [[x, y]] : []));
export const turned = (cells, n = 1) => { let c = cells; for (let i = 0; i < (n & 3); i++) c = c.map(([x, y]) => [-y, x]); const mx = Math.min(...c.map(p => p[0])), my = Math.min(...c.map(p => p[1])); return c.map(([x, y]) => [x - mx, y - my]); };
export const sizeOf = (c) => [Math.max(...c.map(p => p[0])) + 1, Math.max(...c.map(p => p[1])) + 1];
const keyOf = (c) => c.map(p => p.join()).sort().join(' ');

export class Fit {
  // w: { plan, turn }, puz: { pieces: [cells], lamps: [indexes of pieces with a lantern], at: [[x, y]] cells for lanterns, key: [[turn, x, y]] }
  constructor(w, puz, was) {
    this.w = w; this.puz = puz; this.cells = cellsOf(w.plan); this.idx = new Map(this.cells.map((c, i) => [c.join(), i])); this.spot = new Set(puz.at.map(c => this.idx.get(c.join())));
    this.p = puz.pieces.map((c, i) => ({ i, c, r: 0, on: null, lamp: puz.lamps.includes(i), fixed: false })); this.help = !!was?.help;
    if (was?.p?.length === this.p.length) was.p.forEach(([r, x, y, fixed], i) => { const p = this.p[i]; p.r = r; if (x !== null && this.can(p, x, y)) { p.on = [x, y]; p.fixed = !!fixed; } });
  }
  save() { return { help: this.help, p: this.p.map(p => [p.r, p.on ? p.on[0] : null, p.on ? p.on[1] : null, p.fixed ? 1 : 0]) }; }
  shape(p, r = p.r) { return turned(p.c, r); }
  at(x, y) { return this.p.find(p => p.on && this.shape(p).some(c => c[0] + p.on[0] === x && c[1] + p.on[1] === y)); }
  // null when the piece fits there, else what is wrong: 'out', 'taken' or 'lamp'
  wrong(p, x, y) { let bad = null; this.shape(p).forEach(([a, b], i) => { const k = this.idx.get([a + x, b + y].join()); if (k === undefined) { bad = 'out'; return; } if (bad === 'out') return; const o = this.at(a + x, b + y); if (o && o !== p) bad = 'taken'; else if (!bad && this.spot.has(k) !== (p.lamp && i === 0)) bad = 'lamp'; }); return bad; }
  can(p, x, y) { return !this.wrong(p, x, y); }
  // the nearest place that fits, for a piece held at x, y (in cells, with fractions)
  snap(p, x, y, reach = 0.95) { let best = null, bd = reach; for (let a = Math.floor(x); a <= Math.floor(x) + 1; a++) for (let b = Math.floor(y); b <= Math.floor(y) + 1; b++) { const d = Math.hypot(a - x, b - y); if (d < bd && this.can(p, a, b)) { bd = d; best = [a, b]; } } return best; }
  get full() { return this.p.every(p => p.on); }
  get left() { return this.cells.length - this.p.reduce((a, p) => a + (p.on ? p.c.length : 0), 0); }
  // put one piece where it belongs, keeping as much of what is there as possible
  hint() {
    const sol = solve(this, { max: 1, keep: true, cap: 4e5 }).out[0], K = sol || this.puz.key, same = (p) => { const k = K[p.i]; return p.on && keyOf(this.shape(p).map(c => [c[0] + p.on[0], c[1] + p.on[1]])) === keyOf(this.shape(p, k[0]).map(c => [c[0] + k[1], c[1] + k[2]])); };
    const p = this.p.filter(p => !same(p)).sort((a, b) => b.c.length - a.c.length)[0]; if (!p) return null; this.help = true; const [r, x, y] = K[p.i]; p.r = r; p.on = null; for (const c of this.shape(p)) { const o = this.at(c[0] + x, c[1] + y); if (o) { o.on = null; o.fixed = false; } } p.on = [x, y]; p.fixed = true; return p;
  }
}

// All ways to fill the plan, up to max. keep: leave placed pieces where they are. steps: how much was tried, a measure of how hard it is.
export function solve(f, { max = 1e9, keep = false, cap = 1e9 } = {}) {
  const N = f.cells.length, first = Array.from({ length: N }, () => []), out = [], sol = f.p.map(() => null); let lo = 0, hi = 0, steps = 0, used = 0; const bit = (m, k) => { if (k < 30) m[0] |= 1 << k; else m[1] |= 1 << (k - 30); };
  const seen = f.p.map((p, i) => f.p.slice(0, i).findIndex(q => q.lamp === p.lamp && [0, 1, 2, 3].some(r => (f.w.turn || r === 0) && same(p, q, r))));   // equal pieces are used in order
  function same(p, q, r) { const a = turned(p.c, r); return p.lamp ? a[0].join() === q.c[0].join() && keyOf(a) === keyOf(q.c) : keyOf(a) === keyOf(q.c); }
  for (const p of f.p) { if (keep && p.on) { const m = [0, 0]; for (const c of f.shape(p)) bit(m, f.idx.get([c[0] + p.on[0], c[1] + p.on[1]].join())); lo |= m[0]; hi |= m[1]; used |= 1 << p.i; sol[p.i] = [p.r, ...p.on]; continue; }
    const S = new Set(); for (let r = 0; r < (f.w.turn ? 4 : 1); r++) { const c = turned(p.c, r), k = keyOf(c) + (p.lamp ? c[0] : ''); if (S.has(k)) continue; S.add(k); for (let y = 0; y < f.w.plan.length; y++) for (let x = -4; x < f.w.plan[0].length; x++) { const m = [0, 0]; let low = 99, ok = true; c.forEach(([a, b], i) => { const q = f.idx.get([a + x, b + y].join()); if (q === undefined || f.spot.has(q) !== (p.lamp && i === 0)) ok = false; else { bit(m, q); low = Math.min(low, q); } }); if (ok) first[low].push({ i: p.i, a: m[0], b: m[1], s: [r, x, y] }); } } }
  const go = (lo, hi) => {
    let k = 0; while (k < N && (k < 30 ? lo >> k & 1 : hi >> (k - 30) & 1)) k++; if (k === N) { out.push(sol.map(s => s)); return; }
    for (const q of first[k]) { if (used >> q.i & 1 || q.a & lo || q.b & hi || (seen[q.i] >= 0 && !(used >> seen[q.i] & 1))) continue; if (++steps > cap) return; used |= 1 << q.i; sol[q.i] = q.s; go(lo | q.a, hi | q.b); used &= ~(1 << q.i); sol[q.i] = null; if (out.length >= max) return; }
  }; go(lo, hi); return { out, steps };
}
