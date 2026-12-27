// Start, camera, touch, panels.
import * as THREE from 'three';
import RAPIER from '../vendor/rapier.js';
import { RES, BUILD, STEPS, SPOT, YARD, LEVEL, SEASONS, ROOM } from './data.js';
import { islets, plots, works, near } from './layout.js';
import { Gfx, U } from './gfx.js';
import * as M from './models.js';
import { World } from './world.js';
import { Goods } from './goods.js';
import { WS, finished } from './workshop.js';
import { Town } from './state.js';
import { sfx, unlock, sound, pause } from './audio.js';
import { clamp, damp, lerp, angle, store } from './util.js';

const $ = (i) => document.getElementById(i), esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, DAYLEN = 300;
let gfx, world, goods, town, ws = null, place = null, sheet = null, started = false, time = 0, opts = { sound: true }, done = false;
const pics = {}, rig = { c: new THREE.Vector3(0, 1.5, 0), d: 44, az: 0.35, el: 0.82, to: null }, V = new THREE.Vector3(), ray = new THREE.Raycaster();

// ---- pictures of things, drawn once
function photo(geo, s = 1.35, y = 0.55) {
  const r = gfx.r, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60), l = new THREE.DirectionalLight('#fff1d6', 3), m = new THREE.Mesh(geo, gfx.mat); geo.computeBoundingSphere(); const b = geo.boundingSphere; l.position.set(2, 4, 3); sc.add(l, new THREE.HemisphereLight('#d4ecff', '#b99a8c', 1.8), m); cam.position.set(b.center.x + b.radius * 2.2, b.center.y + b.radius * 2.4, b.center.z + b.radius * 3.6); cam.lookAt(b.center); const c = document.createElement('canvas'); c.width = c.height = 144; r.setClearColor(0, 0); r.shadowMap.enabled = false; r.render(sc, cam); c.getContext('2d').drawImage(r.domElement, 0, 0, 144, 144); r.shadowMap.enabled = true; return c.toDataURL();
}
function photos() { gfx.r.setPixelRatio(1); gfx.r.setSize(288, 288, false); U.uNight.value = 0; for (const r in RES) pics[r] = photo(M.item(r)); for (const b in BUILD) for (const l of [1, 2, 3]) pics[b + l] = photo(M.building(b, l)); for (const l of ['torii', 'pagoda']) pics[l] = photo(M.load(l)); gfx.size(innerWidth, innerHeight); }
function mosaic() { // strip of broken tiles for the panels
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = 480, H = 40; c.width = W; c.height = H; const P = []; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, col = ['#f2571f', '#ffb21e', '#1f3f9e', '#12857a', '#f58aa6', '#fff', '#4aa8e0']; for (let i = 0; i < 90; i++) { const p = [R() * W, R() * H, col[Math.floor(R() * col.length)]]; for (const d of [-W, 0, W]) P.push([p[0] + d, p[1], p[2]]); } const im = x.createImageData(W, H); const rgb = (h) => h.length === 4 ? [255, 255, 255] : [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let a = 1e9, b = 1e9, q; for (const p of P) { const d = Math.hypot(p[0] - i, p[1] - j); if (d < a) { b = a; a = d; q = p; } else if (d < b) b = d; } const e = b - a < 1.8 ? [27, 42, 107] : rgb(q[2]); im.data.set([...e, 255], (j * W + i) * 4); } x.putImageData(im, 0, 0); document.documentElement.style.setProperty('--mos', `url(${c.toDataURL()})`);
}

// ---- small helpers
const costHtml = (c) => Object.entries(c).map(([r, n]) => `<span class="${Math.floor(town.res[r]) < n ? 'no' : ''}"><img src="${pics[r]}" alt="${RES[r]}">${n}</span>`).join('');
let tt; function toast(a, b = '', ms = 2600) { const t = $('toast'); t.hidden = true; void t.offsetWidth; t.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, ms); }
const project = (v) => { V.copy(v).project(gfx.cam); return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight, ok: V.z < 1 }; };
const fly = (x, y, z, d = rig.d, az = rig.az) => { rig.to = { c: new THREE.Vector3(x, y, z), d, az }; };
const save = () => { if (started && !resetting) store.set({ ...town.save(), opts, done_: done }); }; let resetting = false;

// ---- counters
let shown = {}, hudKey = '';
function hud() {
  const have = Object.keys(RES).filter(r => town.seen[r] || town.res[r] > 0), key = have.join(); if (key !== hudKey) { hudKey = key; $('res').innerHTML = have.map(r => `<div class="chip" id="c-${r}"><img src="${pics[r]}" alt="${RES[r]}"><b></b></div>`).join(''); shown = {};}
  for (const r of have) { const n = Math.floor(town.res[r]), e = $('c-' + r); if (shown[r] !== n) { e.lastChild.textContent = n; shown[r] = n; } e.classList.toggle('full', n >= town.room); e.classList.toggle('low', r === 'food' && n < 3 && town.people > 2); }
  const s = `<div class="chip"><span>People</span>${town.people}</div><div class="chip"><span>Joy</span>${town.joy}</div><div class="chip"><span>Store</span>${town.room}</div><div class="chip"><span>${SEASONS[Math.floor(town.day) % 4]}</span></div>`; if (shown.s !== s) { $('stats').innerHTML = s; shown.s = s; headH = $('res').parentNode.offsetHeight; document.documentElement.style.setProperty('--head', headH + 14 + 'px'); }
  const st = STEPS[town.step], [a, b] = town.progress(), g = st ? st.say + (st.hint ? '. ' + st.hint : '') : 'The temple stands. Grow the town as you like', gk = g + a + b; if (shown.g !== gk) { shown.g = gk; $('goalT').textContent = g; $('goalP').textContent = st ? (b > 1 ? `${a}/${b}` : 'Go') : ''; $('goalB').style.width = a / b * 100 + '%'; }
}
function plus(x, y, z, text) { floats.push({ v: new THREE.Vector3(x, y, z), text, t: 0 }); }
const floats = [];

// ---- labels over the world
let headH = 90; const pool = []; function labels(list) { const box = $('labels'); list.forEach((l, i) => { let e = pool[i]; if (!e || (l.pin ? 'BUTTON' : 'DIV') !== e.tagName) { const n = document.createElement(l.pin ? 'button' : 'div'); if (e) e.replaceWith(n); else box.append(n); e = pool[i] = n; n.onclick = () => n.act?.(); } if (e.k !== l.c) { e.className = l.c; e.k = l.c; } if (e.txt !== l.t) { e.textContent = l.t; e.txt = l.t; e.w = e.offsetWidth; e.h = e.offsetHeight; } e.act = l.act; const p = project(l.v), x = l.pin ? clamp(p.x, e.w / 2 + 8, innerWidth - e.w / 2 - 8) : p.x, y = l.pin ? clamp(p.y, headH + 66, innerHeight - 190) : p.y; e.style.transform = `translate(${(x - e.w / 2).toFixed(1)}px,${(y - (l.pin ? e.h + 10 : e.h / 2)).toFixed(1)}px)`; e.style.opacity = l.o ?? 1; e.hidden = !p.ok; }); for (let i = list.length; i < pool.length; i++) pool[i].hidden = true; }

// ---- panels
function open(html, bind) { sheet = true; $('sBody').innerHTML = html; $('sBody').scrollTop = 0; $('sheet').hidden = $('veil').hidden = false; bind?.($('sBody')); sfx.open(); }
function close() { sheet = null; $('sheet').hidden = $('veil').hidden = true; }
$('veil').onclick = close;
const need = () => STEPS[town.step]?.need || {};
function buildSheet() {
  const N = need(), hot = N.b ? Object.keys(N.b)[0] : N.people ? 'home' : null, all = Object.keys(BUILD), av = all.filter(t => town.open(t)).sort((a, b) => (b === hot) - (a === hot)), nx = all.filter(t => !town.open(t)).sort((a, b) => town.stepOf(a) - town.stepOf(b)).slice(0, 2);
  open(`<h2>Build</h2><div class="cards">${av.map(t => { const ok = town.pay(town.cost(t), true); return `<button class="card ${t === hot ? 'hot' : ''}" data-t="${t}"><img src="${pics[t + 1]}" alt=""><b>${BUILD[t].name}</b>${BUILD[t].text}<span class="cost">${costHtml(town.cost(t))}</span></button>`; }).join('')}${nx.map(t => `<div class="card off"><b>${BUILD[t].name}</b>Opens with: ${esc(STEPS[town.stepOf(t)].say)}</div>`).join('')}</div>`, (e) => e.querySelectorAll('[data-t]').forEach(b => b.onclick = () => startPlace(b.dataset.t)));
}
function pathSheet() {
  open(`<h2>Path</h2><ol class="path">${STEPS.map((s, i) => `<li class="${i < town.step ? 'ok' : i === town.step ? 'now' : ''} ${s.need.work ? 'arch' : ''}"><div>${esc(s.say)}${i >= town.step && s.open && !works[s.open[0]] ? `<small>Opens ${s.open.map(o => o === 'up' ? 'tiled roofs and second levels' : o === 'up3' ? 'glass windows and third levels' : BUILD[o]?.name || works[o].name).map(x => x.toLowerCase()).join(', ')}</small>` : ''}</div></li>`).join('')}</ol>`, (e) => { const n = e.querySelector('.now'); if (n) e.scrollTop = n.offsetTop - 120; });
}
function moreSheet(again) {
  const o = town.order, row = (c, own) => `<span class="cost">${Object.entries(c).map(([r, n]) => `<span class="${own && Math.floor(town.res[r]) < n ? 'no' : ''}"><img src="${pics[r]}" alt="${RES[r]}">${n}</span>`).join('')}</span>`, eat = town.people / 45, mk = town.b.filter(b => b.t === 'orchard').reduce((a, b) => a + town.speed(b) / 5, 0);
  open(`<h2>Town</h2><dl class="facts"><div><dt>People with work</dt><dd>${Math.min(town.people, town.jobs)} of ${town.people}</dd></div><div><dt>Open jobs</dt><dd>${Math.max(0, town.jobs - town.people)}</dd></div><div><dt>Persimmons per minute</dt><dd>${Math.round(mk * 60)} grown, ${Math.round(eat * 60)} eaten</dd></div><div><dt>Cats</dt><dd>${town.cats}</dd></div><div><dt>Light arches</dt><dd>${Object.values(town.done).filter(d => d.light).length} of ${Object.keys(works).length}</dd></div></dl>${o ? `<h2>Trading boat</h2><div class="top"><div><p>Wants</p>${row(o.want, 1)}</div><div><p>Brings</p>${row(o.give)}</div></div><div class="row"><button id="oNo">Send away</button><button id="oYes" class="go" ${town.pay(o.want, true) ? '' : 'disabled'}>Trade</button></div>` : ''}<h2>Settings</h2><div class="row"><button id="mS">${opts.sound ? 'Turn sound off' : 'Turn sound on'}</button><button id="mR">${again ? 'Tap again to erase all' : 'Start over'}</button></div>`, (e) => {
    $('mS').onclick = () => { opts.sound = !opts.sound; sound(opts.sound); moreSheet(); }; $('mR').onclick = () => { if (again) { resetting = true; store.clear(); location.reload(); } else moreSheet(true); };
    if (o) { $('oYes').onclick = () => { const c = town.cats; if (town.serve()) { sfx.step(); world.sync(town); close(); toast('Good trade', town.cats > c ? 'A cat stayed behind. Joy +1' : ''); } }; $('oNo').onclick = () => { town.skip(); close(); }; }
  });
}
let trade = { give: null, get: null };
function infoSheet(b) {
  const d = BUILD[b.t], c = town.upCost(b), can = town.canUp(b), rate = d.every && town.speed(b) * 60 / d.every, f = []; if (d.cap) { f.push(['People', d.cap[b.lv - 1]], ['Joy', `${b.joy} of ${d.likes[b.lv - 1]}`]); } if (d.makes) f.push([`${RES[d.makes]} per minute`, rate.toFixed(1)], ['In the yard', `${b.yard} of ${YARD[b.lv - 1]}`]); if (d.uses) f.push(['Uses', Object.entries(d.uses).map(([r, n]) => n + ' ' + RES[r].toLowerCase()).join(', ') + (d.makes ? ' each' : ` every ${d.every} s`)]); if (d.work) f.push(['Workers', `${Math.round(b.staff * d.work)} of ${d.work}`]); if (d.joy) f.push(['Joy for homes nearby', (d.joy > 0 ? '+' : '') + (d.joy > 0 ? d.joy * b.lv : d.joy)]); if (d.room) f.push(['Room', '+' + Math.round(d.room * LEVEL[b.lv - 1])]); if (d.beat) f.push(['Faster island', `+${d.beat * b.lv * 100}%`]);
  const why = b.wait ? `Waiting for ${Object.keys(d.uses).map(r => RES[r].toLowerCase()).join(' and ')}.` : d.work && b.staff < 1 ? 'Not enough people. Build homes.' : d.uses && !d.makes && !b.fed ? `Needs ${RES[Object.keys(d.uses)[0]].toLowerCase()}.` : '';
  const seen = Object.keys(RES).filter(r => town.seen[r]), mark = b.t === 'market' ? `<p><b>Give 3</b></p><div class="pick" id="pg">${seen.map(r => `<button data-r="${r}" class="${trade.give === r ? 'on' : ''}"><img src="${pics[r]}" alt="">${RES[r]}</button>`).join('')}</div><p><b>Get 2</b></p><div class="pick" id="pr">${seen.map(r => `<button data-r="${r}" class="${trade.get === r ? 'on' : ''}"><img src="${pics[r]}" alt="">${RES[r]}</button>`).join('')}</div><button id="bT" class="go" ${trade.give && trade.get && trade.give !== trade.get && town.res[trade.give] >= 15 && town.res[trade.get] < town.room ? '' : 'disabled'}>Trade 15 for 10</button>` : '';
  open(`<div class="top"><img src="${pics[b.t + b.lv]}" alt=""><div><h2>${d.name}</h2><p>Level ${b.lv}. ${d.text}</p></div></div>${why ? `<p style="color:#c81e2f;font-weight:900">${why}</p>` : ''}<dl class="facts">${f.map(([a, x]) => `<div><dt>${a}</dt><dd>${x}</dd></div>`).join('')}</dl>${mark}${b.lv < 3 ? `<button id="iU" class="${can ? 'go' : ''}" ${can && town.pay(c, true) ? '' : 'disabled'}>${can ? `Raise to level ${b.lv + 1}` : 'Opens with: ' + esc(STEPS[town.stepOf(b.lv === 1 ? 'up' : 'up3')].say)}</button>${can ? `<div class="cost">${costHtml(c)}</div>` : ''}` : ''}<div class="row"><button id="iM">Move</button><button id="iX">Remove</button></div>`, (e) => {
    if ($('iU')) $('iU').onclick = () => { if (town.upgrade(b)) { world.sync(town); close(); const p = plots[b.p]; plus(p.x, p.y + 2.4, p.z, 'Level ' + b.lv); save(); } }; $('iM').onclick = () => startPlace(b.t, b); $('iX').onclick = () => { if ($('iX').dataset.s) { town.remove(b); world.sync(town); goods.sync(town); close(); sfx.build(); save(); } else { $('iX').dataset.s = 1; $('iX').textContent = 'Tap again, half back'; } };
    e.querySelectorAll('#pg button').forEach(x => x.onclick = () => { trade.give = x.dataset.r; infoSheet(b); }); e.querySelectorAll('#pr button').forEach(x => x.onclick = () => { trade.get = x.dataset.r; infoSheet(b); }); if ($('bT')) $('bT').onclick = () => { if (town.pay({ [trade.give]: 15 })) { town.gain(trade.get, 10); infoSheet(b); sfx.pick(); } };
  });
}

// ---- placing
function startPlace(t, move) {
  close(); const list = plots.filter(p => town.fits(t, p, move)).map(p => ({ p, j: town.preview(t, p.i, move) })); if (!list.length) { toast(BUILD[t].spot ? `No free ${SPOT[BUILD[t].spot]}` : 'No free plot', 'Bridge to another island for more room', 3200); sfx.no(); return; }
  const want = move ? plots[move.p] : null; let best = null, bs = -1e9; for (const q of list) { const s = q.j * 14 - Math.hypot(q.p.x - rig.c.x, q.p.z - rig.c.z) + (BUILD[t].cap ? town.b.filter(b => near(plots[b.p], q.p) < 3 && BUILD[b.t].cap).length : 0); if (s > bs) { bs = s; best = q; } }
  place = { t, move, list, pick: best, ghost: world.mesh(M.building(t, move?.lv || 1), ghostMat) }; world.g.add(place.ghost); if (move) world.b.get(move.id).m.visible = false; $('hud').hidden = true; $('placing').hidden = false; choose(best, true);
}
let ghostMat;
function choose(q, go) { for (const [i, m] of world.spots) if (i === place.pick?.p.i || i === q.p.i) m.visible = i !== q.p.i && !town.b.some(b => b.p === i); place.pick = q; world.sit(place.ghost, q.p); const d = BUILD[place.t], c = town.cost(place.t), ok = place.move || town.pay(c, true); $('plName').textContent = place.move ? 'Move ' + d.name.toLowerCase() : d.name; const j = q.j, miss = Object.keys(c).filter(r => Math.floor(town.res[r]) < c[r]).map(r => `${Math.ceil(c[r] - town.res[r])} more ${RES[r].toLowerCase()}`); $('plText').innerHTML = !ok ? `<span style="color:#c81e2f">You need ${miss.join(' and ')}</span>` : j ? `Joy ${j > 0 ? '+' : ''}${j} here` : d.joy ? 'No homes in reach here' : d.spot ? `Needs a ${SPOT[d.spot]}` : 'Tap another plot to compare'; $('plYes').disabled = !ok; $('plYes').textContent = place.move ? 'Move here' : 'Build here'; world.show(place.list, q); world.range(d.range ? q.p : null, d.range); if (go) fly(q.p.x, q.p.y, q.p.z, Math.min(rig.d, 34)); else sfx.tap(); }
function endPlace() { if (!place) return; world.g.remove(place.ghost); if (place.move && world.b.get(place.move.id)) world.b.get(place.move.id).m.visible = true; place = null; world.sync(town); world.show([]); world.range(null); $('placing').hidden = true; $('hud').hidden = false; }
$('plNo').onclick = endPlace;
$('plYes').onclick = () => { const { t, move, pick } = place, j = pick.j, p = pick.p; endPlace(); if (move) { town.move(move, p.i); world.sync(town); world.drop(world.b.get(move.id).m); } else { if (!town.place(t, p.i)) return sfx.no(); world.sync(town, true); } goods.sync(town); if (j) plus(p.x, p.y + 2.2, p.z, `Joy ${j > 0 ? '+' : ''}${j}`); save(); };

// ---- the goal button does the next thing
function goGoal() {
  const n = need(); sfx.tap(); if (n.b) return startPlace(Object.keys(n.b)[0]); if (n.work) return openWork(n.work); if (n.people) return startPlace('home'); if (n.joy) return buildSheet();
  if (n.up) { const h = town.b.find(b => b.t === 'home' && b.lv === n.up[0] - 1) || town.b.find(b => b.t === 'home' && b.lv < n.up[0]); if (h) { const p = plots[h.p]; fly(p.x, p.y, p.z, 26); return infoSheet(h); } return startPlace('home'); }
  if (n.got) { const b = town.b.find(b => BUILD[b.t].makes === Object.keys(n.got)[0]); if (b) { const p = plots[b.p]; fly(p.x, p.y, p.z, 20); toast('Swipe over the logs', '', 2200); } } if (!STEPS[town.step]) buildSheet();
}

// ---- the chain workshop
function openWork(id) {
  const w = works[id]; if (!town.open(id) || !town.reach(w.temple ? 5 : w.from)) return; close(); endPlace(); const prev = town.done[id] || town.draft?.[id]; WS.mat = gfx.mat; ws = new WS(RAPIER, gfx, id, prev); if (world.arches[id]) world.arches[id].visible = false; if (w.temple) for (const k in world.arches) if (works[k]?.temple) world.arches[k].visible = false;
  ws.onSplash = (p) => world.burst(p.x, 0.1, p.z, 9, 0.42); ws.onEnd = (ok) => ok && winWork(id); ws.onBack = (y) => { $('wFoot').hidden = false; $('wTip').textContent = y.up ? 'It rose where the red mark is: too much bag there, or too little beside it.' : 'It sank where the red mark is: hang more weight there.'; workHud(); };
  $('hud').hidden = true; $('work').hidden = false; $('wFoot').hidden = false; $('wName').textContent = w.name; $('wTip').textContent = w.tip; rig.back = { c: rig.c.clone(), d: rig.d, az: rig.az, el: rig.el }; rig.to = null; ws.key = ''; workHud(); sfx.open(); world.clear = w.temple ? null : { x: w.ox + w.ux * w.span, z: w.oz + w.uz * w.span };
}
function workHud() {
  if (!ws) return; const w = ws.w, n = ws.n, first = !town.done[ws.id], c = first ? town.workCost(ws.id, n) : {}, pr = ws.prob, miss = first && !town.pay(c, true), key = [n, pr, JSON.stringify(town.res) && miss, ws.bags.map(b => b.span), first && Object.values(c).join(), Object.keys(c).map(r => Math.floor(town.res[r]) >= c[r]).join()].join('|'); if (key === ws.key) return; ws.key = key;
  $('wBags').innerHTML = w.bags.length ? ws.bags.map(b => `<button class="bag ${b.span >= 0 ? 'on' : ''}" data-i="${b.i}" aria-label="Sandbag of ${b.w}">${b.w}</button>`).join('') : '<p>No weights on this one. Pull the chain up or down and turn it over.</p>';
  $('wBags').querySelectorAll('.bag').forEach(e => e.onpointerdown = (ev) => { ev.preventDefault(); const b = ws.bags[+e.dataset.i]; drag = { mode: 'bag', b, id: ev.pointerId, fresh: true }; moveBag(ev); });
  $('wN').textContent = n + ' stones'; $('wPar').textContent = n <= w.par ? 'Light arch, joy +2' : `Light arch at ${w.par}`; $('wCost').innerHTML = first ? costHtml(c) : 'Rebuilding is free'; $('wCost').className = 'cost';
  const over = Object.keys(c).some(r => c[r] > town.room); $('wFlip').disabled = !!pr || miss; $('wFlip').textContent = pr === 'boat' ? 'The boat does not fit' : pr === 'reach' ? 'Not high enough' : miss ? (over ? 'Needs more storage' : 'Gather more first') : 'Turn it over';
}
$('wLess').onclick = () => ws.links_(ws.sel, -1) || sfx.no(); $('wMoreL').onclick = () => ws.links_(ws.sel, 1) || sfx.no();
$('wFlip').onclick = () => { if (ws.flip()) { $('wFoot').hidden = true; $('wTip').textContent = ws.w.quake ? 'Loads first, then the scaffold goes, then the ground shakes.' : 'Loads first, then the scaffold goes, then the daruma crosses.'; } };
$('wClose').onclick = () => leaveWork();
function leaveWork() { if (!ws || ws.mode === 'stood') return; (town.draft ||= {})[ws.id] = ws.state(); ws.end(); ws = null; world.clear = null; for (const k in world.arches) world.arches[k].visible = true; $('work').hidden = true; $('hud').hidden = false; if (rig.back) { rig.to = rig.back; rig.back = null; } labels([]); }
function addArch(id, d, anim) { const w = works[id]; (world.curves ||= {})[id] = d.c; WS.mat = gfx.mat; world.setArch(id, finished(id, d.c)); if (w.temple) { const key = id + 'p'; if (!world.arches[key]) { const m = world.mesh(M.templePart(id)); m.position.set(islets[5].x, 1, islets[5].z); world.setArch(key, m); if (anim) world.drop(m, 16); } } }
function winWork(id) {
  const w = works[id], first = !town.done[id], n = ws.n, st = ws.state(), c = ws.cur.map(p => p.map(q => [+q[0].toFixed(3), +q[1].toFixed(3)])); sfx.win();
  setTimeout(() => { if (!ws) return; const was = !!town.done[id]?.light; ws.end(); ws = null; world.clear = null; for (const k in world.arches) world.arches[k].visible = true; town.finish(id, n, { ...st, c }); addArch(id, town.done[id], first); $('work').hidden = true; $('hud').hidden = false; rig.back = null; labels([]); if (town.done[id].light && !was) toast('Light arch', 'Joy +2'); if (first && w.to !== undefined) { world.reveal(w.to); sfx.mist(); const s = islets[w.to]; fly(s.x, 1.5, s.z, 40); } else if (w.temple) fly(islets[5].x, 5, islets[5].z, 62, 0); save(); }, 900);
}

// ---- touch
let drag = null; const pts = new Map(), view = $('view');
const rayAt = (x, y) => { ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, gfx.cam); return ray.ray; };
const moveBag = (e) => { const p = ws.toPlane(rayAt(e.clientX, e.clientY - 34)); p.y -= 0.2; ws.hold(drag.b, p); workHud(); };
function grab(x, y, r = 0.5) { const i = goods.near(rayAt(x, y), r); if (!i) return false; const b = town.b.find(b => b.id === i.id); if (!b || !b.yard) { goods.drop(i); return false; } const res = BUILD[b.t].makes; if (town.res[res] >= town.room) { if (!drag?.full) { toast('Your store is full', town.open('store') ? 'Build a storehouse' : 'Use some first'); if (drag) drag.full = true; } return true; } const p = i.b.translation(), q = i.b.rotation(); goods.fly.push({ r: i.r, a: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], to: null, t: 0 }); goods.drop(i); town.take(b, 1); sfx.pick(); return true; }
view.addEventListener('pointerdown', (e) => {
  unlock(); view.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!started) return; if (sheet) return close(); rig.to = null;
  if (pts.size === 2) { const [a, b] = [...pts.values()]; drag = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), d0: rig.d, az0: rig.az }; return; }
  if (ws) { if (ws.mode !== 'hang') return; const p = ws.toPlane(rayAt(e.clientX, e.clientY)), b = ws.bagAt(p); if (b) { drag = { mode: 'bag', b, id: e.pointerId }; return; } const q = ws.nearest(p.x, p.y); drag = { mode: 'chain', k: q.k, y: e.clientY, id: e.pointerId, acc: 0 }; ws.sel = q.k; return; }
  drag = { mode: e.button === 2 ? 'turn' : 'pan', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), id: e.pointerId }; if (!place && e.button !== 2 && goods.near(rayAt(e.clientX, e.clientY), 0.5)) { drag.mode = 'swipe'; grab(e.clientX, e.clientY); }
});
addEventListener('pointermove', (e) => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!drag) return;
  if (drag.mode === 'pinch') { if (pts.size < 2 || ws) return; const [a, b] = [...pts.values()]; rig.d = clamp(drag.d0 * drag.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 14, 110); rig.az = drag.az0 + angle(Math.atan2(b.y - a.y, b.x - a.x) - drag.a); return; }
  if (drag.id !== e.pointerId) return; if (drag.mode === 'bag') return ws && moveBag(e);
  if (drag.mode === 'chain') { if (!ws) return; const step = 17; drag.acc += e.clientY - drag.y; drag.y = e.clientY; while (Math.abs(drag.acc) >= step) { const s = Math.sign(drag.acc); drag.acc -= s * step; if (!ws.links_(drag.k, s)) { drag.acc = 0; break; } } return workHud(); }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (drag.mode === 'swipe') { const n = Math.ceil(Math.hypot(dx, dy) / 14) || 1; for (let i = 1; i <= n; i++) grab(drag.x + dx * i / n, drag.y + dy * i / n, 0.62); }
  else if (drag.mode === 'turn') { rig.az -= dx * 0.008; rig.el = clamp(rig.el + dy * 0.005, 0.45, 1.25); }
  else if (!ws) { const k = 2 * rig.d * Math.tan(gfx.cam.fov * Math.PI / 360) / innerHeight, c = Math.cos(rig.az), s = Math.sin(rig.az), fx = -dx * k, fz = -dy * k / Math.sin(rig.el); rig.c.x = clamp(rig.c.x + c * fx + s * fz, -58, 28); rig.c.z = clamp(rig.c.z - s * fx + c * fz, -72, 14); }
  drag.x = e.clientX; drag.y = e.clientY;
});
const up = (e) => {
  pts.delete(e.pointerId); if (!drag) return; const d = drag; if (d.mode === 'pinch') { drag = null; return; } if (d.id !== e.pointerId) return; drag = null;
  if (d.mode === 'bag' && ws) { ws.letGo(d.b); workHud(); return; } if (e.type === 'pointercancel') return; if (d.mode === 'pan' && !ws && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12 && performance.now() - d.t < 500) tap(e.clientX, e.clientY);
};
addEventListener('pointerup', up); addEventListener('pointercancel', up); view.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', (e) => { if (!ws && !sheet && started) rig.d = clamp(rig.d * Math.exp(e.deltaY * 0.0012), 14, 110); }, { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (sheet) close(); else if (place) endPlace(); else if (ws) leaveWork(); } if (ws && ws.mode === 'hang') { if (e.key === 'ArrowDown') ws.links_(ws.sel, 1); if (e.key === 'ArrowUp') ws.links_(ws.sel, -1); workHud(); } });
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest?.('#sBody')) e.preventDefault(); }, { passive: false });
function nearestOnScreen(list, pos, r) { let best = null, bd = r; for (const q of list) { const p = project(pos(q)), d = Math.hypot(p.x - tapAt.x, p.y - tapAt.y); if (p.ok && d < bd) { bd = d; best = q; } } return best; }
let tapAt = { x: 0, y: 0 };
function tap(x, y) {
  tapAt = { x, y }; const T = new THREE.Vector3(); const px = innerHeight / (2 * rig.d * Math.tan(gfx.cam.fov * Math.PI / 360));   // pixels per unit
  if (place) { const q = nearestOnScreen(place.list, q => T.set(q.p.x, q.p.y + 0.2, q.p.z), Math.max(30, px * 1.3)); if (q) choose(q); return; }
  const b = nearestOnScreen(town.b, b => T.set(plots[b.p].x, plots[b.p].y + 0.6, plots[b.p].z), Math.max(26, px * 1.05)); if (b) { sfx.tap(); if (b.yard >= 3 && town.res[BUILD[b.t].makes] < town.room) { const n = Math.min(b.yard, town.room - Math.floor(town.res[BUILD[b.t].makes])); goods.send(b, n); town.take(b, n); for (let i = 0; i < Math.min(n, 6); i++) setTimeout(sfx.pick, i * 60); return; } return infoSheet(b); }
  const a = nearestOnScreen(Object.keys(works).filter(id => town.done[id]), id => { const w = works[id]; return T.set(w.ox + w.ux * w.span / 2, w.oy + Math.max(...town.done[id].c.flat().map(q => q[1])) * 0.8, w.oz + w.uz * w.span / 2); }, Math.max(34, px * 1.8)); if (a) { const d = town.done[a], w = works[a]; open(`<h2>${w.name}</h2><p><b>${d.n} stones. ${d.light ? 'A light arch.' : `With ${w.par} or fewer it would be a light arch, worth joy +2.`}</b></p><button id="aR" class="go">Hang the chain again</button>`, () => $('aR').onclick = () => openWork(a)); return; }
  const s = nearestOnScreen(plots.filter(p => town.reach(p.s) && !town.b.some(b => b.p === p.i)), p => T.set(p.x, p.y + 0.2, p.z), Math.max(20, px * 0.9)); if (s?.spot) { const t = Object.keys(BUILD).find(k => BUILD[k].spot === s.spot); toast(SPOT[s.spot][0].toUpperCase() + SPOT[s.spot].slice(1), town.open(t) ? `Good for a ${BUILD[t].name.toLowerCase()}` : 'You cannot use this yet'); }
}
$('goal').onclick = goGoal; $('bBuild').onclick = buildSheet; $('bPath').onclick = pathSheet; $('bMore').onclick = () => moreSheet();

// ---- camera
function camera(dt) {
  const c = gfx.cam;
  if (ws) {
    const w = ws.w, foot = $('wFoot').hidden ? 0.03 : ($('wFoot').offsetHeight + 16) / innerHeight, wide = innerHeight < 560 && innerWidth > 700, head = wide ? 0.03 : ($('work').firstElementChild.offsetHeight + 18) / innerHeight, f = ws.frame(c.aspect, head, wide ? 0.03 : foot); ws.cam ||= { ...f, e: 1 }; for (const k of ['d', 'x', 'y']) ws.cam[k] = damp(ws.cam[k], f[k], 5, dt); ws.cam.e = damp(ws.cam.e, 0, 3, dt);
    const s = w.temple ? 1 : ws.s ??= sideOf(w), nx = -w.uz * s, nz = w.ux * s, q = 0.13, P = new THREE.Vector3(w.ox + w.ux * ws.cam.x, w.oy + ws.cam.y, w.oz + w.uz * ws.cam.x); c.position.set(P.x + nx * ws.cam.d * Math.cos(q), P.y + ws.cam.d * Math.sin(q), P.z + nz * ws.cam.d * Math.cos(q)); c.position.lerp(camFrom, ws.cam.e * (ws.t < 3 ? 1 : 0)); if (c.position.y < 1.2) c.position.y = 1.2; c.up.set(0, 1, 0); c.lookAt(P); { const a = Math.atan2(-nx, -nz) + 0.035; gfx.disc.value.set(Math.sin(a), 0.055, Math.cos(a)).normalize(); } shake(dt); gfx.shadowAt(P, Math.max(12, ws.cam.d * 0.34)); gfx.scene.fog.near = 60 + ws.cam.d; gfx.scene.fog.far = 200 + ws.cam.d; return;
  }
  if (rig.to) { const t = rig.to; rig.c.x = damp(rig.c.x, t.c.x, 3.4, dt); rig.c.y = damp(rig.c.y, t.c.y, 3.4, dt); rig.c.z = damp(rig.c.z, t.c.z, 3.4, dt); rig.d = damp(rig.d, t.d, 3.4, dt); if (t.az !== undefined) rig.az += angle(t.az - rig.az) * (1 - Math.exp(-3.4 * dt)); if (rig.c.distanceTo(t.c) < 0.05 && Math.abs(rig.d - t.d) < 0.1) rig.to = null; } else rig.c.y = damp(rig.c.y, 1.5, 2, dt);
  if (!started && !still) rig.az += dt * 0.05; const e = clamp(rig.el + (rig.d - 40) * 0.002, 0.5, 1.25), off = started ? rig.d * 0.035 : -rig.d * 0.02; c.position.set(rig.c.x + Math.sin(rig.az) * Math.cos(e) * rig.d, rig.c.y + Math.sin(e) * rig.d, rig.c.z + Math.cos(rig.az) * Math.cos(e) * rig.d); c.up.set(0, 1, 0); c.lookAt(rig.c.x + Math.sin(rig.az) * off, rig.c.y, rig.c.z + Math.cos(rig.az) * off); shake(dt); camFrom.copy(c.position); const h = Math.min(46, rig.d * 0.36 * Math.max(1, c.aspect)); gfx.shadowAt(rig.c, h + 3); gfx.scene.fog.near = 45 + rig.d; gfx.scene.fog.far = 150 + rig.d;
}
const camFrom = new THREE.Vector3();
const shake = (dt) => { gfx.kick = damp(gfx.kick || 0, 0, 6, dt); const k = still ? 0 : gfx.kick + Math.abs(gfx.sway || 0) * 1.6; if (k > 0.002) { gfx.cam.position.x += Math.sin(time * 61) * k * 0.4; gfx.cam.position.y += Math.sin(time * 53) * k * 0.4; } };
// the side of a bridge with open water in front
function sideOf(w) { const mx = w.ox + w.ux * w.span / 2, mz = w.oz + w.uz * w.span / 2; let best = 1, bs = -1e9; for (const s of [1, -1]) { const nx = -w.uz * s, nz = w.ux * s; let q = nz * 3; for (const i of islets) { if (i.i === w.from || i.i === w.to) continue; const dx = i.x - mx, dz = i.z - mz, al = dx * nx + dz * nz, ac = Math.abs(-dx * nz + dz * nx); if (al > 0 && al < 40 && ac < i.r + 3) q -= 20; } if (q > bs) { bs = q; best = s; } } return best; }

// ---- events from the town
function wire() {
  town.on = (e, x) => {
    if (e === 'made') goods.make(x); else if (e === 'carry') { const c = town.b.filter(b => b.t === 'carrier' && plots[b.p].s === plots[x.p].s)[0], p = plots[c.p]; goods.send(x, 1, new THREE.Vector3(p.x, p.y + 0.7, p.z)); }
    else if (e === 'step') { sfx.step(); const g = Object.entries(x.give || {}).map(([r, n]) => `${n} ${RES[r].toLowerCase()}`).join(', '); toast(x.now || 'Done', g ? 'You get ' + g : '', x.now ? 4200 : 2300); if (town.step >= STEPS.length && !done) { done = true; setTimeout(finale, 1600); } } else if (e === 'order') toast('A trading boat is in', 'Look under More');
  };
  goods.on = (e, f) => { if (e === 'landed') { const c = $('c-' + f.r); if (c) { c.classList.add('pop'); setTimeout(() => c.classList.remove('pop'), 110); } } else if (e === 'splash') { world.burst(f.x, 0.1, f.z, 7, 0.2); sfx.splash(); } }; world.onLand = () => sfx.build();
}
function finale() { sfx.win(); setTimeout(sfx.bell, 1500); fly(islets[5].x, 6, islets[5].z, 66, 0); const n = Object.values(town.done).reduce((a, d) => a + d.n, 0); setTimeout(() => open(`<h2>The temple stands</h2><p><b>${n} stones, held up only by their own weight. ${town.people} people and ${town.cats} cats live between them.</b></p><p>The town is yours now. Fill the islands, or hang the chains again for nine light arches.</p><button class="go" id="fO">Back to town</button>`, () => $('fO').onclick = close), 3400); }
const aimV = new THREE.Vector3(); const aim = (r) => { const e = $('c-' + r), b = e?.getBoundingClientRect(), x = b && b.width ? b.x + 18 : 40, y = b && b.width ? b.y + 17 : 60; const q = rayAt(x, y); return aimV.copy(q.origin).addScaledVector(q.direction, Math.min(10, rig.d * 0.3)); };

// ---- loop
let last = 0, st = 0;
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(100, now - last); last = now; tick(ms / 1000); if (document.visibilityState === 'visible') gfx.pace(ms);
}
function tick(dt) {
  time += dt; U.uTime.value = still ? time * 0.3 : time;
  if (started) { town.day += dt / DAYLEN; if (!ws) town.tick(dt); else if (ws.mode === 'hang') town.tick(dt); st += dt; if (st > 8) { st = 0; save(); } }
  const day = started ? town.day : 0.1; gfx.setTime(day % 1, day); if (!ws) goods.step(dt, aim); world.step(town, dt, time); if (ws) { ws.step(dt); if (ws) workHud(); } camera(dt); gfx.water.position.x = gfx.cam.position.x; gfx.water.position.z = gfx.cam.position.z;
  if (place) { place.ghost.position.y = place.pick.p.y + 0.12 + Math.sin(time * 4) * 0.06; }
  const L = []; if (ws) { ws.g.updateMatrixWorld(); for (const l of ws.lab || []) L.push({ v: ws.world(l), t: String(l.t), c: l.c }); }
  else if (started && !sheet && !place) { const n = need(); if (n.work && town.open(n.work)) { const w = works[n.work]; L.push({ pin: 1, c: 'pin', t: w.name, v: new THREE.Vector3(w.ox + w.ux * w.span / 2, w.oy + 1.2, w.oz + w.uz * w.span / 2), act: () => openWork(n.work) }); } if (town.order && world.bt > 0.9) L.push({ pin: 1, c: 'pin', t: 'Trade', v: world.boat.position.clone().setY(2.6), act: () => moreSheet() }); }
  for (const f of floats) { f.t += dt; L.push({ v: f.v.clone().setY(f.v.y + f.t * 1.1), t: f.text, c: 'plus', o: clamp(2.6 - f.t * 1.7) }); } while (floats[0]?.t > 1.6) floats.shift(); labels(L);
  if (started && !ws) hud(); if (!window.G?.fast) gfx.render();
}

async function boot() {
  let sv = store.get(); await new Promise(r => setTimeout(r, 30)); const wn = console.warn; console.warn = () => { }; await RAPIER.init(); console.warn = wn;
  gfx = new Gfx(view); mosaic(); photos(); ghostMat = gfx.mat.clone(); { const { tinted } = await import('./gfx.js'); ghostMat = tinted({ transparent: true, opacity: 0.82 }); }
  town = new Town(sv); opts = { ...opts, ...sv?.opts }; done = !!sv?.done_; sound(opts.sound); world = new World(gfx); goods = new Goods(RAPIER, gfx); let back = null;
  if (sv?.at) back = town.away((Date.now() - sv.at) / 1000);
  world.sync(town); goods.sync(town); goods.fill(town); for (const id in town.done) { addArch(id, town.done[id]); if (works[id].to !== undefined) world.reveal(works[id].to, true); } wire(); world.lights();
  const fit = () => gfx.size(innerWidth, innerHeight); addEventListener('resize', fit); fit(); const b = $('bStart'); b.disabled = false; b.textContent = sv ? 'Continue' : 'Start'; if (sv) $('lead').textContent = `${town.people} people are waiting.`;
  b.onclick = () => { unlock(); started = true; $('title').classList.add('out'); setTimeout(() => $('title').hidden = true, 500); $('hud').hidden = false; hud(); const p = plots.find(p => p.spot === 'wood'); if (!town.b.length) fly(p.x * 0.6, 1.5, p.z * 0.6, 34, Math.atan2(p.x, p.z) * 0.6); else fly(0, 1.5, 0, 40); if (back) setTimeout(() => toast('While you were away', Object.entries(back).map(([r, n]) => `${n} ${RES[r].toLowerCase()}`).join(', '), 4000), 700); };
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { pause(document.hidden); if (document.hidden) { hid = Date.now(); save(); } else if (hid && started && !ws) { const s = (Date.now() - hid) / 1000; if (s > 60) { town.away(s); for (const i of [...goods.items]) goods.drop(i); goods.fill(town); world.sync(town); } hid = 0; } });
  if (location.search.includes('dev')) window.G = { get town() { return town; }, world, goods, gfx, rig, works, plots, get ws() { return ws; }, openWork, startPlace, choose, info: infoSheet, tick, addArch, winWork, fly, get place() { return place; }, sync() { world.sync(town); goods.sync(town); } };
  last = performance.now(); requestAnimationFrame(frame); document.documentElement.dataset.ready = 1;
}
let hid = 0;
boot().catch(e => { console.error(e); $('bStart').textContent = 'This device cannot run it'; $('lead').textContent = 'The game needs WebGL 2 and WebAssembly.'; });
