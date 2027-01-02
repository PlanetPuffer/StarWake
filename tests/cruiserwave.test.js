// A navy's cruiser at the head of its last wave (src/sim/cruiserwave.js; docs/superpowers/specs/2026-12-24-cruisers-design.md, build 7):
// where one comes, what each does there, whom it goes for, and every way of stopping it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { CRUISER_PLANS, DYING } from '../src/gen/cruiserplan.js';
import { createRng } from '../src/core/rng.js';
import { hullGap, hullPoint, shipHit } from '../src/sim/boss.js';
import { LANE_RADIUS, LANE_TIME } from '../src/sim/broadside.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { GREAT_GUN, LAMP, isSmallGun } from '../src/sim/cruiser.js';
import { BURN, COVER, NAVY_FROM, SIEGE, leadsLast } from '../src/sim/cruiserwave.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { CRUISER_WAVE, createRun, planWaves, sectorOptions, waveCount } from '../src/sim/run.js';
import { SOLO } from '../src/sim/sectormix.js';
import { createSim } from '../src/sim/world.js';
import { broadsideWarning, targetLine } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { TWINS_BEAR } from './curvekit.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const DESIGNS = ['vigil', 'bombard'];
const step = (sim) => { sim.step(DT, controls(sim)); return sim.drainEvents(); };
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) { events.push(...step(sim)); if (each(i * DT) === false) break; }
  return events;
}
/** `design` here in empty space, `wing` of yours with you. */
function here(design, { wing = 0, seed = 3 } = {}) {
  const sim = openSpace(wing ? squadronSim({ wing, seed }) : arena({}, {}, seed)), c = sim.callCruiser(design, new Vector3(0, 0, -1));
  sim.invincible = true;
  assert.ok(c);
  run(sim, CAPITAL_ARRIVAL + 0.1);
  return { sim, c };
}
/** One of your shots into part `p` from over it. */
function shoot(sim, p, damage = 1e6) {
  p.dmg.staying = null; // broken by hand: what follows is asked, not how long it stood (parthold.js)
  sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage, owner: 'player', life: 1, radius: 0.6 });
  return [...step(sim), ...step(sim)];
}
const place = (ship, at) => { ship.flight.position.copy(at); ship.flight.velocity.set(0, 0, 0); };
/** A raider of its own side `off` from `c`. */
const raider = (sim, c, off, role = 'strafer') => sim.spawnGroup(role, c.flight.position.clone().add(off), 1, undefined, undefined, { side: c.side })[0];
const count = (groups) => groups.reduce((n, g) => n + g.count, 0);
const rival = (side) => ({ kind: 'rival', sides: [side] });
/** A sector as a run has it, changed by `over`, for a pilot of `side`. */
function sector(side, over = {}, seed = 4) {
  const r = { ...createRun(seed, [], 'wayfarer', side), sector: 6, boss: null, planet: false, twist: null, capital: null, battle: null, territory: rival(side === 'compact' ? 'hegemony' : 'compact'), mix: SOLO, ...over };
  return createSim({ ...sectorOptions(r), ship: shipStats({ ...startingProgress(0), side }) });
}

test('one leads the last wave of a navy\'s own space with no boss, and nowhere else', () => {
  assert.equal(sector('compact').cruiserDue, 'bombard');
  assert.equal(sector('hegemony').cruiserDue, 'vigil');
  assert.equal(sector(null, { territory: rival('compact') }).cruiserDue, 'vigil');
  assert.equal(sector('compact', { territory: rival('bloom') }).cruiserDue, 'crescent');
  const none = {
    'before its sector': { sector: NAVY_FROM - 1 }, 'a boss sector': { boss: 'carrier' }, 'a planet': { planet: true }, 'a capital raid': { capital: 'bastion' },
    'a fleet battle': { battle: { rival: 'hegemony' }, mix: { kind: 'battle' } }, 'an elite wave': { twist: 'elite' }, 'a border': { territory: { kind: 'border', sides: ['hegemony', 'bloom'] } },
    'your own space': { territory: { kind: 'yours', sides: ['hegemony'] } }, 'open space': { territory: { kind: 'open', sides: ['rogue'] } },
    'an escort': { mix: { kind: 'escort', wing: 0 } }, 'a defend': { mix: { kind: 'defend', wing: 3 }, territory: { kind: 'yours', sides: ['hegemony'] } }, 'an intercept': { mix: { kind: 'intercept', wing: 0 } }, 'the story\'s beacon': { mix: { kind: 'beacon', wing: 0 }, territory: { kind: 'open', sides: ['rogue'] } },
  };
  for (const [what, over] of Object.entries(none)) assert.equal(sector('compact', over).cruiserDue, null, what);
  for (const side of ['compact', 'hegemony']) assert.equal(leadsLast({ territory: rival(side), number: 12, you: 'bloom' }), null, `a Bloom pilot in ${side} space`);
});

test('broken by its hull or by its parts it pays the same, once, and counts in the record', () => {
  for (const design of DESIGNS) {
    const paid = ['hull', 'parts'].map((way) => {
      const { sim, c } = here(design), events = [];
      if (way === 'hull') { // a shot at its bare hull
        c.dmg.hull = 1;
        const at = hullPoint(c, new Vector3(0, 60, design === 'vigil' ? -20 : -60), new Vector3());
        sim.projectiles.spawn({ pos: at, vel: hullPoint(c, new Vector3(0, 0, design === 'vigil' ? -20 : -60), new Vector3()).sub(at).setLength(400), damage: 50, owner: 'player', life: 1, radius: 0.6 });
        for (let i = 0; i < 20 && c.alive; i++) events.push(...step(sim));
      } else for (const p of [...c.vital]) if (p.alive) events.push(...shoot(sim, p));
      assert.equal(c.alive, false, `${design} by its ${way}`);
      assert.ok(c.parts.every((p) => !p.alive));
      assert.deepEqual(sim.defeated, { [design]: 1 }, `${design} by its ${way}`);
      return events.filter((e) => e.type === 'kill').reduce((n, e) => n + (e.points ?? 0), 0);
    });
    assert.deepEqual(paid, [600, 600], design);
  }
});

test('it comes with the last wave alone, clear of every body, one at most; the wave ends when it and its ships are down', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side);
    sim.invincible = true;
    while (sim.waveIndex < sim.waveTotal - 1 || sim.phase !== 'wave') { assert.equal(sim.waveCruiser, null); sim.skipWave(); step(sim); }
    const c = sim.waveCruiser;
    assert.equal(c.design, sim.cruiserDue);
    assert.deepEqual(sim.cruisers, [c]);
    for (const b of sim.bodies) assert.ok(hullGap(c, b.pos) > b.harm);
    assert.equal(sim.callCruiser('vigil', new Vector3(1, 0, 0)), null);
    run(sim, 60, () => { for (const e of sim.enemies) if (e.alive && !e.mount) e.dmg.hull = e.dmg.hullMax = 1e-3; for (const e of [...sim.enemies]) if (!e.mount && e.alive) e.alive = false; });
    assert.ok(!sim.cleared && sim.phase === 'wave', 'with its ships gone it still stands');
    for (const p of c.vital) shoot(sim, p);
    assert.ok(!c.alive);
    run(sim, 1);
    assert.ok(sim.cleared);
  }
});

test('its wave gives up the lead and the ships a last wave adds: it is CRUISER_WAVE of the same wave of a boss sector', () => {
  for (const design of DESIGNS) {
    let its = 0, plain = 0;
    const territory = rival(CRUISER_PLANS[design].side);
    for (const s of [NAVY_FROM, 7, 12]) for (let seed = 1; seed <= 12; seed++) {
      const plan = (over) => planWaves(createRng(seed), s, null, { eliteRng: createRng(seed).fork('elites'), territory, mix: SOLO, you: null, sideRng: createRng(seed).fork('wave sides'), ...over });
      const last = waveCount(s) - 1, led = plan({ finale: true, cruiser: design })[last];
      its += count(led);
      plain += count(plan({})[last]);
      assert.ok(led.every((g) => !g.lead));
    }
    assert.ok(Math.abs(its / plain - CRUISER_WAVE[design]) < 0.08, `${design}: ${its} of ${plain}`);
  }
});

test('any part and any order stops it, and so does its hull alone; its small guns count for nothing', () => {
  for (const design of DESIGNS) {
    for (const order of [(v) => v, (v) => [...v].reverse()]) {
      const { sim, c } = here(design);
      for (const g of c.parts.filter(isSmallGun)) shoot(sim, g);
      assert.equal(c.dmg.hull, c.dmg.hullMax);
      const events = order(c.vital).flatMap((p) => { assert.ok(c.alive); return shoot(sim, p); });
      assert.equal(events.filter((e) => e.type === 'cruiserDown').length, 1);
      const pieces = run(sim, DYING + 0.1);
      assert.ok(c.apart && !pieces.some((e) => e.type === 'cruiserDown'));
      assert.ok(c.parts.every((p) => !p.alive));
    }
    const { sim, c } = here(design), keel = hullPoint(c, new Vector3(0, 0, 60), new Vector3()), under = hullPoint(c, new Vector3(0, -120, 60), new Vector3());
    for (let i = 0; i < 40 && c.alive; i++) {
      sim.projectiles.spawn({ pos: under.clone(), vel: keel.clone().sub(under).setLength(500), damage: c.dmg.hullMax / 5, owner: 'player', life: 1, radius: 0.6 });
      run(sim, 0.3);
    }
    assert.ok(!c.alive, `${design}: its hull`);
  }
});

test('each lamp covers one ship of its wave in reach, which takes less; a broken lamp bares one; your missiles it leaves alone', () => {
  const { sim, c } = here('vigil');
  const ships = Array.from({ length: 7 }, (_, i) => raider(sim, c, new Vector3(60 * (i - 4), 90, 200))), far = raider(sim, c, new Vector3(0, LAMP.reach + 200, 0));
  const hold = () => ships.forEach((e, i) => place(e, c.flight.position.clone().add(new Vector3(60 * (i - 4), 90, 200))));
  run(sim, 2, () => { hold(); place(far, c.flight.position.clone().add(new Vector3(0, LAMP.reach + 200, 0))); });
  const lit = () => ships.filter((e) => e.wardedBy !== null);
  assert.equal(lit().length, 6);
  assert.equal(new Set(lit().map((e) => e.wardedBy)).size, 6);
  assert.ok(lit().every((e) => e.wardTakes === COVER.takes));
  assert.equal(far.wardedBy, null);
  assert.match(targetLine(lit()[0], sim), /WARDED · LAMP GUN/);
  shoot(sim, c.vital[0]);
  hold();
  step(sim);
  assert.equal(lit().length, 5);
  const missile = sim.ordnance.spawn({ kind: 'missile', pos: c.flight.position.clone().add(new Vector3(0, 200, 0)), vel: new Vector3(0, 0, -1), damage: 1, owner: 'player', life: 60, radius: 1, speed: 1, turn: 0, target: null });
  const events = run(sim, 4, hold);
  assert.ok(missile.active && !events.some((e) => e.type === 'lampBurn'));
});

test('a lamp with nobody to cover burns whoever stays where they are, and one who turns off its line is missed', () => {
  const taken = (moves) => {
    const { sim, c } = here('vigil'), p = sim.player;
    for (const g of c.parts.filter(isSmallGun)) shoot(sim, g);
    sim.invincible = false;
    let hits = 0, turns = 0, t = 0;
    run(sim, 80, () => {
      t += DT;
      const across = new Vector3().crossVectors(c.flight.position, new Vector3(0, 0, 1)).normalize(); // over the line of its fire
      place(p, across.clone().multiplyScalar(moves ? 40 * Math.abs(((t * 2.4) % 2) - 1) : 0));
      if (moves) p.flight.velocity.copy(across).multiplyScalar(((t * 2.4) % 2) < 1 ? -96 : 96);
      p.dmg.hull = p.dmg.hullMax;
      p.dmg.shield = 0;
      hits += sim.hurtYou.at === sim.time && c.lamps.some((l) => l.part.id === sim.hurtYou.by);
      turns += sim.lines.length;
    });
    assert.ok(turns > 0);
    return hits;
  };
  const still = taken(false), moving = taken(true);
  assert.ok(still >= 5, `${still} on one who sits still`);
  assert.ok(moving < still / 2, `${moving} on one who moves, ${still} on one who does not`);
});

test('the Bombard\'s lane follows its mark, lies still, and its shot hits whoever is in it: out of it is out of harm', () => {
  for (const leaves of [false, true]) {
    const { sim, c } = here('bombard'), p = sim.player;
    for (const g of c.parts.filter(isSmallGun)) shoot(sim, g);
    sim.invincible = false;
    let still = null, warned = 0, early = 0, set = 0;
    const events = run(sim, SIEGE.first + 6, () => {
      place(p, new Vector3(0, leaves && still ? LANE_RADIUS + p.radius + 6 : 0, 0));
      const v = c.volley, s = v?.shells[0];
      if (v?.swings && broadsideWarning(sim)) early++;
      if (s?.state === 'laid' && !v.swings) {
        if (!still) set++;
        still ??= s.to.clone();
        assert.ok(s.to.distanceTo(still) < 1e-9, 'it lies still');
        if (broadsideWarning(sim)) warned++;
      }
    });
    const [open, away] = ['cruiserCharge', 'shellAway'].map((type) => events.filter((e) => e.type === type));
    assert.ok(open.length === 1 && set === 1 && away.length === 1);
    assert.equal(early, 0, 'nothing in the middle of the screen while it only follows');
    assert.ok(warned > 0 && (leaves || warned >= LANE_TIME / DT - 2));
    assert.equal(events.filter((e) => e.type === 'shellStrike').length, leaves ? 0 : 1);
  }
});

test('a quarter of its breech gone as it charges spoils the shot; a ram gone makes the next later; the breech gone ends them', () => {
  const { sim, c } = here('bombard'), breech = c.parts.find((p) => p.of === 'breech');
  const charging = () => run(sim, 40, () => !c.volley);
  charging();
  const events = shoot(sim, breech, breech.dmg.hullMax * GREAT_GUN.spoil * 1.1);
  assert.equal(events.filter((e) => e.type === 'shotSpoiled').length, 1);
  assert.equal(c.volley, null);
  assert.ok(c.wait > SIEGE.every - 1);
  const was = c.wait;
  shoot(sim, c.parts.find((p) => p.of === 'ram'));
  assert.ok(c.wait > was + GREAT_GUN.ram - 0.2);
  shoot(sim, breech);
  assert.ok(c.alive);
  assert.ok(!run(sim, 60).some((e) => e.type === 'cruiserCharge' || e.type === 'shellAway'));
});

test('no side of it is bare: its twin guns, and the lamps of a Vigil, that bear on one who stays near it', (t) => {
  const n = 48;
  for (const design of DESIGNS) {
    let guns = 0, bare = 0, dark = 0;
    for (let i = 0; i < n; i++) {
      const { sim, c } = here(design), y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), way = new Vector3(r * Math.cos(i * 2.39996), y, r * Math.sin(i * 2.39996)), at = new Vector3();
      const hold = () => { place(sim.player, at.copy(c.flight.position).addScaledVector(way, 300)); sim.player.flight.velocity.copy(c.flight.velocity); };
      c.wait = c.next = Infinity;
      run(sim, 14, hold);
      hold();
      const to = sim.player.flight.position;
      const sees = (p) => { const off = to.clone().sub(p.flight.position); return off.dot(p.mount.up) > p.mount.cone * off.length() && shipHit(c, p.flight.position.clone().addScaledVector(p.mount.up, p.radius), to, 0.5, 1) === null; };
      const bear = c.parts.filter((p) => isSmallGun(p) && sees(p)).length;
      guns += bear;
      bare += bear === 0;
      dark += c.lamps.length > 0 && !c.lamps.some((l) => sees(l.part));
    }
    t.diagnostic(`${design}: ${(guns / n).toFixed(2)} guns on a place, none on ${bare} of ${n}; no lamp on ${dark}`);
    assert.ok(Math.abs(guns / n - TWINS_BEAR[design]) < 0.15);
    assert.ok(bare / n < 0.1 && dark / n < 0.1);
  }
});

test('both go for your squadmates too', () => {
  for (const design of DESIGNS) {
    let mates = 0, all = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { sim, c } = here(design, { wing: 3, seed });
      const events = run(sim, 100, () => {
        place(sim.player, new Vector3(0, 0, 200));
        for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
        c.dmg.hull = c.dmg.hullMax;
        for (const p of c.parts) p.dmg.hull = p.dmg.hullMax;
      });
      for (const e of events) if (e.type === (design === 'vigil' ? 'lampTurns' : 'cruiserCharge')) { all++; mates += e.mate !== undefined; }
    }
    assert.ok(mates > 0 && mates < all, `${design}: ${mates} of ${all} for a squadmate`);
  }
});

for (const capital of [false, true]) test(`its shot hits every one of yours in the lane, once each, whoever it was for, and none of its own${capital ? ', your capital there too' : ''}`, () => {
  const { sim, c } = here('bombard', { wing: 1 }), [mate] = sim.wing, own = raider(sim, c, new Vector3(0, 0, 60)), took = [0, 0, 0];
  if (capital) sim.warpCapital(c.flight.position.clone().multiplyScalar(-4), new Quaternion(), 'meridian', { side: 'compact', arrived: true });
  for (const g of c.parts.filter(isSmallGun)) shoot(sim, g);
  sim.invincible = false;
  const events = run(sim, SIEGE.first + 8, () => {
    [sim.player, mate, own].forEach((s, i) => {
      const max = s.dmg.hullMax + s.dmg.shieldMax, has = s.dmg.hull + s.dmg.shield;
      if (c.shots > 0 && max - has > 20) took[i]++;
      s.dmg.hull = s.dmg.hullMax;
      s.dmg.shield = s.dmg.shieldMax;
      const lane = c.volley?.shells[0];
      place(s, lane && !c.volley.swings ? lane.from.clone().lerp(lane.to, 0.15 + 0.1 * i) : new Vector3(0, 40 * i, 0));
    });
  });
  assert.equal(c.shots, 1);
  assert.deepEqual(took, [1, 1, 0]);
  assert.equal(events.filter((e) => e.type === 'shellStrike').length, 1, 'you, once');
});

test('a breech broken as it charges ends that shot for whoever it was for', () => {
  const { sim, c } = here('bombard', { wing: 1 }), breech = c.parts.find((p) => p.role === 'breech');
  breech.dmg.hull = breech.dmg.hullMax * 0.2; // less left than spoils a shot
  run(sim, SIEGE.first, () => !c.volley);
  assert.ok(c.ai.marks.siege.held);
  shoot(sim, breech);
  assert.ok(!breech.alive && c.alive && !c.volley);
  assert.equal(c.ai.marks.siege.held, false, 'nobody is warned of it still');
});

test('the comms tell you of the first on you, though a squadmate had one before', () => {
  let after = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { sim } = here('vigil', { wing: 3, seed });
    const turns = run(sim, 40).filter((e) => e.type === 'lampTurns'), yours = turns.filter((e) => e.mate === undefined);
    if (!yours.length) continue;
    assert.deepEqual(yours.map((e) => e.first), yours.map((_, i) => i === 0), `seed ${seed}`);
    if (turns[0].mate !== undefined) after++;
  }
  assert.ok(after > 0, 'one of them went for a squadmate first');
});

test('far off is no refuge: the shot reaches across the sector and the Vigil comes after you', () => {
  const { sim, c } = here('bombard'), far = new Vector3(0, 0, 1000);
  sim.invincible = false;
  const events = run(sim, SIEGE.first + 8, () => { place(sim.player, far); sim.player.dmg.hull = sim.player.dmg.hullMax; });
  assert.ok(events.some((e) => e.type === 'shellStrike'));
  assert.ok(hullGap(c, far) > 900);
  const { sim: other, c: vigil } = here('vigil');
  run(other, 60, () => place(other.player, far));
  assert.ok(vigil.flight.position.distanceTo(far) < BURN.line.reach);
});

test('your own capital in its sector: neither runs into it, and the Bombard\'s shot stops at its hull', () => {
  for (const design of DESIGNS) {
    const { sim, c } = here(design), at = new Vector3(0, 0, 0).add(c.flight.position).multiplyScalar(0.45); // between you and it
    sim.warpCapital(at, new Quaternion(), design === 'vigil' ? 'bastion' : 'meridian', { side: design === 'vigil' ? 'hegemony' : 'compact', arrived: true });
    const cap = sim.capitals[0], from = design === 'vigil' ? null : c.plan.muzzle;
    assert.ok(cap, 'one of yours');
    let near = Infinity, shut = 0, through = 0;
    run(sim, 60, () => {
      cap.flight.position.copy(at);
      place(sim.player, new Vector3(0, 0, 0));
      if (c.alive && !c.arrival) near = Math.min(near, hullGap(cap, c.flight.position) - c.radius);
      const s = from && c.volley?.shells[0];
      if (!s?.from || s.state !== 'laid') return;
      const met = shipHit(cap, s.from, s.from.clone().addScaledVector(s.to.clone().sub(s.from).normalize(), SIEGE.reach), 0, 1);
      if (met === null) return;
      shut++;
      if (s.from.distanceTo(s.to) > met * SIEGE.reach + 1) through++;
    });
    assert.ok(near > 0, `${design}: ${near.toFixed(0)} off`);
    if (from) assert.ok(shut > 60 && through === 0, `${through} of ${shut}`);
  }
});

test('on the map as a boss is, and in the comms: it has come, its first charge, its end', () => {
  for (const design of DESIGNS) {
    const sim = openSpace(arena({}, {}, 3)), c = sim.callCruiser(design, new Vector3(0, 0, -1));
    const events = run(sim, 50);
    const said = (type) => events.filter((e) => e.type === type && messageFor(e, sim)).map((e) => Object.keys(messageFor(e, sim)).join());
    assert.deepEqual(said('cruiserIn'), ['news']);
    assert.deepEqual(said(design === 'vigil' ? 'lampTurns' : 'cruiserCharge'), ['news']);
    const blips = createBlips(), n = radarBlips(sim, sim.player.flight, [], blips);
    assert.ok(blips.slice(0, n).some((b) => b.shape === 'diamond'));
    assert.deepEqual(c.vital.flatMap((p) => shoot(sim, p)).filter((e) => e.type === 'cruiserDown').map((e) => messageFor(e, sim).news.text), [`THE ${design.toUpperCase()} IS BREAKING UP`]);
  }
});
