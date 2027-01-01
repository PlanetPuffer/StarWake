// The great missile of the Hegemony's destroyer (docs/superpowers/specs/2026-12-31-destroyers-design.md §5, H3): its cradle, its way out, where it opens into six, and whom those hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Quaternion, Vector3 } from 'three';
import { GREAT_MISSILE, OPENS, PETAL } from '../src/sim/bigmissile.js';
import { createOrdnance } from '../src/sim/ordnance.js';
import { incomingMissiles } from '../src/ui/hud.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const AHEAD = new Vector3(0, 0, -1);
/** One held in open space, you `off` from it, kept whole and at `s.at` or going `s.vel`; `lost` what you lost in it, `seen()` what of its missile is in the air. */
function under(off, options = {}) {
  const way = new Vector3(), sim = openSpace(arena({ moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] }, {}, 5, options)), me = sim.player, home = me.flight.position.clone();
  sim.invincible = false;
  const ship = sim.spawnEnemy('destroyerhegemony', home.clone(), new Quaternion(), { side: 'hegemony' });
  ship.small.left.fill(Infinity);
  ship.attacks.rest = 0;
  const s = { sim, me, home, ship, cradle: ship.attacks.cradle, at: home.clone().add(new Vector3(...off)), vel: new Vector3(), lost: 0, hits: 0, events: [], held: true,
    seen() { const out = []; sim.ordnance.forEachActive((o) => { if (o.source === ship.id) out.push(o); }); return out; },
    big: () => s.seen().find((o) => o.big), petals: () => s.seen().filter((o) => o.petal),
    step(seconds, each = () => {}, keys = {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        s.at.addScaledVector(s.vel, DT);
        me.flight.position.copy(s.at); me.flight.velocity.copy(s.vel);
        const speed = s.vel.length();
        if (speed > 0) me.flight.quaternion.setFromUnitVectors(AHEAD, way.copy(s.vel).divideScalar(speed));
        me.flight.throttle = (speed - 8) / 52; // (the one that holds it)
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        if (ship.alive && s.held) { ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0); ship.attacks.charge.behind = 0; }
        sim.step(DT, controls(sim, keys));
        const lost = me.dmg.hullMax - me.dmg.hull;
        s.lost += lost;
        s.hits += Math.round(lost / (PETAL.damage * sim.difficulty.damage));
        s.events.push(...sim.drainEvents());
        each();
      }
    },
    until(what, most = 16) { let t = 0; for (; !what() && t < most; t += DT) s.step(DT); assert.ok(what(), `not within ${most} s`); return t; },
  };
  return s;
}
const ahead = (far) => [0, 0, -far];
const fired = (off, options) => { const s = under(off, options); s.ship.attacks.last = 'railgun'; return s; };

test('its cradle lights at a mark from 300 off on any side that it can reach, 1.2 s, and then one missile leaves, which you are warned of', () => {
  for (const [off, lights] of [[ahead(800), true], [[0, 320, 0], true], [[900, 0, 0], true], [ahead(1480), true], [[0, 0, 980], true], [ahead(290), false], [ahead(1550), false], [[0, 0, 1050], false]]) {
    const s = under(off);
    s.step(0.2);
    assert.equal(s.ship.attacks.now === 'missile', lights, `${off}`);
  }
  const s = under([700, 0, 0]);
  s.until(() => s.cradle.phase === 'light', 1);
  assert.ok(Math.abs(s.until(() => s.big()) - 1.2) < 0.05);
  const o = s.big();
  assert.equal(o.skin, 55);
  assert.ok(incomingMissiles(s.sim).length === 1);
  const cue = s.events.find((e) => e.type === 'destroyerCradle');
  assert.equal(cue.lasts, GREAT_MISSILE.light);
  s.step(1.5);
  assert.ok(Math.abs(o.vel.length() - 90) < 1e-6);
});
test('it does not let go at one it cannot catch, and does as soon as he slows; one who comes at it from as far it shoots at', () => {
  const s = under(ahead(900));
  s.held = false;
  s.vel.set(0, 0, -60);
  s.step(20, () => assert.equal(s.ship.attacks.now, null));
  s.vel.set(0, 0, 0);
  s.until(() => s.cradle.phase === 'light', 1);
  const c = under(ahead(1550));
  c.vel.set(0, 0, 60);
  c.until(() => c.cradle.phase === 'light', 1);
});
test('one who sits still 1,600 off is under fire within 15 s, on whatever side, and is hit: it comes in, or turns to him', () => {
  for (const off of [ahead(1600), [0, 0, 1600], [1600, 0, 0], [0, 1600, 0], [0, -1600, 0]]) {
    const s = under(off);
    s.held = false;
    s.until(() => s.cradle.phase === 'light', 15);
    s.step(20);
    assert.ok(s.hits >= 4, `${off}: ${s.hits}`);
  }
});
test('one who circles it, 700 to 1,200 off, is shot at within 6 s', () => {
  const up = new Vector3(0, 1, 0);
  for (const wide of [700, 800, 900, 1000, 1100, 1200]) {
    const s = under(ahead(wide)), out = new Vector3();
    s.held = false;
    s.vel.set(60, 0, 0);
    let first = Infinity, t = 0;
    s.step(8, () => {
      t += DT;
      if (first === Infinity && s.events.some((e) => e.type === 'destroyerRail' || e.type === 'destroyerCradle')) first = t;
      const far = out.copy(s.at).sub(s.ship.flight.position).length();
      out.divideScalar(far);
      s.vel.crossVectors(up, out).addScaledVector(out, Math.max(-0.6, Math.min(0.6, (wide - far) / 80))).setLength(60);
    });
    assert.ok(first <= 6, `${wide}: ${first}`);
  }
});
test('it leaves clear of its own hull, whatever side its mark is on', () => {
  for (const off of [ahead(600), [0, 600, 0], [0, -600, 0], [600, 0, 0], [0, 0, 600], [0, 320, 50], [0, 200, 260], [-300, 300, 300]]) {
    const s = fired(off);
    s.until(() => s.big());
    let near = Infinity;
    s.step(6, () => {
      const o = s.big();
      if (!o) return;
      for (const t of [-20, 0, 20]) { // (its length)
        const p = o.pos.clone().addScaledVector(o.vel.clone().normalize(), t).sub(s.home), y = p.y < 0 ? p.y + 11 : p.y;
        near = Math.min(near, Math.max(Math.abs(p.x) - 17, Math.abs(y) - (p.y < 0 ? 0 : 15), Math.abs(p.z) - 57));
      }
    });
    assert.ok(near > 2, `${off}: ${near.toFixed(1)} from it`);
  }
});
test('it opens half way to its mark, or 250 from it if that comes first', () => {
  for (const [far, at] of [[400, 250], [900, 450], [1200, 600]]) {
    const s = fired(ahead(far));
    s.until(() => s.big());
    s.until(() => s.petals().length);
    const from = s.events.find((e) => e.type === 'missileOpens').pos.distanceTo(s.at);
    assert.ok(Math.abs(from - at) < 20, `${far}: opened ${from.toFixed(0)} from it, not ${at}`); // (its cradle is 30 nearer than its middle)
    assert.equal(s.big(), undefined);
  }
});
test('it opens when 7 s old if nothing else has opened it, and not before', () => {
  for (const [far, reaches] of [[1400, false], [1100, true]]) { // (one who starts off at full speed across it once it has left, far off: at 1,400 it is never half way, nor 250 from it, in its 10 s)
    const s = fired(ahead(far));
    s.until(() => s.big());
    s.vel.set(60, 0, 0);
    const age = s.until(() => s.petals().length, 11);
    assert.ok(Math.abs(age - OPENS.by) < 0.05, `${far}: ${age}`);
    assert.ok(s.events.find((e) => e.type === 'missileOpens').pos.distanceTo(s.at) > far / 2);
    s.step(8);
    assert.equal(s.hits >= 4, reaches, `${far}: ${s.hits}`);
  }
});
test('it opens into six, evenly round a cone of 12 degrees about its way', () => {
  const s = fired([500, 300, -500]);
  let way = null;
  s.until(() => { const o = s.big(); if (o) way = o.vel.clone().normalize(); return s.petals().length; });
  way = s.events.find((e) => e.type === 'missileOpens').dir;
  const pool = createOrdnance(20), t = { id: 1, alive: true, flight: { position: new Vector3(0, 0, -400), velocity: new Vector3() } };
  pool.spawn({ kind: 'missile', big: true, opens: OPENS, pos: new Vector3(), vel: new Vector3(0, 0, -90), life: 9, damage: 27, target: t, targetId: 1, owner: 'enemy', side: 'hegemony', source: 7 });
  let born = null;
  pool.onOpen = () => { born = true; };
  while (!born) pool.step(1e-4);
  const out = [];
  pool.forEachActive((o) => out.push(o));
  assert.equal(out.length, 6);
  for (const o of out) {
    assert.ok(Math.abs(o.vel.length() - 110) < 1e-6 && Math.abs(o.vel.angleTo(AHEAD) - (12 * Math.PI) / 180) < 0.002);
    assert.ok(o.damage === 4.5 && o.target === t && o.source === 7 && o.side === 'hegemony');
  }
  const round = out.map((o) => Math.atan2(o.vel.y, o.vel.x)).sort((a, b) => a - b);
  round.forEach((a, i) => { const gap = i ? a - round[i - 1] : a - round[5] + 2 * Math.PI; assert.ok(Math.abs(gap - Math.PI / 3) < 0.01, `${gap}`); });
  assert.equal(s.petals().length, 6);
  assert.ok(way.dot(s.at.clone().sub(s.petals()[0].pos).normalize()) > OPENS.faces);
});

test('the six fly out in a wide flower, seen from ahead, and bend back to the ways they would have flown without it, in the same time', () => {
  const t = { id: 1, alive: true, flight: { position: new Vector3(0, 0, -400), velocity: new Vector3(30, 0, 0) } };
  const flown = (opens) => {
    const pool = createOrdnance(20), six = [];
    pool.spawn({ kind: 'missile', big: true, opens, pos: new Vector3(), vel: new Vector3(0, 0, -90), life: 9, damage: 27, target: t, targetId: 1, owner: 'enemy', side: 'hegemony', source: 7 });
    for (let n = 0; n < 600 && !six.length; n++) { pool.step(DT); pool.forEachActive((o) => { if (o.petal) six.push(o); }); }
    return { six, on: (s) => { for (let n = Math.round(s / DT); n > 0; n--) pool.step(DT); } };
  };
  const a = flown(OPENS), b = flown({ ...OPENS, each: { ...PETAL, flower: null } }), apart = (i) => a.six[i].pos.distanceTo(b.six[i].pos);
  a.on(0.4 - DT); b.on(0.4 - DT);
  for (let i = 0; i < 6; i++) {
    const wide = Math.hypot(a.six[i].pos.x, a.six[i].pos.y), next = a.six[(i + 1) % 6].pos;
    assert.ok(wide > 35 && wide < 50, `${wide.toFixed(1)} wide`); // (ten degrees from 230 off)
    assert.ok(Math.abs(apart(i) - PETAL.flower.wide) < 0.5 && a.six[i].vel.distanceTo(b.six[i].vel) < 1e-6, `${apart(i)}`);
    assert.ok(a.six[i].pos.distanceTo(next) > 30);
  }
  a.on(PETAL.flower.back + DT); b.on(PETAL.flower.back + DT);
  for (let i = 0; i < 6; i++) assert.ok(apart(i) < 1e-6 && a.six[i].prev.distanceTo(a.six[i].pos) < 3, `${apart(i)} apart`);
  assert.ok(PETAL.flower.out + PETAL.flower.back < (OPENS.near - 20) / (PETAL.speed + 100), 'over before they come to one who flies at them');
});
test('each of the six turns for 1.2 s and then flies straight, a threat till it is past, and lives 8 s', () => {
  const pool = createOrdnance(20), t = { id: 1, alive: true, flight: { position: new Vector3(300, 0, -400), velocity: new Vector3() } };
  const o = pool.spawn({ kind: 'missile', ...PETAL, pos: new Vector3(), vel: new Vector3(0, 0, -110), target: t, targetId: 1, owner: 'enemy' });
  let turned = 0, was = o.vel.clone();
  for (let i = 1; i <= 60 * 1.5; i++) { pool.step(DT); if (o.vel.angleTo(was) > 1e-6) turned = i * DT; was = o.vel.clone(); }
  assert.ok(Math.abs(turned - 1.2) < 0.05 || o.vel.angleTo(t.flight.position.clone().sub(o.pos)) < 0.05, `${turned}`);
  t.flight.position.set(-60, 0, -700); // it follows no more
  pool.step(0.5);
  assert.ok(o.vel.angleTo(was) < 1e-6 && o.target === t);
  t.flight.position.copy(o.pos).addScaledVector(o.vel, -1);
  pool.step(DT);
  assert.ok(o.active && o.target === null);
  for (let t2 = 2 + DT; t2 < 7.8; t2 += DT) pool.step(DT);
  assert.ok(o.active);
  for (let i = 0; i < 30; i++) pool.step(DT);
  assert.ok(!o.active);
});
test('shot before it opens it takes all six with it, and a shot of less than what is left of it does not do it', () => {
  const s = fired(ahead(900));
  s.until(() => s.big());
  s.step(2);
  const o = s.big(), shoot = (damage) => { s.sim.projectiles.spawn({ pos: o.pos.clone().add(new Vector3(0, 0, 20)), vel: new Vector3(0, 0, -900), damage, life: 1, owner: 'player', radius: 0.3 }); s.step(0.1); };
  shoot(40);
  assert.ok(o.active && Math.abs(o.skin - 15) < 1e-6, `${o.skin}`);
  shoot(20);
  assert.equal(s.seen().length, 0);
  s.step(8);
  assert.equal(s.petals().length, 0);
  assert.equal(s.lost, 0);
});
test('whoever flies straight on is hit by most of the six, for 27 in all at the most; whoever turns hard as it opens by one at the most', () => {
  for (const far of [400, 900, 1100]) for (const [way, turns] of [[[50, 0, 0], false], [[0, 0, 0], false], [[50, 0, 0], true], [[30, 40, 0], true]]) {
    const s = fired(ahead(far));
    s.vel.set(...way);
    s.until(() => s.big());
    s.until(() => s.petals().length);
    const axis = new Vector3(0, 0, 1);
    s.step(9, () => { if (turns) s.vel.applyAxisAngle(axis, 1.2 * DT); });
    if (turns) assert.ok(s.hits <= 1, `${far} ${way}: turning, ${s.hits}`);
    else assert.ok(s.hits >= 4 && s.lost <= 27 * s.sim.difficulty.damage + 1e-6, `${far} ${way}: straight on, ${s.hits} for ${s.lost}`);
  }
});
test('flares draw it, and the six, as any missile, and take out what they meet', () => {
  for (const which of ['big', 'petals']) {
    const s = fired(ahead(620));
    s.until(() => s.big());
    if (which === 'petals') s.until(() => s.petals().length);
    s.until(() => s.seen()[0].pos.distanceTo(s.at) < 330);
    const was = s.seen();
    s.step(DT, () => {}, { modules: [true] });
    let drawn = 0;
    s.step(1.5, () => s.sim.flares.forEachAlive((f) => { if (was.includes(f.target)) drawn++; }));
    assert.ok(drawn > 0, `${which}: no flare goes for it`);
    s.step(7);
    assert.ok(s.hits <= (which === 'big' ? 0 : 3), `${which}: ${s.hits} came through`);
  }
});
test('one of your own navy\'s passes you by, as all its missiles do, and hits whom it is for', () => {
  const s = fired(ahead(450)), foe = s.sim.spawnEnemy('gunboat', s.home.clone().add(new Vector3(0, 0, -900)), new Quaternion(), { side: 'rogue' });
  s.me.side = 'hegemony'; s.ship.friendly = true;
  foe.dmg.hull = foe.dmg.hullMax = 9000; foe.dmg.shield = foe.dmg.shieldMax = 0;
  const at = foe.flight.position.clone(), had = foe.dmg.hull;
  s.step(14, () => { foe.flight.position.copy(at); foe.flight.velocity.set(0, 0, 0); });
  assert.ok(s.events.some((e) => e.type === 'missileOpens' && e.friendly));
  assert.equal(s.lost, 0);
  assert.ok(had - foe.dmg.hull > 20, `its foe is hit: ${had - foe.dmg.hull}`);
});
test('it comes after the charge and the railgun, and never twice running while another fits', () => {
  const first = (last, off) => { const s = under(off); s.ship.attacks.last = last; s.step(DT); return s.ship.attacks.now; };
  assert.equal(first(null, ahead(500)), 'railgun');
  assert.equal(first('railgun', ahead(500)), 'missile');
  assert.equal(first('missile', ahead(500)), 'railgun');
  assert.equal(first('missile', [0, 500, 0]), 'missile', 'again, when nothing else fits');
});
test('its turn is over once nothing of it comes at anyone, and its ship dead its missile flies on, but one still in the cradle does not', () => {
  const s = fired(ahead(700));
  s.until(() => s.big());
  s.until(() => s.petals().length);
  s.vel.set(0, 90, 0);
  s.until(() => s.ship.attacks.now === null, 8);
  assert.ok(s.petals().every((o) => o.target === null));
  const t = fired(ahead(700));
  t.until(() => t.cradle.phase === 'light', 1);
  t.ship.dmg.hull = 0; t.ship.alive = false;
  t.step(3);
  assert.equal(t.seen().length, 0);
  const u = fired(ahead(700));
  u.until(() => u.big());
  u.ship.alive = false;
  u.until(() => u.petals().length === 6);
});
test('a step with one in the air, or its six, allocates next to nothing', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc'), pool = createOrdnance(40), t = { id: 1, alive: true, flight: { position: new Vector3(0, 0, -400), velocity: new Vector3(40, 0, 0) } };
  const great = { kind: 'missile', big: true, opens: OPENS, pos: new Vector3(), vel: new Vector3(0, 0, -90), life: 9, damage: 27, target: t, targetId: 1, owner: 'enemy', side: 'hegemony', source: 7 };
  const round = () => { great.vel.set(0, 0, -90); pool.spawn(great); for (let i = 0; i < 700; i++) pool.step(DT); };
  for (let i = 0; i < 30; i++) round();
  let each = Infinity;
  for (let k = 0; k < 12 && each >= 100; k++) {
    gc();
    const was = process.memoryUsage().heapUsed;
    for (let i = 0; i < 10; i++) round();
    each = Math.min(each, (process.memoryUsage().heapUsed - was) / 7000);
  }
  assert.ok(each < 100, `${each} bytes a step`);
});

test('there is no safe place: a pilot who keeps still anywhere round it is shot at within 15 s, and hit in the end', () => {
  const ways = [[0, 1, 0], [0, -1, 0]];
  for (const up of [0, 50, -50]) for (let k = 0; k < 8; k++) ways.push(new Vector3(0, 0, -1).applyAxisAngle(new Vector3(1, 0, 0), up * Math.PI / 180).applyAxisAngle(new Vector3(0, 1, 0), k * Math.PI / 4).toArray());
  for (const far of [300, 700, 1100]) for (const way of ways) {
    const s = under(way.map((v) => v * far)), name = `${far} off at ${way.map((v) => v.toFixed(1))}`;
    s.ship.small.left.fill(0);
    s.held = false; // it flies and turns as it will
    const shot = () => {
      let any = s.big() || s.events.some((e) => e.type === 'destroyerSlug');
      s.sim.projectiles.forEachActive((p) => { any ||= p.source === s.ship.id; });
      return any;
    };
    let t = 0;
    for (; !shot() && t < 15; t += DT) s.step(DT);
    assert.ok(shot(), `${name}: not shot at in 15 s`);
    for (; s.lost === 0 && t < 25; t += DT) s.step(DT);
    assert.ok(s.lost > 0, `${name}: not hit in 25 s`);
  }
});
