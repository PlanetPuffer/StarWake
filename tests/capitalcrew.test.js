// Your capital's small craft and launch rails, each part's third improvement (src/sim/capitalcrew.js, capitalflares.js,
// menddrones.js, salvagetug.js; the capital tab's design, "A third improvement for each part").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { hullGap, hullPoint, shipHit, toLocal } from '../src/sim/boss.js';
import { FLARES, FLARE_GAP, FLARE_THROWS, FLARE_TIME } from '../src/sim/capitalflares.js';
import { CRAWL, COOLED, DRONES, MEND_TIME, createDrones } from '../src/sim/menddrones.js';
import { SECTOR_CREDITS } from '../src/sim/run.js';
import { CLEARING, SALVAGE_MOST, SALVAGE_PAY, WRECKS_MOST, WRECK_NEAR, WRECK_WAIT } from '../src/sim/salvagetug.js';
import { HULK_FADE } from '../src/sim/wreck.js';
import { works } from '../src/sim/capitalraid.js';
import { FLING_SPEED } from '../src/sim/landing.js';
import { createCapitalGuards } from '../src/render/capitalguards.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';
import { land, squadron } from './baykit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';

const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the glow's texture is drawn on a canvas

const { createActors } = await import('../src/render/actors.js'); // it draws on the canvas as it loads

const BOTH = ['compact', 'hegemony'], other = (side) => (side === 'compact' ? 'hegemony' : 'compact');
const ALL = { bays: 3, defences: 3, engines: 3, decks: 3 };
const kinds = (cap) => cap.crew.map((c) => c.kind);
const speed = (sim) => sim.player.flight.velocity.clone().sub(sim.home.cap.flight.velocity).length();

const raiders = new WeakMap(); // each battle's bomber
/** A battle with your capital improved to `levels`, nobody of the rival's fleet flying and its capital holding its fire. */
function quiet(side, levels, over = {}) {
  const sim = launched(battleSector({ side, rival: other(side), levels, ...over })), { ours, theirs } = capitalsOf(sim);
  const spare = sim.enemies.find((e) => e.alive && e.bomber && e.side !== side); // one bomber, for its bombs (see breakPart), limp and far off
  const hold = (e) => { e.stun = 1; e.dmg.hull = e.dmg.hullMax; e.flight.position.copy(ours.flight.position).add(new Vector3(0, 2500, 0)); };
  /** Fly `seconds`, no enemy ship or shell about; every event. */
  const calm = (seconds, each = () => {}) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      for (const e of sim.enemies) if (e.side !== side && !e.mount) { if (e === spare) hold(e); else e.alive = false; }
      theirs.volley = null;
      ours.volley = null;
      theirs.guns.wait = 1e6;
      fly(sim, DT, (e) => { events.push(e); });
      each(sim);
    }
    return events;
  };
  raiders.set(sim, spare);
  return { sim, ours, theirs, calm };
}
/** `p`, a part of your capital, destroyed by the enemy's bomber. */
function breakPart(sim, p) {
  p.mount.host.shields.clear();
  for (const d of p.mount.host.doors) Object.assign(d, { swing: 1, hold: 1, inHull: false });
  const { id, side } = raiders.get(sim);
  sim.projectiles.spawn({ pos: p.flight.position.clone(), vel: p.mount.host.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: id, side });
  fly(sim, DT);
  assert.equal(p.alive, false, `${p.role} is down`);
}
/** Your capital's bar shot down. */
function fall(sim) {
  const { ours, theirs } = capitalsOf(sim), [from, to] = [500, 0].map((y) => hullPoint(ours, new Vector3(0, y, 100), new Vector3()));
  ours.hullBar.hp = 1;
  theirs.volley = { foe: ours, shells: [{ gun: 0, from, mid: from.clone().lerp(to, 0.5), to, local: toLocal(ours, to, new Vector3()), at: 0, travel: 0.5, state: 'laid', damage: 100 }], last: false, t: 0, step: 0, fired: 0, struck: false };
  fly(sim, 2);
}
/** `n` missiles of the enemy's on their way to a gun of `ours`, `off` out from it. */
function volley(sim, ours, n, off = 200) {
  const mark = ours.parts.find((p) => p.alive && p.role === 'pdturret' && Math.abs(p.mount.normal.y) > 0.9 && p.mount.normal.y > 0) ?? ours.parts.find((p) => p.alive);
  const up = mark.mount.up.clone();
  return Array.from({ length: n }, (_, i) => {
    const pos = mark.flight.position.clone().addScaledVector(up, off).add(new Vector3(i * 6, 0, 0));
    return sim.ordnance.spawn({ kind: 'missile', owner: 'enemy', side: other(ours.side), pos, vel: up.clone().multiplyScalar(-90), damage: 20, life: 8, target: mark, targetId: mark.id, turnRate: 3, speed: 90 });
  });
}

test('as built, or with their part broken, there are no flares, drones, tug or rails', () => {
  for (const [levels, broken] of [[{}, []], [ALL, ['bays', 'defences', 'engines', 'decks']], [{ bays: 2, defences: 2, engines: 2, decks: 2 }, []]]) {
    const { sim, ours, calm } = quiet('compact', levels, { broken });
    volley(sim, ours, 6);
    breakPart(sim, ours.parts.find((p) => p.role === 'pdturret' && p.alive));
    calm(COOLED + 2);
    assert.deepEqual(kinds(ours), []);
    assert.equal(sim.yours.rails, false);
  }
});

test('flares go out ahead of a volley of missiles and set some off early, a few times a battle; one missile brings none', () => {
  for (const side of BOTH) {
    const { sim, ours, calm } = quiet(side, { defences: 3 });
    volley(sim, ours, 1);
    assert.equal(calm(2).filter((e) => e.type === 'flaresOut').length, 0, 'not for one');
    const throws = [];
    for (let k = 0; k < FLARE_THROWS + 2; k++) {
      volley(sim, ours, 8);
      const events = calm(4);
      throws.push(...events.filter((e) => e.type === 'flaresOut').map((e) => e.first));
      if (k === 0) {
        const off = events.filter((e) => e.type === 'ordnanceHit' && e.targetId === null && hullGap(ours, e.pos) > 20 && hullGap(ours, e.pos) < 300).length;
        assert.ok(off >= 2 && off <= FLARES, `${side}: ${off} set off early`);
      }
      calm(FLARE_GAP);
    }
    assert.deepEqual(throws, [true, ...Array(FLARE_THROWS - 1).fill(false)], side);
    assert.deepEqual(kinds(ours), [], `each burns ${FLARE_TIME} s`);
  }
});

test('drones crawl to a broken gun over the hull and it stands again at half its hull; then the next', () => {
  for (const side of BOTH) {
    const { sim, ours, calm } = quiet(side, { engines: 3 });
    const [gun, bay] = [ours.parts.find((p) => p.role === 'pdturret'), ours.parts.find((p) => p.role === 'bay' && p.alive)];
    breakPart(sim, gun);
    calm(COOLED - 0.5);
    assert.deepEqual(kinds(ours), [], 'its fire has yet to die down');
    let working = 0;
    const events = calm(MEND_TIME + 600 / CRAWL, () => { working += (DT * ours.crew.filter((d) => d.working).length) / DRONES; });
    assert.ok(Math.abs(working - MEND_TIME) < 3, `${side}: they weld ${working.toFixed(0)} s`);
    assert.deepEqual(events.filter((e) => e.type === 'dronesMended').map((e) => [e.id, e.first]), [[gun.id, true]]);
    assert.ok(works(gun) && sim.enemies.includes(gun));
    assert.ok(gun.dmg.hull >= 0.5 * gun.dmg.hullMax);
    assert.equal(ours.crew.length, DRONES);
    breakPart(sim, bay);
    calm(COOLED + MEND_TIME + 1200 / CRAWL);
    assert.ok(works(bay), `${side}: the bay too`);
  }
});

test('drones reach every gun and bay from any other, over the hull and never through it', () => {
  for (const side of BOTH) {
    const { ours } = quiet(side, {}), bare = { enemies: [], capitals: [ours], projectiles: { forEachActive() {} } }; // the ship alone, nothing flown
    let id = 1e6, off = 0, inside = 0, steps = 0;
    const drones = createDrones(ours, { sim: bare, emit() {}, newId: () => id++ });
    for (const p of ours.parts.filter((o) => ['pdturret', 'terracegun', 'bay'].includes(o.role))) {
      p.alive = false;
      for (let t = 0; !p.alive; t += DT) {
        assert.ok(t < COOLED + MEND_TIME + 1300 / CRAWL, `${side}: ${p.role} at ${p.mount.offset.toArray()} was never reached`);
        drones.step(DT);
        if (Math.round(t / DT) % 20 > 0) continue;
        for (const d of ours.crew) {
          const at = toLocal(ours, d.flight.position, new Vector3()), near = (up) => hullPoint(ours, at.clone().addScaledVector(d.up, up), new Vector3());
          steps++;
          if (shipHit(ours, near(6), near(-6), 0, 1) === null) off++;
          if (shipHit(ours, near(6), near(6), 0, 1) !== null) inside++;
        }
      }
    }
    assert.ok(off / steps < 0.15 && inside / steps < 0.05, `${side}: off the hull ${((100 * off) / steps).toFixed(1)}% of the time, in it ${((100 * inside) / steps).toFixed(1)}%`);
  }
});

test('a part a paid crew starts on is theirs: the drones go on to the next', () => {
  const { ours } = quiet('hegemony', {}), bare = { enemies: [], capitals: [ours], projectiles: { forEachActive() {} } }, mended = [];
  const drones = createDrones(ours, { sim: bare, emit: (e) => { if (e.type === 'dronesMended') mended.push(e.id); }, newId: () => 1 }), run = (s) => { for (let t = 0; t < s; t += DT) drones.step(DT); };
  const [first, second] = ours.parts.filter((p) => p.role === 'pdturret');
  first.alive = second.alive = false;
  run(COOLED + 1);
  const at = ours.crew[0].post.at.distanceTo(first.mount.offset) < 40 ? first : second, next = at === first ? second : first;
  Object.assign(at, { alive: true, mending: true });
  run(MEND_TIME + 1300 / CRAWL);
  assert.deepEqual(mended, [next.id]);
  assert.ok(at.mending, 'the crew is at it still');
});

test('a shot that meets a drone ends it, those left take the longer, and none is left to come again', () => {
  const { sim, ours, calm } = quiet('compact', { engines: 3 }), guns = ours.parts.filter((p) => p.role === 'pdturret');
  breakPart(sim, guns[0]);
  calm(COOLED + 1);
  const shoot = (d) => {
    sim.projectiles.spawn({ pos: d.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -300, 0), damage: 20, owner: 'enemy', side: 'hegemony', life: 1, radius: 0.5 });
    return calm(DT * 3).filter((e) => e.role === 'menddrone').map((e) => e.last);
  };
  assert.deepEqual(shoot(ours.crew[0]), [false]);
  assert.equal(ours.crew.length, DRONES - 1);
  assert.deepEqual([...shoot(ours.crew[0]), ...shoot(ours.crew[0])], [false, true]);
  calm(MEND_TIME * 3);
  assert.ok(!guns[0].alive);
  assert.deepEqual(kinds(ours), []);
});

/** An enemy fighter destroyed `out` off your capital's flank in `sim`. */
function kill(sim, cap, at) {
  const e = sim.spawnEnemy('dart', hullPoint(cap, new Vector3(...at), new Vector3()), undefined, 5, { side: other(cap.side) });
  e.arrival = 0;
  e.dmg.shield = 0;
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), damage: 1e6, owner: 'player', life: 1, radius: 2 });
  const events = [];
  fly(sim, DT * 2, (ev) => { events.push(ev); });
  assert.ok(!e.alive);
  return events.find((ev) => ev.type === 'explode' && ev.id === e.id).wreck.cells.map((c) => c.salvage).find(Boolean) ?? null;
}

test('a fighter that falls near leaves a piece that waits a minute, three at most; the tug brings one home, for credits', () => {
  for (const side of BOTH) {
    const sim = squadron({ side, levels: { decks: 3 } }), cap = sim.home.cap, before = sim.chips;
    assert.equal(kill(sim, cap, [WRECK_NEAR + 200, 0, 0]), null, 'too far off');
    const pieces = [0, 1, 2, 3].map((i) => kill(sim, cap, [420 + 30 * i, 60, 100]));
    assert.ok(pieces.every(Boolean));
    assert.ok(!sim.wreckHulks.some((h) => pieces.includes(h)), 'known to nothing else');
    let held = 0, home = null, inHull = 0;
    for (let i = 0; i < 90 / DT && !home; i++) {
      fly(sim, DT, (e) => { if (e.type === 'salvaged') home = e; });
      const tug = cap.crew.find((c) => c.kind === 'tug');
      if (!tug) continue;
      if (tug.held) held++;
      const out = toLocal(cap, tug.flight.position, new Vector3());
      if (Math.abs(out.x) > (side === 'compact' ? 84 : 198) && shipHit(cap, tug.flight.position, tug.flight.position, 2, 1) !== null) inHull++;
    }
    assert.equal(inHull, 0, `${side}: it flew through the hull`);
    assert.ok(held > 0 && home, `${side}: one came home`);
    assert.deepEqual([home.credits, home.first, sim.chips - before], [SALVAGE_PAY, true, SALVAGE_PAY]);
    assert.ok(pieces.filter((p) => p.alive).length <= WRECKS_MOST - 1);
    fly(sim, WRECK_WAIT + 40);
    assert.ok(pieces.every((p) => !p.alive), 'none waits for ever');
    assert.deepEqual(kinds(cap), []);
  }
});

test('the piece that waits for the tug is drawn, whatever fell', () => {
  for (const side of BOTH) {
    const sim = squadron({ side, levels: { decks: 3 }, calm: false }), root = new Group(), actors = createActors(sim, root), read = actors.read('high');
    while (!read.next().done);
    let seen = 0;
    for (let i = 0; i < 120 / DT && seen < 12; i++) {
      sim.step(DT, controls(sim));
      const near = i % 60 === 0 && sim.enemies.find((e) => e.alive && !e.mount && e.arrival <= 0);
      if (near) {
        near.flight.position.copy(hullPoint(sim.home.cap, new Vector3(420, 60, 0), new Vector3()));
        near.dmg.shield = 0;
        sim.projectiles.spawn({ pos: near.flight.position.clone(), vel: new Vector3(), damage: 1e6, owner: 'player', life: 1, radius: 2 });
        sim.step(DT, controls(sim));
      }
      const pieces = actors.sync(DT, 1, i * DT).filter((e) => e.type === 'explode' && e.wreck).flatMap((e) => e.wreck.cells.filter((c) => c.salvage));
      for (const { salvage } of pieces) {
        let drawn = false;
        root.traverse((o) => { if (o.name === 'chunk' && o.position.distanceTo(salvage.pos) < 0.5) drawn = true; });
        assert.ok(drawn, `${side}: piece ${seen} is not drawn`);
        seen++;
      }
    }
    assert.ok(seen >= 5, `${side}: ${seen} pieces`);
    actors.dispose();
  }
});

test('the ship lost, its tug goes with it and what waited for it fades away', () => {
  const { sim, ours, calm } = quiet('compact', { decks: 3 }), piece = kill(sim, ours, [420, 60, 100]);
  calm(8);
  assert.deepEqual(kinds(ours), ['tug']);
  fall(sim);
  const gone = calm(HULK_FADE + 1);
  assert.deepEqual([kinds(ours), piece.alive, gone.some((e) => e.type === 'salvaged')], [[], false, false]);
});

test('however many wrecks it brings, the tug pays no more than a fifth of what the sector does by itself', () => {
  const sim = squadron({ levels: { decks: 3 } }), cap = sim.home.cap, pay = [];
  assert.equal(CLEARING, SECTOR_CREDITS);
  const score = (sim.score += 2000); // 200 credits' worth, and the kills themselves count for nothing here
  for (let k = 0; k < 4; k++) {
    for (const i of [0, 1, 2]) kill(sim, cap, [330, 60, 100 + 20 * i]);
    for (let t = 0; t < 45; t += DT) {
      sim.score = score;
      fly(sim, DT, (e) => { if (e.type === 'salvaged') pay.push(e.credits); });
    }
  }
  assert.ok(pay.length >= 2 && pay[0] === SALVAGE_PAY, `${pay}`);
  assert.equal(pay.reduce((a, b) => a + b, 0), SALVAGE_MOST * (200 + CLEARING));
  assert.equal(sim.chips, SALVAGE_MOST * (200 + CLEARING));
});

test('from its bay on launch rails you leave at boost speed with a full gauge; without them as ever', () => {
  const plain = squadron({ levels: { bays: 2 } }), railed = squadron({ levels: { bays: 3 } });
  for (const sim of [plain, railed]) {
    land(sim);
    sim.player.flight.boost = 5;
    assert.ok(sim.launch());
  }
  assert.ok(Math.abs(speed(plain) - FLING_SPEED) < 1e-6);
  assert.ok(Math.abs(speed(railed) - railed.playerParams.boostSpeed) < 1e-6 && speed(railed) > FLING_SPEED);
  assert.deepEqual([plain.player.flight.boost, railed.player.flight.boost], [5, railed.playerParams.boostMax]);
  assert.deepEqual([plain, railed].map((sim) => sim.drainEvents().find((e) => e.type === 'launch').rails !== null), [false, true]);
});

test('it is all drawn where it is, three draws each at most, and gone with the ship', () => {
  const { sim, ours, calm } = quiet('compact', ALL), root = new Group(), view = createCapitalGuards(root);
  breakPart(sim, ours.parts.find((p) => p.role === 'pdturret'));
  calm(COOLED + 1);
  volley(sim, ours, 6);
  calm(0.3);
  view.sync(sim.capitals);
  const drawn = (kind) => root.children.filter((o) => o.name === `guard compact ${kind}`);
  assert.deepEqual([drawn('drone').length, drawn('flare').length], [DRONES, FLARES]);
  for (const o of root.children) assert.ok(o.children.length <= 3);
  fall(sim);
  assert.deepEqual(kinds(ours), []);
  view.dispose();
});

test('the comms say the first of each, once, and what the tug brought', () => {
  const said = (ev) => messageFor({ pos: new Vector3(), id: -1, ...ev }, { capitals: [] });
  assert.equal(said({ type: 'flaresOut', first: true }).news.text, 'OUR CAPITAL THREW FLARES');
  assert.equal(said({ type: 'dronesMended', role: 'pdturret', first: true }).news.text, 'OUR DRONES MENDED A GUN');
  assert.equal(said({ type: 'dronesMended', role: 'bay', first: true }).news.text, 'OUR DRONES MENDED A BAY');
  assert.equal(said({ type: 'explode', role: 'menddrone', last: true }).news.text, 'OUR REPAIR DRONES ARE LOST');
  assert.equal(said({ type: 'salvaged', credits: 30, first: true }).news.text, 'OUR TUG BROUGHT IN A WRECK · +30 CREDITS');
  for (const ev of [{ type: 'flaresOut' }, { type: 'dronesMended', role: 'bay' }, { type: 'explode', role: 'menddrone' }]) assert.equal(said({ ...ev, first: false, last: false }), null);
});
