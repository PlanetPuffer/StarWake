// The strikes of the story's first three sectors (src/sim/storystrikes.js; beacon.js, wound.js, standoff.js): how they are
// planned, whom they go for, and what each sector does of its own as they land. How hard they are: tests/storyhard.test.js.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { DOCK_TIME, LIGHT_TIME, STALLS, STRIKES as BEACON, planBeacon } from '../src/sim/beacon.js';
import { DEFEND_TIME } from '../src/sim/defend.js';
import { forwardOf } from '../src/sim/flight.js';
import { planStrikes } from '../src/sim/standoff.js';
import { BEACON_MIX, STANDOFF_MIX } from '../src/sim/storycard.js';
import { BEHIND_YOU, HUNT_MOST, createHunt, planStoryStrikes, provoke, TURNS_AGAIN } from '../src/sim/storystrikes.js';
import { fillTerritory } from '../src/sim/territory.js';
import { STRIKES as WOUND, TEAR, planWound, woundClosed } from '../src/sim/wound.js';
import { messageFor } from '../src/ui/messages.js';
import { phaseLabel } from '../src/ui/hud.js';
import { DT, controls } from './simkit.js';
import { sectorOf } from './storykit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const count = (attacks) => attacks.flatMap((a) => a.groups).reduce((n, g) => n + g.count, 0);
/** `sim` stepped for `seconds`, nobody at the stick and nothing that can hurt you; every event. */
function step(sim, seconds, each = () => {}) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) { each(sim); sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return events;
}
const calm = (sim) => { for (const e of sim.enemies) if (e.attacker) e.alive = false; };

test('both are written out: rogues all, from more than one side at once in the middle, the same for one seed and more with the sector', () => {
  for (const [plan, first, written] of [[planBeacon, 3, BEACON], [planWound, 4, WOUND]]) {
    const { attacks } = plan(createRng(5), first);
    assert.deepEqual(plan(createRng(5), first), plan(createRng(5), first));
    assert.equal(count(attacks), count(written));
    assert.ok(attacks.flatMap((a) => a.groups).every((g) => g.side === 'rogue' && g.hunt >= 0 && g.hunt <= g.count));
    assert.ok(attacks.every((a, i) => i === 0 || a.at > attacks[i - 1].at));
    assert.ok(new Set(attacks[1].groups.map((g) => g.from ?? g.bearing)).size === 2, 'two sides at once');
    const grown = [first, first + 3, first + 6, first + 30].map((s) => count(plan(createRng(5), s).attacks));
    assert.ok(grown[2] > grown[0] && grown[1] >= grown[0] && grown[2] >= grown[1], grown.join());
    assert.equal(grown[3], grown[2], 'and then no more');
  }
});

test('one more of a group that hunts hunts too, and a lead has a kit', () => {
  const [{ groups: [g, elite] }] = planStoryStrikes(createRng(1), [{ at: 0, groups: [{ role: 'rammer', count: 2, hunt: 2, grows: 0.5 }, { role: 'gunboat', count: 1, lead: true }] }], { s: 6, from: 4 });
  assert.deepEqual([g.count, g.hunt, elite.hunt], [3, 3, 0]);
  assert.ok(elite.kit);
});

test('whatever a standoff strike is made of, it is a whole number of ships', () => {
  for (const number of [5, 9, 20]) for (const wing of [0, 3]) for (const { groups } of planStrikes(createRng(2), number, { territory: fillTerritory('open', 'compact'), mix: { ...STANDOFF_MIX, wing } })) {
    for (const g of groups) assert.ok(Number.isInteger(g.count) && g.count > 0 && Number.isInteger(g.hunt), `${g.role}: ${g.count}, ${g.hunt}`);
  }
});

test('no more than HUNT_MOST hunt you at once; the rest go for what you guard, and take the place of one that falls', () => {
  const you = {}, mark = {}, came = Array.from({ length: HUNT_MOST + 2 }, () => ({ alive: true })), plain = { alive: true }, hunt = createHunt(you);
  hunt.sent({ hunt: came.length }, [...came, plain], () => mark);
  hunt.step();
  const on = () => came.filter((e) => e.alive && e.raids === you).length;
  assert.equal(on(), HUNT_MOST);
  assert.equal(plain.raids, mark);
  assert.equal(came.at(-1).raids, mark);
  came[0].alive = false;
  hunt.step();
  assert.equal(on(), HUNT_MOST);
});

test('one that hunts only for so long goes for what you guard after it, and leaves its place on you to the next', () => {
  const you = {}, mark = {}, came = Array.from({ length: HUNT_MOST + 1 }, () => ({ alive: true })), hunt = createHunt(you);
  hunt.sent({ hunt: 1, huntsFor: 5 }, came.slice(0, 1), () => mark);
  hunt.sent({ hunt: HUNT_MOST }, came.slice(1), () => mark);
  const on = () => came.map((e) => e.raids === you);
  hunt.step(4);
  assert.deepEqual(on(), [true, true, true, false]);
  hunt.step(1);
  assert.equal(came[0].raids, mark);
  hunt.step(1);
  assert.deepEqual(on(), [false, true, true, true]);
});

test('a pack at your back is on you at once, whoever hunted you before it', () => {
  const you = {}, mark = {}, came = Array.from({ length: HUNT_MOST + 2 }, () => ({ alive: true })), hunt = createHunt(you);
  hunt.sent({ hunt: HUNT_MOST }, came.slice(0, HUNT_MOST), () => mark);
  hunt.sent({ hunt: 2, behind: true }, came.slice(HUNT_MOST), () => mark);
  hunt.step();
  assert.deepEqual(came.map((e) => e.raids === you), [true, false, false, true, true]);
});

test('one that hunts only for so long, turned by a rider and freed again, goes for what you guard', () => {
  const you = {}, mark = {}, reaver = { alive: true }, hunt = createHunt(you);
  hunt.sent({ hunt: 1, huntsFor: 5 }, [reaver], () => mark);
  hunt.step(1);
  reaver.friendly = true;
  hunt.step(1);
  reaver.friendly = false;
  hunt.step(1);
  assert.equal(reaver.raids, mark);
});

test('one you hit turns on you, and no hit of yours holds it there', () => {
  const rogue = {};
  provoke(rogue, 10);
  provoke(rogue, 10 + TURNS_AGAIN / 2);
  assert.equal(rogue.spottedAt, 10);
  provoke(rogue, 10 + TURNS_AGAIN);
  assert.equal(rogue.spottedAt, 10 + TURNS_AGAIN);
});

test('its hunters come for you and the rest for the tender, however near you are; a cloak hides you from them', () => {
  const sim = sectorOf({ chapter: 1, number: 3, seed: 4 });
  sim.invincible = true;
  step(sim, 21);
  const rogues = sim.enemies.filter((e) => e.attacker), hunters = rogues.filter((e) => e.raids === sim.player);
  assert.ok(hunters.length > 0 && hunters.length < rogues.length / 2, `${hunters.length} of ${rogues.length}`);
  assert.ok(rogues.every((e) => e.ai.quarry === e.raids || e.arrival > 0), 'each on what it was sent at');
  step(sim, 3, () => { sim.player.cloaked = true; });
  assert.ok(hunters.filter((e) => e.alive).every((e) => e.ai.quarry !== sim.player));
});

/** `sim` flown by `fly` till its next pack at your back has all come in: each of it as it came, `{ e, from (the way from you, against your nose as the first came), far, on (whether it came for you) }`, and how often it was said. */
function packIn(sim, count, fly = () => {}) {
  const nose = new Vector3(), pack = [], seen = new Set();
  let told = 0;
  for (let t = 0; t < 125 && !(pack.length === count && pack.every((p) => p.on !== undefined)); t += DT) {
    fly(sim, pack);
    for (const e of sim.enemies) seen.add(e.id);
    sim.step(DT, controls(sim));
    const { position, quaternion } = sim.player.flight;
    told += typed(sim.drainEvents(), 'huntersBehind').length;
    if (told > 0) for (const e of sim.enemies) if (!seen.has(e.id) && e.attacker && e.role === 'rammer') {
      if (pack.length === 0) forwardOf(quaternion, nose);
      const off = e.flight.position.clone().sub(position), far = off.length();
      pack.push({ e, from: off.normalize().dot(nose), far });
    }
    for (const p of pack) if ((p.steps = (p.steps ?? 0) + 1) === 3) p.on = p.e.raids === sim.player;
  }
  return { pack, told };
}
for (const { chapter, number, strikes } of [{ chapter: 1, number: 3, strikes: BEACON }, { chapter: 2, number: 4, strikes: WOUND }]) {
  const at = strikes.findIndex((a) => a.groups.some((g) => g.behind)), { count } = strikes[at].groups.find((g) => g.behind);
  /** The sector from the strike before that pack's on, with you out by what you guard, its health kept whole. */
  const near = () => {
    const sim = sectorOf({ chapter, number, seed: 4 });
    sim.invincible = true;
    const keep = () => { const { dmg } = sim.station ?? sim.freighters[0]; Object.assign(dmg, { hull: dmg.hullMax, shield: dmg.shieldMax }); };
    for (let t = 0; t < 125 && sim.waveIndex <= at; t += DT) { keep(); calm(sim); step(sim, DT); }
    sim.player.flight.position.copy((sim.station ?? sim.freighters[0]).flight.position).add(new Vector3(0, 120, 0));
    return sim;
  };
  test(`chapter ${chapter}: a pack comes in at your back, a way off, all of it for you, and the comms say so once`, () => {
    const sim = near(), { pack, told } = packIn(sim, count);
    assert.equal(pack.length, count);
    for (const { from, far, on } of pack) assert.ok(from < -0.2 && far > 0.8 * BEHIND_YOU && on, `${from.toFixed(2)}, ${far.toFixed(0)}, ${on}`);
    assert.equal(told, 1);
    assert.match(JSON.stringify(messageFor({ type: 'huntersBehind' }, sim).news), /BEHIND YOU/);
  });
  test(`chapter ${chapter}: turn on them as they come, and the rest of the pack comes from there too`, () => {
    const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
    let done = false;
    const { pack } = packIn(near(), count, (sim, came) => { if (came.length > 0 && !done) { sim.player.flight.quaternion.premultiply(turned); done = true; } });
    assert.equal(pack.length, count);
    assert.ok(pack.every(({ from }) => from < -0.2 && Math.abs(from - pack[0].from) < 0.2), pack.map(({ from }) => from.toFixed(2)).join());
  });
}

test('your back to the edge of the sector, a pack still comes in behind you', () => {
  const sim = sectorOf({ chapter: 2, number: 4, seed: 4 }), edge = new Vector3(0, 0, -(sim.plan.arena - 400));
  sim.invincible = true;
  const hold = () => { calm(sim); sim.player.flight.position.copy(edge); sim.player.flight.velocity.set(0, 0, 0); sim.player.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(0, 0, 1)); };
  const { pack, told } = packIn(sim, 1, hold);
  assert.equal(told, 1);
  assert.ok(pack[0].from < -0.2, `${pack[0].from}`);
});

test('the last strike on the beacon comes on time, though fire holds the reactor', () => {
  const sim = sectorOf({ chapter: 1, number: 3, seed: 4 }), m = sim.mission, last = BEACON.at(-1).at;
  sim.invincible = true;
  for (let t = 0; t < 200 && m.docked < DOCK_TIME; t += DT) step(sim, DT, calm);
  step(sim, (last - 1) * LIGHT_TIME + 0.5, () => { calm(sim); sim.freighters[0].dmg.hull -= 0.01; });
  assert.ok(m.lit < 1, `${m.lit}`);
  assert.equal(sim.waveIndex, BEACON.length);
});

test('the Reaver comes for you as it jumps in, the comms say so, and then it goes for the hull', () => {
  const sim = sectorOf({ chapter: 2, number: 4, seed: 4 }), group = WOUND[2].groups[0];
  sim.invincible = true;
  const heard = [];
  let reaver = null;
  for (let t = 0; t < 100 && !reaver; t += DT) {
    calm(sim);
    heard.push(...step(sim, DT));
    reaver = sim.enemies.find((e) => e.alive && e.role === 'reaver');
  }
  const [arrive] = typed(heard, 'reaverArrive');
  assert.match(JSON.stringify(messageFor(arrive, sim).news), /COMING FOR YOU/);
  step(sim, 2);
  assert.equal(reaver.raids, sim.player);
  step(sim, group.huntsFor);
  assert.equal(reaver.raids, sim.station);
});

test('the reactor stops while the tender is under fire, says so once, and goes on once it is left alone', () => {
  const sim = sectorOf({ chapter: 1, number: 3, seed: 4 }), m = sim.mission;
  sim.invincible = true;
  const heard = [];
  for (let t = 0; t < 200 && m.lit < 10; t += DT) heard.push(...step(sim, DT, calm));
  assert.ok(m.docked >= DOCK_TIME);
  assert.equal(typed(heard, 'beaconStall').length, 0);
  const [tender] = sim.freighters, was = m.lit, shot = () => { calm(sim); tender.dmg.hull -= 0.5; };
  const held = step(sim, 3, shot);
  assert.ok(m.lit - was < 0.1, `${m.lit - was}`);
  assert.equal(m.stalled, true);
  assert.match(phaseLabel(sim), /REACTOR STOPPED AT \d+%$/);
  const [stall] = typed(held, 'beaconStall');
  assert.match(messageFor(stall, sim).news.text ?? JSON.stringify(messageFor(stall, sim).news), /REACTOR STOPS UNDER FIRE/);
  step(sim, STALLS + 2, calm);
  assert.ok(m.lit > was + 1.5, 'on again');
  assert.equal(typed(step(sim, 1, shot), 'beaconStall').length, 0, 'said once');
});

test('the hull badly hurt, the wound is cut open again, twice and no more', () => {
  const sim = sectorOf({ chapter: 2, number: 4, seed: 4 }), m = sim.mission, { dmg } = sim.station;
  sim.invincible = true;
  step(sim, 60, calm);
  const closed = woundClosed(m), hurtTo = (share) => step(sim, DT, () => { calm(sim); dmg.shield = 0; dmg.hull = share * (dmg.hullMax + dmg.shieldMax); });
  assert.equal(typed(hurtTo(0.7), 'woundTorn').length, 0);
  const [torn] = typed(hurtTo(0.6), 'woundTorn');
  assert.ok(Math.abs(closed - woundClosed(m) - TEAR / DEFEND_TIME) < 0.01, `${closed} to ${woundClosed(m)}`);
  assert.ok(messageFor(torn, sim).news);
  assert.equal(typed(hurtTo(0.6), 'woundTorn').length, 0);
  assert.equal(typed(hurtTo(0.3), 'woundTorn').length, 1);
  assert.equal(typed(hurtTo(0.1), 'woundTorn').length, 0);
});

test('whatever world or star lies beside the road, every ship of every strike comes', () => {
  for (let seed = 1; seed <= 14; seed++) {
    const sim = sectorOf({ chapter: 1, number: 3, seed }), m = sim.mission, planned = count(m.attacks), seen = new Set();
    sim.invincible = true;
    for (let t = 0; t < 200 && !m.done; t += DT) {
      const { dmg } = sim.freighters[0];
      Object.assign(dmg, { hull: dmg.hullMax, shield: dmg.shieldMax });
      sim.step(DT, controls(sim));
      sim.drainEvents();
      for (const e of sim.enemies) if (e.attacker) { seen.add(e.id); e.alive = false; }
    }
    assert.equal(seen.size, planned, `seed ${seed}`);
  }
});

test('one a rider has turned to your side leaves the tender and you alone, though it was sent at one of you', () => {
  const sim = sectorOf({ chapter: 1, number: 3, seed: 4 });
  sim.invincible = true;
  step(sim, 21);
  const rogues = sim.enemies.filter((e) => e.attacker), turned = [rogues.find((e) => e.raids === sim.player), rogues.find((e) => e.raids === sim.freighters[0])];
  for (const e of turned) Object.assign(e, { side: sim.player.side, friendly: true });
  step(sim, 3);
  for (const e of turned) assert.ok(e.ai.quarry !== sim.player && e.ai.quarry !== sim.freighters[0], e.role);
});

test('a frigate that hunts you keeps the distance any frigate does; one sent at the tender comes in close', () => {
  const sim = sectorOf({ chapter: 1, number: 3, seed: 2 });
  sim.invincible = true;
  step(sim, 10, calm);
  const [frigate] = sim.spawnGroup('frigate', sim.player.flight.position.clone().setX(sim.player.flight.position.x + 420), 1, undefined, undefined, { side: 'rogue' });
  frigate.raids = sim.player;
  step(sim, 12, () => { sim.player.flight.velocity.set(0, 0, 0); });
  assert.ok(frigate.flight.position.distanceTo(sim.player.flight.position) > 280, `${frigate.flight.position.distanceTo(sim.player.flight.position).toFixed(0)}`);
});
