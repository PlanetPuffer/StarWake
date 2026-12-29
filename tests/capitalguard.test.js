// What your capital puts out round itself once its defences and engines are improved (src/sim/capitalguard.js; the capital
// tab's design, §4): plates in the way of the enemy's shells, platforms that fire on what comes near, decoys that draw its
// bombers; each breaks for the rest of the battle, and none of it is there as built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGuard } from '../src/render/capitalguards.js';
import { Group, Vector3 } from 'three';
import { hullPoint, shipHit, toLocal } from '../src/sim/boss.js';
import { lanePoint } from '../src/sim/broadside.js';
import { DECOYS, DECOY_GAP, DECOY_THROWS, DECOY_TIME, OUT_TIME, PLATFORM_GUNS, PLATFORM_HULL } from '../src/sim/capitalguard.js';
import { arriving } from '../src/sim/hyperspace.js';
import { createCapitalGuards } from '../src/render/capitalguards.js';
import { messageFor } from '../src/ui/messages.js';
import { DT } from './simkit.js';
import { squadron } from './baykit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';

const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the glow's texture is drawn on a canvas

const BOTH = ['compact', 'hegemony'], ALL = { defences: 2, engines: 2 };
const other = (side) => (side === 'compact' ? 'hegemony' : 'compact');
const open = (side, over = {}) => launched(battleSector({ side, rival: other(side), levels: ALL, ...over }));
const kinds = (cap) => cap.guards.map((g) => g.kind);
const of = (cap, kind) => cap.guards.filter((g) => g.kind === kind);
/** `sim` with everything out and nobody of the rival's fleet flying. */
function quiet(side, over) {
  const sim = open(side, over);
  fly(sim, OUT_TIME + 0.1);
  for (const e of sim.enemies) if (e.side !== side) e.alive = false;
  return sim;
}

test('as built, or with the part broken, nothing is put out; improved, two plates, then two platforms with them; the rival has none', () => {
  for (const side of BOTH) {
    for (const [over, out] of [
      [{ levels: {} }, []], [{ levels: { defences: 2, engines: 2 }, broken: ['defences', 'engines'] }, []], [{ levels: { engines: 2 } }, []],
      [{ levels: { defences: 1 } }, ['plate', 'plate']], [{ levels: { defences: 2 } }, ['plate', 'plate', 'platform', 'platform']],
    ]) {
      const sim = open(side, over), { ours, theirs } = capitalsOf(sim);
      fly(sim, OUT_TIME);
      assert.deepEqual([kinds(ours), kinds(theirs)], [out, []], `${side} ${JSON.stringify(over)}`);
    }
  }
});

test('nothing is out while the ships warp in, and all of it is drawn from its hull as it comes out', () => {
  for (const side of BOTH) {
    const sim = battleSector({ side, rival: other(side), levels: ALL }), view = createCapitalGuards(new Group());
    fly(sim, DT);
    const { ours } = capitalsOf(sim);
    let seen = 0;
    assert.ok(arriving(ours));
    assert.deepEqual(ours.guards, []);
    for (let i = 0; i < 6 / DT && !seen; i++) {
      view.beforeStep();
      fly(sim, DT);
      seen = ours.guards.length;
    }
    assert.equal(seen, 4);
    for (const g of ours.guards) assert.ok(g.flight.position.distanceTo(ours.flight.position) < ours.radius && !g.solid);
  }
});

test("in a real battle the plates stand where the enemy capital's shells cross: together they stop at least a quarter, each its share, while they last", () => {
  for (const side of BOTH) {
    const sim = open(side, { levels: { defences: 1 } }), { ours, theirs } = capitalsOf(sim), stopped = new Map();
    fly(sim, OUT_TIME);
    const plates = [...of(ours, 'plate')];
    let landed = 0;
    while (sim.time < 100) {
      for (const g of plates) g.hp = 1e9;
      fly(sim, DT, (e) => {
        if (e.type !== 'broadsideHit' || e.from !== theirs.id) return;
        if (e.id === ours.id) landed += e.damage;
        else stopped.set(e.id, (stopped.get(e.id) ?? 0) + e.damage);
      });
    }
    const each = plates.map((g) => stopped.get(g.id) ?? 0), all = each[0] + each[1] + landed;
    assert.ok((each[0] + each[1]) / all >= 0.25, `${side}: ${each} of ${all}`);
    assert.ok(Math.min(...each) / all >= 0.05, `${side}: ${each} of ${all}`);
  }
});

test('they come out of the hull, solid once there: the plates toward the enemy, all clear of its hull and of the ways to its bays', () => {
  for (const side of BOTH) {
    const sim = open(side), { ours, theirs } = capitalsOf(sim);
    fly(sim, OUT_TIME);
    assert.ok(ours.guards.every((g) => g.solid && sim.solidHulls.includes(g)));
    const foe = toLocal(ours, theirs.flight.position, new Vector3()).setZ(0).normalize();
    for (const g of of(ours, 'plate')) assert.ok(toLocal(ours, g.flight.position, new Vector3()).setZ(0).normalize().dot(foe) > 0.98, `${side}: a plate is not between them`);
    for (const g of ours.guards) {
      const { min, max } = g.hull, corner = (i) => hullPoint(g, new Vector3(i & 1 ? min.x : max.x, i & 2 ? min.y : max.y, i & 4 ? min.z : max.z), new Vector3());
      for (let i = 0; i < 8; i++) assert.equal(shipHit(ours, corner(i), corner(i ^ 7), 10, 1), null, `${side}: a ${g.kind} is in the hull`);
      for (const b of ours.plan.bays) { // 500 straight out of its mouth
        const at = (out) => hullPoint(ours, new Vector3(b.center[0] + b.open[0] * (b.half[0] + out), b.center[1], b.center[2]), new Vector3());
        assert.equal(shipHit(g, at(0), at(500), Math.min(b.half[1], b.half[2]), 1), null, `${side}: a ${g.kind} is in the way of a bay`);
      }
    }
  }
});

test("a shell of the enemy's that meets a plate stops there and hurts it, not the ship; the plate breaks once it has had enough, and says so once", () => {
  for (const side of BOTH) {
    const sim = quiet(side), { ours, theirs } = capitalsOf(sim), [plate, second] = of(ours, 'plate'), before = ours.hullBar.hp;
    /** One shell of 100, alone in a volley, across `g`: the events until it is done. */
    const shell = (g) => {
      const events = [], out = new Vector3(1, 0, 0).applyQuaternion(g.flight.quaternion), from = out.clone().multiplyScalar(300).add(g.flight.position), to = out.clone().multiplyScalar(-150).add(g.flight.position);
      const s = { gun: 0, from, mid: from.clone().lerp(to, 0.5), to, local: toLocal(ours, to, new Vector3()), at: 0, travel: 1, state: 'laid', damage: 100 };
      theirs.volley = { foe: ours, shells: [s], last: false, t: 0, step: 0, fired: 0, struck: false };
      fly(sim, 1.2, (e) => { events.push(e); });
      assert.equal(s.state, 'done');
      assert.ok(lanePoint(s, 1, new Vector3()).distanceTo(g.flight.position) < g.radius, 'its lane ends there');
      return events;
    };
    plate.hp = 150; // more than one volley's worth, to see what a shell takes
    const hit = shell(plate).filter((e) => e.type === 'broadsideHit');
    assert.deepEqual(hit.map((e) => [e.id, e.damage]), [[plate.id, 100]]);
    assert.equal(plate.hp, 50);
    assert.equal(ours.hullBar.hp, before);
    const down = [];
    while (plate.alive) down.push(...shell(plate).filter((e) => e.type === 'explode' && e.role === 'shieldplate'));
    while (second.alive) down.push(...shell(second).filter((e) => e.type === 'explode' && e.role === 'shieldplate'));
    assert.deepEqual(down.map((e) => e.first), [true, false]);
    assert.deepEqual([kinds(ours).includes('plate'), sim.solidHulls.includes(plate), ours.hullBar.hp], [false, false, before]);
  }
});

test("bolts stop on them as on the hull: the enemy's hurt them, yours do not, nor do the fleet's own", () => {
  const sim = quiet('compact'), { ours } = capitalsOf(sim), [plate] = of(ours, 'plate'), [platform] = of(ours, 'platform');
  const shoot = (g, shot) => {
    const out = new Vector3(0, 1, 0).applyQuaternion(g.flight.quaternion), from = out.clone().multiplyScalar(g.radius + 20).add(g.flight.position);
    let flying = 0;
    sim.projectiles.spawn({ radius: 0.5, pos: from, vel: out.clone().multiplyScalar(-400), damage: 30 * sim.difficulty.damage, life: 2, ...shot });
    fly(sim, 0.6);
    sim.projectiles.forEachActive((b) => { if (b.damage === 30 * sim.difficulty.damage) flying++; });
    assert.equal(flying, 0, 'it went by');
  };
  for (const g of [plate, platform]) {
    const whole = g.hp;
    shoot(g, { owner: 'player' });
    shoot(g, { owner: 'enemy', side: 'compact' });
    assert.equal(g.hp, whole);
    shoot(g, { owner: 'enemy', side: 'hegemony' });
    assert.ok(Math.abs(g.hp - (whole - 30)) < 1e-6, `${g.kind}: ${g.hp} of ${whole}`);
  }
});

test('its platforms fire on an enemy that comes near one, look at it, and cease once broken', () => {
  const near = (sim, g, off = 90) => {
    const e = sim.spawnEnemy('dart', hullPoint({ flight: g.flight }, new Vector3(0, off, 0), new Vector3()), undefined, 5, { side: 'hegemony' });
    e.arrival = 0;
    e.dmg.hull = e.dmg.hullMax = 1e6; // the rest of your fleet fires on it too: no one hit ends it
    let shots = 0;
    for (let i = 0; i < 12 / DT; i++) {
      e.flight.position.copy(hullPoint({ flight: g.flight }, new Vector3(0, off, 0), new Vector3()));
      e.flight.velocity.set(0, 0, 0);
      fly(sim, DT, (ev) => { if (ev.type === 'shot' && ev.owner === 'cover' && ev.pos.distanceTo(g.flight.position) < 60) shots++; });
    }
    e.alive = false;
    return shots;
  };
  const sim = quiet('compact'), { ours } = capitalsOf(sim), [g] = of(ours, 'platform');
  assert.ok(near(sim, g) >= 3);
  assert.ok(g.guns[0].pitch > 1, 'its upper gun looks up at it');
  assert.equal(near(sim, g, PLATFORM_GUNS.reach + 60), 0, 'out of its reach');
  g.struck({ owner: 'enemy', side: 'hegemony', damage: PLATFORM_HULL * sim.difficulty.damage });
  assert.ok(!g.alive);
  assert.equal(near(sim, g), 0);
});

/** A bomber of the rival's on its way to a part of `ours`, held `off` it. */
function raider(sim, ours, off = 200) {
  const mark = ours.parts.find((p) => p.alive), e = sim.enemies.find((x) => x.task?.kind === 'bomb' && x.side !== ours.side) ?? sim.enemies.find((x) => x.side !== ours.side && x.task);
  e.alive = true;
  e.arrival = 0;
  e.bomber = ours;
  Object.assign(e.task, { kind: 'bomb', mark });
  e.flight.position.copy(mark.flight.position).add(new Vector3(0, off, 0));
  return e;
}

test('it throws its decoys as a bomber closes in, a few times a battle with a wait between, and the bomber goes for them while they burn', () => {
  const sim = open('hegemony'), { ours } = capitalsOf(sim), throws = [];
  let lured = 0;
  for (let t = 0; t < (DECOY_THROWS + 1) * DECOY_GAP + 10; t += 0.5) {
    fly(sim, 0.5, (e) => { if (e.type === 'decoysOut') { throws.push([sim.time, e.first]); assert.equal(of(ours, 'decoy').length, DECOYS); } });
    for (const e of sim.enemies) if (e.alive && e.bomber === ours && e.task?.lure?.alive) lured += e.ai.quarry === e.task.lure;
  }
  assert.deepEqual(throws.map(([, first]) => first), [true, ...Array(DECOY_THROWS - 1).fill(false)]);
  for (let i = 1; i < throws.length; i++) assert.ok(throws[i][0] - throws[i - 1][0] >= DECOY_GAP - DT);
  assert.ok(lured > 0, 'none went for them');
  assert.equal(of(ours, 'decoy').length, 0, `each burns out in ${DECOY_TIME} s`);
});

test('a missile on its way to a part of it is not drawn off by a decoy near it, but goes off on one in its way', () => {
  const sim = quiet('compact'), { ours } = capitalsOf(sim), e = raider(sim, ours), mark = e.task.mark;
  fly(sim, 0.2);
  assert.equal(of(ours, 'decoy').length, DECOYS);
  e.alive = false;
  const missile = (d, off, vel) => sim.ordnance.spawn({ kind: 'missile', owner: 'enemy', side: 'hegemony', pos: d.flight.position.clone().add(off), vel, damage: 20, life: 6, target: mark, targetId: mark.id, turnRate: 0, speed: 90 });
  const by = missile(of(ours, 'decoy')[0], new Vector3(0, 60, 0), new Vector3(0, 90, 0));
  fly(sim, 0.5);
  assert.ok(by.active);
  assert.equal(by.targetId, mark.id, 'it holds its mark');
  sim.ordnance.kill(by);
  const into = missile(of(ours, 'decoy')[0], new Vector3(0, 12, 0), new Vector3(0, -90, 0));
  fly(sim, 0.2);
  assert.ok(!into.active);
  assert.equal(of(ours, 'decoy').length, DECOYS - 1, 'one went with it');
});

test('a missile that meets a plate or a platform goes off on it and hurts it', () => {
  const sim = quiet('hegemony'), { ours } = capitalsOf(sim); // the Compact's cruiser would burn it first
  for (const g of [of(ours, 'plate')[0], of(ours, 'platform')[0]]) {
    const whole = g.hp, out = new Vector3(0, 1, 0).applyQuaternion(g.flight.quaternion);
    const missile = sim.ordnance.spawn({ kind: 'missile', owner: 'enemy', side: 'compact', pos: out.clone().multiplyScalar(g.radius + 20).add(g.flight.position), vel: out.clone().multiplyScalar(-90), damage: 20, life: 6, target: null, targetId: null, turnRate: 0, speed: 90 });
    fly(sim, 2);
    assert.ok(!missile.active, `${g.kind}: it went by`);
    assert.ok(g.hp < whole, `${g.kind}: whole`);
  }
});

test("a bolt of the enemy's puts a decoy out, one of yours goes by it", () => {
  const sim = quiet('compact'), { ours } = capitalsOf(sim);
  raider(sim, ours);
  fly(sim, 0.2);
  const shoot = (shot) => {
    const d = of(ours, 'decoy')[0], from = new Vector3(0, 30, 0).add(d.flight.position);
    for (const e of sim.enemies) e.alive = false;
    sim.projectiles.spawn({ radius: 0.5, pos: from, vel: new Vector3(0, -400, 0), damage: 5, life: 2, ...shot });
    fly(sim, 0.15);
    return of(ours, 'decoy').length;
  };
  assert.equal(shoot({ owner: 'player' }), DECOYS);
  assert.equal(shoot({ owner: 'enemy', side: 'hegemony' }), DECOYS - 1);
});

test('no decoys are spent on, nor draw, a ship that is after its cruiser', () => {
  const sim = quiet('compact'), { ours } = capitalsOf(sim), e = raider(sim, ours), [mark] = ours.cruiser.vital;
  Object.assign(e.task, { kind: 'break', mark });
  e.flight.position.copy(mark.flight.position).add(new Vector3(0, 200, 0));
  fly(sim, 0.2);
  assert.ok(ours.cruiser.vital.includes(e.task.mark), 'it holds the cruiser');
  assert.equal(of(ours, 'decoy').length, 0);
  raider(sim, ours); // another way: at the ship itself
  fly(sim, 0.2);
  assert.equal(of(ours, 'decoy').length, DECOYS);
});

test('all it has out goes with it when it falls, and nothing is said of it', () => {
  const sim = quiet('compact'), { ours, theirs } = capitalsOf(sim), gone = [], [from, to] = [500, 0].map((y) => hullPoint(ours, new Vector3(0, y, 100), new Vector3()));
  ours.hullBar.hp = 1;
  theirs.volley = { foe: ours, shells: [{ gun: 0, from, mid: from.clone().lerp(to, 0.5), to, local: toLocal(ours, to, new Vector3()), at: 0, travel: 0.5, state: 'laid', damage: 100 }], last: false, t: 0, step: 0, fired: 0, struck: false };
  fly(sim, 2, (e) => { if (e.type === 'explode' && /plate|platform/.test(e.role)) gone.push(e.first); });
  assert.deepEqual(gone, [false, false, false, false]);
  assert.equal(ours.guards.length, 0);
});

test('they are drawn where they stand, three draws each at most, and gone once broken', () => {
  for (const side of BOTH) {
    const sim = quiet(side), { ours } = capitalsOf(sim), root = new Group(), view = createCapitalGuards(root);
    raider(sim, ours);
    fly(sim, 0.1);
    view.sync(sim.capitals);
    assert.deepEqual(root.children.map((o) => o.name).sort(), ours.guards.map((g) => `guard ${side} ${g.kind}`).sort());
    root.children.forEach((o, i) => assert.ok(o.position.distanceTo(ours.guards[i].flight.position) < 1e-9 && o.children.length <= 3));
    const was = of(ours, 'plate')[0].flight.position.clone();
    view.beforeStep();
    fly(sim, 1);
    view.sync(sim.capitals, 0);
    assert.ok(root.children[0].position.distanceTo(was) < 1e-9, 'between two steps, from where it stood');
    ours.guards[0].struck({ owner: 'enemy', side: other(side), damage: 1e6 });
    view.sync(sim.capitals);
    assert.equal(root.children.length, ours.guards.filter((g) => g.alive).length);
    view.dispose();
    assert.equal(root.children.length, 0);
  }
});

test('the comms say the first plate and platform lost and the first decoys, once each a battle', () => {
  const said = (ev) => messageFor({ pos: new Vector3(), id: -1, ...ev }, { capitals: [] })?.news?.text ?? null;
  assert.equal(said({ type: 'explode', role: 'shieldplate', first: true }), 'OUR CAPITAL LOST A SHIELD PLATE');
  assert.equal(said({ type: 'explode', role: 'gunplatform', first: true }), 'OUR CAPITAL LOST A GUN PLATFORM');
  assert.equal(said({ type: 'decoysOut', first: true }), 'OUR CAPITAL THREW DECOYS');
  for (const ev of [{ type: 'explode', role: 'shieldplate' }, { type: 'explode', role: 'gunplatform' }, { type: 'decoysOut' }]) assert.equal(said({ ...ev, first: false }), null);
});

test('in a squadron sector they are out from the start, a plate off each flank, and nothing is there as built', () => {
  for (const side of BOTH) {
    assert.deepEqual(squadron({ side }).home.cap.guards, []);
    const sim = squadron({ side, levels: ALL }), cap = sim.home.cap;
    fly(sim, 2 * DT);
    assert.deepEqual(kinds(cap), ['plate', 'plate', 'platform', 'platform']);
    assert.ok(cap.guards.every((g) => g.solid && sim.solidHulls.includes(g)));
    assert.deepEqual(of(cap, 'plate').map((g) => Math.sign(toLocal(cap, g.flight.position, new Vector3()).x)), [1, -1]);
    let clear = 0, lost = 0; // of what its cover guns see 200 off, clear of its own hull
    for (const { pos, up } of sim.home.cover) {
      const from = hullPoint(cap, pos, new Vector3()).addScaledVector(up.clone().applyQuaternion(cap.flight.quaternion), 4); // its muzzle
      for (let i = 0; i < 400; i++) { // even over the sphere
        const y = 1 - (2 * i + 1) / 400, a = i * 2.399963, way = new Vector3(Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a));
        if (way.dot(up) < 0.2) continue;
        const to = way.applyQuaternion(cap.flight.quaternion).multiplyScalar(200).add(from);
        if (shipHit(cap, from, to, 0.5, 1) !== null) continue;
        clear++;
        lost += cap.guards.some((g) => shipHit(g, from, to, 0.5, 1) !== null);
      }
    }
    assert.ok(clear > 1000 && lost / clear < 0.02, `${side}: its guns lose ${lost} of ${clear}`);
  }
});

test('everything it puts out has a colour for each paint of the kit, used by its drawing or not: a missing one stops the frame', () => {
  for (const side of ['compact', 'hegemony']) {
    for (const kind of ['plate', 'platform', 'decoy', 'drone', 'tug']) {
      const guard = createGuard(side, kind);
      for (const mesh of guard.object.children) for (const paint of mesh.material.userData.u?.uPaint?.value ?? []) assert.ok(paint?.isColor, `${side} ${kind}`);
      guard.dispose();
    }
  }
});
