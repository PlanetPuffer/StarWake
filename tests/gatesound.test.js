// The Gate's sounds (src/audio/gate.js) and when they are heard (gateear.js): a sign of its own to every attack, as long as its tell, told
// from every other by its picture (soundshape.js), from where it comes; the changes of it, what it loses, its last stand and its end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { ENDS, GATE_SOUNDS } from '../src/audio/gate.js';
import { armsGo, createGateEar, toOpen } from '../src/audio/gateear.js';
import { createHearing } from '../src/audio/hearing.js';
import { DUCKS } from '../src/audio/mix.js';
import { levelOf } from '../src/audio/sheet.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { begin } from '../src/sim/gateattacks.js';
import { THROWN } from '../src/sim/gatebroken.js';
import { GATE, changeOf } from '../src/sim/gatebody.js';
import { deadArc } from '../src/sim/gateheart.js';
import { BURNS, FIRE } from '../src/sim/gateshapes.js';
import { bring, gateFight, shootOffInFlight, still } from './gatekit.js';
import { ATTACKS, SIDES, gate } from './gateways.js';
import { DT, controls } from './simkit.js';
import { apart, clear, drawn } from './soundshape.js';
import { WAYS } from './soundways.js';

/** Each attack's sign and what it does, by the kind of its fire. */
const OF = {
  wall: ['gateSignWall', 'gateFire'], arms: ['gateSignWheel', 'gateFire'], lid: ['gateSignLid', 'gateFire'], hollow: ['gateSignHollow', 'gateFire'], filled: ['gateSignFilled', 'gateFire'], face: ['gateSignDoor', 'gateRush'],
  war: ['gateSignWar', 'gateBattery'], slot: ['gateSignFuses', 'gateBattery'], wheel: ['gateSignStar', 'gateRush'], rope: ['gateSignRope', 'gateWrings'], cut: ['gateSignBlade', 'gateSlash'], ship: ['gateSignThreads', 'gateRush'],
  mill: ['gateSignStones', 'gateClaps'], geysers: ['gateSignKnocks', 'gateSpouts'], lane: ['gateSignLeap', 'gateRush'], petals: ['gateSignPetals', 'gateFire'], whole: ['gateSignWhole', 'gateIsWhole'],
};
const stageOf = (what) => ATTACKS[what].likes.findIndex((l) => l > 0) + 1;
/** `sim` with its Gate and an ear on it: `on(seconds, each)` flies you on, and `list` is what was heard, `{ t, name, args, place }`. */
function listened({ sim, boss }) {
  const list = [], camera = new PerspectiveCamera(), audio = new Proxy({}, { get: (_, name) => (...args) => {
    if (name === 'cut') { list.push({ t: sim.time, name, args }); return; }
    assert.ok(GATE_SOUNDS[name], `${name} is none of its own`);
    assert.equal(args.length, SOUNDS[name].takes + 1, name);
    list.push({ t: sim.time, name, args: args.slice(0, -1), place: { ...args.at(-1) } });
  } }), ear = createGateEar(audio, createHearing(camera));
  const events = [];
  const on = (seconds, each = null) => {
    for (let t = 0; t < seconds; t += DT) {
      sim.player.dmg.hull = 1e6;
      sim.step(DT, controls(sim, { throttle: 0 }));
      camera.position.copy(sim.player.flight.position);
      camera.quaternion.copy(sim.player.flight.quaternion);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'greatgate') { events.push({ ...ev, t: sim.time }); ear.told(ev, sim); }
        if (ev.type === 'explode' && ev.role === 'greatgate' && ev.id >= 0) ear.ends(ev, sim);
      }
      ear.listen(sim);
      if (each?.() === true) return;
    }
  };
  return { sim, boss, list, events, on, named: (name) => list.filter((h) => h.name === name) };
}
/** Attack `what` taken at you and heard till it is over; `act` what it was. */
function taken(what, { form = null, ...more } = {}) {
  const { near, far } = ATTACKS[what], kit = gate({ stage: stageOf(what), at: new Vector3(0, 0, -(near + far) / 2), ...more }), h = listened(kit);
  for (const gun of kit.boss.ai.guns) gun.t = Infinity;
  if (form) kit.boss.ai.filled = form === 'filled';
  if (what === 'whole') kit.boss.ai.whole = 'due';
  const act = begin(kit.boss, what, kit.sim.player), first = act.fire;
  let lit = first;
  h.on(40, () => { lit ??= act.fire; if (act.mode !== 'set') act.chains = false; if (kit.boss.ai.act !== act) kit.boss.ai.rest = Infinity; return act.mode !== 'set' && kit.boss.ai.act !== act && kit.boss.ai.fire.length === 0; });
  return { ...h, act, lit };
}

test('every attack has a sign of its own, begun as its tell is and as long, and a sound as it comes; none is borrowed', () => {
  const kinds = [...Object.keys(ATTACKS).filter((what) => what !== 'barrel').map((what) => [what]), ['barrel', 'hollow'], ['barrel', 'filled']];
  assert.equal(new Set(Object.values(OF).map(([sign]) => sign)).size, 17);
  for (const [what, form] of kinds) {
    const h = taken(what, { form }), sign = h.events.find((e) => e.what === 'sign'), fires = h.events.find((e) => e.what === 'fires');
    assert.ok(sign && fires, `${what} never came`);
    const [name, does] = OF[sign.kind], said = h.named(name);
    assert.ok(said.length >= 1 && said[0].t === sign.t, `${what}: its sign is ${h.list.map((l) => l.name)}`);
    assert.ok(Math.abs(said[0].args[0] - (fires.t - sign.t)) < 0.06, `${what}: its sign lasts ${said[0].args[0]} s and it comes in ${(fires.t - sign.t).toFixed(2)}`);
    assert.ok(said[0].place.near >= 0.35, `${what}: ${said[0].place.near}`);
    assert.ok(h.named(does).some((l) => l.t === fires.t), `${what}: ${does} was not heard as it came`);
    for (const other of Object.values(OF)) if (other[0] !== name) assert.equal(h.named(other[0]).length, 0, `${what}: ${other[0]}`);
  }
});

const PICTURES = Object.fromEntries(Object.entries(WAYS).filter(([name]) => SOUNDS[name]?.bus === 'warn').flatMap(([name, ways]) => Object.values(ways).map((args) => [`${name} ${args}`, drawn(SOUNDS[name], args, levelOf(name, ...args))])));
const SIGNS = Object.fromEntries(Object.values(OF).map(([name]) => [name, PICTURES[`${name} ${Object.values(WAYS[name])[0]}`]]));
/** The two of the Devilfish's signs that are most alike have this much not in common: the owner's ear has told those apart. */
const YARD = (() => {
  const signs = ['rayLights', 'rayRolls', 'rayOpens', 'rayEye', 'rayCoils', 'rayWings', 'rayDives', 'rayBurns', 'rayWhets', 'rayCalls'].map((name) => PICTURES[`${name} ${Object.values(WAYS[name])[0]}`]);
  return Math.min(...signs.flatMap((a, i) => signs.slice(i + 1).map((b) => apart(a, b))));
})();

test('no two signs are nearer to each other, by their pictures, than the two nearest of the Devilfish', () => {
  const names = Object.keys(SIGNS);
  assert.ok(apart(SIGNS.gateSignWall, SIGNS.gateSignWall) === 0 && apart(SIGNS.gateSignStones, PICTURES['gateSignStones 2.4,1']) < YARD, 'a sound is itself, and the two wheels of the millstones are a pair');
  for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) assert.ok(apart(SIGNS[a], SIGNS[b]) >= YARD, `${a} and ${b}: ${apart(SIGNS[a], SIGNS[b]).toFixed(2)}, and ${YARD.toFixed(2)} is asked`);
});

test('…nor nearer to any other warning of the game than 0.4', () => {
  const theirs = [...Object.entries(PICTURES), ...Object.entries(SOUNDS).filter(([, s]) => s.bus === 'warn' && s.takes === 0).map(([name, s]) => [name, drawn(s, [], levelOf(name))])].filter(([name]) => !GATE_SOUNDS[name.split(' ')[0]]);
  assert.ok(theirs.length > 60);
  for (const [a, picture] of Object.entries(SIGNS)) for (const [b, other] of theirs) assert.ok(apart(picture, other) >= 0.4, `${a} and ${b}: ${apart(picture, other).toFixed(2)}`);
});

test('two at once: whatever else of its stage may still be sounding as a sign begins, half of what the sign is known by stands over it', () => {
  const WARNED = -20 * Math.log10(DUCKS.warn.blasts); // dB a warning turns the blasts down
  // What each attack that gives way to the next while it still sounds is heard as, and the soonest after that the next sign may begin (the lid: whoever it is for has been out from under it 0.6 s).
  const LETS_GO = { wall: ['gateFire', [2.6, 0], ATTACKS.wall.does], lid: ['gateFire', [4.2, 0.45], 0.6], slot: ['gateBattery', [3.3, 1], ATTACKS.slot.does], letgo: ['gateRush', [2, 0.7], ATTACKS.letgo.does],
    millstones: ['gateClaps', [2.2], ATTACKS.millstones.does], cuts: ['gateSlash', [], FIRE.cut.swing] };
  // The rest are over with their attack, and so is their sound; or have gone by (`does` is Infinity).
  const WHOLE = { pinwheel: ['gateFire', [3.9, 0.25]], barrel: ['gateFire', [2.8, 1]], oldwar: ['gateBattery', [4, 0]], rope: ['gateWrings', [2.2]], geysers: ['gateSpouts', [12, 0.2]], flower: ['gateFire', [3.8, 0.8]] };
  for (const [what, [sound, args]] of Object.entries(WHOLE)) assert.ok(drawn(SOUNDS[sound], args).length * 0.1 <= ATTACKS[what].does + 0.11, `${what} is still heard as the next sign may begin`);
  const kindsOf = (what) => (what === 'barrel' ? ['hollow', 'filled'] : [ATTACKS[what].fire]);
  let judged = 0;
  for (let stage = 0; stage < 5; stage++) for (const [what, [sound, args, from]] of Object.entries(LETS_GO)) {
    if (!(ATTACKS[what].likes[stage] > 0)) continue;
    const fire = drawn(SOUNDS[sound], args, levelOf(sound, ...args));
    for (const next of Object.keys(ATTACKS)) for (const kind of kindsOf(next)) {
      if (next === what || !(ATTACKS[next].likes[stage] > 0)) continue;
      const stands = clear(SIGNS[OF[kind][0]], fire, WARNED, from);
      judged++;
      assert.ok(stands >= 0.5, `stage ${stage + 1}: ${(100 * stands).toFixed(0)}% of the sign of ${kind} stands over ${what}`);
    }
  }
  assert.ok(judged >= 20, `${judged} pairs`);
});

test('what is under it all hides no sign, in any stage', () => {
  for (let stage = 1; stage <= 5; stage++) {
    const bed = drawn(SOUNDS.gateBed, [stage], levelOf('gateBed', stage));
    for (const [kind, [name]] of Object.entries(OF)) if (Object.values(ATTACKS).some((a) => a.likes[stage - 1] > 0 && (a.fire ?? kind) === kind)) assert.ok(clear(SIGNS[name], bed) >= 0.9, `${name} in stage ${stage}: ${clear(SIGNS[name], bed).toFixed(2)}`);
  }
});

test('the wall calls you to its open slice: where it says, nothing burns as the wall comes by, and it falls silent once it has', () => {
  for (const seed of [5, 6, 7, 8]) {
    const h = taken('wall', { seed }), calls = h.named('gateOpenSide');
    assert.ok(calls.length >= 4, `${calls.length} calls`);
    assert.ok(calls.every(({ place, args: [up] }) => place.near >= 0.6 && Math.abs(up) <= 1));
  }
  const kit = gate({ stage: 1, at: new Vector3(0, 0, -840) }), h = listened(kit), { player } = kit.sim, act = begin(kit.boss, 'wall', player), to = new Vector3();
  let there = null, burnt = false, last = false, inIt = false;
  h.on(20, () => {
    const f = act.fire;
    if (!f) return false;
    if (f.t > 0.5 && !there) { toOpen(f, player.flight, to); there = to.clone().add(player.flight.position); assert.ok(to.length() > 50, 'you are not in it to begin with'); }
    if (there) { player.flight.position.copy(there); player.flight.velocity.set(0, 0, 0); burnt ||= f.struck.has(player.id); last = toOpen(f, player.flight, to); if (last) { inIt ||= to.length() === 0; assert.ok(to.length() < 120, `it moves off by ${to.length()}`); } }
    return f.t > 5;
  });
  assert.ok(there && !burnt && !last && inIt, 'and in it, it says so');
});

test('the pinwheel sounds from where its arms come from, whichever side of you it stands', () => {
  let most = 0;
  for (const way of SIDES) {
    const kit = gate({ stage: 1, at: way.clone().multiplyScalar(880) }), h = listened(kit), act = begin(kit.boss, 'pinwheel', kit.sim.player), { flight } = kit.sim.player, camera = new PerspectiveCamera();
    flight.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2)); // (you on your side: what goes over you goes by you)
    h.on(20, () => act.mode === 'tell');
    camera.position.copy(flight.position);
    camera.quaternion.copy(flight.quaternion);
    const { side } = createHearing(camera)(armsGo(act.fire, flight.position, new Vector3()).multiplyScalar(-300).add(flight.position));
    assert.ok(Math.abs(h.named('gateSignWheel')[0].place.side - side) < 0.02);
    most = Math.max(most, Math.abs(side));
  }
  assert.ok(most > 0.4, `${most}`);
});

test('…and that is where they come from: they reach a place on that side of you first', () => {
  const kit = gate({ stage: 1, at: new Vector3(0, 0, -880) }), h = listened(kit), act = begin(kit.boss, 'pinwheel', kit.sim.player);
  h.on(20, () => act.fire?.t > FIRE.arms.warns + 2);
  const f = act.fire, p = new Vector3(), go = armsGo(f, p.copy(kit.sim.player.flight.position), new Vector3());
  const burns = (at, turned) => { p.copy(at).sub(f.at).applyQuaternion(f.turn.clone().conjugate()); return BURNS.arms(f, p.applyAxisAngle(new Vector3(0, 0, 1), -turned), 3, DT, at) > 0; };
  const out = new Vector3(900, 0, 0).applyQuaternion(f.turn).add(f.at), side = armsGo(f, out, new Vector3());
  const reaches = (at) => { for (let a = 0; a < 1.2; a += 0.01) if (!burns(at, 0) && burns(at, a)) return a; return null; };
  let judged = 0;
  for (let k = 0; k < 40; k++) {
    const at = out.clone().sub(f.at).applyAxisAngle(new Vector3(0, 0, 1).applyQuaternion(f.turn), k * 0.157).add(f.at);
    armsGo(f, at, side);
    const before = reaches(at.clone().addScaledVector(side, -60)), after = reaches(at.clone().addScaledVector(side, 60));
    if (before !== null && after !== null && Math.abs(before - after) < 0.5) { judged++; assert.ok(before < after, `at ${k}: ${before} and ${after}`); }
  }
  assert.ok(judged > 8 && go.length() > 0.99, `${judged} places`);
  // …and that it is so of its ring as it flies: a place on it goes the way they are said to go.
  const was = new Vector3(545, 0, 0).applyQuaternion(kit.boss.flight.quaternion), from = kit.boss.flight.quaternion.clone();
  h.on(0.1);
  assert.ok(from.angleTo(kit.boss.flight.quaternion) > 0.01);
  assert.ok(new Vector3(545, 0, 0).applyQuaternion(kit.boss.flight.quaternion).sub(was).dot(armsGo({ turn: from, at: new Vector3() }, was, side)) > 0);
});

test('what is for a wingman is only as loud as it is near, and calls you to no side', () => {
  const kit = gate({ stage: 1, at: new Vector3(0, 0, -840) }), h = listened(kit), { sim, boss } = kit;
  const f = { kind: 'wall', of: 'wall', t: 0, at: boss.flight.position.clone(), turn: boss.flight.quaternion.clone(), who: { wing: true, flight: sim.player.flight }, struck: new Map() };
  boss.ai.act = { what: 'wall', fire: f };
  const ear = createGateEar({ gateSignWall: (...a) => h.list.push({ name: 'gateSignWall', place: { ...a.at(-1) } }) }, createHearing(new PerspectiveCamera()));
  ear.told({ what: 'sign', of: 'wall', kind: 'wall', id: boss.id, mate: true }, sim);
  assert.ok(h.named('gateSignWall')[0].place.near < 0.1);
  boss.ai.act = null;
  boss.ai.fire.push(Object.assign(f, { t: 1, rides: null }));
  h.on(1);
  assert.ok(boss.ai.fire.includes(f) && h.named('gateOpenSide').length === 0);
});

/** Your shot at its ring, flying: it takes what is left of its hull over a mark. */
function shot(sim, boss) {
  Object.assign(boss.dmg.staying, { heat: 0, spare: 1e6, seal: 0 });
  sim.projectiles.spawn({ pos: new Vector3(300, 250, -900).add(boss.flight.position), vel: new Vector3(0, 0, 900), damage: 60, owner: 'player', life: 2, radius: 0.6 });
}
test('its ways are heard: each change of stage as long as it is, over whatever it was at; a part shot off; its engine as a horn comes home', () => {
  const kit = gateFight({ off: new Vector3(0, 0, -1400) }), h = listened(kit), { sim, boss } = kit;
  h.on(0.2);
  for (const [stage, name] of [[2, 'gateWakes'], [3, 'gateUnfolds'], [4, 'gateBreaks'], [5, 'gateBares']]) {
    const parts = h.named('gateTears').length;
    boss.dmg.hull = BOSS_PHASES.greatgate[stage - 1].at * boss.dmg.hullMax + 1;
    shot(sim, boss);
    h.on(changeOf(stage - 1) + 1.5);
    assert.deepEqual(h.named(name).map((l) => l.args), [[changeOf(stage - 1)]], name);
    assert.equal(h.list[h.list.findIndex((l) => l.name === name) - 1].name, 'cut');
    assert.equal(h.named('gateTears').length, parts, `nothing is shot off it as it comes to stage ${stage}`);
    if (stage !== 3) continue;
    const horn = boss.parts.find((p) => p.role === 'gatehorn');
    shootOffInFlight(sim, boss, horn);
    h.on(7);
    assert.equal(h.named('gateTears').length, parts + 1);
    assert.ok(h.named('gateStrayTurns').length === 1, 'and on its way home');
  }
  h.on(20);
  assert.ok(h.named('gateHusk').length === 2, 'its dead ring, now and then');
  const beds = h.named('gateBed');
  assert.deepEqual([...new Set(beds.map((l) => l.args[0]))], [1, 2, 3, 4, 5]);
  assert.ok(beds.every((l, i) => i === 0 || l.t - beds[i - 1].t >= 3.9 || h.list.some((c) => c.name === 'cut' && c.t >= beds[i - 1].t && c.t <= l.t)), 'one bed at a time');
});

test('a ship it threw dies behind you, burning as long as she burns', () => {
  const h = taken('letgo');
  h.on(12);
  assert.deepEqual(h.named('gateShipDies').map((l) => l.args), [[THROWN.burns]]);
  assert.equal(h.named('gateTears').length, 0, 'thrown is not shot off');
});

test('the wreck it leaps for answers from where that lies, and the two wheels sound from where each will stand', () => {
  /** What a sound at `to` is heard as from where you were as the sign began. */
  const heardAt = (what, watch, at = new Vector3(700, 0, -900)) => {
    const kit = gate({ stage: stageOf(what), at }), h = listened(kit), { player } = kit.sim, act = begin(kit.boss, what, player), camera = new PerspectiveCamera();
    h.on(40, () => {
      if (act.mode === 'set') return false;
      camera.position.copy(player.flight.position);
      camera.quaternion.copy(player.flight.quaternion);
      watch({ ...h, act, boss: kit.boss, side: (pos) => createHearing(camera)(pos).side });
      return true;
    });
  };
  let answered = 0;
  for (const way of SIDES) heardAt('spring', ({ act, boss, named, side }) => {
    assert.equal(named('gateWreckAnswers').length, Number(act.fire.wreck !== null));
    if (act.fire.wreck !== null) { answered++; assert.ok(Math.abs(named('gateWreckAnswers')[0].place.side - side(deadArc(boss.ai, act.fire.wreck, new Vector3()))) < 0.02); }
    assert.ok(Math.abs(named('gateSignLeap')[0].place.side - side(boss.flight.position)) < 0.02);
  }, way.clone().multiplyScalar(1150));
  assert.ok(answered > 0, 'a wreck answered');
  let apartBy = 0;
  heardAt('millstones', ({ act: { fire }, named, side }) => {
    const wheels = named('gateSignStones'), there = [fire.at, new Vector3(0, 0, -fire.wide).applyQuaternion(fire.turn).add(fire.at)].map(side);
    assert.deepEqual(wheels.map((l) => l.args[1]), [0, 1]);
    wheels.forEach((l, i) => assert.ok(Math.abs(l.place.side - there[i]) < 0.02, `wheel ${i}: ${l.place.side}, and it is at ${there[i]}`));
    apartBy = Math.abs(there[0] - there[1]);
  });
  assert.ok(apartBy > 0.2, `${apartBy}`);
});

test('what it had let go is heard on through a change of stage, and what came out of its body is not', () => {
  const cuts = (what, stage, into = 0.3) => {
    const kit = gate({ stage, at: new Vector3(0, 0, -(ATTACKS[what].near + ATTACKS[what].far) / 2) }), h = listened(kit), act = begin(kit.boss, what, kit.sim.player);
    h.on(40, () => act.fire && act.fire.t > FIRE[act.fire.kind].warns + into);
    assert.ok(act.fire, `${what} never came`);
    const { place } = h.named(OF[act.fire.kind][1])[0], from = h.list.length;
    kit.sim.wearGate(stage + 1);
    h.on(0.2);
    assert.ok(h.list.slice(from).some((l) => Object.values({ 2: 'gateWakes', 3: 'gateUnfolds', 4: 'gateBreaks', 5: 'gateBares' }).includes(l.name)), 'it changes');
    assert.ok(h.list.slice(from).some((l) => l.name === 'gateBed'), 'its bed comes in anew');
    return h.list.slice(from).some((l) => l.name === 'cut' && l.args[0] === place.of);
  };
  assert.deepEqual([cuts('wall', 1), cuts('slot', 2), cuts('letgo', 4)], [false, false, false]);
  assert.deepEqual([cuts('millstones', 4, 2.4), cuts('millstones', 4), cuts('cuts', 3)], [false, true, false], 'the ring of fire that goes out as they have clapped; and not, if they never do');
  assert.deepEqual([cuts('lid', 1), cuts('oldwar', 2), cuts('geysers', 4)], [true, true, true]);
});

test('its last quarter, its killing blow, and it stands open: a sound each, once, and then nothing at all', () => {
  const kit = gateFight({ off: new Vector3(0, 0, -900) }), { sim, boss } = kit;
  bring(sim, boss, 5);
  still(boss);
  sim.drainEvents();
  const h = listened(kit);
  h.on(1);
  boss.dmg.hull = 1;
  h.on(0.2);
  assert.equal(h.named('gateLast').length, 1);
  boss.ai.whole = 'done';
  h.on(DT);
  boss.dmg.hull = 1;
  shot(sim, boss);
  h.on(1.5);
  assert.ok(sim.boss === null);
  h.on(GATE.opens + 10);
  const after = h.list.slice(h.list.findIndex((l) => l.name === 'gateDies'));
  assert.deepEqual(after.filter((l) => l.name !== 'cut').map((l) => l.name), ['gateDies', 'gateStands']);
  assert.ok(after.some((l) => l.name === 'cut' && l.args[0] === 'the ship it threw'));
  assert.ok(after.at(-1).t - after[0].t >= ENDS, 'its end is heard out first');
});
