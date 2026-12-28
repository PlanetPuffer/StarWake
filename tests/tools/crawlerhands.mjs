// What the ground war's command crawlers (src/sim/warcrawler.js) cost and are worth, flown by scripted hands: that breaking theirs helps and nobody has to, and how long yours stands with nobody there.
//
//   node tests/tools/crawlerhands.mjs [--ways rush,missiles,guard,late,never,idle] [--seeds 1-6] [--seconds 200] [--sector 8] [--side compact] [--hands good] [--gun pulse] [--with seeker,swarm]
//
// `rush`: at their crawler from the first second, at nothing else; `missiles`: the same with missiles alone; `guard`: its racks, quick guns and guard first; `late`: their army for 60 s, then as `guard`; `never`: their army and fliers alone; `idle`: goes round over the front and fires at nothing. It fights whatever flies near between two dives, but for those two. Its hull is
// filled up as it goes, and what came through its shield is counted in whole hulls (`hulls`, and for how many their crawler fell). A line a way: when their crawler was first hit, the share of battles it fell in, when (s), and who had done what of the hulls that cost; yours, the share it fell in, when it was first hit, how long it then
// stood, and its hull at the end; vehicles of theirs and yours lost; places yours at the end (two to begin with, one nobody's), how far your front went; the rounds in the air; crashes, which cost it nothing here.
import { meets } from '../../src/sim/stops.js';
import { circle, fitted, warSim } from '../groundwarkit.js';
import { HANDS } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { surfacePilot } from '../surfacekit.js';

const arg = (name, usual) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? usual : process.argv[i + 1]; };
const [first, last = first] = arg('seeds', '1-6').split('-').map(Number), seconds = Number(arg('seconds', 200)), sector = Number(arg('sector', 8)), side = arg('side', 'compact'), hands = arg('hands', 'good'), { level } = HANDS[hands];
const LATE = 60, NEAR = 600, POOL = 1e6, STRAIGHT = new Set(['rush', 'missiles']), mean = (a) => (a.length ? a.reduce((n, x) => n + x, 0) / a.length : NaN), say = (x) => (Number.isNaN(x) ? '-' : x.toFixed(1));

/** Whether hand `way` goes for `e` at time `t`, their crawler `c`. */
function goesFor(way, c, e, t) {
  const its = e === c.ship || e.mount?.host === c.ship, guards = c.guard.some((g) => g.ship === e);
  if (way === 'never' || (way === 'late' && t < LATE)) return !its && !guards;
  if (!c.ship.alive) return !its;
  if (STRAIGHT.has(way)) return e === c.ship;
  const before = c.guard.some((g) => g.ship.alive) || c.parts.some((p) => p.alive);
  return before ? guards || (its && e !== c.ship) : e === c.ship;
}

for (const way of arg('ways', 'rush,missiles,guard,late,never,idle').split(',')) {
  const out = { ships: [], till: [], down: [], yours: [], hit: [], stood: [], left: [], theirsLost: [], yoursLost: [], posts: [], front: [], air: [], met: [], by: {} };
  let fights = 0, crashes = 0;
  for (let seed = first; seed <= last; seed++, fights++) {
    const sim = warSim({ seed, sector, side, ...fitted(level, { primary: arg('gun', 'pulse'), secondary: arg('with', 'seeker') }) }), { crawlers: [mine, theirs], armies } = sim.groundFight, p = sim.player;
    const fly = way === 'idle' ? null : surfacePilot(hands, seed, { wants: (e) => !e.friendly && e.alive && e.grounded && goesFor(way, theirs, e, sim.time), ...(STRAIGHT.has(way) && { turn: 0 }) }), seen = [new Set(), new Set()];
    let pressed = false, taken = 0, till = null, down = null, lost = null, hit = null, air = 0, met = null;
    const whole = p.dmg.hullMax, begins = armies[0].fore;
    p.dmg.hullMax += POOL; // (no hit ends the flight)
    p.dmg.hull = p.dmg.hullMax;
    if (!fly) sim.invincible = true;
    for (let i = 0; i < seconds / DT; i++) {
      if (!fly) circle(sim);
      const c = fly ? fly(sim) : controls(sim);
      if (way === 'missiles') { // (the shared hands hold on to a rack run dry, and it never fires again: these let go of it, take up the next, and climb over a wall that stands between)
        const s = p.secondaries[p.selected], other = s.phase === 'idle' && !s.charges ? p.secondaries.findIndex((q) => q.charges) : -1, at = theirs.ship.flight.position, far = p.flight.position.distanceTo(at), walled = far < 900 && sim.walls.some((w) => !w.yours && meets(w, p.flight.position, at) !== null), near = far < NEAR && !walled;
        if (walled) c.aimDir.copy(at).setY(at.y + 0.5 * far).sub(p.flight.position).normalize(); // (up, till it looks over the wall)
        Object.assign(c, { fire: false, select: other < 0 ? null : other, secondary: near && (s.phase === 'idle' ? (pressed = !pressed) : s.phase === 'locking' || (s.phase === 'painting' && s.painted.length < s.stats.targets)) });
      }
      sim.step(DT, c);
      sim.drainEvents();
      const bare = p.dmg.hullMax - p.dmg.hull;
      if (p.alive && bare < 1000) { // (what comes through its shield)
        taken += bare;
        if (bare > 0 && down === null) { const e = sim.enemies.find((q) => q.id === sim.hurtYou.by), who = !e ? 'gone' : (theirs.ship === e || e.mount?.host === theirs.ship) ? 'crawler' : theirs.guard.some((g) => g.ship === e) ? 'guard' : e.grounded ? 'ground' : 'air'; out.by[who] = (out.by[who] ?? 0) + bare / whole; }
      }
      else { // into the ground, or into the crawler: set back over it, whole
        p.alive = true;
        p.flight.position.y = sim.terrain.surfaceAt(p.flight.position.x, p.flight.position.z) + 120;
        crashes++;
      }
      p.dmg.hull = p.dmg.hullMax;
      armies.forEach((a, k) => { for (const v of a.driven.list) seen[k].add(v.ship); });
      sim.projectiles.forEachActive(() => { air++; });
      if (met === null && theirs.ship.dmg.hull < theirs.ship.dmg.hullMax) met = sim.time;
      if (down === null && !theirs.ship.alive) [down, till] = [sim.time, taken];
      if (hit === null && mine.ship.dmg.hull < mine.ship.dmg.hullMax) hit = sim.time;
      if (lost === null && !mine.ship.alive) lost = sim.time;
    }
    out.ships.push(taken / whole);
    if (down !== null) { out.down.push(down); out.till.push(till / whole); }
    if (met !== null) out.met.push(met);
    if (hit !== null) out.hit.push(hit);
    if (lost !== null) { out.yours.push(lost); out.stood.push(lost - hit); }
    [out.yoursLost, out.theirsLost].forEach((l, k) => l.push([...seen[k]].filter((e) => !e.alive).length));
    out.left.push(100 * Math.max(0, mine.ship.dmg.hull / mine.ship.dmg.hullMax));
    out.posts.push(sim.groundFight.places.filter((q) => q.side === side).length);
    out.front.push(armies[0].fore - begins);
    out.air.push(air / (seconds / DT));
  }
  console.log(`${way.padEnd(6)} hulls ${say(mean(out.ships))}  theirs first hit ${say(mean(out.met))}, down ${out.down.length}/${fights} at ${say(mean(out.down))} for ${say(mean(out.till))} hulls (${Object.entries(out.by).map(([k, n]) => `${k} ${(n / fights).toFixed(2)}`).join(', ')})  yours down ${out.yours.length}/${fights} at ${say(mean(out.yours))}, first hit ${say(mean(out.hit))}, stood ${say(mean(out.stood))} after, ${mean(out.left).toFixed(0)}% left  lost ${say(mean(out.theirsLost))} theirs ${say(mean(out.yoursLost))} yours  places ${mean(out.posts).toFixed(2)}  front ${say(mean(out.front))}  air ${say(mean(out.air))}  crashes ${crashes}`);
}
