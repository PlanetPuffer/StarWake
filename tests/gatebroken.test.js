// The Gate's last two stages (sim/gatebroken.js, gateheart.js): the warships it throws, its two wheels, the ground its geysers want, its last
// quarter, and what stands when it is dead. (That each has a sign and a way out: gatewaysout, gateseen.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { GATE, changeOf, partOf, thrownOff } from '../src/sim/gatebody.js';
import { FIRE } from '../src/sim/gateshapes.js';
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

test('shot at, or flown into, a thrown warship is a hull like any other', () => {
  const kit = gate({ stage: 4, at: new Vector3(0, 0, -far(ATTACKS.letgo)) }), { sim, boss } = kit;
  begin(boss, 'letgo', sim.player);
  on(sim, 20, () => boss.ai.thrown.length > 0);
  const [o] = boss.ai.thrown;
  on(sim, 0.1);
  assert.ok(sim.solidHulls.includes(o));
  assert.ok(o.hull.solids.length > 3);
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

test('it leaps all the same when it cannot have them before any of its dead arcs: one who keeps after it, wherever those lie', () => {
  for (const off of [[900, 700, 0], [-2300, 0, 900], [0, -1500, -1500], [3500, 0, 0]]) {
    const { sim, boss } = gate({ stage: 5, at: new Vector3(0, 0, -600) });
    boss.ai.husk.flight.position.add(new Vector3(...off));
    const act = begin(boss, 'spring', sim.player);
    for (let t = 0; t < 9 && act.mode === 'set'; t += DT) sim.step(DT, controls(sim, { throttle: 1, aimDir: boss.flight.position.clone().sub(sim.player.flight.position).normalize() }));
    assert.notEqual(act.mode, 'set', `${off}`);
  }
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
