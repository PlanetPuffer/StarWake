// The Bloom's assault and siege on your base's ground alone (src/sim/crescentabove.js, basepods.js): its great ship, small in the sky and out of every reach, and the pods that come down from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Quaternion, ShaderLib, Vector3 } from 'three';
import { WITH_SHIP, armyShapes, createBloomArmyView } from '../src/render/bloomarmy.js';
import { createCrescentAboveView } from '../src/render/crescentabove.js';
import { LAMPS } from '../src/render/base/skin.js';
import { SAT_SKY } from '../src/gen/satplan.js';
import { inWall } from '../src/gen/baseplan.js';
import { podsFor } from '../src/sim/baseattack.js';
import { BELLS_MOST, POD_TIME } from '../src/sim/podtime.js';
import { OVERHEAD } from '../src/sim/crescentabove.js';
import { ABOVE } from '../src/sim/cruiserabove.js';
import { LET_GO, POD_LIES } from '../src/sim/spacepods.js';
import { POD_WAY } from '../src/sim/podsboth.js';
import { createRng } from '../src/core/rng.js';
import { arrowRange } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, withPosts } from './basefightkit.js';

const attack = (size, o = {}) => baseSim({ by: 'bloom', size, base: BASES.start, sector: 8, ...o });
/** Nothing fires, and no flyer is there: what comes down is all there is. */
const quiet = (sim) => { for (const e of [...sim.enemies]) if (e.friendly) e.stun = 1e9; else if (e.role !== 'shellpod') e.alive = false; };
/** `sim` flown till `done(fight)`, `each(sim, events)` after every step. */
function until(sim, done, most, each = quiet) {
  for (let i = 0; i < most / DT && !done(sim.baseFight); i++) {
    sim.step(DT, controls(sim));
    each(sim, sim.drainEvents());
  }
  assert.ok(done(sim.baseFight), 'it came to that');
}
/** A whole attack of `size` with every pod left to come down and every soldier shot at once: `{ sim, sent, comes, left }`, its pods as they were let go, `{ t, k }`, when the ship came and when it turned away. */
function whole(size, o) {
  const sim = attack(size, o), out = { sim, sent: [], comes: null, left: null };
  until(sim, (f) => f.over === 'won' && f.overhead.gone, 700, (s, events) => {
    quiet(s);
    const { landings, overhead: ship } = s.baseFight;
    for (const ev of events) {
      if (ev.type === 'crescentIn') { assert.equal(out.comes, null, 'told of once'); out.comes = { t: s.time, ev }; }
      if (ev.type === 'pod' && ev.what === 'sent') out.sent.push({ t: s.time, ev, k: landings.find((k) => k.ship?.id === ev.id) });
    }
    if (ship.leaving && out.left === null) out.left = s.time;
  });
  return out;
}

test('an assault is twelve pods and a siege eighteen, the second and third share off the ship; the first four are falling as you arrive', () => {
  for (const [size, all] of [['assault', 12], ['siege', 18]]) {
    const { sim, sent, comes, left } = whole(size), { landings } = sim.baseFight;
    assert.deepEqual([landings.length, sent.length], [all, all]);
    assert.deepEqual([...new Set(landings.filter((k) => k.seat !== undefined).map((k) => k.wave))], [1, 2]);
    assert.equal(new Set(landings.filter((k) => k.seat !== undefined).map((k) => k.seat)).size, 8, 'each from a seat of its own');
    assert.ok(sent.slice(0, 4).every(({ t, ev, k }) => t < 0.1 && k.begun && k.far > POD_TIME.far && ev.seat === undefined));
    assert.ok(Math.abs(comes.t - ABOVE.at) < 0.1 && comes.ev.pods === 8 && comes.ev.above === true);
    const ship = sent.filter(({ ev }) => ev.seat !== undefined);
    assert.ok(ship.every(({ t }) => t >= ABOVE.at + OVERHEAD.comes));
    assert.ok(left > ship.at(-1).t && left < ship.at(-1).t + 15, `it turns away with its last: ${left}`);
    assert.ok(landings.every((k) => !inWall(k.spot.x, k.spot.z)), 'outside the wall');
  }
});

test('it lets them go one by one, from alternate horns, each lit first and no two gaps alike', () => {
  const sent = whole('assault').sent.filter(({ ev }) => ev.seat !== undefined), horns = sent.map(({ ev }) => POD_LIES[ev.seat].horn);
  for (let i = 1; i < 4; i++) assert.notEqual(horns[i], horns[i - 1]);
  const gaps = [1, 2, 3, 5, 6, 7].map((i) => sent[i].t - sent[i - 1].t);
  assert.ok(gaps.every((g) => g > LET_GO.lit && g < 7), `${gaps}`);
  assert.ok(new Set(gaps.map((g) => g.toFixed(1))).size >= 4, `${gaps}`);
});

test('a pod leaves its seat where that is and comes down in one unbroken line, steep at the end, the way every pod does', () => {
  const sim = attack('assault'), was = new Map(), first = new Map();
  let turned = 0;
  until(sim, (f) => f.landings.length === 12 && f.landings.every((k) => !['seated', 'lights', 'far', 'falls'].includes(k.phase)), 300, (s) => {
    quiet(s);
    for (const { ship } of s.baseFight.vehicles) ship.alive = false;
    for (const k of s.baseFight.landings) {
      if (!k.ship?.alive) continue;
      const at = k.ship.flight.position, before = was.get(k);
      if (!before && k.seat !== undefined) assert.ok(at.distanceTo(s.baseFight.overhead.seatAt(k.seat, new Vector3())) < 20);
      if (k.phase === 'far' && k.seat !== undefined) { first.set(k, first.get(k) ?? at.clone()); assert.ok(k.ship.hidden, 'out of reach'); }
      if (before && (k.phase === 'far' || k.phase === 'falls')) {
        const way = at.distanceTo(before) / DT;
        assert.ok(way < 480, `no leap: ${way}`);
        if (k.phase === 'falls') { assert.ok(!k.ship.hidden); assert.ok((before.y - at.y) / at.distanceTo(before) > 0.85); }
        if (k.phase === 'far') assert.ok(at.y > 480, `high over the town: ${at.y}`);
        if (k.t > 0.1 && k.ship.flight.velocity.distanceTo(at.clone().sub(before).divideScalar(DT)) > 12) turned++;
      }
      was.set(k, at.clone());
    }
  });
  assert.equal(turned, 0, 'it goes the way it is drawn to');
  assert.equal(first.size, 8);
  for (const [k, at] of first) assert.ok(at.length() > 3000, `${k.seat} from far off`);
});

test('the ship cannot be shot, is no mark and takes nothing off the tower; it stands clear of your satellite in the sky', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const sim = attack('assault', { seed });
    until(sim, (f) => f.overhead.here && f.overhead.since > OVERHEAD.comes, 90);
    const { overhead: ship, above, cruiser } = sim.baseFight, round = Math.atan2(ship.place.x, ship.place.z), off = Math.abs(round - SAT_SKY.round - 2 * Math.PI * Math.round((round - SAT_SKY.round) / (2 * Math.PI)));
    assert.ok(!sim.crescent && !cruiser && above === null, 'nothing of the world\'s');
    assert.ok(Math.abs(ship.place.length() - OVERHEAD.far) < 60 && off > 0.45, `${seed}: ${off}`);
    assert.equal(sim.baseFight.towerShare(), 1);
    assert.ok(new Vector3(0, 0, -1).applyQuaternion(ship.quaternion).dot(ship.place.clone().setY(0).normalize()) < -0.1, 'its bow in to the base');
  }
});

test('a pod still in its seat is no ship of the world\'s: nothing marks it or meets it, and it is far off from wherever you can fly', () => {
  const sim = attack('assault');
  until(sim, (f) => f.landings.some((k) => k.phase === 'lights' && k.t > 0.5), 130);
  const { landings, overhead: ship } = sim.baseFight, waits = landings.filter((k) => k.phase === 'seated' || k.phase === 'lights');
  assert.ok(waits.length > 0 && waits.every((k) => k.ship === null));
  const { x, y, z } = ship.place, edge = 2000 / Math.max(Math.abs(x), Math.abs(z)); // (under it, at the edge of where you may fly)
  assert.ok(Math.hypot(x * (1 - edge), y - 1066, z * (1 - edge)) > 1000);
});

test('all of the first four shot at once, the next share still waits for the ship to be in its place', () => {
  const sim = attack('assault');
  until(sim, (f) => f.landings.some((k) => k.seat !== undefined && k.ship), 130, (s) => { quiet(s); for (const k of s.baseFight.landings) if (k.ship?.alive && k.phase === 'falls') k.ship.alive = false; });
  assert.ok(sim.time >= ABOVE.at + OVERHEAD.comes + LET_GO.lit && sim.time < ABOVE.at + OVERHEAD.comes + 6, `${sim.time}`);
});

test('no more soldiers at once than there is room for: a pod that would make it more waits on its seat', () => {
  const sim = attack('siege'), ground = () => sim.baseFight.vehicles.reduce((n, v) => n + v.counts, 0); // (a bulwark, or a digger, as those it came for)
  let most = 0, waited = false;
  until(sim, () => sim.time > 260, 270, (s) => {
    for (const e of [...s.enemies]) if (e.friendly) e.stun = 1e9; else if (!['shellpod', 'bell', 'bulwark', 'digger'].includes(e.role)) e.alive = false; // (none is shot)
    const aboard = s.baseFight.landings.reduce((n, k) => n + (!k.ship || k.ship.alive ? k.inside : 0), 0);
    most = Math.max(most, ground() + aboard);
    waited ||= ground() + aboard === BELLS_MOST;
    const tower = s.standing[0]; if (tower) tower.dmg.hull = tower.dmg.hullMax;
  });
  assert.ok(most <= BELLS_MOST && waited, `${most}`);
  assert.ok(!sim.baseFight.overhead.leaving, 'with pods left it stays');
});

test('all of it destroyed is won, and its pods alone pay the whole force once over', () => {
  for (const size of ['assault', 'siege']) {
    const sim = attack(size), paid = new Map();
    until(sim, (f) => f.over === 'won', 700, (s) => {
      quiet(s);
      for (const { ship } of s.baseFight.vehicles) ship.alive = false;
      for (const k of s.baseFight.landings) for (const ship of [k.ship, ...(k.pack?.bells.map((b) => b.ship) ?? [])]) if (ship && !ship.alive && !paid.has(ship)) paid.set(ship, s.baseFight.worth(ship));
    });
    assert.ok(Math.abs([...paid.values()].reduce((a, b) => a + b, 0) - 1) < 1e-9, size);
  }
});

test('the tower down with pods still aboard, it turns away', () => {
  const sim = attack('assault');
  until(sim, (f) => f.overhead.here && f.overhead.since > 5, 90);
  sim.standing[0].dmg.hull = 1e-6;
  sim.standing[0].alive = false;
  until(sim, (f) => f.over === 'fell', 5);
  until(sim, (f) => f.overhead.leaving, 1);
});

test('on the ground alone a pod off the ship falls by the ground\'s own clock; fought above as well it takes as long as in space', () => {
  const seated = (o) => {
    const sim = attack('assault', o), its = (f) => f.landings.find((k) => k.seat !== undefined);
    until(sim, its, 200);
    return its(sim.baseFight).far;
  };
  assert.equal(seated(), 12);
  assert.equal(seated({ kind: 'both' }), POD_WAY.seat);
});

test('a pod is marked from the moment it is let go of: an arrow to it from however far, and on the radar the place it comes down on', () => {
  for (const [size, seat] of [['raid', false], ['assault', true]]) {
    const sim = attack(size, { sector: 8 }), blips = createBlips(), its = (f) => f.landings.find((o) => (o.seat !== undefined) === seat && o.phase === 'far');
    const shown = (at) => blips.slice(0, radarBlips(sim, { position: at.clone().add({ x: 40, y: 60, z: 0 }), quaternion: new Quaternion() }, [], blips)).filter((b) => b.hollow && b.shape === 'square').length;
    until(sim, its, 120);
    const k = its(sim.baseFight);
    assert.ok(k.ship.nears && arrowRange(k.ship) === Infinity && shown(k.at) >= 1, size);
    until(sim, () => k.phase === 'drills', 20);
    assert.ok(!k.ship.nears && arrowRange(k.ship) < Infinity);
    until(sim, (f) => f.landings.every((o) => o.phase !== 'far' && o.phase !== 'falls'), 30);
    assert.equal(shown(k.at), 0, 'down, it is marked as what stands there is');
  }
});

test('a raid is its pods alone: no ship', () => {
  const sim = attack('raid');
  until(sim, (f) => f.landings.length === 6, 140);
  assert.equal(sim.baseFight.overhead, null);
  assert.ok(sim.baseFight.landings.every((k) => k.seat === undefined));
});

test('left in the middle the base meets what is not settled, the pods in their seats too', () => {
  const sim = attack('assault', { sector: 12, base: BASES.start });
  until(sim, (f) => f.overhead.here, 90);
  assert.equal(sim.baseFight.dropsLeft(), podsFor(12, 'assault', createRng(1)).waves.flat().length - sim.baseFight.landings.filter((k) => !(k.inside > 0)).length);
  assert.ok(sim.baseFight.settle().broken > 0);
});

test('the fight is the same again from its seed, and a pod off the ship is longer on its way than one from the dark', () => {
  const once = () => { const { sent } = whole('assault', { seed: 5, base: withPosts(BASES.small, ['west']) }); return sent.map(({ t, ev }) => [t, ev.seat ?? -1, ...ev.pos.toArray()]); };
  assert.deepEqual(once(), once());
  assert.ok(POD_TIME.far < OVERHEAD.falls);
});

test('its soldiers grow tougher till sector 8, past it hardly; a siege\'s are the toughest', () => {
  const at = (s, size) => podsFor(s, size, createRng(1)).stout;
  for (const size of ['assault', 'siege']) assert.ok(at(5, size) < at(8, size) && at(12, size) < at(12, 'raid'), size);
  assert.ok(at(8, 'assault') < at(12, 'assault') && at(12, 'assault') < at(12, 'siege'));
  assert.ok(at(8, 'siege') > at(8, 'assault'));
});

test('a pod takes the air its ship was seen through with it, and comes out of it as it falls: no change of paint as the army takes over its drawing', () => {
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const sim = attack('assault'), root = new Group(), view = createBloomArmyView(sim, root, { dustUp() {}, sapBurst() {} }, (ship) => ship.flight);
  const seatedOff = () => sim.baseFight.landings.find((k) => k.seat !== undefined && k.phase === 'far');
  until(sim, seatedOff, 200);
  const k = seatedOff(), foot = root.getObjectByName('bloom pod foot'), seen = [];
  const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
  foot.material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vAir = air;'), 'and its shader reads each one’s share, past what its own patch writes over');
  assert.ok(shader.fragmentShader.includes('uThick * vAir') && shader.fragmentShader.includes('1.0 - vAir'));
  until(sim, () => k.phase !== 'far' && k.phase !== 'falls', 60, (s) => {
    quiet(s);
    view.sync(DT, s.time, new Vector3());
    if (k.phase !== 'far' && k.phase !== 'falls') return;
    const at = k.ship.flight.position, m = new Matrix4(), v = new Vector3();
    for (let i = 0; i < foot.count; i++) {
      foot.getMatrixAt(i, m);
      if (v.setFromMatrixPosition(m).distanceTo(at) < 2) seen.push({ t: k.phase === 'far' ? k.t : k.far + k.t, air: foot.geometry.attributes.air.getX(i) });
    }
  });
  assert.equal(seen[0].air, 1, 'as its ship draws it, at the hand-over');
  assert.ok(seen[0].t >= WITH_SHIP && seen[0].t < WITH_SHIP + 0.1);
  assert.ok(seen.every((s, i) => i === 0 || s.air <= seen[i - 1].air));
  assert.ok(seen.at(-1).air < 0.01, 'none of it left as it strikes');
});

test('it grows out of nothing as it comes up and dwindles to nothing as it goes: it is never there or gone at a stroke, its seats drawn in with it', () => {
  const sim = attack('assault'), seen = [];
  until(sim, (f) => f.overhead.gone, 200, (s) => {
    quiet(s);
    const o = s.baseFight.overhead;
    if (o.here) seen.push({ size: o.size, out: o.seatAt(0, new Vector3()).distanceTo(o.place) });
  });
  assert.ok(seen[0].size < 0.01 && seen.at(-1).size < 0.01, `${seen[0].size} coming, ${seen.at(-1).size} going`);
  assert.ok(seen.some((s) => s.size === 1));
  assert.ok(seen.every((s, i) => i === 0 || Math.abs(s.size - seen[i - 1].size) < 0.01));
  assert.ok(seen.every((s) => Math.abs(s.out - s.size * seen.find((o) => o.size === 1).out) < 0.01), 'its seats with it');
});

test('by deep night a pod called to go is never dimmer in its seat than it was asleep, and lit is plainly more; on its way it comes to the army’s own light', () => {
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const sim = attack('assault'), root = new Group(), making = createCrescentAboveView(sim, root);
  let step = making.next();
  while (!step.done) step = making.next();
  LAMPS.value = 1;
  const foot = root.getObjectByName('bloom pod foot'), seen = { full: [], seated: [], lit: [], far: [] };
  const called = () => sim.baseFight.landings.find((k) => k.seat !== undefined && k.phase === 'seated');
  until(sim, called, 200);
  const k = called();
  until(sim, () => k.phase === 'falls', 60, (s) => {
    quiet(s);
    step.value.sync(DT, s.time);
    if (k.phase === 'falls') return;
    const at = k.phase === 'far' ? k.ship.flight.position : s.baseFight.overhead.seatAt(k.seat, new Vector3()), m = new Matrix4(), v = new Vector3();
    for (let i = 0; i < foot.count; i++) {
      foot.getMatrixAt(i, m);
      if (v.setFromMatrixPosition(m).distanceTo(at) > 2) continue;
      seen[k.phase === 'lights' ? 'lit' : k.phase].push(foot.geometry.attributes.own.getZ(i));
    }
  });
  LAMPS.value = 0;
  const asleep = 0.45 * 4;
  assert.ok(seen.seated.every((b) => b > asleep - 0.01), `called: ${seen.seated[0]}`);
  assert.ok(Math.max(...seen.lit) > 2 * asleep, `lit: ${Math.max(...seen.lit)}`);
  assert.ok(Math.abs(seen.far.at(-1) - 1.5) < 0.05, `handed over at ${seen.far.at(-1)}`);
});
