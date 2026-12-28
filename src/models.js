// Everything you can see that is not land: Gaudí's bones, scales and broken tiles on Japanese houses.
import { Kit, THREE, K, box, ball, cyl, lathe, ring, blob, tube, sheet, archShape, flat, slab, rng } from './geo.js';
import { TAU, clamp } from './util.js';
const WHITE = '#fbf0d9', WOOD = '#6b3a28', DARK = '#3d2430', STONE = '#cdbfae', PERS = '#f2571f', INDIGO = '#23389a', JADE = '#17917c', PINK = '#f58aa6', GOLD = '#ffb21e', WARM = '#ffb04a', SKY = '#4aa8e0';
// roof colours run along the ridge, like a dragon's back
export const HUES = { sea: ['#0d7f86', '#2456b8', '#38b09a'], sun: ['#f2571f', '#e0356a', '#ffab2e'], moss: ['#2f8f55', '#0d7f86', '#9cc43c'], plum: ['#5a3fae', '#c23c8a', '#3a62cc'], ink: ['#26366f', '#1f5f8a', '#4b4aa0'], coral: ['#e8505a', '#ff8a5c', '#c93f78'] };
const mixHue = (h, u) => { const t = (u + 1) / 2 * (h.length - 1), i = Math.min(h.length - 2, Math.floor(t)); return new THREE.Color(h[i]).lerp(new THREE.Color(h[i + 1]), t - i); };

export function roof(k, w, d, h, y, hue = HUES.sea, { up = 0.16, wave = 0.07, ph = 0, spine = true, scale = 5.5, x = 0, z = 0 } = {}) {
  const f = (u, v) => { const a = Math.abs(v), e = 1 + 0.06 * Math.abs(u) * a; return [u * w / 2 * e, h * Math.pow(1 - a * 0.985, 1.45) + up * Math.pow(Math.abs(u), 3) * (0.35 + 0.65 * a * a) + wave * Math.sin(u * 4.4 + ph) * (1 - a * 0.7), v * d / 2 * e]; };
  k.add(sheet(f, 14, 10, 0.07, (u, v, s) => s ? new THREE.Color(WOOD) : mixHue(hue, u)), '#fff', { k: K.scale, s: scale, at: [x, y, z] });
  if (spine) { const n = Math.round(w * 5.5); for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, p = f(u, 0), r = 0.055 + 0.03 * Math.sin(u * 3 + 1 + ph) + (i === 0 || i === n ? 0.03 : 0); k.add(ball(r, 0), [GOLD, PERS, '#fff2d8', SKY][i % 4], { at: [x + p[0], y + p[1] + r * 0.6, z] }); } }
}
export function lantern(k, x, y, z, s = 1, c = WARM) { k.add(ball(0.1 * s, 1), c, { k: K.glow, at: [x, y, z], z: [1, 1.15, 1] }); k.add(cyl(0.05 * s, 0.05 * s, 0.03 * s, 6), DARK, { at: [x, y + 0.12 * s, z] }); k.add(cyl(0.05 * s, 0.04 * s, 0.03 * s, 6), DARK, { at: [x, y - 0.12 * s, z] }); k.lamp(x, y, z, 2.6 * s, c); }
function window_(k, x, y, z, ry, w = 0.32, h = 0.4, c = WARM, frame = WOOD) {
  k.in([x, y, z], ry, 1, () => { k.add(new THREE.CircleGeometry(0.5, 16), c, { k: K.glow, z: [w, h, 1], at: [0, 0, 0.012] }); k.add(ring(0.5, 0.075, 16, 5), frame, { z: [w, h, 0.5] }); k.add(box(0.02, h * 0.9, 0.02, 0.005), frame, { at: [0, 0, 0.016] }); k.add(box(w * 0.9, 0.02, 0.02, 0.005), frame, { at: [0, 0.03, 0.016] }); });
}
function door(k, x, y, z, ry, w = 0.36, h = 0.55, c = PERS, frame = STONE) { k.in([x, y, z], ry, 1, () => { k.add(slab(archShape(w * 1.4, h * 1.18), 0.07), frame, { k: K.rainbow, s: 9 }); k.add(flat(archShape(w, h)), DARK, { at: [0, 0, 0.074] }); for (let i = -1; i <= 1; i++) k.add(box(w * 0.27, h * 0.42, 0.015, 0.005), c, { at: [i * w * 0.29, h * 0.62, 0.09], r: [0.12, 0, 0] }); }); }
export function bone(k, x, y, z, h, r = 0.08, c = WHITE, kind = 0) { k.add(lathe([[r * 1.5, 0], [r * 1.25, h * 0.06], [r * 0.75, h * 0.24], [r * 0.6, h * 0.5], [r * 0.8, h * 0.78], [r * 1.35, h * 0.94], [r * 1.6, h]], 9), c, { at: [x, y, z], k: kind, s: 8 }); }
function chimney(k, x, y, z, h = 0.5, c = PERS) { k.add(lathe([[0.1, 0], [0.075, h * 0.5], [0.09, h * 0.75], [0.17, h * 0.8], [0.15, h * 0.95], [0.03, h * 1.15], [0, h * 1.18]], 9), c, { k: K.rainbow, s: 9, at: [x, y, z] }); k.puff(x, y + h * 1.2, z); }
function base(k, w, d, h = 0.16) { k.add(box(w, h, d, 0.07), STONE, { k: K.stone, s: 5, at: [0, h / 2, 0] }); }
// house body: soft plaster, wooden posts
function body(k, w, h, d, y, c = WHITE, bulge = 0.05) { k.add(box(w, h, d, 0.1, bulge), c, { at: [0, y + h / 2, 0], c2: '#fff8ea' }); }
function posts(k, w, d, y, h, r = 0.045) { for (const a of [-1, 1]) for (const b of [-1, 1]) bone(k, a * w / 2, y, b * d / 2, h, r, WOOD); }
function crate(k, x, y, z, s = 0.2, c = '#b9764a') { k.add(box(s, s * 0.8, s, 0.02), c, { at: [x, y + s * 0.4, z] }); }
function fence(k, pts, c = WOOD) { for (const [x, z] of pts) k.add(cyl(0.025, 0.03, 0.26, 5), c, { at: [x, 0.13, z] }); }

const MAKE = {
  home(k, l) {
    base(k, 1.5, 1.35); const hue = l === 1 ? ['#b08a4e', '#c9a35e', '#a37a45'] : l === 2 ? HUES.sun : HUES.sea;
    body(k, 1.15, 0.7, 0.95, 0.14); posts(k, 1.32, 1.12, 0.14, 0.72); door(k, -0.24, 0.14, 0.5, 0, 0.34, 0.5, l === 3 ? INDIGO : PERS); window_(k, 0.28, 0.5, 0.505, 0, 0.34, 0.32); window_(k, 0.605, 0.5, 0, Math.PI / 2, 0.36, 0.36); window_(k, -0.605, 0.5, 0, -Math.PI / 2, 0.36, 0.36);
    if (l < 3) { roof(k, 1.75, 1.6, 0.62, 0.78, hue, { spine: l > 1, scale: l > 1 ? 5.5 : 9 }); if (l > 1) { chimney(k, 0.42, 1.1, -0.2, 0.42); lantern(k, 0.76, 0.66, 0.72, 0.9); } }
    else { roof(k, 1.8, 1.65, 0.34, 0.8, hue, { spine: false, wave: 0.03 }); body(k, 0.85, 0.55, 0.7, 1.0); for (const x of [-0.2, 0.2]) window_(k, x, 1.3, 0.375, 0, 0.28, 0.36, '#ffc25e', INDIGO); window_(k, 0.45, 1.3, 0, Math.PI / 2, 0.3, 0.36, '#ffc25e', INDIGO); window_(k, -0.45, 1.3, 0, -Math.PI / 2, 0.3, 0.36, '#ffc25e', INDIGO); roof(k, 1.3, 1.25, 0.56, 1.52, hue, { ph: 1.4 }); chimney(k, 0.34, 1.75, -0.18, 0.46); lantern(k, 0.78, 0.68, 0.74, 1); lantern(k, -0.78, 0.68, 0.74, 1, '#ff8a5c'); }
  },
  wood(k, l) {
    base(k, 1.5, 1.3, 0.1); posts(k, 1.1, 0.8, 0.1, 0.8, 0.05); body(k, 0.6, 0.62, 0.7, 0.1, '#e9c79a', 0.03); k.parts.at(-1).translate(-0.32, 0, 0); window_(k, -0.32, 0.45, 0.37, 0, 0.26, 0.28); roof(k, 1.55, 1.3, 0.5, 0.82, l > 1 ? HUES.moss : ['#8a6a3a', '#a88548', '#7d5c34'], { spine: l > 1, scale: l > 1 ? 5.5 : 9 });
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) k.add(cyl(0.08, 0.08, 0.7, 8), '#c98b52', { at: [0.2 + i * 0.17 + j * 0.085, 0.19 + j * 0.145, 0.02], r: [Math.PI / 2, 0, 0] });
    k.add(cyl(0.15, 0.17, 0.2, 9), '#a86f42', { at: [-0.45, 0.2, 0.55] }); k.add(box(0.03, 0.34, 0.03, 0.01), WOOD, { at: [-0.42, 0.44, 0.55], r: [0, 0, -0.5] }); k.add(box(0.14, 0.09, 0.025, 0.01), '#dfe6ee', { at: [-0.52, 0.33, 0.55], r: [0, 0, -0.5] }); if (l > 2) lantern(k, 0.66, 0.7, 0.55);
  },
  orchard(k, l) {
    k.add(cyl(0.92, 0.98, 0.1, 18), '#a3683e', { at: [0, 0.04, 0] }); const n = l + 2; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.5, r = 0.52; k.in([Math.cos(a) * r, 0.06, Math.sin(a) * r], a, 0.62, () => persimmon(k, i)); }
    k.add(lathe([[0.1, 0], [0.17, 0.16], [0.15, 0.16], [0.08, 0.03]], 10), '#c99656', { at: [0, 0.09, 0] }); for (let i = 0; i < 5; i++) k.add(ball(0.055, 0), PERS, { at: [Math.cos(i * 1.3) * 0.07, 0.24, Math.sin(i * 1.3) * 0.07] }); const f = []; for (let i = 0; i < 16; i++) f.push([Math.cos(i / 16 * TAU) * 0.95, Math.sin(i / 16 * TAU) * 0.95]); fence(k, f); k.add(ring(0.95, 0.015, 24, 4), WOOD, { at: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] });
  },
  stone(k, l) {
    base(k, 1.6, 1.4, 0.08); for (const [x, z, r, s] of [[-0.42, -0.3, 0.42, 1], [0.1, -0.42, 0.36, 2], [-0.6, 0.18, 0.24, 3]]) k.add(blob(r, s, 0.2, 1), '#b9aea6', { k: K.stone, s: 4, at: [x, r * 0.7, z] });
    k.add(tube([[0.5, 0.08, 0.1], [0.46, 0.7, 0.05], [0.2, 1.15, 0.1], [-0.15, 1.2, 0.2]], (t) => 0.06 - t * 0.02), WOOD); k.add(cyl(0.008, 0.008, 0.5, 4), DARK, { at: [-0.13, 0.95, 0.2] }); k.add(box(0.24, 0.2, 0.24, 0.02), STONE, { at: [-0.13, 0.62, 0.2], r: [0, 0.4, 0] });
    k.in([0.42, 0.06, 0.38], 0.2, 0.62, () => { posts(k, 0.8, 0.7, 0, 0.7, 0.05); roof(k, 1.15, 1.05, 0.38, 0.68, l > 1 ? HUES.ink : ['#8a7a6a', '#a59682', '#7c6d60'], { spine: l > 1 }); }); for (let i = 0; i < 3 + l; i++) k.add(box(0.2, 0.14, 0.15, 0.02), '#ddd0bf', { at: [0.32 + (i % 2) * 0.22, 0.15 + Math.floor(i / 2) * 0.14, 0.4] });
  },
  garden(k, l) {
    k.add(lathe([[0, 0.12], [0.5, 0.12], [0.86, 0.1], [0.95, 0.0]], 24), '#e9dfc8', { k: K.mosaic, s: 5 }); k.add(blob(0.42, 2, 0.08), '#ffffff', { k: K.leaf, s: 0, at: [-0.32, 0.06, -0.25], z: [1, 0.5, 1] }); k.add(blob(0.3, 4, 0.08), '#ffffff', { k: K.leaf, s: 0, at: [0.42, 0.06, 0.1], z: [1, 0.45, 1] });
    k.in([-0.36, 0.2, -0.3], 0, 0.62, () => (l > 1 ? tree(k, 'blossom', 3) : tree(k, 'maple', 3)));
    // the salamander of Park Güell, guarding a bit of water
    k.add(cyl(0.3, 0.3, 0.03, 18), '#35c0c0', { k: K.mosaic, s: 9, at: [0.18, 0.125, 0.52], z: [1.3, 1, 0.8] }); salamander(k, 0.12, 0.2, 0.2, 0.62, 0.5);
    stoneLamp(k, 0.55, 0.1, -0.38, 0.62); if (l > 2) { stoneLamp(k, -0.7, 0.1, 0.35, 0.5); k.add(ring(0.8, 0.08, 26, 7), '#fff', { k: K.rainbow, s: 8, at: [0, 0.14, 0], r: [Math.PI / 2, 0, 0] }); }
  },
  clay(k, l) {
    k.add(lathe([[0, -0.05], [0.35, 0.0], [0.6, 0.2], [0.78, 0.22], [0.95, 0.0]], 20), '#d0703c', { at: [-0.1, 0.02, 0.12] }); k.add(cyl(0.34, 0.34, 0.02, 16), '#a84f2c', { at: [-0.1, 0.05, 0.12] }); for (let i = 0; i < 5; i++) k.add(ball(0.09, 1), '#e08a50', { at: [Math.cos(i * 1.4) * 0.6 - 0.1, 0.28, Math.sin(i * 1.4) * 0.6 + 0.12] });
    k.in([0.5, 0, -0.5], 0.5, 0.66, () => { body(k, 0.8, 0.6, 0.7, 0, '#e2a06a'); door(k, 0, 0, 0.36, 0, 0.3, 0.45, INDIGO); roof(k, 1.25, 1.15, 0.45, 0.58, l > 1 ? HUES.coral : ['#a8743a', '#c08a48', '#96642f'], { spine: l > 1 }); }); k.add(tube([[-0.75, 0.05, -0.4], [-0.5, 0.75, -0.2], [-0.15, 0.95, 0.1]], 0.035), WOOD); k.add(lathe([[0.07, 0], [0.11, 0.14], [0.09, 0.14]], 8), WOOD, { at: [-0.15, 0.62, 0.1] }); k.add(cyl(0.006, 0.006, 0.25, 4), DARK, { at: [-0.15, 0.85, 0.1] });
  },
  // a climbing kiln with a dragon's head
  kiln(k, l) {
    base(k, 1.7, 1.2, 0.08); const n = 4, c = [PERS, '#f07a2a', '#f59a2c', '#e8505a']; for (let i = 0; i < n; i++) { const r = 0.34 - i * 0.03; k.add(ball(r, 2), c[i], { k: K.scale === 4 ? K.mosaic : 0, s: 7, at: [0.42 - i * 0.36, 0.2 + i * 0.12, 0], z: [0.85, 1, 1.25] }); k.add(box(0.3, 0.3 + i * 0.12, 0.6, 0.04), '#b98a68', { k: K.stone, s: 5, at: [0.42 - i * 0.36, 0.1, 0] }); if (i < 3) { k.add(cyl(0.07, 0.07, 0.04, 10), '#ff8a30', { k: K.glow, at: [0.42 - i * 0.36, 0.3 + i * 0.12, 0.41 - i * 0.03], r: [Math.PI / 2, 0, 0] }); k.lamp(0.42 - i * 0.36, 0.3 + i * 0.12, 0.45, 1.8, '#ff7a30'); } }
    k.add(ball(0.24, 2), JADE, { k: K.mosaic, s: 9, at: [0.76, 0.3, 0], z: [1.1, 0.9, 1] }); k.add(cyl(0.1, 0.13, 0.08, 10), '#ff9a3a', { k: K.glow, at: [0.99, 0.25, 0], r: [0, 0, -Math.PI / 2] }); k.lamp(1.02, 0.25, 0, 3, '#ff7a30'); for (const s of [-1, 1]) { k.add(ball(0.07, 1), '#fff', { at: [0.82, 0.49, s * 0.11] }); k.add(ball(0.035, 0), DARK, { at: [0.87, 0.51, s * 0.12] }); k.add(tube([[0.68, 0.48, s * 0.12], [0.58, 0.64, s * 0.2], [0.44, 0.68, s * 0.22]], (t) => 0.04 * (1 - t) + 0.008), GOLD); }
    for (let i = 0; i < 9; i++) k.add(new THREE.ConeGeometry(0.06, 0.16, 5), i % 2 ? GOLD : SKY, { at: [0.5 - i * 0.14, 0.56 + i * 0.05 - (i > 6 ? 0.06 : 0), 0] }); chimney(k, -0.72, 0.55, 0, 0.62 + l * 0.1, PERS); if (l > 1) for (const s of [-1, 1]) crate(k, -0.2, 0.08, s * 0.5, 0.2);
  },
  store(k, l) {
    base(k, 1.45, 1.35); body(k, 1.2, 1.0, 1.05, 0.14, '#fff9ec', 0.02); k.add(box(1.24, 0.4, 1.09, 0.08), INDIGO, { k: K.mosaic, s: 7, at: [0, 0.34, 0] }); door(k, 0, 0.14, 0.53, 0, 0.4, 0.62, GOLD); for (const s of [-1, 1]) window_(k, s * 0.4, 0.86, 0.53, 0, 0.2, 0.22, WARM, INDIGO); window_(k, 0.61, 0.8, 0, Math.PI / 2, 0.3, 0.3, WARM, INDIGO); window_(k, -0.61, 0.8, 0, -Math.PI / 2, 0.3, 0.3, WARM, INDIGO);
    roof(k, 1.7, 1.6, 0.6, 1.12, HUES.ink, { wave: 0.05 }); crate(k, 0.6, 0, 0.72); crate(k, 0.38, 0, 0.78, 0.17, '#d79a5c'); if (l > 1) { crate(k, 0.6, 0.16, 0.72, 0.16, PERS); lantern(k, -0.62, 0.95, 0.72); } if (l > 2) lantern(k, 0.62, 0.95, 0.72);
  },
  carrier(k, l) {
    base(k, 1.45, 1.2, 0.1); posts(k, 1.2, 0.9, 0.1, 0.72, 0.05); body(k, 0.95, 0.62, 0.5, 0.1, '#ffe2b4'); k.parts.at(-1).translate(0, 0, -0.18); door(k, 0, 0.1, 0.08, 0, 0.34, 0.48, JADE); roof(k, 1.6, 1.4, 0.46, 0.8, HUES.coral); for (const [x, z, h] of [[-0.45, 0.45, 0.24], [0.45, 0.45, 0.24], [0.55, 0.2, 0.18]]) { k.add(lathe([[0.1, 0], [0.15, h], [0.13, h], [0.09, 0.03]], 9), '#d6a35c', { at: [x, 0.1, z] }); k.add(ball(0.1, 1), [PERS, JADE, GOLD][Math.round(h * 40) % 3], { at: [x, 0.1 + h * 0.9, z] }); } k.add(cyl(0.02, 0.02, 1.0, 5), WOOD, { at: [0, 0.34, 0.6], r: [0, 0, Math.PI / 2] }); lantern(k, -0.7, 0.7, 0.6); if (l > 1) lantern(k, 0.7, 0.7, 0.6);
  },
  tea(k, l) { k.add(box(1.75, 0.12, 1.55, 0.08), '#8d5a38', { at: [0, 0.04, 0] }); for (let i = 0; i < 4; i++) k.add(tube([[-0.75, 0.16, -0.56 + i * 0.36], [-0.25, 0.18, -0.5 + i * 0.36], [0.25, 0.18, -0.62 + i * 0.36], [0.75, 0.16, -0.56 + i * 0.36]], (t) => 0.13 + 0.02 * Math.sin(t * 30), 18, 8), i % 2 ? '#d5f0a0' : '#ffffff', { k: K.leaf, s: 0 }); k.in([0.62, 0.08, 0.62], 0.4, 0.42, () => { posts(k, 0.8, 0.8, 0, 0.8, 0.06); roof(k, 1.3, 1.3, 0.5, 0.78, HUES.moss, { spine: l > 1 }); }); if (l > 1) for (let i = 0; i < l; i++) crate(k, -0.6 + i * 0.2, 0.1, 0.66, 0.15, '#cfe08a'); },
  teahouse(k, l) {
    base(k, 1.65, 1.5, 0.22); body(k, 1.05, 0.66, 0.8, 0.2, '#ffe9c4'); posts(k, 1.4, 1.2, 0.2, 0.68, 0.055); window_(k, 0, 0.56, 0.41, 0, 0.52, 0.52, '#ffc468', PERS); window_(k, 0.54, 0.54, 0, Math.PI / 2, 0.36, 0.36); door(k, -0.54, 0.2, 0, -Math.PI / 2, 0.36, 0.5, PINK); roof(k, 1.95, 1.8, 0.4, 0.86, HUES.plum, { spine: false, up: 0.24, wave: 0.04 }); body(k, 0.6, 0.3, 0.5, 1.1, '#ffe9c4'); window_(k, 0, 1.24, 0.26, 0, 0.2, 0.2); roof(k, 1.15, 1.05, 0.5, 1.34, HUES.plum, { up: 0.2 });
    for (const s of [-1, 1]) { lantern(k, s * 0.86, 0.74, 0.8, 1.2, '#ff7d6a'); k.add(cyl(0.14, 0.12, 0.05, 10), PERS, { at: [s * 0.5, 0.3, 0.68] }); } k.add(cyl(0.2, 0.16, 0.06, 12), WOOD, { at: [0, 0.32, 0.66] }); k.add(ball(0.07, 1), JADE, { k: K.mosaic, s: 14, at: [0, 0.4, 0.66] }); if (l > 1) k.in([-0.72, 0.2, -0.55], 0, 0.55, () => tree(k, 'blossom', 8)); if (l > 2) { lantern(k, 0, 1.02, 0.95, 1.4, '#ff7d6a'); }
  },
  bath(k, l) {
    base(k, 1.8, 1.7, 0.18); body(k, 1.3, 0.75, 0.75, 0.16, WHITE); k.parts.at(-1).translate(0, 0, -0.38); door(k, 0, 0.16, 0.02, 0, 0.44, 0.58, INDIGO); for (const s of [-1, 1]) window_(k, s * 0.44, 0.56, 0.005, 0, 0.26, 0.34); roof(k, 1.85, 1.25, 0.5, 0.88, HUES.sea, { z: -0.36, up: 0.22 }); roof(k, 0.85, 0.7, 0.42, 1.24, HUES.sea, { z: -0.36, ph: 2 }); chimney(k, 0.72, 0.9, -0.66, 1.0);
    k.add(ring(0.52, 0.09, 26, 8), '#fff', { k: K.rainbow, s: 8, at: [0, 0.2, 0.52], r: [Math.PI / 2, 0, 0], z: [1.35, 0.72, 1] }); k.add(cyl(0.52, 0.52, 0.03, 22), '#5fe0d6', { k: K.mosaic, s: 7, at: [0, 0.23, 0.52], z: [1.35, 1, 0.72] }); k.puff(-0.25, 0.3, 0.5); k.puff(0.3, 0.3, 0.55); lantern(k, -0.82, 0.62, 0.25, 1.1); lantern(k, 0.82, 0.62, 0.25, 1.1); if (l > 1) salamander(k, 0.78, 0.26, 0.62, 0.5, 2.4);
  },
  market(k, l) {
    base(k, 1.75, 1.5, 0.1); const c = [[PERS, WHITE], [INDIGO, WHITE], [JADE, '#ffe08a']]; for (let i = 0; i < 3; i++) k.in([[-0.48, 0.1, 0.25], [0.48, 0.1, 0.25], [0, 0.1, -0.42]][i], [0.2, -0.2, 0][i], 1, () => { posts(k, 0.6, 0.5, 0, 0.66, 0.035); k.add(box(0.66, 0.24, 0.4, 0.03), WOOD, { at: [0, 0.13, 0.05] }); k.add(sheet((u, v) => [u * 0.42, 0.72 + 0.1 * Math.cos(u * 6) * 0.35 - v * 0.09 - v * v * 0.05, v * 0.38], 16, 4, 0.02, (u) => new THREE.Color(Math.floor((u + 1) * 4) % 2 ? c[i][0] : c[i][1])), '#fff'); for (let j = 0; j < 6; j++) k.add(ball(0.05, 0), [PERS, JADE, SKY][(j + i) % 3], { at: [-0.24 + j * 0.095, 0.29, 0.1 + (j % 2) * 0.08] }); lantern(k, 0.3, 0.56, 0.32, 0.7, ['#ffb04a', '#ff8a6a', '#ffd070'][i]); }); if (l > 1) k.add(tube([[-0.8, 1.0, 0.6], [0, 0.86, 0.75], [0.8, 1.0, 0.6]], 0.01), DARK);
  },
  // two big bottles with fire inside
  glass(k, l) {
    base(k, 1.7, 1.4, 0.1); const bottle = (x, z, s, c) => { k.add(lathe([[0.34, 0], [0.42, 0.2], [0.38, 0.5], [0.2, 0.8], [0.12, 1.05], [0.16, 1.14], [0.1, 1.16]], 16), c, { k: K.mosaic, s: 7, at: [x, 0.1, z], z: s }); k.puff(x, 0.1 + 1.2 * s, z); }; bottle(-0.36, -0.12, 1.1, '#ff9a3a'); bottle(0.42, -0.25, 0.86, '#2f8fd0'); k.add(flat(archShape(0.3, 0.36)), '#ff8a30', { k: K.glow, at: [-0.36, 0.1, 0.345] }); k.lamp(-0.36, 0.25, 0.42, 3.2, '#ff7a30'); k.add(flat(archShape(0.24, 0.3)), '#ff9a40', { k: K.glow, at: [0.42, 0.1, 0.12] }); k.lamp(0.42, 0.22, 0.2, 2.4, '#ff7a30');
    k.add(box(0.9, 0.05, 0.3, 0.02), WOOD, { at: [0.25, 0.34, 0.52] }); for (const s of [-0.1, 0.6]) k.add(box(0.05, 0.26, 0.24, 0.01), WOOD, { at: [s, 0.2, 0.52] }); for (let i = 0; i < 3 + l; i++) k.add(ball(0.07, 1), ['#5ad0e0', '#ff7a90', '#ffc84a', '#8a7af0'][i % 4], { k: K.glass, at: [-0.08 + i * 0.15, 0.43, 0.52] }); if (l > 1) roof(k, 1.2, 0.6, 0.18, 0.75, HUES.sea, { z: 0.52, x: 0.2, spine: false });
  },
  lantern(k, l) {
    k.add(lathe([[0.5, 0], [0.46, 0.14], [0.3, 0.18]], 16), '#fff', { k: K.rainbow, s: 7 }); k.add(tube([[0, 0.1, 0], [0.05, 0.5, 0.03], [-0.03, 0.95, 0], [0, 1.25, 0]], (t) => 0.15 - t * 0.07, 12, 9), WHITE, { k: K.mosaic, s: 8 }); const n = 5 + l, c = ['#ffb04a', '#ff7d6a', '#ffd070', '#7fd6d0']; for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 0.52 + (i % 2) * 0.18, y = 1.5 + (i % 3) * 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r; k.add(tube([[0, 1.0, 0], [x * 0.4, 1.36, z * 0.4], [x, y + 0.1, z]], (t) => 0.065 - t * 0.04, 8, 6), WHITE, { k: K.mosaic, s: 9 }); k.add(cyl(0.006, 0.006, 0.16, 3), DARK, { at: [x, y + 0.02, z] }); lantern(k, x, y - 0.17, z, 1.15, c[i % 4]); } k.add(ball(0.12, 1), GOLD, { k: K.mosaic, s: 12, at: [0, 1.46, 0] });
  },
  copper(k, l) {
    base(k, 1.6, 1.4, 0.06); k.add(blob(0.72, 5, 0.18, 2), '#8fae9c', { k: K.stone, s: 3.4, at: [0, 0.32, -0.3], z: [1.15, 1, 0.8] }); for (let i = 0; i < 5; i++) k.add(blob(0.13, i, 0.2, 1), i % 2 ? '#e0743a' : '#38b59a', { at: [Math.cos(i * 1.2 + 0.3) * 0.66, 0.5 + (i % 3) * 0.16, 0.06 - (i % 2) * 0.3] }); k.add(slab(archShape(0.72, 0.8), 0.14), '#fff', { k: K.rainbow, s: 8, at: [0, 0.05, 0.22] }); k.add(flat(archShape(0.5, 0.62)), '#1c1430', { at: [0, 0.05, 0.365] }); for (const s of [-0.1, 0.1]) k.add(box(0.025, 0.02, 0.6, 0.005), '#8a5a3a', { at: [s, 0.09, 0.62] }); k.add(box(0.26, 0.16, 0.3, 0.03), WOOD, { at: [0, 0.2, 0.62] }); for (let i = 0; i < 4; i++) k.add(ball(0.065, 0), '#e8864a', { at: [-0.06 + (i % 2) * 0.12, 0.3, 0.55 + Math.floor(i / 2) * 0.12] }); lantern(k, 0.42, 0.62, 0.42); lantern(k, -0.42, 0.62, 0.42); if (l > 1) crate(k, 0.6, 0.06, 0.55);
  },
  bell(k, l) {
    base(k, 1.4, 1.4, 0.16); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(tube([[a * 0.52, 0.14, b * 0.52], [a * 0.36, 0.6, b * 0.36], [a * 0.34, 1.0, b * 0.34], [a * 0.42, 1.4, b * 0.42]], (t) => 0.1 - 0.05 * Math.sin(t * Math.PI), 10, 8), WHITE, { k: K.mosaic, s: 8 }); roof(k, 1.55, 1.5, 0.4, 1.4, HUES.sea, { spine: false, up: 0.22 }); k.add(lathe([[0.3, 0], [0.24, 0.34], [0.2, 0.6]], 12), WHITE, { at: [0, 1.62, 0] }); for (let i = 0; i < 4; i++) window_(k, Math.sin(i * TAU / 4) * 0.265, 1.86, Math.cos(i * TAU / 4) * 0.265, i * TAU / 4, 0.16, 0.24); k.add(lathe([[0.62, 0.06], [0.36, 0.14], [0.16, 0.42], [0.05, 0.8], [0, 0.86]], 16), PERS, { k: K.mosaic, s: 8, at: [0, 2.12, 0] }); k.add(ball(0.1, 1), GOLD, { at: [0, 3.0, 0] });
    k.add(lathe([[0, 0.5], [0.12, 0.48], [0.2, 0.36], [0.22, 0.12], [0.27, 0], [0.22, 0]], 14), '#3f9c86', { at: [0, 0.8, 0] }); k.add(ring(0.225, 0.02, 16, 5), GOLD, { at: [0, 0.94, 0], r: [Math.PI / 2, 0, 0] }); k.add(cyl(0.05, 0.05, 0.5, 7), WOOD, { at: [0.44, 0.95, 0], r: [0, 0, Math.PI / 2] }); lantern(k, 0.66, 1.24, 0.66); lantern(k, -0.66, 1.24, 0.66);
  },
};
function stoneLamp(k, x, y, z, s = 1) { k.in([x, y, z], 0, s, () => { k.add(cyl(0.2, 0.24, 0.1, 8), STONE, { at: [0, 0.05, 0] }); bone(k, 0, 0.08, 0, 0.5, 0.08, STONE); k.add(cyl(0.2, 0.14, 0.08, 6), STONE, { at: [0, 0.62, 0] }); k.add(box(0.2, 0.2, 0.2, 0.03), WARM, { k: K.glow, at: [0, 0.75, 0] }); k.add(lathe([[0.34, 0], [0.2, 0.09], [0.06, 0.2], [0.07, 0.27], [0, 0.32]], 6), PERS, { k: K.mosaic, s: 8, at: [0, 0.85, 0] }); k.lamp(0, 0.75, 0, 3); }); }
function salamander(k, x, y, z, s, ry) { k.in([x, y, z], ry, s, () => { k.add(tube([[-0.75, 0, 0.12], [-0.5, 0.0, -0.08], [-0.2, 0.06, 0.05], [0.12, 0.1, 0], [0.42, 0.12, 0.02]], (t) => t < 0.4 ? 0.02 + t * 0.28 : 0.13 - Math.abs(t - 0.6) * 0.05, 16, 9), '#18a0a0', { k: K.rainbow, s: 13 }); k.add(ball(0.14, 2), GOLD, { k: K.rainbow, s: 13, at: [0.5, 0.15, 0.02], z: [1.2, 0.8, 1] }); for (const a of [-1, 1]) { k.add(ball(0.035, 0), DARK, { at: [0.56, 0.23, 0.02 + a * 0.08] }); for (const b of [-0.12, 0.26]) k.add(tube([[b, 0.06, a * 0.05], [b + 0.05, 0.03, a * 0.2], [b + 0.14, -0.08, a * 0.24]], 0.035, 6, 6), JADE, { k: K.mosaic, s: 14 }); } }); }
function trunk(k, h, lean, r = 0.07) { k.add(tube([[0, -0.05, 0], [lean * 0.6, h * 0.35, 0.03], [lean * 0.2, h * 0.7, -0.03], [lean, h, 0]], (t) => r * (1.35 - t * 0.7), 8, 7), WOOD); }
export function tree(k, kind, seed = 1) {
  const R = rng(seed * 31 + 7), l = (R() - 0.5) * 0.5;
  if (kind === 'pine') { trunk(k, 1.25, l, 0.08); for (const [x, y, z, r] of [[-0.36, 0.72, 0.1, 0.34], [0.36, 0.92, -0.08, 0.32], [l, 1.32, 0, 0.42]]) k.add(blob(r, seed + y, 0.08), '#ffffff', { k: K.leaf, s: 0, at: [x + l * 0.5, y, z], z: [1.15, 0.42, 1] }); }
  else { trunk(k, 0.85, l); const s = kind === 'maple' ? 1 : 2; for (let i = 0; i < 5; i++) { const a = i / 4 * TAU + R(), q = i === 4 ? 0 : 0.32; k.add(blob(0.3 + R() * 0.12, seed + i, 0.14), i % 2 ? '#ffffff' : '#e6dada', { k: K.leaf, s, at: [l + Math.cos(a) * q, i === 4 ? 1.36 : 1.0 + R() * 0.2, Math.sin(a) * q], z: [1, 0.82, 1] }); } }
}
function persimmon(k, seed) { trunk(k, 0.7, 0.1); const R = rng(seed + 3); for (let i = 0; i < 4; i++) { const a = i / 3 * TAU, q = i === 3 ? 0 : 0.26; k.add(blob(0.33, seed + i, 0.12), '#ffffff', { k: K.leaf, s: 1, at: [0.1 + Math.cos(a) * q, i === 3 ? 1.2 : 0.92, Math.sin(a) * q] }); } for (let i = 0; i < 9; i++) { const a = R() * TAU, y = R(); k.add(ball(0.075, 0), PERS, { at: [0.1 + Math.cos(a) * 0.52, 0.78 + y * 0.42, Math.sin(a) * 0.52] }); } }

// what lies on a special plot before anything is built there
const SPOTS = {
  wood(k) { for (const [x, z, s, q] of [[-0.45, -0.3, 0.95, 1], [0.45, -0.35, 1.1, 2], [0.05, 0.4, 0.8, 3]]) k.in([x, 0, z], q, s, () => tree(k, q === 2 ? 'maple' : 'pine', q)); k.add(cyl(0.1, 0.13, 0.12, 8), '#c98b52', { at: [0.6, 0.06, 0.45] }); },
  rock(k) { for (const [x, z, r, q] of [[-0.35, -0.2, 0.5, 1], [0.4, -0.3, 0.4, 2], [0.15, 0.4, 0.3, 3], [-0.6, 0.45, 0.2, 4]]) k.add(blob(r, q, 0.2, 1), q % 2 ? '#b9aea6' : '#cfc3b4', { k: K.stone, s: 4, at: [x, r * 0.55, z] }); },
  clay(k) { k.add(lathe([[0, 0.1], [0.5, 0.12], [0.8, 0.06], [0.95, -0.02]], 18), '#d0703c'); for (let i = 0; i < 5; i++) k.add(blob(0.2 + (i % 3) * 0.07, i, 0.12, 1), i % 2 ? '#e08a50' : '#c4602f', { at: [Math.cos(i * 1.35) * 0.5, 0.16, Math.sin(i * 1.35) * 0.5] }); },
  spring(k) { k.add(cyl(0.7, 0.7, 0.03, 22), '#5fe0d6', { k: K.mosaic, s: 6, at: [0, 0.04, 0] }); for (let i = 0; i < 11; i++) k.add(blob(0.15 + (i % 3) * 0.05, i, 0.15, 1), STONE, { k: K.stone, s: 5, at: [Math.cos(i / 11 * TAU) * 0.76, 0.06, Math.sin(i / 11 * TAU) * 0.76] }); k.puff(0, 0.1, 0); k.puff(0.3, 0.1, 0.2); },
  sand(k) { k.add(blob(0.8, 3, 0.1), '#f6d88e', { at: [-0.1, -0.05, -0.1], z: [1.1, 0.42, 1] }); k.add(blob(0.5, 6, 0.1), '#ffe6a6', { at: [0.4, -0.02, 0.4], z: [1.1, 0.4, 1] }); },
  copper(k) { for (const [x, z, r, q] of [[-0.3, -0.2, 0.5, 5], [0.42, 0.1, 0.36, 6], [-0.1, 0.5, 0.26, 7]]) { k.add(blob(r, q, 0.2, 1), '#7fb3a0', { k: K.stone, s: 4, at: [x, r * 0.5, z] }); k.add(blob(r * 0.32, q, 0.2, 1), '#f07a35', { at: [x + r * 0.5, r * 0.95, z + r * 0.5] }); } },
};
// things that stand on arches
const LOADS = {
  torii(k) { for (const s of [-1, 1]) k.add(tube([[s * 0.52, 0, 0], [s * 0.47, 0.6, 0], [s * 0.42, 1.3, 0]], (t) => 0.1 - t * 0.03, 8, 8), PERS, { k: K.mosaic, s: 8 }); k.add(sheet((u, v) => [u * 0.86, 1.38 + 0.12 * u * u * Math.abs(u), v * 0.14], 12, 2, 0.14), DARK); k.add(sheet((u, v) => [u * 0.78, 1.26 + 0.1 * u * u * Math.abs(u), v * 0.11], 12, 2, 0.1), PERS, { k: K.mosaic, s: 8 }); k.add(box(1.16, 0.09, 0.1, 0.02), PERS, { at: [0, 0.98, 0] }); lantern(k, 0, 0.78, 0, 1.3); },
  stall(k) { posts(k, 0.7, 0.8, 0, 0.8, 0.04); k.add(box(0.8, 0.3, 0.7, 0.04), WOOD, { at: [0, 0.16, 0] }); roof(k, 1.15, 1.2, 0.45, 0.78, HUES.sun); lantern(k, 0.48, 0.66, 0.5); lantern(k, -0.48, 0.66, 0.5); },
  lamp(k) { stoneLamp(k, 0, 0, 0, 1.15); },
  pagoda(k) { for (let i = 0; i < 3; i++) { const s = 1 - i * 0.22, y = i * 0.56; k.add(box(0.62 * s, 0.42, 0.62 * s, 0.05), WHITE, { at: [0, y + 0.2, 0] }); for (let j = 0; j < 4; j++) window_(k, Math.sin(j * TAU / 4) * 0.315 * s, y + 0.2, Math.cos(j * TAU / 4) * 0.315 * s, j * TAU / 4, 0.2 * s, 0.24); k.add(lathe([[0.72 * s, 0.05], [0.66 * s, 0.03], [0.4 * s, 0.12], [0.22 * s, 0.24], [0.1, 0.26]], 8), i % 2 ? PERS : '#1d7fa0', { k: K.mosaic, s: 8, at: [0, y + 0.38, 0] }); } k.add(lathe([[0.06, 0], [0.04, 0.3], [0.08, 0.36], [0, 0.5]], 8), GOLD, { at: [0, 1.7, 0] }); },
  bell(k) { posts(k, 0.72, 0.6, 0, 0.95, 0.05); roof(k, 1.15, 1.05, 0.42, 0.92, HUES.sea); k.add(lathe([[0, 0.5], [0.12, 0.48], [0.2, 0.36], [0.22, 0.12], [0.27, 0], [0.22, 0]], 14), '#d98a3c', { at: [0, 0.34, 0] }); },
  roof(k) { body(k, 1.1, 0.5, 0.9, 0, WHITE); for (const s of [-0.28, 0.28]) window_(k, s, 0.28, 0.46, 0, 0.26, 0.32); roof(k, 1.8, 1.6, 0.5, 0.48, HUES.plum, { up: 0.24, spine: false }); body(k, 0.55, 0.3, 0.45, 0.8, WHITE); roof(k, 1.05, 0.95, 0.5, 1.06, HUES.plum, { up: 0.2 }); },
  crown(k) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.add(tube([[Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], [Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5], [Math.cos(a) * 0.42, 0.85, Math.sin(a) * 0.42]], (t) => 0.13 * Math.sin(Math.PI * (0.15 + t * 0.82)) + 0.01, 8, 7), i % 2 ? PINK : '#ffd3dc', { k: K.mosaic, s: 9 }); } k.add(lathe([[0.16, 0], [0.24, 0.35], [0.2, 0.75], [0.08, 1.1], [0.1, 1.2], [0, 1.4]], 12), GOLD, { k: K.mosaic, s: 9 }); k.add(ball(0.18, 1), '#ffe08a', { k: K.glow, at: [0, 1.55, 0] }); k.lamp(0, 1.55, 0, 6); },
};
const ITEMS = {
  wood(k) { k.add(cyl(0.09, 0.09, 0.34, 9), '#8a5230', { r: [0, 0, Math.PI / 2] }); for (const s of [-1, 1]) k.add(cyl(0.075, 0.075, 0.012, 9), '#f0b878', { at: [s * 0.172, 0, 0], r: [0, 0, Math.PI / 2] }); },
  stone(k) { k.add(box(0.26, 0.2, 0.22, 0.05), '#d8ccc0', { k: K.stone, s: 6 }); }, food(k) { k.add(ball(0.14, 1), '#ff6a1c', { z: [1, 0.82, 1] }); k.add(new THREE.ConeGeometry(0.09, 0.04, 4), '#3f8f3a', { at: [0, 0.115, 0] }); },
  clay(k) { k.add(blob(0.15, 2, 0.12, 1), '#d8743e'); }, tile(k) { k.add(sheet((u, v) => [u * 0.17, 0.05 * Math.cos(u * 3), v * 0.14], 8, 2, 0.05), '#1890a0', { k: K.mosaic, s: 9 }); },
  tea(k) { k.add(cyl(0.1, 0.1, 0.2, 10), '#3f9c4a', { k: K.mosaic, s: 9 }); k.add(cyl(0.105, 0.105, 0.05, 10), GOLD, { at: [0, 0.11, 0] }); }, glass(k) { k.add(ball(0.13, 1), '#4ac8e8', { k: K.glass }); k.add(cyl(0.03, 0.04, 0.05, 6), GOLD, { at: [0, 0.14, 0] }); }, copper(k) { k.add(box(0.3, 0.12, 0.16, 0.03), '#e8793a'); },
};
// people, as kokeshi dolls
const ROBE = [[PERS, GOLD], [INDIGO, PINK], [JADE, '#fff'], ['#c23c8a', GOLD], ['#f0b030', PERS], ['#7a55c0', '#ffd0dc']];
const FOLK = ROBE.map(([a, b], i) => (k) => { k.add(lathe([[0.1, 0], [0.13, 0.04], [0.12, 0.2], [0.085, 0.32], [0.05, 0.34]], 10), a); k.add(ring(0.125, 0.018, 12, 5), b, { at: [0, 0.17, 0], r: [Math.PI / 2, 0, 0] }); k.add(ball(0.03, 0), b, { at: [0, 0.1, 0.12] }); k.add(ball(0.115, 1), '#ffe3c8', { at: [0, 0.42, 0] }); k.add(ball(0.122, 1), i === 4 ? '#8a7f86' : DARK, { at: [0, 0.45, -0.02], z: [1, 0.85, 1] }); for (const s of [-1, 1]) k.add(ball(0.014, 0), DARK, { at: [s * 0.04, 0.42, 0.108] }); if (i % 3 === 1) k.add(ball(0.05, 0), DARK, { at: [0, 0.56, -0.02] }); if (i % 3 === 2) k.add(new THREE.ConeGeometry(0.17, 0.1, 10), '#e0b868', { at: [0, 0.54, 0] }); });
function cat(k, a, b) { k.add(ball(0.12, 1), a, { at: [0, 0.11, -0.03], z: [0.85, 0.95, 1.1] }); k.add(ball(0.09, 1), a, { at: [0, 0.26, 0.07] }); for (const s of [-1, 1]) { k.add(new THREE.ConeGeometry(0.035, 0.07, 4), b, { at: [s * 0.05, 0.345, 0.06] }); k.add(ball(0.012, 0), DARK, { at: [s * 0.035, 0.275, 0.152] }); k.add(ball(0.03, 0), '#fff', { at: [s * 0.05, 0.03, 0.09] }); } k.add(tube([[0, 0.06, -0.14], [0.1, 0.08, -0.22], [0.16, 0.16, -0.16]], 0.022, 8, 5), b); k.add(ball(0.05, 0), b, { at: [0.04, 0.17, -0.06] }); }
const PROPS = {
  daruma(k) { k.add(ball(0.42, 2), '#e02a20', { at: [0, 0.4, 0], z: [1, 0.96, 0.95] }); k.add(ball(0.27, 2), '#ffeedd', { at: [0, 0.46, 0.2], z: [1, 0.85, 0.75] }); for (const s of [-1, 1]) { k.add(ball(0.07, 1), '#fff', { at: [s * 0.11, 0.5, 0.37], z: [1, 1, 0.5] }); k.add(tube([[s * 0.03, 0.6, 0.36], [s * 0.12, 0.64, 0.33], [s * 0.21, 0.58, 0.27]], 0.022, 6, 5), DARK); k.add(tube([[s * 0.02, 0.38, 0.4], [s * 0.1, 0.35, 0.37], [s * 0.17, 0.39, 0.32]], 0.015, 6, 5), DARK); } k.add(ball(0.032, 0), DARK, { at: [0.11, 0.5, 0.405] }); for (const s of [-1, 0, 1]) k.add(tube([[s * 0.1, 0.1, 0.33], [s * 0.13, 0.18, 0.38], [s * 0.1, 0.24, 0.38]], 0.018, 6, 5), GOLD); },
  cat0(k) { cat(k, '#fff6ea', '#f08a3a'); }, cat1(k) { cat(k, '#3a3040', '#2a2230'); }, cat2(k) { cat(k, '#f0963f', '#d06f22'); },

  puff(k) { k.add(blob(1, 3, 0.05), '#ffffff'); },
  boat(k) { k.add(sheet((u, v) => { const w = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.6); return [u * 1.5, 0.1 + 0.32 * u * u + 0.18 * Math.abs(v), v * 0.42 * w + 0.0001 * v]; }, 14, 6, 0.24), WOOD); k.add(box(0.6, 0.4, 0.45, 0.06), WHITE, { at: [-0.35, 0.45, 0] }); roof(k, 0.95, 0.75, 0.24, 0.62, HUES.sun, { wave: 0.03 }); k.parts.slice(-1); k.add(cyl(0.035, 0.05, 2.0, 7), WOOD, { at: [0.45, 1.2, 0] }); k.add(sheet((u, v) => [0.5 + 0.22 * (1 - v * v), 1.35 + v * 0.65, u * (0.62 + 0.1 * v)], 6, 8, 0.02, (u, v) => new THREE.Color(Math.floor((v + 1) * 2.5) % 2 ? PERS : WHITE)), '#fff', { r: [0, 0, 0] }); lantern(k, 1.3, 0.72, 0, 1.2); },
};
// the temple, in four parts; a mountain of Sagrada spires with pagoda eaves
function spire(k, x, z, h, r, c, hue) { k.in([x, 0, z], 0, 1, () => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([r * (1 - Math.pow(t, 2.4)) * (1 - 0.12 * t) + 0.05, h * t]); } k.add(lathe(p, 18), WHITE, { c2: c, k: K.mosaic, s: 5 }); const n = Math.max(2, Math.round(h / 1.6)); for (let i = 1; i <= n; i++) { const t = i / (n + 1), q = r * (1 - Math.pow(t, 2.4)) * (1 - 0.12 * t) + 0.05; k.add(lathe([[q + 0.46 * (1.15 - t), 0.1], [q + 0.4 * (1.15 - t), 0.03], [q + 0.12, 0.16], [q - 0.04, 0.34]], 18), hue[i % hue.length], { k: K.mosaic, s: 7, at: [0, h * t, 0] }); for (let j = 0; j < 6; j++) { const a = (j + i * 0.5) / 6 * TAU; k.add(new THREE.CircleGeometry(0.5, 12), WARM, { k: K.glow, at: [Math.sin(a) * (q + 0.05), h * t - 0.3, Math.cos(a) * (q + 0.05)], r: [0, a, 0], z: [0.2, 0.36, 1] }); } k.lamp(0, h * t - 0.3, r, 3.4); } k.add(lathe([[0.1, 0], [0.24, 0.2], [0.12, 0.42], [0.18, 0.55], [0, 0.95]], 10), GOLD, { k: K.rainbow, s: 8, at: [0, h - 0.05, 0] }); }); }
const TEMPLE = {
  t1(k) { k.add(box(9.4, 0.5, 5.4, 0.2), STONE, { k: K.rainbow, s: 4, at: [0, 0.25, -5.4] }); for (let i = 0; i < 7; i++) { k.add(slab(archShape(1.0, 1.5), 0.3), WHITE, { k: K.mosaic, s: 5, at: [-3.9 + i * 1.3, 0.5, -2.95] }); k.add(flat(archShape(0.66, 1.1)), WARM, { k: K.glow, at: [-3.9 + i * 1.3, 0.5, -2.64] }); k.lamp(-3.9 + i * 1.3, 1, -2.5, 3); } k.add(box(9.2, 1.7, 4.8, 0.3), WHITE, { at: [0, 1.2, -5.5] }); for (const s of [-1, 1]) stoneLamp(k, s * 4.9, 0, -2.4, 1.3); },
  t2(k) { k.in([0, 2, -5.6], 0, 1, () => { body(k, 7.6, 2.2, 4.0, 0, WHITE, 0.03); for (let i = 0; i < 5; i++) { window_(k, -2.8 + i * 1.4, 1.2, 2.03, 0, 0.8, 1.3, ['#ff8a5c', '#ffc25e', '#7fd6d0', '#ffc25e', '#ff8a5c'][i], INDIGO); k.lamp(-2.8 + i * 1.4, 1.2, 2.2, 3.4); } roof(k, 9.6, 5.8, 1.7, 2.1, ['#0d7f86', '#2456b8', '#c23c8a', '#f2571f', '#ffab2e'], { up: 0.5, wave: 0.22, scale: 2.6 }); }); },
  t3(k) { const h = [HUES.sun, HUES.sea, HUES.plum, HUES.moss]; [[-4.2, -3.9, 7.2], [4.2, -3.9, 7.2], [-3.4, -7.9, 8.6], [3.4, -7.9, 8.6]].forEach(([x, z, y], i) => spire(k, x, z, y, 0.95, ['#ffb48a', '#8fd0d8', '#d8a8e0', '#bfe08a'][i], h[i])); },
  t4(k) { spire(k, 0, -6, 14, 1.7, '#ffd070', [PERS, '#1d7fa0', '#e0356a', GOLD, JADE]); k.add(ball(0.5, 2), '#fff0b0', { k: K.glow, at: [0, 15.2, -6] }); k.lamp(0, 15.2, -6, 16); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(new THREE.ConeGeometry(0.09, 0.9, 5), GOLD, { at: [Math.sin(a) * 0.9, 15.2 + Math.cos(a) * 0.9, -6], r: [0, 0, -a] }); } },
};
const cache = {};
const make = (key, fn) => cache[key] ||= (() => { const k = new Kit(); fn(k); return k.done(); })();
export const building = (t, l = 1) => make('b' + t + l, (k) => MAKE[t](k, l));
export const spot = (n) => make('s' + n, SPOTS[n]);
export const load = (n) => make('l' + n, LOADS[n]);
export const item = (n) => make('i' + n, ITEMS[n]);
export const folk = (i) => make('f' + i, FOLK[i % FOLK.length]);
export const prop = (n) => make('p' + n, PROPS[n]);
export const templePart = (n) => make('t' + n, TEMPLE[n]);
export const treeOf = (kind, seed) => make('tr' + kind + seed, (k) => tree(k, kind, seed));
export const FOLKS = FOLK.length;
