// The end of the road, the second half of the last duel (src/sim/starwakerounds.js): its rounds, its breath (starwakebreath.js) and its constellation (starwakestars.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { BREATH, FORMS, turnsAt } from '../src/sim/starwakebreath.js';
import { ROUNDS } from '../src/sim/starwakerounds.js';
import { BURSTS, CHARGES, PLAIN, STARS, WORKS, createStars } from '../src/sim/starwakestars.js';
import { AGAIN, TWIN } from '../src/sim/starwakeagain.js';
import { FALTERS } from '../src/sim/starwakefight.js';
import { WARM } from '../src/sim/starwakewarm.js';
import { STAYS, TRAIL, inTrail, keep, blow, newTrail, stepTrail } from '../src/sim/trail.js';
import { DT, controls } from './simkit.js';
import { SHARED_SHIPS } from '../src/sim/progress.js';
import { primaryShot } from '../src/sim/guns.js';
import { armoury } from '../src/sim/starwakeguns.js';
import { flown, only, road, starwakeSim } from './starwakekit.js';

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

const inTheAir = ({ sim, star }) => { let n = 0; sim.projectiles.forEachActive((b) => { n += b.kind === 'dart'; }); sim.ordnance.forEachActive((o) => { n += o.kind === 'star'; }); return n + star.road.busy; };
test('it fires, answers and changes nothing while it breathes', () => {
  const at = road();
  only(at, 'breath', 1);
  let shots = 0, darts = 0;
  for (let i = 0; i < 60 * 5 && at.star.road.breath.busy; i++) { at.sim.step(DT, controls(at.sim, { throttle: 0.5 })); shots += at.sim.drainEvents().filter((e) => e.type === 'shot' && e.owner === 'enemy').length; darts = Math.max(darts, inTheAir(at)); }
  assert.equal(shots, 0);
  assert.ok(darts > 20, `${darts} of it let go`);
});

test('nothing of it hangs or stands on once it is beaten or you are lost', () => {
  for (const ends of ['beaten', 'lost']) for (const [what, after] of [['breath', 1.5], ['charges', WORKS + 0.8]]) {
    const at = road();
    only(at, what, 3);
    flown(at, after);
    assert.ok(inTheAir(at) > 0, what);
    if (ends === 'beaten') at.star.beaten();
    else { at.you.dmg.shield = 0; at.you.dmg.hull = 0.01; at.sim.invincible = false; at.sim.projectiles.spawn({ pos: at.you.flight.position.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(0, -300, 0).add(at.you.flight.velocity), damage: 40, owner: 'enemy', life: 1, radius: 1 }); }
    for (let i = 0; i < 90; i++) at.sim.step(DT, controls(at.sim));
    assert.equal(at.you.alive, ends === 'beaten');
    assert.equal(inTheAir(at), 0, `${ends} in ${what}`);
  }
});

test('at the last of its hull what is in the air is flown to its end, the chase under way is the last, and only then its last pass', () => {
  for (const [what, after] of [['charges', WORKS + 0.5], ['warm', 2], ['again', 2], ['again', 14], ['again', 18]]) {
    const at = road(), { star, foe } = at;
    only(at, what, 3);
    flown(at, after);
    foe.dmg.hull = 0.04 * foe.dmg.hullMax;
    let chases = 0, t = 0;
    for (; t < 20 && star.great.pass === null; t += DT) {
      flown(at, DT, () => ({ throttle: 0.6 }), (events) => { chases += events.filter((e) => e.what === 'leaves').length; });
      if (star.great.pass === null) continue;
      assert.equal(inTheAir(at), 0, `${what}: nothing of it is left as the pass begins`);
    }
    assert.ok(t > (after > 10 ? 0 : 0.5) && t < 20, `${what}: ${t} s`);
    assert.equal(chases, 0);
    assert.equal(star.road.twin, null, 'the first pass is alone');
  }
});

test('the fire along a line runs through you once, wherever in a step it comes, and at a star where two lines meet', () => {
  for (let i = 0; i < 40; i++) {
    const stars = createStars(), flight = { position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() }, at = new Vector3();
    let runs = 0;
    const tell = { casts() {}, joins() {}, runs() {}, burns(share) { if (share === PLAIN.harm) runs++; } };
    stars.begin('plain', 0.3 * i, flight);
    for (let t = 0; t < WORKS + 5; t += DT) {
      if (t > WORKS - 0.2) at.copy(stars.stars[2].at).lerp(stars.stars[3].at, i / 39);
      stars.step(DT, flight, t > WORKS - 0.2 ? { ...flight, position: at } : flight, 4, true, tell);
    }
    assert.equal(runs, 1, `${i} of 39 along it`);
  }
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
  const least = { plain: 20, bursts: 25, charges: 50 }, most = { plain: 22, bursts: 24, charges: 36 };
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

/** The harm to `ship` of `begins(at)`, over four fights: `fly(at, sim, t, signs)` its controls, `signs` when each sign of `sign` came (s). */
const met = (ship, begins, sign, seconds, fly) => [1, 2, 3, 4].reduce((sum, seed) => {
  const at = road({ ship, seed, share: 0.3 }), signs = [];
  begins(at);
  at.star.road.step = () => null; // nothing after it
  return sum + flown(at, seconds, (sim, t) => fly(at, sim, t, signs), (events, t) => { for (const e of events) if (e.type === sign) signs.push(t); });
}, 0) / 4;
const straight = () => ({ throttle: 0.6 });
/** Hard round to the one hand, the boost never touched, from 0.2 to 1.1 s after each sign. */
const walks = (at, sim, t, signs) => { const since = t - signs[signs.length - 1]; return since > 0.2 && since < 1.1 ? { ...turning(sim), boost: false } : straight(); };
test('nobody needs the boost for a breath, for stars that tear loose or for those that burst: whoever turns as they are announced loses under a third of what one who flies on does, and in no ship as much as half', () => {
  /** Off the star whose ring they are bound for, from 1.6 s before it bursts. */
  const off = (at, sim, t) => {
    const { stars } = at.star.road, f = sim.player.flight, nose = forwardOf(f.quaternion, new Vector3());
    for (const [k, star] of stars.stars.entries()) {
      const till = stars.busy ? stars.works(k) - stars.t : -1;
      if (!star.cast || till < 0 || till > 1.6) continue;
      const out = f.position.clone().addScaledVector(f.velocity, till).sub(star.at);
      if (out.length() > BURSTS.wide + 12) continue;
      out.addScaledVector(nose, -out.dot(nose));
      if (out.length() < 2) out.copy(rightOf(f.quaternion, new Vector3()));
      return { aimDir: out.normalize().add(nose).normalize(), throttle: 1 };
    }
    return straight();
  };
  const all = [...[0, 1, 2, 3].map((form) /* (the fifth has a plain figure burning round it: that one's way is between its lines) */ => [`breath ${form}`, (at) => only(at, 'breath', form), 'starwakeTurns', 8, walks]),
    ['charges', (at) => only(at, 'charges', 1), 'starwakeLoose', 8, walks], ['bursts', (at) => only(at, 'bursts', 1), null, 7, off]];
  const ships = SHARED_SHIPS.filter((ship) => ship !== 'nightjar'); // (gone dark by itself, it is not found, whichever way it flies)
  for (const [name, begins, sign, seconds, way] of all) {
    const each = ships.map((ship) => [ship, met(ship, begins, sign, seconds, straight), met(ship, begins, sign, seconds, way)]), sum = (k) => each.reduce((n, row) => n + row[k], 0);
    const said = `${name}: ${each.map(([ship, on, got]) => `${ship} ${got.toFixed(0)} of ${on.toFixed(0)}`).join(', ')}`;
    assert.ok(sum(2) < sum(1) / 3, said);
    for (const [, on, got] of each) assert.ok(on > 20 && got < on / 2, said);
  }
});

test('its siege mortar: whoever leaves the ring as it is drawn is under none of it, without the boost, in any ship', () => {
  for (const ship of SHARED_SHIPS) for (const leaves of [false, true]) {
    const at = road({ ship }), { foe, you, sim } = at, [mortar] = armoury().second.siegemortar, p = new Vector3();
    at.star.road.round = 1;
    at.star.road.step = () => null; // nothing else of the road's
    let marked = null, harm = 0;
    for (let i = 0; i < 40 * 60 && (marked === null || i * DT < marked + 2.5); i++) {
      const since = marked === null ? 0 : i * DT - marked;
      foe.kit.primary = null;
      foe.kit.secondaries = marked === null ? [mortar] : [];
      at.star.trail.born.fill(-Infinity);
      sim.invincible = false;
      you.dmg.hull = you.dmg.hullMax;
      you.dmg.shield = 0;
      sim.step(DT, controls(sim, leaves && since > 0.2 ? { throttle: -1, brake: true, aimDir: p.set(1, 0, 0).applyQuaternion(you.flight.quaternion).clone() } : { throttle: 0.6 }));
      harm += you.dmg.hullMax - you.dmg.hull;
      if (sim.drainEvents().some((e) => e.type === 'flakMark')) marked ??= i * DT;
    }
    assert.ok(marked !== null, 'it fires one');
    if (leaves) assert.ok(harm < 1e-6, `${ship}: ${harm}`); else assert.ok(harm > 5, `${ship}: ${harm}`);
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

test('its wake stays while a round lasts and burns whoever comes back to it; a breath blows the old of it out, and what it lays then stays again', () => {
  const trail = newTrail(1.5, true, STAYS.points), f = { position: new Vector3(), quaternion: new Quaternion() }, at = (t) => new Vector3(11, 0, -60 * t);
  let now = 0;
  const on = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) { now += DT; f.position.set(0, 0, -60 * now); stepTrail(trail, f, now, DT); } };
  on(8);
  assert.equal(inTrail(trail, at(1), 2, now), false, 'it fades as ever at first');
  keep(trail, now);
  assert.equal(inTrail(trail, at(1), 2, now), false, 'and what had faded does not come back');
  assert.equal(inTrail(trail, at(6), 2, now), true);
  on(30);
  assert.equal(inTrail(trail, at(6), 2, now), true, 'a round long');
  assert.equal(inTrail(trail, at(6).add(new Vector3(30, 0, 0)), 2, now), false);
  blow(trail, now);
  on(STAYS.out + 0.1);
  assert.equal(inTrail(trail, at(6), 2, now), false);
  assert.equal(inTrail(trail, at(now - 1.5), 2, now), true);
  on(20);
  blow(trail, now);
  on(0.1);
  assert.equal(inTrail(trail, at(6), 2, now), false, 'gone for good');
  assert.ok(TRAIL.points < STAYS.points);
});

test('stay warm: the cold closes over its time, bites whoever is outside it, and a stock ship 350 off that flies to it is warm before it has shut', () => {
  const at = road();
  only(at, 'warm', 1);
  const cold = flown(at, WARM.closes + WARM.stands + 1, () => ({ boost: true }));
  assert.ok(Math.abs(cold - 100 * WARM.bites * WARM.stands) < 10, `it takes its share of one who flies off: ${cold}`);
  for (const ship of ['wayfarer', 'mattock']) {
    const to = road({ ship });
    to.foe.flight.position.copy(to.you.flight.position).add(forwardOf(to.you.flight.quaternion, new Vector3()).multiplyScalar(350));
    only(to, 'warm', 1);
    const harm = flown(to, WARM.closes + WARM.stands + 1, (sim) => { const d = to.foe.flight.position.clone().sub(sim.player.flight.position); return { aimDir: d.clone().normalize(), throttle: d.length() > 60 ? 1 : 0.3, boost: d.length() > 200 }; });
    assert.ok(harm < 4, `${ship}: ${harm}`);
  }
});

test('while your violet self hunts you, its main gun alone fires, at half its pace: it changes no gun, and its light holds its fire', () => {
  let shots = 0, steps = 0, lit = 0;
  for (const seed of [1, 2, 3, 4]) {
    const at = road({ seed, share: 0.3 }), { foe, star, sim } = at, others = [];
    star.road.round = 2;
    star.road.begin('again', at.you.flight);
    star.road.step = () => null;
    star.great.lightUp(at.you.flight); // (as a change just before leaves it)
    for (let i = 0; i < 25 * 60 && star.road.again.busy; i++) {
      if (star.great.lights[0].on > 0) lit++;
      for (const s of foe.kit.secondaries) s.charges = Math.max(1, s.charges);
      sim.step(DT, controls(sim, { throttle: 0.8 }));
      steps++;
      if (foe.kit.primary && star.road.again.busy) assert.ok(Math.abs(star.shot().period / primaryShot(foe.kit.primary, sim.tuning).period - 2) < 1e-9);
      for (const e of sim.drainEvents()) { if (e.type === 'shot' && e.id === foe.id) { shots++; assert.ok(e.pos.distanceTo(foe.flight.position) < 20, 'its own'); } if (star.road.again.busy && e.type === 'starwakeNext') others.push(e.type); if (['missile', 'flakFire', 'mortarFire', 'podFire', 'mineDrop', 'emp', 'empWind', 'beam'].includes(e.type) && e.owner !== 'player') others.push(e.type); }
    }
    assert.deepEqual(others, []);
  }
  assert.ok(steps > 20 * 60 && shots > 10 && lit > 60, `${shots} shots, its light there for ${lit} steps`);
});

test('you, again: three chases down your own way, each a hard turn throws wide, in any ship, without its boost; whoever flies on is struck by all three', () => {
  const at = road();
  only(at, 'again', 2);
  const harm = flown(at, 22);
  assert.ok(Math.abs(harm - 300 * AGAIN.harm) < 2, `${harm} to one who flies on`);
  for (const ship of ['wayfarer', 'mattock']) {
    const other = road({ ship });
    only(other, 'again', 2);
    let since = -9;
    const got = flown(other, 22, (sim, t) => (t - since > 0.3 && t - since < 1.2 ? { ...turning(sim), boost: false } : {}), (events, t) => { if (events.some((e) => e.what === 'aims')) since = t; });
    assert.ok(got < 1, `${ship}: ${got}`);
  }
});

test('then it is real: your ship and guns, your whole shield, half your hull, an enemy that asks for nothing; it stays till it is shot down, and none comes while it flies', () => {
  const at = road(), { sim, star, foe, you } = at;
  only(at, 'again', 2);
  flown(at, 21);
  const { twin } = star.road;
  assert.ok(twin?.alive && sim.enemies.includes(twin) && twin.violet);
  assert.equal(twin.dmg.hullMax, TWIN.hull * you.dmg.hullMax);
  assert.equal(twin.dmg.shieldMax, you.dmg.shieldMax);
  assert.equal(twin.dmg.regenRate, you.dmg.regenRate);
  assert.equal(twin.shipId, 'wayfarer');
  assert.equal(twin.kit.primary.id, you.primary.id);
  assert.deepEqual(twin.nature, { asks: false, calls: false });
  star.road.round = 3;
  foe.dmg.hull = 0.2 * foe.dmg.hullMax;
  let again = 0;
  sim.invincible = true;
  for (let i = 0; i < 60 * 45; i++) { foe.dmg.hull = 0.2 * foe.dmg.hullMax; you.dmg.hull = you.dmg.hullMax; sim.step(DT, controls(sim, { throttle: 0.6 })); again += sim.drainEvents().filter((e) => e.what === 'leaves').length; }
  assert.equal(again, 0);
  assert.ok(twin.alive && star.road.twin === twin, 'through a round');
  twin.dmg.shield = 0;
  twin.dmg.hull = 0.5;
  twin.dmg.regenTimer = 9;
  sim.projectiles.spawn({ pos: twin.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -300, 0).add(twin.flight.velocity), damage: 40, owner: 'player', life: 1, radius: 1 });
  const seen = [], paid = () => [sim.kills, sim.score, sim.bounty, { ...sim.elites }], before = paid();
  for (let i = 0; i < 30; i++) { sim.step(DT, controls(sim, { throttle: 0.6 })); seen.push(...sim.drainEvents()); }
  assert.equal(twin.alive, false);
  assert.equal(star.road.twin, null);
  assert.deepEqual(paid(), before, 'it pays nothing and is no kill');
  assert.ok(seen.some((e) => e.type === 'starwakeFalters'));
  assert.ok(foe.stun > FALTERS.lasts - 0.6 && star.opens === FALTERS.twice, 'it falters, and every hit counts twice');
  for (let i = 0; i < 60 * 4; i++) sim.step(DT, controls(sim));
  assert.equal(star.opens, 1);
});

test('its own round lasts, and still only one of you flies; its wake burns that one as it does you, and shakes your missiles at it', () => {
  const at = road(), { sim, star, foe, you } = at;
  only(at, 'again', 2);
  let most = 0, began = 0, before = null, now = null;
  for (let i = 0; i < 60 * 90; i++) {
    foe.dmg.hull = 0.3 * foe.dmg.hullMax;
    you.dmg.hull = you.dmg.hullMax;
    const { twin } = star.road;
    if (twin) [twin.dmg.shield, twin.dmg.hull] = [twin.dmg.shieldMax, twin.dmg.hullMax];
    sim.step(DT, controls(sim, { throttle: 0.6 }));
    began += sim.drainEvents().filter((e) => e.what === 'stands').length;
    if (star.road.now !== now) {
      now = star.road.now;
      if (now && now !== 'breath') { assert.notEqual(now, before, 'never the same twice running'); before = now; }
    }
    most = Math.max(most, sim.enemies.filter((e) => e.violet && e.alive).length);
  }
  assert.deepEqual([most, began], [1, 1]);
  const { twin } = star.road, whole = () => twin.dmg.shield + twin.dmg.hull, laid = star.trail.born.findIndex((b) => b > sim.time - 15);
  let lost = 0;
  for (let i = 0; i < 60; i++) {
    twin.flight.position.fromArray(star.trail.at, 6 * laid);
    const was = whole();
    sim.step(DT, controls(sim));
    lost += Math.max(0, was - whole());
  }
  assert.ok(lost > 1, `burnt for ${lost}`);
  const { ordnance } = sim, shot = ordnance.spawn({ kind: 'missile', pos: new Vector3().fromArray(star.trail.at, 6 * laid), vel: new Vector3(0, 0, -1), life: 5, damage: 1, owner: 'player', target: twin, targetId: twin.id });
  sim.step(DT, controls(sim));
  assert.equal(shot.target, null);
});

test('beaten, your violet self is gone with it', () => {
  const at = road();
  only(at, 'again', 2);
  flown(at, 21);
  const { twin } = at.star.road;
  at.star.beaten();
  assert.equal(twin.alive, false);
});

test('no single hit of any of them takes over two fifths of your hull', () => {
  assert.ok(PLAIN.harm <= 0.4 && BURSTS.harm <= 40 && CHARGES.harm <= 40 && BREATH.harm * BREATH.most <= 40);
});
