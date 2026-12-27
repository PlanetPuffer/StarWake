// One warden (src/sim/warden.js) fought alone on real surfaces, for any change to its hull, its plough, its turning or its guns.
//
//   node tests/tools/wardenfight.mjs [--how chase,round,over] [--guns pulse,scatter] [--second seeker] [--hands average,good] [--sector 8] [--seeds 8] [--biomes desert,ice]
//     how long a scripted hand takes over it (surfacekit.js's, taking nobody else): `chase` flies straight at it, `round` goes about
//     it and `over` over it till the plough is off them, then fires, and again as it comes round; the middle seconds from the
//     first shot to its fall, those the trigger was held, what it landed on them, and how many fell in two minutes
//   node tests/tools/wardenfight.mjs --shots [--role gunboat]
//     the share of its bolts that land on somebody 100 to 420 off who flies straight across, and who turns from side to side
//   any of them with --try hull=100,shield=20,turn=0.4,spread=1.5,boltSpeed=340   other numbers for it, to weigh before they are set
//   node tests/tools/wardenfight.mjs --wing [--role gunboat] [--seeds 12]    what a beacon's wing of two does to it in the 40 s it stays, you 500 off and silent
import { Vector3 } from 'three';
import { ROLE_STATS } from '../../src/sim/ai.js';
import { forwardOf } from '../../src/sim/flight.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { DUEL_HANDS } from '../duelkit.js';
import { shooter } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { clearOfGround } from '../surfacekit.js';
import { flyOn, put, wardenSim } from '../wardenkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : args[i + 1]; }, list = (name, or) => opt(name, or).split(',');
const seeds = +opt('seeds', 8), number = +opt('sector', 8), biomes = list('biomes', 'desert,ice,rocky,lava');
const tries = Object.fromEntries(list('try', '').filter(Boolean).map((t) => t.split('=')).map(([k, v]) => [k, +v])), stats = ROLE_STATS.warden;
for (const [k, v] of Object.entries(tries)) if (k === 'turn') stats.flight.yawRate = stats.flight.pitchRate = v; else stats[k] = v;
const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1], UP = new Vector3(0, 1, 0), LONG = 120, OFF = 1.7, AGAIN = 0.85, WIDE = 70, SLOW = 200, NEAR = 60; // they go on round till so far off its nose (radians), and again from this; so wide of it; braking to turn in this near; and boosting till this near

/** `count` wardens, each on a surface of its own, over `biomes` in turn. */
function* wardens(count, over) {
  const next = {};
  for (let i = 0; i < count; i++) {
    const biome = biomes[i % biomes.length], one = wardenSim({ biome, number, seed: next[biome] ?? 1, ...over });
    next[biome] = one.seed + 1;
    yield { biome, ...one };
  }
}

/** The controls of a hand that takes nobody but `one`, `how` it comes at it. */
function pilot(one, hands, seed, how) {
  const shoots = shooter(DUEL_HANDS[hands], seed, { hunts: true, takes: (e) => e === one }), nose = new Vector3(), out = new Vector3(), way = new Vector3();
  let going = how !== 'chase', turn = 0;
  return (sim) => {
    const c = shoots(sim), f = sim.player.flight, p = one.flight.position, off = out.copy(f.position).sub(p), d = off.length(), angle = off.angleTo(forwardOf(one.flight.quaternion, nose));
    if (how !== 'chase') going = d < 420 && (going ? angle < OFF : angle < AGAIN);
    way.copy(c.aimDir);
    if (going) { // by its beam at 110 off, the way they are going already; or over it and on
      const flat = off.setY(0).normalize();
      if (!turn) turn = Math.sign(flat.x * f.velocity.z - flat.z * f.velocity.x) || 1;
      if (how === 'round') way.copy(p).addScaledVector(flat.applyAxisAngle(UP, -turn * 1.5), WIDE).setY(p.y + 25).sub(f.position).normalize();
      else way.copy(p).addScaledVector(flat, d < NEAR ? -160 : -20).setY(p.y + 60).sub(f.position).normalize();
    } else turn = 0;
    const low = clearOfGround(sim, way);
    return controls(sim, { ...c, aimDir: way.clone(), aimUp: UP, throttle: going ? 1 : c.throttle, brake: !going && d < SLOW, fire: c.fire && !going, secondary: c.secondary && !going, boost: going && low > 20 && d > NEAR });
  };
}

function duel({ how, gun, second, hands }) {
  const took = [], held = [], hurt = [];
  let left = 0;
  const level = DUEL_HANDS[hands].level, item = (id) => ({ id, level });
  for (const { sim, one, seed } of wardens(seeds, { hands, loadout: mergeLoadout({ primary: item(gun), secondaries: second === 'none' ? [] : [item(second)], shield: item('standard'), modules: [] }) })) {
    const out = one.flight.position.clone().sub(new Vector3(one.ai.site.x, 0, one.ai.site.z)).setY(0).normalize(), from = one.flight.position.clone().addScaledVector(out, 480);
    put(sim, from.setY(Math.max(from.y, sim.terrain.surfaceAt(from.x, from.z)) + 50), out.clone().multiplyScalar(-50));
    sim.invincible = false;
    const flies = pilot(one, hands, seed, how), d = sim.player.dmg;
    let first = null, trigger = 0, taken = 0;
    const from_ = sim.time;
    while (one.alive && sim.time < from_ + LONG) {
      sim.spawnTimer = 1e9;
      const c = flies(sim);
      sim.step(DT, c);
      sim.drainEvents();
      taken += d.hullMax - d.hull + d.shieldMax - d.shield;
      [d.hull, d.shield] = [d.hullMax, d.shieldMax];
      if (!sim.player.alive) { sim.player.alive = true; sim.player.flight.position.y += 80; }
      if (c.fire && one.ai.up) { first ??= sim.time; trigger += DT; }
    }
    if (one.alive) left++;
    took.push(sim.time - (first ?? from_)); held.push(trigger); hurt.push(taken);
  }
  console.log(`${how.padEnd(6)} ${gun.padEnd(9)} ${second.padEnd(8)} ${hands.padEnd(8)} fell in ${median(took).toFixed(1)} s (${Math.min(...took).toFixed(0)} to ${Math.max(...took).toFixed(0)}), trigger held ${median(held).toFixed(1)} s, landed ${median(hurt).toFixed(0)}, ${seeds - left} of ${seeds} fell`);
}

/** The share of `role`'s bolts that land on somebody `r` off, passing it at 60 a second, `weave`: turned at 1.2 radians a second, one way and then the other. */
function shots(role, r, weave) {
  let fired = 0, hits = 0;
  for (const { sim, one } of wardens(4, {})) {
    const by = role === 'warden' ? one : sim.spawnEnemy(role, one.flight.position.clone().add(new Vector3(0, 30, 0)));
    if (by !== one) one.alive = false;
    sim.invincible = false;
    const c = by.flight.position.clone(), d = sim.player.dmg, high = () => c.y + 35;
    for (const from of [0, 2.1, 4.2]) {
      const across = new Vector3(-Math.sin(from), 0, Math.cos(from)), at = c.clone().addScaledVector(new Vector3(Math.cos(from), 0, Math.sin(from)), r).addScaledVector(across, -210);
      let a = 0;
      flyOn(sim, 7, (t) => {
        if (weave) a = 0.6 * Math.cos((Math.PI * 2 * t) / 2); // (a heading that swings 0.6 to a side in two seconds)
        const vel = across.clone().applyAxisAngle(UP, a).multiplyScalar(60);
        at.addScaledVector(vel, DT);
        at.y = Math.max(high(), sim.terrain.surfaceAt(at.x, at.z) + 25);
        if (by !== one) { by.flight.position.copy(c).setY(c.y + 30); by.flight.velocity.set(0, 0, 0); }
        return { at, vel };
      }, (events) => {
        [d.hull, d.shield] = [d.hullMax, d.shieldMax];
        for (const e of events) { if (e.type === 'shot' && e.id === by.id) fired++; if (e.type === 'hit' && e.targetId === sim.player.id) hits++; }
      });
    }
  }
  return `${((100 * hits) / fired || 0).toFixed(0)}% of ${fired}`;
}

if (args.includes('--shots')) {
  for (const r of [100, 200, 300, 420]) console.log(`${opt('role', 'warden')} ${r} off: straight ${shots(opt('role', 'warden'), r, false)}, turning ${shots(opt('role', 'warden'), r, true)}`);
} else if (args.includes('--wing')) {
  const role = opt('role', 'warden'), times = [];
  let lost = 0, worn = 0;
  for (const { sim, one } of wardens(seeds, { wing: true })) {
    const p = one.flight.position.clone(), a = Math.atan2(one.ai.post.z - one.ai.site.z, one.ai.post.x - one.ai.site.x), at = new Vector3(p.x + Math.cos(a) * 500, p.y + 120, p.z + Math.sin(a) * 500);
    const foe = role === 'warden' ? one : sim.spawnEnemy(role, p.clone().setY(p.y + 60)), wing = [...sim.wing], from = sim.time;
    if (foe !== one) one.alive = false;
    wing.forEach((w, i) => w.flight.position.copy(at).add(new Vector3(0, 0, 80 * i)));
    let fell = null, least = Infinity;
    const whole = foe.dmg.hull + foe.dmg.shield;
    flyOn(sim, 39, () => ({ at, vel: new Vector3(), look: p }), () => { least = Math.min(least, foe.alive ? foe.dmg.hull + foe.dmg.shield : 0); if (!foe.alive) fell ??= sim.time - from; });
    worn += (1 - least / whole) / seeds;
    if (fell !== null) times.push(fell);
    lost += wing.filter((w) => !w.alive && w.dmg.hull <= 0).length;
  }
  console.log(`a wing of two on a ${role}: ${times.length} of ${seeds} fell, in ${times.map((t) => t.toFixed(0)).sort((x, y) => x - y).join(', ')} s; worn down by ${(100 * worn).toFixed(0)}% at the most, ${lost} wingmen lost`);
} else for (const hands of list('hands', 'average')) for (const second of list('second', 'none')) for (const gun of list('guns', 'pulse')) for (const how of list('how', 'chase,round,over')) duel({ how, gun, second, hands });
