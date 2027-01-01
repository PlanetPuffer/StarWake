// The Bloom's digger (src/sim/digger.js): out of its pod, under the ground and inside the wall, what throws it out of there, and what it does to what it drills.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BREAKS, DIGGER, DIGGER_COMES, DIGGER_TIME, SCARRED, diggerOf } from '../src/sim/digger.js';
import { BELL_FIRE } from '../src/sim/packs.js';
import { shipGap } from '../src/sim/boss.js';
import { PADS, offWall } from '../src/gen/baseplan.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, baseWith, crossed, withLoad } from './basefightkit.js';
import { BOLT_RADIUS } from '../src/sim/world.js';
const assault = (o = {}) => baseSim({ by: 'bloom', size: 'assault', base: baseWith({}, { free: false }), sector: 8, ...o });
const all = (sim) => sim.baseFight.packs.flatMap((p) => p.bells), diggersOf = (sim) => all(sim).filter((b) => b.digger);
const at = (b) => b.ship.flight.position, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** `sim` flown for `seconds` with nothing of theirs in the air, `each(sim, t, events)` after every step (true: enough); its events. */
function fly(sim, seconds, each = () => {}) {
  const told = [];
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    told.push(...now);
    if (each(sim, i * DT, now) === true) break;
  }
  return told;
}
/** …till the first one is in `phase`: that one. */
function first(sim, phase = 'rolls', seconds = 120) {
  let b = null;
  fly(sim, seconds, () => { b = diggersOf(sim).find((s) => s.phase === phase) ?? null; return b !== null; });
  assert.ok(b, `one gets as far as ${phase}`);
  return b;
}
/** …with nobody else of theirs on the ground. */
const alone = (sim, b) => { for (const o of all(sim)) if (o !== b) o.ship.alive = false; };
const said = (told, b, what) => told.filter((e) => e.type === 'digger' && e.id === b.ship.id && (!what || e.what === what));
const shell = (sim, b, off = 0) => sim.ordnance.spawn({ kind: 'shell', pos: new Vector3(at(b).x + off, sim.terrain.surfaceAt(at(b).x, at(b).z) + 40, at(b).z), vel: new Vector3(0, -80, 0), damage: 45, blast: 36, life: 4, owner: 'player', source: sim.player.id });

test('one pod of a wave has one, in the place of three soldiers, from sector 6, never in a raid nor the pod with a bulwark, and no more than two are there at once', () => {
  for (const [sector, each, size] of [[8, 6, 'assault'], [6, 4, 'assault'], [8, 6, 'siege']]) {
    const sim = assault({ sector, size, seed: 2 });
    let most = 0;
    fly(sim, 200, () => { most = Math.max(most, diggersOf(sim).filter((b) => b.ship.alive).length); });
    const packs = sim.baseFight.packs.filter((p) => p.all), with1 = packs.filter((p) => p.digs);
    assert.ok(with1.length >= 1 && most <= DIGGER_COMES.most, `${with1.length} of ${packs.length} packs, ${most} at once`);
    for (const p of packs) {
      assert.equal(p.bells.reduce((n, b) => n + b.counts, 0), each, 'as many as without');
      if (p.digs) assert.ok(p.bells[0].digger && p.bells[0].counts === DIGGER_COMES.for && p.bells.length === each - DIGGER_COMES.for + 1 && !p.bears, 'it is the first out');
      else assert.ok(p.bells.every((b) => !b.digger));
    }
  }
  for (const o of [{ sector: 5 }, { size: 'raid', sector: 12 }]) {
    const sim = assault(o);
    fly(sim, 60);
    assert.ok(sim.baseFight.packs.length > 0 && diggersOf(sim).length === 0);
  }
  const rng = createRng(4);
  for (let n = 1; n < 5; n++) for (let taken = -1; taken < n; taken++) for (let i = 0; i < 20; i++) {
    const k = diggerOf(rng, n, taken);
    assert.ok(n === 1 && taken === 0 ? k === -1 : k >= 0 && k < n && k !== taken);
  }
});

test('it rolls, tips, cuts under, goes under, comes up inside the wall, and drills, each for its time; four seconds and more on top before it is under', () => {
  const sim = assault({ seed: 1 }), b = first(sim, 'climbs'), told = [];
  const since = {};
  let was = '';
  fly(sim, 70, (_, t) => { if (b.phase !== was) { was = b.phase; since[was] ??= t; } return b.phase === 'drills'; }).forEach((e) => told.push(e));
  assert.deepEqual(said(told, b).map((e) => e.what).filter((w, i, l) => w !== 'breaks' && w !== l[i - 1]), ['rolls', 'tips', 'cuts', 'under', 'rises', 'drills']);
  for (const [phase, next] of [['climbs', 'rolls'], ['rolls', 'tips'], ['tips', 'cuts'], ['cuts', 'under'], ['rises', 'goes']]) assert.ok(Math.abs(since[next] - since[phase] - DIGGER_TIME[phase]) < 0.05, `${phase}: ${since[next] - since[phase]}`);
  assert.ok(since.under - since.rolls >= 4);
  const [{ pos }] = said(told, b, 'rises'), [down] = said(told, b, 'cuts');
  assert.ok(offWall(pos.x, pos.z) > 5 + DIGGER.radius && flat(pos, down.pos) > 45);
  const [{ on, at: face, yaw }] = said(told, b, 'drills');
  assert.ok(on === b.on.id && Number.isFinite(yaw) && Math.abs(flat(face, b.door) - DIGGER.radius) < 0.1 && shipGap(b.on, face, 1) < 8, 'it says what it drills, and where on it');
});

test('it is a wheel: on top it goes by the way it points, and what it has turned is the ground it has come', () => {
  for (const seed of [1, 4]) {
    const sim = assault({ seed }), b = first(sim, 'rolls');
    let p = at(b).clone(), roll = b.roll, came = 0, turned = 0, aside = 0;
    fly(sim, 60, () => {
      if (b.phase === 'rolls' || b.phase === 'goes') {
        const d = at(b).clone().sub(p);
        came += d.length(); turned += b.roll - roll;
        aside = Math.max(aside, Math.abs(d.x * Math.cos(b.yaw) - d.z * Math.sin(b.yaw)));
        assert.ok(b.sink > 0 || Math.abs(at(b).y - DIGGER.radius - sim.terrain.surfaceAt(at(b).x, at(b).z)) < 1e-6, 'its rim is on the ground');
      }
      p = at(b).clone(); roll = b.roll;
      return b.phase === 'drills';
    });
    assert.ok(came > 40 && Math.abs(turned - came / DIGGER.radius) < 0.05, `${turned} rad over ${came}`);
    assert.ok(aside < 0.02, `${aside} to a side in a step`);
  }
});

test('the ground breaks over it in a line, each where and when it is told, and none is ever moved', () => {
  const sim = assault({ seed: 1 }), b = first(sim, 'cuts');
  let kept = [];
  const told = said(fly(sim, 60, () => {
    const now = [...b.breaks.subarray(0, 4 * b.broken)];
    assert.deepEqual(now.slice(0, kept.length), kept);
    kept = now;
    return b.phase === 'drills';
  }), b, 'breaks');
  const l = Array.from({ length: b.broken }, (_, i) => new Vector3(...kept.slice(4 * i, 4 * i + 3)));
  assert.ok(l.length > 8 && l.length < BREAKS.most && told.length >= l.length - 1);
  for (const { n, pos } of told) assert.ok(l[n].distanceTo(pos) === 0);
  l.forEach((p, i) => {
    assert.ok(Math.abs(p.y - sim.terrain.surfaceAt(p.x, p.z)) < 1e-6, 'on the ground');
    if (i) assert.ok(kept[4 * i + 3] > kept[4 * i - 1] && (flat(p, l[i - 1]) < 2 * BREAKS.apart || offWall((p.x + l[i - 1].x) / 2, (p.z + l[i - 1].z) / 2) < 12), 'a line to be followed, but for the wall');
  });
});

test('right under the ground no gun hurts it nor finds it; on its way down and up they do', () => {
  const sim = assault({ seed: 1 }), b = first(sim, 'cuts');
  const shoot = () => { const p = at(b), from = new Vector3(p.x, p.y + 30, p.z); sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0), damage: 20, owner: 'player', source: sim.player.id, life: 1, radius: BOLT_RADIUS }); };
  let hull = b.ship.dmg.hull;
  shoot(); fly(sim, 0.2);
  assert.ok(b.ship.dmg.hull < hull && b.phase === 'cuts' && !b.ship.hidden);
  fly(sim, 5, () => b.phase === 'under');
  hull = b.ship.dmg.hull;
  for (let i = 0; i < 10; i++) { shoot(); fly(sim, 0.2); assert.ok(b.phase === 'under' && b.ship.hidden); }
  assert.equal(b.ship.dmg.hull, hull);
  fly(sim, 40, () => b.phase === 'rises');
  fly(sim, 0.9);
  shoot(); fly(sim, 0.2);
  assert.ok(b.ship.dmg.hull < hull && b.phase === 'rises' && !b.ship.hidden);
});

test('a missile, your mortar\'s shell or a flak cannon\'s that comes down near its place hurts it and throws it out; one well off does not', () => {
  const lets = {
    missile: (sim, b) => sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(at(b).x + 4, at(b).y + 60, at(b).z), vel: new Vector3(0, -120, 0), speed: 130, accel: 60, turnRate: 0, life: 6, damage: 40, owner: 'player', source: sim.player.id }),
    shell: (sim, b) => shell(sim, b, 10),
    flak: (sim, b) => sim.ordnance.spawn({ kind: 'flak', pos: new Vector3(at(b).x + 8, at(b).y + 50, at(b).z), vel: new Vector3(0, -200, 0), damage: 40, blast: 42, fuse: 15, life: 6, owner: 'player', source: sim.player.id }),
  };
  for (const [name, lets1] of Object.entries(lets)) {
    const sim = assault({ seed: 1 }), b = first(sim, 'under'), hull = b.ship.dmg.hull;
    fly(sim, 1);
    lets1(sim, b);
    const told = fly(sim, 3, () => b.phase === 'stands'), [out] = said(told, b, 'out');
    assert.ok(out && b.out && b.ship.dmg.hull < hull && !b.ship.hidden, `${name} throws it out`);
    assert.ok(flat(out.to, at(b)) < 0.5 && Math.abs(at(b).y - DIGGER.radius - sim.terrain.surfaceAt(at(b).x, at(b).z)) < 1e-6, 'it falls where it is told');
  }
  const sim = assault({ seed: 1 }), b = first(sim, 'under'), hull = b.ship.dmg.hull;
  fly(sim, 1);
  shell(sim, b, 70);
  fly(sim, 2);
  assert.ok(b.phase === 'under' && b.ship.dmg.hull === hull);
});

test('a missile reaches one under the ground from where it struck, as far as it shakes the ground and no further, its depth counted', () => {
  const reached = [];
  for (const off of [6, 9, 12, 13.5, 18]) {
    const sim = assault({ seed: 3 }), b = first(sim, 'under');
    alone(sim, b);
    fly(sim, 0.5);
    const v = b.ship.flight.velocity, k = off / Math.hypot(v.x, v.z), x = at(b).x - v.z * k, z = at(b).z + v.x * k;
    sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(x, sim.terrain.surfaceAt(x, z) + 12, z), vel: new Vector3(0, -120, 0), speed: 130, accel: 60, turnRate: 0, life: 6, damage: 40, owner: 'player', source: sim.player.id });
    let far = null, side = null;
    const told = fly(sim, 1, (_, __, now) => { const hit = now.find((e) => e.type === 'ordnanceHit'); if (hit && far === null) { far = hit.pos.distanceTo(at(b)); side = flat(hit.pos, at(b)); } });
    assert.ok(far !== null && Math.abs(far - DIGGER.shaken) > 0.2, `${off}: struck ${far} from it`);
    assert.equal(said(told, b, 'out').length, Number(far < DIGGER.shaken), `${off}: struck ${far} from it, ${side} to its side`);
    reached.push([far < DIGGER.shaken, side < DIGGER.shaken]);
  }
  assert.ok(reached.some(([is]) => is) && reached.some(([is, level]) => !is && level) && reached.some(([, level]) => !level), JSON.stringify(reached));
});

test('the place one under the ground is to come up for is its own: another beside it takes a different one', () => {
  let met = 0;
  for (const seed of [4, 5, 6, 8]) { // (their second comes while the first is at its work)
    const sim = assault({ seed });
    let a = null, b = null;
    fly(sim, 200, () => { const two = diggersOf(sim).filter((d) => d.ship.alive); b = two.find((d) => d.phase === 'under' && d.door); a = two.find((d) => d !== b && d.phase === 'drills'); return Boolean(a && b); });
    if (!a || !b) continue;
    met++;
    const { x, z, dx, dz } = b.door;
    a.phase = 'goes'; a.t = 0; a.on = a.door = null;
    at(a).set(x - 12 * dx, sim.terrain.surfaceAt(x - 12 * dx, z - 12 * dz) + DIGGER.radius, z - 12 * dz); // (straight before that place)
    fly(sim, 2, () => a.door !== null);
    assert.ok(a.door && a.on === b.on && flat(a.door, b.door) >= 2 * DIGGER.radius + 1, `seed ${seed}: ${a.door && flat(a.door, b.door)} apart`);
  }
  assert.ok(met >= 3, `${met} of 4`);
});

test('a siege mortar of the base that shells one who stands over it throws it out', () => {
  const sim = assault({ seed: 1, base: baseWith({ i2: 'mortar' }, { free: false }) }), b = first(sim, 'under'), hull = b.ship.dmg.hull, over = all(sim).find((o) => o !== b && o.ship.alive), shells = new Set();
  const told = fly(sim, 25, () => {
    for (const o of all(sim)) if (o !== b && o !== over) o.ship.alive = false;
    const p = at(b);
    over.ship.dmg.hull = over.ship.dmg.hullMax;
    over.ship.flight.position.set(p.x, sim.terrain.surfaceAt(p.x, p.z) + 3, p.z);
    for (const e of sim.enemies) if (e.friendly && e.role === 'mortar') shells.add(e.id);
    return b.out;
  }), blow = told.findLast((e) => e.type === 'hit' && e.targetId === b.ship.id);
  assert.ok(shells.size === 1 && b.out && b.ship.dmg.hull < hull && blow, `${b.phase}`);
});

test('a lance ends at the ground: right under it that does nothing to it, on its way down it throws it out, though a gun hits it in the same breath', () => {
  const loadout = mergeLoadout({ secondaries: [{ id: 'lance', level: 1 }, null, null] });
  for (const phase of ['under', 'cuts']) {
    const sim = assault({ seed: 1, loadout }), b = first(sim), beams = [];
    b.ship.dmg.hull = b.ship.dmg.hullMax = 5000;
    let late = 0;
    for (let i = 0; i < 14 / DT && late < 20; i++) { // held till it is that far, then let go, from right over it
      for (const e of sim.enemies) if (e.ofLanding ? all(sim).some((o) => o.ship === e && o !== b) : !e.grounded && !e.friendly) e.alive = false;
      if (late > 0 || (b.phase === phase && b.t > 0.4)) late++;
      const p = at(b), f = sim.player.flight;
      f.position.set(p.x, sim.terrain.surfaceAt(p.x, p.z) + 90, p.z);
      f.velocity.set(0, 0, 0);
      f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(0, -1, 0));
      if (phase === 'cuts' && late) sim.projectiles.spawn({ pos: new Vector3(p.x, p.y + 6, p.z), vel: new Vector3(0, -400, 0), damage: 0.5, owner: 'player', source: sim.player.id, life: 1, radius: BOLT_RADIUS });
      sim.step(DT, controls(sim, { secondary: late === 0 }));
      beams.push(...sim.drainEvents().filter((e) => e.type === 'beam' && e.owner === 'player'));
    }
    assert.equal(beams.length, 1);
    if (phase === 'under') assert.ok(b.phase === 'under' && b.ship.dmg.hull === 5000, `${b.phase}, ${b.ship.dmg.hull}`);
    else assert.ok(b.out && b.ship.dmg.hull < 4900, `${b.phase}, ${b.ship.dmg.hull}`);
  }
});

test('thrown out it stays out: slowly to the wall, drills it from outside, and through where it was once it is down', () => {
  const sim = assault({ seed: 1 }), b = first(sim, 'under');
  alone(sim, b);
  fly(sim, 1);
  shell(sim, b);
  let fastest = 0, seen = 0;
  const told = fly(sim, 60, () => {
    if (b.out) { assert.ok(b.sink === 0 && !b.ship.hidden && !['tips', 'cuts', 'under', 'rises'].includes(b.phase)); seen += DT; if (b.phase === 'goes') fastest = Math.max(fastest, b.ship.flight.velocity.length()); }
    return b.phase === 'drills';
  });
  const wall = b.on;
  assert.ok(wall.stand.kind === 'wall' && wall === b.pack.section && said(told, b, 'drills').length === 1 && offWall(at(b).x, at(b).z) > 5);
  assert.ok(seen > 5 && fastest < DIGGER.slow * 1.3, `${seen} s in sight, ${fastest} at most`);
  const whole = wall.dmg.hull;
  fly(sim, 10);
  assert.ok(wall.dmg.hull < whole && b.phase === 'drills');
  wall.dmg.hull = 1;
  fly(sim, 80, () => b.phase === 'drills' && b.on !== wall);
  assert.ok(!wall.alive && b.on && b.on !== wall && b.phase === 'drills' && b.out, 'it goes on through the gap, on top');
});

test('from above and from every side a shot does it whole harm at its work: at the tower, at a building, and thrown out at each of the two gates in the wall it is sent to', () => {
  const full = withLoad(BASES.full, 'light'), wall = (id, seed) => [seed, full, 'under', (b) => b.on.stand?.at === id];
  for (const [seed, base, thrown, there] of [[1, undefined, null, (b) => b.tower], [1, full, null, (b) => b.on.stand?.kind === 'building'], wall('wall3', 13), wall('wall7', 7)]) {
    const sim = assault({ seed, ...(base && { base }) });
    for (const e of [...sim.enemies, ...sim.wing]) if (e.friendly && e.grounded) e.stun = Infinity; // (the base's guns would throw it out)
    let b;
    if (thrown) { b = first(sim, thrown); alone(sim, b); shell(sim, b); } else b = first(sim, 'drills');
    fly(sim, 90, () => b.phase === 'drills' && b.face === 1);
    assert.ok(b.phase === 'drills' && Boolean(b.out) === Boolean(thrown) && there(b), `seed ${seed}: ${b.phase}, ${b.on?.stand?.at}`);
    const ox = -b.door.dx, oz = -b.door.dz, h = Math.SQRT1_2; // (out from what it drills: from inside that nobody shoots)
    for (const [x, y, z] of [[0, 1, 0], [ox, 0.4, oz], [(ox + oz) * h, 0.4, (oz - ox) * h], [(ox - oz) * h, 0.4, (oz + ox) * h]]) {
      const hull = b.ship.dmg.hull, d = new Vector3(x, y, z).normalize();
      sim.projectiles.spawn({ pos: at(b).clone().addScaledVector(d, 25), vel: d.clone().multiplyScalar(-400), damage: 20, damageKind: 'kinetic', owner: 'player', source: sim.player.id, life: 1, radius: BOLT_RADIUS });
      fly(sim, 0.2);
      assert.ok(hull - b.ship.dmg.hull >= 19, `${b.on.stand.at}, from (${[x, y, z].map((v) => v.toFixed(1))}): ${hull - b.ship.dmg.hull}`);
    }
  }
});

test('each first gun alone breaks it, on top or at its work', () => {
  for (const phase of ['rolls', 'drills']) for (const gun of ['pulse', 'scatter', 'rail']) {
    const { damage, rate, pellets = 1 } = { ...ITEMS[gun].base, ...ITEMS[gun].l1 }, sim = assault({ seed: 1 }), b = first(sim, phase);
    let t = 0;
    for (; b.ship.alive && t < 60; t += 1 / rate) {
      if (!b.ship.under) for (let i = 0; i < pellets; i++) sim.projectiles.spawn({ pos: at(b).clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -500, 0), damage, owner: 'player', source: sim.player.id, life: 1, radius: BOLT_RADIUS });
      fly(sim, 1 / rate);
    }
    assert.ok(!b.ship.alive && t > 2 && t < 40, `${gun}, ${phase}: ${t} s`);
  }
});

test('it never stands in anything that stands, nor in another, a parked ship or a pad, over sixty seeds, thrown out or not', () => {
  const pads = PADS.map(([x, z]) => ({ x, z })), did = { drills: 0, out: 0, inside: 0 };
  for (let seed = 1; seed <= 60; seed++) {
    const sim = assault({ seed, base: seed % 2 ? BASES.full : BASES.tenth, size: seed % 3 ? 'assault' : 'siege' });
    let n = 0;
    fly(sim, 75, (_, t) => {
      if (n++ % 12) return;
      for (const b of diggersOf(sim)) {
        if (!b.ship.alive || b.ship.under || b.climbs > 0 || b.phase === 'thrown') continue;
        if (seed % 4 === 1 && b.phase === 'rolls') b.ship.dmg.hull = b.ship.dmg.hullMax;
        const p = at(b), where = `seed ${seed}, ${t.toFixed(1)} s, ${b.phase} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`;
        for (const s of sim.standing) if (s.alive && s !== b.on) assert.ok(shipGap(s, p, 1) > 1.5, `${where}: in a ${s.stand.kind}`);
        if (b.on?.alive && b.phase !== 'drills' && !b.straight) assert.ok(shipGap(b.on, p, 1) > 1, // (there it stands by the thing as drawn: diggerstands.test.js)
          `${where}: in what it goes for (${shipGap(b.on, p, 1)})`);
        for (const e of sim.enemies) if (e.alive && e.friendly && e !== b.on && e.grounded) assert.ok(e.hull ? shipGap(e, p, 1) > 1 : flat(e.flight.position, p) > e.radius, `${where}: in a ${e.role}`);
        for (const o of diggersOf(sim)) if (o !== b && o.ship.alive && !o.ship.under && o.climbs <= 0 && o.phase !== 'thrown') assert.ok(flat(at(o), p) > 2 * DIGGER.radius - 1.5, `${where}: in another (${flat(at(o), p)})`);
        if (b.phase === 'rises' || b.phase === 'stands') for (const q of pads) assert.ok(flat(q, p) > DIGGER.radius + 8, `${where}: on a pad`);
        if (b.phase === 'drills') did.drills++;
        if (b.out) did.out++;
        if (b.inside) did.inside++;
      }
    });
  }
  assert.ok(did.drills > 500 && did.out > 300 && did.inside > 500, JSON.stringify(did));
});

/** `role` of the base's, put at (x, z) as if it had driven there, for good. */
function parked(sim, role, x, z) {
  const e = sim.enemies.find((o) => o.alive && o.friendly && o.role === role);
  e.flight.position.set(x, sim.terrain.surfaceAt(x, z) + e.plan.foot, z);
  e.stun = Infinity;
  e.ai.drive.way.length = 0;
  e.dmg.hull = e.dmg.hullMax = 1e5;
  return e;
}

test('it goes round what drives for the base where that has parked across its way, and does not come up under it', () => {
  for (const role of ['rocketcarrier', 'repairrig']) {
    const sim = assault({ seed: 1, base: BASES.full }), b = first(sim, 'rolls'), { points, went } = b.pack.lane, i = went.findIndex((w) => w > b.far + 20);
    alone(sim, b);
    b.ship.dmg.hull = b.ship.dmg.hullMax = 1e5;
    const car = parked(sim, role, points[i].x, points[i].z);
    let near = Infinity, past = false;
    fly(sim, 9, () => { if (b.phase !== 'thrown') near = Math.min(near, flat(at(b), car.flight.position)); past ||= b.far > went[i] + 12 || b.phase === 'under'; return b.ship.under; });
    assert.ok(near > car.radius && past, `${role}: ${near.toFixed(1)} off it, ${b.phase}`);
  }
  const base = baseWith({ i6: 'repairrig' }, { free: false }), then = assault({ seed: 1, base }), { x, z } = at(first(then, 'rises'));
  const sim = assault({ seed: 1, base }), b = first(sim, 'under'), { flight: { position: on }, radius } = parked(sim, 'repairrig', x, z);
  fly(sim, 30, () => b.phase === 'rises');
  assert.ok(b.phase === 'rises' && flat(at(b), on) > radius + DIGGER.radius, `up ${flat(at(b), on).toFixed(1)} off it`);
});

test('one that goes under beside what stands on its lane bores back to that, and never jumps there', () => {
  const sim = assault({ seed: 1, base: baseWith({ i6: 'repairrig' }, { free: false }) }), b = first(sim, 'rolls'), { points, went, breach } = b.pack.lane;
  const i = went.findIndex((w) => w > went[breach] - 44);
  alone(sim, b);
  b.ship.dmg.hull = b.ship.dmg.hullMax = 1e5;
  const car = parked(sim, 'repairrig', points[i].x, points[i].z), was = at(b).clone();
  let off = 0, most = 0, near = Infinity;
  fly(sim, 60, () => {
    if (b.phase === 'cuts') off = flat(at(b), points[i]);
    if (b.phase === 'under') most = Math.max(most, flat(at(b), was));
    if (b.phase === 'rises') near = flat(at(b), car.flight.position);
    was.copy(at(b));
    return b.phase === 'rises' || b.phase === 'thrown';
  });
  assert.ok(b.phase === 'rises' && off > 8 && near > car.radius + DIGGER.radius, `${b.phase}, under ${off.toFixed(1)} off it, up ${near.toFixed(1)} off it`);
  assert.ok(most <= DIGGER.down * DT + 0.01, `${most.toFixed(2)} in a step`);
});

test('a rig of the base that drives at one that stands still stops, and gets by it', () => {
  const sim = assault({ seed: 1, base: BASES.full }), b = first(sim, 'goes'), p = at(b).clone(), rig = sim.enemies.find((e) => e.alive && e.friendly && e.role === 'repairrig');
  alone(sim, b);
  b.ship.stun = Infinity;
  b.ship.dmg.hull = b.ship.dmg.hullMax = 1e5;
  let from = null;
  for (let k = 0; k < 16 && !from; k++) { const a = (k * Math.PI) / 8, free = [-40, -30, -20, -10, 10, 20].every((d) => sim.terrain.open(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 5)); if (free) from = a; }
  assert.ok(from !== null, 'there is room for it');
  const x = p.x - Math.sin(from) * 40, z = p.z - Math.cos(from) * 40;
  rig.flight.position.set(x, sim.terrain.surfaceAt(x, z) + rig.plan.foot, z);
  Object.assign(rig.ai, { mode: 'go', patient: sim.standing.find((s) => s.stand.kind === 'tower') });
  rig.ai.patient.dmg.hull *= 0.5;
  rig.ai.drive.way.push({ x: p.x + Math.sin(from) * 20, z: p.z + Math.cos(from) * 20 });
  let near = Infinity, fast = 0;
  fly(sim, 8, () => { near = Math.min(near, flat(at(b), rig.flight.position)); fast = Math.max(fast, rig.flight.velocity.length()); });
  assert.ok(fast > 15 && near > 0.75 * (rig.plan.radius + b.ship.plan.radius), `${near.toFixed(1)} off it, ${fast}`);
  assert.ok(flat(rig.flight.position, { x, z }) > 15 || rig.ai.drive.way.length === 0, 'it does not stand before it for good');
});

test('what it does a second is what three soldiers do, and no building that stood whole falls to it within six', () => {
  const [a, z] = BELL_FIRE.every, three = (3 * BELL_FIRE.damage) / ((a + z) / 2);
  assert.ok(DIGGER.harm <= three * 1.02 && DIGGER.harm > three * 0.9, `${DIGGER.harm} to ${three}`);
  const sim = assault({ seed: 1, base: BASES.small }), b = first(sim, 'drills');
  alone(sim, b);
  const on = b.on;
  assert.ok(!b.tower);
  on.dmg.hull = on.dmg.hullMax = 1e4;
  const hull = on.dmg.hull;
  let bites = 0, was = hull;
  fly(sim, 10 + DIGGER_TIME.sets, () => { if (on.dmg.hull < was) { bites++; was = on.dmg.hull; } });
  const each = (hull - on.dmg.hull) / (bites * DIGGER.bites) / sim.difficulty.damage;
  assert.ok(bites >= 18 && bites <= 21 && each > three * 0.9 && each < three * 1.1, `${each} a second, ${three} of theirs`);
  for (const base of [BASES.small, BASES.tenth, BASES.full]) for (const sector of [6, 8]) for (const s of assault({ base, sector }).standing) if (s.stand.kind !== 'wall') assert.ok(s.dmg.hull / (DIGGER.harm * sim.difficulty.damage) > 6, s.stand.kind);
});

test('the fight is flown the same again from its seed', () => {
  const run = () => { const sim = assault({ seed: 7, base: BASES.small }); fly(sim, 70); return sim.enemies.filter((e) => e.alive).map((e) => [e.role, ...e.flight.position.toArray(), e.dmg.hull]).concat(diggersOf(sim).map((b) => [b.phase, b.roll, ...b.breaks.subarray(0, 4 * b.broken)])); };
  assert.deepEqual(run(), run());
});

test('fought on both grounds, one that was under when you left is where it would have got to; one thrown out is still out', () => {
  const O = { by: 'bloom', kind: 'both', base: baseWith({}, { free: false }), sector: 8 };
  for (const phase of ['rolls', 'under', 'drills', 'out']) {
    let sim = null, b = null;
    for (let seed = 1; seed < 20 && !b; seed++) {
      sim = baseSim({ ...O, seed });
      fly(sim, 200, () => { b = diggersOf(sim).find((s) => s.phase === (phase === 'out' ? 'under' : phase)) ?? null; return b !== null; });
    }
    assert.ok(b, `one that ${phase}`);
    if (phase === 'out') { shell(sim, b); fly(sim, 3, () => b.phase === 'goes'); }
    const p = at(b).clone(), hull = b.ship.dmg.hull, broke = [...b.breaks.subarray(0, 4 * b.broken)].filter((_, i) => i % 4 < 3);
    let there = crossed(sim, O);
    fly(there, 4);
    there = crossed(there, O);
    fly(there, 0.05);
    const [c] = diggersOf(there).sort((q, r) => flat(at(q), p) - flat(at(r), p));
    assert.ok(c && c.counts === DIGGER_COMES.for && c.ship.dmg.hull <= hull + 1 && flat(at(c), p) < 75, `${phase}: ${flat(at(c), p)}, ${c.phase}, ${c.ship.dmg.hull} of ${hull}`);
    assert.equal(c.out, phase === 'out');
    assert.deepEqual([...c.breaks.subarray(0, 4 * c.broken)].filter((_, i) => i % 4 < 3).slice(0, broke.length), broke, 'the ground it broke is broken still');
    for (let i = 1; i < c.broken; i++) assert.ok(c.breaks[4 * i + 3] >= c.breaks[4 * i - 1] && c.breaks[4 * i + 3] <= there.time, `break ${i} of ${c.broken}`);
    if (phase === 'drills') assert.ok(c.inside && flat(at(c), p) < 45);
    fly(there, 50, () => c.phase === 'drills');
    assert.equal(c.phase, 'drills', phase);
  }
});

test('there and back at once it is in the phase you left it in, as far into it', () => {
  const O = { by: 'bloom', kind: 'both', base: baseWith({}, { free: false }), sector: 8 };
  for (const phase of ['rolls', 'tips', 'cuts', 'under', 'rises']) {
    let sim = null, b = null;
    for (let seed = 1; seed < 20 && !b; seed++) {
      sim = baseSim({ ...O, seed });
      fly(sim, 200, () => { b = diggersOf(sim).find((s) => s.phase === phase) ?? null; return b !== null; });
    }
    fly(sim, 0.4);
    const back = () => { const above = crossed(sim, O); fly(above, 2 * DT); const down = crossed(above, O); fly(down, 2 * DT); return down; }, there = back(), c = diggersOf(there).sort((q, r) => flat(at(q), at(b)) - flat(at(r), at(b)))[0];
    assert.deepEqual([c.phase, c.broken, c.ship.under], [b.phase, b.broken, b.ship.under]);
    assert.ok(Math.abs(c.t - b.t) < 0.1 && Math.abs(c.sink - b.sink) < 1.2 && at(c).distanceTo(at(b)) < 2, `${phase}: ${c.t} for ${b.t}, ${c.sink} for ${b.sink}, ${at(c).distanceTo(at(b))} off`);
    for (let i = 0; i < 4 * b.broken; i++) assert.ok(Math.abs(c.breaks[i] - b.breaks[i] - (i % 4 === 3 ? there.time - sim.time : 0)) < 0.15);
  }
});

test('one that is dead by the time you cross keeps none of the later pods from bringing another', () => {
  const O = { by: 'bloom', kind: 'both', base: baseWith({}, { free: false }), sector: 8 };
  let more = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = baseSim({ ...O, seed }), b = first(sim, 'goes', 200);
    b.ship.alive = false;
    fly(sim, 0.1);
    const there = crossed(crossed(sim, O), O);
    fly(there, 2 * DT); // (who is there is put back with the first steps)
    const had = new Set(diggersOf(there).map((d) => d.pack.n));
    fly(there, 200, () => diggersOf(there).some((d) => !had.has(d.pack.n)));
    if (diggersOf(there).some((d) => !had.has(d.pack.n))) more++;
  }
  assert.ok(more >= 2, `${more} of 4`);
});

test('come to a corner of its way it has not arrived: it goes straight at what it drills only from before that', () => {
  const sim = assault(), b = first(sim, 'goes', 200), p = at(b);
  fly(sim, 5, () => b.on !== null && !b.off);
  assert.ok(b.on && !b.straight && flat(p, { x: b.door.x - b.door.dx * b.door.back, z: b.door.z - b.door.dz * b.door.back }) > 5, 'it has some way to go');
  Object.assign(b.path, { x: [p.x], z: [p.z], rest: [0], near: [5], i: 0, ends: false, seeks: false, body: false, at: sim.time + 1, again: sim.time + 1 }); // (as far as it has found one yet, and it stands there)
  fly(sim, 0.5);
  assert.equal(b.straight, false);
  fly(sim, 60, () => b.straight);
  assert.ok(b.straight && flat(p, { x: b.door.x - b.door.dx * b.door.back, z: b.door.z - b.door.dz * b.door.back }) < 1, 'and on it goes from there, once it has found the rest');
});
const BOTH = { by: 'bloom', kind: 'both', base: baseWith({}, { free: false }), sector: 8 };
/** A fight over both your base and space in which one has drilled a while, and that one. */
function drilling() {
  for (let seed = 1; seed < 20; seed++) {
    const sim = baseSim({ ...BOTH, seed });
    let b = null;
    sim.invincible = true;
    fly(sim, 200, () => { b = diggersOf(sim).find((s) => s.phase === 'drills' && s.scar?.worked > 4) ?? null; return b !== null; });
    if (b) return { sim, b };
  }
  assert.fail('one that has drilled a while');
}
/** The scars there are in `sim`, each thing by what it is and where it stands. */
const scarsOf = (sim) => sim.baseFight.drilled.map((d) => ({ n: d.n, x: d.x, y: d.y, z: d.z, yaw: d.yaw, worked: d.worked, on: d.on.role, stand: d.on.stand?.at, tx: d.on.flight.position.x, tz: d.on.flight.position.z }));
test('there and back, what it has drilled is as deep where it was: its place and the seconds worked, of the dead one too, and no more of them than are shown', () => {
  const { sim, b } = drilling();
  b.ship.alive = false; // (the scar is the thing's: it stays when the digger is gone)
  fly(sim, 0.1);
  const was = scarsOf(sim);
  assert.ok(was.length > 0 && was.every((d) => d.worked <= SCARRED.late));
  let there = crossed(sim, BOTH);
  fly(there, 2 * DT);
  there = crossed(there, BOTH);
  fly(there, 2 * DT);
  for (const d of was) assert.deepEqual(scarsOf(there).find((e) => e.n === d.n), d);
});
test('there and back, what is drilled in a section of wall is the wall\'s and what is drilled in the gun on it the gun\'s', () => {
  const o = { ...BOTH, base: BASES.small, seed: 1 }, sim = baseSim(o), { drilled, guns } = sim.baseFight, walls = sim.standing.filter((e) => e.stand.kind === 'wall');
  let n = 0;
  for (const wall of walls) {
    const { x, z } = wall.flight.position, gun = guns.guns.find(({ ship: { alive, flight: { position: p } } }) => alive && Math.hypot(p.x - x, p.z - z) < 0.5);
    for (const on of gun ? [wall, gun.ship] : [wall]) drilled.push({ n: n++, on, x, y: 0, z, yaw: 0, worked: 3 });
  }
  assert.ok(n > walls.length, 'a section with a gun on it');
  const was = scarsOf(sim);
  let there = crossed(sim, o);
  fly(there, 2 * DT);
  there = crossed(there, o);
  fly(there, 2 * DT);
  const now = scarsOf(there);
  assert.equal(now.length, n);
  for (const d of now) assert.deepEqual(d, was.find((e) => e.n === d.n));
});
test('one more than the most scars there can be takes the oldest away, and that many are there again after a crossing', () => {
  const { sim, b } = drilling(), { drilled } = sim.baseFight, on = sim.standing.find((e) => e.alive && e !== b.on);
  drilled.length = 0;
  for (let n = 0; n < SCARRED.most; n++) drilled.push({ n, on, x: on.flight.position.x + 5 * n, y: 200, z: on.flight.position.z, yaw: n / 10, worked: n / 2 });
  b.scar = null;
  fly(sim, 2 * DIGGER.bites, () => b.scar !== null);
  assert.equal(b.phase, 'drills');
  assert.deepEqual(drilled.map((d) => d.n), Array.from({ length: SCARRED.most }, (_, i) => i + 1), 'the new one is last, the first gone');
  b.ship.alive = false;
  const was = scarsOf(sim);
  let there = crossed(sim, BOTH);
  fly(there, 2 * DT);
  there = crossed(there, BOTH);
  fly(there, 2 * DT);
  assert.deepEqual(scarsOf(there), was);
});
