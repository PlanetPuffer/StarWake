// The Ghost's dogfight (src/sim/ghostfight.js; docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §3 to §5): how it
// chases you and lets you go, how much of a fight that is, its nose guns, what its parts are worth, and how you are told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS, flightOf } from '../src/sim/ai.js';
import { shipGap } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { CHASE, GHOST_TEARS, GUNS, GUN_TELL, onYourTail } from '../src/sim/ghostfight.js';
import { messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { ANSWERS, chased, dogfight, hunted, met } from './ghostkit.js';
import { DT, controls } from './simkit.js';

const SEEDS = [1, 2, 3, 4, 5, 6], HANDS = ['average', 'good'], WEAPONS = ['pulse', 'massdriver', 'scatter', 'beamcarbine', 'seeker'];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const NOSE = (boss) => boss.parts.find((p) => p.role === 'nose'), ENGINES = (boss) => boss.parts.filter((p) => p.role === 'drive');
/** One of your shots, of `damage`, into its nose from ahead of it. */
const shoot = (sim, boss, damage) => {
  const away = forwardOf(boss.flight.quaternion, new Vector3());
  sim.projectiles.spawn({ pos: NOSE(boss).flight.position.clone().addScaledVector(away, 12), vel: away.multiplyScalar(-400).add(boss.flight.velocity), damage, owner: 'player', life: 1, radius: 0.6 });
};
const down = (part) => { part.dmg.hull = 0; part.alive = false; };

test('it flies the whole round: it hunts, passes, chases, overshoots, runs, and goes dark', () => {
  const modes = new Set();
  dogfight({ each: (sim, boss) => modes.add(boss.ai.mode) });
  assert.deepEqual([...modes].sort(), ['chase', 'dark', 'fade', 'hunt', 'over', 'pass', 'run', 'strike']);
});

test('a chase is never over four seconds, never comes again at once, and always ends out in front of you, soft', () => {
  for (const hand of HANDS) for (const seed of SEEDS) {
    let since = Infinity, was = 'hunt', chases = 0;
    dogfight({ hand, seed, each: (sim, { ai }) => {
      if (ai.mode === 'chase') {
        if (was !== 'chase') {
          assert.ok(since > 4, `again after ${since.toFixed(1)} s`);
          chases++;
        }
        assert.ok(ai.t <= CHASE.most + DT, `${ai.t.toFixed(1)} s on you`);
        since = 0;
      } else {
        if (was === 'chase') assert.ok(ai.mode === 'over' && ai.soft >= 2.4, `ends in ${ai.mode}, soft for ${ai.soft}`);
        since += DT;
      }
      was = ai.mode;
    } });
    assert.ok(chases >= 3, `${hand}, ${seed}: ${chases} chases in 90 s`);
  }
});

test('turning hard, slowing down and boosting each shake it, and doing nothing is survived and pays with a shot', () => { // the spec's §4
  const flown = Object.fromEntries(Object.keys(ANSWERS).map((a) => [a, SEEDS.map((seed) => chased(a, seed))]));
  const of = (a, k) => mean(flown[a].map((r) => r[k]));
  const lasts = { nothing: 4, weave: 2.6, 'turn to face it': 1.2, 'turn round and round': 2.6, 'cut the throttle': 1.1, brake: 0.9, boost: 2.2, 'boost and turn': 1.9, 'cut and turn': 1 };
  for (const [a, rs] of Object.entries(flown)) {
    for (const r of rs) assert.ok(r.lasts !== null && r.soft && r.sights > 0.5, `${a}: it lasted ${r.lasts}, and was in your sights for ${r.sights.toFixed(1)}`);
    assert.ok(Math.abs(of(a, 'lasts') / lasts[a] - 1) < 0.25, `${a}: ${of(a, 'lasts').toFixed(1)} s`);
    if (a !== 'nothing') assert.ok(of(a, 'lasts') < 0.75 * of('nothing', 'lasts') && of(a, 'lose') < 0.75 * of('nothing', 'lose'), `${a} is worth doing`);
  }
  for (const a of ['turn to face it', 'cut the throttle', 'brake', 'boost and turn', 'cut and turn']) assert.equal(of(a, 'lose'), 0, a);
  assert.ok(of('nothing', 'lose') < 130, `doing nothing costs ${of('nothing', 'lose').toFixed(0)}`);
});

test('you are chased for 10 to 15% of a fight, by any gun near enough, in average hands and in good', () => { // the owner's
  for (const hand of HANDS) {
    const by = WEAPONS.map((gun) => {
      let all = 0, on = 0;
      for (const seed of SEEDS) dogfight({ gun, hand, seed, each: (sim, boss) => { all++; on += hunted(sim, boss); } });
      return on / all;
    });
    const says = `${hand}: ${WEAPONS.map((gun, i) => `${gun} ${(100 * by[i]).toFixed(0)}%`).join(', ')}, all ${(100 * mean(by)).toFixed(1)}%`;
    assert.ok(mean(by) >= 0.1 && mean(by) <= 0.15, says);
    for (const share of by) assert.ok(share > 0.05 && share < 0.25, says);
  }
});

test('it does not ram: whoever fights it is not touched, nor whoever flies straight on', () => {
  let touches = 0, minutes = 0;
  const tell = (sim, boss) => { minutes += DT / 60; touches += !boss.ai.kick && shipGap(boss, sim.player.flight.position, 1) < 2.9; };
  for (const hand of HANDS) for (const seed of SEEDS) dogfight({ hand, seed, each: tell });
  for (const seed of SEEDS) {
    const { sim, boss } = met({ seed });
    for (let t = 0; t < 60; t += DT) {
      sim.step(DT, controls(sim, { throttle: 1 }));
      tell(sim, boss);
    }
  }
  assert.equal(touches, 0, `in ${minutes.toFixed(0)} minutes`);
});

test('its nose guns glow before every burst, and nothing fires as it fades, in the dark or as it comes out', () => {
  let glowed = 0, lit = false, bursts = 0;
  for (const seed of SEEDS) dogfight({ seed, each: (sim, boss) => {
    const { ai } = boss, shots = sim.drainEvents().filter((e) => e.type === 'shot' && e.id === boss.id).length;
    if (ai.lay > 0) glowed += DT;
    if (shots) {
      assert.ok(!['fade', 'dark', 'strike'].includes(ai.mode), `it fired in ${ai.mode}`);
      if (!lit) {
        assert.ok(glowed >= GUN_TELL - 2 * DT, `lit for ${glowed.toFixed(2)} s`);
        bursts++;
      }
      lit = true;
    }
    if (ai.lay <= 0 && ai.burst <= 0) [glowed, lit] = [0, false];
  } });
  assert.ok(bursts > 2 * SEEDS.length, `${bursts} bursts`);
});

/** The shots of one burst at you, who hold still ahead of it; `hurt(boss)` first. */
function burst(hurt = () => {}) {
  const { sim, boss } = met({}), f = sim.player.flight, { ai } = boss, shots = [];
  hurt(boss);
  Object.assign(ai, { veil: 99, gun: 0 });
  for (let t = 0; t < 3 && !(shots.length > 0 && ai.burst <= 0); t += DT) {
    f.position.copy(boss.flight.position).addScaledVector(forwardOf(boss.flight.quaternion, new Vector3()), 250);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
    shots.push(...sim.drainEvents().filter((e) => e.type === 'shot' && e.id === boss.id));
  }
  return shots;
}

test('its nose guns shot off, every other shot of a burst is missing', () => {
  assert.equal(burst().length, GUNS.shots[0]);
  assert.equal(burst((boss) => down(NOSE(boss))).length, GUNS.shots[0] / 2);
});

test('each engine lost takes 13% of its speed, its boost and its turn, and with none it has no hard turn', () => {
  const { sim, boss } = met({}), base = ROLE_STATS.ghost.flight, keys = ['maxSpeed', 'boostSpeed', 'pitchRate', 'yawRate'];
  sim.step(DT, controls(sim));
  Object.assign(boss.ai, { mode: 'hunt', flip: 0, lay: 0, burst: 0 });
  for (let lost = 0; lost <= 3; lost++) {
    if (lost > 0) down(ENGINES(boss)[lost - 1]);
    const now = flightOf(boss);
    for (const k of keys) assert.ok(Math.abs(now[k] / base[k] - (1 - 0.13 * lost)) < 1e-9, `${k} with ${lost} lost`);
  }
  assert.equal(base.maxSpeed, 68, "its role's own numbers are left alone");
  let turned = 0;
  dogfight({ each: (s, b) => { for (const e of ENGINES(b)) e.alive = false; turned += b.ai.flip > 0; } });
  assert.equal(turned, 0);
});

test('each part shot off tears its share off the hull, and guards nothing', () => {
  const { sim, boss } = met({}), part = NOSE(boss);
  let was = 0;
  boss.dmg.shield = 0;
  part.dmg.hull = 0.1;
  for (let i = 0; i < 40 && part.alive; i++) {
    shoot(sim, boss, 5);
    was = boss.dmg.hull;
    sim.step(DT, controls(sim));
  }
  assert.ok(!part.alive);
  assert.ok(Math.abs((was - boss.dmg.hull) / boss.dmg.hullMax - GHOST_TEARS) < 0.01, `${((100 * (was - boss.dmg.hull)) / boss.dmg.hullMax).toFixed(1)}% torn`);
});

test('it slips out of your line of fire, bought with its boost, but not in a burst nor just after a hard hit', () => {
  let slips = 0;
  dogfight({ hand: 'good', each: (sim, { ai, flight }) => {
    if (ai.slip > 0.89) {
      slips++;
      assert.ok(ai.steady <= 0 && ai.burst <= 0 && ai.lay <= 0);
    }
    assert.ok(flight.boost >= 0);
  } });
  assert.ok(slips >= 3, `${slips} slips`);
  const { sim, boss } = met({});
  sim.step(DT, controls(sim));
  shoot(sim, boss, 100);
  for (let i = 0; i < 20 && boss.ai.steady === 0; i++) sim.step(DT, controls(sim));
  assert.ok(boss.ai.steady > 2.5, 'hit hard, it flies on as it was for a while');
  assert.ok(boss.ai.struck > 0);
});

test('while it is soft its hull hardens nearly half as much', () => {
  let soft = false, turns = 0;
  dogfight({ seconds: 40, each: (sim, { ai, dmg }) => {
    const times = soft && ai.soft > 0 ? 1.8 : 1;
    if ((soft && ai.soft > 0) !== (ai.soft > 0)) { // it starts to be soft within a step, and is from the next
      soft = ai.soft > 0;
      turns++;
      return;
    }
    soft = ai.soft > 0;
    assert.ok(Math.abs(dmg.staying.knee / ROLE_STATS.ghost.knee - times) < 1e-9 && Math.abs(dmg.staying.free / ROLE_STATS.ghost.free - times) < 1e-9);
  } });
  assert.ok(turns >= 2);
});

test('no two of its fights are alike, and the same one is always the same', () => {
  const flown = (seed) => { const to = []; dogfight({ seed, seconds: 40, each: (sim, { ai, t }) => to.push(ai.mode) }); return to.join(); };
  assert.equal(flown(1), flown(1));
  assert.notEqual(flown(1), flown(2));
});

test('on your tail, its arrow blinks and the comms say so: what to do the first time, and no oftener than every 20 s', () => {
  const said = [];
  let blinks = 0, chases = 0;
  const { sim } = dogfight({ seconds: 90, each: (s, boss) => {
    assert.equal(onYourTail(boss), boss.ai.mode === 'chase');
    blinks += onYourTail(boss);
    chases += boss.ai.mode === 'chase' && boss.ai.t === 0;
    for (const e of s.drainEvents()) if (e.type === 'ghost') said.push({ at: s.time, e });
  } });
  assert.ok(blinks > 0 && said.length >= 2 && said.length < chases + 1);
  said.forEach(({ at, e }, i) => {
    const words = messageFor(e, sim);
    assert.deepEqual(Object.keys(words), ['news'], 'in the comms alone');
    assert.equal(words.news.text, i === 0 ? 'ON YOUR SIX · TURN HARD, SLOW DOWN OR BOOST' : 'ON YOUR SIX');
    if (i > 0) assert.ok(at - said[i - 1].at >= 20);
  });
});

test('with a squadron it goes for a wingman now and then: named in the comms, and your arrow does not blink', () => {
  let mates = 0, yours = 0;
  for (const seed of [1, 2, 3, 4]) {
    const sim = bossSim({ boss: 'ghost', seed });
    for (let t = 0; t < 90 && sim.boss?.alive; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      const boss = sim.boss, on = boss?.ai.marks?.chase?.on;
      for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
      for (const e of sim.drainEvents()) if (e.type === 'ghost') {
        if (e.mate === undefined) yours++;
        else {
          mates++;
          assert.equal(e.mate, on.id);
          assert.match(messageFor(e, sim).news.text, /^GHOST ON /);
        }
      }
      if (boss && on) assert.ok(!onYourTail(boss));
    }
  }
  assert.ok(mates >= 1 && yours >= 1, `${mates} at a wingman, ${yours} at you`);
});
