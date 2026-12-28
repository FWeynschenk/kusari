// node tools/check.mjs: solves every plan, checks the islands, then plays the town from start to finish. Each part runs in its own process.
// node tools/check.mjs b2: one plan, node tools/check.mjs town: only the islands and the town
import { works, plots, islets, near, pathR, ground, MAP } from '../src/layout.js'; import { Fit, solve } from '../src/fit.js'; import { Town } from '../src/state.js'; import { BUILD, STEPS } from '../src/data.js';
import { spawn } from 'node:child_process'; import os from 'node:os';
const only = process.argv[2];
if (!only) {
  const jobs = [...Object.keys(works), 'town'], out = {}; let code = 0; const next = async () => { for (let j; (j = jobs.shift());) await new Promise(r => { const p = spawn(process.execPath, [process.argv[1], j]); out[j] = ''; p.stdout.on('data', d => out[j] += d); p.stderr.on('data', d => out[j] += d); p.on('close', c => { code ||= c; r(); }); }); };
  const all = [...jobs]; await Promise.all(Array.from({ length: Math.max(1, os.cpus().length) }, next)); for (const j of all) process.stdout.write(out[j]); process.exit(code);
}
let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
for (const [id, w] of Object.entries(works)) { if (id !== only) continue;
  const f = new Fit(w, w.puz), s = solve(f), n = f.cells.length, area = w.puz.pieces.reduce((a, p) => a + p.length, 0); console.log(`${id} ${n} cells, ${f.p.length} stones, ${s.out.length} answer, ${s.steps} steps to find it`);
  if (area !== n || f.p.length !== w.pieces || w.puz.lamps.length !== w.lamps) fail(id + ': stones do not match the plan, run tools/puzzle.mjs'); if (s.out.length !== 1) fail(`${id} has ${s.out.length} answers`);
  w.puz.key.forEach(([r, x, y], i) => { f.p[i].r = r; if (!f.can(f.p[i], x, y)) fail(`${id}: stone ${i} does not fit where the key says`); f.p[i].on = [x, y]; }); if (!f.full || f.left) fail(id + ': the key does not fill the plan');
  const g = new Fit(w, w.puz, JSON.parse(JSON.stringify(f.save()))); if (!g.full || g.help) fail(id + ': not the same after saving');
  const h = new Fit(w, w.puz); { const p = h.p[0]; out: for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++) if (h.can(p, x, y) && [p.r, x, y].join() !== w.puz.key[0].join()) { p.on = [x, y]; break out; } } let k = 0; while (!h.full && k++ < 20) h.hint(); if (!h.full || h.left || !h.help) fail(id + ': hints do not lead to the end');
}
if (only !== 'town') process.exit(bad ? 1 : 0);
console.log('plots', islets.map(s => `${s.name} ${s.plots.length} (${s.plots.filter(p => p.spot).length})`).join(', '));
for (const s of islets) {
  for (const p of s.plots) { if (ground(p.x, p.z) !== p.y) fail(`${s.name}: plot ${p.i} is not on its terrace`); for (let a = 0; a < 6.28; a += 0.3) if (ground(p.x + Math.cos(a) * 1.2, p.z + Math.sin(a) * 1.2) !== p.y) { fail(`${s.name}: the yard of plot ${p.i} hangs over an edge`); break; } }
  s.plots.forEach((p, i) => s.plots.slice(0, i).forEach(q => { if (p.l === q.l && near(p, q) < 2.3) fail(`${s.name}: plots ${q.i} and ${p.i} overlap`); }));
  s.levels.forEach((L, l) => { for (let a = 0; a < 6.28; a += 0.05) if (L.r(a) - pathR(s, l, a) < 0.45) { fail(`${s.name}: the path on terrace ${l} leaves the ground`); break; } });
  for (const [n, c] of Object.entries(s.spots)) if (s.plots.filter(p => p.spot === n).length !== c) fail(`${s.name}: not every ${n} has a plot`); for (const d of s.doors) if (Math.abs(s.levels[0].r(d.a) - s.r) > 0.02) fail(`${s.name}: a bridge misses the shore`);
  for (const o of islets) if (o.i < s.i) { const edge = (q) => Array.from({ length: 90 }, (_, k) => { const a = k / 90 * Math.PI * 2, r = q.levels[0].r(a); return { x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r }; }), A = edge(o), B = edge(s), d = Math.min(...A.map(a => Math.min(...B.map(b => near(a, b))))); if (d < 5) fail(`${s.name} is only ${d.toFixed(1)} from ${o.name}`); }
}
{ // a town saved before the islands had shapes
  const old = { b: [['wood', 3], ['wood', 4], ['home', 8], ['home', 25], ['stone', 6], ['clay', 31], ['kiln', 40], ['home', 50]].map(([t, p], id) => ({ id, t, p, lv: 2, yard: 1, k: 0 })), done: { b1: {} }, step: 9 }, t = new Town(old); if (t.b.length !== 8 || new Set(t.b.map(b => b.p)).size !== 8) fail('an old town loses buildings'); for (const b of t.b) { const p = plots[b.p], d = BUILD[b.t]; if ((d.spot || null) !== p.spot) fail(`old ${b.t} ends on the wrong plot`); if (p.s !== (old.b[b.id].p < 30 ? 0 : 1)) fail(`old ${b.t} moves to another island`); }
  const s = JSON.parse(JSON.stringify(t.save())), u = new Town(s); if (s.map !== MAP || u.b.map(b => b.p).join() !== t.b.map(b => b.p).join()) fail('a town moves again after saving');
}
// the town: a player who looks every 5 seconds and brings everything in
const t = new Town(); let time = 0, last = 0; t.on = (e, s) => { if (e === 'step') { console.log(`${(time / 60).toFixed(1).padStart(6)} min (+${((time - last) / 60).toFixed(1)})  people ${t.people}/${t.jobs} joy ${t.joy}  ${s.say}`); last = time; } };
const cnt = (x) => t.b.filter(b => b.t === x).length;
function tryPlace(x) { if (!t.open(x) || !t.pay(t.cost(x), true)) return false; const o = plots.filter(p => t.fits(x, p)); if (!o.length) return false; let best = null, bj = -99; for (const p of o) { const j = t.preview(x, p.i) + (p.s === 0 ? 0.1 : 0); if (j > bj) { bj = j; best = p; } } return !!t.place(x, best.i); }
while (t.step < STEPS.length && time < 6 * 3600) {
  t.tick(1); time++; if (time % 5) continue; for (const b of t.b) if (b.yard) t.take(b, 99);
  const s = STEPS[t.step]; if (!s) break; const n = s.need, short = {}; const want = (c) => { for (const r in c) if (t.res[r] < c[r]) short[r] = 1; };
  if (n.work) { const c = works[n.work].cost; if (Object.values(c).some(v => v > t.room)) { tryPlace('store') || want(t.cost('store')); } else if (t.pay(c, true)) { t.finish(n.work, {}); continue; } else want(c); }
  if (n.b) { const x = Object.keys(n.b)[0]; if (!tryPlace(x)) want(t.cost(x)); }
  const homes = t.b.filter(b => b.t === 'home'), rate = (r) => t.b.filter(b => BUILD[b.t].makes === r).reduce((a, b) => a + t.speed(b) / BUILD[b.t].every, 0);
  if (t.open('home') && (t.people < t.jobs + 1 || n.people) && !n.work) { const u = homes.find(h => t.canUp(h)); if (u && t.pay(t.upCost(u), true)) t.upgrade(u); else if (!tryPlace('home')) want(t.cost('home')); }
  if (n.up) { const h = homes.find(b => b.lv === n.up[0] - 1) || homes.find(b => b.lv < n.up[0]); if (h && !t.upgrade(h)) want(t.upCost(h)); }
  if (t.open('orchard') && rate('food') < t.people / 45 * 1.15 + 0.02) tryPlace('orchard');
  if (n.joy) { let done = false; for (const x of ['bath', 'teahouse', 'lantern', 'garden']) if (!done && t.open(x) && t.pay(t.cost(x), true)) { const o = plots.filter(p => t.fits(x, p)), g = o.map(p => [t.preview(x, p.i), p.i]).sort((a, b) => b[0] - a[0])[0]; if (g && g[0] > 0) { t.place(x, g[1]); done = true; } } if (!done) { const u = t.b.find(b => ['garden', 'lantern', 'home'].includes(b.t) && t.canUp(b) && t.pay(t.upCost(b), true)); if (u) t.upgrade(u); else tryPlace('home'); } }
  if (time % 30 === 0) for (const r in short) { const x = Object.keys(BUILD).find(k => BUILD[k].makes === r); if (x && cnt(x) < 5 && t.people > t.jobs) { if (cnt(x) < 3) tryPlace(x); else { const u = t.b.find(b => b.t === x && t.canUp(b) && t.pay(t.upCost(b), true)); if (u) t.upgrade(u); } } }
}
if (t.step < STEPS.length) fail(`town stuck at "${STEPS[t.step].say}" after ${time / 60} min: ${JSON.stringify(t.res)} room ${t.room} people ${t.people}/${t.jobs} joy ${t.joy}`);
console.log(bad ? bad + ' problems' : 'all good', t.b.length + ' buildings'); process.exit(bad ? 1 : 0);
