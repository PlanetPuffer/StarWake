// What the ground war's command crawlers (src/sim/warcrawler.js) cost and are worth, flown by scripted hands: that breaking theirs helps and nobody has to, and how long yours stands with nobody there.
//
//   node tests/tools/crawlerhands.mjs [--ways rush,guard,late,never,idle] [--seeds 1-6] [--seconds 200] [--sector 8] [--side compact] [--hands good] [--gun pulse] [--with seeker]
//
// `rush`: at their crawler from the first second, at nothing else; `guard`: its racks, quick guns and guard first; `late`: their army for 60 s, then as `guard`; `never`: their army and fliers alone; `idle`: goes round over the front and fires at nothing. It fights whatever flies near between two dives, but for `rush`. Its hull is
// filled up as it goes, and what came through its shield is counted in whole hulls (`hulls`, and for how many their crawler fell). A line a way: `down`, the share of battles their crawler fell in and when (s); yours, the share it fell in, when it was first hit, how long it then
// stood, and its hull at the end; vehicles of theirs and yours lost; places yours at the end (two to begin with, one nobody's), how far your front went; the rounds in the air; crashes, which cost it nothing here.
import { circle, fitted, warSim } from '../groundwarkit.js';
import { HANDS } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { surfacePilot } from '../surfacekit.js';

const arg = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? usual : process.argv[i + 1]; };
const [first, last = first] = arg('seeds', '1-6').split('-').map(Number), seconds = Number(arg('seconds', 200)), sector = Number(arg('sector', 8)), side = arg('side', 'compact'), hands = arg('hands', 'good'), { level } = HANDS[hands];
const LATE = 60, POOL = 1e6,  mean = (a) => (a.length ? a.reduce((n, x) => n + x, 0) / a.length : NaN), say = (x) => (Number.isNaN(x) ? '-' : x.toFixed(1));

/** Whether hand `way` goes for `e` at time `t`, their crawler `c`. */
function goesFor(way, c, e, t) {
  const its = e === c.ship || e.mount?.host === c.ship, guards = c.guard.some((g) => g.ship === e);
  if (way === 'never' || (way === 'late' && t < LATE)) return !its && !guards;
  if (!c.ship.alive) return !its;
  if (way === 'rush') return e === c.ship;
  const before = c.guard.some((g) => g.ship.alive) || c.parts.some((p) => p.alive);
  return before ? guards || (its && e !== c.ship) : e === c.ship;
}

for (const way of arg('ways', 'rush,guard,late,never,idle').split(',')) {
  const out = { ships: [], till: [], down: [], yours: [], hit: [], stood: [], left: [], theirsLost: [], yoursLost: [], posts: [], front: [], air: [] };
  let fights = 0, crashes = 0;
  for (let seed = first; seed <= last; seed++, fights++) {
    const sim = warSim({ seed, sector, side, ...fitted(level, { primary: arg('gun', 'pulse'), secondary: arg('with', 'seeker') }) }), { crawlers: [mine, theirs], armies } = sim.groundFight, p = sim.player;
    const fly = way === 'idle' ? null : surfacePilot(hands, seed, { wants: (e) => !e.friendly && e.alive && e.grounded && goesFor(way, theirs, e, sim.time), ...(way === 'rush' && { turn: 0 }) }), seen = [new Set(), new Set()];
    let taken = 0, till = null, down = null, lost = null, hit = null, air = 0;
    const whole = p.dmg.hullMax, begins = armies[0].fore;
    p.dmg.hullMax += POOL; // (no hit ends the flight)
    p.dmg.hull = p.dmg.hullMax;
    if (!fly) sim.invincible = true;
    for (let i = 0; i < seconds / DT; i++) {
      if (!fly) circle(sim);
      sim.step(DT, fly ? fly(sim) : controls(sim));
      sim.drainEvents();
      const bare = p.dmg.hullMax - p.dmg.hull;
      if (p.alive && bare < 1000) taken += bare; // (what comes through its shield)
      else { // into the ground, or into the crawler: set back over it, whole
        p.alive = true;
        p.flight.position.y = sim.terrain.surfaceAt(p.flight.position.x, p.flight.position.z) + 120;
        crashes++;
      }
      p.dmg.hull = p.dmg.hullMax;
      armies.forEach((a, k) => { for (const v of a.driven.list) seen[k].add(v.ship); });
      sim.projectiles.forEachActive(() => { air++; });
      if (down === null && !theirs.ship.alive) [down, till] = [sim.time, taken];
      if (hit === null && mine.ship.dmg.hull < mine.ship.dmg.hullMax) hit = sim.time;
      if (lost === null && !mine.ship.alive) lost = sim.time;
    }
    out.ships.push(taken / whole);
    if (down !== null) { out.down.push(down); out.till.push(till / whole); }
    if (hit !== null) out.hit.push(hit);
    if (lost !== null) { out.yours.push(lost); out.stood.push(lost - hit); }
    [out.yoursLost, out.theirsLost].forEach((l, k) => l.push([...seen[k]].filter((e) => !e.alive).length));
    out.left.push(100 * Math.max(0, mine.ship.dmg.hull / mine.ship.dmg.hullMax));
    out.posts.push(sim.groundFight.places.filter((q) => q.side === side).length);
    out.front.push(armies[0].fore - begins);
    out.air.push(air / (seconds / DT));
  }
  console.log(`${way.padEnd(6)} hulls ${say(mean(out.ships))}  theirs down ${out.down.length}/${fights} at ${say(mean(out.down))} for ${say(mean(out.till))} hulls  yours down ${out.yours.length}/${fights} at ${say(mean(out.yours))}, first hit ${say(mean(out.hit))}, stood ${say(mean(out.stood))} after, ${mean(out.left).toFixed(0)}% left  lost ${say(mean(out.theirsLost))} theirs ${say(mean(out.yoursLost))} yours  places ${mean(out.posts).toFixed(2)}  front ${say(mean(out.front))}  air ${say(mean(out.air))}  crashes ${crashes}`);
}
