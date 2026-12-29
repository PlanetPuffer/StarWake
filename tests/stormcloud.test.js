// The Storm Fort's Thunderhead (docs/superpowers/specs/2026-12-25-storm-fort-design.md, §8): src/sim/stormcloud.js in the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createStormCloud } from '../src/render/stormcloud.js';
import { GREAT, STRIKE, THUNDER, clearOf, cloudThick, cloudWide, inCloud } from '../src/sim/stormcloud.js';
import { CHAIN } from '../src/sim/stormchain.js';
import { BOLT, BUBBLE, ROUNDS, SPEAR, SURGE, bubbleTakes } from '../src/sim/stormfortfight.js';
import { warned } from '../src/sim/bossquarry.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const did = (events, what) => events.filter((e) => e.type === 'storm' && e.what === what);
const layers = (ship) => ship.dmg.hull + ship.dmg.shield;
const FIRST = 11.6; // its first great strike lands this long after its cloud begins
const LONGEST = 47; // three great strikes, and the fort up again

/** A Storm Fort whose hull has just fallen to its last stage, and `fly(at(t), seconds)`: you kept `at` from its middle, what happened and what you lost. */
function met({ coils = 6 } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'stormfort')), me = sim.player;
  sim.invincible = false;
  boss.dmg.hull = boss.dmg.hullMax / 3;
  boss.phase = 3; // as the hull's fall makes it in a fight
  boss.parts.filter((p) => p.role === 'stormcoil').slice(coils).forEach((p) => { p.alive = false; });
  const fly = (at, seconds, each = () => {}, way = new Vector3()) => {
    const events = [];
    let lost = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      me.flight.position.copy(boss.flight.position).add(at(i * DT));
      me.flight.velocity.copy(way);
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

/** When each of `whats` came in `seconds` of its last stage, you kept `at(t)`: seconds from the cloud's beginning, by what. */
function times(whats, seconds = LONGEST, { at = OUT, fort = met() } = {}) {
  const out = Object.fromEntries(whats.map((w) => [w, []]));
  let t = 0;
  fort.fly(at, seconds, (now) => { t += DT; for (const e of now) if (e.type === 'storm' && out[e.what]) out[e.what].push(t); });
  return out;
}

test('its cloud comes once, and hangs there for as long as the fort does: thinner while that is spent, and thick again after', () => {
  const { boss, fly } = met();
  let t = 0, vents = 0, least = Infinity, thinned = 0, back = 0, was = 1;
  fly(OUT, 90, (now) => {
    t += DT;
    vents += did(now, 'vent').length;
    assert.ok(boss.ai.thunder, `none at ${t.toFixed(1)}`);
    if (t < THUNDER.vent + DT) return;
    const thick = cloudThick(boss.ai.thunder);
    assert.equal(cloudWide(boss.ai.thunder), THUNDER.wide);
    least = Math.min(least, thick);
    if (was === 1 && thick < 1) thinned++;
    if (was < 1 && thick === 1) back++;
    was = thick;
  });
  assert.equal(vents, 1);
  assert.ok(least > 0.5 && least < 0.7, `at its thinnest ${least.toFixed(2)}`);
  assert.ok(thinned >= 4 && back >= thinned - 1, `thinner ${thinned} times, thick again ${back}`);
});

test('its great strike comes within twelve seconds, then every fifteen to eighteen, and the fort is spent for but a moment after each', () => {
  const { great, spent, wakes } = times(['great', 'spent', 'wakes'], 80);
  assert.ok(Math.abs(great[0] - FIRST) < 0.1 && great.length >= 5, great.map((x) => x.toFixed(1)).join(' '));
  great.slice(1).forEach((x, i) => assert.ok(x - great[i] >= 15 && x - great[i] <= 18, `${(x - great[i]).toFixed(1)} s after the last`));
  great.forEach((x, i) => assert.ok(Math.abs(spent[i] - x) < 0.1 && wakes[i] > x + 1, `${x}: spent at ${spent[i]}, lighting again at ${wakes[i]}`));
  assert.ok(THUNDER.spent >= 2.5 && THUNDER.spent <= 3);
});

test('all it threw before goes on under its cloud, between the strikes, and nothing at all while it is spent', () => {
  const { boss, me, fly } = met(), seen = {}, thrown = ['vein', 'gather', 'glint', 'gas', 'feel', 'wall', 'balls', 'spin', 'arcs', 'arc', 'bolt', 'chain', 'swell', 'pulse'];
  let rested = 0;
  for (const [at, way] of [[() => new Vector3(0, 60, 340)], [(t) => new Vector3(-250 + 60 * (t % 8), 60, 340), new Vector3(60, 0, 0)]]) fly(at, 70, (now) => { // still, and crossing, as a wall needs
    if (boss.ai.spent > 0) rested++;
    for (const what of thrown) {
      const n = did(now, what).length;
      seen[what] = (seen[what] ?? 0) + n;
      if (boss.ai.spent > 2 * DT && boss.ai.spent < THUNDER.spent) assert.equal(n, 0, `${what} while it is spent`);
    }
  }, way);
  assert.ok(rested > 0);
  for (const what of ['vein', 'gather', 'glint', 'gas', 'feel', 'wall', 'balls', 'spin']) assert.ok(seen[what] >= 2, `${what}: ${seen[what] ?? 0}`);
});

test('one clock keeps all of it: what lands, lands one at a time, and nothing out of the cloud or a coil as the surge goes by', () => {
  for (const { long, great, at } of ROUNDS.slice(2)) {
    const lands = [], sweeps = [];
    for (const [since, what, many = 1] of at) {
      if (what === 'strike') lands.push([since + STRIKE.tell[0] + (STRIKE.tell[1] - STRIKE.tell[0]) * (since / great), what]);
      if (what === 'great') lands.push([since + GREAT.grow + GREAT.hold, what]);
      if (what === 'chain') lands.push([since + CHAIN.grow + CHAIN.hold[2], what]);
      if (what === 'bolt') for (let k = 0; k < many; k++) lands.push([since + BOLT.grow + BOLT.hold[2] + k * BOLT.second, what]);
      if (what === 'surge') sweeps.push([since + SURGE.spin, since + SURGE.spin + SURGE.life]);
    }
    lands.sort((a, b) => a[0] - b[0]);
    const say = lands.map(([t, what]) => `${what} ${t.toFixed(2)}`).join(', ');
    for (let i = 1; i < lands.length; i++) assert.ok(lands[i][0] - lands[i - 1][0] >= 0.5, say);
    for (const [from, to] of sweeps) assert.ok(lands.every(([t]) => t < from || t >= to), say);
    assert.ok(long - great < 6 && lands.at(-1)[1] === 'great', say);
  }
});

test('whoever is under it, there is always a way out of all that is about to land, half a second before it does', () => {
  const { boss, me, fly } = met();
  let least = Infinity, looked = 0;
  fly(OUT, 60, () => {
    const { ai } = boss, r = 3, clear = [];
    for (const s of ai.thunder.strikes) if (!s.struck && s.t > -1) clear.push((p) => clearOf(s, p) - r);
    for (const c of ai.chains) if (!c.to && c.t > -1) clear.push((p) => p.distanceTo(c.end) - CHAIN.catches - r);
    for (const b of ai.bolts) if (!b.to && b.t > -1) clear.push((p) => p.distanceTo(b.mark) - BOLT.width - r);
    if (clear.length === 0) return;
    looked++;
    let best = -Infinity;
    for (let k = 0; k < 26; k++) for (const far of [30, 60]) {
      const y = 1 - (2 * k + 1) / 26, a = k * 2.4, at = me.flight.position.clone().add(new Vector3(Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)).multiplyScalar(far));
      best = Math.max(best, Math.min(...clear.map((f) => f(at))));
    }
    least = Math.min(least, best);
  });
  assert.ok(looked > 500 && least > 2, `${least.toFixed(1)} clear at the worst of ${looked}`);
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

test('who stays where they are is struck; in its eye, or past its edge, its lightning reaches nobody', () => {
  assert.ok(met().fly(OUT, LONGEST).lost > 60);
  const past = met();
  past.fly(FAR, LONGEST, () => { for (const s of past.boss.ai.thunder.strikes) assert.ok(clearOf(s, past.me.flight.position) > 5, 'past its edge'); }); // (its bolts are another matter)
  const eye = met(), high = () => new Vector3(0, 272, 40); // over the bubble
  eye.boss.parts.filter((p) => p.role === 'speargun').forEach((p) => { p.alive = false; });
  eye.fly(high, LONGEST, () => { for (const s of eye.boss.ai.thunder.strikes) assert.ok(clearOf(s, eye.me.flight.position) > 0, 'in the eye'); });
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

test('its cloud weakens fire from outside, and spent, all of it lands, but from far off', () => {
  const { boss, fly } = met(), from = () => boss.flight.position.clone().add(OUT()), whole = bubbleTakes(boss, from());
  let least = 1, most = 0, far = 0;
  fly(OUT, FIRST + 4, () => { least = Math.min(least, bubbleTakes(boss, from())); if (boss.ai.spent > 0) { most = bubbleTakes(boss, from()); far = bubbleTakes(boss, boss.flight.position.clone().add(new Vector3(0, 0, BUBBLE.most + 5))); } });
  assert.ok(Math.abs(least - THUNDER.shade * whole) < 1e-6 && most === 1 && Math.abs(far - BUBBLE.far) < 1e-6);
  assert.equal(boss.ai.spent, 0);
  assert.ok(Math.abs(bubbleTakes(boss, from()) - THUNDER.shade * whole) < 1e-6, 'up again, as before');
});

test('spent with coils broken, your fire lands no worse than with its bubble up', () => {
  const { boss } = met({ coils: 1 }), from = boss.flight.position.clone().add(new Vector3(0, 0, BUBBLE.most + 5)), up = bubbleTakes(boss, from);
  boss.ai.spent = 1;
  assert.ok(up > BUBBLE.far && bubbleTakes(boss, from) >= up, `${bubbleTakes(boss, from)} spent, ${up} up`);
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
    boss.phase = 3;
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
  boss.phase = 3;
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

test('with wingmen under it its clock keeps the same time, and yours comes as well as theirs', () => {
  const sim = bossSim({ boss: 'stormfort', number: 8, wing: 2, mates: 2, seed: 4 }), boss = landed(sim.boss), all = [sim.player, ...sim.wing], great = [], gas = { you: 0, mates: 0 };
  sim.obstacleGrid.clear();
  boss.phase = 3;
  for (let t = 0; t < 120; t += DT) {
    for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false;
    all.forEach((s, k) => { s.flight.position.copy(boss.flight.position).add(new Vector3(160 * k, 40, 440)); s.flight.velocity.set(0, 0, 0); s.dmg.hull = s.dmg.hullMax; });
    sim.step(DT, controls(sim, { throttle: -1 }));
    for (const e of sim.drainEvents()) if (e.type === 'storm') {
      if (e.what === 'great') great.push(t);
      if (e.what === 'gas') gas[e.mate ? 'mates' : 'you']++;
    }
  }
  assert.ok(Math.abs(great[0] - FIRST) < 0.1, `the first at ${great[0].toFixed(1)}`);
  great.slice(1).forEach((x, i) => assert.ok(x - great[i] >= 15 && x - great[i] <= 18, `${(x - great[i]).toFixed(1)} s after the last`));
  assert.ok(gas.mates > 0 && gas.you >= great.length, JSON.stringify(gas));
});

test('its coils all broken, it says of none that they light again', () => {
  assert.equal(did(met({ coils: 0 }).fly(OUT, 20).events, 'wakes').length, 0);
  assert.equal(did(met({ coils: 1 }).fly(OUT, 20).events, 'wakes').length, 1);
});

test('a pulse swelling as it goes cold comes to nothing', () => {
  const { boss, fly } = met(), high = () => new Vector3(0, 190, 110);
  fly(high, FIRST - 0.4);
  boss.ai.pulse = { t: -1, met: new Set(), serial: 99 };
  assert.equal(did(fly(high, 2.5).events, 'pulse').length, 0);
});

test('whoever faces the fort sees each strike meant for them laid ahead, well inside the view', () => {
  const { boss, me, fly } = met(), widest = [];
  fly(OUT, LONGEST, () => {
    for (const s of boss.ai.thunder.strikes) if (!s.great && !s.seen && s.who === me) {
      s.seen = true;
      const in_ = boss.flight.position.clone().sub(me.flight.position), ends = s.limbs.slice(0, s.n).map(([, b]) => b.clone().sub(me.flight.position)).filter((p) => p.length() > 60);
      widest.push(Math.min(...ends.map((p) => p.angleTo(in_))));
    }
  });
  assert.ok(widest.length >= 8 && widest.every((a) => a < 0.7), widest.map((a) => a.toFixed(2)).join(' '));
});

test('none of its ways is laid out past the cloud, whoever it is for', () => {
  for (const off of [450, 800]) {
    const { boss, fly } = met();
    let most = 0;
    fly(() => new Vector3(0, 0, off), LONGEST, () => { for (const s of boss.ai.thunder.strikes) if (-s.t > s.tell - 2 * DT) for (let i = 0; i < s.n; i++) most = Math.max(most, s.limbs[i][1].distanceTo(boss.flight.position)); });
    assert.ok(most > off && most <= THUNDER.wide, `${most.toFixed(0)} out, for one at ${off}`);
  }
});
