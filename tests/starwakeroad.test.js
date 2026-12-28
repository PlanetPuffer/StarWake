// The end of the road, the second half of the last duel (src/sim/starwakerounds.js): its rounds, its breath (starwakebreath.js) and its constellation (starwakestars.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { BREATH, FORMS, turnsAt } from '../src/sim/starwakebreath.js';
import { ROUNDS } from '../src/sim/starwakerounds.js';
import { BURSTS, CHARGES, PLAIN, STARS, WORKS } from '../src/sim/starwakestars.js';
import { DT, controls } from './simkit.js';
import { starwakeSim } from './starwakekit.js';

/** The duel at `share` of its hull, you flying straight on at full throttle, its guns, answers and boost still but for its great attacks. */
function road({ share = 0.5, ship = 'wayfarer', seed = 7 } = {}) {
  const sim = starwakeSim({ seed, ship, answers: [] }), star = sim.starwake, foe = star.foe;
  sim.invincible = true;
  for (let i = 0; i < 5 * 60; i++) sim.step(DT, controls(sim, { throttle: 1 }));
  foe.dmg.hull = share * foe.dmg.hullMax;
  sim.drainEvents();
  return { sim, star, foe, you: sim.player };
}
/** `seconds` flown by `fly(sim, t)` (controls), `each(events, t)` told of every step; the harm you took. Its guns are silent. */
function flown({ sim, star, foe, you }, seconds, fly = () => ({}), each = () => {}) {
  let harm = 0;
  sim.invincible = false;
  for (let i = 0; i * DT < seconds; i++) {
    foe.kit.primary = null;
    foe.kit.secondaries = [];
    star.trail.born.fill(-Infinity);
    you.dmg.hull = you.dmg.hullMax;
    you.dmg.shield = 0;
    const was = you.dmg.hull;
    sim.step(DT, controls(sim, { throttle: 1, ...fly(sim, i * DT) }));
    harm += Math.max(0, was - you.dmg.hull);
    each(sim.drainEvents(), i * DT, was - you.dmg.hull);
  }
  return harm;
}
/** Only `what` of its great attacks, in round `round`, begun now. */
function only(at, what, round = 0) {
  const { road: r } = at.star, { projectiles, ordnance } = at.sim;
  projectiles.forEachActive((b) => projectiles.kill(b));
  ordnance.forEachActive((o) => ordnance.kill(o));
  r.round = round;
  at.foe.dmg.hull = (ROUNDS.each[round].to + 0.05) * at.foe.dmg.hullMax;
  r.begin(what, at.you.flight);
}
const turning = (sim, aside = 1) => ({ aimDir: rightOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(aside).add(forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(0.3)).normalize(), throttle: 1, boost: true });

test('nothing of the road comes before half its hull is gone; then it says so, once, and breathes', () => {
  const at = road({ share: 0.51 }), seen = [];
  flown(at, 8, () => ({}), (events) => seen.push(...events));
  assert.equal(at.star.road.round, -1);
  assert.ok(!seen.some((e) => e.type === 'starwakeTurns'));
  at.foe.dmg.hull = 0.5 * at.foe.dmg.hullMax;
  flown(at, 12, () => ({}), (events) => seen.push(...events));
  assert.equal(at.star.road.round, 0);
  assert.equal(seen.filter((e) => e.type === 'callout' && e.text === 'It is dark here. Stay close.').length, 1);
  assert.ok(seen.some((e) => e.type === 'starwakeTurns'), 'it breathes');
});

test('five rounds by its hull, none by the clock: each opens with its own breath, and one that lasts gets two others and the breath again', () => {
  assert.equal(ROUNDS.each.length, FORMS.length);
  assert.equal(ROUNDS.each.at(-1).to, 0.04);
  const at = road({ share: 0.5 }), { road: r } = at.star, begun = [];
  const begin = r.begin;
  r.begin = (what, you) => { begun.push([r.round, what]); begin(what, you); };
  at.sim.invincible = true;
  const on = (seconds) => { for (let i = 0; i * DT < seconds; i++) { at.you.dmg.hull = at.you.dmg.hullMax; at.sim.step(DT, controls(at.sim, { throttle: 0.6, aimDir: at.foe.flight.position.clone().sub(at.you.flight.position).normalize() })); at.sim.drainEvents(); } };
  on(110);
  assert.deepEqual(begun.slice(0, 3).map(([, what]) => what), ['breath', 'plain', 'dash']);
  assert.ok(begun.every(([round]) => round === 0), 'the clock ends no round');
  const again = begun.findIndex(([, what], i) => i > 0 && what === 'breath');
  assert.equal(again, 5, `two others, then the breath again: ${begun.map(([, w]) => w)}`);
  assert.ok(begun.every(([, what], i) => i === 0 || begun[i - 1][1] !== what), 'never the same twice running');
  for (let k = 1; k < 5; k++) {
    begun.length = 0;
    at.foe.dmg.hull = (ROUNDS.each[k - 1].to - 0.01) * at.foe.dmg.hullMax;
    on(22);
    const first = begun.find(([round]) => round === k);
    assert.deepEqual(first, [k, 'breath']);
  }
});

test('its breath: a shell about you that goes where you go, a way open before your nose, and its points turned in for the whole of its sign', () => {
  const at = road(), { breath } = at.star.road, nose = new Vector3(), p = new Vector3();
  only(at, 'breath', 1);
  let turned = null, went = null;
  flown(at, 6, (sim, t) => (t < 1.2 ? { aimDir: rightOf(sim.player.flight.quaternion, new Vector3()) } : {}), (events, t) => {
    const h = breath.shells[0];
    if (turned === null && t > 1.25 && t < turnsAt(FORMS[1], 0) - 0.05) {
      assert.ok(h.heart.distanceTo(at.you.flight.position) < 2, 'it hangs about you');
      forwardOf(at.you.flight.quaternion, nose);
      for (let k = 0; k < h.laid; k++) {
        p.fromArray(h.at, 3 * k).sub(at.you.flight.position);
        assert.ok(p.addScaledVector(nose, -p.dot(nose)).length() > BREATH.clear - 6, `${p.length()} from the line of your nose`);
      }
    }
    for (const e of events) if (e.type === 'starwakeTurns' && e.shell === 0) turned = t;
    for (const e of events) if (e.type === 'starwakeBreath' && e.shell === 0) went = t;
  });
  assert.ok(went - turned >= BREATH.turns - 2 * DT, `${went - turned} s of sign`);
});

test('whoever flies on as they did meets a shell, never more than its share; every ship that turns and boosts at its sign is out of all but a little of it', () => {
  for (const form of [0, 1, 2, 3]) {
    const at = road(), { shells } = FORMS[form];
    only(at, 'breath', form);
    const harm = flown(at, 7);
    assert.ok(harm > 20 * shells && harm <= BREATH.harm * BREATH.most * shells + 1, `form ${form}: ${harm} to one who flies straight on`);
    for (const ship of ['wayfarer', 'mattock']) {
      const other = road({ ship });
      only(other, 'breath', form);
      let since = Infinity, side = 1;
      const got = flown(other, 7, (sim, t) => (t - since > 0.3 && t - since < 1.1 ? turning(sim, side) : {}), (events, t) => { if (events.some((e) => e.type === 'starwakeTurns')) { since = t; side = -side; } });
      assert.ok(got <= 6 * shells, `${ship}, form ${form}: ${got} to one who turns 0.3 s into its sign`);
    }
  }
});

test('it fires, answers and changes nothing while it breathes, and what hangs is gone when it is beaten or you are lost', () => {
  const at = road();
  only(at, 'breath', 1);
  let shots = 0;
  for (let i = 0; i < 60 * 3; i++) { at.sim.step(DT, controls(at.sim, { throttle: 0.5 })); shots += at.sim.drainEvents().filter((e) => e.type === 'shot' && e.owner === 'enemy').length; }
  assert.equal(shots, 0);
  at.star.beaten();
  assert.equal(at.star.road.breath.busy, false);
  assert.equal(at.sim.projectiles.countKind?.('dart') ?? 0, 0);
});

test('the constellation: its stars say for 1.7 s which it is, its lines for 0.65 s that it is done; nothing hurts before that', () => {
  assert.ok(STARS.count * STARS.each >= 1.65 && STARS.joins >= 0.65);
  for (const kind of ['plain', 'bursts', 'charges']) {
    const at = road();
    only(at, kind);
    let first = Infinity, joined = null;
    flown(at, 8, () => ({}), (events, t, lost) => { if (lost > 0) first = Math.min(first, t); if (events.some((e) => e.type === 'starwakeJoins')) joined = t; });
    assert.ok(first >= WORKS - DT, `${kind}: hurt ${first} s in`);
    assert.ok(Math.abs(joined - (WORKS - STARS.joins)) < 3 * DT);
    const { stars } = at.star.road.stars;
    for (let k = 1; k < stars.length; k++) assert.ok(stars[k].at.distanceTo(stars[k - 1].at) > 95, `${kind}: star ${k} is ${stars[k].at.distanceTo(stars[k - 1].at)} from the last`);
  }
});

test('each end of it finds whoever flies straight on, and leaves whoever answers it a way: between the lines, off the star about to burst, across those that come', () => {
  const answers = {
    plain: (sim, t, stars) => { // off the next line that is to burn across your way
      const f = sim.player.flight.position, k = stars.stars.findIndex((_, i) => t < stars.works(i) + PLAIN.every && i % 2 === 0);
      if (t < WORKS - 0.6 || k < 0) return {};
      const a = stars.stars[k].at, b = stars.stars[(k + 1) % 8].at, d = b.clone().sub(a), u = f.clone().sub(a).dot(d) / d.lengthSq(), off = f.clone().sub(a).addScaledVector(d, -u);
      if (off.length() > 22) return {};
      return { aimDir: off.normalize().multiplyScalar(0.8).add(forwardOf(sim.player.flight.quaternion, new Vector3())).normalize(), throttle: 1 };
    },
    bursts: (sim, t, stars) => {
      const f = sim.player.flight.position, near = stars.stars.find((s, i) => s.cast && !s.done && t > stars.works(i) - 1.1 && s.at.distanceTo(f.clone().addScaledVector(sim.player.flight.velocity, stars.works(i) - t)) < BURSTS.wide + 14);
      if (!near) return {};
      return { aimDir: f.clone().addScaledVector(sim.player.flight.velocity, 0.4).sub(near.at).normalize(), throttle: 1, boost: true };
    },
    charges: (sim, t) => (t > WORKS - 0.3 ? turning(sim, Math.sin(t * 2.2) > 0 ? 1 : -1) : {}),
  };
  const least = { plain: 30, bursts: 25, charges: 50 }, most = { plain: 22, bursts: 24, charges: 36 };
  for (const kind of ['plain', 'bursts', 'charges']) {
    const at = road();
    only(at, kind);
    const straight = flown(at, 8);
    assert.ok(straight >= least[kind], `${kind}: ${straight} to one who flies straight on`);
    let sum = 0;
    for (const seed of [1, 2, 3, 4]) {
      const other = road({ seed });
      only(other, kind);
      sum += flown(other, 8, (sim, t) => (other.star.road.stars.busy ? answers[kind](sim, t, other.star.road.stars) : {}));
    }
    assert.ok(sum / 4 <= most[kind], `${kind}: ${sum / 4} to one who answers it`);
  }
});

test('a star that charges is brought down by a shot of yours, where it stands and on its way, and never flies then', () => {
  const at = road();
  only(at, 'charges');
  flown(at, WORKS - 0.3);
  const star = at.star.road.stars.stars[6], { shell } = star;
  assert.ok(shell.active && shell.owner === 'enemy');
  at.sim.projectiles.spawn({ pos: star.at.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -600, 0), damage: 5, owner: 'player', life: 1, radius: 0.5 });
  let loose = 0;
  flown(at, 5, () => ({}), (events) => { loose += events.filter((e) => e.type === 'starwakeLoose').length; });
  assert.equal(shell.active && shell.serial === star.serial, false);
  assert.equal(loose, STARS.count - 1);
});

test('no single hit of any of them takes over two fifths of your hull', () => {
  assert.ok(PLAIN.harm <= 0.4 && BURSTS.harm <= 40 && CHARGES.harm <= 40 && BREATH.harm * BREATH.most <= 40);
});
