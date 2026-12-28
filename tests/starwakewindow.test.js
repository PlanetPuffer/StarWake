// The window at the end of the road (src/sim/starwakewindow.js): the stars close into a wheel, it opens, and a boss you have beaten fires out of it.
import { DUCKS } from '../src/audio/mix.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { STARS, WORKS } from '../src/sim/starwakestars.js';
import { BOSSES, LINES, SAYS, SHELLS, SOUND, WINDOW } from '../src/sim/starwakewindow.js';
import { createRoadEar } from '../src/audio/roadear.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { levelOf } from '../src/audio/sheet.js';
import { DT, controls } from './simkit.js';
import { WINDOW_WAYS, flown, only, road, starwakeSim } from './starwakekit.js';

const OPEN = WORKS + WINDOW.opens, WHOLE = 8.2; // till a window is shut and all it fired is gone, and nothing else has begun (s)
/** Begun now, `boss` in it. */
function opens(at, boss) {
  at.star.road.windows[0] = boss;
  only(at, 'opens', 4);
  return at.star.road.stars.window;
}
const LATE = 0.2; // a player's answer comes this long after the warning (s)
const SLOW = ['mattock', 'ironclad']; // hulls that need their boost to be out of the Organ
/** The way out, begun LATE after the warning. The Maelstrom warns twice: its first lot misses whoever flies on as they were; after the second warning, a swerve, braking. */
const answer = (at, boss, ship) => (sim) => {
  const { window: w } = at.star.road.stars;
  if (boss === 'maelstrom') {
    const since = w.since - LINES.every - LATE;
    if (!w.on || since < 0 || w.burning > LINES.burns) return { throttle: 0.6 };
    const on = w.at.clone().sub(sim.player.flight.position).normalize();
    if (since < 0.4) on.addScaledVector(new Vector3(1, 0, 0).applyQuaternion(w.facing), 1.4).normalize();
    return { aimDir: on, throttle: -0.5 };
  }
  if (!w.on || w.since < LATE) return {};
  return { ...WINDOW_WAYS[boss](sim, w), boost: boss === 'organ' && SLOW.includes(ship) };
};

test('the wheel: eight stars even about a middle that keeps ahead of you and comes round to your nose; it hurts nobody, then opens where it stands', () => {
  const at = road(), w = opens(at, 'organ'), nose = new Vector3(), off = new Vector3();
  let opened = null, joined = null;
  const harm = flown(at, OPEN, (sim, t) => (t < 1 ? { aimDir: new Vector3(1, 0, 0) } : {}), (events, t) => {
    if (events.some((e) => e.type === 'starwakeJoins')) joined = t;
    const e = events.find((ev) => ev.type === 'starwakeWindow' && ev.what === 'opens');
    if (e) { opened = t; assert.equal(e.boss, 'organ'); }
    if (t < STARS.count * STARS.each || t >= WORKS - DT) return;
    const { stars } = at.star.road.stars;
    for (let k = 0; k < stars.length; k++) {
      assert.ok(Math.abs(stars[k].at.distanceTo(w.at) - WINDOW.wide) < 0.1);
      assert.ok(Math.abs(stars[k].at.distanceTo(stars[(k + 1) % 8].at) - 2 * WINDOW.wide * Math.sin(Math.PI / 8)) < 0.1, 'even');
    }
  });
  assert.equal(harm, 0);
  assert.ok(Math.abs(joined - (WORKS - STARS.joins)) < 3 * DT && Math.abs(opened - WORKS) < 3 * DT, `${joined} ${opened}`);
  off.copy(w.at).sub(at.you.flight.position);
  assert.ok(Math.abs(off.length() - WINDOW.ahead) < 8, `${off.length()} ahead`);
  assert.ok(off.normalize().dot(forwardOf(at.you.flight.quaternion, nose)) > 0.95, 'before your nose');
  assert.ok(new Vector3(0, 0, 1).applyQuaternion(w.facing).dot(off) < -0.99, 'its face to you');
});

test('it says whose it is as it opens and warns for a second or more before anything is fired; it holds its own fire till the last shot has left, and shuts', () => {
  const first = { organ: SOUND.warns, maelstrom: LINES.warns, dreadnought: SHELLS.warns };
  for (const boss of BOSSES) {
    const at = road(), w = opens(at, boss);
    let warned = null, fired = null, hurt = Infinity;
    flown(at, WHOLE, () => ({}), (events, t, lost) => {
      for (const e of events) if (e.type === 'starwakeWindow') { assert.equal(e.boss, boss); if (e.what === 'warns') warned ??= t; if (e.what === 'fires') fired ??= t; }
      if (lost > 0) hurt = Math.min(hurt, t);
      if (w.fires) assert.ok(at.star.road.quiet);
    });
    assert.ok(Math.abs(warned - OPEN) < 3 * DT, `${boss} warns ${warned}`);
    assert.ok(first[boss] >= 1 && Math.abs(fired - warned - first[boss]) < 3 * DT, `${boss} fires ${fired - warned} s after`);
    assert.ok(hurt >= fired, `${boss}: hurt ${hurt}, fired ${fired}`);
    assert.ok(!w.on && !at.star.road.stars.busy, `${boss}: shut again`);
  }
});

test('each finds whoever flies straight on, and leaves every ship a way out, answered after the warning; only the slowest needs its boost, for the Organ', () => {
  for (const boss of BOSSES) for (const ship of ['wayfarer', 'nightjar', 'mattock', 'ironclad']) {
    const plain = road({ ship });
    opens(plain, boss);
    const straight = flown(plain, WHOLE);
    assert.ok(straight >= 12, `${boss}: ${straight} to a ${ship} that flies straight on`);
    for (const seed of [1, 2, 3, 5]) { // (at seed 4 a shot of the Starwake's own strikes just before the warning)
      const at = road({ ship, seed });
      opens(at, boss);
      const harm = flown(at, WHOLE, answer(at, boss, ship));
      assert.ok(harm <= 1, `${boss}: ${harm} to a ${ship} on its way out (seed ${seed})`);
    }
  }
});

test('no two are escaped alike: what gets you out of one leaves you in the others', () => {
  const swerves = (at) => (sim) => { const { window: w } = at.star.road.stars; return w.on && w.since >= LATE ? { aimDir: new Vector3(-w.side, 0, 0).applyQuaternion(w.facing), throttle: 1 } : {}; };
  const harm = {};
  for (const [name, fly] of [['aside', swerves], ['between', (at) => (sim) => { const { window: w } = at.star.road.stars; return w.on ? { aimDir: w.at.clone().sub(sim.player.flight.position).normalize(), throttle: 0.3 } : {}; }]]) for (const boss of BOSSES) {
    let sum = 0;
    for (const seed of [1, 2, 3, 5]) { const at = road({ seed }); opens(at, boss); sum += flown(at, WHOLE, fly(at)); }
    harm[`${name} ${boss}`] = sum / 4;
  }
  const said = JSON.stringify(harm);
  assert.ok(harm['aside organ'] < 1 && harm['aside maelstrom'] > 8 && harm['aside dreadnought'] > 12, said); // away from its bow
  assert.ok(harm['between organ'] > 20 && harm['between dreadnought'] > 12, said);
});

test('two of the three in a fight, in turn, by its seed; every one of them comes to somebody first', () => {
  const first = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const { windows } = starwakeSim({ seed }).starwake.road;
    assert.ok(windows.length === 2 && windows[0] !== windows[1] && windows.every((b) => BOSSES.includes(b)));
    first.add(windows[0]);
  }
  assert.equal(first.size, 3);
  const at = road(), { road: r } = at.star, seen = [];
  for (let i = 0; i < 3; i++) { only(at, 'opens', 4); flown(at, 0.1); seen.push(r.stars.window.boss); r.stars.end(); }
  assert.deepEqual(seen, [r.windows[0], r.windows[1], r.windows[0]]);
});

test('the fight won or lost with a window open, nothing of it is left', () => {
  for (const boss of BOSSES) for (const ends of ['beaten', 'lost']) {
    const at = road(), w = opens(at, boss);
    flown(at, OPEN + 1.3);
    assert.ok(w.on);
    if (ends === 'beaten') at.star.beaten(); else at.you.alive = false;
    for (let i = 0; i < 3; i++) at.sim.step(DT, controls(at.sim));
    assert.ok(!w.on && w.front === null && !w.shells.some((s) => s.state === 'flies'), `${boss} ${ends}`);
  }
});

test('the comms say whose window it is and what to do as it opens, the first time in a duel; the middle of the screen says nothing', () => {
  const at = road(), { road: r } = at.star, said = [];
  for (let i = 0; i < 3; i++) { only(at, 'opens', 4); flown(at, WORKS + 0.2, () => ({}), (events) => said.push(...events.filter((e) => e.type === 'callout' && !e.foe))); r.stars.end(); }
  assert.deepEqual(said.map((e) => e.text), [SAYS[r.windows[0]], SAYS[r.windows[1]]]);
});

test('each boss is heard by its own sounds, and the Organ\'s front higher as it nears', () => {
  for (const boss of BOSSES) {
    const at = road(), asked = [], sounds = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], name); asked.push([name, args[0]]); } });
    const ear = createRoadEar(sounds, (pos) => { assert.ok(pos.isVector3); return {}; });
    opens(at, boss);
    flown(at, WHOLE, () => ({}), (events) => { for (const e of events) if (e.type === 'starwakeWindow' || e.type === 'starwakeShell') ear.told(e); ear.listen(at.sim); });
    const names = asked.map(([name]) => name);
    if (boss === 'organ') {
      assert.deepEqual([...new Set(names)], ['uncloak', 'hornsSwell', 'soundLeaves', 'soundNears']);
      const steps = asked.filter(([name]) => name === 'soundNears').map(([, step]) => step);
      assert.ok(steps.length >= 3 && steps.every((step, i) => i === 0 || step >= steps[i - 1]), String(steps));
    } else if (boss === 'maelstrom') assert.deepEqual(names, ['uncloak', 'armsGear', 'beamLines', 'beamsHum', 'beamLines', 'beamsHum']);
    else assert.ok(names.filter((n) => n === 'flak').length === SHELLS.guns && names.filter((n) => n === 'broadside').length === 1 && names.includes('tell'), String(names));
  }
});

test('your violet self is heard closing in from behind: from where it is, each beat sooner and higher than the last, and no more once it has flown by', () => {
  const at = road(), { again } = at.star.road, beats = [];
  const ear = createRoadEar(new Proxy({}, { get: (_, name) => (step, place) => beats.push({ name, step, place, chase: again.chase, t: at.sim.time }) }), (pos, how) => ({ pos: pos.clone(), ...how }));
  only(at, 'again', 2);
  flown(at, 20, () => ({}), () => {
    const n = beats.length;
    ear.listen(at.sim);
    if (beats.length === n) return;
    assert.ok(again.mode === 'hunts' || again.mode === 'commits', again.mode);
    assert.ok(beats.at(-1).place.pos.distanceTo(again.position) < 1e-6);
  });
  for (const chase of [0, 1, 2]) {
    const mine = beats.filter((b) => b.chase === chase), gaps = mine.slice(1).map((b, i) => b.t - mine[i].t);
    assert.ok(mine.length >= 6 && mine.every((b) => b.name === 'violetNears'), `${mine.length} beats`);
    assert.ok(gaps[0] > 0.45 && gaps.at(-2) < 0.3, String(gaps.map((g) => g.toFixed(2))));
    for (let i = 1; i < mine.length; i++) assert.ok(mine[i].step >= mine[i - 1].step && mine[i].place.least >= mine[i - 1].place.least);
    assert.ok(mine[0].step <= 1 && mine.at(-1).step >= 6);
  }
});

test('a warning turns the violet beat down, never the other way', () => {
  assert.ok(DUCKS.warn[SOUNDS.violetNears.bus] <= 0.5 && DUCKS.alarm[SOUNDS.violetNears.bus] <= 0.5);
  assert.equal(SOUNDS.violetNears.duck, undefined);
});

test('at its nearest the violet beat stays 3 dB and more under a missile\u2019s warning: a warning is the loudest', () => {
  const loudest = (name, step) => {
    const layers = [], kit = { tone: (...a) => layers.push(a[5]), burst: (...a) => layers.push(a[2]), about: () => 1 };
    SOUNDS[name].play(kit, 0, null, step);
    return Math.max(...layers) * levelOf(name, step);
  };
  assert.ok(20 * Math.log10(loudest('violetNears', 7) / loudest('missileWarn')) <= -3);
});

test('a blow from a window is felt as any other: your ship is hit, not only drained', () => {
  for (const boss of BOSSES) {
    const at = road();
    opens(at, boss);
    let blows = 0;
    flown(at, WHOLE, () => ({}), (events) => { blows += events.filter((e) => e.type === 'starwakeRam').length; });
    assert.ok(blows >= 1 && blows <= SHELLS.guns, `${boss}: ${blows}`);
  }
});
