// The window at the end of the road (src/sim/starwakewindow.js): the stars close into a wheel, it opens, and a boss you have beaten fires out of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { STARS, WORKS } from '../src/sim/starwakestars.js';
import { BOSSES, LINES, SAYS, SHELLS, SOUND, WINDOW } from '../src/sim/starwakewindow.js';
import { createWindowEar } from '../src/audio/windowear.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { DT, controls } from './simkit.js';
import { WINDOW_WAYS, flown, only, road, starwakeSim } from './starwakekit.js';

const OPEN = WORKS + WINDOW.opens, WHOLE = 8.2; // till a window is shut and all it fired is gone, and nothing else has begun (s)
/** Begun now, `boss` in it. */
function opens(at, boss) {
  at.star.road.windows[0] = boss;
  only(at, 'opens', 4);
  return at.star.road.stars.window;
}
const LATE = 0.2;
const answer = (at, boss, late = LATE) => { const mind = {}; return (sim) => { const { window: w } = at.star.road.stars; return w.on && w.t >= late ? WINDOW_WAYS[boss](sim, w, mind) : {}; }; };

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

test('each finds whoever flies straight on, and leaves every ship a way out without its boost, the Mattock too', () => {
  for (const boss of BOSSES) for (const ship of ['wayfarer', 'nightjar', 'mattock']) {
    const plain = road({ ship });
    opens(plain, boss);
    const straight = flown(plain, WHOLE);
    assert.ok(straight >= 12, `${boss}: ${straight} to a ${ship} that flies straight on`);
    for (const seed of [1, 2, 3, 5]) {
      const at = road({ ship, seed });
      opens(at, boss);
      const harm = flown(at, WHOLE, answer(at, boss));
      assert.ok(harm <= 1, `${boss}: ${harm} to a ${ship} on its way out (seed ${seed})`);
    }
  }
});

test('no two are escaped alike: what gets you out of one leaves you in the others', () => {
  const swerves = (at) => (sim) => { const { window: w } = at.star.road.stars; return w.on && w.t >= LATE ? { aimDir: new Vector3(-w.side, 0, 0).applyQuaternion(w.facing), throttle: 1 } : {}; };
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
    const ear = createWindowEar(sounds, (pos) => { assert.ok(pos.isVector3); return {}; });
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
