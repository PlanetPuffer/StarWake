// The upgrades only the Hegemony's and only the Bloom's capital has: Foundry, Veil and Old codes (src/sim/capitalown.js; the capital
// tab's design, "Upgrades of its own"): when each works, when not, and what comes of it. The Compact's: capitalown.test.js.
import { ARK_PARTS } from '../src/sim/capitalparts.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { CONSUMABLE_IDS } from '../src/sim/arsenal.js';
import { hullGap } from '../src/sim/boss.js';
import { CODES_LATE, FOUNDRY_EVERY, FOUNDRY_MOST, VEIL_REACH, createOwn, foundryItem } from '../src/sim/capitalown.js';
import { startingProgress } from '../src/sim/progress.js';
import { createRun, endRun, sectorOptions } from '../src/sim/run.js';
import { messageFor } from '../src/ui/messages.js';
import { battleSector, launched } from './battlekit.js';
import { land, squadron } from './baykit.js';
import { squadronSim } from './handskit.js';
import { DT, controls, run } from './simkit.js';

const count = (events, type) => events.filter((e) => e.type === type).length;
const CAPS = { kinds: 2, each: 3 };

/** A squadron sector beside the Bastion with Foundry, or `own`, its waves held off, you carrying `carry`. */
function bastion(carry, own = ['foundry']) {
  const sim = squadron({ side: 'hegemony', own });
  sim.player.consumables = carry.map(([id, count]) => ({ id, count }));
  return sim;
}
/** You land and stay a moment: what is said of the item, and what you carry. */
function landing(sim) {
  land(sim); // drains: the events are read from the next one
  return sim.player.consumables.map((c) => [c.id, c.count]);
}
const [A, B, C] = CONSUMABLE_IDS;

test('Foundry makes what you are shortest of, else a kind there is a slot for, else nothing', () => {
  const rng = createRng(1);
  assert.equal(foundryItem([{ id: A, count: 2 }, { id: B, count: 1 }], CAPS, rng), B);
  assert.equal(foundryItem([{ id: A, count: 0 }, { id: B, count: 0 }], CAPS, rng), A, 'the first of two as short');
  assert.equal(foundryItem([{ id: A, count: 3 }, { id: B, count: 3 }], CAPS, rng), null);
  const drawn = new Set();
  for (let i = 0; i < 200; i++) drawn.add(foundryItem([{ id: A, count: 3 }], CAPS, rng));
  assert.deepEqual([...drawn].sort(), CONSUMABLE_IDS.filter((id) => id !== A).sort(), 'any other kind');
  drawn.clear();
  for (let i = 0; i < 200; i++) drawn.add(foundryItem([], CAPS, rng));
  assert.equal(drawn.size, CONSUMABLE_IDS.length);
});

test('Foundry: one item a landing, free, the next only once it has had its time; full up, none, and the next landing has it', () => {
  const sim = bastion([[A, 2], [B, 1]]), { score } = sim;
  assert.deepEqual(landing(sim), [[A, 2], [B, 2]]);
  assert.equal(sim.score, score);
  assert.deepEqual(run(sim, 5, () => controls(sim)).filter((e) => e.type === 'supply'), [], 'one, however long you stay');
  sim.launch();
  run(sim, 4, () => controls(sim));
  assert.deepEqual(landing(sim), [[A, 2], [B, 2]], 'too soon');
  sim.launch();
  run(sim, FOUNDRY_EVERY, () => controls(sim));
  assert.deepEqual(landing(sim), [[A, 3], [B, 2]]);
  assert.deepEqual(sim.stowed, {}, 'nothing goes past you to the stock');
  for (let i = 0; i < 3; i++) {
    sim.launch();
    run(sim, FOUNDRY_EVERY, () => controls(sim));
    sim.player.consumables[0].count = 0;
    land(sim);
    assert.equal(sim.player.consumables[0].count, i === 0 ? FOUNDRY_MOST - 2 : 0, 'the third, and then none');
  }
  assert.equal(sim.player.consumables[0].count, 0, 'three in a sector, and no more however long you wait');
  const full = bastion([[A, 99], [B, 99], [C, 99]]);
  assert.deepEqual(landing(full), [[A, 99], [B, 99], [C, 99]]);
  full.player.consumables[0].count = 0;
  full.launch();
  run(full, 4, () => controls(full));
  assert.deepEqual(landing(full), [[A, 1], [B, 99], [C, 99]], 'what it did not make is still there to make');
});

test('Foundry: not without it, not as a battle opens with you aboard, and in a battle as anywhere', () => {
  assert.deepEqual(landing(bastion([[A, 1]], [])), [[A, 1]]);
  const sim = launched(battleSector({ side: 'hegemony', rival: 'compact', own: ['foundry'] }));
  assert.equal(count(sim.drainEvents(), 'supply'), 0);
  sim.invincible = true;
  sim.player.consumables = [{ id: A, count: 0 }];
  land(sim);
  assert.deepEqual(sim.player.consumables, [{ id: A, count: 1 }]);
});

test('what Foundry says: the item, how long the next takes, that you are full or that it has made its three', () => {
  const sim = bastion([[A, 1]]);
  const said = () => { const events = []; const drain = sim.drainEvents; sim.drainEvents = () => { const e = drain(); events.push(...e); return e; }; land(sim); sim.drainEvents = drain; return events; };
  const [made] = said().filter((e) => e.type === 'supply');
  assert.deepEqual([made.id, made.from, made.stowed], [A, 'foundry', false]);
  assert.match(messageFor(made, sim).news.text, /^FOUNDRY · A FREE /);
  assert.ok(messageFor(made, sim).kit, 'and in the kit, as any');
  sim.launch();
  run(sim, 4, () => controls(sim));
  const [soon] = said().filter((e) => e.type === 'foundryIdle');
  assert.ok(soon.wait > FOUNDRY_EVERY - 40 && soon.wait < FOUNDRY_EVERY, `${soon.wait}`);
  assert.equal(messageFor(soon, sim).news.text, `FOUNDRY · THE NEXT ITEM IS READY IN ${soon.wait} S`);
  assert.equal(messageFor({ type: 'foundryIdle', why: 'full' }, sim).news.text, 'FOUNDRY · YOU CARRY ALL YOU CAN');
  assert.equal(messageFor({ type: 'foundryIdle', why: 'spent', wait: 9 }, sim).news.text, 'FOUNDRY · NOTHING MORE THIS SECTOR');
});

/** A Bloom pilot's home sector beside the Hive-ark with `own` of its upgrades and `brood` creatures, the waves held off while `calm`. */
function atHome(own = ['veil', 'oldcodes'], { calm = true, brood = 0, seed = 3 } = {}) {
  const sim = squadronSim({ side: 'bloom', wing: 0, attacker: 'compact', seed, brood, own });
  sim.invincible = true;
  if (calm) sim.phaseTimer = Infinity;
  run(sim, calm ? 3 : DT, () => controls(sim));
  return sim;
}
/** `ship` put `off` from the ark's middle, out abeam, still. */
function putAt(sim, off, ship = sim.player) {
  const { cap } = sim.home;
  ship.flight.position.copy(cap.flight.position).add(new Vector3(off, 0, 0).applyQuaternion(cap.flight.quaternion));
  ship.flight.velocity.set(0, 0, 0);
}
/** A missile of `owner`'s at `target`, 300 off it. */
function fire(sim, target, owner = 'enemy', over = {}) {
  return sim.ordnance.spawn({ kind: 'missile', pos: target.flight.position.clone().add(new Vector3(0, 0, 300)), vel: new Vector3(0, 0, -95), damage: 1, life: 6, turnRate: 1.2, speed: 95, target, targetId: target.id, owner, ...over });
}

test('Veil: near the ark a missile in the air and one just fired lose you for good; further off they do not', () => {
  const sim = atHome();
  putAt(sim, 300);
  assert.ok(hullGap(sim.home.cap, sim.player.flight.position) <= VEIL_REACH);
  const one = fire(sim, sim.player, 'enemy', { vel: new Vector3(95, 0, 0) }), two = fire(sim, sim.player);
  const events = run(sim, DT, () => controls(sim)).filter((e) => e.type === 'veiled');
  assert.deepEqual([one.target, two.target], [null, null]);
  assert.deepEqual(one.vel.toArray(), [95, 0, 0], 'it never turned');
  assert.deepEqual(events.map((e) => e.first), [true, false], 'told once');
  assert.equal(messageFor(events[0], sim).news.text, 'NEAR OUR ARK · THEIR MISSILES LOSE YOU');
  assert.equal(messageFor(events[1], sim), null);
  putAt(sim, 4000);
  run(sim, DT, () => controls(sim));
  assert.equal(one.target, null, 'lost for good');
  const far = fire(sim, sim.player);
  run(sim, 0.5, () => controls(sim));
  assert.equal(far.target, sim.player);
  putAt(sim, 300);
  run(sim, DT, () => controls(sim));
  assert.equal(far.target, null, 'one on its way loses you as you come near');
});

test('Veil: your brood too; a mine, your own missiles and a ship without it are untouched', () => {
  const sim = atHome(['veil'], { brood: 1 }), mate = sim.wing.find((w) => w.brood);
  putAt(sim, 4000);
  putAt(sim, 300, mate);
  mate.flight.velocity.set(0, 0, 0);
  const at = fire(sim, mate), mine = fire(sim, mate, 'enemy', { kind: 'mine', arm: 9, blast: 1, fuse: 1 }), yours = fire(sim, mate, 'player');
  const [lost] = run(sim, DT, () => controls(sim)).filter((e) => e.type === 'veiled');
  assert.equal(at.target, null);
  assert.equal(lost.first, false, 'you are far off: that you are hidden is said when you are');
  assert.equal(mine.target, mate, 'a mine hunts on');
  assert.equal(yours.target, mate, 'only the enemy loses its lock');
  const bare = atHome([]);
  putAt(bare, 300);
  const kept = fire(bare, bare.player);
  run(bare, 0.5, () => controls(bare));
  assert.equal(kept.target, bare.player);
});

/** The home sector of `own` flown until it is cleared, every enemy down at once as it comes: the steps its groups spawned on, the events. `hurt(sim)`, each step. */
function through(own, { seed = 3, hurt = () => {} } = {}) {
  const sim = atHome(own, { calm: false, seed }), events = [], came = [];
  let ids = new Set();
  for (let i = 0; i < 400 / DT && !sim.cleared; i++) {
    hurt(sim);
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) events.push({ ...ev, at: sim.time });
    const fresh = sim.enemies.filter((e) => e.alive && !e.friendly && e.wave !== undefined && !ids.has(e.id));
    if (fresh.length) came.push(sim.time);
    ids = new Set(sim.enemies.map((e) => e.id));
    if (i % 60 === 0) sim.killAllEnemies();
  }
  return { sim, events, came };
}

test('Veil: an elite near the ark does not even begin to lock on you', () => {
  for (const [own, off, locks] of [[['veil'], 300, false], [['veil'], 4000, true], [[], 300, true]]) {
    const sim = atHome(own);
    putAt(sim, off);
    const p = sim.player.flight, back = new Vector3(0, 0, 1).applyQuaternion(p.quaternion);
    const e = sim.spawnEnemy('strafer', p.position.clone().addScaledVector(back, 250), p.quaternion.clone());
    sim.armKit(e, { primary: null, secondaries: ['seeker'], level: 1 });
    let warned = 0;
    for (let i = 0; i < 4 / DT; i++) {
      putAt(sim, off);
      sim.step(DT, controls(sim));
      warned += count(sim.drainEvents(), 'lockWarn');
    }
    assert.equal(warned > 0, locks, `${own} ${off}`);
  }
});

test('Old codes: once a sector, unhurt, in the last wave, the groups still to come are held back; every wave, its count and the clear as without', () => {
  const plain = through([]), held = through(['oldcodes']);
  const [order, ...more] = held.events.filter((e) => e.type === 'falseOrder');
  assert.ok(order);
  assert.deepEqual(more, []);
  assert.equal(order.seconds, CODES_LATE);
  assert.equal(count(plain.events, 'falseOrder'), 0);
  const waves = ({ events }) => events.filter((e) => e.type === 'waveStart' || e.type === 'waveClear').map((e) => [e.type, e.index, e.total]);
  assert.deepEqual(waves(held), waves(plain));
  const next = held.came.find((t) => t > order.at);
  assert.ok(next - order.at >= CODES_LATE - DT, `${next - order.at}`);
  assert.equal(messageFor(order, held.sim).news.text, `OLD CODES · A FALSE ORDER HOLDS THEIR NEXT GROUP FOR ${CODES_LATE} S`);
});

test('Old codes: which group they hold: hurt, any but a wave\'s first; else the last long wave\'s second half; the sector\'s last never', () => {
  const sim = atHome();
  /** The delay when `left` of a wave's `size` groups are still to come and `later` waves of so many follow, your hull at `hull`. */
  const delay = (left, size, later, hull = 1) => {
    sim.player.dmg.hull = hull * sim.player.dmg.hullMax;
    return createOwn(sim, { oldcodes: true }, 1, { emit: () => {} }).falseOrder(left, size, later.map((n) => Array(n).fill({}))) > 0;
  };
  /** The first of a wave's groups held, counted from 1, or null. */
  const held = (size, later, hull) => { for (let k = 1; k <= size; k++) if (delay(size - k + 1, size, later, hull)) return k; return null; };
  assert.deepEqual([3, 4, 5, 6].map((n) => held(n, [])), [2, 3, 3, 4], 'half of it out, the rest held');
  assert.equal(held(5, [4]), null, 'a longer wave to come');
  assert.deepEqual([held(4, [2]), held(4, [1]), held(2, []), held(1, [])], [3, 3, null, null], 'the last wave of three or more');
  assert.deepEqual([held(4, [4], 0.4), held(2, [4], 0.4), held(1, [4], 0.4)], [2, 2, null], "hurt: the next due, but a wave's first");
  assert.deepEqual([held(2, [], 0.4), held(3, [], 0.4)], [null, 2], 'never the last of the sector');
  assert.equal(held(4, [4], 0.5), null, 'half is not under half');
});

test('Old codes: hurt as you arrive, the first of them come as ever; and nothing with the ark gone, falling or still jumping in', () => {
  const low = (sim) => { sim.player.dmg.hull = 0.4 * sim.player.dmg.hullMax; };
  const hurt = through(['oldcodes'], { hurt: low }), plain = through([]), order = hurt.events.find((e) => e.type === 'falseOrder');
  assert.equal(count(hurt.events, 'falseOrder'), 1);
  assert.equal(hurt.came[0], plain.came[0]);
  assert.ok(order.at > hurt.came[0] && order.at < hurt.events.find((e) => e.type === 'waveClear').at, 'in the first wave');
  for (const [why, gone] of [
    ['away', (sim) => { sim.home.cap.closed = true; }], ['falling', (sim) => { sim.home.cap.alive = false; }], ['jumping in', (sim) => { sim.home.cap.arrival = 1; }],
  ]) {
    assert.equal(count(through(['oldcodes'], { hurt: (sim) => { low(sim); gone(sim); } }).events, 'falseOrder'), 0, why);
  }
});

test('Veil does nothing with the ark gone, falling or still jumping in', () => {
  for (const [why, gone] of [['away', (cap) => { cap.closed = true; }], ['falling', (cap) => { cap.alive = false; }], ['jumping in', (cap) => { cap.arrival = 5; }]]) {
    const sim = atHome();
    putAt(sim, 300);
    gone(sim.home.cap);
    const o = fire(sim, sim.player);
    run(sim, DT, () => controls(sim));
    assert.equal(o.target, sim.player, why);
  }
});

test("a Bloom pilot's run has what its ark was sold, and brings it all home, with one part broken if it ends beside it", () => {
  const start = { ...startingProgress(5), side: 'bloom', capitals: { bloom: { broken: [], own: ['veil'] } } };
  const sim = atHome(['veil'], { calm: false }), flown = { ...createRun(5, [], 'wayfarer', 'bloom', {}, 0, [], [], '', null, null, [], start.capitals.bloom), sector: 5 };
  assert.deepEqual(sectorOptions(flown).sector.yours.own, { shelter: false, pullback: false, foundry: false, armour: false, veil: true, oldcodes: false });
  sim.player.alive = false; // beside the ark, the sector not cleared
  const { progress, summary } = endRun(flown, sim, start);
  const { broken } = progress.capitals.bloom;
  assert.equal(broken.length, 1);
  assert.ok(ARK_PARTS.includes(broken[0]));
  assert.deepEqual([progress.capitals, summary.capital], [{ bloom: { broken, own: ['veil'] } }, { design: 'hiveark', broken }]);
});
