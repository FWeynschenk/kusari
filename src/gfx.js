// Renderer, the one material everything shares, sea, sky, light through the day, seasons.
import * as THREE from 'three';
import { islets } from './layout.js';
import { lerp, clamp, smooth, rng } from './util.js';

// Broken tiles, once, as a repeating texture: random, offset to the tile's middle (x, y), distance to the joint
const CELLS = 16;
function shards(size = 512) {
  const R = rng(11), c = [], n = CELLS, d = new Uint8Array(size * size * 4); for (let i = 0; i < n * n; i++) c.push([0.12 + R() * 0.76, 0.12 + R() * 0.76, R()]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * n, v = y / size * n, cu = Math.floor(u), cv = Math.floor(v); let a = 9, b = 9, bx = 0, by = 0, br = 0; const pts = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = c[((cv + j + n) % n) * n + (cu + i + n) % n], dx = cu + i + q[0] - u, dy = cv + j + q[1] - v, e = dx * dx + dy * dy; pts.push([dx, dy]); if (e < a) { a = e; bx = dx; by = dy; br = q[2]; } }
    for (const [px, py] of pts) { const ex = px - bx, ey = py - by, l = Math.hypot(ex, ey); if (l > 1e-4) b = Math.min(b, ((px + bx) * ex + (py + by) * ey) / 2 / l); }
    const o = (y * size + x) * 4; d[o] = br * 255; d[o + 1] = clamp(bx / 3 + 0.5) * 255; d[o + 2] = clamp(by / 3 + 0.5) * 255; d[o + 3] = clamp(b * 2) * 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// how far the coast of each island is, per direction: one row per island
function coast() {
  const W = 256, d = new Uint8Array(W * 8 * 4); islets.forEach((s, j) => { for (let i = 0; i < W; i++) d[(j * W + i) * 4] = s.levels[0].r((i + 0.5) / W * Math.PI * 2) / 16 * 255; });
  const t = new THREE.DataTexture(d, W, 8); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export const U = {
  tCoast: { value: null },
  tVor: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.7, 0.4) }, uSunC: { value: new THREE.Color() },
  uFol: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, uFog: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uIs: { value: islets.map(s => new THREE.Vector3(s.x, s.z, s.max)) }, uFar: { value: 1 },
};
// kinds of surface, in attribute aK.x; aK.y is the scale (tiles, scales) or the sort (foliage)
export const K = { plain: 0, mosaic: 1, leaf: 2, glow: 3, scale: 4, stone: 5, grass: 6, rainbow: 7, glass: 8 };
const common = `uniform sampler2D tVor; uniform float uTime,uNight,uSnow; uniform vec3 uSun,uSunC; uniform vec3 uFol[4]; varying vec2 vK,vU; varying vec3 vOP,vON,vWN,vWP;
vec3 pal(float r){ return r<.2?vec3(.95,.2,.04):r<.4?vec3(1.,.55,.06):r<.5?vec3(.03,.17,.6):r<.62?vec3(.02,.42,.38):r<.74?vec3(.97,.34,.42):r<.92?vec3(1.,.93,.78):vec3(.2,.56,.86); }`;
export function material(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = (s) => {
    for (const k of ['tVor', 'uTime', 'uNight', 'uSnow', 'uSun', 'uSunC', 'uFol']) s.uniforms[k] = U[k]; s.uniforms.uHot = m.userData.hot || { value: new THREE.Vector4(0, 0, 0, 0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aK; varying vec2 vK,vU; varying vec3 vOP,vON,vWN,vWP; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvK=aK; vU=uv; vOP=position; vON=normal;
        mat4 toW=modelMatrix;
        #ifdef USE_INSTANCING
          toW=modelMatrix*instanceMatrix;
        #endif
        vec4 wp0=toW*vec4(position,1.); vWN=normalize(mat3(toW)*normal);
        if(abs(aK.x-2.)<.1){ float sw=sin(uTime*1.3+wp0.x*.6+wp0.z*.5)+.5*sin(uTime*2.9+wp0.x*1.7); transformed.xz+=sw*.018*max(0.,position.y); }
        vWP=wp0.xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${common}\nuniform vec4 uHot;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kd=floor(vK.x+.5); vec3 gl=vec3(0.); vec3 V=normalize(cameraPosition-vWP), WN=normalize(vWN); vec3 an=abs(vON); vec2 tq=an.y>an.x&&an.y>an.z?vOP.xz:an.x>an.z?vOP.zy:vOP.xy; vec3 base=diffuseColor.rgb;
        if(kd==1.||kd==7.){ vec4 t=texture2D(tVor,tq*vK.y/${CELLS}.); float r2=fract(t.r*37.7);
          if(kd==7.) base=mix(base,pal(t.r),.88); else base*=.72+.5*t.r; base=mix(base,base.gbr,(r2-.5)*.12);
          vec3 tn=normalize(WN+(vec3(r2,fract(t.r*91.3),fract(t.r*13.1))-.5)*.55); float sp=pow(max(dot(reflect(-uSun,tn),V),0.),26.); gl+=uSunC*sp*.5;
          base=mix(vec3(.9,.84,.72)*(kd==7.?.95:1.)*mix(vec3(1.),diffuseColor.rgb,.45),base,smoothstep(.05,.15,t.a)); }
        else if(kd==2.){ int f=int(vK.y+.5); base=(f==0?uFol[0]:f==1?uFol[1]:f==2?uFol[2]:uFol[3])*base*(.82+.36*texture2D(tVor,tq*.09).r); gl+=base*pow(1.-max(dot(WN,V),0.),2.)*.16*(1.-uNight*.7); }
        else if(kd==3.){ vec3 day=mix(vec3(.98,.93,.8),base,.35); gl+=base*mix(.12,1.15,uNight); base=mix(day,base*.35,uNight); }
        else if(kd==4.){ vec2 q=vU*vK.y; float row=floor(q.y); q.x+=mod(row,2.)*.5; vec2 f=vec2(fract(q.x)-.5,fract(q.y)); float id=fract(sin(dot(vec2(floor(q.x),row),vec2(12.99,78.2)))*43758.5), e=length(vec2(f.x*1.05,max(0.,f.y-.45)))-.5;
          base=mix(base,base.brg,(id-.5)*.22)*(.74+.5*id)*(.72+.38*f.y); base=mix(base*.42,base,smoothstep(.06,-.04,e)); vec3 tn=normalize(WN+vec3(id-.5,0.,fract(id*31.)-.5)*.4); gl+=uSunC*pow(max(dot(reflect(-uSun,tn),V),0.),22.)*.42; }
        else if(kd==5.){ vec4 t=texture2D(tVor,tq*vK.y/${CELLS}.); base*=.82+.3*t.r; base*=.8+.2*smoothstep(.02,.16,t.a); }
        else if(kd==6.){ vec4 t=texture2D(tVor,vWP.xz*.14); vec4 t2=texture2D(tVor,vWP.xz*.5+.3); base*=uFol[3]*(.86+.2*t.r+.1*t2.r); float fl=step(.965,t2.r)*smoothstep(.55,.8,t2.a)*(1.-uSnow); base=mix(base,mix(vec3(1.,.82,.86),vec3(1.,.75,.2),step(.98,t2.r)),fl*.9); }
        else if(kd==8.){ gl+=base*(.25+.5*uNight)+uSunC*pow(max(dot(reflect(-uSun,WN),V),0.),40.); }
        float sn=uSnow*smoothstep(.45,.8,WN.y+(texture2D(tVor,vWP.xz*.21).r-.5)*.4)*(kd==3.||kd==8.?0.:kd==6.?.86:.92); base=mix(base,vec3(.93,.96,1.),sn); gl*=1.-sn*.7;
        base=mix(base,uHot.rgb,uHot.a);
        diffuseColor.rgb=base;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gl;`);
  };
  m.customProgramCacheKey = () => 'uber'; return m;
}
// a copy that can be tinted (ghosts, stressed stones)
export function tinted(opts) { const m = material(opts); m.userData.hot = { value: new THREE.Vector4(0, 0, 0, 0) }; m.hot = m.userData.hot.value; return m; }

const DAY = [ // time, sun colour, sun strength, sky light, ground light, strength, top, horizon, night
  [0.00, '#ffd9a8', 2.7, '#cfe6ff', '#c58a86', 1.75, '#58b7d8', '#ffe2c0', 0],
  [0.22, '#fff1d6', 3.0, '#d4ecff', '#b99a8c', 1.8, '#3aa3d6', '#d9f0ea', 0],
  [0.50, '#ffc27a', 3.0, '#ffd9cf', '#a77fa0', 1.7, '#4a9fc4', '#ffd38f', 0.08],
  [0.64, '#ff8450', 2.5, '#ffb9b0', '#7f63a5', 1.6, '#5a62b0', '#ff9a68', 0.6],
  [0.74, '#8fa0ff', 1.25, '#8593e6', '#4d4a8c', 1.75, '#1a2260', '#7b5fa8', 1],
  [0.90, '#93aaff', 1.2, '#8796ea', '#4d4a8c', 1.75, '#18205c', '#5a5aa6', 1],
  [1.00, '#ffd9a8', 2.7, '#cfe6ff', '#c58a86', 1.75, '#58b7d8', '#ffe2c0', 0],
];
const FOL = [ // spring, summer, autumn, winter: pine, maple, blossom, grass
  ['#2f7d5b', '#9ccb4e', '#ffa3bd', '#8cc05a'], ['#1f7a57', '#4fae4a', '#7cc25a', '#6db44e'], ['#2c7358', '#f0502a', '#f2a03a', '#b9b04a'], ['#2f6f63', '#b06a4c', '#caa58e', '#a9ad72'],
].map(a => a.map(c => new THREE.Color(c)));
const A = new THREE.Color(), B = new THREE.Color();

export class Gfx {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false;
    U.tVor.value = shards(); U.tCoast.value = coast(); this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xffffff, 60, 170); this.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 420);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.7); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.mat = material(); this.dpr = Math.min(window.devicePixelRatio || 1, 2); this.q = 1; this.ft = 16; this.slow = 0; this.sea(); this.sky(); this.halos(); this.setTime(0.1, 0);
  }
  sea() {
    const g = new THREE.PlaneGeometry(700, 700); g.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, vertexShader: `varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `uniform sampler2D tVor,tCoast; uniform float uTime,uNight,uFar; uniform vec3 uIs[6],uSun,uSunC,uFog; varying vec3 vP;
      void main(){ vec2 p=vP.xz; vec2 dr=vec2(sin(uTime*.35+p.y*.25),cos(uTime*.3+p.x*.22))*.14; float sc=1.3; vec4 t=texture2D(tVor,(p+dr)*sc/${CELLS}.);
        vec2 c=p+((t.yz-.5)*3.)/sc; float r2=fract(t.r*37.7), r3=fract(t.r*91.3);
        float d=1e3; for(int i=0;i<6;i++){ vec2 q=c-uIs[i].xy; float l=length(q); if(l<uIs[i].z+6.) d=min(d,l-16.*textureLod(tCoast,vec2(atan(q.y,q.x)/6.283185,(float(i)+.5)/8.),0.).r); }
        float w=sin(c.x*.42+uTime*.45+sin(c.y*.23)*1.6)+sin(c.y*.5-uTime*.38+sin(c.x*.19)*1.5);
        vec3 deep=vec3(.012,.085,.27), mid=vec3(.0,.27,.42), lite=vec3(.03,.52,.54), foam=vec3(.93,.95,.88);
        vec3 col=mix(deep,mid,smoothstep(-1.4,.5,w+(t.r-.5)*1.5)); col=mix(col,lite,smoothstep(.7,1.9,w+(r2-.5)*1.3));
        col=mix(col,vec3(.08,.66,.6),smoothstep(5.,.4,d+(t.r-.5)*3.)*.85);
        float f=sin(d*2.1-uTime*.9+r3*1.2); float fo=smoothstep(2.6,.2,d+(r2-.5)*1.4)*step(.25,f+(t.r-.5)); fo=max(fo,step(d,.35+r3*.5)); col=mix(col,foam,clamp(fo,0.,1.)*.92);
        col=mix(col,vec3(.95,.72,.25),step(.985,t.r)*.8); col=mix(col,foam,step(.95,r2)*step(1.2,w)*.8);
        col*=.8+.4*r3; vec3 V=normalize(cameraPosition-vP), n=normalize(vec3((t.r-.5)*.42+sin(uTime*.7+r2*30.)*.1,1.,(r2-.5)*.42+cos(uTime*.8+r3*30.)*.1));
        float sp=pow(max(dot(reflect(-uSun,n),V),0.),60.); float fr=pow(1.-max(dot(n,V),0.),3.);
        col*=mix(1.,.34,uNight); col=mix(col,uFog,fr*.35); col+=uSunC*sp*.75;
        float far=length(cameraPosition-vP); col=mix(mix(col*.45,vec3(.02,.12,.2),.4),col,mix(smoothstep(.03,.13,t.a),.82,smoothstep(40.,110.,far)));
        col=mix(col,uFog,smoothstep(70.,360.,far)*.8); gl_FragColor=vec4(col,1.); 
        #include <colorspace_fragment>
      }` })); this.water.position.y = 0; this.scene.add(this.water);
  }
  sky() {
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uDisc: this.disc = { value: new THREE.Vector3(0, 0.3, -1).normalize() } }, vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p.xyww; }`,
      fragmentShader: `uniform sampler2D tVor; uniform float uTime,uNight; uniform vec3 uFog,uTop,uDisc,uSunC; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec3 c=mix(uFog,uTop,smoothstep(0.,.75,h));
        vec3 x=normalize(cross(vec3(0,1,0),uDisc)), y=cross(uDisc,x); vec2 q=vec2(dot(d,x),dot(d,y)); if(dot(d,uDisc)>0.){ vec4 t=texture2D(tVor,q*4.4); vec2 m=(q+(t.yz-.5)*3./(4.4*${CELLS}.))*1.75; float r=length(m), a=atan(m.y,m.x);
          float e=smoothstep(.04,.14,t.a); vec3 s=r<.055?vec3(1.,.93,.72):r<.1?vec3(1.,.72,.2):r<.15?vec3(.96,.4,.12):vec3(1.,.8,.45); s=mix(s,vec3(.92,.94,1.),uNight*.85); s*=.85+.3*t.r;
          float ray=.15+.075*step(0.,sin(a*12.))+.05*step(.6,sin(a*24.)); float in_=step(r,ray); c=mix(c,mix(c,s,e),in_*mix(.95,.75,uNight)*(r<.15?1.:.65)); c+=uSunC*exp(-r*7.)*.16*(1.-uNight*.6); }
        if(uNight>.2){ vec2 g=vec2(atan(d.z,d.x)*3.,d.y*5.); vec4 t=texture2D(tVor,g*.4); float st=step(.86,t.r)*smoothstep(.75,.95,t.a)*(.6+.4*sin(uTime*2.+t.r*200.)); c+=vec3(1.,.95,.8)*st*uNight*smoothstep(.05,.3,h); }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -1; this.scene.add(this.dome);
  }
  // soft light around lanterns, as points
  halos() {
    const N = 600; this.hg = new THREE.BufferGeometry(); this.hp = new Float32Array(N * 3); this.hc = new Float32Array(N * 4); this.hg.setAttribute('position', new THREE.BufferAttribute(this.hp, 3)); this.hg.setAttribute('aC', new THREE.BufferAttribute(this.hc, 4)); this.hg.setDrawRange(0, 0); this.uScale = { value: 1 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uScale: this.uScale }, vertexShader: `attribute vec4 aC; varying vec3 vC; uniform float uNight,uTime,uScale; void main(){ float f=.92+.08*sin(uTime*3.+position.x*9.); vC=aC.rgb*uNight*f; vec4 p=modelViewMatrix*vec4(position,1.); p.z+=.3; gl_Position=projectionMatrix*p; gl_PointSize=uNight<.02?0.:aC.w*uScale/-p.z; }`,
      fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-d); gl_FragColor=vec4(vC*(a*a*.24),1.); }` });
    this.halo = new THREE.Points(this.hg, m); this.halo.frustumCulled = false; this.scene.add(this.halo);
  }
  setHalos(list) { const n = Math.min(600, list.length); for (let i = 0; i < n; i++) { const l = list[i]; A.set(l.c || '#ffb35a'); this.hp.set([l.x, l.y, l.z], i * 3); this.hc.set([A.r, A.g, A.b, l.s || 3], i * 4); } this.hg.setDrawRange(0, n); this.hg.attributes.position.needsUpdate = this.hg.attributes.aC.needsUpdate = true; }
  // t: time of day 0..1, y: season 0..4, continuous
  setTime(t, y) {
    let i = 0; while (i < DAY.length - 2 && t >= DAY[i + 1][0]) i++; const a = DAY[i], b = DAY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0])), mix = (o, j) => o.set(a[j]).lerp(B.set(b[j]), k);
    mix(this.sun.color, 1); this.sun.intensity = lerp(a[2], b[2], k); mix(this.hemi.color, 3); mix(this.hemi.groundColor, 4); this.hemi.intensity = lerp(a[5], b[5], k); mix(U.uTop.value, 6); mix(U.uFog.value, 7); this.scene.fog.color.copy(U.uFog.value); U.uNight.value = lerp(a[8], b[8], k);
    const n = U.uNight.value, az = 0.5 + Math.sin(t * 6.28) * 0.75, el = lerp(0.95, 0.55, smooth(0.3, 0.64, t)) + (t > 0.7 ? 0.25 : 0); U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); U.uSunC.value.copy(this.sun.color).multiplyScalar(lerp(1, 0.4, n));
    const s = Math.floor(y) % 4, e = smooth(0.82, 1, y % 1); for (let j = 0; j < 4; j++) U.uFol.value[j].copy(FOL[s][j]).lerp(FOL[(s + 1) % 4][j], e); U.uSnow.value = s === 3 ? 1 - e : s === 2 ? e : 0;
  }
  size(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(this.dpr * this.q); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.uScale.value = h * this.dpr * this.q / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }
  // keep it smooth: lower the resolution when frames are late, then the shadows
  pace(ms) { this.ft = lerp(this.ft, ms, 0.05); if (this.ft > 24) this.slow++; else this.slow = Math.max(0, this.slow - 2); if (this.slow > 90) { this.slow = 0; this.ft = 16; if (this.q > 0.55) { this.q *= 0.82; this.size(this.w, this.h); } else if (this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } } }
  // shadows are redrawn every frame up close, less often from far away or on a slow device
  shadowAt(p, half) { const every = this.q < 0.7 ? 3 : half > 24 || this.q < 1 ? 2 : 1; this.n = (this.n || 0) + 1; if (this.n % every) return; this.r.shadowMap.needsUpdate = true; const c = this.sun.shadow.camera; if (Math.abs(c.right - half) > 0.5) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 5; c.far = 160; c.updateProjectionMatrix(); } const g = half / 60; this.sun.target.position.set(Math.round(p.x / g) * g, 0, Math.round(p.z / g) * g); this.sun.position.copy(this.sun.target.position).addScaledVector(U.uSun.value, 80); }
  render() { this.r.render(this.scene, this.cam); }
}
