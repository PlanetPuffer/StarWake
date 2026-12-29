// How smooth a boss's coming and its attacks are: `node tests/tools/bossframes.mjs [barge,organ]` opens the built game in a headless
// Chrome on the real GPU (1728x1000 at ratio 2), with its own loop running, has each boss warned of as a wave does (its hull built on
// the way) and then met, and prints every frame that came late (over --late ms, 25) with the seconds since it came and what the boss
// had just done. Each in a page of its own, so all of it is seen for the first time. For a new boss, or a new attack of one.
//
//   --seconds N   how long each is watched (default 30)      --late N   list frames over this many ms (default 25)      --quality high,low
//   --keep 'code' run every frame once it is there, of `boss`, your flight `f` and the vector's class `V`: to keep you where an attack comes
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, openPage, toDock } from './gamepage.mjs';

const args = process.argv.slice(2), given = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args.splice(i, 2)[1]; };
const seconds = Number(given('seconds', 30)), late = Number(given('late', 25)), qualities = given('quality', 'high').split(','), keep = given('keep', ''), roles = (args[0] ?? 'barge').split(',');
const file = builtPage(), browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  for (const quality of qualities) for (const role of roles) {
    const tab = await openPage(browser, file, { size: [1728, 1000], ratio: 2, passes: true });
    await toDock(tab);
    const log = await tab.evaluate(async ({ role, seconds, quality, keep }) => {
      const sw = window.starwake, wait = (s) => new Promise((done) => { setTimeout(done, s * 1000); });
      if (sw.gfx.quality !== quality) sw.gfx.setQuality(quality);
      document.querySelector('.dock-launch').click();
      sw.settleJump();
      const { sim } = sw;
      sim.invincible = true;
      await wait(6);
      const frames = [], did = [], start = performance.now();
      let on = true, last = start, told = [];
      const each = keep && new Function('boss', 'f', 'V', keep);
      const tick = (now) => { if (each && sim.boss) each(sim.boss, sim.player.flight, sim.player.flight.position.constructor); frames.push([(now - start) / 1000, now - last]); last = now; if (on) requestAnimationFrame(tick); };
      const drain = sim.drainEvents.bind(sim);
      sim.drainEvents = () => { const evs = [...told, ...drain()]; told = []; for (const e of evs) if (e.type === role || e.type === 'bossWarning' || e.type === 'bossArrive') did.push([(performance.now() - start) / 1000, `${e.type} ${e.what ?? ''}`.trim()]); return evs; };
      requestAnimationFrame(tick);
      sim.sector.boss = role;
      told = [{ type: 'bossWarning', role, side: null }];
      await wait(4);
      const f = sim.player.flight, V = f.position.constructor;
      did.push([(performance.now() - start) / 1000, 'comes']);
      sim.spawnBoss(new V(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(900).add(f.position), role);
      await wait(seconds);
      on = false;
      return { frames, did };
    }, { role, seconds, quality, keep });
    const lost = log.frames.slice(1).filter(([, gap]) => gap > late);
    console.log(`${role} on ${quality}: ${log.frames.length} frames, ${lost.length} late; it did ${[...new Set(log.did.map(([, w]) => w))].join(', ')}`);
    for (const [at, gap] of lost) console.log(`  ${gap.toFixed(0).padStart(4)} ms at ${at.toFixed(2)} s${log.did.filter(([t]) => t <= at + 0.02 && t > at - 0.6).map(([t, w]) => `  ${w} (${t.toFixed(2)})`).join('')}`);
    await tab.context().close();
  }
} finally { await browser.close(); }
