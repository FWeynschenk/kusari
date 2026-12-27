// Where everything is. No graphics here, so the checks can use it too.
import { ISLETS, WORKS } from './data.js';
import { TAU, rng, angle } from './util.js';
export const H0 = 1, STEP = 1.35;                    // height of the first terrace, height between terraces
const LINK = 0.85;                                    // length of one chain link and one arch stone
export { LINK };
const RATIO = { 1: [1], 2: [1, 0.56], 3: [1, 0.63, 0.29] };

export const islets = ISLETS.map((d, i) => ({ ...d, i, doors: [], levels: [], plots: [] }));
export const works = {};
for (const [id, w] of Object.entries(WORKS)) {
  const o = works[id] = { ...w, id };
  if (w.to !== undefined) {
    const a = islets[w.from], b = islets[w.to], d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, ra = a.r - 0.35, rb = b.r - 0.35;
    Object.assign(o, { ux, uz, ox: a.x + ux * ra, oz: a.z + uz * ra, oy: H0, span: d - ra - rb });
    a.doors.push({ a: Math.atan2(uz, ux), work: id, end: 0 }); b.doors.push({ a: Math.atan2(-uz, -ux), work: id, end: 1 });
  } else {
    const t = islets[5]; Object.assign(o, { ux: 1, uz: 0, ox: t.x + w.at[0] - w.span / 2, oz: t.z + w.at[1], oy: H0, temple: true });
  }
  o.spans = w.pier ? [[0, o.span * w.pier - 0.3], [o.span * w.pier + 0.3, o.span]] : [[0, o.span]];
}

// outline of a terrace: smooth, wavy, and exactly round where a bridge lands
islets.forEach((s, i) => {
  const R = rng(i * 77 + 5), ph = [R() * TAU, R() * TAU, R() * TAU], ratio = RATIO[s.tops];
  for (let l = 0; l < s.tops; l++) {
    const base = s.r * ratio[l], amp = l ? 0.06 : 0.07;
    s.levels.push({
      y: H0 + l * STEP, base,
      r: (a) => { let k = 1; if (!l) for (const d of s.doors) k = Math.min(k, Math.min(1, Math.max(0, Math.abs(angle(a - d.a)) - 0.16) / 0.35)); return base * (1 + k * amp * (Math.sin(a * 3 + ph[0] + l) * 0.6 + Math.sin(a * 5 + ph[1]) * 0.35 + Math.sin(a * 2 + ph[2]) * 0.4)); },
    });
  }
  // the stairs go where no bridge lands
  let best = 0, bd = -1; for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; let d = 9; for (const q of s.doors) d = Math.min(d, Math.abs(angle(a - q.a))); if (d > bd + 0.01) { bd = d; best = a; } }
  s.stair = s.doors.length ? best : 0.6;
  if (i === 5) return;                                 // the temple needs all the room
  for (let l = 0; l < s.tops; l++) {
    const L = s.levels[l], next = s.levels[l + 1];
    if (!next) { if (L.base < 3.4) { s.plots.push(plot(s, l, 0, 0)); continue; } }
    const rr = L.base - 1.35, n = Math.floor(TAU * rr / 2.45);
    for (let k = 0; k < n; k++) {
      const a = s.stair + (k + 0.5) / n * TAU;
      if (!l && s.doors.some(d => Math.abs(angle(a - d.a)) * rr < 1.75)) continue;
      s.plots.push(plot(s, l, a, L.r(a) - 1.3));
    }
    if (!next) s.plots.push(plot(s, l, 0, 0));
  }
  // special plots: next to each other, on the lowest terrace first
  const free = s.plots.filter(p => p.l === 0); let k = Math.floor(R() * free.length);
  for (const [name, c] of Object.entries(s.spots)) { for (let q = 0; q < c; q++) { free[k % free.length].spot = name; k++; } k += 2; }
});
function plot(s, l, a, r) { return { s: s.i, l, a, r, x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, y: s.levels[l].y, spot: null }; }
export const plots = islets.flatMap(s => s.plots); plots.forEach((p, i) => p.i = i);
export const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Ground height, or null over water
export function ground(x, z) {
  for (const s of islets) { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d > s.r * 1.2) continue; const a = Math.atan2(dz, dx); for (let l = s.tops - 1; l >= 0; l--) if (d <= s.levels[l].r(a)) return s.levels[l].y; }
  return null;
}
