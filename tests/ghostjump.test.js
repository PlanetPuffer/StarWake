// The Ghost's phase jumps (src/sim/ghostfight.js JUMP, and TRIPLE for its three running): when it makes one, how it is broken or kept from it, where it lands
// and what it costs it, and that it is the player's own Phase blink.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { GUNS, GUN_TELL, HOT, JUMP, TRIPLE, justJumped } from '../src/sim/ghostfight.js';
import { messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { dogfight, fromNose, met } from './ghostkit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const _v = new Vector3();
const FULL = JUMP.share / 6;
const down = (part) => { part.dmg.hull = 0; part.alive = false; };
/** A shot of `share` of its hull into its middle, from right over it. */
const hit = (sim, boss, share) => sim.projectiles.spawn({ pos: boss.flight.position.clone().addScaledVector(upOf(boss.flight.quaternion, _v), 14), vel: upOf(boss.flight.quaternion, new Vector3()).multiplyScalar(-400).add(boss.flight.velocity), damage: share * boss.dmg.hullMax, owner: 'player', life: 1, radius: 1 });
/** A Ghost in its second phase running ahead of you, `ahead` off, its tank full, its veil far off. */
function running({ seed = 1, ahead = 150, from = met, three = 60, ...more } = {}) {
  const { sim, boss } = from({ seed }), f = sim.player.flight, { flight, ai } = boss;
  sim.step(DT, controls(sim));
  boss.dmg.hull = 0.55 * boss.dmg.hullMax;
  boss.phase = 2;
  boss.dmg.shield = 0;
  flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, _v), ahead);
  flight.quaternion.copy(f.quaternion);
  flight.velocity.copy(f.velocity);
  flight.boost = 100;
  Object.assign(ai, { mode: 'run', t: 0, runs: 60, phase: 1, lay: 0, burst: 0, flip: 0, soft: 0, steady: 0, veil: 60, gun: 60, brake: 0, up: 0, ...more });
  ai.rear.rest = 60;
  ai.jump.next = three; // till its three
  return { sim, boss };
}
/** One in a squadron sector, your wing beside you. */
const squadron = ({ seed }) => { const sim = bossSim({ boss: 'ghost', seed }); return { sim, boss: landed(sim.boss) }; };
/** On for `seconds`, `share` of its hull shot off it a half second: all that happened, `each(events, t)` after every step. */
function under(sim, boss, share, seconds, each = () => {}, fly = () => ({})) {
  const all = [];
  for (let i = 0; i < seconds / DT; i++) {
    if (share && i % 15 === 0) hit(sim, boss, share / 2);
    boss.dmg.hull = Math.max(boss.dmg.hull, 0.5 * boss.dmg.hullMax);
    if (boss.ai.mode === 'run') boss.ai.brake = 0;
    sim.step(DT, controls(sim, { throttle: 0.7, ...fly() }));
    const events = sim.drainEvents();
    all.push(...events);
    if (each(events, i * DT) === false) break;
  }
  return all;
}
/** How far off your nose `p` is. */
const offNose = ({ player: { flight: f } }, p) => forwardOf(f.quaternion, new Vector3()).angleTo(p.clone().sub(f.position));
const did = (events, what) => events.filter((e) => e.type === 'ghost' && e.what === what);
/** One gathering to jump: held under fire till its light opens. */
function gathering(more) {
  const { sim, boss } = running(more);
  under(sim, boss, 1.3 * FULL, 6, () => boss.ai.mode !== 'jump');
  assert.equal(boss.ai.mode, 'jump');
  return { sim, boss };
}

test('held under steady fire from its second phase on, it gathers for 0.7 s and jumps beside or behind you, where its light was', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const { sim, boss } = gathering({ seed }), at = boss.ai.jump.at.clone(), f = sim.player.flight;
    let from = null, t = 0;
    const events = under(sim, boss, 0, 1, (es, now) => { t = now; if (did(es, 'jumped').length) return false; from = boss.flight.position.clone(); return true; });
    assert.ok(Math.abs(t - JUMP.tell) < 0.05, `${t}`);
    const leap = events.find((e) => e.type === 'blink');
    assert.equal(leap.id, boss.id);
    assert.ok(leap.to.distanceTo(at) < 1, 'where its light was');
    const far = leap.from.distanceTo(leap.to), gap = leap.to.distanceTo(f.position), to = _v.copy(f.position).sub(boss.flight.position).normalize().clone();
    assert.ok(far > 180 && far < 320, `${far.toFixed(0)} far`);
    assert.ok(gap >= JUMP.near, `${gap.toFixed(0)} from you`);
    assert.ok(forwardOf(f.quaternion, _v).dot(to) > -0.3, 'beside you or behind');
    assert.ok(forwardOf(boss.flight.quaternion, _v).dot(to) > 0.99, 'turned to you');
    assert.ok(boss.ai.soft > 1.4 && !boss.hidden && boss.ai.mode === 'landed');
    assert.ok(from);
    for (const p of boss.parts) assert.ok(p.flight.position.distanceTo(boss.flight.position) < 60, 'its parts with it');
  }
});

test('not in its first phase, nor soft, nor under a stray shot, one great blow or none; nor without the boost for it', () => {
  const jumps = (more, share = 1.3 * FULL, seconds = 4, ready = () => {}) => {
    const { sim, boss } = running(more);
    let seen = false;
    ready(boss);
    under(sim, boss, share, seconds, () => { ready(boss); seen ||= boss.ai.mode === 'jump'; return !seen; });
    return seen;
  };
  assert.equal(jumps({}), true);
  assert.equal(jumps({ phase: 0 }, 1.3 * FULL, 4, (b) => { b.dmg.hull = b.dmg.hullMax; b.phase = 1; }), false, 'its first phase');
  assert.equal(jumps({}, 1.3 * FULL, 4, (b) => { b.ai.soft = 1; }), false, 'soft');
  assert.equal(jumps({}, 0.4 * FULL), false, 'a little fire');
  assert.equal(jumps({}, 0), false);
  assert.equal(jumps({}, 0, 4, (b) => { if (!b.struckOnce) { b.struckOnce = true; b.ai.pin.hits[b.ai.pin.slot % 6] = 1e6; } }), false, 'one blow');
  assert.equal(jumps({}, 1.3 * FULL, 4, (b) => { b.flight.boost = Math.min(b.flight.boost, JUMP.needs - 5); }), false, 'its tank not full enough');
});

test('each engine gone leaves its tank smaller, and takes it longer to have enough', () => {
  const most = [0, 1, 2, 3].map((gone) => {
    const { sim, boss } = running();
    boss.parts.filter((p) => p.role === 'drive').slice(0, gone).forEach(down);
    boss.flight.boost = 0;
    under(sim, boss, 0, 8);
    return boss.flight.boost;
  });
  [100, 87, 74, 61].forEach((tank, i) => assert.ok(Math.abs(most[i] - tank) < 1, `${most}`));
  assert.ok(most[3] > JUMP.needs, 'with none it still may, off a full one');
});

test('pinned, it keeps its boost for a jump and slips aside no more', () => {
  const { sim, boss } = running({ soft: 3.5 }), { ai } = boss;
  let dodge = 0;
  under(sim, boss, 1.3 * FULL, 6, (es, t) => {
    if (t <= 3) dodge = ai.dodge;
    else { boss.flight.boost = Math.max(boss.flight.boost, JUMP.needs); boss.flying.dodge.left = 0.9; boss.flying.dodge.n++; }
    assert.ok(ai.mode === 'run' || ai.mode === 'jump', ai.mode);
    return ai.mode === 'run';
  });
  assert.equal(ai.mode, 'jump');
  assert.equal(ai.dodge, dodge);
});

test('hit hard as it gathers, or by an EMP, it does not jump: stunned where it is, then soft, its tank spent', () => {
  const pulse = { from: ({ seed }) => { const sim = openSpace(arena({ secondaries: [{ id: 'emp', level: 5 }] }, {}, seed)); return { sim, boss: landed(sim.spawnBoss(new Vector3(0, 0, -200), 'ghost')) }; } };
  for (const emp of [false, true]) {
    const { sim, boss } = gathering(emp ? pulse : {});
    under(sim, boss, 0, 0.2);
    if (emp) {
      sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, 0, 60));
      sim.step(DT, controls(sim, { secondary: true }));
    } else hit(sim, boss, 1.1 * JUMP.breaks);
    const events = under(sim, boss, 0, 1);
    assert.equal(did(events, 'broken').length, 1);
    assert.equal(did(events, 'jumped').length + events.filter((e) => e.type === 'blink').length, 0);
    assert.ok(boss.stun > 0 || boss.ai.soft > 0);
    assert.ok(boss.flight.boost < 10 && boss.ai.jump.rest > JUMP.every - 2);
    under(sim, boss, 0, 0.6);
    assert.ok(boss.stun === 0 && boss.ai.soft > 0, 'free, and soft yet');
  }
  const { sim, boss } = gathering();
  hit(sim, boss, 0.5 * JUMP.breaks);
  assert.equal(did(under(sim, boss, 0, 1), 'jumped').length, 1, 'a lighter hit does not break it');
});

test('landed it has no boost, no hard turn, no slip and no chase for some seconds, and fires two bursts running, each once its guns have glowed for 0.8 s', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { sim, boss } = gathering({ seed }), { ai, flight } = boss;
    under(sim, boss, 0, 1, (es) => !did(es, 'jumped').length);
    const dodge = ai.dodge;
    const shots = [];
    under(sim, boss, 0, 5, (es, t) => {
      if (es.some((e) => fromNose(boss, e))) shots.push(t);
      if (t < JUMP.spent - 0.05) assert.ok(!flight.boosting && ai.flip === 0 && ai.dodge === dodge && ai.mode !== 'chase' && ai.mode !== 'fade' && ai.mode !== 'dark', `${ai.mode} at ${t}`);
      return true;
    });
    const gaps = shots.map((t, i) => t - (shots[i - 1] ?? 0)).filter((gap) => gap > 0.5);
    assert.ok(gaps.length >= 2 && gaps.every((gap) => gap >= GUN_TELL - 0.06), `${gaps}`);
    assert.ok(shots.filter((t) => t < 4.2).length >= 26, `${shots.length} shots`);
  }
});

test('for a moment after it lands no hit does anything to it or its parts', () => {
  const { sim, boss } = gathering();
  under(sim, boss, 0, 1, (es) => !did(es, 'jumped').length);
  const standing = () => boss.parts.reduce((n, p) => n + p.dmg.hull + p.dmg.shield, boss.dmg.hull + boss.dmg.shield);
  boss.dmg.hull = 0.58 * boss.dmg.hullMax;
  let was = standing();
  hit(sim, boss, 0.02);
  under(sim, boss, 0, 0.15);
  assert.equal(standing(), was);
  under(sim, boss, 0, 0.2);
  was = standing();
  hit(sim, boss, 0.02);
  under(sim, boss, 0, 0.3);
  assert.ok(standing() < was);
});

test('a missile on its way to it loses it as it jumps', () => {
  const { sim, boss } = gathering(), { flight: f } = boss;
  sim.ordnance.spawn({ kind: 'missile', pos: f.position.clone().addScaledVector(rightOf(f.quaternion, _v), 260), vel: new Vector3(0, 0, -80), damage: 1, life: 9, turnRate: 1, speed: 80, target: boss, targetId: boss.id, owner: 'player', source: 0 });
  const mine = () => { let o = null; sim.ordnance.forEachActive((x) => { if (x.kind === 'missile' && x.owner === 'player') o = x; }); return o; };
  assert.equal(mine().target, boss);
  under(sim, boss, 0, 1, (es) => !did(es, 'jumped').length);
  assert.equal(mine().target, null);
});

test('it lands clear: out of rock, and 90 from you and yours wherever you have got to', () => {
  const { sim, boss } = gathering(), at = boss.ai.jump.at.clone();
  under(sim, boss, 0, 0.6);
  sim.player.flight.position.copy(at).x += 20; // you blink onto its light
  const events = under(sim, boss, 0, 0.3, (es) => !did(es, 'jumped').length), leap = events.find((e) => e.type === 'blink');
  assert.ok(leap && leap.to.distanceTo(sim.player.flight.position) >= JUMP.near - 2);
  const shut = running();
  shut.sim.solidHulls.push({ alive: true, radius: 1e4, flight: shut.boss.flight, hull: null });
  let seen = false;
  under(shut.sim, shut.boss, 1.3 * FULL, 3, (es) => { seen ||= es.some((e) => e.type === 'blink'); return true; });
  assert.equal(seen, false, 'nowhere clear, it does not jump');
});

test('alone no sooner than 19 s after the last and never twice between two darks; three running, one after another; and never straight into a dark', () => {
  let jumps = 0, breaks = 0, threes = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    let last = -Infinity, dark = true;
    dogfight({ gun: 'beamcarbine', hand: 'good', seed, seconds: 90, each: (sim, boss, lost, events) => {
      if (['fade', 'dark', 'strike'].includes(boss.ai.mode)) { dark = true; assert.ok(sim.time - last > JUMP.spent); }
      breaks += did(events, 'broken').length;
      for (const e of did(events, 'jumped')) {
        jumps++;
        if (!e.triple) assert.ok(sim.time - last >= JUMP.every && dark, `${(sim.time - last).toFixed(1)} s`);
        else if (boss.ai.jump.left === TRIPLE.jumps - 1) threes++;
        assert.ok(boss.phase >= 2 && e.pos.distanceTo(sim.player.flight.position) >= JUMP.near - 2);
        [last, dark] = [sim.time, false];
      }
    } });
  }
  assert.ok(threes >= 4, `${threes} times three`);
  assert.ok(jumps + breaks >= 3, `${jumps} jumps, ${breaks} broken`);
});

test('a phase that ends as it lands, or as its jump is broken, does not send it into the dark till the jump is paid for', () => {
  for (const breaks of [false, true]) {
    const { sim, boss } = gathering(), { ai } = boss;
    if (breaks) hit(sim, boss, 1.1 * JUMP.breaks);
    under(sim, boss, 0, 1, () => !ai.jump.done);
    assert.ok(ai.jump.done);
    boss.phase = 3;
    let fade = Infinity;
    under(sim, boss, 0, 14, (es, t) => { if (ai.mode === 'fade') fade = Math.min(fade, t); return fade === Infinity; });
    assert.ok(fade >= JUMP.spent - 0.1 && fade < 14, `it fades ${fade} s after`);
  }
});

test('at a wingman it jumps to that wingman, clear of the rest of you; at one who has cloaked, nobody', () => {
  let theirs = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const { sim, boss } = running({ seed, from: squadron }), mate = sim.wing[0];
    mate.flight.position.copy(boss.flight.position).addScaledVector(forwardOf(boss.flight.quaternion, _v), -140);
    (boss.ai.marks ??= {}).chase = { on: mate, wing: null, spared: false, held: true, picked: true, from: 0, next: 0, flies: null, until: 0 };
    Object.assign(boss.ai, { mode: 'hunt', t: 1, soft: 0 });
    boss.ai.pin.hits.fill(0.02 * boss.dmg.hullMax);
    boss.flight.boost = 100;
    const events = under(sim, boss, 0, 1.2, (es) => !did(es, 'jumped').length), [ev] = did(events, 'jumped');
    if (!ev?.mate) continue;
    theirs++;
    assert.equal(ev.mate, mate.id);
    assert.ok(ev.pos.distanceTo(mate.flight.position) < 260);
    for (const s of [sim.player, ...sim.wing]) assert.ok(ev.pos.distanceTo(s.flight.position) >= JUMP.near - 2);
  }
  assert.ok(theirs > 0);
  const { sim, boss } = running();
  let seen = false;
  under(sim, boss, 1.3 * FULL, 4, () => { sim.player.cloaked = true; boss.flight.boost = 100; seen ||= boss.ai.mode === 'jump'; return !seen; });
  assert.equal(seen, false);
});

test('a jump is told: the arrow blinks, and the comms say which way it went, the first time and then rarely', () => {
  const { sim, boss } = gathering();
  assert.equal(justJumped(boss, sim.time), false);
  const [ev] = did(under(sim, boss, 0, 1, (es) => !did(es, 'jumped').length), 'jumped');
  assert.equal(justJumped(boss, sim.time), true);
  assert.match(messageFor(ev, sim).news.text, /^IT JUMPED · /);
  assert.equal(messageFor({ ...ev, told: false }, sim), null);
  under(sim, boss, 0, 2.1);
  assert.equal(justJumped(boss, sim.time), false);
});

test("a wingman's steady fire pins it as yours does", () => {
  const { sim, boss } = running({ from: squadron });
  assert.ok(sim.wing.length > 0);
  const wing = sim.wing[0].id;
  let seen = false;
  for (let i = 0; i < 6 / DT && !seen; i++) {
    if (i % 30 === 0) sim.projectiles.spawn({ pos: boss.flight.position.clone().addScaledVector(upOf(boss.flight.quaternion, _v), 14), vel: upOf(boss.flight.quaternion, new Vector3()).multiplyScalar(-400).add(boss.flight.velocity), damage: 1.3 * FULL * boss.dmg.hullMax, owner: 'wing', life: 1, radius: 1, source: wing });
    boss.dmg.hull = 0.55 * boss.dmg.hullMax;
    boss.flight.boost = 100; // no slip has spent it
    sim.step(DT, controls(sim));
    sim.drainEvents();
    seen = boss.ai.mode === 'jump';
  }
  assert.ok(seen);
});

test('from its second phase on it jumps three times running by its own clock, with no fire on it and no boost: a light for each, shots after each, the last out ahead of you and soft for 3 s', () => {
  for (const seed of [1, 2, 3, 4, 5]) for (const turns of [false, true]) { // flying straight on, and turning to it all the while
    const { sim, boss } = running({ seed, three: 0 }), landings = [], opened = [], shots = [];
    boss.flight.boost = 0;
    under(sim, boss, 0, 14, (es, t) => {
      for (const e of did(es, 'opens')) opened.push({ t, pos: e.pos, off: offNose(sim, e.pos) });
      for (const e of did(es, 'jumped')) landings.push({ t, pos: e.pos, soft: boss.ai.soft, off: offNose(sim, e.pos) });
      if (es.some((e) => fromNose(boss, e))) shots.push(t);
      return landings.length < TRIPLE.jumps || boss.ai.mode === 'landed';
    }, turns ? () => ({ aimDir: _v.copy(boss.flight.position).sub(sim.player.flight.position).normalize().clone() }) : undefined);
    assert.equal(landings.length, TRIPLE.jumps, `seed ${seed}`);
    landings.forEach(({ t, pos }, i) => {
      assert.ok(Math.abs(t - opened[i].t - JUMP.tell) < 0.06, 'its light 0.7 s before');
      assert.ok(pos.distanceTo(opened[i].pos) < 1, 'where its light was');
      const next = opened[i + 1]?.t ?? Infinity, fired = shots.filter((s) => s > t && s <= next); // the last of a burst goes as the next light opens
      assert.equal(fired.length, i < 2 ? TRIPLE.shots : TRIPLE.bursts * GUNS.shots[1], `after jump ${i + 1}`);
      assert.ok(fired[0] - t >= (i < 2 ? TRIPLE.tell : GUN_TELL) - 0.06, `from ${(fired[0] - t).toFixed(2)} s`);
    });
    assert.ok(landings[0].pos.distanceTo(landings[1].pos) > TRIPLE.far[0] && opened[2].off < 0.8, `the last light ${opened[2].off.toFixed(2)} off your nose`);
    assert.ok(landings[2].soft >= TRIPLE.ends - 0.05 && landings[0].soft < 1, 'soft after the last alone');
  }
});

test('its shield does not come back while it jumps, nor for 5 s after', () => {
  const { sim, boss } = running({ three: 0 });
  const had = 1;
  let last = Infinity, back = null;
  sim.step(DT, controls(sim));
  boss.dmg.shield = had;
  boss.dmg.regenTimer = TRIPLE.runs + 0.1; // about to come back
  under(sim, boss, 0, 20, (es, t) => {
    if (did(es, 'jumped').length && boss.ai.jump.left === 0) last = t;
    if (boss.dmg.shield > had) back = t - last;
    return back === null;
  });
  assert.ok(back >= JUMP.spent, `${back} s after the last`);
});

test('what it fires out of a jump is larger and hurts more than any other burst of its nose guns', () => {
  const { sim, boss } = running({ three: 0 }), sizes = new Set();
  under(sim, boss, 0, 5, () => { sim.projectiles.forEachActive((b) => { if (b.source === boss.id) sizes.add(`${b.radius} ${b.damage / GUNS.damage}`); }); });
  assert.equal(sizes.size, 1);
  const [radius, times] = [...sizes][0].split(' ').map(Number);
  assert.ok(radius === HOT.size && radius > GUNS.size && times > 1.5, `${radius}, ${times}`);
});

test('never in its first phase; and hit hard as it gathers for one of the three, it is stunned and makes none of the rest', () => {
  const first = running({ three: 0.01, phase: 0 });
  first.boss.phase = 1;
  let jumped = 0;
  for (let i = 0; i < 5 / DT; i++) {
    first.boss.dmg.hull = first.boss.dmg.hullMax;
    first.sim.step(DT, controls(first.sim));
    jumped += did(first.sim.drainEvents(), 'opens').length;
  }
  assert.equal(jumped, 0);
  const { sim, boss } = running({ three: 0 });
  under(sim, boss, 0, 6, (es) => !did(es, 'jumped').length);
  under(sim, boss, 0, 6, () => boss.ai.mode !== 'jump');
  assert.deepEqual([boss.ai.mode, boss.ai.jump.left], ['jump', 1], 'gathering for its second');
  hit(sim, boss, 1.1 * TRIPLE.breaks);
  const events = under(sim, boss, 0, 5);
  assert.deepEqual([did(events, 'broken').length, did(events, 'jumped').length], [1, 0]);
});

test('three of which the second finds no place are over: it does not begin them again at once', () => {
  const { sim, boss } = running({ three: 0 });
  under(sim, boss, 0, 6, (es) => !did(es, 'jumped').length);
  boss.flight.position.copy(sim.player.flight.position).addScaledVector(forwardOf(sim.player.flight.quaternion, _v), 850); // too far off for any of them
  const events = under(sim, boss, 0, 3);
  assert.equal(did(events, 'opens').length, 0);
  assert.ok(boss.ai.jump.left === 0);
  assert.ok(boss.ai.jump.next > 5, `the next in ${boss.ai.jump.next} s`);
});

test('its three come the sooner the less of its hull is left, and no sooner than 5 s', () => {
  const rests = [0.6, 0.3, 0.02].map((share) => {
    const { sim, boss } = running({ three: 0 });
    for (let i = 0; i < 12 / DT && boss.ai.jump.next <= 0; i++) {
      boss.dmg.hull = share * boss.dmg.hullMax;
      sim.step(DT, controls(sim, { throttle: 0.7 }));
    }
    return boss.ai.jump.next;
  });
  assert.ok(rests[0] > rests[1] + 1 && rests[1] > rests[2] + 1 && rests[2] >= 5, `${rests.map((r) => r.toFixed(1))}`);
});
