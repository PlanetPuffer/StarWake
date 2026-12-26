// The Bastion's whole death (docs/superpowers/specs/2026-12-24-capital-look-design.md, "Its death, moment by moment"), from
// its third section's fall to its last piece gone, in a raid and in a battle: flown and drawn as the game does both, its
// forge broken by your own shot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createView } = await import('../src/render/view.js');
const { BASTION } = await import('../src/gen/capitalplan.js');
const { hullPoint, toLocal } = await import('../src/sim/boss.js');
const { BREAKUP_BLASTS, BREAKUP_TIME, SECTION_KICK } = await import('../src/sim/capitalbreak.js');
const { CORE_WINDOW } = await import('../src/sim/capitalfight.js');
const { FORGE_REACH, JUMP_TIME } = await import('../src/sim/finisher.js');
const { HULK_FADE, HULK_LIFE } = await import('../src/sim/wreck.js');
const { battleSector, capitalsOf, fly, launched } = await import('./battlekit.js');
const { breakPart, fell, raidSector, typed, watch } = await import('./capitalkit.js');
const { controls, DT } = await import('./simkit.js');

const { Vector3 } = THREE;
/** Where you wait in its frame, clear of its pieces and of the gate. */
const AWAY = [700, 300, 0];
const PIECES = ['bow', 'fore', 'furnace', 'after', 'castle'];

/** `sim` flown and drawn: `step(seconds, at)` holds you at `at` in `cap`'s frame, keeping every event with the second it came; `sections()` the pieces drawn. */
function shown(sim, cap) {
  const gfx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000), renderer: { domElement: { height: 800 } }, quality: 'high', compile() {}, render() {}, bake: () => () => {} };
  const view = createView(sim, gfx), facing = new THREE.Quaternion(), events = [];
  let time = 0;
  const step = (seconds, at) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      hullPoint(cap, new Vector3(...at), sim.player.flight.position);
      sim.player.flight.velocity.set(0, 0, 0);
      view.beforeStep();
      sim.step(DT, controls(sim));
      time += DT;
      for (const e of view.frame(DT, 1, facing)) events.push({ ...e, t: time });
    }
  };
  const named = (name) => { const out = []; gfx.scene.traverse((o) => { if (o.name === name) out.push(o); }); return out; };
  return { step, events, at: () => time, sections: () => named('section'), whole: () => named('capital').length };
}

/** The forge of the finisher open, broken by one shot of yours from in over it, a step from its end. */
function shootForge(sim) {
  const [forge] = sim.finisher.parts, up = forge.mount.up.clone();
  sim.projectiles.spawn({ pos: forge.flight.position.clone().addScaledVector(up, forge.radius + 4), vel: up.multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
}

/** What follows the forge's end is the same in a raid and a battle: ten blasts, five pieces at its joints, solid, drifting, shrinking away. */
function breaks(sim, cap, view, started, from) {
  const blasts = typed(view.events, 'capitalBlast');
  assert.equal(blasts.length, BREAKUP_BLASTS);
  assert.ok(blasts[0].size > Math.max(...blasts.slice(1).map((b) => b.size)), 'the first the greatest');
  const along = blasts.map((b) => toLocal(cap, b.pos, new Vector3()).z);
  if (from) {
    along.reduce((a, b) => (assert.ok((b - a) * from < 0, 'one after another toward you'), b));
    assert.ok(blasts.at(-1).t - blasts[0].t < 4.6);
  }
  const [split] = typed(view.events, 'capitalBreak');
  assert.ok(Math.abs(split.t - started - BREAKUP_TIME) < 0.1, `it splits ${(split.t - started).toFixed(2)} s in`);
  assert.equal(cap.alive, false);
  assert.equal(view.whole(), sim.capitals.length, 'its hull is no longer drawn');
  const wrecks = sim.capitalWrecks.filter((w) => split.sections.some((s) => s.id === w.id));
  assert.deepEqual(wrecks.map((w) => w.solids[0].piece).sort(), [...PIECES].sort());
  for (const w of wrecks) assert.equal(new Set(w.solids.map((s) => s.piece)).size, 1);
  assert.equal(wrecks.reduce((n, w) => n + w.solids.length, 0), BASTION.solids.length, 'nothing of it made twice or lost');
  const by = Object.fromEntries(wrecks.map((w) => [w.solids[0].piece, w]));
  const z = (p) => by[p].mid[2];
  assert.ok(z('bow') < -220 && z('fore') > -220 && z('fore') < -63 && Math.abs(z('furnace')) < 63 && z('after') > 63 && by.castle.mid[1] > 116, 'cut at its joints');
  const guns = (p) => [...new Set(by[p].solids.filter((s) => s.mount).map((s) => s.mount))].sort();
  assert.deepEqual(guns('bow'), ['main-fore-1', 'main-prong-port', 'main-prong-starboard']);
  assert.deepEqual(guns('fore'), ['main-fore-2', 'main-keel-port', 'main-keel-starboard']);
  assert.deepEqual(guns('after'), ['main-aft', 'main-shoulder-port', 'main-shoulder-starboard']);
  assert.deepEqual([...guns('furnace'), ...guns('castle')], []);
  for (const w of wrecks) {
    const speed = w.flight.velocity.length();
    assert.ok(w.solid && (w === by.furnace ? speed < 0.1 : Math.abs(speed - SECTION_KICK) < 0.3), `${w.solids[0].piece} drifts at ${speed.toFixed(1)}`);
  }
  const drawn = () => view.sections().filter((m) => split.sections.some((x) => x.id === m.userData.id)); // a cruiser's may be there too
  assert.equal(drawn().length, 5, 'each drawn');
  // The castle lifts off the after works, and the others leave the furnace where it was.
  const up = new Vector3(0, 1, 0).applyQuaternion(cap.flight.quaternion), over = () => by.castle.flight.position.clone().sub(by.after.flight.position).dot(up), was = over();
  view.step(12, AWAY);
  assert.ok(over() > was + 15, `the castle lifts ${(over() - was).toFixed(0)}`);
  view.step(HULK_LIFE.capital - HULK_FADE - 12 + 0.5, AWAY);
  assert.ok(wrecks.every((w) => !w.solid) && drawn().every((m) => m.scale.x < 1), 'shrinking');
  view.step(HULK_FADE, AWAY);
  assert.equal(drawn().length, 0, 'gone');
  assert.equal(typed(view.events, 'sectionGone').filter((e) => split.sections.some((x) => x.id === e.id)).length, 5);
}

test('a raid: its third section falls, its forge opens, your shot breaks it, and it dies along its joints to the last piece gone', () => {
  const sim = raidSector(3, 8, 'hegemony');
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap);
  view.step(0.5, AWAY);
  const before = view.sections().length;
  for (const s of [0, 1, 2]) fell(sim, cap, s);
  view.step(8, AWAY);
  assert.ok(cap.crippled && sim.finisher?.cap === cap);
  assert.equal(before + view.sections().length, 0, 'nothing torn loose before the end');
  assert.ok(sim.finisher.jump <= JUMP_TIME.bastion && sim.finisher.jump > JUMP_TIME.bastion - 9, 'its clock runs');
  const still = cap.flight.position.clone();
  // From beyond its reach the forge turns your fire away; from in over it, it breaks.
  view.step(0.1, [0, FORGE_REACH + 120, 0]);
  breakPart(sim, sim.finisher.parts[0]);
  assert.ok(!sim.finisher.over);
  view.step(0.1, [40, 140, -30]);
  shootForge(sim);
  view.step(2 * DT, [40, 140, -30]);
  assert.equal(sim.finisher.over, 'finished');
  const started = view.at();
  view.step(1, [60, 120, -200]); // away over the bow: the blasts come from the stern
  assert.ok(cap.flight.position.distanceTo(still) < 0.1, 'it holds still');
  view.step(BREAKUP_TIME - 1 - 3 * DT, [60, 120, -200]);
  assert.equal(view.sections().length, 0, 'whole until it splits');
  view.step(0.2, [900, 300, 0]);
  breaks(sim, cap, view, started, 1);
  assert.equal(typed(view.events, 'capitalFinished').length, 1);
});

test('a battle: its bar comes to nothing, its core opens, and your shot into the forge ends it the same way, or its foe\'s last shells do', () => {
  for (const by of ['player', 'capital']) {
    const sim = launched(battleSector({ side: 'compact', rival: 'hegemony' })), { theirs: cap } = capitalsOf(sim), view = shown(sim, cap);
    view.step(0.5, AWAY);
    fly(sim, 12);
    cap.hullBar.hp = 1;
    for (let t = 0; t < 60 && !cap.core; t += 0.5) view.step(0.5, AWAY);
    assert.ok(cap.core, 'its core is open');
    let started;
    if (by === 'player') {
      view.step(4, AWAY);
      view.step(0.1, [40, 140, -30]);
      shootForge(sim);
      view.step(2 * DT, [40, 140, -30]);
      started = view.at();
    } else {
      for (let t = 0; t < CORE_WINDOW + 2 && !cap.finishedBy; t += DT) view.step(DT, AWAY);
      started = view.at();
      const last = typed(view.events, 'broadside').find((e) => e.last);
      assert.equal(last?.shots.length, 4, 'four shells into the forge');
    }
    assert.equal(cap.finishedBy, by);
    view.step(BREAKUP_TIME + 0.1, AWAY);
    breaks(sim, cap, view, started, 0);
  }
});

test('its pieces are drawn before it splits, a little each frame, so the break holds no frame up', () => {
  const sim = raidSector(3, 8, 'hegemony');
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap);
  view.step(0.5, AWAY);
  sim.skipWave();
  view.step(2, AWAY);
  sim.finisher.finish();
  let slowest = 0, at = 0;
  for (let t = 0; t < BREAKUP_TIME + 0.3; t += DT) {
    const was = performance.now();
    view.step(DT, AWAY);
    if (view.sections().length && !at) at = performance.now() - was;
    else if (!at) slowest = Math.max(slowest, performance.now() - was);
  }
  assert.equal(view.sections().length, 5);
  assert.ok(at > 0 && at < 2 * slowest + 5, `the frame it splits in took ${at.toFixed(1)} ms, the slowest before it ${slowest.toFixed(1)}`);
});
