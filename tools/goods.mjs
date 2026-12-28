// node tools/goods.mjs outdir: every workshop on every plot, eight rounds of goods. None may leave its yard, and few may be hidden, from four sides.
import { open } from './shot.mjs';
const { p, close } = await open('?dev', 390, 844, { isMobile: true, hasTouch: true });
await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 60000 }); await p.tap('#bStart');
const r = await p.evaluate(() => { G.fast = 1; const S = G.town, ord = ['b1','b2','b3','b4']; S.on = (e,x)=>{}; S.step = 28;
 ord.forEach((id,i)=>{ S.done[id]={ns:[],bags:[],n:12,c:G.works[id].spans.map(([a,b])=>[[a,0],[(a+b)/2,4],[b,0]])}; G.addArch(id,S.done[id]); G.world.reveal(i+1,true); });
 const by={wood:'wood',rock:'stone',clay:'clay',sand:'glass',copper:'copper',spring:'bath'}, mix=['orchard','tea','kiln','home','orchard','garden']; let k=0;
 for(const q of G.plots){ if(!S.reach(q.s)) continue; S.b.push({id:S.id++,t:q.spot?by[q.spot]:mix[k++%mix.length],p:q.i,lv:2,yard:0,k:0,fed:true}); }
 for(const x in S.res){S.res[x]=60;S.seen[x]=1;} S.count(); G.sync(); 
 const step=(n)=>{ for(let i=0;i<n;i++) G.goods.step(0.05,()=>({x:0,y:0,z:0})); }; G.rig.to=null; Object.assign(G.rig,{d:40}); G.tick(0.01); let made=0; for(let j=0;j<8;j++){ for(const b of S.b) if(['wood','stone','clay','glass','copper','orchard','tea','kiln'].includes(b.t)){ b.yard++; G.goods.make(b); made++; } step(30); }
 step(60); const hidden=[]; for (const az of [0.35, 1.9, 3.5, 5]) { G.rig.az=az; G.tick(0.01); step(120); hidden.push(G.goods.items.filter(i=>{ const t=i.b.translation(); return G.goods.hidden(t.x,t.y+0.05,t.z); }).length); }
 let out=0,low=0,other=0; const near=S.b.map(b=>G.plots[b.p]); for(const i of G.goods.items){ const t=i.b.translation(), d=Math.hypot(t.x-i.p.x,t.z-i.p.z); if(d>1.45) out++; if(t.y<i.p.y-0.1) low++; if(near.some(q=>q!==i.p&&Math.hypot(t.x-q.x,t.z-q.z)<0.98)) other++; }
 G.rig.az=0.35; G.rig.to=null; Object.assign(G.rig,{d:30}); G.rig.c.set(0,1.5,0); for(let i=0;i<20;i++)G.tick(0.05); G.fast=0; G.tick(0.001); return {made,left:G.goods.items.length,out,low,other,hidden}; });
console.log(r); const bad = r.left !== r.made || r.out || r.low || r.other || r.hidden.some(n => n > r.made * 0.1); await p.waitForTimeout(600); await p.screenshot({path:process.argv[2]+'/goods.png'}); await close(); console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);
