// Where everything is. No graphics here, so the checks can use it too.
import { ISLETS, WORKS } from './data.js';
import { PUZZLES } from './puzzles.js';
import { TAU, rng, angle } from './util.js';
export const H0 = 1, STEP = 1.35;                    // height of the first terrace, height between terraces

export const islets = ISLETS.map((d, i) => ({ ...d, i, doors: [], levels: [], plots: [] }));
export const works = {};
for (const [id, w] of Object.entries(WORKS)) {
  const o = works[id] = { ...w, id, puz: PUZZLES[id] };
  if (w.to !== undefined) {
    const a = islets[w.from], b = islets[w.to], d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, ra = a.r - 0.35, rb = b.r - 0.35;
    Object.assign(o, { ux, uz, ox: a.x + ux * ra, oz: a.z + uz * ra, oy: H0, span: d - ra - rb });
    a.doors.push({ a: Math.atan2(uz, ux), work: id, end: 0 }); b.doors.push({ a: Math.atan2(-uz, -ux), work: id, end: 1 });
  } else {
    const t = islets[5]; Object.assign(o, { ux: 1, uz: 0, ox: t.x + w.at[0] - w.span / 2, oz: t.z + w.at[1], oy: H0, temple: true });
  }
  o.spans = w.pier ? [[0, o.span * w.pier - 0.3], [o.span * w.pier + 0.3, o.span]] : [[0, o.span]];
}

// Outlines, as a factor on the radius for every direction. Always seen from the middle, so paths and stairs can follow them.
const bump = (d, w) => Math.exp(-(d * d) / (w * w)), petals = (n, k, ph) => (a) => 1 + k * Math.cos(n * (a - ph));
const heart = (at, k = 1) => (a) => { const b = Math.abs(angle(a - at)); return 1 + k * (0.2 * bump(b - 0.85, 0.5) - 0.3 * bump(b, 0.4) - 0.07 * bump(b - 2.1, 0.5) + 0.1 * bump(b - Math.PI, 0.5)); };
const bean = (at, k = 1) => (a) => { const b = Math.abs(angle(a - at)); return 1.03 + k * (0.24 * bump(b - 1.25, 0.6) - 0.34 * bump(b, 0.55)); };
const oval = (at, p, q) => (a) => p * q / Math.hypot(q * Math.cos(a - at), p * Math.sin(a - at));
const star = (n, k, ph) => (a) => 1.02 + k * (Math.cos(n * (a - ph)) + 0.28 * Math.cos(2 * n * (a - ph)));
// a round terrace of radius r around a point off the middle
const shifted = (r, x, z, f = () => 1) => (a) => { const c = Math.cos(a), s = Math.sin(a), k = x * s - z * c; return (x * c + z * s + Math.sqrt(Math.max(0, r * r - k * k))) * f(a); };
// per island, from the ground up: Hearth a heart, Terra a bean around a bay, Steam a blossom, Dunes a long dune, Verdigris a star, the temple a lotus
const more = (k, f) => (a) => k * f(a);
const FORM = [
  [more(1.12, heart(2.42)), shifted(6.1, -0.55, 0.45, heart(2.42, 0.45)), shifted(2.6, -0.1, 0.1)],
  [more(1.16, bean(0.35)), shifted(4.5, -0.8, -0.3, bean(0.35, 0.25))],
  [more(1.13, petals(5, 0.13, 0.5)), shifted(4.7, 0.5, -0.35, petals(5, 0.06, 1.13))],
  [oval(2.45, 1.5, 1.02), shifted(4.35, 0.9, -0.8, oval(2.45, 1.1, 0.97))],
  [more(1.3, star(5, 0.12, 0.75)), shifted(5.75, 0.3, 0.2, petals(3, 0.06, 0.3)), shifted(2.45, 0.15, 0.1)],
  [(a) => 1.06 + 0.055 * Math.cos(8 * a)],
];
const NARROW = 1.6;                                    // room for the path where a terrace is at its narrowest
islets.forEach((s, i) => {
  const N = 144, base0 = s.r, out = (l) => (a) => { // the lowest one is exactly round where a bridge lands; each keeps clear of the one below
    if (!l) { let k = 1; for (const d of s.doors) { const t = Math.min(1, Math.max(0, Math.abs(angle(a - d.a)) - 0.13) / 0.42); k = Math.min(k, t * t * (3 - 2 * t)); } return base0 * (1 + k * (FORM[i][0](a) - 1)); }
    const r = FORM[i][l](a), top = s.levels[l - 1].r(a) - NARROW, h = Math.max(0, 0.6 - Math.abs(r - top)); return Math.min(r, top) - h * h / 2.4;
  };
  for (let l = 0; l < s.tops; l++) { const r = out(l), T = Array.from({ length: 720 }, (_, k) => r(k / 720 * TAU)), look = (a) => { let u = a / TAU * 720 % 720; if (u < 0) u += 720; const k = Math.floor(u) % 720, t = u - Math.floor(u); return T[k] * (1 - t) + T[(k + 1) % 720] * t; }; s.levels.push({ y: H0 + l * STEP, base: T.reduce((a, b) => a + b) / 720, r: look }); }
  s.max = 0; for (let k = 0; k < N; k++) s.max = Math.max(s.max, s.levels[0].r(k / N * TAU));
  // the stairs go where no bridge lands and the ground below is wide
  let best = 0, bd = -1; for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; let d = 2; for (const q of s.doors) d = Math.min(d, Math.abs(angle(a - q.a))); for (let l = 1; l < s.tops; l++) d += Math.min(3, s.levels[l - 1].r(a) - s.levels[l].r(a)) * 0.35; if (d > bd + 0.01) { bd = d; best = a; } }
  s.stair = s.doors.length ? best : 0.6;
  const ring = (f) => Array.from({ length: N }, (_, k) => { const a = k / N * TAU, r = f(a); return [Math.cos(a) * r, Math.sin(a) * r]; }), gap = (P, x, z) => { let d = 1e9; for (const p of P) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; };
  // how much room there is around a point: to the edge, to the path, to where bridges and stairs arrive
  const room = s.levels.map((L, l) => { const edge = ring(L.r), way = ring(a => pathR(s, l, a)), stop = []; if (!l) for (const d of s.doors) for (let r = pathR(s, 0, d.a); r <= L.r(d.a); r += 0.3) stop.push([Math.cos(d.a) * r, Math.sin(d.a) * r]); if (l) for (const q of [-0.1, -0.7]) stop.push([Math.cos(s.stair) * (L.r(s.stair) + q), Math.sin(s.stair) * (L.r(s.stair) + q)]); return (a, r) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; return { edge: r < L.r(a) ? gap(edge, x, z) : 0, way: gap(way, x, z), stop: stop.length ? gap(stop, x, z) : 9 }; }; });
  s.room = room; if (i === 5) return;                  // the temple needs all of it
  for (let l = 0; l < s.tops; l++) {
    const L = s.levels[l], next = s.levels[l + 1], mine = []; if (!next) mine.push(plot(s, l, 0, 0));
    const ok = (a, r) => { const q = room[l](a, r), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; return q.edge >= 1.27 && q.way >= 1.17 && q.stop >= (l ? 1.2 : 1.55) && (next || r > 2.4) && (!next || r > next.r(a) + 0.5) && mine.every(p => Math.hypot(p.x - x, p.z - z) >= 2.36); };
    if (!next && L.base < 3.4) { s.plots.push(...mine); continue; }
    for (let k = 0; k < 360; k++) { const a = s.stair + k / 360 * TAU; for (let r = L.r(a) - 1.28; r > L.r(a) - 2.1; r -= 0.08) if (ok(a, r)) { mine.push(plot(s, l, a, r)); break; } }   // along the edge
    for (let r = L.base * 1.3; r > 1; r -= 0.2) for (let k = 0; k < 120; k++) { const a = k / 120 * TAU; if (ok(a, r)) mine.push(plot(s, l, a, r)); }   // whatever still fits further in
    s.plots.push(...mine.sort((p, q) => (p.r < 1) - (q.r < 1) || angle(p.a - s.stair - Math.PI) - angle(q.a - s.stair - Math.PI)));
  }
  // special plots: next to each other, on the lowest terrace first
  const R = rng(i * 77 + 5), free = s.plots.filter(p => p.l === 0); let k = Math.floor(R() * free.length);
  for (const [name, c] of Object.entries(s.spots)) { for (let q = 0; q < c; q++) { free[k % free.length].spot = name; k++; } k += 2; }
});
function pathR(s, l, a) { const n = s.levels[l + 1]; if (n) return n.r(a) + 0.58; const L = s.levels[l]; if (s.i === 5) return L.r(a) - 0.75; return L.base < 3.4 ? 1.72 : 1.42; }   // the path follows the foot of the next terrace
export { pathR };
function plot(s, l, a, r) { return { s: s.i, l, a, r, x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, y: s.levels[l].y, spot: null }; }
export const plots = islets.flatMap(s => s.plots); plots.forEach((p, i) => p.i = i);
export const MAP = 2;                                   // goes up when plots move, so that saved towns can be moved along
export const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// the line of an arch: a hanging chain upside down, one list of points per opening; stones of about equal length
export function curves(w) { return w.spans.map(([a, b]) => { const f = (t) => { const u = t * 2 - 1; return [a + (b - a) * t, w.rise * (1 - (Math.cosh(2.2 * u) - 1) / (Math.cosh(2.2) - 1))]; }, L = [0], M = 200; for (let i = 1; i <= M; i++) { const p = f((i - 1) / M), q = f(i / M); L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); } const n = Math.round(L[M] / 0.85), P = []; for (let i = 0, k = 0; i <= n; i++) { const want = L[M] * i / n; while (k < M && L[k] < want) k++; P.push(f(k / M)); } return P; }); }
export const height = (pts, x) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0] || i === pts.length - 1) { const a = pts[i - 1], b = pts[i], t = (x - a[0]) / (b[0] - a[0] || 1e-6); return a[1] + (b[1] - a[1]) * t; } return 0; };

// Ground height, or null over water
export function ground(x, z) {
  for (const s of islets) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d > s.max) continue; const a = Math.atan2(dz, dx); for (let l = s.tops - 1; l >= 0; l--) if (d <= s.levels[l].r(a)) return s.levels[l].y; }
  return null;
}
