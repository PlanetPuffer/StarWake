// Starfall, the Starwake's own ability (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md): the main gun's
// shots hang about the ship, then fall on the target together. In a quiet arena, with every main gun.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ABILITY_IDS, PRIMARY_IDS, abilitiesOf, ownAbility, statsFor } from '../src/sim/arsenal.js';
import { armedLoadout, buy, fitsShip, mergeLoadouts, mergeProgress, ownedIds, priceOf, refusalOf, shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf } from '../src/sim/flight.js';
import { PLAYABLE_SIDES } from '../src/sim/sides.js';
import { MOTES } from '../src/sim/starfall.js';
import { reflectBolt } from '../src/sim/reflect.js';
import { boltShape } from '../src/render/effects.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { shopCategories } from '../src/ui/hangar.js';
import { unveiled } from '../src/ui/mystery.js';
import { abilityEffect, abilityOf, armedCost, finaleOf, pilot } from './curvekit.js';
import { approach, quiet, withCarrier } from './landingkit.js';
import { DT, arena, bareBridge, controls, dartAhead, landed, openSpace, placeAhead, run } from './simkit.js';

const ST = statsFor('starfall', 1);
const given = (side = null) => ({ ...startingProgress(0), side, ship: 'starwake', voyage: { heard: 20, done: 5, ship: true } });
/** The Starwake in a quiet arena, `primary` in its mounts, Starfall on its key, flown for `side`. */
const flown = (primary = 'pulse', side = null, extra = {}, level = 1) => arena({ primary: { id: primary, level: 3 }, ...extra, abilities: { [side ?? 'none']: { id: 'starfall', level } } }, {}, 5, { ship: shipStats(given(side), 'starwake') });
/** Ability pressed on the steps in `at`, else `extra` alone. */
const press = (sim, at = [2], extra = {}) => (i) => controls(sim, { ...extra, ability: at.includes(i) });
const shell = (sim) => sim.player.ability.shell;
const flying = (sim) => { const out = []; sim.projectiles.forEachActive((b) => { if (b.owner === 'player') out.push(b); }); return out; };

test('for its three seconds the gun fires by itself, and every shot hangs about the ship and hits nothing', () => {
  const sim = flown(), e = dartAhead(sim, 60);
  const events = run(sim, 2.5, (i) => { placeAhead(sim, e, 60); return press(sim)(i); });
  assert.ok(shell(sim).count > 15, `${shell(sim).count} hang`);
  assert.equal(flying(sim).length, 0);
  assert.equal(e.dmg.hull, 1000);
  assert.ok(events.filter((v) => v.type === 'shot').every((v) => v.hung));
  const r = sim.player.radius;
  for (let k = 0; k < shell(sim).count - 4; k++) {
    const d = shell(sim).shots[k].off.length();
    assert.ok(d > r + 3 && d < r + 16, `shot ${k} hangs ${d.toFixed(1)} out`);
  }
});

for (const id of PRIMARY_IDS) test(`${id}: all of it falls at once on a target ahead, for what the gun would have done times its level's harm`, () => {
  const sim = flown(id, null, {}, 5), e = dartAhead(sim, 120);
  e.dmg.hull = e.dmg.hullMax = 1e6;
  const events = run(sim, 3 + 5 * DT, (i) => { placeAhead(sim, e, 120); return press(sim, [2, 2 + Math.round(3 / DT)])(i); }); // (level 5, let go at three seconds: at level 1 a shot does its own harm)
  const fell = events.filter((v) => v.type === 'starfall');
  assert.equal(fell.length, 1);
  assert.equal(shell(sim).count, 0);
  run(sim, 1.5, () => { placeAhead(sim, e, 120); return controls(sim); });
  const did = 1e6 - e.dmg.hull;
  // the same gun held on the same ship for three seconds, no ability
  const plain = flown(id), foe = dartAhead(plain, 120);
  foe.dmg.hull = foe.dmg.hullMax = 1e6;
  run(plain, 3, () => { placeAhead(plain, foe, 120); return controls(plain, { fire: true }); });
  run(plain, 2, () => { placeAhead(plain, foe, 120); return controls(plain); });
  const worth = did / (1e6 - foe.dmg.hull), { harm } = statsFor('starfall', 5), least = id === 'acidsprayer' ? 0.9 : 0.98; // (acid burns on a little less for coming at once)
  assert.ok(worth > least * harm && worth < 1.02 * harm, `${id}: ${worth.toFixed(3)} times three seconds of fire`);
});

test('at level 5 the fastest gun passes the 48 that hang, and no harm is lost', () => {
  const sim = arena({ primary: { id: 'needlegun', level: 5 }, abilities: { none: { id: 'starfall', level: 5 } } }, {}, 5, { ship: shipStats(given(), 'starwake') });
  sim.player.ability.level = 5;
  const events = run(sim, 5 - 2 * DT, press(sim));
  const hung = events.filter((v) => v.type === 'shot' && v.hung).length;
  assert.ok(hung > 48 && shell(sim).count === 48, `${hung} pulls, ${shell(sim).count} hang`);
  const harm = shell(sim).shots.reduce((n, x) => n + x.damage, 0);
  const one = Math.min(...shell(sim).shots.map((x) => x.damage)); // (one pull's: the last slots are the last to take more)
  assert.ok(Math.abs(harm / (one * hung) - 1) < 1e-9, `${harm} hang for ${hung} pulls of ${one}`);
});

test('a second press lets go at once, and the wait begins', () => {
  const sim = flown();
  const events = run(sim, 1.2, press(sim, [2, 60]));
  assert.equal(events.filter((v) => v.type === 'starfall').length, 1);
  assert.ok(flying(sim).length > 4);
  assert.equal(sim.player.ability.active, 0);
  assert.ok(sim.player.ability.cooldown > ST.cooldown - 1);
});

test('no more than its cap hang, and what more is fired is folded into those there', () => {
  const sim = flown('needlegun', null, { primary: { id: 'needlegun', level: 5 } });
  run(sim, 2.9, press(sim));
  const s = shell(sim);
  assert.equal(s.count, ST.most);
  assert.ok(s.laid > ST.most, `${s.laid} laid`);
  assert.ok(s.shots[0].damage > 1.9 * s.shots[ST.most - 1].damage);
});

test('with no target they go where the nose points; with the target dead, for the nearest foe before you', () => {
  const sim = flown();
  run(sim, 3 + 4 * DT, press(sim));
  const nose = forwardOf(sim.player.flight.quaternion, new Vector3());
  const shots = flying(sim);
  assert.ok(shots.length > 10);
  for (const b of shots) assert.ok(b.vel.clone().normalize().dot(nose) > 0.98);
  const other = flown(), mark = dartAhead(other, 100), next = dartAhead(other, 140, 50);
  const beside = () => placeAhead(other, next, 140, 50).flight.velocity.copy(other.player.flight.velocity); // flying as you are
  run(other, 2.9, (i) => { placeAhead(other, mark, 100); beside(); return press(other)(i); });
  mark.alive = false;
  run(other, 0.8, () => { beside(); return controls(other); });
  assert.ok(next.dmg.hull < 1000, 'the next one took them');
});

test('one whose target dies while it is on its way goes for the next foe before it; one let go at nothing flies straight on', () => {
  for (const aimed of [true, false]) {
    const sim = flown(), mark = dartAhead(sim, 150), next = dartAhead(sim, 420, 60);
    const beside = () => placeAhead(sim, next, 420, 60).flight.velocity.copy(sim.player.flight.velocity);
    if (!aimed) mark.alive = false;
    run(sim, 3 + 4 * DT, (i) => { if (aimed) placeAhead(sim, mark, 150); placeAhead(sim, next, -900); return press(sim)(i); }); // behind you, for now
    const ways = flying(sim).map((b) => b.vel.clone().normalize());
    assert.ok(ways.length > 10 && flying(sim).every((b) => (b.target === mark) === aimed));
    mark.alive = false;
    run(sim, 0.2, () => { beside(); return controls(sim); });
    const bent = Math.max(...flying(sim).map((b, k) => b.vel.clone().normalize().angleTo(ways[k])));
    assert.equal(bent > 0.05, aimed, `${aimed ? 'aimed' : 'at nothing'}: bent ${bent.toFixed(3)}`);
  }
});

/** The Starwake with `foes` (`[hull, ahead, to the side]`, the first of them its target) held before it through a full shell, and what each lost once it has fallen. */
function fallOn(foes, set = () => {}, level = 1) {
  const sim = flown('pulse', null, {}, level), all = foes.map(([hull, ahead, side]) => ({ e: dartAhead(sim, ahead, side), hull, ahead, side }));
  set(...all.map(({ e }) => e));
  const keep = () => { for (const { e, ahead, side } of all) if (e.alive) placeAhead(sim, e, ahead, side).flight.velocity.copy(sim.player.flight.velocity); };
  run(sim, statsFor('starfall', level).duration + 4 * DT, (i) => { keep(); for (const { e, hull } of all) e.dmg.hull = e.dmg.hullMax = hull; return press(sim)(i); });
  const sent = all.map(({ e }) => flying(sim).filter((b) => b.target === e).length);
  run(sim, 1.2, () => { keep(); return controls(sim); });
  return { sent, lost: all.map(({ e, hull }) => hull - (e.alive ? e.dmg.hull : 0)), shots: sent.reduce((n, x) => n + x, 0) };
}
test('with several foes before you each is given what ends it, your target first, and the toughest the rest', () => {
  const { sent, lost, shots } = fallOn([[40, 250, 0], [40, 270, 60], [5000, 290, -70], [40, 260, -40]]);
  assert.deepEqual([lost[0], lost[1], lost[3]], [40, 40, 40], 'the three small ones are down');
  assert.ok(sent.every((n) => n > 0) && sent[0] < 6, `${sent} shots of ${shots} sent at each`);
  assert.ok(sent[2] > shots / 2, `the toughest has most of it: ${sent}`);
  assert.ok(lost[2] > 150, `and loses ${lost[2].toFixed(0)}`);
});

test('each level reaches foes further off the nose, to either side: 25, 34, 43, 51 and 60 degrees', () => {
  const off = (deg) => [40, 250 * Math.cos(deg * Math.PI / 180), 250 * Math.sin(deg * Math.PI / 180)];
  for (const [level, wide] of [25, 33.75, 42.5, 51.25, 60].entries()) {
    const { sent, shots } = fallOn([[40, 250, 0], off(wide - 2), off(-(wide - 2)), off(wide + 2), off(-(wide + 2))], undefined, level + 1);
    assert.ok(shots > 15 && sent[1] > 0 && sent[2] > 0, `L${level + 1}: ${sent}`);
    assert.deepEqual(sent.slice(3), [0, 0], `L${level + 1}`);
  }
});

test('your own target is reached however far off your nose it is, at level 1 too, and those before you have the rest', () => {
  const sim = flown(), a = 50 * Math.PI / 180, [ahead, side] = [250 * Math.cos(a), 250 * Math.sin(a)], mark = dartAhead(sim, ahead, side), other = dartAhead(sim, 290, -70);
  run(sim, 3 + 4 * DT, (i) => {
    placeAhead(sim, mark, ahead, side);
    placeAhead(sim, other, 290, -70);
    mark.dmg.hull = 40;
    const { position } = sim.player.flight, aimDir = mark.flight.position.clone().sub(position).normalize(); // you point at it; the ship has yet to come round
    return { ...press(sim)(i), aimDir };
  });
  assert.equal(sim.player.target, mark);
  const shots = flying(sim), at = shots.filter((b) => b.target === mark).length;
  assert.ok(shots.length > 15 && at > 0 && at < 6 && shots.filter((b) => b.target === other).length === shots.length - at, `${at} of ${shots.length} at your target`);
});

test('your target has what it needs before a nearer foe has any, and is reached by its hull, not its middle', () => {
  const far = fallOn([[5000, 320, 0], [40, 200, 60]]);
  assert.deepEqual(far.sent, [far.shots, 0]);
  const big = fallOn([[5000, 640, 0], [40, 300, 90]], (e) => { e.radius = 222; }); // its middle is past the gun's reach
  assert.deepEqual(big.sent, [big.shots, 0]);
});

test('no shot goes for one who asked for quarter, as it falls or after', () => {
  const { sent, lost } = fallOn([[40, 250, 0], [40, 270, 60]], (_, e) => { e.terms = 'quarter'; e.counts = Infinity; });
  assert.deepEqual([sent[1], lost[1]], [0, 0]);
  assert.equal(lost[0], 40);
  const after = fallOn([[40, 250, 0], [400, 400, 30]], (_, e) => { e.terms = 'quarter'; e.counts = Infinity; }); // before the shots whose target is gone
  assert.deepEqual(after.lost, [40, 0]);
});

test('a weak point that passes its boss all it takes has all of it, though it has next to no hull of its own', () => {
  const sim = openSpace(flown()), { boss, bridge, at, up } = bareBridge(sim), f = sim.player.flight;
  for (const e of sim.enemies) e.stun = 1000;
  run(sim, 3 + 4 * DT, (i) => {
    for (const e of sim.enemies) if (e !== boss && e !== bridge) e.alive = false; // its darts would have their share
    f.position.copy(at).addScaledVector(up, 200);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), up.clone().negate());
    return press(sim)(i);
  });
  assert.equal(sim.player.target, bridge);
  const shots = flying(sim);
  assert.ok(shots.length > 15 && boss.alive);
  assert.equal(shots.filter((b) => b.target === bridge).length, shots.length);
});

test('with one foe before you all of it falls on that one', () => {
  const { sent, shots } = fallOn([[40, 250, 0]]);
  assert.ok(shots > 15);
  assert.equal(sent[0], shots);
});

test('those whose target is gone share themselves among the next foes before them', () => {
  const sim = flown(), mark = dartAhead(sim, 200), next = [dartAhead(sim, 400, 30), dartAhead(sim, 470, -30)];
  run(sim, 3 + 4 * DT, (i) => { placeAhead(sim, mark, 200); for (const e of next) { placeAhead(sim, e, -900); e.dmg.hull = 40; } return press(sim)(i); }); // behind you, for now
  assert.ok(flying(sim).length > 15 && flying(sim).every((b) => b.target === mark));
  mark.alive = false;
  run(sim, 3 * DT, () => { next.forEach((e, k) => placeAhead(sim, e, k ? 470 : 400, k ? -30 : 30)); return controls(sim); });
  const sent = next.map((e) => flying(sim).filter((b) => b.target === e).length);
  assert.ok(sent.every((n) => n >= 2), `${sent} at the two of them`);
});

/** The share of a full shell that lands on a dart 260 ahead crossing at 70, breaking at `turn` radians a second. */
function landedOn(turn) {
  const sim = flown(), e = dartAhead(sim, 260), v = new Vector3(70, 0, 0), up = new Vector3(0, 1, 0), at = e.flight.position.clone();
  e.dmg.hull = e.dmg.hullMax = 1e6;
  let fell = false, held = 0;
  run(sim, 5, (i) => {
    if (fell) v.applyAxisAngle(up, turn * DT);
    else at.copy(placeAhead(sim, e, 260).flight.position);
    if (fell) at.addScaledVector(v, DT);
    e.flight.position.copy(at);
    e.flight.velocity.copy(v);
    if (sim.player.ability.active > 0) held = shell(sim).count && [...shell(sim).shots].slice(0, shell(sim).count).reduce((n, s) => n + s.damage, 0);
    else if (i > 10) fell = true;
    return press(sim)(i);
  });
  return (1e6 - e.dmg.hull) / held;
}
test('a ship flying straight is hit by nearly all of it, one that breaks hard by little', () => {
  const straight = landedOn(0), breaking = landedOn(2.5);
  assert.ok(straight > 0.9, `straight ${straight.toFixed(2)}`);
  assert.ok(breaking < 0.4, `breaking ${breaking.toFixed(2)}`);
});

test('the shots that hang are lost with the ship', () => {
  const sim = flown();
  sim.invincible = false;
  run(sim, 2, press(sim));
  assert.ok(shell(sim).count > 5);
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 0.1;
  const p = sim.player.flight.position;
  sim.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -600, 0), damage: 500, owner: 'enemy', life: 1, radius: 0.6 });
  const events = run(sim, 0.3, () => controls(sim));
  assert.equal(sim.player.alive, false);
  assert.equal(shell(sim).count, 0);
  assert.ok(!events.some((e) => e.type === 'starfall'));
});

test('a step with a full shell makes nothing new: its slots are those it was armed with', () => {
  const sim = flown('scatter');
  const was = [...shell(sim).shots];
  run(sim, 5, press(sim));
  assert.ok(shell(sim).shots.every((s, k) => s === was[k]));
});

test('it breaks a cloak as it starts', () => {
  const sim = flown('pulse', null, { modules: [{ id: 'cloak', level: 1 }] });
  run(sim, 0.5, (i) => controls(sim, { modules: [i === 2] }));
  assert.equal(sim.player.cloaked, true);
  run(sim, 0.2, press(sim));
  assert.equal(sim.player.cloaked, false);
});

test('a mirror that turns one of its shots back takes its gold edge and its bend off it, and a mote has a look there', () => {
  const sim = flown('arccaster');
  run(sim, 3 + 5 * DT, press(sim));
  const b = flying(sim)[0];
  assert.ok(b.star && b.falls);
  reflectBolt(b, b.pos.clone(), new Vector3(0, 0, 1), { damage: 0.5, life: 1 }, 1);
  assert.deepEqual([b.star, b.falls], [false, false]);
  for (const id of Object.values(MOTES)) for (const owner of ['player', 'enemy']) assert.ok(boltShape(id, owner)?.scale, `${id} ${owner}`);
});

test('a leg of a planet sector ends the run: the shots that hung are lost and the recharge starts', () => {
  const ship = shipStats(given('compact'), 'starwake'), armed = mergeLoadout({ abilities: { compact: { id: 'starfall', level: 1 } } });
  const from = { ...createRun(7), sector: 3, planet: true };
  const space = createSim({ ...sectorOptions(from), loadout: armed, ship });
  run(space, 1.5, press(space));
  assert.ok(shell(space).count > 5);
  const surface = createSim({ ...sectorOptions(foldLeg(from, space, 'surface')), loadout: armed, ship });
  assert.deepEqual([surface.player.ability.active, surface.player.ability.cooldown, shell(surface).count], [0, ST.cooldown, 0]);
});

test('landing on your carrier ends the run: nothing hangs or falls from the deck', () => {
  const sim = quiet('compact', { abilities: { compact: { id: 'starfall', level: 1 } } }, shipStats(given('compact'), 'starwake'));
  const cap = withCarrier(sim);
  approach(sim, cap, 40, { out: 60 });
  const events = run(sim, 5, press(sim));
  assert.ok(sim.landings > 0, 'aboard');
  assert.ok(events.some((e) => e.type === 'shot' && e.hung), 'some hung on the way in');
  assert.ok(!events.some((e) => e.type === 'starfall'));
  assert.deepEqual([sim.player.ability.active, shell(sim).count], [0, 0]);
});

test('it has five levels, from 3 s held, 45 s of recharge, each shot its own harm and 25 degrees off the nose to 5 s, 30 s, 1.3 and 60', () => {
  const at = [1, 2, 3, 4, 5].map((level) => statsFor('starfall', level));
  assert.deepEqual(at.map((a) => a.duration), [3, 3.5, 4, 4.5, 5]);
  assert.deepEqual(at.map((a) => a.cooldown), [45, 41.25, 37.5, 33.75, 30]);
  assert.deepEqual(at.map((a) => Number(a.harm.toFixed(6))), [1, 1.075, 1.15, 1.225, 1.3]);
  assert.deepEqual(at.map((a) => a.wide), [25, 33.75, 42.5, 51.25, 60]);
});

test('its levels are sold to who has the ship, at 1000, 2000, 4000 and 8000, one level for every side', () => {
  const buyIt = { kind: 'level', id: 'starfall' };
  const without = { ...startingProgress(0), credits: 1e5 };
  assert.equal(refusalOf(without, buyIt), 'unknown', 'before it is won');
  let p = { ...given('compact'), credits: 15000 };
  for (const [k, price] of [1000, 2000, 4000, 8000].entries()) {
    assert.equal(priceOf(p, buyIt), price);
    p = buy(p, buyIt).progress;
    assert.equal(p.items.starfall, k + 2);
  }
  assert.deepEqual([p.credits, refusalOf(p, buyIt)], [0, 'max']);
  const kept = mergeProgress(JSON.parse(JSON.stringify(p)));
  assert.equal(kept.items.starfall, 5);
  for (const side of [null, ...PLAYABLE_SIDES]) {
    const seat = side ?? 'none', saved = mergeLoadout({ abilities: { [seat]: { id: 'starfall', level: 1 } } });
    assert.equal(armedLoadout({ ...kept, side }, saved, 'starwake').abilities[seat].level, 5, seat);
  }
});

test('the Shop and the Loadout show its level and the next, and nothing of it before the ship is won', () => {
  const upgrades = (p) => shopCategories(p, 'starwake').flatMap((c) => c.sections.flatMap((s) => s.cards)).filter((c) => c.key === 'item:starfall');
  assert.deepEqual(upgrades({ ...startingProgress(0), credits: 1e5 }), []);
  assert.deepEqual(upgrades(given()), [], 'won, not yet unveiled');
  const [card] = upgrades(unveiled({ ...given(), credits: 1000 }));
  assert.deepEqual([card.level, card.maxLevel, card.label], [1, 5, 'Level up 1000']);
  assert.match(card.effect, /Starfall 1 → 2 · Holds 3 s → 3\.5 s · Cooldown 45 s → 41\.25 s · Damage of each shot ×1 → ×1\.08 · Reaches off your nose 25° → 34°$/);
  const top = upgrades(unveiled({ ...given(), items: { ...given().items, starfall: 5 } }))[0];
  assert.match(top.effect, /^Starfall 5 · Holds 5 s · Cooldown 30 s · Damage of each shot ×1\.3 · Reaches off your nose 60°$/);
});

test('a save from before this, with the ship and its loadout already, has it fitted where the seat was empty', () => {
  const p = given('compact');
  const old = mergeLoadouts({ starwake: { primary: { id: 'pulse', level: 1 }, abilities: { compact: { id: 'arcburst', level: 1 }, hegemony: null, bloom: null } } }, null, p).starwake;
  assert.deepEqual([old.abilities.compact.id, old.abilities.hegemony.id, old.abilities.none.id], ['arcburst', 'starfall', 'starfall']);
  const emptied = mergeLoadouts({ starwake: { ...old, abilities: { ...old.abilities, none: null } } }, null, p).starwake;
  assert.equal(emptied.abilities.none, null, 'an empty seat you chose stays empty');
});

test('only the Starwake has it: no side lists it, no other ship can fit it, it is never sold to be unlocked', () => {
  assert.equal(ownAbility('starwake'), 'starfall');
  assert.equal(ownAbility('wayfarer'), null);
  assert.ok(!ABILITY_IDS.includes('starfall'));
  for (const side of PLAYABLE_SIDES) assert.ok(!abilitiesOf(side).includes('starfall'));
  assert.ok(!fitsShip('wayfarer', 'starfall') && fitsShip('starwake', 'starfall'));
  assert.equal(refusalOf(given(), { kind: 'unlock', id: 'starfall' }), 'unknown');
  for (const side of [null, ...PLAYABLE_SIDES]) {
    const p = given(side), seat = side ?? 'none', saved = mergeLoadout({ abilities: { [seat]: { id: 'starfall', level: 1 } } });
    assert.ok(ownedIds(p, 'ability', 'starwake').includes('starfall'), side);
    assert.ok(!ownedIds(p, 'ability', 'wayfarer').includes('starfall'), side);
    assert.equal(armedLoadout(p, saved, 'starwake').abilities[seat].id, 'starfall');
    assert.equal(armedLoadout(p, saved, 'wayfarer').abilities[seat], null);
    assert.equal(armedLoadout({ ...p, voyage: { heard: 0, done: 0 } }, saved, 'starwake').abilities[seat], null, 'not won');
  }
});

test('the ship arrives with it fitted, a pick of the side\'s own is kept beside it, side by side', () => {
  const p = { ...given('compact'), items: { ...startingProgress(0).items, arcburst: 2 } };
  const won = mergeLoadouts({ wayfarer: {} }, null, p).starwake;
  for (const seat of [...PLAYABLE_SIDES, 'none']) assert.equal(won.abilities[seat].id, 'starfall', seat);
  const kept = mergeLoadouts({ starwake: { ...won, abilities: { ...won.abilities, compact: { id: 'arcburst', level: 1 } } } }, null, p).starwake;
  assert.deepEqual([kept.abilities.compact.id, kept.abilities.hegemony.id], ['arcburst', 'starfall']);
  assert.deepEqual(armedLoadout(p, kept, 'starwake').abilities.compact, { id: 'arcburst', level: 2 });
});

/** What a pilot flying for `side`, everything at `level`, gains in sector 12 from ability `id` (the harness's own measure: see curve.test.js abilityGain). */
const gain = (side, id, finale, level) => {
  const at = (fit) => armedCost(12, pilot(level, 1, side, 'pulse', fit), finale ? finaleOf(null) : null).attrition;
  return at({}) / at({ ability: id });
};
// It is the prize for the whole story, won after the last boss, and may stand above the sides' abilities at every level
// (the coordinating session's ruling), held at level 5 to what it was first measured at.
const HELD = 1.115;
for (const [finale, shape] of [[false, 'in a boss sector'], [true, 'in a boss-less sector']]) {
  test(`every level is worth more than the one before, ${shape}`, (t) => {
    const best = Math.max(...PLAYABLE_SIDES.flatMap((side) => abilitiesOf(side).map((id) => gain(side, id, finale, 1))));
    for (const side of PLAYABLE_SIDES) {
      const own = [1, 2, 3, 4, 5].map((level) => gain(side, 'starfall', finale, level));
      t.diagnostic(`${side}: starfall ${own.map((x) => `x${x.toFixed(3)}`).join(' ')}; the best at level 1 x${best.toFixed(3)}`);
      assert.ok(own[0] > 1.01, `${side} L1: x${own[0].toFixed(3)}`);
      for (let i = 1; i < 5; i++) assert.ok(own[i] > own[i - 1], `${side} L${i + 1}: x${own[i].toFixed(3)} after x${own[i - 1].toFixed(3)}`);
      assert.ok(own[4] <= HELD, `${side} L5: x${own[4].toFixed(3)} against x${HELD}`);
    }
  });
}

test('the model gives it what hands were measured to gain by its harm, at every level flown', () => {
  for (const [level, flown] of [[1, 1.066], [3, 1.079], [5, 1.091]]) {
    const { gun } = abilityEffect(abilityOf('starfall', level), 'energy', {}, {});
    assert.ok(Math.abs(gun - flown) < 0.002, `L${level}: x${gun.toFixed(3)} against x${flown}`);
  }
});
