// Guns the Grafter's tendril tears off bosses and capital ships (docs/superpowers/specs/2026-12-23-bloom-ship-design.md,
// §2): what of theirs it can take, when it is closed to it, and that it counts as destroyed. Written against a boss's
// parts as they are listed, not a boss's own hull, so a new hull needs no new test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { BATTERY, EMITTER, NODE, TURRET } from '../src/sim/capitalraid.js';
import { closedBy } from '../src/sim/targeting.js';
import { gunOn } from '../src/sim/rack.js';
import { buy, shipStats, startingProgress } from '../src/sim/progress.js';
import { ALONG, AT, breakPart, partsOf } from './capitalkit.js';
import { DT, arena, controls, openSpace, run } from './simkit.js';

const owned = buy({ ...startingProgress(7), credits: 100000, side: 'bloom', standing: { bloom: { points: 60 } } }, { kind: 'ship', id: 'grafter' }).progress;
const grafter = () => openSpace(arena({}, {}, 5, { ship: shipStats(owned, 'grafter') }));
const GUNNED = ['carrier', 'dreadnought', 'maelstrom'], CAPITALS = ['meridian', 'bastion'];

/** A Grafter with boss `role`, or a capital of that design, carrying its parts: `{ sim, host }`, the player safe. */
function facing(role) {
  const sim = grafter(), capital = CAPITALS.includes(role);
  const host = capital ? sim.warpCapital(AT, ALONG, role, { parts: true }) : sim.spawnBoss(new Vector3(0, 0, -700), role);
  sim.invincible = true;
  run(sim, CAPITAL_ARRIVAL + 2, () => controls(sim));
  assert.ok(host.parts.length > 0 && !(host.arrival > 0), `${role} is here`);
  return { sim, host };
}
/** The player held `d` of clear space over `part`, on its own side of the ship. */
const over = (sim, part, d) => () => {
  const p = sim.player;
  p.flight.position.copy(part.flight.position).addScaledVector(part.mount.up, part.radius + p.radius + d);
  p.flight.velocity.set(0, 0, 0);
  return controls(sim);
};
const hurtTo = (e, share) => { e.dmg.shield = 0; e.dmg.hull = share * e.dmg.hullMax; };
const kinds = (sim) => sim.rack.guns.map((g) => g?.kind ?? null);
/** Break the emitters that shield section `s` of capital `host`. */
const unshield = (sim, host, s) => { for (const p of partsOf(host, EMITTER)) if (p.mount.shields === s) breakPart(sim, p); };
/** A gun of `host`'s that can be hurt now, a Meridian's first section laid open for it. */
const openGun = (sim, host) => {
  if (host.plan.design === 'meridian') unshield(sim, host, 0);
  return host.parts.find((p) => gunOn(p) && closedBy(sim, p) === null);
};

for (const role of [...GUNNED, ...CAPITALS]) test(`a gun of the ${role}'s, at half its hull, comes off as a cannon in its ship's paint and is destroyed by you`, () => {
  const { sim, host } = facing(role), gun = openGun(sim, host);
  assert.ok(gun, 'it has one open to you');
  run(sim, 2, over(sim, gun, 40));
  assert.deepEqual([sim.rack.prey, kinds(sim)], [null, []], 'not while it is whole');
  hurtTo(gun, 0.45);
  run(sim, 1.4, over(sim, gun, 40));
  assert.equal(sim.rack.prey, gun);
  assert.ok(gun.alive);
  const { kills } = sim, events = run(sim, 0.2, over(sim, gun, 40));
  assert.deepEqual(kinds(sim), ['cannon']);
  assert.equal(sim.rack.guns[0].paint, host.palette);
  assert.equal(gun.alive, false);
  assert.ok(!sim.enemies.includes(gun));
  assert.equal(events.filter((ev) => ev.type === 'gunTaken').length, 1, 'given once');
  assert.deepEqual(events.filter((ev) => ev.type === 'explode' && ev.id === gun.id).map((ev) => ev.torn), [true], 'drawn as torn off, not blown up');
  assert.equal(sim.kills, kills + 1);
  const shot = facing(role), same = openGun(shot.sim, shot.host);
  breakPart(shot.sim, same);
  assert.ok(!same.alive && same.role === gun.role);
  assert.equal(sim.score, shot.sim.score, 'it pays what one shot off does');
});

test("of a big ship's parts only its small guns have a gun to give", () => {
  for (const role of [...GUNNED, 'leviathan', 'prism', 'ironmaw', 'ovarch', ...CAPITALS]) {
    const { host } = facing(role);
    for (const p of host.parts) assert.equal(gunOn(p), ['turret', 'deckgun', 'broadside', TURRET].includes(p.role) ? 'cannon' : null, `${role}'s ${p.role}`);
    assert.equal(gunOn(host), null, `${role}: its hull's own guns stay`);
  }
  assert.ok(facing('bastion').host.parts.some((p) => p.role === BATTERY));
});

test("not a capital's gun while its section's shield stands, nor one gone dark; nor from the far side of its hull", () => {
  const { sim, host } = facing('meridian');
  const shielded = partsOf(host, TURRET).find((p) => closedBy(sim, p) === 'shield');
  hurtTo(shielded, 0.3);
  run(sim, 2, over(sim, shielded, 40));
  assert.deepEqual(kinds(sim), [], 'shielded');
  const { section } = shielded.mount;
  unshield(sim, host, section);
  run(sim, 1.6, over(sim, shielded, 40));
  assert.deepEqual(kinds(sim), ['cannon'], 'its emitters down');
  const dark = partsOf(host, TURRET).find((p) => p.alive && p.mount.section === section);
  for (const p of partsOf(host, NODE)) if (p.mount.section === section) breakPart(sim, p);
  hurtTo(dark, 0.3);
  run(sim, 2, over(sim, dark, 40));
  assert.ok(dark.alive && kinds(sim).length === 1, 'dark');

  const boss = facing('maelstrom'), gun = openGun(boss.sim, boss.host);
  hurtTo(gun, 0.3);
  run(boss.sim, 2, () => {
    const p = boss.sim.player;
    p.flight.position.copy(gun.flight.position).addScaledVector(gun.mount.up, -(gun.radius + p.radius + 20));
    return controls(boss.sim);
  });
  assert.deepEqual(kinds(boss.sim), [], 'from under it');
});

test('a gun that goes with its ship or a piece of it, not shot off, gives none, though the ship lives on a moment', () => {
  const { sim, host } = facing('maelstrom'), gun = openGun(sim, host);
  over(sim, gun, 30)();
  sim.enemies.sort((a, b) => (a === host) - (b === host)); // its parts are taken first
  sim.killAllEnemies();
  assert.deepEqual([gun.alive, kinds(sim), sim.rack.feast], [false, [], 0]);
});

test('one torn off feeds your brood, as one shot off does', () => {
  const mate = { id: 1, kind: 'needlefin', look: 5, stage: 'grown', name: 'Rook', temperament: 'hunter', hide: 1 };
  const fed = (tear) => {
    const sim = openSpace(arena({}, {}, 5, { ship: shipStats(owned, 'grafter'), sector: { number: 4, brood: [mate], raiders: 'rogue' } }));
    const host = sim.spawnBoss(new Vector3(0, 0, -700), 'maelstrom');
    sim.invincible = true;
    run(sim, 4, () => controls(sim));
    const gun = openGun(sim, host), creature = sim.wing.find((w) => w.brood), beside = () => {
      const c = over(sim, gun, 40)();
      creature.flight.position.copy(sim.player.flight.position).addScaledVector(gun.mount.up, 20);
      return c;
    };
    run(sim, 2.5, beside); // whole, it is not torn off yet; its gunners come round to you and fire
    hurtTo(gun, 0.4);
    run(sim, 1.3, beside); // the creature goes for something by now
    assert.ok(gun.alive && creature.mind.foe);
    if (tear) run(sim, 0.3, beside);
    else breakPart(sim, gun);
    assert.equal(gun.alive, false);
    return sim.brood.fed;
  };
  assert.deepEqual(fed(true), fed(false));
  assert.equal(fed(true).length, 1);
});

test('one shot off close by gives its gun; those that go down with their ship give none', () => {
  const { sim, host } = facing('maelstrom'), gun = openGun(sim, host);
  over(sim, gun, 30)();
  breakPart(sim, gun);
  assert.deepEqual([gun.alive, kinds(sim)], [false, ['cannon']]);
  const next = openGun(sim, host);
  over(sim, next, 30)();
  Object.assign(host.dmg.staying, { marks: [], free: 1, spare: Infinity }); // nothing keeps it up
  host.dmg.shield = 0;
  host.dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: host.flight.position.clone().add(new Vector3(0, host.radius + 5, 0)), vel: new Vector3(0, -900, 0), damage: 1e7, owner: 'player', life: 1, radius: 1 });
  for (let i = 0; i < 60 && host.alive; i++) sim.step(DT, over(sim, next, 30)());
  assert.equal(host.alive, false);
  assert.equal(next.alive, false);
  assert.deepEqual([kinds(sim), sim.rack.feast], [['cannon'], 0]);
});
