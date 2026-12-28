// The town: goods, people, joy, and the path. No graphics.
import { RES, BUILD, STEPS, LEVEL, YARD, ROOM, EAT } from './data.js';
import { plots, near, works, islets, MAP } from './layout.js';
import { rng } from './util.js';

export class Town {
  constructor(save) {
    this.on = () => { };                                // events: made, carry, used, step, people, order
    Object.assign(this, { res: Object.fromEntries(Object.keys(RES).map(r => [r, 0])), got: {}, b: [], done: {}, step: 0, day: 0, id: 1, cats: 0, served: 0, order: null, orderIn: 60, seen: {}, draft: {} });
    this.res.wood = 14; this.res.food = 6;
    if (save) for (const k of ['res', 'got', 'b', 'done', 'step', 'day', 'id', 'cats', 'served', 'order', 'orderIn', 'seen', 'draft']) if (save[k] !== undefined) this[k] = save[k];
    if (save && save.map !== MAP) this.settle(); this.b = this.b.filter(b => BUILD[b.t] && plots[b.p]); this.count();
  }
  // a town from before the islands got their shapes: every building finds a plot of its kind, on its own island if there is one
  settle() {
    const was = [30, 21, 23, 20, 22], used = new Set(), old = this.b; this.b = []; for (const b of old) { let s = 0, p = b.p; while (s < 4 && p >= was[s]) p -= was[s++]; const d = BUILD[b.t]; if (!d) continue; const free = plots.filter(q => !used.has(q.i) && this.reach(q.s) && (d.spot ? q.spot === d.spot : !q.spot)), q = free.find(q => q.s === s && q.i >= b.p - was.slice(0, s).reduce((a, n) => a + n, 0) + islets[s].plots[0].i) || free.find(q => q.s === s) || free[0]; if (!q) { for (const r in d.cost) this.res[r] += d.cost[r]; continue; } used.add(q.i); this.b.push({ ...b, p: q.i }); }
  }
  save() { const o = { map: MAP }; for (const k of ['res', 'got', 'done', 'step', 'day', 'id', 'cats', 'served', 'order', 'orderIn', 'seen', 'draft']) o[k] = this[k]; o.b = this.b.map(({ id, t, p, lv, yard, k, fed }) => ({ id, t, p, lv, yard, k: +k.toFixed(2), fed })); o.at = Date.now(); return o; }

  // derived numbers, after every change
  count() {
    this.room = ROOM; this.people = 0; this.jobs = 0; this.joy = this.cats; this.beat = {}; this.haul = {};
    const homes = this.b.filter(b => b.t === 'home');
    for (const h of homes) h.joy = 0;
    for (const b of this.b) {
      const d = BUILD[b.t], P = plots[b.p];
      if (d.room) this.room += d.room * LEVEL[b.lv - 1]; if (d.cap) this.people += d.cap[b.lv - 1];
      if (d.beat) this.beat[P.s] = (this.beat[P.s] || 0) + d.beat * b.lv; 
      if (d.joy && (!d.uses || d.makes || b.fed)) for (const h of homes) if (near(P, plots[h.p]) < d.range) h.joy += d.joy > 0 ? d.joy * b.lv : d.joy;
    }
    for (const h of homes) { h.joy = Math.max(0, Math.min(BUILD.home.likes[h.lv - 1], h.joy)); this.joy += h.joy; }
    for (const w of Object.values(this.done)) if (w.light) this.joy += 2;   // solved without a hint
    this.room = Math.round(this.room); let left = this.people;
    for (const b of this.b) { const n = BUILD[b.t].work || 0; this.jobs += n; const g = b.id === this.b[0]?.id ? n : Math.min(n, left); b.staff = n ? g / n : 1; left = Math.max(0, left - g); }   // the first woodcutter is you
    for (const b of this.b) if (b.t === 'carrier') { const s = plots[b.p].s; this.haul[s] = (this.haul[s] || 0) + LEVEL[b.lv - 1] * b.staff; }
  }
  speed(b) { return b.staff * LEVEL[b.lv - 1] * (this.res.food > 0 || this.people < 3 ? 1 : 0.5) * (1 + (this.beat[plots[b.p].s] || 0)); }
  tick(dt) {
    let dirty = false;
    this.res.food = Math.max(0, this.res.food - this.people * EAT * dt);
    for (const b of this.b) {
      const d = BUILD[b.t]; if (!d.every) continue;
      if (d.makes) {
        if (b.yard >= YARD[b.lv - 1]) continue;
        if (d.uses && !b.k && !this.pay(d.uses, true)) { b.wait = true; continue; } if (d.uses && !b.k) this.pay(d.uses); b.wait = false;
        b.k += dt * this.speed(b) / d.every; if (b.k >= 1) { b.k = 0; b.yard++; this.on('made', b); }
      } else { // tea house, bathhouse: work while supplied
        b.k -= dt * Math.max(0.2, b.staff) / d.every; const was = b.fed; if (b.k <= 0) { if (b.staff > 0 && this.pay(d.uses, true)) { this.pay(d.uses); b.k = 1; b.fed = true; } else { b.k = 0; b.fed = false; } } if (was !== b.fed) dirty = true;
      }
    }
    for (const s in this.haul) { this.hk = this.hk || {}; this.hk[s] = Math.min(3, (this.hk[s] || 0) + dt * this.haul[s] * 1.1); while (this.hk[s] >= 1) { let best = null; for (const b of this.b) if (b.yard > 0 && plots[b.p].s == s && this.res[BUILD[b.t].makes] < this.room && (!best || b.yard > best.yard)) best = b; if (!best) break; this.hk[s]--; this.on('carry', best); this.take(best, 1); } }
    if (this.step > 13) { if (!this.order) { this.orderIn -= dt; if (this.orderIn <= 0) { this.newOrder(); this.on('order'); } } }
    if (dirty) this.count(); this.check();
  }
  take(b, n = 1) { n = Math.min(n, b.yard); const r = BUILD[b.t].makes; if (!r || !n) return 0; b.yard -= n; this.gain(r, n); return n; }
  gain(r, n) { this.res[r] = Math.min(Math.max(this.room, this.res[r]), this.res[r] + n); this.got[r] = (this.got[r] || 0) + n; this.seen[r] = 1; }
  pay(cost, ask) { for (const r in cost) if (this.res[r] < cost[r]) return false; if (!ask) for (const r in cost) this.res[r] -= cost[r]; return true; }
  // what is open
  open(id) { for (let i = 0; i <= Math.min(this.step, STEPS.length - 1); i++) if (STEPS[i].open?.includes(id)) return true; return false; }
  stepOf(id) { return STEPS.findIndex(s => s.open?.includes(id)); }
  reach(s) { return s === 0 || Object.entries(this.done).some(([id]) => works[id].to === s); }
  cost(t) { const n = this.b.filter(b => b.t === t).length, k = 1 + n * (t === 'home' ? 0.12 : 0.22), o = {}; for (const r in BUILD[t].cost) o[r] = Math.round(BUILD[t].cost[r] * k); return o; }
  upCost(b) { const d = BUILD[b.t]; if (b.lv >= 3) return null; if (d.up) return d.up[b.lv - 1]; const o = {}, c = d.cost; for (const r in c) o[r] = Math.round(c[r] * (b.lv === 1 ? 1.2 : 2)); if (b.lv === 1) o.tile = (o.tile || 0) + 8; else o.glass = (o.glass || 0) + 12; return o; }
  canUp(b) { return b.lv < 3 && this.open(b.lv === 1 ? 'up' : 'up3'); }
  fits(t, p, skip) { const d = BUILD[t]; return this.reach(p.s) && (d.spot ? p.spot === d.spot : !p.spot) && !this.b.some(b => b.p === p.i && b !== skip); }
  place(t, p) { const c = this.cost(t); if (!this.fits(t, plots[p]) || !this.pay(c)) return null; const b = { id: this.id++, t, p, lv: 1, yard: 0, k: 0, fed: false }; this.b.push(b); this.count(); this.check(); return b; }
  upgrade(b) { const c = this.upCost(b); if (!c || !this.canUp(b) || !this.pay(c)) return false; b.lv++; this.count(); this.check(); return true; }
  move(b, p) { if (!this.fits(b.t, plots[p], b)) return false; b.p = p; this.count(); this.check(); return true; }
  remove(b) { this.b.splice(this.b.indexOf(b), 1); const c = BUILD[b.t].cost; for (const r in c) this.res[r] = Math.min(Math.max(this.room, this.res[r]), this.res[r] + Math.floor(c[r] / 2)); this.count(); }
  // joy that would change if t stood on plot p
  preview(t, p, b) { const was = this.joy, x = b || { id: -1, t, p, lv: 1, yard: 0, k: 0, fed: true }, old = b?.p; if (b) b.p = p; else this.b.push(x); this.count(); const j = this.joy - was; if (b) b.p = old; else this.b.pop(); this.count(); return j; }
  // arches
  finish(id, o) { const old = this.done[id]; if (!old) this.pay(works[id].cost); this.done[id] = { ...o, light: !!o.light || !!old?.light }; delete this.draft[id]; this.count(); this.check(); }
  // the path
  progress(s = STEPS[this.step]) {
    const n = s?.need; if (!n) return [1, 1];
    if (n.b) { const [t, c] = Object.entries(n.b)[0]; return [Math.min(c, this.b.filter(b => b.t === t).length), c]; }
    if (n.up) return [Math.min(n.up[1], this.b.filter(b => b.t === 'home' && b.lv >= n.up[0]).length), n.up[1]];
    if (n.got) { const [r, c] = Object.entries(n.got)[0]; return [Math.min(c, this.got[r] || 0), c]; }
    if (n.people) return [Math.min(n.people, this.people), n.people]; if (n.joy) return [Math.min(n.joy, this.joy), n.joy];
    return [this.done[n.work] ? 1 : 0, 1];
  }
  check() { let g = 0; while (this.step < STEPS.length && g++ < 40) { const [a, b] = this.progress(); if (a < b) break; const s = STEPS[this.step++]; for (const r in s.give) { this.res[r] = Math.min(Math.max(this.room, this.res[r]), this.res[r] + s.give[r]); this.seen[r] = 1; } this.on('step', s); } }
  // the trading boat
  worth(r) { return { wood: 1, stone: 1.2, food: 1, clay: 1.2, tile: 2.6, tea: 1.6, glass: 3.2, copper: 3.4 }[r]; }
  newOrder() {
    const R = rng(this.served * 991 + 17), have = Object.keys(RES).filter(r => this.seen[r]), pick = () => have[Math.floor(R() * have.length)], a = pick(); let b = pick(), g = pick(), k = 0; while (b === a && k++ < 9) b = pick(); while ((g === a || g === b) && k++ < 30) g = pick();
    const size = 16 + Math.min(70, this.served * 5), want = {}; want[a] = Math.max(2, Math.round(size / this.worth(a))); if (b !== a) want[b] = Math.max(2, Math.round(size * 0.6 / this.worth(b)));
    this.order = { want, give: { [g]: Math.round(size * 2 / this.worth(g)) } };
  }
  serve() { const o = this.order; if (!o || !this.pay(o.want)) return false; for (const r in o.give) this.gain(r, o.give[r]); this.served++; this.order = null; this.orderIn = 90; if (this.served % 2 === 0) this.cats++; this.count(); this.check(); return true; }
  skip() { this.order = null; this.served++; this.orderIn = 60; }
  // time away: at most four hours, what carriers could bring in
  away(sec) { sec = Math.min(sec, 4 * 3600); if (sec < 60) return null; const was = { ...this.res }, st = this.step, on = this.on; this.on = () => { }; for (let t = 0; t < sec; t += 1) this.tick(1); this.on = on; const o = {}; for (const r in was) { const d = Math.floor(this.res[r]) - Math.floor(was[r]); if (d > 0) o[r] = d; } this.res.food = Math.max(this.res.food, Math.min(was.food, 10)); return Object.keys(o).length ? o : null; }
}
