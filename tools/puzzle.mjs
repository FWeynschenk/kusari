// node tools/puzzle.mjs [id ...]: cuts the plans in data.js into stones and writes src/puzzles.js.
// Cuts each plan at random many times, solves every cut completely, and keeps one with few answers and the wanted amount of searching.
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { WORKS } from '../src/data.js'; import { PUZZLES } from '../src/puzzles.js'; import { Fit, solve, cellsOf, turned, sizeOf } from '../src/fit.js'; import { rng } from '../src/util.js';
// answers at most, steps the search should take (more is harder)
const PLAN = { b1: [4, 25], b2: [2, 120], b3: [2, 900], b4: [2, 1800], b5: [2, 3000], t1: [1, 5000], t2: [1, 8000], t3: [1, 12000], t4: [1, 40000] }, SEC = 12;
const one = process.argv.includes('--one'), ids = process.argv.slice(2).filter(a => a !== '--one');
if (!one) {
  const jobs = ids.length ? ids : Object.keys(WORKS), out = { ...PUZZLES }; await Promise.all([1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift());) await new Promise(r => { let t = ''; const p = spawn(process.execPath, [process.argv[1], '--one', j], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', d => t += d); p.on('close', () => { if (t.trim()) out[j] = JSON.parse(t); else console.error(j, 'nothing found'); r(); }); }); }));
  fs.writeFileSync(new URL('../src/puzzles.js', import.meta.url), `// Made by tools/puzzle.mjs, do not edit. pieces: cells [column, row], lamps: pieces whose first cell has a lantern,\n// at: cells of the plan with a lantern, key: one answer, per piece [quarter turns, column, row].\nexport const PUZZLES = {\n${Object.keys(WORKS).filter(k => out[k]).map(k => `  ${k}: ${JSON.stringify(out[k])},`).join('\n')}\n};\n`); process.exit();
}
const id = ids[0], w = WORKS[id], [most, want] = PLAN[id], R = rng(id.charCodeAt(0) * 100 + id.charCodeAt(1)), all = cellsOf(w.plan), int = (n) => Math.floor(R() * n), shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }, T0 = Date.now();
const key = (c) => c.map(p => p.join()).sort().join(' '), kind = (c) => w.turn ? [0, 1, 2, 3].map(r => key(turned(c, r))).sort()[0] : key(turned(c, 0));
function cut() { // grow the pieces from the tightest corners
  const free = new Set(all.map(c => c.join())), out = [], near = (s) => { const [x, y] = s.split(',').map(Number); return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].map(p => p.join()).filter(q => free.has(q)); }; let left = all.length;
  for (let k = w.pieces; k > 0; k--) { const avg = left / k, n = k === 1 ? left : Math.max(3, Math.min(5, Math.round(avg + (R() - 0.5) * 1.8))); if (n > 5 || n < 3) return null; let s = null, bd = 9; for (const q of shuffle([...free])) { const d = near(q).length; if (d < bd) { bd = d; s = q; } } const p = [s]; free.delete(s); while (p.length < n) { const e = [...new Set(p.flatMap(near))]; if (!e.length) return null; const q = e[int(e.length)]; free.delete(q); p.push(q); } left -= n; out.push(p.map(q => q.split(',').map(Number))); }
  return new Set(out.map(kind)).size === out.length && out.every(p => { const [a, b] = sizeOf(turned(p, 0)); return Math.max(a, b) <= 4; }) ? shuffle(out) : null;
}
let best = null, n = 0; while (Date.now() - T0 < SEC * 1000) {
  const c = cut(); if (!c) continue; n++; const lamps = c.map((p, i) => i).filter(i => c[i].length > 3).slice(0, w.lamps); if (lamps.length < w.lamps) continue; for (const i of lamps) { const q = int(c[i].length), t = c[i][q]; c[i].splice(q, 1); c[i].unshift(t); }
  const at = lamps.map(i => c[i][0]); if (at.some((p, i) => at.some((q, j) => j < i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 3))) continue;
  const key = [], pieces = c.map((p, i) => { const mx = Math.min(...p.map(q => q[0])), my = Math.min(...p.map(q => q[1])), r = w.turn ? int(4) : 0; key[i] = [(4 - r) % 4, mx, my]; return turned(p, r); }), puz = { pieces, lamps, at, key }, s = solve(new Fit(w, puz), { max: most + 1, cap: want * 12 }); if (s.out.length > most || !s.out.length || s.steps > want * 12) continue;
  const score = -Math.abs(Math.log(s.steps / want)) - s.out.length * 0.1; if (!best || score > best.score) best = { score, puz, answers: s.out.length, steps: s.steps };
}
if (best) { console.error(`${id}: ${all.length} cells, ${w.pieces} stones, ${best.answers} answers, ${best.steps} steps, from ${n} cuts`); console.log(JSON.stringify(best.puz)); }
