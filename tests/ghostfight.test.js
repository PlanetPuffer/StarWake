// The Ghost's dogfight (src/sim/ghostfight.js; docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §3 to §5): how it
// chases you and lets you go, how much of a fight that is, its nose guns, what its parts are worth, and how you are told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { ROLE_STATS, flightOf } from '../src/sim/ai.js';
import { shipGap } from '../src/sim/boss.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { GHOST_TEARS, GUNS, GUN_TELL, SOFT, TRIPLE, onYourTail } from '../src/sim/ghostfight.js';
import { messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { ANSWERS, chased, dogfight, fromNose, hunted, met } from './ghostkit.js';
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

test('it flies the whole round: it hunts, passes, chases, overshoots, runs, goes dark, and jumps', () => {
  const modes = new Set();
  dogfight({ each: (sim, boss) => modes.add(boss.ai.mode) });
  assert.deepEqual([...modes].sort(), ['chase', 'dark', 'fade', 'hunt', 'jump', 'landed', 'over', 'pass', 'run', 'strike']);
});

test('a chase is never over four seconds, never comes again at once, and always ends out in front of you, soft', () => {
  for (const hand of HANDS) for (const seed of SEEDS) {
    let since = Infinity, was = 'hunt', chases = 0, time = 0;
    dogfight({ hand, seed, each: (sim, { ai }) => {
      time = sim.time;
      if (ai.mode === 'chase') {
        if (was !== 'chase') {
          assert.ok(since > 4, `again after ${since.toFixed(1)} s`);
          chases++;
        }
        assert.ok(ai.t <= 4 + DT, `${ai.t.toFixed(1)} s on you`);
        since = 0;
      } else {
        if (was === 'chase') assert.ok(ai.mode === 'over' && ai.soft >= 2.4, `ends in ${ai.mode}, soft for ${ai.soft}`);
        since += DT;
      }
      was = ai.mode;
    } });
    assert.ok(chases >= Math.max(2, Math.floor(time / 30)), `${hand}, ${seed}: ${chases} chases in ${time.toFixed(0)} s`); // some fights are won before the 90 s are up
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
  for (const seed of SEEDS) dogfight({ seed, each: (sim, boss, lost, events) => {
    const { ai } = boss, shots = events.filter((e) => fromNose(boss, e)).length;
    if (ai.lay > 0) glowed += DT;
    if (shots) {
      assert.ok(!['fade', 'dark', 'strike'].includes(ai.mode), `it fired in ${ai.mode}`);
      if (!lit) {
        assert.ok(glowed >= (ai.mode === 'landed' && ai.jump.left > 0 ? TRIPLE.tell : GUN_TELL) - 2 * DT, `lit for ${glowed.toFixed(2)} s`);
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
  for (const seed of SEEDS) {
    let last = 0, boost = 100, steady = 0, firing = false;
    dogfight({ hand: 'good', seed, each: (sim, { ai, flight }) => {
      if (ai.dodge !== last) {
        slips++;
        assert.ok(steady <= DT && !firing);
        assert.ok(boost - flight.boost > 39, `it paid ${(boost - flight.boost).toFixed(0)}`);
        last = ai.dodge;
      }
      assert.ok(flight.boost >= 0);
      [boost, steady, firing] = [flight.boost, ai.steady, ai.lay > 0 || ai.burst > 0];
    } });
  }
  assert.ok(slips >= 3 * SEEDS.length, `${slips} slips`);
  const { sim, boss } = met({}), dodges = (burst) => {
    const was = boss.ai.dodge;
    Object.assign(boss.ai, { mode: 'run', t: 0, runs: 9, veil: 9, lay: 0, burst, steady: 0 });
    Object.assign(boss.flying.dodge, { left: 0.9, n: boss.flying.dodge.n + 1 });
    boss.flight.boost = 100;
    sim.step(DT, controls(sim));
    return boss.ai.dodge !== was;
  };
  sim.step(DT, controls(sim));
  assert.deepEqual([dodges(0), dodges(5)], [true, false]);
  shoot(sim, boss, 100);
  for (let i = 0; i < 20 && boss.ai.steady === 0; i++) sim.step(DT, controls(sim));
  assert.ok(boss.ai.steady > 2.5, 'hit hard, it flies on as it was for a while');
  assert.ok(boss.ai.struck > 0, 'though it was a part that was hit');
});

test('it turns hard onto you when you are well off its nose, bought with its boost', () => {
  const { sim, boss } = met({}), { ai, flight } = boss, f = sim.player.flight;
  sim.step(DT, controls(sim));
  Object.assign(ai, { mode: 'hunt', t: 0, flipRest: 0, veil: 99, gun: 99, steady: 0 });
  Object.assign(flight, { boost: 100 });
  const side = new Vector3(1, 0, 0).applyQuaternion(flight.quaternion), off = () => forwardOf(flight.quaternion, new Vector3()).angleTo(f.position.clone().sub(flight.position));
  f.position.copy(flight.position).addScaledVector(side, 300);
  f.velocity.set(0, 0, 0);
  const was = off();
  sim.step(DT, controls(sim, { throttle: -1 }));
  assert.ok(ai.flip > 0 && flight.boost < 66, 'it paid for it');
  assert.ok(Math.abs(flightOf(boss).yawRate / ROLE_STATS.ghost.flight.yawRate - 3) < 1e-9);
  for (let t = 0; t < 0.6; t += DT) sim.step(DT, controls(sim, { throttle: -1 }));
  assert.ok(was - off() > 0.9, `it came round ${(was - off()).toFixed(2)} in 0.6 s`);
});

test("its guns swing after you no faster than they may, and never far off its nose", () => { // why turning hard works
  let shots = 0, last = null;
  for (const seed of SEEDS) dogfight({ seed, each: (sim, boss, lost, events) => {
    const { ai, flight } = boss, nose = forwardOf(flight.quaternion, new Vector3());
    if (last && ai.burst > 0 && last.burst > 0) assert.ok(ai.point.angleTo(last.point) <= GUNS.swing * DT + 1e-6);
    for (const e of events) if (fromNose(boss, e)) {
      shots++;
      assert.ok(nose.angleTo(e.dir) < GUNS.cone + 0.07, `${nose.angleTo(e.dir).toFixed(2)} off its nose`); // it turns on a step after they are aimed
    }
    last = { burst: ai.burst, point: ai.point.clone() };
  } });
  assert.ok(shots > 100);
  assert.ok(GUNS.swing <= 0.7 && GUNS.cone <= 0.16);
});

test('while it is soft its hull hardens a third less: heavy fire wears it 1.5 times as fast', () => {
  let soft = false, turns = 0;
  assert.equal(SOFT.times, 1.5);
  dogfight({ seconds: 40, each: (sim, { ai, dmg }) => {
    const times = soft && ai.soft > 0 ? SOFT.times : 1;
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

test('it is soft after it passes you, as after an overshoot', () => {
  let passes = 0, was = '';
  for (const seed of SEEDS) dogfight({ seed, each: (sim, { ai }) => {
    if (ai.mode === 'pass' && was !== 'pass') {
      passes++;
      assert.ok(ai.soft > 1.9);
    }
    was = ai.mode;
  } });
  assert.ok(passes >= SEEDS.length);
});

test('under 30% it turns harder, and hunts again at once after a pass', () => {
  const { sim, boss } = met({});
  sim.step(DT, controls(sim));
  Object.assign(boss.ai, { mode: 'hunt', flip: 0, lay: 0, burst: 0 });
  boss.phase = 3;
  assert.ok(Math.abs(flightOf(boss).yawRate / ROLE_STATS.ghost.flight.yawRate - 1.12) < 1e-9);
  const after = (phase) => {
    Object.assign(boss.ai, { mode: 'pass', t: 1.2, snaps: false });
    boss.phase = boss.ai.phase = phase;
    sim.step(DT, controls(sim));
    return boss.ai.mode;
  };
  assert.deepEqual([1, 2, 3].map(after), ['run', 'run', 'hunt']);
});

test('no two of its fights are alike, and the same one is always the same', () => {
  const flown = (seed) => { const to = []; dogfight({ seed, seconds: 40, each: (sim, { ai, t }) => to.push(ai.mode) }); return to.join(); };
  assert.equal(flown(1), flown(1));
  assert.notEqual(flown(1), flown(2));
  const first = (seed) => { const { sim, boss } = met({ seed }); sim.step(DT, controls(sim)); return boss.ai.veil; };
  assert.ok(new Set(SEEDS.map(first)).size === SEEDS.length, 'it draws its own times');
});

test('behind you on your tail, and only then, its arrow blinks and the comms say so: what to do the first time, and no oftener than every 20 s', () => {
  const said = [];
  let blinks = 0, ahead = 0, sim = null;
  for (const seed of SEEDS) ({ sim } = dogfight({ seed, each: (s, boss, lost, events) => {
    const f = s.player.flight, behind = forwardOf(f.quaternion, new Vector3()).dot(boss.flight.position.clone().sub(f.position)) < 0;
    if (boss.ai.mode !== 'chase') assert.ok(!onYourTail(boss));
    if (onYourTail(boss)) {
      blinks++;
      ahead += !behind;
    }
    for (const e of events) if (e.type === 'ghost' && e.what === 'chase') {
      assert.ok(behind, 'said once it is there');
      said.push({ seed, at: s.time, e });
    }
  } }));
  assert.ok(blinks > 0 && ahead < 0.02 * blinks, `${ahead} of ${blinks} steps ahead of you`);
  assert.ok(said.length >= 2 * SEEDS.length);
  said.forEach(({ seed, at, e }, i) => {
    const words = messageFor(e, sim), before = said[i - 1]?.seed === seed ? said[i - 1] : null;
    assert.deepEqual(Object.keys(words), ['news'], 'in the comms alone');
    assert.equal(words.news.text, before ? 'ON YOUR SIX' : 'ON YOUR SIX · TURN HARD, SLOW DOWN OR BOOST');
    if (before) assert.ok(at - before.at >= 20);
  });
});

/** A Ghost and you, seen through the game's own HUD: `draw()` a frame of it into `root`. */
async function onScreen() {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {};
  Object.assign(globalThis.window, { innerWidth: 1280, innerHeight: 720 });
  const { createHud } = await import('../src/ui/hud.js');
  const root = document.createElement('div'), hud = createHud(root), { sim, boss } = met({}), f = sim.player.flight;
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) }, camera = new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6);
  const draw = () => {
    camera.position.copy(f.position);
    camera.quaternion.copy(f.quaternion);
    camera.updateMatrixWorld(true);
    hud.update(sim, view, camera, 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [], tell: null, seconds: 0 });
  };
  sim.step(DT, controls(sim));
  return { sim, boss, root, draw };
}

test('as it gathers to jump its arrow points to where it will come out, blinking, and not to where it is', async () => {
  const { sim, boss, root, draw } = await onScreen(), f = sim.player.flight, { ai } = boss, right = rightOf(f.quaternion, new Vector3()), astern = forwardOf(f.quaternion, new Vector3()).multiplyScalar(-40).add(f.position);
  boss.flight.position.copy(astern).addScaledVector(right, -200);
  Object.assign(ai, { mode: 'jump', t: 0.1 });
  ai.jump.at.copy(astern).addScaledVector(right, 200);
  const leans = () => { draw(); const [a] = root.querySelectorAll('.arrow-boss'); return [Number(/translate\(([-\d.]+)/.exec(a.getAttribute('transform'))[1]), a.classList.contains('arrow-tail')]; };
  const [x, blinks] = leans();
  ai.mode = 'hunt';
  assert.ok(blinks && x > leans()[0] + 300, 'over to the other side');
});

test('its arrow at the edge of the screen is drawn blinking', async () => {
  const { sim, boss, root, draw } = await onScreen(), f = sim.player.flight, blinking = () => { draw(); return root.querySelectorAll('.arrow-tail').length; };
  boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), -100);
  assert.equal(blinking(), 0);
  boss.ai.mode = 'chase';
  boss.ai.tail.on = true;
  assert.equal(blinking(), 1);
});

test('in the dark it has no arrow, its name is dimmed, and a pulse is one dashed ring where it found it, standing still', async () => {
  const { sim, boss, root, draw } = await onScreen(), f = sim.player.flight, ahead = (d) => boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), d);
  const shown = (name) => root.querySelectorAll(name).filter((e) => e.style.display !== 'none'), rings = () => shown('.scan-mark').map((e) => [e.classList.contains('hidden'), e.getAttribute('cx')]);
  sim.scan = 10;
  ahead(200);
  draw();
  assert.deepEqual(rings().map(([dashed]) => dashed), [false], 'in sight, a scan rings it as any ship');
  boss.hidden = true;
  draw();
  assert.deepEqual(rings(), []);
  assert.equal(root.querySelectorAll('.boss-name.veiled').length, 1);
  Object.assign(boss.ai.scanned, { at: sim.time });
  boss.ai.scanned.pos.copy(boss.flight.position);
  draw();
  const [[dashed, x]] = rings();
  assert.equal(dashed, true);
  boss.flight.position.x += 60;
  draw();
  assert.equal(rings()[0][1], x);
  ahead(-200);
  const arrows = shown('.arrow').length;
  draw();
  assert.equal(shown('.arrow').length, arrows, 'no arrow, even as a scan runs');
});

test('unseen, or dead, it neither chases you nor fires at you, and nothing is said', () => {
  for (const gone of ['cloaked', 'dead']) for (const seed of [1, 2, 3, 4]) {
    const { sim, boss } = met({ seed });
    for (let t = 0; t < 60; t += DT) {
      if (t > 3 && gone === 'cloaked') Object.defineProperty(sim.player, 'cloaked', { configurable: true, get: () => true, set() {} });
      if (t > 3 && gone === 'dead') sim.player.alive = false;
      sim.step(DT, controls(sim));
      const events = sim.drainEvents();
      if (t < 4) continue;
      assert.notEqual(boss.ai.mode, 'chase', gone);
      assert.ok(!events.some((e) => (e.type === 'shot' && e.id === boss.id) || (e.type === 'ghost' && e.what !== 'fade') || e.type === 'missile'), gone);
    }
  }
});

/** Fights with a wing, you flying straight on: `each(sim, boss, events)` every step. */
function withWing(seeds, each) {
  for (const seed of seeds) {
    const sim = bossSim({ boss: 'ghost', seed });
    for (let t = 0; t < 90 && sim.boss?.alive; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      for (const s of [sim.player, ...sim.wing]) s.dmg.hull = s.dmg.hullMax;
      if (sim.boss) each(sim, sim.boss, sim.drainEvents());
    }
  }
}

test('with a squadron it goes for a wingman now and then: named in the comms, your arrow still, and your own chase no later for it', () => {
  let mates = 0, yours = 0, was = null;
  withWing([1, 2, 3, 4, 5, 6], (sim, boss, events) => {
    const { ai } = boss, on = ai.marks?.chase?.on ?? null;
    for (const e of events) if (e.type === 'ghost' && e.what === 'chase') {
      if (e.mate === undefined) yours++;
      else {
        mates++;
        assert.equal(e.mate, on.id);
        assert.match(messageFor(e, sim).news.text, /^GHOST ON /);
      }
    }
    if (on) assert.ok(!onYourTail(boss));
    if (was?.mode === 'chase' && ai.mode === 'over') {
      assert.equal(on, was.on, 'it overshoots whom it chased');
      if (on?.alive) assert.ok(ai.tail.rest <= 1.01, `the next in ${ai.tail.rest.toFixed(1)} s`);
      else if (!on) assert.ok(ai.tail.rest > 2);
    }
    if (was?.mode === 'over' && ai.mode === 'run') assert.equal(on, null, 'and whom the next is for is drawn afresh');
    was = { mode: ai.mode, on };
  });
  assert.ok(mates >= 2 && yours >= 2, `${mates} at a wingman, ${yours} at you`);
});

test('the wingman it is on shot down, it lets them be: its burst does not come round to you', () => {
  let lost = 0, seen = null, at = 0;
  withWing([1, 2, 3, 4, 5, 6], (sim, boss, events) => {
    const { ai } = boss, on = ai.marks?.chase?.on ?? null;
    if (seen === sim && sim.time - at < 0.7) assert.ok(!events.some((e) => e.type === 'shot' && e.id === boss.id), 'it fires on');
    if (!(on?.alive && ai.mode === 'chase' && ai.lay > 0 && ai.lay < 0.4)) return;
    on.alive = false;
    [seen, at] = [sim, sim.time];
    lost++;
  });
  assert.ok(lost >= 1, `${lost} lost`);
});
