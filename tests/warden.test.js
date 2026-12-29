// The warden's mind and flight (src/sim/warden.js; docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { WARDEN } from '../src/sim/warden.js';
import { before, flyOn, inSight, roundIt, wardenSim } from './wardenkit.js';

const up = (sim, one) => one.flight.position.y - sim.terrain.surfaceAt(one.flight.position.x, one.flight.position.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** You standing `far` from `one` on the side away from its site (or turned `turn` off that), `high` over it. */
const off = (one, far, { turn = 0, high = 30 } = {}) => {
  const { post, site } = one.ai, a = Math.atan2(post.z - site.z, post.x - site.x) + turn, at = new Vector3(post.x + Math.cos(a) * far, one.flight.position.y + high, post.z + Math.sin(a) * far);
  return () => ({ at, vel: new Vector3(), look: one.flight.position });
};
/** What `ways` (a list of [seconds on, event type]) of `one`'s came in `seconds`. */
function watch(sim, one, seconds, where) {
  const lamps = [], shots = [], hits = [];
  flyOn(sim, seconds, where, (events, t) => {
    for (const e of events) {
      if (e.type === 'wardenLamps' && e.id === one.id) lamps.push(t);
      if (e.type === 'shot' && e.id === one.id) shots.push(t);
      if (e.type === 'hit') hits.push(e);
    }
  });
  return { lamps, shots, hits };
}

test('it waits low beside its site and still while nobody comes within 500, and comes up, plough toward you, once you do', () => {
  for (const biome of ['rocky', 'forest', 'desert', 'ice', 'lava', 'ocean', 'alien']) {
    const { sim, one } = wardenSim({ biome, seed: biome === 'ocean' ? 6 : 1 }), { post, site } = one.ai; // (a sea where you stand less than a quarter round from where its plough looks)
    assert.ok(flat(post, site) < WARDEN.leash);
    const quiet = watch(sim, one, 6, off(one, WARDEN.wakes + 60));
    assert.equal(one.ai.up, false, biome);
    assert.equal(quiet.shots.length, 0);
    assert.ok(up(sim, one) < 22 && flat(one.flight.position, post) < 5, `${biome}: ${up(sim, one).toFixed(0)} up`);
    const low = one.flight.position.y;
    watch(sim, one, 5, off(one, WARDEN.wakes - 60));
    assert.equal(one.ai.up, true, biome);
    assert.ok(one.flight.position.y > low + 8, `${biome}: up from ${low.toFixed(0)} to ${one.flight.position.y.toFixed(0)}`);
    const nose = new Vector3(0, 0, -1).applyQuaternion(one.flight.quaternion), to = sim.player.flight.position.clone().sub(one.flight.position);
    assert.ok(nose.setY(0).angleTo(to.setY(0)) < 0.3, biome);
  }
});

test('once you have gone it goes back down to its place', () => {
  const { sim, one } = wardenSim();
  watch(sim, one, 6, off(one, 300));
  assert.equal(one.ai.up, true);
  watch(sim, one, 32, off(one, 1200));
  assert.equal(one.ai.up, false);
  assert.ok(flat(one.flight.position, one.ai.post) < 12 && up(sim, one) < 22);
});

test('its lamps are lit half a second before every burst, and it fires no more than a gunboat', () => {
  const { sim, one } = wardenSim(), seconds = 40;
  const { lamps, shots } = watch(sim, one, seconds, off(one, 280));
  const firsts = shots.filter((t, i) => i === 0 || t - shots[i - 1] > 0.5);
  assert.ok(firsts.length >= 10, `${firsts.length} bursts`);
  for (const t of firsts) assert.ok(lamps.some((l) => t - l >= WARDEN.lamps - 0.02 && t - l < WARDEN.lamps + WARDEN.burst), `a burst at ${t.toFixed(2)}`);
  const most = seconds / ROLE_STATS.gunboat.fireInterval;
  assert.ok(shots.length <= most * 1.02 && shots.length > most * 0.75, `${shots.length} shots, a gunboat's ${most.toFixed(0)}`);
});

test('there is nowhere near it, in its sight, that its guns do not come round and down to: ahead, behind, over it and low before it', () => {
  const { sim, one } = wardenSim({ biome: 'ice' });
  sim.invincible = false;
  let struck = 0, places = 0;
  for (const [r, high] of [[70, 15], [70, 90], [200, 15], [200, 160], [380, 20], [380, 140]]) for (const from of [0, 1.6, 3.2, 4.8]) {
    let hurt = 0, shots = 0;
    const round = roundIt(sim, one, { r, up: high, rate: 0.04, from, c: one.flight.position }); // (so far off it wherever it goes, and where no hill hides you)
    flyOn(sim, 9, (t) => { const w = round(t); inSight(sim, one, w.at); return w; }, (events) => {
      const d = sim.player.dmg;
      hurt += d.hullMax - d.hull + d.shieldMax - d.shield;
      [d.hull, d.shield] = [d.hullMax, d.shieldMax];
      shots += events.filter((e) => e.type === 'shot' && e.id === one.id).length; // (it only fires with its guns on you: ON_AIM)
    });
    assert.ok(shots >= 12, `${r} off, ${high} up, at ${from}: ${shots} shots`);
    places++;
    if (hurt > 5) struck++;
  }
  assert.ok(struck > places / 3, `struck in ${struck} of ${places} places`);
});

test('it never goes over the end of its leash, nor onto the ground, whoever leads it on', () => {
  for (const biome of ['rocky', 'ice', 'ocean', 'city']) {
    const { sim, one } = wardenSim({ biome }), { site } = one.ai;
    flyOn(sim, 40, (t) => ({ at: new Vector3(one.ai.post.x + 250 + t * 12, one.flight.position.y + 30, one.ai.post.z), vel: new Vector3(12, 0, 0), look: one.flight.position }), () => {
      assert.ok(flat(one.flight.position, site) <= WARDEN.leash, `${biome}: ${flat(one.flight.position, site).toFixed(0)}`);
      assert.ok(up(sim, one) > one.radius * 0.8, `${biome}: ${up(sim, one).toFixed(1)}`);
    });
    assert.equal(one.dmg.hull, one.dmg.hullMax);
  }
});

test('shot from further off than 500 it comes up, brings its plough round to whoever does it and comes toward them', () => {
  const { sim, one } = wardenSim(), far = off(one, 620, { turn: 1.2 });
  watch(sim, one, 2, far);
  assert.equal(one.ai.up, false);
  one.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), one.flight.position.clone().sub(sim.player.flight.position).setY(0).normalize()); // its back to you
  const was = one.flight.position.distanceTo(sim.player.flight.position), shield = one.dmg.shield;
  const hit = () => sim.projectiles.spawn({ pos: one.flight.position.clone().add(sim.player.flight.position.clone().sub(one.flight.position).setLength(30)), vel: one.flight.position.clone().sub(sim.player.flight.position).setLength(600), damage: 3, owner: 'player', life: 1, radius: 0.3, source: sim.player.id });
  hit();
  watch(sim, one, 0.2, far);
  assert.ok(one.dmg.shield < shield, 'its back is open');
  for (let i = 0; i < 12; i++) { hit(); watch(sim, one, 1, far); }
  assert.equal(one.ai.up, true);
  assert.ok(one.flight.position.distanceTo(sim.player.flight.position) < was - 40, 'it has come on');
  const nose = new Vector3(0, 0, -1).applyQuaternion(one.flight.quaternion);
  assert.ok(nose.angleTo(sim.player.flight.position.clone().sub(one.flight.position)) < 0.35, 'its plough is between');
  const { hits } = (hit(), watch(sim, one, 0.3, far));
  assert.ok(hits.some((e) => e.targetId === one.id && e.effect === 'sealed'), 'and stops the next');
});

test('it goes for a wingman near it with you far off, and for you when it is you that hurts it', () => {
  const { sim, one } = wardenSim({ wing: true }), wing = sim.wing, away = off(one, 900);
  for (const w of wing) w.dmg.hull = w.dmg.hullMax = 1e6;
  const places = wing.map((_, i) => before(sim, one, { turn: i * 0.25 })), beside = () => wing.forEach((w, i) => { w.flight.position.copy(inSight(sim, one, places[i])); w.flight.velocity.set(0, 0, 0); });
  flyOn(sim, 8, away, beside);
  assert.ok(wing.includes(one.ai.quarry), 'a wingman');
  assert.ok(wing.some((w) => w.dmg.shield < w.dmg.shieldMax || w.dmg.hull < w.dmg.hullMax), 'and hits them');
  // You beside them and no nearer than they are, doing the harm. (A wingman three times nearer than you it stays on: see bossquarry.js.)
  const at = places[0].clone().sub(one.flight.position).setY(0).normalize().applyAxisAngle(new Vector3(0, 1, 0), 1.6).multiplyScalar(60).add(places[0]);
  flyOn(sim, 8, () => ({ at: inSight(sim, one, at), vel: new Vector3(), look: one.flight.position }), () => { beside(); one.harm = new Map([[sim.player.id, { amount: 20, at: sim.time }]]); });
  assert.ok(one.ai.quarry === sim.player || one.ai.quarry === null, 'you');
});

test('up from its fight over open sea, it comes down again to one low on the water', () => {
  for (const high of [30, 45, 80]) {
    const { sim, one } = wardenSim({ biome: 'ocean', seed: 6 }), { site, post } = one.ai, out = new Vector3(post.x - site.x, 0, post.z - site.z).normalize();
    const at = new Vector3(site.x, 0, site.z).addScaledVector(out, 440);
    at.y = sim.terrain.surfaceAt(at.x, at.z) + 6;
    const low = () => ({ at, vel: new Vector3(), look: one.flight.position });
    flyOn(sim, 8, low);
    one.flight.position.y += high;
    flyOn(sim, 10, low);
    assert.ok(up(sim, one) < 30, `${high} up: still ${up(sim, one).toFixed(0)}`);
  }
});

test('a stun loses it its burst', () => {
  const { sim, one } = wardenSim(), at = off(one, 280);
  for (let i = 0; i < 600 && one.ai.mode !== 'lamps'; i++) watch(sim, one, 1 / 60, at);
  assert.equal(one.ai.mode, 'lamps');
  one.stun = 0.4;
  const { shots } = watch(sim, one, WARDEN.lamps + 0.4, at);
  assert.equal(shots.length, 0);
  assert.equal(one.ai.mode, 'rest');
});

test('thrown up by a whirlwind it is back at its post within 15 seconds, off the ground all the way, and rises for nobody', () => {
  for (const [biome, seed] of [['desert', 1], ['desert', 9], ['ocean', 6], ['ocean', 9]]) {
    const { sim, one } = wardenSim({ biome, seed }), p = one.flight.position, spout = sim.hazards.spouts[0];
    const far = off(one, 900);
    watch(sim, one, 1, far);
    Object.assign(spout, { x: p.x + 15, z: p.z, vx: 0, vz: 0, timer: 99 });
    let top = 0, least = Infinity, thrown = 0;
    flyOn(sim, 15, far, (events) => {
      if (events.some((e) => e.type === 'spout') && !thrown++) Object.assign(spout, { x: 1e5, z: 1e5 }); // it wanders on
      [top, least] = [Math.max(top, up(sim, one)), Math.min(least, up(sim, one))];
    });
    assert.ok(thrown >= 1 && top > 100, `${biome}: thrown ${top.toFixed(0)} up`);
    assert.ok(least > one.radius * 0.4, `${biome}: ${least.toFixed(1)} over the ground at the least`);
    assert.ok(up(sim, one) < 22 && flat(p, one.ai.post) < 12, `${biome}: ${up(sim, one).toFixed(0)} up, ${flat(p, one.ai.post).toFixed(0)} from its post`);
    assert.equal(one.ai.up, false, `${biome}: not a pilot's doing`);
    assert.equal(one.harm?.size ?? 0, 0);
  }
});

test('its shots land on one who flies straight past at the distance it fights from, and mostly miss one who turns', () => {
  const landed = (weave) => {
    const { sim, one } = wardenSim({ biome: 'ice' }), d = sim.player.dmg;
    let shots = 0, hits = 0, a = 0;
    sim.invincible = false;
    for (const from of [0, 2.1, 4.2]) {
      const across = new Vector3(-Math.sin(from), 0, Math.cos(from)), at = one.flight.position.clone().add(new Vector3(Math.cos(from) * 280, 35, Math.sin(from) * 280)).addScaledVector(across, -210);
      flyOn(sim, 7, (t) => {
        if (weave) a = 0.6 * Math.cos(Math.PI * t);
        const vel = across.clone().applyAxisAngle(new Vector3(0, 1, 0), a).multiplyScalar(60);
        return { at: at.addScaledVector(vel, 1 / 60), vel };
      }, (events) => {
        [d.hull, d.shield] = [d.hullMax, d.shieldMax];
        for (const e of events) { if (e.type === 'shot' && e.id === one.id) shots++; if (e.type === 'hit' && e.targetId === sim.player.id) hits++; }
      });
    }
    return hits / shots;
  };
  const straight = landed(false), turning = landed(true);
  assert.ok(straight > 0.25, `straight: ${straight.toFixed(2)}`);
  assert.ok(turning < straight / 2, `turning: ${turning.toFixed(2)}`);
});

test('a wing of two goes over its plough, not into it, and can fell it with you 500 off and silent', () => {
  let fell = 0, sealed = 0, hits = 0;
  for (const seed of [6, 9, 11]) {
    const { sim, one } = wardenSim({ biome: 'lava', seed, wing: true }), p = one.flight.position, at = new Vector3(p.x + 500, p.y + 120, p.z);
    sim.wing.forEach((w, i) => w.flight.position.copy(at).add(new Vector3(0, 0, 80 * i)));
    for (const e of watch(sim, one, 30, () => ({ at, vel: new Vector3(), look: p })).hits) if (e.targetId === one.id) e.effect === 'sealed' ? sealed++ : hits++;
    if (!one.alive) fell++;
  }
  assert.ok(sealed < hits / 4, `${sealed} stopped, ${hits} landed`);
  assert.ok(fell >= 2, `${fell} of 3 fell`);
});

test('it is told of once as it comes up, and of its lamps before every burst', () => {
  const { sim, one } = wardenSim(), told = [];
  flyOn(sim, 8, off(one, 300), (events) => told.push(...events.filter((e) => e.type === 'wardenRises' || e.type === 'wardenLamps').map((e) => e.type)));
  assert.equal(told[0], 'wardenRises');
  assert.equal(told.filter((e) => e === 'wardenRises').length, 1);
  assert.ok(told.length >= 3);
});
