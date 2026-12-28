// The plan and the loose stones on screen: drag a stone into the plan, tap one to turn it.
import { turned, sizeOf } from './fit.js';
import { HUES } from './workshop.js';
import { sfx } from './audio.js';
import { rng } from './util.js';

const $ = (i) => document.getElementById(i);
// broken tiles in one colour, as a repeating picture
function tiles(hex, seed) {
  const S = 96, c = document.createElement('canvas'), x = c.getContext('2d'), R = rng(seed), P = [], rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); c.width = c.height = S; for (let i = 0; i < 26; i++) { const p = [R() * S, R() * S, (R() - 0.45) * 0.34]; for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) P.push([p[0] + a, p[1] + b, p[2]]); }
  const im = x.createImageData(S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let a = 1e9, b = 1e9, q; for (const p of P) { const d = Math.hypot(p[0] - i, p[1] - j); if (d < a) { b = a; a = d; q = p; } else if (d < b) b = d; } const line = b - a < 1.5, k = q[2]; im.data.set([...rgb.map(v => line ? v + (255 - v) * 0.55 : k > 0 ? v + (255 - v) * k : v * (1 + k)), 255], (j * S + i) * 4); } x.putImageData(im, 0, 0); return c.toDataURL();
}
let defs = ''; const dark = (h) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.62).toString(16).padStart(2, '0')).join('');
export function dye() { defs = HUES.map((h, i) => `<pattern id="tl${i}" width="96" height="96" patternUnits="userSpaceOnUse"><image href="${tiles(h, i * 31 + 7)}" width="96" height="96"/></pattern>`).join(''); $('dye').innerHTML = `<defs>${defs}</defs>`; }
const lamp = (x, y, s, on) => `<g transform="translate(${x} ${y}) scale(${s / 40})"><circle r="15" fill="${on ? '#1b2a6b' : '#fff'}"/><ellipse rx="9" ry="10" fill="${on ? '#ffcf5a' : 'none'}" stroke="${on ? '#fff3cf' : '#1b2a6b'}" stroke-width="2.5"/><path d="M-5 -11h10M-5 11h10" stroke="${on ? '#ffcf5a' : '#1b2a6b'}" stroke-width="3.5" stroke-linecap="round"/></g>`;
// one stone: cells joined, with round corners
function stone(cells, s, i, lit) {
  const r = s * 0.15, e = 1 + r, q = s - 2 * e, S = new Set(cells.map(c => c.join())), has = (x, y) => S.has(x + ',' + y), rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`; let d = '';
  for (const [x, y] of cells) { const X = x * s + e, Y = y * s + e; d += rect(X, Y, q, q); if (has(x + 1, y)) d += rect(X, Y, q + s, q); if (has(x, y + 1)) d += rect(X, Y, q, q + s); if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) d += rect(X, Y, q + s, q + s); }
  const P = (f, t = '') => `<path d="${d}" fill="${f}" stroke="${f}" stroke-width="${2 * r}" stroke-linejoin="round" ${t}/>`; return P(dark(HUES[i]), `transform="translate(0 ${Math.max(2, s * 0.09)})"`) + P(`url(#tl${i})`) + (lit ? lamp((cells[0][0] + 0.5) * s, (cells[0][1] + 0.5) * s, s, 1) : '');
}
const svg = (w, h, body, cls = '') => `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

export class Board {
  constructor(fit, on) { this.fit = fit; this.on = on; this.d = null; const el = $('wPlan'), tr = $('wTray'); el.onpointerdown = (e) => this.fromPlan(e); tr.onpointerdown = (e) => this.fromTray(e); this.size(); }
  size() { const f = this.fit, p = f.w.plan, small = innerHeight < 700, side = innerHeight <= 560 && innerWidth >= 700, W = side ? 220 : $('wFoot').clientWidth - 24; this.s = Math.floor(Math.min((side ? 290 : W) / p[0].length, innerHeight * (side ? 0.8 : small ? 0.27 : 0.31) / p.length, 44)); this.big = Math.max(...f.p.map(p => Math.max(...sizeOf(p.c)))); this.per = side ? 4 : f.p.length > 6 ? Math.ceil(f.p.length / 2) : f.p.length; this.ts = Math.max(9, Math.min(small ? 13 : 16, Math.floor((W / this.per - 10) / this.big))); this.draw(); this.tray(); }
  draw(show) { // show: { p, x, y } where a held stone would land
    const f = this.fit, s = this.s, plan = f.w.plan, W = plan[0].length * s, H = plan.length * s + 4; let b = '';
    f.cells.forEach(([x, y], i) => { b += `<rect x="${x * s + 1}" y="${y * s + 1}" width="${s - 2}" height="${s - 2}" rx="${s * 0.16}" fill="#d5dcf5"/>`; if (f.spot.has(i)) b += lamp((x + 0.5) * s, (y + 0.5) * s, s, 0); });
    for (const p of f.p) if (p.on && p !== this.d?.p) b += `<g transform="translate(${p.on[0] * s} ${p.on[1] * s})" ${p === this.new ? 'class="set"' : ''}>${stone(f.shape(p), s, p.i, p.lamp)}</g>`;
    if (show) for (const [x, y] of f.shape(show.p)) b += `<rect x="${(x + show.x) * s + 2}" y="${(y + show.y) * s + 2}" width="${s - 4}" height="${s - 4}" rx="${s * 0.16}" fill="${HUES[show.p.i]}" opacity=".5"/>`;
    $('wPlan').innerHTML = svg(W, H, b); this.new = null;
  }
  tray() { const f = this.fit, s = this.ts, z = this.big * s + 6; $('wTray').style.gridTemplateColumns = `repeat(${this.per},minmax(0,${z + 10}px))`; $('wTray').innerHTML = f.p.map(p => { const c = f.shape(p), [a, b] = sizeOf(c); return `<button data-i="${p.i}" class="${p.on ? 'gone' : ''}" style="height:${z}px" aria-label="Stone of ${p.c.length}">${svg(a * s, b * s + 2, stone(c, s, p.i, p.lamp))}</button>`; }).join(''); }
  fromTray(e) { const b = e.target.closest('button'); if (!b || b.classList.contains('gone')) return; this.take(this.fit.p[+b.dataset.i], e); }
  fromPlan(e) { const r = $('wPlan').firstChild.getBoundingClientRect(), p = this.fit.at(Math.floor((e.clientX - r.x) / this.s), Math.floor((e.clientY - r.y) / this.s)); if (!p) return; if (p.fixed) { sfx.no(); this.on('fixed'); return; } this.take(p, e); }
  take(p, e) { if (this.d || this.off) return; e.preventDefault(); this.d = { p, was: p.on, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, touch: e.pointerType !== 'mouse' }; }
  move(e) {
    const d = this.d; if (!d || d.id !== e.pointerId) return; const f = this.fit, s = this.s, g = $('drag'); if (!d.moved) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; d.moved = true; d.p.on = null; this.tray(); const [a, b] = sizeOf(f.shape(d.p)); d.w = a * s; d.h = b * s; g.innerHTML = svg(d.w, d.h + 4, stone(f.shape(d.p), s, d.p.i, d.p.lamp)); g.hidden = false; $('wTray').children[d.p.i].classList.add('gone'); sfx.tap(); if (d.was) this.on('change'); }
    const x = e.clientX - d.w / 2, y = d.touch ? e.clientY - d.h - 26 : e.clientY - d.h / 2; g.style.transform = `translate(${x}px,${y}px)`; const r = $('wPlan').firstChild.getBoundingClientRect(); d.at = [(x - r.x) / s, (y - r.y) / s]; const q = f.snap(d.p, ...d.at), k = q?.join(); if (k !== d.k || d.k0 === undefined) { d.k = k; d.k0 = 1; d.to = q; this.draw(q && { p: d.p, x: q[0], y: q[1] }); }
  }
  up(e) {
    const d = this.d; if (!d || d.id !== e.pointerId) return; const { p } = d, f = this.fit; this.d = null; $('drag').hidden = true;
    if (!d.moved) { if (e.type === 'pointercancel') return; if (d.was) { p.on = null; sfx.tap(); this.draw(); this.tray(); this.on('change'); } else if (f.w.turn) { p.r = (p.r + 1) & 3; sfx.tap(); this.tray(); } else this.on('drag'); return; }
    if (d.to) { p.on = d.to; this.new = p; sfx.stone(f.left ? 0.3 + 0.7 * (1 - f.left / f.cells.length) : 1); this.draw(); this.tray(); this.on('change'); return; }
    this.draw(); this.tray(); const [x, y] = d.at || [99, 99], a = Math.round(x), b = Math.round(y); if (f.wrong(p, a, b) === 'lamp') { sfx.no(); this.on(p.lamp ? 'lamp' : 'bare'); } else sfx.tap();
  }
  hint() { const p = this.fit.hint(); if (!p) return; this.new = p; sfx.stone(0.8); this.draw(); this.tray(); this.on('change'); }
}
