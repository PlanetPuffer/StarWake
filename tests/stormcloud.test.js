// The Storm Fort's Thunderhead (docs/superpowers/specs/2026-12-25-storm-fort-design.md, §8): src/sim/stormcloud.js in the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createStormCloud } from '../src/render/stormcloud.js';
import { GREAT, STRIKE, THUNDER, clearOf, cloudWide, inCloud } from '../src/sim/stormcloud.js';
import { BUBBLE, SPEAR, bubbleTakes } from '../src/sim/stormfortfight.js';
import { warned } from '../src/sim/bossquarry.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const did = (events, what) => events.filter((e) => e.type === 'storm' && e.what === what);
const layers = (ship) => ship.dmg.hull + ship.dmg.shield;
const LONGEST = 20; // its lightning is over by now, for certain

/** A Storm Fort whose hull has just fallen to its last stage, and `fly(at(t), seconds)`: you kept `at` from its middle, what happened and what you lost. */
function met({ hull = 1 / 3, coils = 6 } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'stormfort')), me = sim.player;
  sim.invincible = false;
  boss.dmg.hull = hull * boss.dmg.hullMax;
  boss.parts.filter((p) => p.role === 'stormcoil').slice(coils).forEach((p) => { p.alive = false; });
  const fly = (at, seconds, each = () => {}) => {
    const events = [];
    let lost = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      me.flight.position.copy(boss.flight.position).add(at(i * DT));
      me.flight.velocity.set(0, 0, 0);
      me.dmg.hull = me.dmg.hullMax;
      const had = layers(me);
      sim.step(DT, controls(sim, { throttle: -1 }));
      lost += Math.max(0, had - layers(me));
      const now = sim.drainEvents();
      each(now);
      events.push(...now);
    }
    return { events, lost };
  };
  return { sim, boss, me, fly };
}
const OUT = () => new Vector3(0, 0, 450), FAR = () => new Vector3(0, 0, THUNDER.wide + 60);

test('as its last stage begins it vents, and nothing else of its round comes till it is spent', () => {
  const { boss, fly } = met(), { events } = fly(OUT, LONGEST);
  assert.equal(did(events, 'vent').length, 1);
  assert.equal(did(events, 'great').length, 1);
  assert.equal(did(events, 'spent').length, 1);
  assert.ok(did(events, 'strike').length >= 8, `${did(events, 'strike').length} strikes`);
  assert.equal(boss.ai.thunders, 1);
  const before = events.slice(0, events.findIndex((e) => e.what === 'spent'));
  for (const what of ['gas', 'wall', 'balls', 'spin']) assert.equal(did(before, what).length, 0, what);
});

test('every strike shows its ways at least a second before it, and they do not move, but for the great one that holds still for longer', () => {
  const { boss, fly } = met(), seen = new Map();
  fly(OUT, LONGEST, () => {
    for (const s of boss.ai.thunder?.strikes ?? []) {
      if (s.struck || s.t >= (s.great ? -GREAT.hold : 0)) { if (seen.has(s.serial) && s.great) assert.deepEqual(s.limbs[0][1].toArray(), seen.get(s.serial).way ?? s.limbs[0][1].toArray()); if (s.great && seen.has(s.serial)) seen.get(s.serial).way ??= s.limbs[0][1].toArray(); continue; }
      const was = seen.get(s.serial);
      if (!was) { assert.ok(-s.t >= STRIKE.tell[1] - 2 * DT, `${-s.t}`); seen.set(s.serial, { at: s.limbs[0][1].toArray() }); } else if (!s.great) assert.deepEqual(s.limbs[0][1].toArray(), was.at);
    }
  });
  assert.ok(seen.size >= 8);
});

test('they come faster and faster, to one great strike', () => {
  const { fly } = met(), times = [];
  let t = 0;
  fly(OUT, LONGEST, (now) => { t += DT; if (did(now, 'strike').length) times.push(t); });
  assert.ok(times.at(-1) - times.at(-2) < 0.75 * (times[1] - times[0]), times.map((x) => x.toFixed(1)).join(' '));
});

test('who stays where they are is struck; in its eye, or past its edge, its lightning reaches nobody', () => {
  assert.ok(met().fly(OUT, LONGEST).lost > 60);
  assert.equal(met().fly(FAR, 16).lost, 0, 'past its edge');
  const eye = met(), high = () => new Vector3(0, 272, 40); // over the bubble
  eye.boss.parts.filter((p) => p.role === 'speargun').forEach((p) => { p.alive = false; });
  assert.equal(eye.fly(high, 16).lost, 0, 'in the eye, its guns gone');
});

test('it is no rest: under its guns they fire, and long under its bubble the pulse throws you out', () => {
  assert.ok(did(met().fly(() => new Vector3(0, 40, 275), 16).events, 'dart').length > 0);
  assert.ok(did(met().fly(() => new Vector3(0, 190, 110), 16).events, 'pulse').length > 0);
});

test('none of its ways runs through the eye', () => {
  const { boss, fly } = met();
  let least = Infinity;
  fly(OUT, LONGEST, () => { for (const s of boss.ai.thunder?.strikes ?? []) least = Math.min(least, clearOf(s, boss.flight.position)); });
  assert.ok(least > BUBBLE.radius, `${least.toFixed(0)} from its middle`);
});

test('between the ways there is room for a ship, those of the great strike too', () => {
  const { boss, fly } = met(), widest = [];
  fly(OUT, LONGEST, () => {
    for (const s of boss.ai.thunder?.strikes ?? []) if (!s.struck && !s.checked && s.t > -0.5) {
      s.checked = true;
      let best = 0; // the most room within reach of who it is for, in the time its ways hold still
      for (let k = 0; k < 24; k++) for (const r of [30, 60, 90]) best = Math.max(best, clearOf(s, s.at.clone().add(new Vector3(Math.cos(k * 0.26) * r, Math.sin(k * 0.26) * r, 0))));
      widest.push(best);
    }
  });
  assert.ok(widest.every((w) => w > 25), widest.map((w) => w.toFixed(0)).join(' '));
});

test('coils broken, there are fewer strikes and the great one is weak', () => {
  const count = (coils) => { const { boss, fly } = met({ coils }); let harm = 0; const { events } = fly(OUT, LONGEST, () => { for (const s of boss.ai.thunder?.strikes ?? []) if (s.great) harm = s.harm; }); return { n: did(events, 'strike').length, harm }; };
  const all = count(6), three = count(3), none = count(0);
  assert.ok(all.n > three.n && three.n > none.n && none.n > 0, `${all.n}, ${three.n}, ${none.n}`);
  assert.ok(all.harm > three.harm && three.harm > none.harm && none.harm < 0.5 * all.harm);
});

test('a coil shot away before its strike takes the strike with it', () => {
  const { boss, fly } = met();
  let cut = null;
  fly(OUT, 8, () => { const s = boss.ai.thunder?.strikes.find((x) => x.part && x.t > -0.4 && x.t < 0); if (s && !cut) { cut = s; s.part.alive = false; } });
  assert.ok(cut && !cut.struck);
});

test('its cloud weakens fire from outside, and spent, all of it lands, but from far off; then its round begins again', () => {
  const { boss, fly } = met(), from = () => boss.flight.position.clone().add(OUT()), whole = bubbleTakes(boss, from());
  let least = 1, most = 0, far = 0;
  const { events } = fly(OUT, LONGEST, () => { if (boss.ai.thunder?.ended === null) least = Math.min(least, bubbleTakes(boss, from())); if (boss.ai.spent > 0) { most = bubbleTakes(boss, from()); far = bubbleTakes(boss, boss.flight.position.clone().add(new Vector3(0, 0, BUBBLE.most + 5))); } });
  assert.ok(Math.abs(least - THUNDER.shade * whole) < 1e-6 && most === 1 && Math.abs(far - BUBBLE.far) < 1e-6);
  assert.equal(did(events, 'spent').length, 1);
  const after = fly(OUT, THUNDER.spent + 3).events;
  assert.equal(boss.ai.thunder, null);
  assert.ok(did(after, 'glint').length + did(after, 'gas').length + did(after, 'wall').length + did(after, 'feel').length > 0);
});

test('spent with coils broken, your fire lands no worse than with its bubble up', () => {
  const { boss } = met({ coils: 1 }), from = boss.flight.position.clone().add(new Vector3(0, 0, BUBBLE.most + 5)), up = bubbleTakes(boss, from);
  boss.ai.spent = 1;
  assert.ok(up > BUBBLE.far && bubbleTakes(boss, from) >= up, `${bubbleTakes(boss, from)} spent, ${up} up`);
});

test('under its cloud it does as in its last stage', () => {
  const { boss, fly } = met();
  boss.phase = 3; // as the hull's fall makes it in a fight
  fly(OUT, DT);
  assert.ok(boss.ai.thunder);
  assert.equal(boss.ai.phase, 3);
});

test('its fort dead under it, the cloud clears where it hangs', () => {
  const scene = new Scene(), view = createStormCloud(scene, { calm: () => false }), { boss, fly } = met();
  fly(OUT, 8);
  view.sync(boss, 10, 0);
  const mesh = scene.getObjectByName('stormcloud'), thick = () => mesh.material.uniforms.uThick.value, was = thick();
  view.sync(null, 10.1, 0);
  view.sync(null, 11, 0);
  assert.ok(mesh.visible && thick() > 0 && thick() < was);
  view.sync(null, 11 + THUNDER.clears, 0);
  assert.equal(mesh.visible, false);
});

test('close in under it, whom each dart is for is drawn anew', () => {
  let mixed = 0; // Thunderheads with darts for you and for the wing both
  for (let seed = 1; seed <= 12; seed++) {
    const sim = bossSim({ boss: 'stormfort', number: 8, wing: 2, mates: 2, seed }), boss = landed(sim.boss), all = [sim.player, ...sim.wing];
    sim.obstacleGrid.clear();
    boss.dmg.hull = 0.33 * boss.dmg.hullMax;
    let yours = 0, theirs = 0;
    for (let i = 0; i < LONGEST / DT; i++) {
      for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false;
      all.forEach((s, k) => { s.flight.position.copy(boss.flight.position).add(new Vector3(30 * k, 40, 275)); s.flight.velocity.set(0, 0, 0); s.dmg.hull = s.dmg.hullMax; });
      sim.step(DT, controls(sim, { throttle: -1 }));
      for (const e of did(sim.drainEvents(), 'glint')) if (e.mate) theirs++; else yours++;
    }
    if (yours && theirs) mixed++;
  }
  assert.ok(mixed >= 4, `${mixed} of 12`);
});

test('near its end it does it once more, and no third time', () => {
  const { boss, fly } = met();
  fly(OUT, 2);
  boss.dmg.hull = 0.1 * boss.dmg.hullMax;
  const { events } = fly(OUT, 70);
  assert.equal(did(events, 'vent').length, 1);
  assert.equal(boss.ai.thunders, 2);
});

test('its cloud rolls out no faster than a boost outruns, and holds its edge', () => {
  const { boss, fly } = met();
  let was = null, fastest = 0;
  fly(OUT, 6, () => { const s = boss.ai.thunder; if (s && was !== null) fastest = Math.max(fastest, (cloudWide(s) - was) / DT); was = s ? cloudWide(s) : null; });
  assert.ok(was === THUNDER.wide && fastest < 340, fastest.toFixed(0));
  assert.ok(inCloud(boss, boss.flight.position.clone().add(OUT())) && !inCloud(boss, boss.flight.position.clone().add(FAR())));
  assert.ok(SPEAR.reach > THUNDER.eye);
});

test('one in four of its strikes is for a wingman in the cloud, who is warned; and any of them hits whoever is on its way', () => {
  const sim = bossSim({ boss: 'stormfort', number: 8, wing: 2, mates: 2, seed: 2 }), boss = landed(sim.boss), me = sim.player, all = [me, ...sim.wing];
  sim.invincible = false;
  sim.obstacleGrid.clear();
  boss.dmg.hull = 0.33 * boss.dmg.hullMax;
  const places = [new Vector3(0, 40, 450), new Vector3(420, 60, -120), new Vector3(-420, 60, -120)], lost = [0, 0, 0], meant = { you: 0, mates: 0 };
  let warnedOf = 0;
  for (let i = 0; i < LONGEST / DT; i++) {
    for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false;
    all.forEach((s, k) => { s.flight.position.copy(boss.flight.position).add(places[k]); s.flight.velocity.set(0, 0, 0); s.dmg.hull = s.dmg.hullMax; });
    const had = all.map(layers);
    sim.step(DT, controls(sim, { throttle: -1 }));
    all.forEach((s, k) => { lost[k] += Math.max(0, had[k] - layers(s)); });
    for (const e of [...did(sim.drainEvents(), 'vein')]) meant[e.mate ? 'mates' : 'you']++;
    if (sim.wing.some((w) => warned(boss, w, sim.time))) warnedOf++;
  }
  assert.ok(meant.mates >= 1 && meant.mates < meant.you, JSON.stringify(meant));
  assert.ok(warnedOf > 0 && lost[0] > 0 && lost[1] + lost[2] > 0, JSON.stringify({ warnedOf, lost }));
});
