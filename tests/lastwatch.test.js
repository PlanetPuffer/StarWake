// The story's fourth chapter's sector, the last watch (sim/lastwatch.js, sim/oldguard.js): the old guard at the last beacon, beaten
// one on one and come in, for a pilot of any side or none; his gun, his post, his card on the route and the lamp he gives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AFTER, ANSWERS, LINES, ROAD, STAGES, STANDS, THORNS } from '../src/sim/lastwatch.js';
import { GUN, POST, SWARM_EACH, createPost, postTakes, stepPost } from '../src/sim/oldguard.js';
import { advanceRun, createRun, routeCards } from '../src/sim/run.js';
import { WATCH_MIX, offerStory } from '../src/sim/storycard.js';
import { RELICS, relicsOf } from '../src/sim/storyrelics.js';
import { voyageAfter } from '../src/sim/voyage.js';
import { thornLight } from '../src/render/thornlight.js';
import { phaseLabel } from '../src/ui/hud.js';
import { arrivalGoal, messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';
import { guardOf as guard, watchSim as fought } from './watchkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const watchSim = (of) => Object.assign(fought(of), { invincible: true });
function fly(sim, until, { seconds = 60, each = () => {} } = {}) {
  const events = [];
  for (let t = 0; t < seconds && !until(sim); t += DT) {
    each(sim);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
/** The last blow of yours he can take, from over him. */
function beat(sim) {
  const { flight, radius, dmg } = guard(sim);
  Object.assign(dmg, { hull: 1, shield: 0 });
  sim.projectiles.spawn({ pos: flight.position.clone().add(new Vector3(0, radius + 3, 0)), vel: new Vector3(0, -420, 0).add(flight.velocity), damage: 100, owner: 'player', life: 1, radius: 0.6 });
  return fly(sim, (s) => s.mission.done, { seconds: 1 });
}

for (const side of [null, 'compact', 'hegemony', 'bloom']) test(`flying for ${side ?? 'no one'}: he is alone at the last beacon, says his orders, and beaten he comes in`, () => {
  const sim = watchSim({ side }), foe = guard(sim), { place, route } = sim.mission;
  assert.deepEqual(sim.enemies, [foe]);
  assert.equal(sim.wing.length, 0, 'you fight him alone');
  assert.ok(Math.abs(foe.flight.position.distanceTo(route.end) - STANDS) < 1);
  assert.ok(Math.abs(sim.player.flight.position.distanceTo(route.end) - ROAD) < 10);
  assert.ok([...sim.asteroids, ...sim.hulks].every((r) => r.pos.distanceTo(place.foot) - r.radius > 60), 'no rock in the beacon');
  assert.equal(phaseLabel(sim), arrivalGoal(sim));
  let events = fly(sim, (s) => s.mission.elapsed > 5);
  assert.deepEqual(typed(events, 'callout').map((e) => [e.name, e.text]), [['The old guard', LINES.orders.text]]);
  assert.equal(typed(events, 'shot').filter((e) => e.id === foe.id).length, 0, 'his orders first');
  assert.equal(typed(events, 'pilotArrive').length, 0);
  const paid = sim.score;
  events = beat(sim);
  assert.ok(foe.alive && sim.mission.won, 'he does not die');
  events = [...events, ...fly(sim, (s) => s.gate)];
  assert.deepEqual(typed(events, 'callout').map((e) => e.name), ['The last watch', 'The old guard', 'Amos Hale']);
  assert.equal(typed(events, 'beaconLit').length, 1);
  assert.equal(typed(events, 'guardBeaten').length, 1);
  assert.equal(typed(events, 'shot').length, 0, 'nobody fires any more');
  assert.equal(sim.enemies.filter((e) => e.alive).length, 0);
  const [w] = sim.wing;
  assert.ok(sim.wing.length === 1 && w.guard && foe.plan.design === 'oldguard-held' && w.plan.design === 'oldguard-free', 'the hull has let go of him');
  assert.equal(w.side, sim.player.side);
  assert.ok(sim.gate.pos.distanceTo(place.gate.pos) < 1e-9);
  assert.equal(typed(events, 'sectorClear').length, 1);
  assert.ok(sim.score > paid);
  assert.ok(events.every((e) => !messageFor(e, sim)?.centre), 'nothing in the middle of the screen');
  assert.ok(Math.abs(sim.mission.beaten - AFTER.gate) < 0.1);
});

test('the chapter is done the moment he is beaten, the lamp is yours, and he goes on with nobody', () => {
  const run = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], []), sector: 7, mix: WATCH_MIX, voyage: { heard: 16, done: 3, rank: 8, opened: 0, openedIn: 0, waiting: [], relic: null } };
  const sim = watchSim();
  fly(sim, (s) => s.mission.elapsed > 1);
  assert.equal(voyageAfter(run, sim).done, 3);
  beat(sim);
  assert.equal(voyageAfter(run, sim).done, 4);
  assert.deepEqual(relicsOf({ done: 4 }).at(-1), 'lamp');
  assert.equal(RELICS.lamp.chapter, 4);
  fly(sim, (s) => s.gate);
  assert.equal(advanceRun(run, sim, routeCards(run, sim)[0]).voyage.done, 4);
  assert.ok(sim.wing.every((w) => w.guard));
});

test('his card comes from sector 6 on every second draw while the chapter waits, in nobody\'s space', () => {
  const run = { ...createRun(5, [], 'wayfarer', 'compact', {}, 0, [], []), route: [] };
  const cards = [1, 2, 3].map(() => ({ mix: { kind: 'solo', wing: 0 } }));
  const at = (k, voyage) => offerStory(cards, { run, k, voyage }).filter((c) => c.mix.kind === 'lastwatch').length;
  const due = { heard: 16, done: 3, rank: 8 };
  assert.deepEqual([5, 6, 7, 8].map((k) => at(k, due)), [0, 1, 0, 1]);
  assert.equal(at(6, { ...due, done: 4 }), 0);
  assert.equal(at(6, { ...due, heard: 15 }), 0);
});

test('his gun is one great slug, its rails alight before it, and his swarm many small missiles', () => {
  const again = watchSim(), him = guard(again), lit = [], shots = [], events = [];
  for (let t = 0; t < 40; t += DT) {
    const p = again.player.flight, off = Math.floor(t / 5) % 2 ? 260 : -260; // before him, then behind
    p.position.copy(him.flight.position).add(new Vector3(0, 0, off).applyQuaternion(him.flight.quaternion));
    again.step(DT, controls(again));
    for (const e of again.drainEvents()) {
      events.push(e);
      if (e.type === 'glint' && e.id === him.id) lit.push(again.time);
      if (e.type === 'shot' && e.weapon === 'rail' && e.id === him.id) shots.push(again.time);
    }
  }
  assert.ok(shots.length >= 5, `${shots.length} slugs`);
  shots.forEach((at, i) => assert.ok(Math.abs(at - lit[i] - GUN.glint) < 2 * DT, `slug ${i}`));
  for (let i = 1; i < shots.length; i++) assert.ok(shots[i] - shots[i - 1] >= GUN.every - 2 * DT);
  assert.equal(him.kit.secondaries[0].stats.perTarget, SWARM_EACH);
  assert.ok(typed(events, 'missile').some((e) => e.owner === 'enemy' && e.count === 5), 'his swarm');
});

test('his star takes three quarters of what meets it, from the front alone, for its seconds and again only after its rest', () => {
  const ship = { guarding: createPost(), flight: { quaternion: guard(watchSim()).flight.quaternion.clone().identity() } };
  let open = 0, ups = 0;
  for (let t = 0; t < POST.lasts + POST.rests + 1; t += DT) {
    if (stepPost(ship.guarding, true, DT)) ups++;
    if (ship.guarding.open >= 0.5) open += DT;
  }
  assert.equal(ups, 2);
  assert.ok(Math.abs(open - POST.lasts) < 1.1);
  ship.guarding.open = 1;
  assert.equal(postTakes(ship, new Vector3(0, 0, 1), null), POST.takes, 'from ahead');
  assert.equal(postTakes(ship, new Vector3(0, 0, -1), null), 1, 'from behind');
  assert.equal(postTakes(ship, null, new Vector3(1, 0, 0.1)), 1, 'from beside');
  ship.guarding.open = 0;
  assert.equal(postTakes(ship, new Vector3(0, 0, 1), null), 1);
});

test('beaten with his rails alight, he does not fire the slug', () => {
  for (const seed of [1, 2, 3]) {
    const sim = watchSim({ seed }), foe = guard(sim), f = sim.player.flight;
    const before = { each: () => { f.position.copy(new Vector3(0, 0, -200).applyQuaternion(foe.flight.quaternion).add(foe.flight.position)); } };
    fly(sim, () => foe.kit.glint > 0.2, { ...before, seconds: 30 });
    assert.ok(foe.kit.glint > 0.2, 'his rails are alight');
    beat(sim);
    assert.ok(sim.mission.done);
    const after = fly(sim, (s) => s.mission.beaten > 6, before);
    assert.equal(after.filter((e) => ['shot', 'missile', 'lockWarn'].includes(e.type) && e.id === foe.id).length, 0);
  }
});

test('beaten as his missiles paint you, he sends none', () => {
  const sim = watchSim({ seed: 2 }), foe = guard(sim), f = sim.player.flight, [swarm] = foe.kit.secondaries;
  const before = { each: () => { f.position.copy(new Vector3(0, 0, sim.time % 10 < 5 ? -200 : 200) // now before him, now behind: his swarm waits its turn after the gun
    .applyQuaternion(foe.flight.quaternion).add(foe.flight.position)); } };
  fly(sim, () => swarm.phase === 'painting', before);
  assert.equal(swarm.phase, 'painting');
  beat(sim);
  const after = fly(sim, (s) => s.mission.beaten > 6, before);
  assert.equal(after.filter((e) => ['shot', 'missile', 'lockWarn'].includes(e.type)).length, 0);
});

/** You `off` from him in his own frame (he looks along -z), going at `vel` in the world, for `seconds`; what happened, each event with when. */
function held(sim, off, seconds, { vel = null, hurt = null } = {}) {
  const him = guard(sim), out = [];
  for (let t = 0; t < seconds; t += DT) {
    const p = sim.player.flight;
    p.position.copy(him.flight.position).add(new Vector3(...off).applyQuaternion(him.flight.quaternion));
    if (vel) p.velocity.copy(vel);
    if (hurt) him.dmg.hull = hurt * him.dmg.hullMax, him.dmg.shield = 0;
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) out.push({ ...e, at: sim.time });
  }
  return out;
}
const his = (sim, events, type) => events.filter((e) => e.type === type && e.id === guard(sim).id);

test('he lays his gun as its rails light, at where you will be if you fly on: his slug goes there, and a break leaves it behind', () => {
  const off = (breaks) => {
    const sim = watchSim(), him = guard(sim), p = sim.player.flight;
    fly(sim, () => sim.time > 6.1);
    p.position.copy(him.flight.position).add(new Vector3(0, 0, -220).applyQuaternion(him.flight.quaternion));
    const across = new Vector3(1, 0, 0).applyQuaternion(him.flight.quaternion);
    let lit = false;
    for (let t = 0; t < 8; t += DT) {
      sim.step(DT, controls(sim, { aimDir: lit && breaks ? across.clone().negate() : across.clone(), throttle: 1, boost: lit && breaks }));
      for (const e of sim.drainEvents()) {
        if (e.id !== him.id) continue;
        if (e.type === 'glint') lit = true;
        if (e.type !== 'shot' || e.weapon !== 'rail') continue;
        const to = p.position.clone().sub(e.pos);
        return to.projectOnPlane(e.dir).length(); // how far by it goes
      }
    }
    return null;
  };
  const on = off(false), broken = off(true);
  assert.ok(on !== null && broken !== null && broken > on + 5, `${on} by one who flies on, ${broken} by one who breaks`);
});

test('the living hull on him wakes as he is hurt: near him it glows, then throws its thorns, and not before, nor at one far off', () => {
  const quiet = watchSim(), hurt = watchSim(), far = watchSim();
  assert.equal(his(quiet, held(quiet, [-120, 0, 40], 12), 'thornWind').length, 0);
  const events = held(hurt, [-120, 0, 40], 12, { hurt: 0.7 }), winds = his(hurt, events, 'thornWind'), thrown = his(hurt, events, 'shot').filter((e) => e.kind === 'barb');
  assert.ok(winds.length >= 2 && thrown.length >= winds.length - 1);
  thrown.forEach((e, i) => assert.ok(Math.abs(e.at - winds[i].at - THORNS.wind) < 2 * DT));
  assert.equal(his(far, held(far, [0, 0, THORNS.near + 60], 12, { hurt: 0.7 }), 'thornWind').length, 0);
});

test('the thorns are seen coming: a green light on the grown side of him that swells till they fly', () => {
  const him = guard(watchSim()), entry = { ship: him, mesh: { position: him.flight.position, quaternion: him.flight.quaternion }, own: {} };
  const shown = (glows) => {
    const out = [];
    him.guarding.glows = glows;
    thornLight(entry, 1, { lamp: (p, size) => out.push({ x: p.clone().sub(him.flight.position).applyQuaternion(him.flight.quaternion.clone().invert()).x, size }) });
    return out;
  };
  assert.deepEqual(shown(0), []);
  const [low] = shown(0.1), [high] = shown(1);
  assert.ok(low.x < 0 && high.size > 2 * low.size);
});

test('nearly beaten he presses you: a second slug on the heels of each, its rails alight before it too', () => {
  const sim = watchSim(), events = held(sim, [0, 0, -200], 20, { hurt: 0.3 }), slugs = his(sim, events, 'shot').filter((e) => e.weapon === 'rail'), lit = his(sim, events, 'glint');
  assert.ok(slugs.length >= 6 && lit.length >= slugs.length);
  const gaps = slugs.slice(1).map((e, i) => e.at - slugs[i].at);
  assert.ok(gaps.filter((g) => Math.abs(g - STAGES.again) < 2 * DT).length >= 2, gaps.map((g) => g.toFixed(2)).join());
});

test('a shot at his star he answers with a slug; one round it he does not', () => {
  const answers = (side) => {
    const sim = watchSim(), him = guard(sim);
    fly(sim, () => sim.time > 8);
    him.guarding.left = POST.lasts;
    him.guarding.open = 1;
    him.kit.glint = 0;
    const nose = new Vector3(0, 0, side).applyQuaternion(him.flight.quaternion), from = him.flight.position.clone().addScaledVector(nose, him.radius + 4);
    sim.player.flight.position.copy(from).addScaledVector(nose, 500);
    sim.projectiles.spawn({ pos: from, vel: nose.multiplyScalar(-400).add(him.flight.velocity), damage: 5, owner: 'player', life: 1, radius: 0.6 });
    return fly(sim, () => false, { seconds: 0.1 }).filter((e) => e.type === 'glint' && e.id === him.id).length;
  };
  assert.equal(answers(-1), 1);
  assert.equal(answers(1), 0);
  assert.ok(ANSWERS.light >= 0.4, 'time to break from it');
});

test('the same sector goes the same way', () => {
  const end = () => { const sim = watchSim(); fly(sim, (s) => s.mission.elapsed > 20); return [guard(sim).flight.position.toArray(), sim.player.dmg.shield, sim.drainEvents().length]; };
  assert.deepEqual(end(), end());
});
