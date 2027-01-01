// The seismic charge of the Hegemony's destroyer (docs/superpowers/specs/2026-12-31-destroyers-design.md §5, H2): when it drops, its fuse, its flat ring and whom that cuts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { GREAT_MISSILE } from '../src/sim/bigmissile.js';
import { SEISMIC, createCharge, stepCharge } from '../src/sim/seismic.js';
import { MUZZLES } from '../src/gen/shipkit/destroyers.js';
import { DT, arena, controls, openSpace } from './simkit.js';

/** One in open space, its stern to you, you `off` from its middle and held there; `step(seconds, each)`; `lost` what you lost in it. */
function behind(off = [0, 0, 200], side = 'hegemony', options = {}) {
  const sim = openSpace(arena({}, {}, 5, options)), me = sim.player, home = me.flight.position.clone();
  sim.invincible = false;
  const call = (to, turn = new Quaternion()) => { const e = sim.spawnEnemy('destroyerhegemony', home.clone().add(new Vector3(...to)), turn, { side }); e.small.left.fill(Infinity); e.attacks.rest = 0; e.attacks.last = 'missile'; return e; };
  const ship = call([0, 0, 0]), s = { sim, me, home, ship, call, at: home.clone().add(new Vector3(...off)), charge: ship.attacks.charge, lost: 0, events: [],
    step(seconds, each = () => {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        me.flight.position.copy(s.at); me.flight.velocity.set(0, 0, 0);
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        if (ship.alive && s.charge.phase === null) { ship.flight.position.copy(home); ship.flight.quaternion.identity(); ship.flight.velocity.set(0, 0, 0); } // (kept with its stern to you)
        sim.step(DT, controls(sim));
        s.lost += me.dmg.hullMax - me.dmg.hull;
        s.events.push(...sim.drainEvents());
        each();
      }
    },
    until(phase, most = 4) { for (let t = 0; s.charge.phase !== phase && t < most; t += DT) s.step(DT); assert.equal(s.charge.phase, phase); },
    /** A ship held `high` off the ring's plane and `far` out to the side `turn`, hard to kill; what it lost is `took()`. */
    put(role, high, far, turn = 0, side = 'hegemony') {
      const e = sim.spawnEnemy(role, home.clone().add(new Vector3(0, 900, 0)), new Quaternion(), { side });
      e.dmg.hull = e.dmg.hullMax = 900; e.dmg.shield = e.dmg.shieldMax = 0; e.stun = 99;
      return { e, took: () => 900 - e.dmg.hull, hold() {
        const out = new Vector3(Math.cos(turn), 0, Math.sin(turn)).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), s.charge.up));
        e.flight.position.copy(s.charge.at).addScaledVector(out, far).addScaledVector(s.charge.up, high); e.flight.velocity.set(0, 0, 0);
      } };
    },
  };
  return s;
}
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
const slant = (deg, far) => [far * Math.sin((deg * Math.PI) / 180), 0, far * Math.cos((deg * Math.PI) / 180)];

test('it drops when someone has been 80 to 400 behind it, within 50 degrees of its stern, for a second, and not else', () => {
  for (const [off, drops] of [[[0, 0, 200], true], [[0, 0, 90], true], [[0, 0, 390], true], [slant(45, 200), true], [[0, 0, 70], false], [[0, 0, 410], false], [slant(55, 200), false], [[0, 0, -200], false]]) {
    const s = behind(off);
    if (Math.hypot(...off) >= GREAT_MISSILE.near) s.ship.attacks.rest = 1; // (or its great missile goes meanwhile)
    s.step(0.9);
    assert.equal(s.charge.phase, null, `${off}: not before a second`);
    s.step(0.3);
    assert.equal(s.charge.phase, drops ? 'roll' : null, `${off}`);
  }
});
test('its fuse runs 1.5 s, then 0.35 of silence, and it leaves the chute going astern', () => {
  const s = behind();
  s.until('roll');
  for (let i = 0; i < 3; i++) near(SEISMIC.from[i], MUZZLES.hegemony.charge[i], 0.01, 'the mouth of the chute');
  let roll = 0, hush = 0;
  while (s.charge.phase === 'roll') { s.step(DT); roll += DT; }
  while (s.charge.phase === 'hush') { s.step(DT); hush += DT; }
  near(roll, 1.5, DT * 1.5, 'fuse'); near(hush, 0.35, DT * 1.5, 'silence');
  assert.equal(s.charge.phase, 'ring');
  assert.ok(s.charge.at.clone().sub(s.ship.flight.position).z > 60, 'clear of its ship');
  assert.equal(s.lost, 0);
});
test('it is out past the hull in 0.3 s, and then hardly drifts', () => {
  const s = behind(), out = () => s.charge.at.clone().sub(s.charge.vel.clone().multiplyScalar(SEISMIC.fuse - s.charge.t)).z;
  s.until('roll');
  const from = out(), clear = 53.6; // (the stops of its chute are 51 behind its middle, and the drum 2.6 round)
  s.step(0.3);
  assert.ok(SEISMIC.from[2] + out() - from > clear, `${SEISMIC.from[2] + out() - from} behind the middle of its ship`);
  s.step(0.6);
  const was = out();
  s.step(0.3);
  assert.ok(out() - was < 3, `${out() - was} in 0.3 s`);
});
test('the world tells of it: as it rolls, as all goes silent and as the ring goes out, and once of it in words', () => {
  const s = behind(), at = {}, told = [];
  let t = 0;
  const hear = () => { t += DT; for (const e of s.events.splice(0)) if (/^destroyer(Charge|Hush|Ring)$/.test(e.type)) { at[e.type] ??= t; if (e.type === 'destroyerCharge') told.push(e.first); } };
  while (told.length < 2 && t < 60) { s.ship.attacks.rest = Math.min(s.ship.attacks.rest, 0.1); s.step(DT, hear); }
  near(at.destroyerHush - at.destroyerCharge, SEISMIC.fuse, DT * 1.5, 'its fuse');
  near(at.destroyerRing - at.destroyerHush, SEISMIC.hush, DT * 1.5, 'the silence');
  assert.deepEqual(told, [true, false]);
});
test('the ring lies in the plane the ship had as it rolled, whatever it does after', () => {
  const s = behind();
  s.until('roll');
  const up = s.charge.up.clone(), at = s.charge.at.clone();
  s.step(SEISMIC.fuse, () => s.ship.flight.quaternion.setFromAxisAngle(new Vector3(0, 0, 1), 1));
  s.until('ring');
  assert.ok(up.equals(s.charge.up) && up.y > 0.999);
  near(s.charge.at.clone().sub(at).dot(up), 0, 1e-6, 'its height');
});
test('it goes out at 140 to 420, and cuts who is there 27 once as it comes', () => {
  const s = behind(), scale = s.sim.difficulty.damage;
  s.until('ring');
  const far = s.at.distanceTo(s.charge.at);
  let t = 0, when = null;
  while (s.charge.phase === 'ring') { s.step(DT); t += DT; if (s.lost > 0) when ??= t; }
  near(t, 3, DT * 2, 'it lasts');
  near(when, (far - s.me.radius * 0.9) / 140, 0.05, 'it comes');
  near(s.lost, 27 * scale, 0.01, 'harm');
});
test('whoever is with the whole ship more than 5 off its plane is safe, above or below, and a part within 5 is enough', () => {
  const s = behind([0, 0, 200]);
  s.until('roll');
  const size = s.put('strafer', 0, 0).e, r = (size.hitRadius ?? size.radius) * 0.9;
  size.flight.position.y += 3000;
  const ships = [[r + 5.3, 0], [-r - 5.3, 0], [r + 4.7, 1], [-r - 4.7, 1], [0, 1]].map(([high, cut], i) => ({ ...s.put('strafer', high, 150, 1.2 * i), cut }));
  s.at.y += 300;
  s.step(SEISMIC.fuse + SEISMIC.hush + 3.1, () => ships.forEach((w) => w.hold()));
  assert.deepEqual(ships.map((w) => (w.took() > 0 ? 1 : 0)), ships.map((w) => w.cut));
  near(ships[4].took(), ships[2].took(), 1e-6, 'its friends in full, and all alike');
  assert.ok(ships[4].took() >= 20, `${ships[4].took()}`);
});
test('it breaks small rocks in its plane and leaves those above', () => {
  const s = behind();
  s.until('hush');
  const rocks = s.sim.asteroids.filter((a) => a.hp !== Infinity && !a.structure && a.alive).slice(0, 2);
  rocks.forEach((a, i) => { a.pos.copy(s.charge.at).add(new Vector3(-180, i * (a.radius + 40), 0)); s.sim.obstacleGrid.insert(a, a.pos, a.radius); });
  s.until('ring');
  s.step(3.1);
  assert.deepEqual(rocks.map((a) => a.alive), [false, true]);
});
test('its ship dead, it goes off all the same', () => {
  const s = behind();
  s.until('roll');
  s.ship.dmg.shield = 0; s.ship.dmg.hull = 0.01;
  s.sim.projectiles.spawn({ pos: s.ship.flight.position.clone().add(new Vector3(0, 90, 0)), vel: new Vector3(0, -900, 0), damage: 20, owner: 'player', life: 0.3, radius: 0.6, source: s.me.id });
  s.step(0.3);
  assert.equal(s.ship.alive, false);
  s.step(5);
  assert.ok(s.lost > 0);
  assert.equal(s.sim.slugLanes.length, 0);
});
test('your own side\'s does you half', () => {
  const s = behind([0, 0, 200], 'compact'), scale = s.sim.difficulty.damage;
  s.ship.side = s.me.side; s.ship.friendly = true;
  const foe = s.put('strafer', 0, 0, 0, 'hegemony'), follow = () => { if (s.charge.phase === null) foe.e.flight.position.copy(s.home).add(new Vector3(60, 0, 150)); };
  follow();
  s.at.y += 300; // (out of its way, or it lets none go)
  s.until('roll');
  s.at.y -= 300;
  s.step(6, follow);
  near(s.lost, 13.5 * scale, 0.01, 'harm');
});
test('a great hull is cut where the ring meets it, not as a ball', () => {
  const { hull } = openSpace(arena()).warpCapital(new Vector3(0, 0, 2500), new Quaternion(), 'meridian'), { min, max } = hull;
  const cutAt = (pos, turn = new Quaternion()) => {
    const charge = Object.assign(createCharge({ id: 1 }), { phase: 'ring' }), great = { id: 2, hull, flight: { position: pos, quaternion: turn } }, nobody = () => {};
    let met = null;
    const io = { ships: (each) => each(great), rocks: nobody, breaks: nobody, hurt: (who, amount, at) => { met = { r: charge.r, at: at.clone() }; } };
    while (!stepCharge(charge, DT, io));
    return met;
  };
  const side = cutAt(new Vector3(max.x + 120, 0, 0)), end = cutAt(new Vector3(0, 0, max.z + 60));
  assert.ok(side.r >= 120 && side.r < 120 + max.x, `its side met at ${side.r}`);
  assert.ok(end.r >= 60 && end.r < 200, `its end met at ${end.r}`);
  for (const { r, at } of [side, end]) assert.ok(Math.abs(at.y) < SEISMIC.half + 1e-6 && Math.abs(Math.hypot(at.x, at.z) - r) < 140 * DT + 1e-6, `the harm lies on the edge: ${at.toArray()} at ${r}`);
  assert.equal(cutAt(new Vector3(max.x + 120, -min.y + 6, 0)), null, 'all of it above the plane');
  assert.equal(cutAt(new Vector3(max.x + 120, -max.y - 6, 0)), null, 'all of it below');
  assert.ok(cutAt(new Vector3(max.x + 120, -min.y + 6, 0), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.3)), 'leant over, its side comes down into it');
});
test('two rings at once, each whole, and the same fight twice is the same', () => {
  const fly = () => {
    const s = behind(), scale = s.sim.difficulty.damage;
    s.until('roll');
    const other = s.call([300, 0, 200], new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2));
    other.turns = { take: () => true, end() {} };
    other.attacks.charge.behind = 5;
    s.step(6);
    return [s.lost / scale, s.charge.at.toArray(), other.attacks.charge.met.size];
  };
  const one = fly();
  assert.ok(one[0] >= 27 - 0.01, `${one[0]}`);
  assert.deepEqual(one, fly());
});
test('a freighter and a cruiser are cut by it in the world, where it meets them, and a capital ship is not', () => {
  const s = behind([0, 0, 200], 'hegemony', { sector: { number: 3, boss: 'carrier', twist: null, hull: null, score: 0, slot: 0 } }), { sim } = s, scale = sim.difficulty.damage, call = sim.callDistress();
  const cruiser = sim.callCruiser('bombard', new Vector3(1, 0, 0));
  const capital = sim.warpCapital(s.home.clone().add(new Vector3(0, 0, 4000)), new Quaternion(), 'meridian');
  for (const e of sim.enemies) if (e.alive && e !== s.ship && !e.hull && !e.mount) e.alive = false; // (the raid on the freighter)
  s.ship.attacks.rest = 99;
  s.step(8);
  assert.ok(call.alive && cruiser.alive && capital.alive, 'all three are here');
  s.ship.attacks.rest = 0;
  s.until('roll');
  s.at.y += 300;
  s.until('hush');
  const held = [[call, new Vector3(-150, 0, 0)], [cruiser, new Vector3(260, 0, 0)], [capital, new Vector3(0, 0, 300)]];
  const all = (w) => (w === capital ? 0 : w.dmg.hull + w.dmg.shield), had = held.map(([w]) => all(w)), whole = JSON.stringify(capital.hullBar); // (a capital has no harm of its own)
  s.step(SEISMIC.hush + 3.1, () => held.forEach(([w, off]) => { w.flight.position.copy(s.charge.at).add(off); w.flight.quaternion.identity(); w.flight.velocity.set(0, 0, 0); w.stun = 9; }));
  const lost = held.map(([w], i) => had[i] - all(w));
  assert.ok(lost[0] > 10 * scale, `the freighter lost ${lost[0]}`);
  assert.ok(lost[1] > 10 * scale, `the cruiser lost ${lost[1]}`);
  assert.equal(JSON.stringify(capital.hullBar), whole, 'the capital ship');
  assert.ok(!s.charge.met.has(capital.id) && s.charge.met.has(cruiser.id));
});
test('its own side\'s ships in its ring do not hold it back, and are cut in full', () => {
  const rolled = (friend) => {
    const s = behind(), { e, took } = s.put('strafer', 0, 0), place = () => { if (s.charge.phase === null) e.flight.position.copy(s.home).add(new Vector3(200, friend ? 0 : 900, 0)); e.flight.velocity.set(0, 0, 0); };
    place();
    let t = 0;
    for (; s.charge.phase === null && t < 10; t += DT) s.step(DT, place);
    s.step(6, place);
    return { t, took: took() / s.sim.difficulty.damage };
  };
  const alone = rolled(false), { t, took } = rolled(true);
  assert.equal(t, alone.t);
  near(took, SEISMIC.damage, 0.01, 'harm');
});
test('one of your own side lets none go while its ring would cut you', () => {
  const s = behind([200, 0, 0], 'compact');
  s.ship.side = s.me.side; s.ship.friendly = true;
  const foe = s.put('strafer', 0, 0, 0, 'hegemony'), follow = () => { if (s.charge.phase === null) foe.e.flight.position.copy(s.home).add(new Vector3(60, 0, 150)); };
  follow();
  s.step(10, () => { follow(); assert.equal(s.charge.phase, null); });
  s.at.y += 300;
  s.step(1, follow);
  assert.equal(s.charge.phase, 'roll');
});
test('never the same attack twice running while another fits, and its charge before its railgun', () => {
  const made = (last, behindIt, ahead) => {
    const s = behind(ahead ? [0, 0, -290] : [0, 0, 200]), { attacks } = s.ship;
    if (behindIt && ahead) s.put('strafer', 0, 0, 0, s.me.side).e.flight.position.copy(s.home).add(new Vector3(0, 0, 200));
    attacks.rest = 9;
    s.step(0.1);
    attacks.charge.behind = behindIt ? 5 : 0; attacks.last = last; attacks.rest = 0;
    s.step(DT);
    return attacks.now;
  };
  assert.equal(made(null, true, true), 'charge');
  assert.equal(made('charge', true, true), 'railgun');
  assert.equal(made('railgun', true, true), 'charge');
  assert.equal(made('charge', true, false), 'charge', 'again, when nothing else fits');
  assert.equal(made('railgun', false, true), 'railgun', 'again, when nothing else fits');
});
