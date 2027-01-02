// How smooth the jump between sectors is: `node tests/tools/jumpframes.mjs` opens the built game in a headless Chrome on
// the real GPU (1728x1000 at ratio 2), flies through the gate and picks a card in several sectors with the game's own loop
// running, and prints the frames that came late: how long, when, and what the jump was drawing (its phase, see
// src/render/jump.js; a build from before it has none).
//
//   --jumps N            jumps in one page, the first of a session told apart (default 8)     --from N   the first's sector (default 3)
//   --quality high,low   the qualities (default high)          --html a=x.html,b=y.html   compare builds (each a dist/starwake.html)
//   --size WxH --ratio N the window (default 1728x1000 at 2)   --late N   list frames over this many ms (default 25)
//   --launch             the launch from the dock instead, once a browser, --jumps times: hands off from the strip to the first sector, then a
//                        low turn over the city, then with Boost held on the strip; --way Boost for that one alone
//   --card raid          only jumps by a card whose words or label hold this (raid, battle, nebula, planet, a boss by name…): the sector flown from goes up until one comes
//   --ground             from a planet's ground, a biome further each jump, instead of from space
//   --descent gas,ice    the way down through the atmosphere of a planet sector instead, to each of these grounds in turn, the first of a page told apart;
//                        `there at`: when the ground took the place of the sector left, under the clouds (full cover begins at 600)
//   --up                 with --descent, the way up out of each ground again too, to the boss in orbit, `there at` when space took the place of the ground
//   --cairn              the way up from your base's ground and down to it again in an attack fought in both places (src/sim/baseboth.js), --jumps of them in turn
//   --begin ground|space  that attack come to in a run, by its card and the build map, begun there: the jump into it, then the ways over; `alone`: the jump into one on the ground alone, to set beside it
//   --wreck              every plain space sector jumped to (no planet, raid, battle or duel) has a dead ship adrift (see src/sim/deadship.js), then the same jumps without
//   --rogue              every plain space sector jumped to is the rogues' space (gen/roguespace.js), then the same jumps without
//   --why                under each late frame, what the page's code was at: each function that held it for 3 ms or more, its callers first, and
//                        the garbage collector; from a build with its functions' names in it (or --html's), so not for the figures themselves
//   --visit              visits to your base between two sectors, --jumps of them, every other with Boost held: from the click to down on the strip,
//                        then something bought, and from Take off to the choices again; and after each a card picked, an ordinary jump, to set beside it
//   --trap               jumps a Snare takes (see src/sim/snare.js): the card into the trap, then out through its gate
//
// A frame's length is the gap between two animation frames as the browser gave them. Headless Chrome runs at 60 a second,
// so a frame on time reads 16.7 and one that missed reads 33 or more; `busy` is what the page's own code took of it. One
// marked `lit` had only the jump's whole light, or the cloud's, on screen, where nothing moves: it is not seen, and not counted as lost.
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SEED, builtPage, launch, namedPage, openPage, roguePage, toDock, wreckedPage } from './gamepage.mjs';
import { snareAhead, throughGate } from './snarepage.mjs';
import { planSector } from '../../src/gen/scene.js';

function options(argv) {
  const o = { jumps: 8, from: 3, quality: ['high'], html: null, size: [1728, 1000], ratio: 2, late: 25, launch: false, visit: false, card: '', ground: false, trap: false, wreck: false, rogue: false, way: '', why: false, cairn: false, begin: '', descent: [], up: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
    if (flag === '--jumps') o.jumps = Number(value());
    else if (flag === '--from') o.from = Number(value());
    else if (flag === '--quality') o.quality = value().split(',');
    else if (flag === '--html') o.html = value().split(',').map((s) => s.split('='));
    else if (flag === '--size') o.size = value().split('x').map(Number);
    else if (flag === '--ratio') o.ratio = Number(value());
    else if (flag === '--late') o.late = Number(value());
    else if (flag === '--launch') o.launch = true;
    else if (flag === '--visit') o.visit = true;
    else if (flag === '--cairn') o.cairn = true;
    else if (flag === '--begin') [o.cairn, o.begin] = [true, value()];
    else if (flag === '--ground') o.ground = true;
    else if (flag === '--trap') o.trap = true;
    else if (flag === '--wreck') o.wreck = true;
    else if (flag === '--rogue') o.rogue = true;
    else if (flag === '--why') o.why = true;
    else if (flag === '--card') o.card = value().toLowerCase();
    else if (flag === '--way') o.way = value();
    else if (flag === '--descent') o.descent = value().split(',');
    else if (flag === '--up') o.up = true;
    else throw new Error(`unknown option ${flag}`);
  }
  return o;
}

const DESCENTS = 9; // the sector `--descent` goes down in
/** The first sector seed from `from` whose planet sector goes down to `biome`. */
function seedDownTo(biome, from) {
  for (let seed = from; seed < from + 4000; seed++) {
    const plan = planSector(seed, null, { descent: true, sector: DESCENTS });
    if (plan.planets[plan.descent].type === biome) return seed;
  }
  throw new Error(`no sector goes down to ${biome}`);
}

/** Page code: every animation frame logged from now on, before the game's own work in it: `[its time, what the page's code took in the last, the jump's phase, the mode, the light on screen]`. */
const RECORD = `(() => {
  const log = window.__frames = [], ask = window.requestAnimationFrame.bind(window);
  let busy = 0;
  window.requestAnimationFrame = (fn) => ask((now) => { const t = performance.now(); fn(now); busy += performance.now() - t; });
  const tick = (now) => { log.push([now, busy, window.starwake?.jump?.phase ?? window.starwake?.takeoff?.phase ?? null, window.starwake?.mode, window.starwake?.takeoff?.wash === 1 ? 1 : window.starwake?.jump?.look.light]); busy = 0; ask(tick); };
  ask(tick);
})()`;

const taken = (tab) => tab.evaluate(() => window.__frames.splice(0));

/** The frames of a log: when, in ms since `zero`; how long, the wait for the next; how busy; the phase; and whether only the light was on screen. */
const lengths = (log, zero) => log.slice(0, -1).map(([now], i) => ({ at: now - zero, ms: log[i + 1][0] - now, busy: log[i + 1][1], phase: log[i + 1][2] ?? log[i + 1][3], lit: log[i][4] === 1 }));

function report(label, frames, late) {
  const slow = frames.filter((f) => f.ms > late), seen = frames.filter((f) => !f.lit);
  const worst = Math.max(...seen.map((f) => f.ms)), lost = slow.filter((f) => !f.lit).reduce((n, f) => n + Math.round(f.ms / (1000 / 60)) - 1, 0);
  console.log(`${label.padEnd(26)} worst ${worst.toFixed(0).padStart(4)} ms, ${String(lost).padStart(2)} frames lost  ${slow.map((f) => `${f.ms.toFixed(0)}@${f.at.toFixed(0)}(${f.phase}, busy ${f.busy.toFixed(0)}${f.lit ? ', lit' : ''})`).join('  ')}`);
}

/** Everything the page's code does from here, sampled: call what it gives back to stop, for `heldBy(from, to)`, what held those ms of the page's clock. */
async function profile(tab) {
  const cdp = await tab.context().newCDPSession(tab);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  const mark = await tab.evaluate(() => (function clockMark() { const t = performance.now(); while (performance.now() < t + 20); return t; })()); // the page's clock and the profile's are not the same
  return async () => {
    const { profile: { nodes, samples, timeDeltas, startTime } } = await cdp.send('Profiler.stop');
    const by = new Map(nodes.map((n) => [n.id, n])), up = new Map(nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])));
    let t = startTime;
    const at = timeDeltas.map((d) => (t += d) / 1000), named = (id) => by.get(id).callFrame.functionName;
    const zero = at[samples.findIndex((id) => named(id) === 'clockMark')] - mark;
    return (from, to) => {
      const held = new Map(); // node -> ms, with all it called
      for (let i = 0; i < samples.length; i++) {
        if (at[i] - zero < from || at[i] - zero >= to) continue;
        const ms = (at[i + 1] ?? at[i]) - at[i];
        for (let id = samples[i]; id !== undefined; id = up.get(id)) held.set(id, (held.get(id) ?? 0) + ms);
      }
      const lines = [], walk = (id, depth) => {
        const { callFrame: { functionName, lineNumber }, children = [] } = by.get(id);
        if (functionName !== '(root)' && functionName !== '(idle)') lines.push(`${'  '.repeat(depth)}${functionName || `(line ${lineNumber + 1})`} ${held.get(id).toFixed(1)}`);
        for (const c of children.filter((c) => held.get(c) >= 3).sort((a, b) => held.get(b) - held.get(a))) walk(c, depth + 1);
      };
      if (held.size) walk(nodes[0].id, 1);
      return lines;
    };
  };
}

const o = options(process.argv.slice(2));
if (!o.html) o.html = [['now', o.why ? await namedPage() : builtPage()]];
if (o.wreck) o.html.unshift(['with dead ships', await wreckedPage()]);
if (o.rogue) o.html.unshift(['rogue space', await roguePage()]);
const start = () => chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
const page = { ...o, scripts: [RECORD] };
let browser = await start();
try {
  if (o.launch) {
    console.log(`frames over ${o.late} ms, as length@ms since the click`);
    for (const quality of o.quality) for (let j = 0; j < o.jumps; j++) for (const [name, file] of o.html) { // the builds in turn: what else runs on this machine holds up each as much
      await browser.close(); // a browser keeps what it has compiled for its next page: each launch is the first of its own, as a player's is
      browser = await start();
      const tab = await openPage(browser, resolve(file), page);
      if (quality === 'low') await tab.evaluate(() => starwake.gfx.setQuality('low'));
      await toDock(tab);
      await tab.waitForTimeout(600);
      await taken(tab);
      const profiled = o.why ? await profile(tab) : null;
      const ways = ['hands off', 'low about', 'Boost held'].filter((w) => !o.way || w.startsWith(o.way)), way = ways[j % ways.length], before = await tab.evaluate(() => !('takeoff' in starwake)); // a build from before there was a take-off
      const zero = await tab.evaluate(() => { const t = performance.now(); document.querySelector('.dock-launch').click(); return t; });
      if (way === 'Boost held' && !before) await tab.keyboard.down('Space');
      if (way === 'low about' && !before) {
        await tab.waitForFunction(() => starwake.takeoff.phase === 'air');
        await tab.mouse.move(900, 500);
        for (let i = 0; i < 90; i++) { // round to the left, over the wall and the town, then up
          await tab.evaluate(([i]) => starwake.aim.rotate(i < 60 ? -0.045 : 0, i < 12 ? 0.004 : i < 60 ? 0 : 0.03), [i]);
          await tab.waitForTimeout(100);
        }
      }
      if (before) await tab.waitForTimeout(2500);
      else await tab.waitForFunction(() => starwake.mode === 'playing' && !starwake.jump.moving, null, { timeout: 90000 });
      await tab.keyboard.up('Space');
      const frames = lengths(await taken(tab), zero).filter((f) => f.at + f.ms > 0), heldBy = await profiled?.();
      report(`${name}, ${quality}: ${before ? 'launch' : way}`, frames, o.late);
      for (const f of heldBy ? frames.filter((f) => f.ms > o.late) : []) console.log(`  ${f.ms.toFixed(0)}@${f.at.toFixed(0)}\n${heldBy(zero + f.at, zero + f.at + f.ms).join('\n')}`);
      await tab.context().close();
    }
  }
  if (!o.launch) for (const quality of o.quality) for (const [name, file] of o.html) {
    console.log(`${name}, ${quality}: frames over ${o.late} ms, as length@ms since the gate (in) or the card (out)`);
    const tab = await openPage(browser, resolve(file), page);
    await toDock(tab);
    if (o.begin) await tab.evaluate(() => { Object.assign(starwake.progress.base, { last: 'raid', walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 2 }])) }); });
    await tab.evaluate((seed) => __shotReseed(seed), SEED); // the same run in every build, however many things each has made (three draws their ids from Math.random too)
    await launch(tab);
    if (quality === 'low') await tab.evaluate(() => starwake.gfx.setQuality('low'));
    if (o.cairn) {
      if (o.begin) {
        const from = await tab.evaluate((says) => { // the first sector from 8 on whose card says so
          for (let n = 8; n < 40; n++) {
            starwake.jumpToSector(n, { planet: false, battle: null, capital: null, warped: false });
            starwake.advance(1 / 60);
            if (!starwake.anger(starwake.run.side === 'compact' ? 'hegemony' : 'compact') || !starwake.warpToRoute()) return null;
            const card = document.querySelector('.route-dest[data-base]');
            card.focus();
            if (card.getAttribute('aria-label').includes(says)) return n;
          }
          return null;
        }, o.begin === 'alone' ? 'ON THE GROUND' : 'ABOVE AND BELOW');
        if (!from) throw new Error('no such attack in reach');
        await tab.evaluate(() => starwake.loop.setPaused(false));
        await tab.waitForTimeout(3000);
        await tab.evaluate((label) => { document.querySelector('.route-dest[data-base]').click(); [...document.querySelectorAll('.bm-panel .bm-do')].find((b) => b.textContent === label)?.click(); }, o.begin === 'space' ? 'Above' : 'On the ground');
        await tab.waitForTimeout(500);
        await taken(tab);
        const zero = await tab.evaluate(() => { const t = performance.now(); document.querySelector('.bm-do.leave').click(); return t; });
        await tab.waitForFunction(() => starwake.mode === 'playing' && !starwake.jump.moving, null, { timeout: 60000 });
        const took = await tab.evaluate((t) => performance.now() - t, zero);
        await tab.evaluate(() => { starwake.sim.invincible = true; });
        report(`from sector ${from} into it, begun ${o.begin === 'space' ? 'above' : 'on the ground'}, there in ${(took / 1000).toFixed(1)} s`, lengths(await taken(tab), zero).filter((f) => f.at + f.ms > 0), o.late);
      } else await tab.evaluate(() => { starwake.attackBase('full', 'hegemony', 'assault', null, 'both'); starwake.sim.invincible = true; starwake.loop.setPaused(false); });
      if (o.begin === 'alone') { await tab.context().close(); continue; }
      await tab.waitForTimeout(3000);
      for (let j = 0; j < o.jumps; j++) {
        await taken(tab);
        const profiled = o.why ? await profile(tab) : null, [zero, space] = await tab.evaluate(() => { // at the edge of it, on the way
          const { sim } = starwake, f = sim.player.flight, space = sim.baseFight.inSpace;
          if (space) {
            const { pos, radius } = sim.plan.planets[sim.plan.descent], to = f.position.clone().set(...pos).sub(f.position);
            f.position.addScaledVector(to, 1 - (radius + 170) / to.length());
            f.velocity.copy(to).setLength(80);
          } else {
            f.position.y = sim.terrain.ceiling - 20;
            f.velocity.set(0, 80, 0);
          }
          f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), f.velocity.clone().normalize());
          return [performance.now(), space];
        });
        await tab.waitForFunction((was) => starwake.sim.baseFight.inSpace !== was, space, { timeout: 30000 });
        const took = await tab.evaluate((t) => performance.now() - t, zero);
        await tab.evaluate(() => { starwake.sim.invincible = true; });
        await tab.waitForTimeout(3000);
        const frames = lengths(await taken(tab), zero).filter((f) => f.at + f.ms > 0), heldBy = await profiled?.();
        report(`${j < 2 ? 'FIRST ' : ''}${space ? 'down' : 'up'}, there in ${(took / 1000).toFixed(1)} s`, frames, o.late);
        for (const f of heldBy ? frames.filter((f) => f.ms > o.late) : []) console.log(`  ${f.ms.toFixed(0)}@${f.at.toFixed(0)}\n${heldBy(zero + f.at, zero + f.at + f.ms).join('\n')}`);
      }
      await tab.context().close();
      continue;
    }
    if (o.descent.length) {
      for (const [j, biome] of o.descent.entries()) {
        await tab.evaluate(([n, sectorSeed, boss]) => {
          starwake.jumpToSector(n, { planet: true, spaceWaves: 1, boss, battle: null, capital: null, territory: null, sectorSeed });
          starwake.sim.invincible = true;
          for (const _ of starwake.view.settle()); // as a jump makes a sector ready: what is known to be coming is built
          starwake.loop.setPaused(false);
        }, [DESCENTS, seedDownTo(biome, 100 * (j + 1)), o.up ? 'carrier' : null]); // (only to a boss does the way go up again)
        await tab.waitForTimeout(1500);
        await tab.waitForFunction(() => { starwake.sim.killAllEnemies(); return starwake.sim.phase === 'descend'; }, null, { timeout: 60000 });
        await tab.waitForTimeout(500);
        await taken(tab);
        const profiled = o.why ? await profile(tab) : null, zero = await tab.evaluate(() => { // at its edge, falling in
          const { sim } = starwake, planet = sim.plan.planets[sim.plan.descent], f = sim.player.flight, to = f.position.clone().set(...planet.pos).sub(f.position);
          f.position.addScaledVector(to, 1 - (planet.radius * 1.02) / to.length());
          f.velocity.copy(to).setLength(60);
          return performance.now();
        });
        const there = await (await tab.waitForFunction(() => starwake.sim.terrain && performance.now(), null, { timeout: 20000 })).jsonValue() - zero;
        await tab.waitForTimeout(4000);
        const frames = lengths(await taken(tab), zero).filter((f) => f.at + f.ms > 0), heldBy = await profiled?.();
        report(`${j ? '' : 'FIRST '}down to ${await tab.evaluate(() => starwake.sim.terrain.plan.biome)}, there at ${there.toFixed(0)}`, frames, o.late);
        for (const f of heldBy ? frames.filter((f) => f.ms > o.late) : []) console.log(`  ${f.ms.toFixed(0)}@${f.at.toFixed(0)}\n${heldBy(zero + f.at, zero + f.at + f.ms).join('\n')}`);
        if (!o.up) continue;
        await taken(tab);
        const left = await tab.evaluate(() => { const { sim } = starwake, f = sim.player.flight; f.position.y = sim.terrain.ceiling + 1; f.velocity.set(0, 60, 0); return performance.now(); });
        const out = await (await tab.waitForFunction(() => !starwake.sim.terrain && performance.now(), null, { timeout: 20000 })).jsonValue() - left;
        await tab.waitForTimeout(4000);
        report(`   up out of it, there at ${out.toFixed(0)}`, lengths(await taken(tab), left).filter((f) => f.at + f.ms > 0), o.late);
      }
      await tab.context().close();
      continue;
    }
    if (o.trap) {
      for (let j = 0; j < o.jumps; j++) {
        await tab.evaluate(() => starwake.loop.setPaused(false));
        const { sector, key } = await snareAhead(tab);
        await taken(tab);
        const card = await tab.evaluate(() => performance.now());
        await tab.keyboard.press(key);
        await tab.waitForTimeout(4000);
        report(`${j ? '' : 'FIRST '}${sector} into the trap`, lengths(await taken(tab), card).filter((f) => f.at + f.ms > 0), o.late);
        await throughGate(tab);
        await tab.waitForTimeout(4000);
        const log = await taken(tab), first = log.findIndex((f) => f[3] === 'jump');
        report(`   out through its gate`, lengths(log.slice(first), log[first][0]), o.late);
      }
      await tab.context().close();
      continue;
    }
    if (o.visit) {
      await tab.evaluate(() => { starwake.progress.credits = 90000; });
      for (let j = 0; j < o.jumps; j++) {
        const quick = j % 2 === 1, how = quick ? 'Boost held' : 'hands off', n = o.from + j;
        const go = async (label, act, mode) => {
          await taken(tab);
          const zero = await tab.evaluate((act) => { const t = performance.now(); document.querySelector(act).click(); return t; }, act), profiled = o.why ? await profile(tab) : null;
          if (quick) await tab.keyboard.down('Space');
          await tab.waitForFunction((m) => starwake.mode === m && !starwake.jump.moving, mode, { timeout: 90000 });
          await tab.keyboard.up('Space');
          const frames = lengths(await taken(tab), zero).filter((f) => f.at + f.ms > 0), heldBy = await profiled?.();
          report(`${j ? '' : 'FIRST '}${label}, ${how}, ${((frames.at(-1).at + frames.at(-1).ms) / 1000).toFixed(1)} s`, frames, o.late);
          for (const f of heldBy ? frames.filter((f) => f.ms > o.late) : []) console.log(`  ${f.ms.toFixed(0)}@${f.at.toFixed(0)}\n${heldBy(zero + f.at, zero + f.at + f.ms).join('\n')}`);
        };
        await tab.evaluate((n) => { const sw = starwake; sw.jumpToSector(n, { planet: false, battle: null, capital: null }); sw.sim.invincible = true; sw.loop.setPaused(false); }, n);
        await tab.waitForTimeout(1000);
        await tab.evaluate(() => starwake.warpToRoute());
        await tab.waitForTimeout(2000);
        await go('in', '.route-dest[data-base]', 'docked');
        await tab.evaluate((at) => { for (const b of [`.bm-at[data-at="${at}"]`, '.bm-pick[data-row="mortar"]', '.bm-row.on .bm-do']) document.querySelector(b)?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); }, `i${j + 1}`);
        await tab.waitForTimeout(500);
        await go('off', '.bm-do.leave', 'route');
        await tab.waitForTimeout(1300);
        await go('a card after it', '.route-dest', 'playing');
      }
      await tab.context().close();
      continue;
    }
    let from = o.from;
    for (let j = 0; j < o.jumps; j++) {
      // The sector flown from is a fresh one, so what has been compiled is what a run's own jumps would have left.
      const n = await tab.evaluate(([n, card, biomes]) => {
        const sw = starwake;
        for (const last = n + 60; n < last; n++) {
          sw.jumpToSector(n, { planet: false, battle: null, capital: null });
          if (!card) break;
          sw.warpToRoute();
          const found = [...document.querySelectorAll('.route-dest')].some((c) => `${c.textContent} ${c.ariaLabel}`.toLowerCase().includes(card));
          sw.jumpToSector(n, { planet: false, battle: null, capital: null }); // back, to go in at the gate again
          if (found) break;
        }
        if (biomes) {
          sw.jumpToSector(n, { planet: true, spaceWaves: 0, boss: null });
          for (let i = 0; i < biomes; i++) for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyL' })); // each press: down, on the next biome
        }
        sw.sim.invincible = true;
        sw.loop.setPaused(false);
        return sw.run.sector;
      }, [from, o.card, o.ground ? j + 1 : 0]);
      from = n + 1;
      await tab.waitForTimeout(1500);
      await taken(tab);
      const gate = await tab.evaluate(() => { const t = performance.now(); starwake.warpToRoute(); return t; });
      await tab.waitForTimeout(2000);
      report(`${j ? '' : 'FIRST '}${n} to ${n + 1}, in`, lengths(await taken(tab), gate), o.late);
      const card = await tab.evaluate(([i, card]) => {
        const t = performance.now(), all = [...document.querySelectorAll('.route-dest')].filter((c) => `${c.textContent} ${c.ariaLabel}`.toLowerCase().includes(card));
        all[i % all.length]?.click();
        return all.length ? t : null;
      }, [j, o.card]);
      if (card === null) { // the cards are dealt afresh each time
        console.log('   (no such card this time)');
        continue;
      }
      await tab.waitForTimeout(2500);
      const frames = lengths(await taken(tab), card).filter((f) => f.at + f.ms > 0);
      const to = await tab.evaluate(() => `${starwake.sim.terrain ? starwake.sim.terrain.plan.biome : starwake.sim.plan.environment}${starwake.run.battle ? ', battle' : starwake.run.capital ? ', raid' : ''}${starwake.sim.deadShip ? ', dead ship' : ''}`);
      report(`   out, ${to}`, frames, o.late);
    }
    await tab.context().close();
  }
} finally {
  await browser.close();
}
