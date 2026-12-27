import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { closedBy, hurtable } from '../src/sim/targeting.js';
import { ATTACKS, QUICKER } from '../src/sim/walkerattacks.js';
import { WAKES, walkerPay } from '../src/sim/walkerfight.js';
import { bossBar } from '../src/ui/hud.js';
import { lies } from '../src/gen/walkergait.js';
import { kill } from './groundkit.js';
import { DT, controls } from './simkit.js';

/** A desert at sector `number` with a siege gun on it, its fliers and ground guns cleared away unless `whole`. */
function ground({ seed = 1, number = 8, whole = false, ...over } = {}) {
  const sim = createSim({ seed, sector: { number, curve: number, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0 }, surface: { biome: 'desert' }, ...over });
  assert.ok(sim.walker, 'no walker');
  if (!whole) for (const e of [...sim.enemies]) if (!sim.walker.has(e) && !e.required) e.alive = false;
  sim.drainEvents();
  return sim;
}
/** `seconds` of the sim, you held at `at(t)` if given (no hit moves you); every event. */
function hold(sim, seconds, at = null, each = null) {
  const events = [], p = sim.player.flight;
  for (let t = 0; t < seconds; t += DT) {
    if (at) { p.position.copy(at(t)); p.velocity.set(0, 0, 0); }
    if (at) sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    events.push(...now);
    if (each?.(now) === true) break;
  }
  return events;
}
const told = (events, what) => events.filter((e) => e.type === 'walker' && e.what === what);
/** A place `out` from its middle, `round` from its front (radians), `up` over the ground there. */
function by(sim, out, round = 0, up = 60) {
  const { gait } = sim.walker, a = gait.yaw + round, x = gait.pos[0] - Math.sin(a) * out, z = gait.pos[2] - Math.cos(a) * out;
  return new Vector3(x, sim.terrain.surfaceAt(x, z) + up, z);
}
/** One shot of yours, `damage`, on `part` from just off it. */
function strike(sim, part, damage) {
  const at = part.flight.position, out = at.clone().sub(sim.walker.body.flight.position).setY(0).normalize().multiplyScalar(part.radius + 6).add(new Vector3(0, part.radius * 0.7 + 4, 0)).add(at);
  sim.projectiles.spawn({ pos: out, vel: at.clone().sub(out).normalize().multiplyScalar(300), damage, owner: 'player', life: 0.3, radius: 0.6 });
}
const far = (sim) => { const at = by(sim, 700, 0, 300); return () => at; };

test('left alone it is at its work: it fires over the horizon, never at you, and nothing you meet of it hurts', () => {
  const sim = ground();
  for (const e of sim.enemies) if (!sim.walker.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  const side = by(sim, 700, Math.PI / 2, 300), at = () => side, shield = sim.player.dmg.shield, events = hold(sim, 60, at);
  assert.equal(sim.walker.mode, 'work');
  assert.equal(events.filter((e) => e.type === 'callout' && e.what === 'space' && /^Siege walker/.test(e.text)).length, 1);
  assert.ok(told(events, 'horizon').length >= 2, 'it fires over the horizon');
  assert.ok(!events.some((e) => e.type === 'playerHit' || e.type === 'flakFire'));
  assert.equal(sim.player.dmg.shield, shield);
  assert.equal(sim.ordnance.activeCount + sim.projectiles.activeCount, 0);
});

test('a hit of yours turns it on you, on a part, on its shut core or its hull; so does coming near; your wing\'s fire does nothing to it before', () => {
  for (const how of ['knee', 'core', 'hull', 'near']) {
    const sim = ground(), { walker: w } = sim, at = far(sim);
    if (how === 'knee' || how === 'core') strike(sim, how === 'knee' ? w.knees[0] : w.core, 5);
    if (how === 'hull') { const p = new Vector3(...w.gait.pos); sim.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -300, 0), damage: 1, owner: 'player', life: 0.5, radius: 0.6 }); }
    const events = hold(sim, 0.6, how === 'near' ? () => by(sim, WAKES.near - 20, 1) : at);
    assert.equal(w.mode, 'fight', how);
    assert.equal(told(events, 'woken').length, 1, how);
  }
  const sim = ground(), { walker: w } = sim, knee = w.knees[0], hull = knee.dmg.hull;
  strike(sim, knee, 50);
  sim.projectiles.forEachActive((b) => { b.owner = 'wing'; });
  hold(sim, 0.4, far(sim));
  assert.equal(knee.dmg.hull, hull);
  assert.equal(w.mode, 'work');
});

test('you 900 off for ten seconds and not hitting it, it goes back to its work, hurt as it is', () => {
  const sim = ground(), { walker: w } = sim, away = by(sim, WAKES.far + 60, 0, 250);
  strike(sim, w.knees[0], 40);
  hold(sim, 1, far(sim));
  const hull = w.knees[0].dmg.hull;
  assert.ok(hull < w.knees[0].dmg.hullMax);
  hold(sim, WAKES.forgets - 1, () => away);
  assert.equal(w.mode, 'fight');
  strike(sim, w.knees[0], 1); // from out there: it is on you as long as you go on
  hold(sim, WAKES.forgets - 1, () => away);
  assert.equal(w.mode, 'fight');
  const events = hold(sim, 1.5, () => away);
  assert.equal(w.mode, 'work');
  assert.equal(told(events, 'calm').length, 1);
  assert.ok(w.knees[0].dmg.hull < hull);
  assert.equal(w.attacks.lines.length, 0);
});

test('its core is sealed until three knees are gone, in any order, then takes your fire; it pays the table\'s sum and leaves one patch', () => {
  for (const order of [[0, 1, 2, 3, 4, 5], [5, 2, 3], [4, 0, 1, 3]]) {
    const sim = ground(), { walker: w } = sim, at = far(sim), events = [], score = sim.score, combo = sim.combo;
    const hit = (part, damage) => { strike(sim, part, damage); events.push(...hold(sim, 0.4, at)); };
    order.forEach((k, i) => {
      if (i < 3) {
        const { hull } = w.core.dmg;
        hit(w.core, 60);
        assert.equal(w.core.dmg.hull, hull, 'sealed');
        assert.equal(closedBy(sim, w.core), 'sealed');
        assert.equal(hurtable(sim, w.core), false);
      }
      hit(w.knees[k], 1e5);
      assert.equal(w.knees[k].alive, false);
    });
    assert.ok(w.open && w.gait.broken === order.length);
    assert.ok(events.some((e) => e.type === 'hit' && e.effect === 'sealed'));
    assert.equal(told(events, 'open').length, 1);
    assert.equal(closedBy(sim, w.core), null);
    assert.equal(sim.score - score, Math.round(10 * walkerPay(8) * 0.4), 'two fifths with the first three, and nothing more for the rest');
    hold(sim, 3, at);
    hit(w.core, 1e5);
    assert.equal(w.mode, 'dead');
    assert.equal(sim.score - score, 10 * walkerPay(8));
    assert.equal(sim.combo, combo);
    assert.deepEqual(sim.defeated, { walkercore: 1 }, 'the field guide counts it once');
    assert.equal(events.filter((e) => e.type === 'drop').map((e) => e.kind).join(), 'hull');
    assert.ok(!sim.enemies.some((e) => e.alive && w.has(e)), 'nothing of it left to aim at');
    assert.ok(!events.some((e) => e.type === 'explode'), 'no part breaks up as a ship does');
    hold(sim, 6, at);
    assert.ok(lies(w.gait) && w.settled);
  }
});

test('a pay of half what the planet\'s middle boss does', () => {
  assert.deepEqual([5, 8, 12].map(walkerPay), [225, 400, 634]);
});

test('every attack shows itself for its whole warning, however many parts are gone; only the rests go by faster', () => {
  const rests = {};
  for (const gone of [0, 2, 3]) {
    const sim = ground(), { walker: w } = sim, shown = {}, falls = {}, at = { far: by(sim, 420, 0.05, 90), near: by(sim, 95, 0.05, 45), top: by(sim, 40, 1, 330) };
    w.takes(w.core, 'player');
    for (let k = 0; k < gone; k++) strike(sim, w.knees[k], 1e5);
    hold(sim, 3, () => at.far);
    for (const place of Object.values(at)) {
      let t = 0;
      hold(sim, 40, () => place, () => {
        t += DT;
        for (const k of Object.keys(ATTACKS)) {
          const was = shown[k] ?? 0, lit = w.attacks.lit[k];
          if (lit < 0 && was > 0) (falls[k] ??= []).push(was);
          shown[k] = Math.max(0, lit);
        }
      });
    }
    for (const k of gone < 3 ? ['shell', 'cone', 'guns', 'stamp', 'missiles'] : ['shell', 'cone', 'guns', 'missiles', 'vents']) {
      assert.ok(falls[k]?.length > 0, `${k} with ${gone} gone never comes`);
      for (const warned of falls[k]) assert.ok(warned >= ATTACKS[k].warn - 3 * DT, `${k} shows itself ${warned}`);
    }
    rests[gone] = falls.guns.length;
    assert.equal(falls.vents !== undefined, gone >= 3);
  }
  assert.ok(rests[2] >= rests[0], `${JSON.stringify(rests)}`);
  assert.equal(QUICKER, 0.2);
});

test('the great shell goes where its stopped line says, and one who turns off it is not hit; with two knees gone a second follows', () => {
  for (const [gone, shells] of [[0, 1], [2, 2]]) {
    const sim = ground(), { walker: w } = sim;
    for (let k = 0; k < gone; k++) strike(sim, w.knees[k], 1e5);
    sim.walker.takes(w.core, 'player');
    const place = by(sim, 500, 0, 90);
    hold(sim, gone ? 2 : 0.1, () => place);
    let stops = null, fired = 0, seen = 0;
    const from = new Vector3();
    const aside = new Vector3(0, 60, 0);
    sim.player.dmg.shield = sim.player.dmg.shieldMax;
    hold(sim, 14, () => (stops ? place.clone().add(aside) : place), (now) => {
      const [l] = w.attacks.lines;
      if (l?.stopped && !stops) { stops = l.to.clone(); from.copy(l.from); }
      for (const e of now) if (e.type === 'walker' && e.what === 'fired' && e.gun === 'shell') fired++;
      if (fired === 1 && !seen) sim.ordnance.forEachActive((o) => { if (o.kind === 'flak' && !seen) { seen = 1; assert.ok(o.vel.clone().normalize().angleTo(stops.clone().sub(from)) < 0.01, 'down its line'); } });
      return fired > 0 && w.attacks.lines.length === 0;
    });
    assert.ok(stops && seen, 'a line, then a shell');
    assert.ok(stops.distanceTo(place) < 8, `the line is on you: ${stops.distanceTo(place)}`);
    assert.equal(fired, shells);
  }
});

test('while it fights no group of fliers comes, and they come again when it goes back to its work', () => {
  const count = (wake) => {
    const sim = ground({ whole: true }), at = far(sim);
    if (wake) strike(sim, sim.walker.knees[0], 1);
    const before = new Set(sim.enemies.map((e) => e.id));
    hold(sim, 50, at);
    return { sim, came: sim.enemies.filter((e) => !before.has(e.id) && !e.grounded).length };
  };
  assert.ok(count(false).came > 0);
  const { sim, came } = count(true);
  assert.equal(came, 0);
  assert.ok(sim.spawnTimer > 0);
});

test('the sector clears and its gate opens with the walker untouched, and clearing it never wakes it', () => {
  const sim = ground(), at = far(sim);
  for (let again = 0; again < 4; again++) for (const e of sim.enemies.filter((x) => x.required && x.alive)) kill(sim, e); // a dome's falls once its generator has
  hold(sim, 8, at);
  assert.deepEqual(sim.enemies.filter((e) => e.required && e.alive).map((e) => e.role), []);
  assert.ok(sim.objective.done, 'the targets are down');
  assert.ok(sim.cleared && sim.gate, 'the way out is open');
  assert.equal(sim.walker.mode, 'work');
  strike(sim, sim.walker.knees[0], 5);
  hold(sim, 1, at);
  assert.equal(sim.walker.mode, 'fight', 'you may still turn back for it');
});

test('it goes for your wing too: some of its attacks with you there, and all of them while you are out of reach', () => {
  const marks = (yours) => {
    const sim = ground(), { walker: w } = sim, you = yours ? by(sim, 450, 0, 90) : by(sim, 890, 0.1, 800), theirs = by(sim, 430, 0.12, 90), seen = [];
    strike(sim, w.knees[0], 1);
    sim.callWing();
    hold(sim, 90, () => you, (now) => {
      for (const m of sim.wing) { m.flight.position.copy(theirs); m.flight.velocity.set(0, 0, 0); m.dmg.hull = m.dmg.hullMax; m.arrival = 0; }
      if (!sim.wing.some((m) => m.alive)) sim.callWing();
      for (const e of now) if (e.type === 'walker' && ['shell', 'guns', 'cone'].includes(e.what)) seen.push(e.mate !== undefined);
    });
    return seen;
  };
  const near = marks(true), off = marks(false);
  assert.ok(near.includes(true) && near.includes(false), JSON.stringify(near));
  assert.ok(off.length > 2 && !off.includes(false), JSON.stringify(off));
});

test('you gone out of its reach in the middle of the fight, its turrets turn to your wing', () => {
  const sim = ground(), { walker: w } = sim, near = by(sim, 430, 0, 90), off = by(sim, 850, 0, 90), theirs = by(sim, 380, 1.2, 90);
  w.takes(w.core, 'player');
  const bursts = (seconds, at) => {
    let n = 0;
    hold(sim, seconds, () => at, (now) => {
      if (sim.wing.length < 1) sim.callWing();
      for (const m of sim.wing) { m.flight.position.copy(theirs); m.flight.velocity.set(0, 0, 0); m.dmg.hull = m.dmg.hullMax; m.arrival = 0; }
      n += now.filter((e) => e.type === 'walker' && e.what === 'guns' && e.mate !== undefined).length;
    });
    return n;
  };
  bursts(20, near);
  assert.ok(bursts(40, off) > 3);
});

test('it has a bar while it is on you, which falls as you get through it, and none else', () => {
  const sim = ground(), { walker: w } = sim, at = far(sim);
  assert.equal(bossBar(sim), null);
  w.takes(w.core, 'player');
  assert.deepEqual([bossBar(sim).name, bossBar(sim).hull], ['SIEGE GUN', 1]);
  for (const k of [3, 0, 5]) { strike(sim, w.knees[k], 1e5); hold(sim, 0.4, at); }
  assert.ok(Math.abs(bossBar(sim).hull - bossBar(sim).marks[0]) < 1e-9, 'at its mark the core opens');
  strike(sim, w.knees[1], 1e5);
  hold(sim, 0.4, at);
  assert.ok(Math.abs(bossBar(sim).hull - bossBar(sim).marks[0]) < 1e-9, 'a fourth knee is none of it');
  strike(sim, w.core, 1e5);
  hold(sim, 0.4, at);
  assert.equal(bossBar(sim), null);
});

test('its guns say where they fire from and which way, for the picture and the sound', () => {
  const sim = ground(), { walker: w } = sim, at = far(sim), events = [];
  w.takes(w.core, 'player');
  hold(sim, 14, at, (e) => events.push(...e));
  const shots = events.filter((e) => e.type === 'walker' && e.what === 'fired');
  assert.ok(shots.length > 0);
  for (const e of shots) assert.ok(Math.abs(e.way.length() - 1) < 1e-6 && e.pos.isVector3, e.gun);
  assert.ok(Number.isFinite(w.kicked), 'its barrel knows when it last fired');
});
