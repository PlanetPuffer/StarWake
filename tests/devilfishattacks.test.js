// The Devilfish's ten attacks (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §3): each hits whoever does nothing about
// it and misses whoever takes its way out, from every side; what a part shot off takes from them; which it takes, and when.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Scene, Vector3 } from 'three';
import { createRayLight } from '../src/render/raylight.js';
import { forwardOf } from '../src/sim/flight.js';
import { flyRay } from '../src/sim/devilfishflight.js';
import { begin } from '../src/sim/devilfishmind.js';
import { STUDS } from '../src/gen/warships/devilfishrig.js';
import { SEEKERS, lampPoint, webOf } from '../src/sim/devilfishattacks.js';
import { bossSim } from './bossquarrykit.js';
import { DEEP, RAY, SIDES, WAYS_OUT, attacked, partOf, ray, without } from './raykit.js';
import { incomingMissiles } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls } from './simkit.js';

const stageOf = (what) => (what === 'wrap' ? 3 : RAY[what].stage);
/** Its hold is another test's. */
const plain = (what) => (what === 'horns' ? { holds: false } : {});
const BODY = { horns: 30, lance: 40, breach: 40, noose: 24, shears: 30, wrap: 70 };

for (const what of Object.keys(RAY)) {
  test(`the ${what}: it hits whoever holds their course, and misses whoever takes the way out, from every side and with no boost`, () => {
    SIDES.forEach((at, i) => {
      for (const throttle of [0, 0.7]) {
        const go = (out, stage = stageOf(what)) => attacked(ray({ at, stage, seed: 5 + i }), what, { throttle, out, extra: plain(what) });
        const held = go(false), gone = go(true), from = `from side ${i} at throttle ${throttle}`;
        assert.ok(held.began !== null, `${from}: it never came`);
        assert.ok(held.landed, `${from}: whoever holds their course is hit`);
        assert.ok(held.warned >= RAY[what].tell - 2 * DT, `${from}: harm ${held.warned?.toFixed(2)} s after its warning began, never before ${RAY[what].tell}`);
        if (BODY[what]) assert.equal(held.hits, 1, `${from}: once`);
        assert.ok(!gone.landed, `${from}: ${gone.lost.toFixed(0)} lost, taking the way out`);
        if (what === 'ripple') assert.ok(!go(true, 2).landed, `${from}: nor by its second sheet`);
      }
    });
  });
}

test('the ripple: beside where you are one gun stays dark, and its lane is clear', () => {
  for (const seed of [5, 6, 7, 8]) {
    let into = null;
    const kit = ray({ seed, at: SIDES[0] });
    const fly = (e) => { // a step aside into the dark lane, as you see it, over the time its bolts take
      if (e.act.ghost && !into) into = e.sim.player.flight.position.clone().sub(e.boss.flight.position).cross({ x: 0, y: 1, z: 0 }).normalize().multiplyScalar(RAY.ripple.aside * e.act.gap[0]);
      if (into && e.act.t < 0.5 && e.act.mode === 'do') e.sim.player.flight.position.copy(e.act.ghost.position).add(into);
    };
    const lit = attacked(ray({ seed, at: SIDES[0] }), 'ripple', { watch({ boss, act }) {
      if (act.mode === 'tell' && act.t > 0.88) assert.equal(boss.ai.lit.ports.filter((k) => k > 0.3).length, 6, 'six of the seven are lit');
    } });
    assert.ok(lit.lost >= 20, 'the lanes beside it are not clear');
    assert.equal(attacked(kit, 'ripple', { watch: fly }).lost, 0, `seed ${seed}: in the dark gun's lane`);
  }
});

test('the ripple is laid along the level turn you fly, never more steeply up as you pull up: over it stays the way out', () => {
  const kit = ray({ at: SIDES[0] }), { player } = kit.sim, turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.5);
  let laid = null;
  // Round to one side and up, all the while.
  attacked(kit, 'ripple', { throttle: 1, hands: () => ({ aimDir: forwardOf(player.flight.quaternion, new Vector3()).setY(0).normalize().applyQuaternion(turned).setY(0.6).normalize() }), watch({ act }) { laid ??= act.ghost?.turn.clone() ?? null; } });
  assert.ok(Math.hypot(laid.x, laid.z) > 3, `${Math.hypot(laid.x, laid.z).toFixed(1)} round, as they turn`);
  assert.equal(laid.y, 0);
});

test('the drill, before one who flies right at it, never turns its tail to them; and so near that its lanes leave no way between them it is over', () => {
  for (const at of [new Vector3(0, 0, -700), new Vector3(500, 40, -500), new Vector3(-500, -40, 500)]) {
    const kit = ray({ at }), { player, projectiles } = kit.sim, to = new Vector3();
    let near = Infinity, fired = 0, faced = 1, most = 0;
    attacked(kit, 'drill', { throttle: 1, hands: (boss) => ({ aimDir: boss.flight.position.clone().sub(player.flight.position).normalize(), boost: true }), watch({ boss, act }) {
      if (act.mode !== 'do' || boss.ai.act !== act) return;
      const off = to.copy(player.flight.position).sub(boss.flight.position).length();
      let newest = 0; // the life left of the last bolt fired
      projectiles.forEachActive((b) => { if (b.kind === 'quill') newest = Math.max(newest, b.life); });
      most = Math.max(most, newest);
      if (off >= RAY.drill.passes) faced = Math.min(faced, forwardOf(boss.flight.quaternion, new Vector3()).dot(to) / off);
      near = Math.min(near, off);
      if (newest > most - 1.5 * DT) fired++;
    } });
    assert.ok(faced > 0.4, `its nose ${faced.toFixed(2)} toward them at the least`);
    assert.ok(fired > 5 && near > RAY.drill.passes - 10 && near < RAY.drill.passes + 60, `it fired in ${fired} steps, down to ${near.toFixed(0)} off`);
    assert.notEqual(kit.boss.ai.act?.what, 'drill');
  }
});

test('its horns are turned on where you will be as they shut, not aside along its own way: they meet one who holds a turn round it', () => {
  for (const seed of [5, 6, 7]) {
    const kit = ray({ seed, at: SIDES[0] }), { player } = kit.sim;
    let aside = null;
    attacked(kit, 'horns', { throttle: 1, extra: { holds: false }, hands: (boss) => ({ aimDir: new Vector3(0.3, 1, 0.2).cross(player.flight.position.clone().sub(boss.flight.position)).normalize() }), watch({ boss, act }) {
      if (act.shut && aside === null) aside = forwardOf(boss.flight.quaternion, new Vector3()).angleTo(act.ghost.position.clone().sub(boss.flight.position));
    } });
    assert.ok(aside !== null && aside < 0.05, `seed ${seed}: ${aside?.toFixed(3)} rad off`);
  }
});

test('an attack it gave up on it has not shown you', () => {
  const { sim, boss } = ray({ at: new Vector3(0, 0, -1400), stage: 3 }), { ai } = boss;
  ai.rest = Infinity;
  sim.step(DT, controls(sim));
  begin(boss, 'noose', sim.player, 3);
  ai.last = ['whip', 'shears', 'cross', 'ripple']; // nor does it do a short one meanwhile
  ai.act.t = 9; // out of patience
  sim.step(DT, controls(sim));
  assert.ok(ai.act?.what !== 'noose' && 'noose' in ai.used && !ai.shown.has('noose'));
  const kit = ray({ at: SIDES[0] });
  attacked(kit, 'whip');
  assert.ok(kit.boss.ai.shown.has('whip'));
});

test('one shown to a wingman it has not shown you; and what it has not shown you it takes sooner, though it has given it up before', () => {
  const kit = ray({ at: SIDES[0] }), mate = Object.create(kit.sim.player); // someone else, just where you are
  attacked(kit, 'whip', { seconds: 6, watch({ act }) { act.who = act.mode === 'set' ? mate : act.who; } });
  assert.ok(kit.boss.ai.last.includes('whip') && !kit.boss.ai.shown.has('whip'));
  const taken = (unshown) => {
    let n = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { sim, boss } = ray({ stage: 3, seed }), { ai } = boss, all = Object.keys(RAY);
      Object.assign(ai, { rest: 0, used: Object.fromEntries(all.map((what) => [what, -9])), shown: new Set(all.filter((what) => what !== unshown)) });
      sim.step(DT, controls(sim));
      if (ai.act?.what === 'cross') n++;
    }
    return n;
  };
  const seen = taken(null), fresh = taken('cross');
  assert.ok(fresh > seen + 8, `${fresh} of 40 times, ${seen} once shown`);
});

test('with a wing off it comes about slower to that side of the way it flies, however far aside its face is', () => {
  const turned = (lost) => { // flying on ahead (-z), its nose 1.2 rad to its left, it wants to go half way there
    const { boss } = ray(), { flight: f, ai } = boss;
    f.velocity.set(0, 0, -170);
    f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), 1.2);
    Object.assign(ai.fly, { pace: 170, turn: 1, slip: 1, face: forwardOf(f.quaternion, new Vector3()) });
    ai.fly.faced.copy(ai.fly.face);
    ai.fly.way.set(-Math.sin(0.6), 0, -Math.cos(0.6));
    ai.lost[lost] = true;
    flyRay(boss, DT);
    return Math.atan2(-f.velocity.x, -f.velocity.z);
  };
  assert.ok(Math.abs(turned('wingL') / turned('wingR') - 2 / 3) < 0.02, `${turned('wingL')} and ${turned('wingR')}`);
});

test('what it has not shown you yet in a fight comes sooner: every one of them, held in its last stage, in its first thirteen', () => {
  let missed = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { sim, boss } = ray({ stage: 3, seed }), came = new Set();
    let n = 0, last = null;
    for (let t = 0; t < 180 && n < 13; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      const { act } = boss.ai;
      if (act && act !== last && act.mode !== 'set') { came.add(act.what); last = act; n++; }
    }
    missed += Object.keys(RAY).filter((what) => what !== 'lance' && !came.has(what)).length; // (the lance is for whoever is behind it)
  }
  assert.equal(missed, 0, `${missed} of 54 never came`);
});

test('a wing shot off takes its guns: a ripple of three with none dark; both gone, no noose; both horns, no horns or shears; the tail, no lance or whip', () => {
  const kit = ray({ stage: 3 });
  without(kit.boss, ['wing right']);
  let most = 0;
  const cut = attacked(kit, 'ripple', { extra: { side: 1, twice: false }, watch({ boss, act }) { if (act.mode === 'tell') most = Math.max(most, boss.ai.lit.ports.filter((k) => k > 0.3).length); } });
  assert.equal(most, 3);
  assert.equal(cut.events.filter((e) => e.what === 'gun').length, 3);
  const taken = (gone) => {
    const { sim, boss } = ray({ stage: 3, seed: 9 }), all = new Set();
    without(boss, gone);
    boss.dmg.hull = boss.dmg.hullMax;
    for (let t = 0; t < 150; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      if (boss.ai.act) all.add(boss.ai.act.what);
      if (boss.ai.act?.mode === 'set') boss.ai.act.t += DT; // it gives up sooner: we want many
    }
    return all;
  };
  const none = taken([]);
  assert.ok(none.size >= 7, `whole, it has many: ${[...none].join(', ')}`);
  for (const [gone, lost] of [[['wing right', 'wing left'], ['noose']], [['horn right', 'horn left'], ['horns', 'shears']], [['tail'], ['lance', 'whip']]]) {
    const has = taken(gone);
    for (const what of lost) assert.ok(!has.has(what), `without its ${gone.join(' and ')} no ${what}`);
    assert.ok(has.size >= 4, `and still ${[...has].join(', ')}`);
  }
});

test('it never does the same twice running, nor either of its last two, and has new ones each stage; its great move opens the second', () => {
  for (const [stage, only] of [[1, ['ripple', 'drill', 'horns', 'whip', 'lance']], [2, null], [3, null]]) {
    const { sim, boss } = ray({ stage, seed: 3 }), order = [];
    boss.ai.wrapped = stage !== 2;
    let last = null;
    for (let t = 0; t < 180; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      const { act } = boss.ai;
      if (act && act !== last && act.mode !== 'set') { order.push(act.what); last = act; }
    }
    assert.ok(order.length >= 12, `stage ${stage}: ${order.length} in three minutes`);
    order.forEach((what, i) => assert.ok(!order.slice(Math.max(0, i - 2), i).includes(what), `stage ${stage}: ${order.slice(Math.max(0, i - 2), i + 1).join(', ')}`));
    if (only) for (const what of order) assert.ok(only.includes(what), `stage ${stage}: ${what}`);
    if (stage === 2) assert.ok(order.slice(0, 4).includes('wrap'), `its great move comes early in its second stage: ${order.slice(0, 4).join(', ')}`);
    if (stage === 3) assert.ok(order.includes('shears'));
  }
});

test('its horns can hold you: boosting frees you, so does enough shot off a horn, and it lets go by itself', () => {
  const held = (does, hands) => {
    const kit = ray({ stage: 2 });
    let from = null, till = null;
    const r = attacked(kit, 'horns', { extra: { holds: true }, hands, watch({ sim, boss, t }) {
      if (boss.ai.caught && from === null) from = t;
      if (!boss.ai.caught && from !== null && till === null) till = t;
      if (boss.ai.caught) does?.(sim, boss, t - from);
    } });
    return { ...r, kit, time: till - from };
  };
  const left = held();
  assert.ok(Math.abs(left.time - 3) < 0.1, `let go after ${left.time.toFixed(2)} s`);
  const boosted = held(null, (boss) => ({ boost: Boolean(boss.ai.caught) }));
  assert.ok(boosted.time < 1, `boosting: ${boosted.time.toFixed(2)} s`);
  const shot = held((sim, boss, t) => { if (t > 0.5) partOf(boss, 'horn left').dmg.hull = Math.min(partOf(boss, 'horn left').dmg.hull, partOf(boss, 'horn left').dmg.hullMax - 60); });
  assert.ok(shot.time < 0.7, `60 off a horn: ${shot.time.toFixed(2)} s`);
  assert.ok(left.lost > 12 && left.lost < 45, `held all the while: ${left.lost.toFixed(0)}`);
});

test('after its great move its joints stand open, and what lands on its hull does half as much again', () => {
  const took = [0, 2].map((open) => {
    const { sim, boss } = ray({ stage: 3 });
    boss.ai.rest = Infinity;
    sim.step(DT, controls(sim));
    boss.ai.open = open;
    const at = boss.flight.position, from = new Vector3(0, 90, 0).applyQuaternion(boss.flight.quaternion).add(at), was = boss.dmg.hull;
    sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).normalize().multiplyScalar(2400).add(boss.flight.velocity), damage: 4, owner: 'player', life: 0.2, radius: 0.6 });
    for (let k = 0; k < 6; k++) sim.step(DT, controls(sim));
    return was - boss.dmg.hull;
  });
  assert.ok(took[0] > 0 && Math.abs(took[1] / took[0] - RAY.wrap.takes) < 0.01, took.join(' and '));
});

test('only its great move and its hold are said in the centre; the rest in the comms, and once', () => {
  const { sim, boss } = ray(), say = (what, more) => messageFor({ type: 'ray', id: boss.id, what, pos: boss.flight.position, ...more }, sim);
  for (const what of Object.keys(RAY)) {
    const said = say(what, { first: true });
    assert.equal(Boolean(said.centre), what === 'wrap', what);
    if (what !== 'wrap') { assert.ok(said.news); assert.equal(say(what), null, `${what} again`); }
  }
  assert.ok(say('held').centre);
  assert.ok(Object.keys(WAYS_OUT).every((what) => RAY[what]));
});

test('its great move opens the second stage whatever it was getting into place for as that began', () => {
  const setting = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const { sim, boss } = ray({ stage: 1, seed }), order = [];
    boss.ai.wrapped = false;
    let last = null;
    const fly = (seconds, done) => { for (let t = 0; t < seconds && !done?.(); t += DT) { sim.step(DT, controls(sim, { throttle: 0.5 })); const { act } = boss.ai; if (boss.phase === 2 && act && act !== last && act.mode !== 'set') { order.push(act.what); last = act; } } };
    fly(4 + 3 * seed);
    fly(30, () => boss.ai.act?.mode === 'set');
    setting.add(boss.ai.act.what);
    boss.phase = 2;
    fly(45, () => order.includes('wrap'));
    assert.ok(order.includes('wrap') && order.length <= 4, `seed ${seed}: ${order.join(', ')}`);
  }
  assert.ok(setting.size >= 2, [...setting].join());
});

test('a part shot off as it warns, or as it does it, ends what needs it: that is worth your fire', () => {
  for (const [what, gone] of [['lance', ['tail']], ['whip', ['tail']], ['shears', ['horn right', 'horn left']], ['horns', ['horn right', 'horn left']], ['noose', ['wing right', 'wing left']]]) for (const when of ['tell', 'do']) {
    const kit = ray({ stage: 3 });
    let cut = null;
    const { events } = attacked(kit, what, { throttle: 0.4, watch({ boss, act, t }) { if (cut === null && act.mode === when && act.t > 0.2) { without(boss, gone); cut = t; } } });
    assert.ok(cut !== null, `${what}: it came to its ${when}`);
    assert.deepEqual(events.filter((e) => e.t > cut + 0.05 && ['gun', 'beam', 'cut', 'snap', 'closed', 'tight', 'hit'].includes(e.what)).map((e) => e.what), [], `${what}, its ${gone.join(' and ')} gone in its ${when}`);
    assert.equal(kit.boss.ai.noose, null);
  }
  const { boss, sim } = ray({ stage: 3 });
  boss.ai.next = 'whip'; // put off for a short one
  without(boss, ['tail']);
  boss.ai.rest = 0;
  for (let t = 0; t < 10; t += DT) { sim.step(DT, controls(sim)); assert.notEqual(boss.ai.act?.what, 'whip'); }
});

test('between its shutting horns the lamps join pair by pair from the root, and whoever is in there is burned, though no horn touches them', () => {
  const joined = [], kit = ray({ at: SIDES[0] });
  const { lost, events } = attacked(kit, 'horns', { extra: { holds: false }, watch({ boss }) { const web = webOf(boss); if (web && web.k === 1) joined.push(web.lit); } });
  assert.ok(joined.every((n, i) => i === 0 || n >= joined[i - 1]) && joined[0] <= 1 && joined.at(-1) === STUDS.length && new Set(joined).size >= 6, joined.join(' '));
  assert.ok(lost > 0 && events.filter((e) => e.what === 'hit').length === 1);
  // One who comes in only once they have shut is burned while the web holds, and not after; nor ever with a horn gone.
  const late = (after, gone = [], x = 0) => {
    const held = ray({ at: SIDES[0] });
    without(held.boss, gone);
    return attacked(held, 'horns', { extra: { holds: false, snaps: 1 }, watch({ sim, boss, act }) {
      const p = sim.player.flight.position;
      if (act.mode !== 'do') return;
      if (act.t < after) p.copy(boss.flight.position).add(new Vector3(0, 300, 0));
      else p.copy(new Vector3(x, 0, -120).applyQuaternion(boss.flight.quaternion).add(boss.flight.position));
    } }).lost;
  };
  assert.ok(late(0.5) > 0, 'in the web while it burns');
  assert.equal(late(0.5, [], 60), 0, 'beside the shut horns');
  assert.equal(late(RAY.horns.burns + 0.12), 0, 'once it is out');
  assert.equal(late(0.5, ['horn right']), 0, 'with a horn gone there is no web');
});

test('its horns shut on nobody open again and come on, once or twice, each with its whole sign; the way out, taken each time, is out of them all; once they have someone, no more', () => {
  const flown = (at, seed, how, extra = {}) => {
    const kit = ray({ at, seed }), snaps = [];
    const r = attacked(kit, 'horns', { ...how, extra: { holds: false, ...extra } });
    let sign = null;
    for (const e of r.events) {
      if (e.what === 'horns' || e.what === 'again') sign = e.t;
      if (e.what === 'snap') snaps.push(e.t - sign);
    }
    return { ...r, snaps };
  };
  const many = new Set();
  for (const throttle of [0, 0.7]) SIDES.forEach((at, i) => {
    for (const snaps of [2, 3]) {
      const out = flown(at, 5 + i, { throttle, out: true }, { snaps }), from = `${snaps} from side ${i} at throttle ${throttle}`;
      assert.equal(out.snaps.length, snaps, from);
      assert.equal(out.lost, 0, from);
      assert.ok(out.snaps.every((t) => t >= RAY.horns.tell + RAY.horns.shuts - 3 * DT), `${from}: ${out.snaps.map((t) => t.toFixed(2))}`);
    }
    many.add(flown(at, 5 + i, { throttle, out: true }).snaps.length);
    assert.equal(flown(at, 5 + i, { throttle }).snaps.length, 1, `side ${i}: it has you`);
  });
  assert.deepEqual([...many].sort(), [2, 3]);
});

test('whoever is in the web sees it dimmer than whoever is out of it: it does not blind', () => {
  const light = createRayLight(new Scene()), pose = (o) => o.flight, bright = { in: 0, out: 0 };
  attacked(ray({ at: SIDES[0] }), 'horns', { extra: { holds: false, snaps: 1 }, watch({ sim, boss, act }) {
    if (act.mode !== 'do' || Math.abs(act.t - 0.4) > DT) return;
    const p = sim.player.flight.position, was = p.clone();
    for (const [where, y] of [['in', 0], ['out', 90]]) {
      p.set(0, y, -120).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
      light.sync(sim, 0, pose, { add: (a, b, tone) => { bright[where] += tone.g; } });
    }
    p.copy(was);
  } });
  assert.ok(bright.in > 0 && bright.in < 0.4 * bright.out, `${bright.in.toFixed(1)} in it, ${bright.out.toFixed(1)} out of it`);
});

test('its lamps light in pairs as its horns open, in their order from the root, and it has one down each horn for every strand', () => {
  for (const { at: [x, , z] } of STUDS) assert.ok(x > 1.5 && z < -6, `${x}, ${z}`);
  const { boss } = ray(), left = new Vector3(), right = new Vector3(), across = STUDS.map((_, i) => lampPoint(boss, 1, i, right).distanceTo(lampPoint(boss, -1, i, left)));
  assert.ok(across.every((d) => d > 20 && d < 60), across.map((d) => d.toFixed(0)).join(' '));
});

test('the noose closes before one who does nothing is out of it, and in under four seconds', () => {
  for (const throttle of [0, 0.7, 1]) SIDES.forEach((at, i) => {
    const { events, landed } = attacked(ray({ at, stage: 2, seed: 5 + i }), 'noose', { throttle }), begun = events.find((e) => e.what === 'noose').t, closed = events.find((e) => e.what === 'closed')?.t;
    assert.ok(landed && closed - begun - RAY.noose.tell < 4, `from side ${i} at ${throttle}: ${(closed - begun - RAY.noose.tell).toFixed(2)} s, ${landed ? 'closed on them' : 'never hurt them'}`);
  });
});

test('whoever the noose is for out of the ring, it breaks off that moment: its fire dies and hurts nobody, and it is on to the next at once', () => {
  for (const [when, out] of [['as it is drawn', 1.2], ['as it draws tight', null]]) {
    const { sim, boss } = ray({ at: SIDES[0], stage: 2 }), { ai } = boss, p = sim.player.flight.position;
    ai.rest = Infinity;
    sim.step(DT, controls(sim));
    begin(boss, 'noose', sim.player, 2);
    const fly = (seconds, done) => { let t = 0; for (; t < seconds && !done(); t += DT) { ai.last = ai.act?.what === 'noose' ? ['lance', 'whip', 'cross', 'ripple', 'shears'] : ai.last; sim.step(DT, controls(sim)); } return t; };
    fly(20, () => ai.noose && (out === null ? ai.noose.shut !== null && ai.noose.shut > 0.2 : ai.act.t > out));
    assert.ok(ai.noose, when);
    p.y += 90;
    sim.step(DT, controls(sim));
    sim.step(DT, controls(sim));
    assert.ok(ai.noose.dies !== null && ai.act?.what !== 'noose', `${when}: broken off`);
    p.y -= 90; // back in it: it is dying
    const hull = sim.player.dmg.hull, gone = fly(1, () => ai.noose === null);
    assert.ok(gone <= RAY.noose.dies + 2 * DT, `${when}: dead in ${gone.toFixed(2)} s`);
    assert.equal(sim.player.dmg.hull, hull);
    assert.ok(ai.act, `${when}: it rests ${ai.rest.toFixed(2)} s`);
  }
});

// (Its next is always its drill now, which begins farther out than the rest: 3.5 s, where it took what it stood nearest right for in 3.)
test('…and the sign of its next comes soon after, whether it got them or not', () => {
  const next = (at, seed, { when, hurt = false }) => {
    const { sim, boss } = ray({ at, stage: 2, seed }), { ai } = boss, { flight } = sim.player, step = () => sim.step(DT, controls(sim, { throttle: 0.6 }));
    ai.rest = Infinity;
    step();
    begin(boss, 'noose', sim.player, 2);
    for (let t = 0; t < 20 && !(ai.noose && (when === null ? ai.noose.shut > 0.2 : ai.act.t > when)); t += DT) step();
    if (hurt) ai.noose.struck.add(sim.player.id);
    flight.position.y += 90;
    let t = 0;
    for (; t < 20 && !(ai.act && ai.act.what !== 'noose' && ai.act.mode === 'tell'); t += DT) step();
    return t;
  };
  const middle = (o) => SIDES.flatMap((at) => [5, 6].map((seed) => next(at, seed, o))).sort((a, b) => a - b)[SIDES.length];
  for (const when of [1.2, null]) {
    const out = middle({ when }), got = middle({ when, hurt: true });
    assert.ok(out <= 3.5 && out <= got + 0.5, `${when === null ? 'as it draws tight' : 'as it is drawn'}: ${out.toFixed(1)} s, and ${got.toFixed(1)} after one it hurt`);
  }
});

// (Its lance is its answer to whoever is behind it, at any time.)
test('two of its attacks have a fixed one after them, for the same ship: its drill after its noose, its horns after its cross', () => {
  for (const [first, then] of [['noose', 'drill'], ['cross', 'horns']]) {
    const kit = ray({ at: SIDES[0], stage: 2 }), { sim, boss } = kit, { ai } = boss, order = [];
    ai.rest = Infinity;
    sim.step(DT, controls(sim));
    begin(boss, first, sim.player, 2);
    for (let t = 0; t < 40 && order.length < 2; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      if (ai.act && ai.act.mode !== 'set' && ai.act.what !== 'lance' && order.at(-1) !== ai.act.what) { order.push(ai.act.what); assert.equal(ai.act.who, sim.player); }
    }
    assert.deepEqual(order, [first, then]);
  }
});

test('…but its great move, owed as its second stage opens, comes in place of the second of a pair', () => {
  const { sim, boss } = ray({ at: SIDES[0], stage: 1 }), { ai } = boss;
  ai.rest = Infinity;
  sim.step(DT, controls(sim));
  Object.assign(ai, { next: 'horns', then: sim.player, rest: 0, wrapped: false });
  boss.phase = 2;
  sim.step(DT, controls(sim));
  assert.equal(ai.act.what, 'wrap');
});

test('…and a squadmate the first was for has the second too, whoever else is nearer', () => {
  const sim = bossSim({ boss: 'devilfish', number: 8, wing: 3, mates: 3, tier: 'regular', seed: 3 }), { boss, wing, player } = sim, { ai } = boss;
  for (const { dmg } of [player, ...wing]) Object.assign(dmg, { hull: 1e6, hullMax: 1e6 });
  for (let t = 0; t < 2; t += DT) sim.step(DT, controls(sim));
  for (const mate of wing) {
    Object.assign(ai, { act: null, owes: false, wrapped: true, last: [], next: 'horns', then: mate, rest: 0 });
    boss.phase = 2;
    boss.flight.position.copy(player.flight.position).y += 500;
    sim.step(DT, controls(sim));
    assert.equal(ai.act.what, 'horns');
    assert.equal(ai.act.who.id, mate.id);
    assert.ok(ai.act.chain);
  }
});

test('out of the noose and out of its reach, it does not hunt on at that pace for ever', () => {
  const { sim, boss } = ray({ at: SIDES[0], stage: 2 }), { ai } = boss;
  Object.assign(ai, { quit: RAY.noose.quits, rest: 0 });
  for (let t = 0; t < RAY.noose.quits + 1; t += DT) {
    sim.player.flight.position.copy(boss.flight.position).add({ x: 0, y: 5000, z: 0 });
    sim.step(DT, controls(sim));
  }
  assert.equal(ai.quit, 0);
});

test('the noose begins its warning with its face to you, from in range, in view, and flying away as it sets about it', () => {
  for (const at of [new Vector3(0, 0, -520), new Vector3(120, 30, -500)]) {
    const { sim, boss } = ray({ at, stage: 2 }), { ai, flight } = boss, me = sim.player.flight;
    ai.rest = Infinity;
    sim.step(DT, controls(sim));
    flight.quaternion.copy(me.quaternion); // its tail to you
    flight.velocity.set(0, 0, -170).applyQuaternion(me.quaternion);
    begin(boss, 'noose', sim.player, 2);
    for (let t = 0; t < 12 && ai.act?.mode === 'set'; t += DT) sim.step(DT, controls(sim));
    assert.equal(ai.act?.mode, 'tell');
    const off = forwardOf(flight.quaternion, new Vector3()).angleTo(me.position.clone().sub(flight.position));
    assert.ok(off < 0.8, `its face ${off.toFixed(2)} rad off you`);
  }
});

test('its missiles: two to four from its wings now and then, by its stage, never more than four about; they follow, the usual warning tells of them, and a shot brings one down', () => {
  for (const [stage, most] of [[1, 2], [2, 3], [3, 4]]) {
    const { sim, boss } = ray({ stage, at: SIDES[0] }), { ai } = boss, salvos = [];
    ai.seeks = 0;
    let about = 0, last = -9;
    for (let t = 0; t < 100; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      let n = 0;
      sim.ordnance.forEachActive((o) => { if (o.kind === 'missile') { n++; assert.ok(o.grown && o.source === boss.id && o.owner === 'enemy'); } });
      about = Math.max(about, n);
      for (const e of sim.drainEvents()) if (e.type === 'missile') { if (t - last > 2) { if (t > 98) break; salvos.push(0); } salvos[salvos.length - 1]++; last = t; } // (one let go as this ends is not counted)
    }
    assert.ok(salvos.length >= 3 && salvos.length <= 8, `stage ${stage}: ${salvos.length} times in 100 s`);
    assert.ok(salvos.every((n) => n >= 2 && n <= most) && about <= SEEKERS.most, `stage ${stage}: ${salvos.join(', ')}, ${about} about`);
  }
  const { sim, boss } = ray({ at: SIDES[0] });
  boss.ai.seeks = 0;
  boss.ai.rest = Infinity;
  const flying = () => { const out = []; sim.ordnance.forEachActive((o) => { if (o.kind === 'missile') out.push(o); }); return out; };
  for (let t = 0; t < 5 && flying().length < 2; t += DT) sim.step(DT, controls(sim));
  const [one] = flying();
  assert.ok(incomingMissiles(sim).some((m) => m.missile === one), 'told by the usual warning');
  sim.projectiles.spawn({ pos: one.pos.clone().addScaledVector(one.vel, 0.02), vel: one.vel.clone().multiplyScalar(-1), damage: 4, owner: 'player', life: 0.3, radius: 0.6 });
  const { serial } = one;
  for (let k = 0; k < 8; k++) sim.step(DT, controls(sim));
  assert.ok(!one.active || one.serial !== serial, 'shot down');
});

test('its missiles are drawn off by flares and by a decoy, as any other: fewer of them reach you', () => {
  const lost = (help) => {
    const { sim, boss } = ray({ at: SIDES[0], stage: 3, options: { loadout: mergeLoadout({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] }) } }), { ai } = boss, { dmg, flight } = sim.player;
    Object.assign(ai, { seeks: 0, rest: Infinity });
    let thrown = false;
    for (let t = 0; t < 14; t += DT) {
      let near = Infinity;
      sim.ordnance.forEachActive((o) => { if (o.kind === 'missile') near = Math.min(near, o.pos.distanceTo(flight.position)); });
      const now = !thrown && near < 200;
      if (now) [thrown, sim.player.consumables, sim.player.pick] = [true, [{ id: 'decoy', count: 1 }], 0];
      sim.step(DT, controls(sim, { throttle: 0.6, modules: [now && help === 'flares', false], useConsumable: now && help === 'decoy' }));
      if (ai.seeks > 5) ai.seeks = Infinity; // one salvo
    }
    assert.ok(thrown, 'they came');
    return DEEP - dmg.hull;
  };
  const bare = lost(null);
  assert.ok(bare >= 2 * SEEKERS.damage, `${bare} hull lost, flying on`);
  for (const help of ['flares', 'decoy']) assert.ok(lost(help) < bare, `${help}: ${lost(help)} lost, of ${bare}`);
});

test('each wall of the cross is told: its guns die down after one and come up again before the next', () => {
  const { sim, boss } = ray({ at: SIDES[0], stage: 2 }), { ai } = boss, { apart, walls } = RAY.cross, lit = [];
  ai.rest = Infinity;
  sim.step(DT, controls(sim));
  begin(boss, 'cross', sim.player, 2);
  for (let t = 0; t < 20 && !(lit.length && ai.act?.what !== 'cross'); t += DT) {
    sim.step(DT, controls(sim));
    if (ai.act?.what === 'cross' && ai.act.mode === 'do') lit.push([ai.act.t, Math.max(...ai.lit.ports)]);
  }
  const at = (t) => lit.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a))[1];
  for (let wall = 1; wall < walls; wall++) {
    assert.ok(at((wall - 0.5) * apart) < 0.4, `dark before wall ${wall}: ${at((wall - 0.5) * apart)}`);
    assert.ok(at(wall * apart - 0.05) > 0.85, `lit for wall ${wall}: ${at(wall * apart - 0.05)}`);
  }
});

test('a squadmate its missiles are for gone as they leave, it lets go no more', () => {
  const { sim, boss } = ray({ at: SIDES[0], stage: 3 }), { ai } = boss, gone = { alive: false, id: -9, flight: sim.player.flight };
  ai.rest = Infinity;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  ai.salvo = { who: gone, left: 4, t: 0, side: 1 };
  for (let t = 0; t < 1; t += DT) sim.step(DT, controls(sim));
  assert.equal(sim.drainEvents().filter((e) => e.type === 'missile').length, 0);
  assert.equal(ai.salvo, null);
});
