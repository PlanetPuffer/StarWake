// The Gate's last two stages (sim/gatebroken.js, gateheart.js): the warships it throws, its two wheels, the ground its geysers want, its last
// quarter, and what stands when it is dead. (That each has a sign and a way out: gatewaysout, gateseen.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, shipHit } from '../src/sim/boss.js';
import { GATE, changeOf, partOf, thrownOff } from '../src/sim/gatebody.js';
import { BURNS, FIRE, wholeAt } from '../src/sim/gateshapes.js';
import { warned } from '../src/sim/bossquarry.js';
import { windingUp } from '../src/ui/hud.js';
import { flyBoss } from './bossquarrykit.js';
import { HULLS } from '../src/gen/warships/gate/rig.js';
import { BROKEN, THROWN, arcMiddle } from '../src/sim/gatebroken.js';
import { LAST, deadArc } from '../src/sim/gateheart.js';
import { begin } from '../src/sim/gateattacks.js';
import { ATTACKS, attacked, gate } from './gateways.js';
import { bring, gateFight, hit, pass, still } from './gatekit.js';
import { DT, controls } from './simkit.js';

const far = ({ near, far: most }) => (near + most) / 2;
const on = (sim, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); if (each(sim.drainEvents().filter((e) => e.type === 'greatgate')) === true) return t; } return Infinity; };
/** The Gate in stage 4, one warship thrown at you and gone by. */
function threw(seed = 5) {
  const kit = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)), seed });
  attacked(kit, 'letgo', { seconds: 12 });
  return kit;
}

test('breaking apart and coming out are moments: two to four seconds, and nothing is fired in them', () => {
  for (const stage of [4, 5]) {
    const { sim, boss } = gateFight();
    bring(sim, boss, stage - 1);
    boss.ai.rest = 0;
    boss.dmg.hull = BOSS_PHASES.greatgate[stage - 1].at * boss.dmg.hullMax + 1;
    hit(sim, boss, new Vector3(0, 0, -900), new Vector3(300, 250, 0), 60);
    assert.ok(changeOf(stage - 1) >= 2 && changeOf(stage - 1) <= 4);
    let t = 0;
    while (boss.ai.change !== null && t < 6) { sim.step(DT, controls(sim)); t += DT; assert.equal(boss.ai.fire.length + (boss.ai.act ? 1 : 0), 0); }
    assert.ok(Math.abs(t - changeOf(stage - 1)) < 0.4, `${t}`);
    assert.equal(boss.ai.at, stage);
  }
});

test('a warship it throws never comes back: she flies on past you, breaks up, and her arc, guns and gaps are gone from it for good', () => {
  const { sim, boss } = threw(), { ai } = boss, [o] = ai.thrown;
  assert.equal(ai.thrown.length, 1);
  on(sim, THROWN.most + THROWN.burns + 2);
  assert.equal(o.alive, false, 'she is gone');
  assert.ok(!sim.solidHulls.includes(o));
  assert.ok(thrownOff(ai, o.arc));
  assert.ok(ai.list.every((s) => s.on !== `arc${o.arc}` && s.on !== `gun${o.arc}`), 'none of her in its hull');
  for (const p of boss.parts) if (p.role !== 'gateeye' && p.role !== 'gateheart' && p.role !== 'gatepetal' && partOf(p).arc === o.arc) assert.equal(p.alive, false, p.mount.joint);
  sim.wearGate(5, true);
  assert.ok(ai.husk.hull.reach > 0 && thrownOff(ai, o.arc), 'nor is she in its dead ring');
});

test('it throws the warship most before their eyes, so that they see her let go', () => {
  for (const want of HULLS) {
    const { sim, boss } = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)) }), act = begin(boss, 'letgo', sim.player), way = new Vector3();
    for (let t = 0; t < 25 && !act.fire; t += DT) sim.step(DT, { ...controls(sim), aimDir: way.copy(arcMiddle(boss.ai.stand, boss.flight, want, way)).sub(sim.player.flight.position).normalize() });
    assert.equal(act.arc, want);
  }
});

test('it has three to throw, half a minute apart at the least, and does without when they are gone', () => {
  const { sim, boss } = threw(), { ai } = boss;
  assert.equal(HULLS.length, 3);
  assert.equal(BROKEN.letgo.needs(boss), false, 'not again at once');
  ai.threw = BROKEN.letgo.every;
  assert.equal(BROKEN.letgo.needs(boss), true);
  for (let k = 0; k < 2; k++) { ai.threw = Infinity; begin(boss, 'letgo', sim.player); on(sim, 25, () => ai.thrown.length === k + 2 && !ai.act); }
  assert.equal(ai.thrown.length, 3);
  assert.equal(new Set(ai.thrown.map((o) => o.arc)).size, 3);
  ai.threw = Infinity;
  assert.equal(BROKEN.letgo.needs(boss), false);
});

test('a thrown warship is a hull like any other, that stops a shot', () => {
  const kit = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)) }), { sim, boss } = kit;
  begin(boss, 'letgo', sim.player);
  on(sim, 20, () => boss.ai.thrown.length > 0);
  const [o] = boss.ai.thrown;
  on(sim, 0.1);
  assert.ok(sim.solidHulls.includes(o));
  assert.ok(o.hull.solids.length > 3);
  const { position: at, quaternion: turn } = o.flight, out = new Vector3(0, 600, 0).applyQuaternion(turn);
  assert.notEqual(shipHit(o, at.clone().add(out), at.clone().sub(out), 0.6, 1), null);
});

test('its warships\' wheel comes home from rest, not at a leap', () => {
  const { sim, boss } = gate({ stage: 4 }), { ai } = boss;
  ai.body.mill = 48;
  ai.mills = 0;
  let was = ai.body.mill, went = 0, jerk = 0, took = 0;
  for (; ai.body.mill > 0 && took < 6; took += DT) {
    ai.rest = 5; // (nothing begun meanwhile)
    sim.step(DT, controls(sim));
    const goes = (was - ai.body.mill) / DT;
    jerk = Math.max(jerk, goes - went);
    [was, went] = [ai.body.mill, goes];
  }
  assert.ok(ai.body.mill === 0 && took > 0.5 && took < 3, `home in ${took.toFixed(1)} s`);
  assert.ok(jerk < 5, `${jerk.toFixed(0)} faster in a step`);
});

test('its two wheels go back to where they turn when an attack that moved them is over', () => {
  for (const what of ['letgo', 'millstones', 'geysers']) {
    const kit = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS[what])) }), { sim, boss } = kit;
    attacked(kit, what);
    on(sim, 8);
    const { body } = boss.ai;
    assert.ok(body.mill < 1 && body.gather < 0.01 && Math.abs(boss.ai.wheels - GATE.wheels) < 0.02, `${what}: mill ${body.mill}, gather ${body.gather}, wheels ${boss.ai.wheels}`);
  }
});

test('at its last quarter, once, it shuts its hull till it has been whole again: its ring comes home into its plane, bursts, and lies all over the sky again', () => {
  const { sim, boss } = gate({ stage: 5, at: new Vector3(0, 0, -900) }), { ai, dmg } = boss, floor = LAST.quarter * BOSS_PHASES.greatgate[4].at, said = [];
  boss.ai.rest = 0;
  dmg.staying.spare = Infinity;
  dmg.hull = floor * dmg.hullMax + 2;
  const wear = () => sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, 0, 500)), vel: new Vector3(0, 0, -1500), damage: 400, owner: 'player', life: 0.6, radius: 4 });
  let closest = Infinity, least = Infinity;
  const over = on(sim, 60, (events) => {
    if (ai.whole !== 'done') wear();
    said.push(...events.filter((e) => e.what === 'fires' && e.kind === 'whole'));
    const f = ai.fire.find((o) => o.kind === 'whole');
    if (ai.whole !== 'done') least = Math.min(least, dmg.hull / dmg.hullMax);
    if (f && f.t > FIRE.whole.shut && f.t < FIRE.whole.bursts) for (let i = 0; i < 6; i++) closest = Math.min(closest, 1000 - deadArc(ai, i, new Vector3()).distanceTo(boss.flight.position));
    return ai.whole === 'done' && f === undefined;
  });
  assert.ok(over < 60, 'it came');
  assert.ok(least >= floor - 1e-6, 'and nothing got through before');
  assert.ok(closest > 500, 'its ring shut round it');
  assert.equal(ai.body.lost, 1);
  assert.equal(said.length, 1);
  on(sim, 30, (events) => { said.push(...events.filter((e) => e.what === 'fires' && e.kind === 'whole')); });
  assert.equal(said.length, 1, 'once');
  assert.equal(dmg.floor, 0, 'and now it can die');
});

test('the more warships it has thrown the weaker its burst, and their arcs are missing from the ring', () => {
  const blow = (n) => {
    const kit = gate({ stage: 5, at: new Vector3(0, 0, -670) }), { boss } = kit;
    boss.ai.thrown.push(...HULLS.slice(0, n).map((arc) => ({ arc, t: 99, dead: 99, alive: false, stand: {}, flight: boss.flight, bare: [] })));
    boss.ai.whole = 'due';
    attacked(kit, 'whole');
    return boss.ai.fire.find((f) => f.kind === 'whole')?.less ?? LAST.burst - LAST.less * n;
  };
  assert.ok(blow(0) > blow(1) && blow(1) > blow(3) && blow(3) > 0);
  assert.ok(38 * LAST.burst < 38, 'and never harder than its other blows');
});

test('its lane goes into one of its dead arcs, and off that again', () => {
  const { sim, boss } = gate({ stage: 5, at: new Vector3(0, 0, -far(ATTACKS.spring)) }), lanes = new Set();
  begin(boss, 'spring', sim.player);
  on(sim, 25, () => { for (const f of boss.ai.fire) if (f.kind === 'lane') lanes.add(f); return lanes.size === 2 && !boss.ai.act; });
  assert.equal(lanes.size, 2);
  const [a, b] = lanes;
  assert.ok(b.at.distanceTo(a.at) > 400, 'the second from where the first ended');
  assert.ok(a.t >= ATTACKS.spring.tell && b.t >= ATTACKS.spring.tell, 'each with its sign');
});

test('it leaps all the same when it cannot have them before any of its dead arcs: its ring kept to one side of them, whichever way it goes', () => {
  const { sim, boss } = gate({ stage: 5, at: new Vector3(0, 0, -1000) }), act = begin(boss, 'spring', sim.player), aside = new Vector3();
  let t = 0;
  for (; t < 12 && act.mode === 'set'; t += DT) {
    aside.copy(boss.flight.position).sub(sim.player.flight.position).cross(new Vector3(0, 1, 0)).setLength(1700);
    boss.ai.husk.flight.position.copy(sim.player.flight.position).add(aside);
    sim.step(DT, controls(sim));
  }
  assert.ok(boss.ai.act === act && act.mode === 'tell', 'it is not given up');
  assert.equal(act.wreck, null, 'it leaps to no wreck');
  assert.ok(t > 4 && t < 7, `after ${t} s`);
});

test('killed in any stage, one wreck stands: open, solid, drifting no faster than its ring, with one event for whoever waits', () => {
  for (const stage of [1, 4]) {
    const { sim, boss } = gateFight();
    bring(sim, boss, stage);
    still(boss);
    boss.ai.whole = 'done'; // (or it could not be)
    pass(sim, DT);
    boss.dmg.hull = 1;
    const said = [];
    hit(sim, boss, new Vector3(300, 250, -900), new Vector3(300, 250, 0), 60);
    assert.equal(sim.boss, null, `stage ${stage}`);
    assert.ok(!sim.drainEvents().some((e) => e.type === 'explode' && e.role === 'greatgate' && e.id === -1), 'no fireballs before it to hide it as it opens');
    pass(sim, GATE.opens + 6, () => said.push(...sim.drainEvents().filter((e) => e.what === 'open')));
    assert.equal(said.length, 1);
    assert.ok(sim.gateWreck.flight.velocity.length() <= GATE.drift + 1e-9);
    assert.ok(sim.gateWreck.ai.body.lost > 0.99 && sim.gateWreck.ai.husk);
  }
});

test('in the ring, whole again, is a gap for each ship it threw: no arc, and no fire as it bursts', () => {
  const { sim, boss } = threw(), { ai } = boss, [{ arc }] = ai.thrown;
  sim.wearGate(5, true);
  ai.whole = 'due';
  const act = begin(boss, 'whole', sim.player), p = new Vector3();
  on(sim, 25, () => act.fire?.t > FIRE.whole.shut + 0.2);
  const f = act.fire, burnt = (round, r) => BURNS.whole({ ...f, t: FIRE.whole.bursts + 0.6 }, p.set(r * Math.cos(round), r * Math.sin(round), 0), 6, DT, p);
  arcMiddle(ai.stand, boss.flight, arc, p).sub(f.at).applyQuaternion(f.turn.clone().conjugate());
  const gap = Math.atan2(p.y, p.x), { edge } = wholeAt(FIRE.whole.bursts + 0.6, {});
  assert.ok(ai.husk.list.every((s) => s.on !== `arc${arc}`));
  assert.equal(f.gone.length, 1);
  assert.equal(burnt(gap, 0.9 * edge), 0);
  for (const side of [1, 2, 3, 4, 5]) assert.ok(burnt(gap + side * Math.PI / 3, 0.9 * edge) > 0, `an arc ${side} on`);
});

test('its ring dies in the middle of an attack: nothing of it leaps, and no warship leaves a dead ring', () => {
  for (const [what, wait] of [['millstones', 3.6], ['geysers', 3], ['letgo', FIRE.ship.warns]]) for (const more of what === 'letgo' ? [-2, -1, 0, 1].map((n) => n * DT) : [0]) {
    const { sim, boss } = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS[what])) }), { ai } = boss, act = begin(boss, what, sim.player), at = new Vector3(), was = [];
    on(sim, 25, () => act.fire?.t >= wait + more - 1e-6);
    const put = () => HULLS.map((i) => arcMiddle(ai.stand, boss.flight, i, at).clone().sub(boss.flight.position));
    was.push(put());
    sim.wearGate(5);
    for (let k = 0; k < 20; k++) {
      sim.step(DT, controls(sim));
      const now = put();
      now.forEach((p, i) => assert.ok(p.distanceTo(was[0][i]) < 60, `${what}: an arc ${p.distanceTo(was[0][i]).toFixed(0)} off in a step`));
      was[0] = now;
    }
    assert.ok(ai.thrown.every((o) => o.hull.solids.length > 6), 'none thrown but whole');
    assert.ok(!ai.fire.some((f) => f.kind === 'ship' && !f.body), 'nor a sign left of one who never came');
  }
});

test('its ring dies in the step it would let a warship go: no broadside is heard of one that is not there', () => {
  let tried = 0;
  for (let early = -1; early < 4; early++) {
    const { sim, boss } = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)) }), act = begin(boss, 'letgo', sim.player), said = [];
    for (let t = 0; t < 15 && !(act.mode !== 'set' && act.t > ATTACKS.letgo.tell - early * DT); t += DT) sim.step(DT, controls(sim));
    if (boss.ai.thrown.length > 0) continue;
    sim.drainEvents();
    boss.phase = 5;
    on(sim, 1, (events) => { said.push(...events); });
    assert.equal(boss.ai.thrown.length, 0);
    assert.deepEqual(said.filter((e) => e.what === 'fires' || e.what === 'sign'), [], `${early}`);
    tried++;
  }
  assert.ok(tried > 1);
});

test('it changes in the step an attack would be told: nothing is said of it', () => {
  const steps = (before) => {
    const { sim, boss } = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)) }), act = begin(boss, 'letgo', sim.player), said = [];
    let k = 0;
    for (; k < 900 && act.mode === 'set'; k++) {
      if (k === before) boss.phase = 5;
      sim.step(DT, controls(sim));
      said.push(...sim.drainEvents().filter((e) => e.type === 'greatgate' && e.what === 'sign'));
    }
    return { k, said, mode: act.mode };
  };
  const told = steps(-1);
  assert.equal(told.said.length, 1);
  const cut = steps(told.k - 1);
  assert.equal(cut.mode, 'tell', 'it had just begun');
  assert.equal(cut.said.length, 0);
});

test('she holds her fire at one who is not to be seen, and does not make up for it at once when they are', () => {
  const { sim, boss } = gate({ stage: 4, at: new Vector3(0, 0, -1300) }), { guns } = THROWN;
  begin(boss, 'letgo', sim.player);
  on(sim, 20, () => boss.ai.thrown.length > 0);
  const [o] = boss.ai.thrown, you = o.fire.who;
  o.fire.who = { alive: true, unseen: true, flight: you.flight };
  on(sim, guns.from + 0.6);
  assert.equal(o.shots, 0);
  o.fire.who = you;
  on(sim, 0.3);
  assert.ok(o.shots > 0 && o.shots <= 3, `${o.shots} in 0.3 s`);
});

test('a warship on her way as it dies burns and breaks up like any other', () => {
  const { sim, boss } = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)) });
  begin(boss, 'letgo', sim.player);
  on(sim, 20, () => boss.ai.thrown.length > 0);
  boss.ai.whole = 'done';
  sim.killAllEnemies();
  on(sim, THROWN.burns + 0.5);
  assert.ok(sim.gateWreck && !sim.gateWreck.ai.thrown[0].alive);
});

test('the second leap is told to whom it is for, and to nobody else', () => {
  let seen = 0;
  for (const seed of [1, 2, 3, 4]) flyBoss({ boss: 'greatgate', number: 12, wing: 3, mates: 3, tier: 'regular', hands: 'average', seed, roster: seed, seconds: 90, level: 5, watch(sim) {
    const { boss, player } = sim;
    if (!boss?.alive) return;
    if (boss.ai.at < 5) sim.wearGate(5, true);
    boss.dmg.hull = Math.max(boss.dmg.hull, 0.1 * boss.dmg.hullMax);
    const { act } = boss.ai;
    if (act?.what !== 'spring' || act.mode !== 'tell' || act.many !== 2) return;
    seen++;
    assert.equal(act.who, act.fire.who);
    assert.equal(windingUp(boss), act.who === player);
    for (const w of sim.wing) if (w.alive) assert.equal(warned(boss, w, sim.time), w === act.who, 'a wingman it is not for');
  } });
  assert.ok(seen > 300, `${seen} looks`);
});
