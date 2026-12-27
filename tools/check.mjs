// node tools/check.mjs: solves every arch, then plays the town from start to finish. Each part runs in its own process.
// node tools/check.mjs b2: one arch, node tools/check.mjs town: only the town
import RAPIER from '../vendor/rapier.js';
import { works, plots, islets } from '../src/layout.js'; import { makeChains, minLinks, Arch, check } from '../src/arch.js'; import { Town } from '../src/state.js'; import { BUILD, STEPS } from '../src/data.js';
import { spawn } from 'node:child_process'; import os from 'node:os';
const only = process.argv[2];
if (!only) {
  const jobs = [...Object.keys(works), 'town'], out = {}; let code = 0; const next = async () => { for (let j; (j = jobs.shift());) await new Promise(r => { const p = spawn(process.execPath, [process.argv[1], j]); out[j] = ''; p.stdout.on('data', d => out[j] += d); p.stderr.on('data', d => out[j] += d); p.on('close', c => { code ||= c; r(); }); }); };
  const all = [...jobs]; await Promise.all(Array.from({ length: Math.max(1, os.cpus().length) }, next)); for (const j of all) process.stdout.write(out[j]); process.exit(code);
}
const warn = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = warn; let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
const run = (w, ns, bags) => {
  const cs = makeChains(w, ns, []); // drag each bag until it hangs over its load, as a player would
  cs.forEach((c, k) => { c.bags = bags.filter(b => b.x >= w.spans[k][0] && b.x < w.spans[k][1]).map(b => ({ w: b.w, x: b.x, at: (b.x - w.spans[k][0]) / (w.spans[k][1] - w.spans[k][0]) * c.n })); for (let r = 0; r < 9; r++) { c.settle(r ? 90 : 300); for (const b of c.bags) { const p = c.p, i = Math.min(c.n - 1, Math.floor(b.at)), x = p[i].x + (p[i + 1].x - p[i].x) * (b.at - i); b.at = Math.max(0.5, Math.min(c.n - 0.5, b.at + (b.x - x) * 0.8)); } } c.settle(300); });
  const cur = cs.map(c => c.flipped([c.a[0], 0])), c = check(w, cur); if (c) return c; const a = new Arch(RAPIER, w, cur); while (a.state === 'test') a.tick(1 / 120); const s = a.state; const m = a.worst; a.free(); return s === 'stood' ? 'ok' + m.toFixed(2) : 'x' + a.t.toFixed(0);
};
for (const [id, w] of Object.entries(works)) { if (id !== only) continue;
  const lo = w.spans.map((_, k) => minLinks(w, k)), good = w.loads.map(l => ({ x: l.x * w.span, w: l.w })), T = lo.reduce((a, b) => a + b), out = [], none = [];
  for (let e = 0; T + e <= w.max; e += T + e < w.par + 5 ? 1 : 2) { const ns = w.spans.length > 1 ? [lo[0] + Math.floor(e * 0.45), lo[1] + e - Math.floor(e * 0.45)] : [lo[0] + e]; out.push(`${T + e}:${run(w, ns, good)}`); if (e % 3 === 1 || T + e === w.par) none.push(`${T + e}:${run(w, ns, [])}`); }
  const ok = out.filter(s => s.includes('ok')); console.log(`${id} span ${w.span.toFixed(1)} par ${w.par}\n  matched ${out.join(' ')}\n  no bags ${none.join(' ')}`);
  if (!ok.length) fail(id + ' cannot be built'); if (w.loads.length && none.some(s => s.includes('ok'))) fail(id + ' stands without bags'); if (!ok.some(s => parseInt(s) <= w.par)) fail(id + ' light build impossible');
}
if (only !== 'town') process.exit(bad ? 1 : 0);
console.log('plots', islets.map(s => `${s.name} ${s.plots.length} (${s.plots.filter(p => p.spot).length})`).join(', '));
// the town: a player who looks every 5 seconds and brings everything in
const t = new Town(); let time = 0, last = 0; t.on = (e, s) => { if (e === 'step') { console.log(`${(time / 60).toFixed(1).padStart(6)} min (+${((time - last) / 60).toFixed(1)})  people ${t.people}/${t.jobs} joy ${t.joy}  ${s.say}`); last = time; } };
const cnt = (x) => t.b.filter(b => b.t === x).length;
function tryPlace(x) { if (!t.open(x) || !t.pay(t.cost(x), true)) return false; const o = plots.filter(p => t.fits(x, p)); if (!o.length) return false; let best = null, bj = -99; for (const p of o) { const j = t.preview(x, p.i) + (p.s === 0 ? 0.1 : 0); if (j > bj) { bj = j; best = p; } } return !!t.place(x, best.i); }
while (t.step < STEPS.length && time < 6 * 3600) {
  t.tick(1); time++; if (time % 5) continue; for (const b of t.b) if (b.yard) t.take(b, 99);
  const s = STEPS[t.step]; if (!s) break; const n = s.need, short = {}; const want = (c) => { for (const r in c) if (t.res[r] < c[r]) short[r] = 1; };
  if (n.work) { const c = t.workCost(n.work, works[n.work].par + 3); if (Object.values(c).some(v => v > t.room)) { tryPlace('store') || want(t.cost('store')); } else if (t.pay(c, true)) { t.finish(n.work, works[n.work].par + 3, {}); continue; } else want(c); }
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
