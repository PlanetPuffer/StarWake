// A trial of the two fights of docs/superpowers/specs/2026-12-24-warship-bosses-design.md, to measure before anything is
// built: node docs/mockups/warship-bosses/trial.mjs <out dir> ['<forms, over FORMS>']
// Copies `src` (and the tests' pilots) to the folder (put it under the gitignored shots/, so it finds three) with the fights patched in, and
// tells how long each lasts with: node tests/tools/bossfights.mjs carrier dreadnought --src <out dir>/src --sector 1,4,8,12
// and what they land: node tests/tools/fightsectors.mjs carrier --root <out dir> --sectors 1,8 --pilots strafer,ace
// What it has: both hulls at their new size as solids, their parts by form where plan.js puts them, one kind of guard a
// phase (the next phase's shut away and untouchable, the last one's gone at the mark), strikes off the deck, the rolling broadside with its warning, the
// beam in the last phase alone. What it leaves out: the roll, keel charges, escorts, the weak point's extra, every look.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARRIER, DREADNOUGHT } from './plan.js';

const here = dirname(fileURLToPath(import.meta.url)), [to, json] = process.argv.slice(2);
/** Each form's hull, how hard it hardens (`knee`, `free`, shares of the full hull a second) and its guards' hulls: phase 1's and phase 2's. */
const FORMS = {
  carrier: { 1: { hull: 1300, knee: 0.0115, free: 0.0085, guards: [80, 130] }, 2: { hull: 1380, knee: 0.008, free: 0.0075, guards: [70, 160] }, 3: { hull: 1380, knee: 0.0044, free: 0.0066, guards: [55, 120] } },
  dreadnought: { 1: { hull: 1400, knee: 0.014, free: 0.01, guards: [110, 110] }, 2: { hull: 1400, knee: 0.008, free: 0.0075, guards: [110, 110] }, 3: { hull: 1400, knee: 0.0044, free: 0.0066, guards: [85, 85] } },
};
const given = JSON.parse(json ?? '{}');
for (const [ship, forms] of Object.entries(given)) for (const [form, v] of Object.entries(forms)) Object.assign(FORMS[ship][form], v);

const root = resolve(here, '../../..'), out = join(resolve(to), 'src');
rmSync(resolve(to), { recursive: true, force: true });
cpSync(join(root, 'src'), out, { recursive: true });
cpSync(join(root, 'tests'), join(resolve(to), 'tests'), { recursive: true, filter: (f) => !/\.test\.js$|\/(tools|fixtures|snapshots)$/.test(f) }); // the pilots, to fly it
const patch = (file, ...changes) => {
  let s = readFileSync(join(out, file), 'utf8');
  for (const [from, into] of changes) { if (!s.includes(from)) throw new Error(`${file}: no "${from.slice(0, 80)}"`); s = s.replace(from, () => into); }
  writeFileSync(join(out, file), s);
};

const R = 217, gunSize = 13 / R, up = [0, 1, 0];
/** A form's part mounts. `stage`: the phase it guards. */
const mounts = {
  carrier: (form) => [
    ...CARRIER.guns.slice(0, CARRIER.forms[form].guns).map((pos) => ({ kind: 'turret', pos, normal: up, size: gunSize, stage: 1, cone: Math.cos((80 * Math.PI) / 180) })),
    ...CARRIER.bays.slice(0, CARRIER.forms[form].bays).map((pos) => ({ kind: 'hangar', pos, normal: [Math.sign(pos[0]), 0, 0], size: 24 / R, stage: 2 })),
  ],
  dreadnought: (form) => [
    ...[1, -1].flatMap((s) => DREADNOUGHT.forms[form].guns.map((i, order) => ({ kind: 'broadside', pos: [s * DREADNOUGHT.guns[i][0], DREADNOUGHT.guns[i][1] + 6, DREADNOUGHT.guns[i][2]], normal: [s, 0, 0], size: 16 / R, cone: Math.cos((75 * Math.PI) / 180), order }))),
    ...[1, -1].flatMap((s) => DREADNOUGHT.slabs.slice(0, form + 1).map(([x, y, z]) => ({ kind: 'vent', pos: [s * x, y, z], normal: [s, 0, 0], size: 24 / R, stage: 1 }))),
    ...DREADNOUGHT.tubes.map((pos) => ({ kind: 'vent', pos, normal: up, size: 13 / R, stage: 2 })),
    ...DREADNOUGHT.turrets.map((pos) => ({ kind: 'turret', pos, normal: [0, Math.sign(pos[1]), 0], size: 11 / R })),
  ],
};
/** What each hull collides as: a centre and half sizes. */
const boxes = {
  carrier: [[0, -8, -140, 18, 20, 50], [0, -10, 0, 31, 27, 95], [0, -8, 135, 28, 24, 45], [0, 18, -160, 38, 4, 50], [0, 18, 40, 45, 4, 146], [41, 34, 76, 12, 14, 44], [41, 54, 66, 10, 12, 24], [0, -48, -62, 9, 14, 32], [0, -8, 192, 20, 18, 12]],
  dreadnought: [[0, -9, -62, 28, 30, 62], [0, -9, 50, 31, 34, 62], [0, -8, 138, 27, 26, 38], [0, 12, 12, 53, 5, 140], [0, 26, 14, 19, 10, 138], [0, 48, 100, 14, 18, 34], [0, 68, 96, 11, 12, 18], [0, -3, -165, 21, 20, 46], [0, -3, -215, 11, 12, 12]],
};
const design = (ship, o) => `() => ({ design: 'trial', parts: [part('hull', 'box', [60, 60, 400], [0, 0, 0])], engines: [], guns: ${JSON.stringify(o.guns)}, boxes: ${JSON.stringify(boxes[ship])},
  mounts: ${JSON.stringify({ 1: mounts[ship](1), 2: mounts[ship](2), 3: mounts[ship](3) })}[globalThis.TRIAL_FORM ?? 1], pivots: ${o.pivots}, reach: ${R}, ${o.more} })`;
patch('gen/shipplan.js',
  ['carrier: [61, 70], turret', `carrier: [${R}, ${R}], turret`], ['dreadnought: [70, 80], vent', `dreadnought: [${R}, ${R}], vent`],
  ['carrier: [carrierDesign], turret', `carrier: [${design('carrier', { guns: CARRIER.flak, pivots: `${JSON.stringify(CARRIER.flak)}.map((at, i) => ({ ...HULL_FLAK_MOUNT, at, up: [Math.sign(at[0]) * 0.7, Math.sign(at[1]) * 0.7, 0], kick: 1, guns: [i] }))`, more: `launchers: ${JSON.stringify([1, -1].flatMap((s) => [-14, -5, 5, 14].map((z) => [s * 37, 0, z])))}, hatches: ${JSON.stringify(CARRIER.hatches)}` })}], turret`],
  ['dreadnought: [dreadnoughtDesign], vent', `dreadnought: [${design('dreadnought', { guns: DREADNOUGHT.tubes, pivots: `[{ ...HATCH_MOUNT, at: ${JSON.stringify(DREADNOUGHT.tubes[1])}, guns: [0, 1, 2] }]`, more: 'emitter: [0, -3, -222]' })}], vent`]);

patch('sim/boss.js',
  ['twin = null }) {', 'twin = null, stage = undefined }) {'], ['section, shields, bay, doors, twin,', 'section, shields, bay, doors, twin, stage,'],
  ['{ at: 0.6, launch: 6', '{ at: 0.65, launch: 6'], ['{ at: 1, cooldown: 6, passes: 1, arc: (80', '{ at: 1, cooldown: Infinity, passes: 1, arc: (80'], ['passes: 2, arc: (120 * Math.PI) / 180, split: 1, salvo: 12', 'passes: 2, arc: (120 * Math.PI) / 180, split: 1, salvo: Infinity'],
  ['{ at: 0.6, cooldown: 4.5, passes: 1, arc: (80 * Math.PI) / 180, split: 1, salvo: 15', '{ at: 0.65, cooldown: Infinity, passes: 1, arc: (80 * Math.PI) / 180, split: 1, salvo: 9'],
  ['closes: 250', 'closes: 420']);
patch('sim/world.js',
  // Its flares: from the open bays of the side you are off, never at a ship over its deck.
  ['    const side = threatSide(ship);\n    if (side === 0) return;', `    const side = threatSide(ship), over = _v.copy(player.flight.position).sub(ship.flight.position).applyQuaternion(ship.flight.quaternion.clone().invert());
    if (side === 0 || ship.phase !== 2 || over.y > 22 || !ship.parts.some((p) => p.alive && p.mount.stage === 2 && Math.sign(p.mount.offset.x) === side)) return;`],
  ['damage: tuning.enemyBoltDamage * damageScale(ship), owner', "damage: tuning.enemyBoltDamage * (ship.role === 'broadside' ? [0, 1.25, 1, 1][globalThis.TRIAL_FORM] : 1) * damageScale(ship), owner"],
  ['life: ENEMY_BOLT_LIFE, radius: BOLT_RADIUS,\n        damageKind: fireOf(ship)', "life: ENEMY_BOLT_LIFE, radius: ship.role === 'broadside' ? 3 : BOLT_RADIUS,\n        damageKind: fireOf(ship)"], // great shells
  // More guns, each slower, so a longer fight costs about what today's does.
  ['ROLE_STATS[e.role].fireInterval * (e.mount ? phaseOf(e.mount.host).fire : 1));', "ROLE_STATS[e.role].fireInterval * (e.mount ? phaseOf(e.mount.host).fire * (e.role === 'turret' ? [0, 0.7, 0.8, 1.1][globalThis.TRIAL_FORM] : 1) : 1));"],
  ['const pay = bossPay(role, sim.sector ?? 1);', `const pay = bossPay(role, sim.sector ?? 1), at = sim.curve ?? sim.sector ?? 1;
      globalThis.TRIAL_FORM = at >= 8 ? 3 : at >= 4 ? 2 : 1;
      ROLE_STATS.turret.guard = role === 'carrier'; // the Dreadnought's small ones guard nothing
      const form = (${JSON.stringify(FORMS)})[role]?.[globalThis.TRIAL_FORM];`],
  ['host.dmg.staying = createStaying(host.dmg.hullMax, ROLE_STATS[role].knee, BOSS_PHASES[role].slice(1).map((p) => p.at), ROLE_STATS[role].free);',
    `if (form) {
        const k = sim.difficulty.hull;
        host.dmg.hull = host.dmg.hullMax = form.hull * k;
        for (const p of host.parts) if (p.mount.stage) { p.dmg.hull = p.dmg.hullMax = form.guards[p.mount.stage - 1] * k; if (p.mount.stage > 1) p.hidden = true; }
      }
      host.dmg.staying = createStaying(host.dmg.hullMax, form?.knee ?? ROLE_STATS[role].knee, BOSS_PHASES[role].slice(1).map((p) => p.at), form?.free ?? ROLE_STATS[role].free);`],
  ['host.parts.filter((p) => ROLE_STATS[p.role].guard).length) * d.hullMax', 'host.parts.filter((p) => (host.parts.some((q) => q.mount.stage) ? p.mount.stage === host.phase : ROLE_STATS[p.role].guard)).length) * d.hullMax'],
  ['if (ROLE_STATS[ship.role].guard && host?.alive) tearHull', 'if ((ROLE_STATS[ship.role].guard || ship.mount?.stage) && !ship.mount.shed && host?.alive) tearHull'],
  ['const shed = phaseOf(boss).shed;', `for (const p of [...boss.parts]) {
      if (p.mount.stage < phase && p.alive) { p.mount.shed = true; destroy(p, null); } // what is left of the last phase's guards goes with it
      if (p.mount.stage === phase) p.hidden = false;
    }
    const shed = phaseOf(boss).shed;`],
  // Its armour, and its weak point (half the shots on it), count after the hardening, so guards first is the quicker way.
  ['(armoured ? BOSS_ARMOR : 1) * shelled', '(ship === sim.boss && ship.parts.some((p) => p.mount.stage) ? ((ship.dmg.staying.take = armoured ? BOSS_ARMOR : ship.phase === 3 ? 1 + 0.5 * (globalThis.TRIAL_WEAK ?? 0.5) : 1), 1) : armoured ? BOSS_ARMOR : 1) * shelled'],
  ['const armoured = ship === sim.boss && ship.parts.some((p) => p.alive && ROLE_STATS[p.role].guard);', 'const armoured = ship === sim.boss && ship.parts.some((p) => p.alive && !p.hidden && (p.mount.stage ? p.mount.stage === ship.phase : ROLE_STATS[p.role].guard && !ship.parts.some((q) => q.mount.stage)));'],
  ["if (!ship.alive || arriving(ship)) return; // nothing hurts", "if (!ship.alive || arriving(ship) || (ship.hidden && ship.mount?.stage)) return; // nothing hurts"],
  ['    scramble,\n', `    scramble,
    deck: (host) => { // two fighters off the catapults
      const out = forwardOf(host.flight.quaternion, new Vector3());
      for (const x of [-21, 21]) {
        if (host.fighters >= CARRIER_FIGHTERS) return;
        const dart = sim.spawnEnemy('dart', hullPoint(host, new Vector3(x, 29, -140), new Vector3()), host.flight.quaternion.clone(), host.fighterLook, { fenced: true });
        if (!dart) return;
        dart.carrier = host.id;
        dart.flight.velocity.copy(out).multiplyScalar(90).add(host.flight.velocity);
        host.fighters++;
      }
    },
`]);
patch('sim/damage.js', ['harden(d.staying, rest) : rest)', 'harden(d.staying, rest) * (d.staying.take ?? 1) : rest)']);
// Its deck guns are heavy: they turn too slowly for a ship close by.
patch('sim/pivots.js', ['spec = ship.plan.pivots[k], p = ship.pivots[k];\n  const [yaw, pitch] = anglesFor(ship, k, want, _angles);\n  const dy', 'p = ship.pivots[k], base = ship.plan.pivots[k];\n  const spec = ship.role === \'turret\' && ship.mount?.stage ? { ...base, rate: globalThis.TRIAL_RATE ?? [0.7, 0.5] } : base;\n  const [yaw, pitch] = anglesFor(ship, k, want, _angles);\n  const dy'],);
// A pilot low over its deck is not in its way.
patch('sim/course.js', ['  const crossed = course.age > REST\n', "  const over = _w.copy(mark).sub(at).applyQuaternion(ship.flight.quaternion.clone().invert());\n  const crossed = !((ship.role === 'carrier' || ship.role === 'dreadnought') && Math.abs(over.x) < 60 && over.y > 0 && over.y < 140 && Math.abs(over.z) < 230) && course.age > REST\n"]);
patch('sim/ai.js',
  ['  let bays = 0;\n', '  if (ship.parts.some((p) => p.mount.stage)) return ship.phase === 3;\n  let bays = 0;\n'],
  ["turret: { class: 'armoured', big: true, hull: 70, shield: 0, fireInterval: 0.9,", "turret: { class: 'armoured', big: true, hull: 70, shield: 0, fireInterval: 0.9, guard: true,"],
  ['reach: 470, round: (80 * Math.PI) / 180, moved: 450, run: 40, turn: 20 }', 'reach: 600, round: (70 * Math.PI) / 180, moved: 560, run: 40, turn: 24 }'],
  ['pitchRate: 0.2, yawRate: 0.2, rollRate: 0.3, alignRate: 0.4', 'pitchRate: 0.12, yawRate: 0.12, rollRate: 0.2, alignRate: 0.3'],
  ['reach: 440, round: (80 * Math.PI) / 180, moved: 450, run: 40, turn: 38, swing: 160', 'reach: 580, round: (70 * Math.PI) / 180, moved: 560, run: 38, turn: 26, swing: 200'],
  ['pitchRate: 0.18, yawRate: 0.18, rollRate: 0.3, alignRate: 0.35', 'pitchRate: 0.1, yawRate: 0.1, rollRate: 0.2, alignRate: 0.28'],
  ['if (ai.timer > 0 || !host.ai.course.run || !sim.player.alive) return HOLD;', 'if (ship.hidden || ai.timer > 0 || !host.ai.course.run || !sim.player.alive) return HOLD;'],
  ["  if (hullFlak(ship, sim, pace.flak, dt)) return { ...c, act: 'hullFlak' };", `  ai.deck = Math.max(0, (ai.deck ?? 4) - dt);
  if (ship.phase === 1 && ai.deck === 0 && sim.player.alive) { ai.deck = pace.launch; return { ...c, act: 'deck' }; }
  if (hullFlak(ship, sim, pace.flak * [0, 0.7, 0.8, 0.9][globalThis.TRIAL_FORM], dt)) return { ...c, act: 'hullFlak' };`],
  ["hull: 170, shield: 0, fireInterval: 0.12, boltSpeed: 420", "hull: 170, shield: 0, fireInterval: 0.12, boltSpeed: 640"], ['boltSpeed: 640, spread: 1', 'boltSpeed: 640, spread: 0.4'],
  ['if (beam.mode === \'idle\') {', "if (pattern.cooldown === Infinity) { beam.mode = 'idle'; beam.timer = 3; return false; }\n  if (beam.mode === 'idle') {"],
  ['VOLLEY_SHOTS = 3', 'VOLLEY_SHOTS = 3; const ROLL_EVERY = { 1: [6, 6, 5, 8], 2: [7, 7, 6, 9], 3: [8, 8, 7, 10] }'], // a great gun's three barrels
  // It turns to you a side that still has something standing: the Carrier a bay to launch from, the Dreadnought its armour.
  ['    if (_way.dot(forwardOf(f.quaternion, _nose)) < 0) _way.negate();\n', '    const left = freshSide(ship, t);\n    if (left ? _way.x * (f.position.z - t.position.z) - _way.z * (f.position.x - t.position.x) < 0 !== left > 0 : _way.dot(forwardOf(f.quaternion, _nose)) < 0) _way.negate();\n'],
  ['export function lastStand(ship) {', `function freshSide(ship, t) {
  const has = [1, -1].filter((s) => ship.parts.some((p) => p.alive && p.mount.stage === ship.phase && p.mount.offset.x * s > 0));
  if (!has.length || ship.parts.every((p) => p.mount.stage !== ship.phase || Math.abs(p.mount.offset.x) < 1)) return 0;
  const now = Math.sign(rightOf(ship.flight.quaternion, new Vector3()).dot(new Vector3().copy(t.position).sub(ship.flight.position))) || 1;
  return has.includes(now) ? now : has[0];
}
export function lastStand(ship) {`],
  ['  ai.flares = Math.max(0, ai.flares - dt);\n', `  ai.flares = Math.max(0, ai.flares - dt);
  const fresh = ship.phase === 2 ? freshSide(ship, target(sim)) : 0, to = target(sim).position, at = ship.flight.position;
  if (fresh && at.distanceTo(to) < 600) {
    const u = new Vector3().copy(to).sub(at).setY(0).normalize(), way = new Vector3(0, 1, 0).cross(u).multiplyScalar(fresh);
    if (roomAlong(ship, way, 600, ROLE_STATS.carrier.course, ROLE_STATS.carrier.flight, sim)) {
      Object.assign(c, steer(ship, sim, way, 0.5));
      ai.course.run = way.dot(forwardOf(ship.flight.quaternion, new Vector3())) > 0.94;
    }
  }
`],
  // It lies with its side to you while you are in reach and it has its broadsides, and goes back to its legs past that.
  ['  if (sealed) {\n', '  if (sealed || (phase.cooldown === Infinity && far > 330 && far < course.reach)) {\n'],
  // One side's guns together: WARN of warning, their barrels following you until LOCK before the first shot; then each gun,
  // bow to stern, fires on where you would be as its own shells reach you had you flown on as you were at the lock.
  ['  const c = track(ship, sim, dt) < ON_AIM ? FIRE : HOLD;\n  if (ai.volley > 0) {', `  const host = ship.mount.host;
  if (host.role === 'dreadnought') {
    const side = Math.sign(ship.mount.offset.x), t = target(sim), WARN = 1.2, LOCK = 0.5;
    const wall = ((host.walls ??= {})[side] ??= { rest: 2, from: -Infinity, at: -1, seen: null, turn: new Vector3(), locked: false, pos: new Vector3(), vel: new Vector3(), bend: new Vector3() });
    if (wall.at !== sim.time) {
      wall.at = sim.time;
      readTurn(wall, t, dt);
      wall.rest -= dt;
      if (wall.rest <= 0) { wall.from = sim.time + WARN; wall.rest = ROLL_EVERY[globalThis.TRIAL_FORM][host.phase]; wall.locked = false; }
      if (!visible(sim, host) || t.position.distanceTo(host.flight.position) > 650) { wall.rest = Math.max(wall.rest, 0.5); if (!wall.locked) wall.from = -Infinity; } // it needs to see you, in reach
      if (!wall.locked && sim.time >= wall.from - LOCK) { wall.locked = true; wall.pos.copy(t.position); wall.vel.copy(t.velocity); wall.bend.copy(wall.turn); }
    }
    if (!wall.locked || sim.time > wall.from + 4) return track(ship, sim, dt), HOLD;
    const fires = wall.from + 0.3 * ship.mount.order, into = sim.time - fires, burst = VOLLEY_SHOTS * ROLE_STATS.broadside.fireInterval;
    const from = pivotPoint(ship, 0, _c), at = Math.max(sim.time, fires), fly = wall.pos.distanceTo(from) / boltSpeed(ship, sim);
    const way = curveAhead(wall.pos, wall.vel, wall.bend, at + fly - wall.from + LOCK, new Vector3()).addScaledVector(host.flight.velocity, -fly - Math.max(0, fires - sim.time)).sub(from).normalize();
    let off = 0;
    for (let k = 0; k < ship.pivots.length; k++) off = Math.max(off, turnPivot(ship, k, way, dt));
    return into >= 0 && into < burst && off < ON_AIM ? FIRE : HOLD;
  }
  const c = track(ship, sim, dt) < ON_AIM ? FIRE : HOLD;
  if (ai.volley > 0) {`]);
// The scripted pilot goes round to a bay sooner: from above, the deck's edge hides one from it.
const kit = join(resolve(to), 'tests/bosstimekit.js');
writeFileSync(kit, readFileSync(kit, 'utf8').replace('const FACING = 0.1;', 'const FACING = 0.35;'));
console.log(`the trial is in ${resolve(to)}`);
