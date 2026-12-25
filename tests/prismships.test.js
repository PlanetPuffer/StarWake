// The Prism's fight (src/sim/prismfight.js; docs/superpowers/specs/2026-12-24-four-bosses-design.md, §5 and §10): the
// thick lance and the volleys between, then each of the three at its own work: the Splinter's crystals, the Lancer's
// thin lance, the Guard's cover, its vent, the shot it sends on, and its ram once alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, emitterOf } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { BOOST, BOOSTED, COVER, CRYSTALS, RAM, STAND, THICK, THIN, boosting } from '../src/sim/prismfight.js';
import { FLASH } from '../src/sim/lineshot.js';
import { DT, arena, controls, landed, placeAhead } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const nose = (ship) => new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion);
const toward = (a, b) => b.flight.position.clone().sub(a.flight.position).normalize();

/** A quiet arena with a prism 500 ahead, in `phase`; the player mortal, deep-hulled and unshielded, held where they start. */
function scene({ phase = 1, seed = 5 } = {}) {
  const sim = arena({}, {}, seed), boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'prism')), d = sim.player.dmg;
  sim.invincible = false;
  d.hull = d.hullMax = 1e6;
  d.shield = d.shieldMax = 0;
  const at = sim.player.flight.position.clone(); // where the player is held
  /** Step `seconds` (or until `until()`), the player held at `at`, aiming at `aim()`; `each` after every step. Returns every event. */
  const fly = (seconds, { until = () => false, aim = null, each = () => {} } = {}) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds / DT) && !until(); i++) {
      sim.player.flight.position.copy(at);
      sim.player.flight.velocity.set(0, 0, 0);
      const target = aim?.();
      sim.step(DT, controls(sim, target ? { aimDir: toward(sim.player, target) } : {}));
      const ev = sim.drainEvents();
      each(ev);
      events.push(...ev);
    }
    return events;
  };
  if (phase > 1) {
    boss.dmg.hull = (BOSS_PHASES.prism[phase - 1].at - 0.01) * boss.dmg.hullMax;
    sim.updateBossPhase();
    fly(DT);
  }
  const body = (role) => boss.split.bodies.find((b) => b.role === role);
  return { sim, boss, at, fly, body, cheeks: boss.parts.filter((p) => p.role === 'reflector') };
}
/** A shot of your side's from `from` at `to`: `damage` of `kind`. */
const shoot = (sim, from, to, damage = 10, kind = null) => sim.projectiles.spawn({ pos: from.clone(), vel: to.clone().sub(from).setLength(800), damage, owner: 'player', life: 1, radius: 0.6, damageKind: kind });
const crystals = (sim) => { const out = []; sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && Math.abs(b.vel.length() - CRYSTALS.speed) < 1) out.push(b); }); return out; };

// ---------- as one ----------

test('the thick lance: a line on you every 4.5 s, still for its hold, then one hit of 55 down it on a player who stays, stopped by a rock', () => {
  const { sim, boss, fly } = scene();
  const starts = [];
  let still = null;
  fly(15, { each: (ev) => {
    for (const e of ofType(ev, 'prismLance')) if (!e.fires) starts.push(sim.time);
    const [line] = sim.lines;
    if (line?.phase === 'follow') still = null;
    else if (line) { still ??= line.dir.clone(); assert.ok(line.dir.distanceTo(still) < 1e-12, 'it never turns once it has stopped'); }
  } });
  assert.ok(starts.length >= 3);
  for (let i = 1; i < starts.length; i++) assert.ok(Math.abs(starts[i] - starts[i - 1] - BOSS_PHASES.prism[0].lance) < 2 * DT, `${starts[i] - starts[i - 1]}`);
  const quiet = { each: () => { boss.ai.sent = 2; } }; // no volleys
  fly(9, { until: () => sim.lines[0]?.phase === 'follow', ...quiet });
  fly(9, { until: () => sim.lines[0].phase === 'hold', ...quiet });
  const hull = sim.player.dmg.hull;
  fly(THICK.hold + THICK.burn + 0.1, quiet);
  assert.ok(Math.abs(hull - sim.player.dmg.hull - THICK.damage * sim.difficulty.damage) < 1e-6, `once: ${hull - sim.player.dmg.hull}`);
  const at = emitterOf(boss, new Vector3()).lerp(sim.player.flight.position, 0.5), rock = sim.asteroids[0];
  rock.pos.copy(at);
  rock.radius = 20;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  boss.ai.sent = 2;
  const ev = fly(9, { until: () => sim.lines[0]?.phase === 'burn', each: () => { boss.ai.sent = 2; } });
  assert.equal(ofType(ev, 'playerHit').length, 0, 'behind a rock');
});

test('as one, the Splinter throws two volleys in the gap after each lance, and none is on you while a line holds or burns', () => {
  for (const phase of [1, 2]) {
    const { sim, boss, fly, at } = scene();
    boss.phase = phase;
    boss.whole = Infinity;
    let volleys = 0, lances = 0, near = 0;
    fly(5 * BOSS_PHASES.prism[phase - 1].lance + 3, { each: (ev) => {
      if (ofType(ev, 'prismLance').some((e) => e.fires)) lances++;
      if (lances > 0 && lances < 5) volleys += ofType(ev, 'crystals').length;
      if (sim.lines.some((l) => l.phase !== 'follow' && l.t > 0.03)) near += crystals(sim).filter((b) => b.pos.distanceTo(at) < 15 && b.vel.dot(at.clone().sub(b.pos)) > 0).length;
    } });
    assert.ok(volleys >= 7 && volleys <= 8, `phase ${phase}: ${volleys} after 4 lances`);
    assert.equal(near, 0, `phase ${phase}: steps with a crystal on you as a line held or burned`);
  }
});

test('a volley is sixteen crystals: one dead on and fifteen in a cone of 5 degrees, 300 a second, gone at 600', () => {
  const { sim, fly, at } = scene({ phase: 2 });
  fly(9, { until: () => crystals(sim).length > 0 });
  const volley = crystals(sim), way = volley[0].vel.clone().normalize();
  assert.equal(volley.length, 16);
  assert.ok(at.clone().sub(volley[0].pos).normalize().angleTo(way) < 0.02, 'the first is dead on');
  for (const b of volley) assert.ok(b.vel.angleTo(way) <= (5.1 * Math.PI) / 180 && Math.abs(b.life * CRYSTALS.speed - 600) < 20);
});

// ---------- the Guard ----------

test('the Guard flies before the ship your bracket is on, its bow to you, and goes over to another as you change your mark', () => {
  const { sim, fly, body } = scene({ phase: 2 });
  for (const role of ['splinter', 'lancer']) {
    const guard = body('guard'), covered = body(role), other = body(role === 'lancer' ? 'splinter' : 'lancer');
    guard.ai.next = 99; // no boosted shot yet
    guard.ai.covered = guard.ai.vent = 0;
    fly(9, { aim: () => covered, until: () => guard.ai.covering && guard.ai.cover === covered && guard.ai.covered > 0.5 });
    assert.equal(sim.player.target, covered, 'the bracket stays on the ship behind it');
    assert.ok(guard.ai.covering, role);
    assert.equal(guard.ai.cover, covered);
    const line = toward(covered, sim.player);
    assert.ok(toward(covered, guard).angleTo(line) < COVER.near && toward(other, guard).angleTo(toward(other, sim.player)) > toward(covered, guard).angleTo(line), 'on that one\'s line to you more than the other\'s');
    assert.ok(guard.flight.position.distanceTo(sim.player.flight.position) < covered.flight.position.distanceTo(sim.player.flight.position), 'before it, never past you');
    assert.ok(nose(guard).angleTo(toward(guard, sim.player)) < 0.2, 'its bow to you');
  }
});

test('with your bracket on nothing it covers the ship your squadron hurts most', () => {
  const { sim, fly, body } = scene({ phase: 2 });
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
  const away = { flight: { position: new Vector3(0, 0, 5000) } }; // looking off behind
  for (const role of ['lancer', 'splinter']) {
    const at = body(role).flight.position;
    for (let i = 0; i < 6; i++) sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 100, 0)), vel: new Vector3(0, -800, 0), damage: 40 * (i + (role === 'splinter' ? 6 : 1)), owner: 'wing', life: 1, radius: 0.6 });
    fly(1, { aim: () => away });
    assert.equal(body('guard').ai.cover, body(role), role);
  }
});

test('it vents after six seconds of cover: it swings out of the line, its back to you, and covers nobody', () => {
  const { sim, fly, body } = scene({ phase: 2 }), guard = body('guard'), covered = body('splinter'), aim = () => covered;
  guard.ai.next = 99;
  let spell = 0;
  fly(20, { aim, until: () => guard.ai.vent > 0, each: () => { if (guard.ai.covering) spell += DT; } });
  assert.ok(Math.abs(spell - COVER.holds) < 0.1, `${spell.toFixed(2)} s of cover`);
  fly(COVER.vents - 0.2, { aim });
  assert.equal(guard.ai.covering, false);
  assert.ok(nose(guard).angleTo(toward(guard, sim.player)) > 2.6, 'its back to you');
  assert.ok(toward(covered, guard).angleTo(toward(covered, sim.player)) > 0.5, 'out of the line');
});

test('a cheek breaks under any gun, its bolts coming back; nothing comes back off its back, its deck or its belly', () => {
  for (const kind of [null, 'energy', 'kinetic', 'explosive']) {
    const { sim, fly, body, cheeks: [mirror] } = scene({ phase: 2 }), guard = body('guard');
    fly(4); // clear of each other
    let back = 0, shots = 0;
    for (; mirror.alive && shots < 40; shots++) {
      const n = mirror.mount.up;
      shoot(sim, mirror.flight.position.clone().addScaledVector(n, 80), mirror.flight.position, 40, kind);
      fly(0.15);
      sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && Math.abs(b.vel.length() - 800) < 1) back++; });
    }
    assert.equal(mirror.alive, false, `${kind}: standing after ${shots} shots`);
    assert.ok(back > 0, `${kind}: none came back`);
    fly(2); // those gone
    for (const from of [[0, 0, 110], [0, 110, 10], [0, -110, 10]]) {
      guard.dmg.staying.seal = 0; // not hardened
      const hull = guard.dmg.hull, q = guard.flight.quaternion;
      back = 0;
      const at = guard.flight.position.clone().addScaledVector(guard.flight.velocity, 110 / 800); // where it will be
      shoot(sim, new Vector3(...from).applyQuaternion(q).add(at), at, 10, kind);
      fly(0.3, { each: () => sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && Math.abs(b.vel.length() - 800) < 1) back++; }) });
      assert.ok(guard.dmg.hull < hull, `${kind}, from ${from}: it took it`);
      assert.equal(back, 0, `${kind}, from ${from}`);
    }
  }
});

// ---------- the boosted shot ----------

/** Fly until the Guard begins a boosted shot, on its clock. */
function boost({ sim, fly, body, boss }) {
  body('guard').ai.next = 0;
  const ev = fly(12, { until: () => boosting(boss) !== null });
  assert.ok(boosting(boss), 'begun');
  return ev;
}

test('far from the Lancer, the Guard catches its shot on a cheek and sends it on to you, from any bearing: half the angle, off the face, on where you are', () => {
  for (const off of [[0, 0, 600], [500, 200, 0], [-450, 0, 300], [0, 550, -100], [0, -500, 200], [300, 0, -600]]) {
    const s = scene({ phase: 2 }), { sim, fly, body, boss, at } = s, guard = body('guard'), lancer = body('lancer');
    fly(3);
    at.copy(lancer.flight.position).add(new Vector3(...off));
    boost(s);
    const b = boosting(boss), events = fly(BOOST.most + 0.6 + 0.76, { until: () => b.stage === 'glow' && b.line.phase === 'hold' });
    assert.deepEqual(ofType(events, 'boost').map((e) => e.stage), ['feed', 'glow']);
    const n = b.cheek.mount.up, inward = emitterOf(lancer, new Vector3()).sub(b.cheek.flight.position).normalize(), out = b.line.dir;
    assert.ok(n.dot(inward) > 0.1 && n.dot(out) > 0.1, `${off}: both ways are off its face: ${n.dot(inward).toFixed(2)}, ${n.dot(out).toFixed(2)}`);
    assert.ok(Math.abs(n.angleTo(inward) - n.angleTo(out)) < 0.35, `${off}: ${n.angleTo(inward).toFixed(2)} in, ${n.angleTo(out).toFixed(2)} out`);
    const hull = sim.player.dmg.hull;
    const fired = fly(BOOSTED.hold + 0.05, { until: () => boosting(boss) === null });
    assert.ok(ofType(fired, 'boost').some((e) => e.stage === 'fired'));
    fly(2 * DT);
    assert.ok(hull - sim.player.dmg.hull >= BOOSTED.damage * sim.difficulty.damage - 1e-6, `${off}: it hits one who stays`);
    assert.ok(guard.alive);
  }
});

test('near the Lancer it sends nothing on, nor with the Lancer down, nor stunned', () => {
  const s = scene({ phase: 2 }), { sim, fly, body, boss, at } = s, guard = body('guard'), lancer = body('lancer');
  at.copy(emitterOf(lancer, new Vector3()));
  guard.ai.next = 0;
  const near = () => at.copy(nose(lancer)).multiplyScalar(BOOST.far - 60).add(emitterOf(lancer, new Vector3()));
  near();
  assert.equal(ofType(fly(6, { each: near }), 'boost').length, 0, 'within 350');
  at.copy(lancer.flight.position).add(new Vector3(0, 0, 620));
  guard.stun = 3;
  assert.equal(ofType(fly(2.9), 'boost').length, 0, 'stunned');
  boost(s);
  fly(4, { until: () => boosting(boss).stage === 'glow' });
  lancer.stun = 0;
  guard.stun = 1;
  const ev = fly(3 * DT);
  assert.deepEqual([ofType(ev, 'boost').map((e) => e.stage), boosting(boss)], [['broken'], null], 'stunned as it glows, it is lost');
  assert.ok(!sim.lines.some((l) => l.spec === BOOSTED));
  lancer.dmg.hull = 0.01;
  shoot(sim, lancer.flight.position.clone().add(new Vector3(0, 60, 0)), lancer.flight.position, 50);
  fly(0.3);
  assert.equal(lancer.alive, false);
  guard.ai.next = 0;
  assert.equal(ofType(fly(8), 'boost').length, 0, 'no Lancer');
});

test('the Lancer lays no lance of its own till the boosted shot is away', () => {
  const s = scene({ phase: 2 }), { sim, fly, body, boss } = s, lancer = body('lancer');
  boost(s);
  lancer.ai.next = 0;
  let glowed = false;
  fly(5, { until: () => boosting(boss) === null, each: () => {
    if (boosting(boss) === null) return;
    glowed ||= boosting(boss).stage === 'glow';
    assert.ok(!sim.lines.some((l) => l.ship === lancer && l.phase !== 'burn') && !(lancer.ai.aims > 0), boosting(boss).stage);
  } });
  assert.ok(glowed);
  assert.equal(ofType(fly(0.5), 'prismLance').length, 1, 'then at once');
});

test('the Guard or the Lancer going down as the shot is fed ends it, line and all', () => {
  for (const role of ['guard', 'lancer']) {
    const s = scene({ phase: 2 }), { sim, fly, body, boss } = s;
    boost(s);
    fly(4, { until: () => boosting(boss).stage === 'feed' });
    assert.equal(sim.lines.length, 1);
    body(role).dmg.hull = 0.01;
    const at = body(role).flight.position; // from astern: no mirror
    shoot(sim, new Vector3(0, 0, 150).applyQuaternion(body(role).flight.quaternion).add(at), at, 1000);
    fly(0.4, { until: () => !body(role).alive });
    fly(2 * DT);
    assert.equal(body(role).alive, false);
    assert.ok(!sim.lines.some((l) => l.spec.damage === 0), role);
  }
});

test('120 damage on the Guard as it glows loses it the shot, on its mirrors or its hull, counted as fired; less does not', () => {
  for (const [damage, broken] of [[BOOST.breaks, true], [BOOST.breaks - 30, false]]) for (const cheek of [true, false]) {
    const s = scene({ phase: 2 }), { sim, fly, body, boss } = s, guard = body('guard');
    fly(3);
    for (const p of s.cheeks) p.dmg.hull = p.dmg.hullMax = 1e5;
    boost(s);
    fly(4, { until: () => boosting(boss).stage === 'glow' });
    const mark = cheek ? s.cheeks[0] : guard, up = cheek ? mark.mount.up : new Vector3(0, 1, 0).applyQuaternion(guard.flight.quaternion);
    for (let i = 0; i < 2; i++) shoot(sim, mark.flight.position.clone().addScaledVector(up, 60 + 10 * i), mark.flight.position, damage / 2);
    const ev = fly(1.6, { until: () => boosting(boss) === null });
    assert.equal(ofType(ev, 'boost').some((e) => e.stage === 'broken'), broken, `${damage} on its ${cheek ? 'mirror' : 'deck'}`);
  }
});

// ---------- the Lancer, the Splinter, and the last one left ----------

test('the Lancer stands far off, its muzzle about 480 from you, the Splinter about 320, their bows to you', () => {
  const { sim, fly, body } = scene({ phase: 2 });
  body('guard').ai.next = 99;
  fly(14);
  for (const role of ['lancer', 'splinter']) {
    const ship = body(role), d = emitterOf(ship, new Vector3()).distanceTo(sim.player.flight.position);
    assert.ok(Math.abs(d - STAND[role]) < 60, `${role}: ${d.toFixed(0)}`);
    assert.ok(nose(ship).angleTo(toward(ship, sim.player)) < 0.25, role);
  }
});

test('its thin lance: a line on you, still for its hold, 28 to one who stays and nothing to one who has moved off it', () => {
  for (const stays of [true, false]) {
    const { sim, fly, body, at } = scene({ phase: 2 });
    body('guard').ai.next = body('splinter').ai.next = 99;
    fly(6, { until: () => sim.lines[0]?.phase === 'hold' });
    assert.equal(sim.lines[0].spec, THIN);
    if (!stays) at.addScaledVector(new Vector3(0, 1, 0), 20);
    const hull = sim.player.dmg.hull, ev = fly(THIN.hold + 0.1);
    assert.ok(Math.abs(hull - sim.player.dmg.hull - (stays ? THIN.damage * sim.difficulty.damage : 0)) < 1e-6);
    assert.equal(ofType(ev, 'prismLance').filter((e) => e.fires && !e.thick).length, 1);
  }
});

test('one hit, too, on a player who drifts and is carried along', () => {
  for (const x of [0, 40, 70]) {
    const { sim, fly, body } = scene({ phase: 2 }), guard = body('guard');
    fly(2);
    for (const role of ['lancer', 'splinter']) {
      body(role).dmg.hull = 0.01;
      shoot(sim, body(role).flight.position.clone().add(new Vector3(0, 80, 0)), body(role).flight.position, 1000);
    }
    fly(3); // the last crystals gone by
    fly(20, { until: () => guard.ai.ram?.left > 0 });
    sim.player.flight.position.addScaledVector(new Vector3(1, 0, 0), x);
    const hull = sim.player.dmg.hull;
    for (let i = 0; i < 6 / DT && guard.ai.ram; i++) sim.step(DT, controls(sim, { throttle: -1 }));
    const lost = hull - sim.player.dmg.hull, hit = RAM.damage * sim.difficulty.damage;
    assert.ok(lost < 1e-6 || Math.abs(lost - hit) < 1e-6, `${x} off its line: ${lost.toFixed(1)}`);
  }
});

test('the Guard alone rams: a glint, then straight on through where you were bound, one hit, and past, its back to you', () => {
  const { sim, fly, body } = scene({ phase: 2 }), guard = body('guard');
  fly(2);
  for (const role of ['lancer', 'splinter']) {
    body(role).dmg.hull = 0.01;
    shoot(sim, body(role).flight.position.clone().add(new Vector3(0, 80, 0)), body(role).flight.position, 1000);
  }
  fly(0.5);
  assert.ok(!body('lancer').alive && !body('splinter').alive && guard.alive);
  const ev = fly(20, { until: () => guard.ai.ram?.left > 0 });
  assert.equal(ofType(ev, 'ramTell').length > 0, true);
  const way = guard.ai.ram.way.clone(), hull = sim.player.dmg.hull;
  fly(10, { until: () => !guard.ai.ram, each: () => { if (guard.ai.ram) assert.ok(guard.ai.ram.way.distanceTo(way) < 1e-12, 'it never turns'); } });
  assert.ok(Math.abs(hull - sim.player.dmg.hull - RAM.damage * sim.difficulty.damage) < 1e-6, `one hit of 40: ${hull - sim.player.dmg.hull}`);
  assert.ok(guard.flight.position.clone().sub(sim.player.flight.position).dot(way) > 60, 'gone by');
});

test('nothing it does sweeps, and no line is left in the air once its shot has gone', () => {
  const { sim, boss, fly } = scene({ phase: 3 }), since = new Map(), whole = (s) => s.follow + s.hold + Math.max(s.burn, FLASH);
  fly(40, { each: () => {
    for (const s of [boss, ...(boss.split?.bodies ?? [])]) assert.equal(s.ai.beam, undefined);
    for (const l of sim.lines) {
      if (!since.has(l)) since.set(l, sim.time);
      assert.ok(sim.time - since.get(l) <= whole(l.spec) + 2 * DT, `${l.phase}, ${(sim.time - since.get(l)).toFixed(2)} s`);
    }
  } });
  assert.ok(since.size > 10);
  assert.ok(ROLE_STATS.prism.shatter.into.length === 3);
});
