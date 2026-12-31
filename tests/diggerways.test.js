// The ways of the Bloom's diggers (src/sim/digger.js) on top of the ground, over many fights at four bases: through nothing that stands, and never at a stand on the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipGap } from '../src/sim/boss.js';
import { inWall } from '../src/gen/baseplan.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, withLoad } from './basefightkit.js';
import { sample } from './sample.js';

const AT = { start: BASES.start, small: BASES.small, third: BASES.third, full: withLoad(BASES.full, 'light') };
const ON_TOP = new Set(['rolls', 'tips', 'goes', 'stands']);
/** A fight of 260 s whose diggers cannot die; by an even seed each is thrown out, once it is under. What went wrong: `inside` something that stands, other than what it goes to drill, `still` over 5 s with something to go for, `outside` the wall what it picked. */
function fight([base, sector, seed]) {
  const sim = baseSim({ by: 'bloom', size: seed % 3 ? 'assault' : 'siege', sector, seed, base: AT[base] }), had = new Map(), inside = new Set(), still = new Set(), outside = new Set();
  let walks = 0;
  for (let i = 0; i < 260 / DT && !sim.over; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const b of sim.baseFight.packs.flatMap((p) => p.bells)) {
      if (!b.digger || !b.ship.alive) continue;
      const p = b.ship.flight.position, s = had.get(b) ?? { n: had.size, was: p.clone(), stood: 0, phase: '' };
      had.set(b, s);
      b.ship.dmg.hull = b.ship.dmg.hullMax = 1e6;
      if (seed % 2 === 0 && b.phase === 'under' && !b.out && b.t > (seed * 7 + s.n * 3) % 10) b.ship.thrown = true;
      if (b.phase === 'goes' && s.phase !== 'goes') walks++;
      s.stood = b.phase === 'goes' && b.on && p.distanceTo(s.was) < 0.01 && !(b.ship.stun > 0) ? s.stood + DT : 0;
      s.phase = b.phase;
      s.was.copy(p);
      const where = `digger ${s.n}, ${b.phase}`;
      if (s.stood > 5) still.add(`${where}: for ${b.on.stand?.at ?? b.on.role} from ${p.x.toFixed()}, ${p.z.toFixed()}`);
      if (b.on && b.on !== b.pack.section && !inWall(b.on.flight.position.x, b.on.flight.position.z)) outside.add(`${where}: ${b.on.role}`);
      if (i % 6 === 0 && ON_TOP.has(b.phase)) for (const e of sim.standing) if (e.alive && e !== b.on && shipGap(e, p, 1) < 0) inside.add(`${where}: ${e.stand.at}`);
    }
  }
  return { walks, inside: [...inside], still: [...still], outside: [...outside] };
}
const keys = Object.keys(AT).flatMap((base) => [6, 12].flatMap((sector) => [2, 5, 6, 7].map((seed) => [base, sector, seed])));
const fights = sample('diggers', keys, fight);
const none = (what) => assert.deepEqual(fights().flatMap((f, i) => f[what].map((s) => `${keys[i].join(' ')}, ${s}`)), []);

test('its middle is never inside a wall or a building that stands, whatever it goes round to what it drills', () => {
  none('inside');
  assert.ok(fights().reduce((n, f) => n + f.walks, 0) > 30, 'enough of them go to drill something');
});
test('it goes for nothing that lies outside the wall, once it is over it or under it', () => none('outside'));
test('it never stands for more than five seconds on its way to something it can drill', () => none('still'));
