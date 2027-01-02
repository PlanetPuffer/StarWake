// The cruisers in the fleet battle (src/sim/cruiser.js; docs/superpowers/specs/2026-12-24-cruisers-design.md §11): where
// each stands, what breaks it, the Vigil's lamps, the Bombard's great shot, and when both fall silent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOMBARD, DYING, VIGIL } from '../src/gen/cruiserplan.js';
import { YOUR_FIRE } from '../src/sim/battle.js';
import { lanePoint as shellPoint } from '../src/sim/broadside.js';
import { hullPoint, shipGap } from '../src/sim/boss.js';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED } from '../src/sim/capital.js';
import { open } from '../src/sim/capitalraid.js';
import { CRUISER_BLAST, CRUISER_PACE, GREAT_GUN, LAMP, createCruisers, isSmallGun, stationOf, vitalPart } from '../src/sim/cruiser.js';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { LANE_END, lanePoint as runPoint } from '../src/sim/finisher.js';
import { broadsideWarning } from '../src/ui/hud.js';
import { battleSector, capitalsOf, fleetOf, fly, launched } from './battlekit.js';
import { DT, controls } from './simkit.js';

const other = (side) => (side === 'compact' ? 'hegemony' : 'compact');
/** A battle under way for `side` with no fleet ship to be in the way, and its two cruisers by design. */
function battle(side = 'compact', seed = 3, destroyers) {
  const sim = launched(battleSector({ seed, side, rival: other(side), destroyers }));
  return { sim, ...capitalsOf(sim), vigil: sim.cruisers.find((c) => c.design === 'vigil'), bombard: sim.cruisers.find((c) => c.design === 'bombard') };
}
const step = (sim) => { sim.step(DT, controls(sim)); return sim.drainEvents(); };
/** Part `p` broken by one of your shots. */
function shoot(sim, p, damage = 1e6) {
  p.dmg.staying = null; // broken by hand: what follows is asked, not how long it stood (parthold.js)
  sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage, owner: 'player', life: 1, radius: 0.6 });
  const events = step(sim);
  events.push(...step(sim));
  return events;
}
/** A missile of `owner` for `side`, `at` off cruiser `c`, going nowhere much. */
function missile(sim, c, at, { owner = 'enemy', side = other(c.side) } = {}) {
  return sim.ordnance.spawn({ kind: 'missile', pos: c.flight.position.clone().add(at), vel: new Vector3(0, 0, -1), damage: 1, owner, side, life: 60, radius: 1, speed: 1, turn: 0, target: null });
}
/** `c`'s breech open and its lane laid. */
function charged(sim, c) {
  c.wait = GREAT_GUN.charge + DT / 2;
  const events = step(sim);
  assert.equal(c.volley?.shells[0].state, 'laid');
  return events;
}

test('each side brings its own, in with its capital: six lamps or a breech and two rams to break, and four small guns', () => {
  const { sim, vigil, bombard, ours, theirs } = battle();
  assert.equal(sim.cruisers.length, 2);
  assert.equal(sim.capitals.length, 2);
  assert.deepEqual([vigil.side, bombard.side], ['compact', 'hegemony']);
  assert.deepEqual([ours.cruiser, theirs.cruiser], [vigil, bombard]);
  for (const [c, plan] of [[vigil, VIGIL], [bombard, BOMBARD]]) {
    assert.deepEqual(c.parts.map((p) => p.dmg.hullMax), plan.parts.map((p) => p.hull * sim.difficulty.hull));
    assert.equal(c.vital.length, plan.parts.filter((p) => p.vital).length);
    assert.equal(c.parts.filter(isSmallGun).length, 4);
    for (const p of c.parts) assert.ok(open(p) && !p.mending, `${p.of} can always be hurt, and is not mended`);
    assert.ok(sim.solidHulls.includes(c));
  }
});

test('eight minutes on, each still holds its place, slowly, off every hull, and out of every broadside\'s lane', () => {
  for (const [side, seed] of [['compact', 3], ['hegemony', 5]]) {
    const { sim, ours, theirs } = battle(side, seed), at = new Vector3(), pos = new Vector3();
    let near = Infinity, lane = Infinity, off = 0, fast = 0;
    for (let i = 0; i < (8 * 60) / DT; i++) {
      for (const cap of [ours, theirs]) cap.hullBar.hp = cap.hullBar.max; // never over
      for (const c of sim.cruisers) for (const p of c.parts) if (p.alive) p.dmg.hull = p.dmg.hullMax;
      step(sim);
      if (i % 20) continue;
      for (const c of sim.cruisers) {
        assert.ok(c.alive);
        off = Math.max(off, stationOf(c, at).distanceTo(c.flight.position));
        fast = Math.max(fast, c.flight.velocity.length());
        for (const z of [-0.5, -0.25, 0, 0.25, 0.5]) for (const cap of sim.capitals) near = Math.min(near, shipGap(cap, hullPoint(c, pos.set(0, 0, z * c.plan.length), pos), 1));
        for (const { volley } of sim.capitals) for (const s of volley?.shells ?? []) if (s.state !== 'done') for (let k = 0; k <= 1; k += 0.1) lane = Math.min(lane, shipGap(c, shellPoint(s, k, pos), 1));
      }
    }
    assert.ok(near > 60, `${near.toFixed(0)} from a hull`);
    assert.ok(lane > 20, `${lane.toFixed(0)} from a lane`);
    assert.ok(off < 120, `${off.toFixed(0)} off its place`);
    assert.ok(fast <= CRUISER_PACE * CAPITAL_SPEED + 1e-6);
  }
});

test('the last lamp ends the Vigil, its small guns standing: three seconds dying, then a blast at each break, and it stays a wreck nothing touches', () => {
  const { sim, vigil } = battle('hegemony');
  const seen = [];
  for (const p of vigil.vital) {
    assert.ok(vigil.alive);
    seen.push(...shoot(sim, p));
  }
  assert.ok(!vigil.alive && vigil.parts.every((p) => !p.alive));
  assert.deepEqual(seen.filter((e) => e.type === 'cruiserDown').map((e) => [e.id, e.design, e.by]), [[vigil.id, 'vigil', 'player']]);
  assert.ok(sim.solidHulls.includes(vigil) && !vigil.apart);
  fly(sim, DYING + 0.1);
  assert.ok(vigil.apart);
  step(sim);
  assert.ok(!sim.solidHulls.includes(vigil) && sim.cruisers.includes(vigil));
});

test('a blast as it comes apart hurts who is near, by no more than its worth', () => {
  const { sim, bombard } = battle();
  for (const p of bombard.vital) shoot(sim, p);
  assert.ok(!bombard.alive);
  bombard.dying = DYING - DT / 2;
  sim.invincible = false;
  const p = sim.player;
  p.guard = 0; // no longer sheltered by its launch
  p.dmg.shield = 0;
  p.flight.position.copy(hullPoint(bombard, new Vector3(0, 30, BOMBARD.breaks[0]), new Vector3()));
  p.flight.velocity.set(0, 0, 0);
  for (const e of sim.enemies) if (e.alive && !e.mount) e.flight.position.set(0, 9000, 0);
  const before = p.dmg.hull;
  step(sim);
  assert.ok(bombard.apart);
  assert.ok(p.dmg.hull < before && p.dmg.hull >= before - 2 * CRUISER_BLAST.damage, `${before} to ${p.dmg.hull}`);
});

test('your fire counts in full on a cruiser, and two fifths on a capital', () => {
  const { sim, bombard, theirs } = battle();
  const breech = bombard.vital[0], node = theirs.parts.find((p) => p.alive && open(p) && p.role !== 'pdturret' && p.dmg.hull > 60);
  const lost = (p) => { const was = p.dmg.hull; shoot(sim, p, 20); return was - p.dmg.hull; };
  const [whole, part] = [lost(breech), lost(node)];
  assert.ok(whole > 0 && Math.abs(part / whole - YOUR_FIRE) < 1e-6, `${part} against ${whole}`);
});

test('three of its parts broken bring its capital\'s hunters, its small guns not counted', () => {
  const { sim, bombard, vigil } = battle('hegemony'), t = battle();
  for (const p of t.bombard.parts.filter(isSmallGun).slice(0, 3)) shoot(t.sim, p);
  assert.equal(t.theirs.cruiser.alive, true);
  for (const p of vigil.vital.slice(0, 3)) shoot(sim, p);
  assert.ok(vigil.alive && bombard.alive);
  let hunted = false;
  fly(sim, 60, (e) => { if (e.type === 'groupAway' && e.hunts) hunted = true; });
  assert.ok(hunted, 'the next interceptors come for you');
});

test('a lamp lights a missile for four tenths of a second and burns it, one every three seconds', () => {
  const { sim, vigil } = battle();
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  for (const l of vigil.lamps.slice(1)) l.wait = 1e9; // one lamp works
  const all = [80, 100, 120].map((y) => missile(sim, vigil, new Vector3(0, y, 0))), serials = all.map((o) => o.serial), gone = [];
  let from = null;
  for (let i = 0; i < 8 / DT; i++) {
    for (const e of step(sim)) if (e.type === 'lampBurn') gone.push(sim.time);
    if (from === null && vigil.lamps[0].shot) from = sim.time;
  }
  assert.ok(Math.abs(gone[0] - from - LAMP.light) < 2 * DT, `lit ${gone[0] - from}`);
  assert.equal(gone.length, 3);
  for (const k of [1, 2]) assert.ok(gone[k] - gone[k - 1] >= LAMP.every - DT && gone[k] - gone[k - 1] < LAMP.every + LAMP.look + 2 * DT);
  assert.ok(all.every((o, i) => !o.active || o.serial !== serials[i]));
});

test('no Vigil burns your missile or your mates\', nor its own side\'s; your own burns the enemy\'s, one that is after you too', () => {
  for (const side of ['compact', 'hegemony']) {
    const { sim, vigil } = battle(side);
    const spared = [missile(sim, vigil, new Vector3(0, 90, 0), { owner: 'player', side }), missile(sim, vigil, new Vector3(20, 90, 0), { owner: 'wing', side }), missile(sim, vigil, new Vector3(40, 90, 0), { side: vigil.side }), missile(sim, vigil, new Vector3(0, LAMP.reach + 150, 0))];
    const after = missile(sim, vigil, new Vector3(-20, 90, 0));
    if (side === 'compact') after.target = sim.player;
    const serial = after.serial;
    fly(sim, 3, (e) => { if (e.type === 'lampBurn') for (const o of spared) assert.ok(o.active); });
    assert.ok(spared.every((o) => o.active));
    assert.ok(!after.active || after.serial !== serial, 'the hostile one is burned');
  }
});

test('a lamp broken as it lights its missile spares it, and a lamp gone burns none', () => {
  const { sim, vigil } = battle('hegemony', 3, false); // no dish of the Compact's destroyer to turn the missile
  for (const l of vigil.lamps.slice(1)) l.wait = 1e9;
  const o = missile(sim, vigil, new Vector3(0, 90, 0));
  fly(sim, 1, () => Boolean(vigil.lamps[0].shot));
  while (!vigil.lamps[0].shot) step(sim);
  shoot(sim, vigil.lamps[0].part);
  assert.equal(vigil.lamps[0].part.alive, false);
  fly(sim, 5);
  assert.ok(o.active);
});

test('the Bombard: twenty seconds, its lane lit for the last six, then thirty off the bar where its lane ends', () => {
  const { sim, bombard, ours } = battle();
  const times = { charge: [], away: [], hit: [] };
  let clear = Infinity;
  const hits = [];
  for (let i = 0; i < 45 / DT; i++) {
    const was = ours.hullBar.hp, laid = bombard.volley?.shells[0];
    for (const e of step(sim)) {
      if (e.type === 'cruiserCharge') times.charge.push(sim.time);
      if (e.type === 'shellAway' && e.id === bombard.id) {
        times.away.push(sim.time);
        clear = Math.min(clear, hullPoint(bombard, new Vector3(...BOMBARD.muzzle), new Vector3()).distanceTo(e.shell.from));
      }
      if (e.type === 'broadsideHit' && e.from === bombard.id) {
        times.hit.push(sim.time);
        hits.push(was - ours.hullBar.hp);
        assert.ok(shipGap(ours, e.pos, 1) < 30, 'it lands on the hull');
      }
    }
    if (laid?.state === 'laid' && bombard.volley) assert.equal(bombard.volley.shells[0], laid);
  }
  const from = CAPITAL_ARRIVAL;
  assert.ok(Math.abs(times.charge[0] - from - (GREAT_GUN.every - GREAT_GUN.charge)) < 0.1, `${times.charge[0]}`);
  assert.ok(Math.abs(times.away[0] - times.charge[0] - GREAT_GUN.charge) < 0.1);
  assert.ok(Math.abs(times.away[1] - times.away[0] - GREAT_GUN.every) < 0.1);
  assert.ok(clear < 12, `it leaves the muzzle: ${clear.toFixed(1)} off its lane`);
  assert.ok(hits.length >= 1 && hits.every((h) => h >= GREAT_GUN.damage && h % 10 < 1e-6), hits.join());
});

test('a quarter of the breech\'s hull while it glows spoils the shot: nothing lands, and the wait starts again', () => {
  const { sim, bombard, ours } = battle();
  charged(sim, bombard);
  const breech = bombard.vital[0];
  breech.dmg.hull -= 0.2 * breech.dmg.hullMax;
  step(sim);
  assert.ok(bombard.volley, 'less does not');
  breech.dmg.hull -= 0.06 * breech.dmg.hullMax;
  assert.ok(step(sim).some((e) => e.type === 'shotSpoiled'));
  assert.equal(bombard.volley, null);
  let landed = 0;
  fly(sim, 15, (e) => { if (e.type === 'broadsideHit' && e.from === bombard.id) landed++; });
  assert.equal(landed, 0);
  assert.ok(Math.abs(bombard.wait - (GREAT_GUN.every - 15)) < 0.1 && ours.alive);
});

test('each ram broken adds five seconds to its wait, and with no breech it fires no more', () => {
  const { sim, bombard } = battle();
  const [breech, ram, left] = bombard.vital, wait = bombard.wait;
  shoot(sim, ram);
  assert.ok(Math.abs(bombard.wait - wait - GREAT_GUN.ram) < 0.1, `the shot waited for is later too: ${bombard.wait} from ${wait}`);
  charged(sim, bombard);
  fly(sim, GREAT_GUN.charge + 0.1);
  assert.ok(Math.abs(bombard.wait - GREAT_GUN.every - GREAT_GUN.ram) < 0.2, `${bombard.wait}`);
  while (bombard.volley) step(sim);
  charged(sim, bombard);
  shoot(sim, breech);
  assert.ok(bombard.alive && left.alive);
  let fired = 0;
  fly(sim, 40, (e) => { if (e.type === 'shellAway' && e.id === bombard.id) fired++; });
  assert.equal(fired, 0);
  assert.equal(bombard.volley, null);
});

test('it never takes the last point of a bar', () => {
  const { sim, bombard, ours } = battle();
  charged(sim, bombard);
  fly(sim, GREAT_GUN.charge - 0.2);
  while (!bombard.volley || bombard.volley.shells[0].state !== 'away') step(sim);
  ours.volley = capitalsOf(sim).theirs.volley = null;
  ours.hullBar.hp = 12;
  const hit = [];
  while (bombard.volley) hit.push(...step(sim).filter((e) => e.type === 'broadsideHit' && e.from === bombard.id));
  assert.equal(hit.length, 1);
  assert.equal(ours.hullBar.hp, 1);
  assert.ok(ours.alive && !ours.core);
});

test('its lane warns you as a broadside\'s does, and its shell strikes you as one', () => {
  const { sim, bombard } = battle();
  charged(sim, bombard);
  for (const cap of sim.capitals) cap.volley = null;
  const { from, to } = bombard.volley.shells[0], p = sim.player, stay = () => p.flight.position.lerpVectors(from, to, 0.3); // in it as it goes with the gun
  assert.equal(broadsideWarning(sim), '');
  stay();
  assert.equal(broadsideWarning(sim), 'BROADSIDE');
  sim.invincible = false;
  let struck = false;
  fly(sim, GREAT_GUN.charge + 1, (e) => {
    if (e.type === 'shellStrike') struck = true;
    stay();
    p.flight.velocity.set(0, 0, 0);
    return struck;
  });
  assert.ok(struck);
});

test('as either bar empties both fall silent, clear of the finisher\'s run; the beaten side\'s jumps out unpaid', () => {
  const { sim, ours, theirs, vigil, bombard } = battle();
  theirs.hullBar.hp = 1;
  assert.ok(fly(sim, 60, (e) => e.type === 'coreExposed'));
  step(sim);
  assert.ok(theirs.core && vigil.crippled && bombard.crippled);
  const at = new Vector3();
  for (const c of sim.cruisers) for (let z = -LANE_END; z <= LANE_END; z += 20) for (const cap of [ours, theirs]) assert.ok(shipGap(c, hullPoint(cap, runPoint(MERIDIAN, z, at), at), 1) > 40);
  missile(sim, vigil, new Vector3(0, 90, 0));
  const score = sim.score;
  let burned = 0, shots = 0, out = null;
  fly(sim, 60, (e) => {
    if (e.type === 'lampBurn') burned++;
    if (e.type === 'shellAway' && e.id === bombard.id) shots++;
    if (e.type === 'shot' && bombard.parts.concat(vigil.parts).some((p) => p.id === e.id)) shots++;
    if (e.type === 'cruiserOut') out = e.id;
    return out !== null;
  });
  assert.equal(burned + shots, 0);
  assert.equal(out, bombard.id);
  assert.ok(!sim.cruisers.includes(bombard) && bombard.parts.every((p) => !p.alive) && sim.cruisers.includes(vigil));
  assert.ok(sim.score >= score);
});

test('your capital gone and you still there, theirs shoots its small guns only, and need not be broken for the fight to end', () => {
  const { sim, vigil, bombard, theirs } = battle();
  sim.loseBattle();
  let out = false, charges = 0;
  fly(sim, 60, (e) => { if (e.type === 'cruiserOut') out = e.id; return out; });
  assert.equal(out, vigil.id);
  fly(sim, 30, (e) => { if (e.type === 'cruiserCharge') charges++; });
  assert.equal(charges, 0);
  assert.equal(bombard.crippled, false);
  assert.equal(bombard.volley, null);
  sim.player.flight.position.copy(bombard.flight.position).add(new Vector3(0, 160, 0));
  let shots = 0;
  fly(sim, 12, (e) => { if (e.type === 'shot' && bombard.parts.some((p) => p.id === e.id)) shots++; sim.player.flight.position.copy(bombard.flight.position).add(new Vector3(0, 160, 0)); });
  assert.ok(shots > 0, 'they still answer');
  assert.notEqual(sim.phase, 'gate');
  theirs.crippled = true; // which ends it (see world.js directBattle)
  step(sim);
  assert.equal(sim.phase, 'gate');
  assert.ok(bombard.alive);
});

test('your capital lost with your Bombard\'s shell on its way, the shell goes with the ship', () => {
  const { sim, bombard, ours } = battle('hegemony');
  charged(sim, bombard);
  assert.ok(fly(sim, GREAT_GUN.charge + 1, (e) => e.type === 'shellAway' && e.id === bombard.id));
  const [shell] = bombard.volley.shells;
  ours.hullBar.hp = 0; // a loss is settled in the step the bar empties
  step(sim);
  assert.equal(sim.battleOver, 'lost');
  assert.ok(!sim.cruisers.includes(bombard));
  assert.equal(bombard.volley, null);
  assert.equal(shell.state, 'done');
});

test('each brings its cruiser in as it jumps in, the opening skipped or not', () => {
  const sim = battleSector({ seed: 3, side: 'compact', rival: 'hegemony' });
  fly(sim, 0.2);
  assert.ok(sim.opening, 'aboard as the battle opens');
  sim.step(DT, controls(sim, { fire: true }));
  sim.step(DT, controls(sim));
  const { ours } = capitalsOf(sim);
  assert.equal(ours.arrival, 0);
  assert.ok([ours.cruiser, ...ours.cruiser.parts].every((x) => x.arrival === 0));
});

test('a planet over a capital, its cruiser holds its place under it', () => {
  const { sim, ours, theirs, vigil } = battle(), up = new Vector3(0, 1, 0).applyQuaternion(ours.flight.quaternion);
  const planet = { pos: ours.flight.position.clone().addScaledVector(up, 900), harm: 700, radius: 690 };
  const made = createCruisers({ sim: { ...sim, cruisers: [] }, seed: 1, emit() {}, bodies: [planet], newId: () => 1, addPart: () => ({ flight: ours.flight, dmg: {} }), partHull: (part, hull) => Object.assign(part.dmg, { hull, hullMax: hull }) }).stand(ours, theirs);
  assert.equal(made.over, -1);
  assert.ok(made.flight.position.clone().sub(ours.flight.position).dot(up) < -200 && vigil.over === 1);
  assert.ok(made.flight.position.distanceTo(planet.pos) > planet.harm);
});

test('breakers and raiders go for the enemy\'s cruiser first, the nearest part that keeps it alive, then for the capital', () => {
  const { sim, theirs, ours, bombard } = battle(), mine = new Set();
  let on = 0, all = 0;
  fly(sim, 70, () => {
    for (const e of fleetOf(sim, ours)) if (['break', 'raid'].includes(e.task?.kind) && e.task.mark) {
      all++;
      if (e.task.mark.mount.host === bombard) { on++; mine.add(e.task.mark.of); assert.ok(!isSmallGun(e.task.mark)); }
      else assert.ok(!bombard.alive);
    }
  });
  assert.ok(all > 0 && on > 0);
  assert.equal(vitalPart(bombard, bombard.vital[1].flight.position)?.alive ?? false, bombard.vital.some((p) => p.alive));
  assert.ok(theirs.alive);
});

test('your target is a part that keeps it alive before a small gun, though the gun is nearer your aim; with none left in sight, the gun', () => {
  const { sim, bombard } = battle(), f = sim.player.flight, [breech] = bombard.vital;
  const gun = bombard.parts.find((p) => p.of === 'gun-3'), up = new Vector3(0, 1, 0).applyQuaternion(bombard.flight.quaternion);
  const held = (off) => {
    const from = gun.flight.position.clone().addScaledVector(up, off), aim = gun.flight.position.clone().addScaledVector(up, gun.radius).sub(from).normalize();
    aim.addScaledVector(new Vector3(0, 0, -1).applyQuaternion(bombard.flight.quaternion), -16 / off).normalize(); // just past the gun, away from the breech
    for (const e of sim.enemies) if (e.alive && !e.mount) e.flight.position.set(0, 9000, 0);
    for (let i = 0; i < 40; i++) {
      f.position.copy(from);
      f.velocity.set(0, 0, 0);
      f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), aim);
      sim.step(DT, controls(sim, { aimDir: aim }));
      sim.drainEvents();
    }
    return sim.player.target;
  };
  for (const off of [260, 600]) assert.ok(bombard.vital.includes(held(off)), `${sim.player.target?.of} from ${off}`); // within your gun's reach, and past it
  assert.ok(breech.alive);
  for (const p of bombard.vital) p.hidden = true; // out of reach of your guns, not broken: it would die
  for (const off of [260, 600]) assert.equal(held(off), gun);
});

test('the same seed flies the same fight', () => {
  const told = () => { const { sim } = battle('compact', 11); fly(sim, 40); return sim.cruisers.map((c) => [c.burnt, c.shots, ...c.flight.position.toArray(), ...c.parts.map((p) => p.dmg.hull)]); };
  assert.deepEqual(told(), told());
});
