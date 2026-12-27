// node tools/play.mjs outdir: a phone player from the first tap
import { open } from './shot.mjs'; const out = process.argv[2] || '.', { p, close } = await open('?dev', 390, 844, { deviceScaleFactor: 1, hasTouch: true, isMobile: true });
await p.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 60000 }); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/1.png' });
await p.tap('#bStart'); await p.waitForTimeout(2500); await p.screenshot({ path: out + '/2.png' }); await p.tap('#goal'); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/3.png' }); await p.tap('#plYes'); await p.waitForTimeout(1500);
await p.evaluate(() => { for (let i = 0; i < 160; i++) G.tick(0.1); }); await p.waitForTimeout(500); await p.screenshot({ path: out + '/4.png' }); await close();
