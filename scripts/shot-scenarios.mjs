// The scenarios of `npm run shot -- <name>` (see scripts/shot.mjs): each a short list of steps that sets up a game
// state and takes PNGs. To add one, add an entry to SCENARIOS below: `describe` is its one line in `--list`, `steps(ctx)`
// returns the steps, `ctx` being `{ side, seed, sector }` from the command line.
//
// A step is one of
//   { click: selector }            click the first match (waits for it)
//   { key: 'KeyI' }                press a key by its `code`; 'Tab+KeyJ' with Tab held (the game's debug keys, see src/input/debugkeys.js)
//   { key: 'KeyL', until: 'js', max: 12 }  press it again until the page expression is true (at most `max` presses)
//   { wait: ms }                   real time, for CSS and DOM settling
//   { call: 'js' }                 run an expression in the page (`window.starwake` is the game's debug handle; await works)
//   { settle: seconds }            run that much game time in fixed steps and draw one frame (loop paused: the same every run)
//   { hover: selector }            move the mouse over the first match
//   { shot: 'name' }               save a PNG, `<out>/<scenario>-<name>.png`; `say`: its label on the sheet, in words; `of`: a selector, for that part of the page
//                                  alone, or `tall` pixels of it from its top
// A scenario's own `sheet`, `{ columns, kb }`: more than two shots to a row of its `--sheet`, a larger file (for a sheet the owner is shown).
// `fail` in a `call`'s result string (a thrown error, or a returned string starting "FAIL") stops the run.

import { SEATS } from '../src/gen/warships/crescent.js';
import { hulkSide } from '../src/gen/hulks.js';
import { SATELLITE_DESIGNS } from '../src/gen/satellites.js';
import { CITY_FROM, planSector, seedFor } from '../src/gen/scene.js'; // the first sector with a city biome
import { fillTerritory } from '../src/sim/territory.js';
import * as palettes from '../src/gen/palettes.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { OWN_UPGRADES } from '../src/sim/capitalstate.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { ENEMY_MINE } from '../src/sim/world.js';
import { WAR_UNITS } from '../src/sim/warunits.js';
import { planCity } from '../src/gen/city.js';
import { planLava } from '../src/gen/places/lava.js';
import { GATES, OUTPOSTS, POST_FLOOR, gateAt, onPost } from '../src/gen/baseplan.js';
import { BASE_VIEWS } from '../src/render/base/showing.js';

const SIDE_CHOICE = (side) => `#sides button[data-side="${side}"]`;

/**
 * Two pilots given something to remember (memory.js), as a few banked runs would leave them: the first of the side you
 * fight shot down by you and shooting you down, and the first of your own after losing a friend to them, and trusting you.
 */
const REMEMBERED = `(() => {
  const war = starwake.progress.war, c = war.campaign, mine = starwake.progress.side;
  const [mate] = c.rosters[mine], [foe, friend] = c.rosters[c.sides.find((s) => s !== mine)];
  const here = { front: c.front.name };
  war.flown = 7;
  foe.record = { runs: 7, kills: 5, downed: 2, you: { kills: 1, downed: 2, wing: 0 } };
  mate.record = { runs: 7, kills: 12, downed: 1, you: { kills: 0, downed: 0, wing: 5 } };
  foe.deeds = [
    { what: 'got', who: 'you', at: 7, ...here, sector: 9 },
    { what: 'fell', who: 'you', at: 5, ...here, sector: 8, n: 2 },
    { what: 'got', who: mate.id, name: mate.callsign, at: 2, front: 'A front long gone', sector: 6 },
  ];
  mate.deeds = [
    { what: 'got', who: friend.id, name: friend.callsign, at: 6, ...here, sector: 4 },
    { what: 'lost', who: 'gone', name: 'LARK', by: foe.id, at: 5, ...here, sector: 8 },
    { what: 'fell', who: foe.id, name: foe.callsign, at: 2, ...here, sector: 6 },
  ];
  mate.trust = 2;
  return 'ok';
})()`;

/** `n` nemeses finished, whatever you fly for. */
const BEATEN = (n) => `(() => {
  const titles = ['the Patient', 'Wingtaker', 'the Regular', 'One-Each', 'the Old Friend', 'the Long Memory'];
  starwake.progress.war.beaten = titles.slice(0, ${n}).map((title, i) => ({ name: 'Magnar Kolvane', callsign: ['PYRE', 'SABLE', 'VESPER', 'RUNE', 'TIDE', 'SLAG'][i], side: starwake.progress.side === 'hegemony' ? 'compact' : 'hegemony', title, front: 'Varga Shoals', at: 6 - i }));
  return 'ok';
})()`;

/**
 * A score to settle and a nemesis (story.js), over REMEMBERED: the first of the side you fight is your nemesis, twice
 * beaten, and comes for you; the second, a mate of yours; and `n` nemeses are finished before them.
 */
const NEMESIS = (n) => `(() => {
  ${REMEMBERED};
  const war = starwake.progress.war, c = war.campaign, mine = starwake.progress.side, theirs = c.sides.find((s) => s !== mine);
  const [mate] = c.rosters[mine], [foe, second] = c.rosters[theirs];
  c.squadron[mine] = c.rosters[mine].slice(0, 3).map((p) => p.id);
  foe.nemesis = { title: 'the Closer', falls: 2 };
  foe.deeds = [{ what: 'fell', who: 'you', at: 7, front: c.front.name, sector: 9 }, ...foe.deeds.slice(0, 2)];
  second.deeds = [{ what: 'fell', who: mate.id, name: mate.callsign, at: 6, front: c.front.name, sector: 4 }];
  return ${BEATEN(n)};
})()`;

/** Press the `n`th `selector`, then scroll the dossier it opens into view. */
const OPEN_DOSSIER = (selector, box) => ({ call: `(async () => {
  const t = document.querySelector('${selector}');
  if (!t) return 'FAIL: no ${selector}';
  t.click();
  await new Promise((r) => setTimeout(r, 200));
  const d = document.querySelector('${box}');
  if (!d || !d.textContent.includes('Remembers')) return 'FAIL: nothing remembered in ${box}';
  d.querySelector('.dossier').scrollIntoView({ block: 'center' });
  return 'ok';
})()` });

/**
 * Launch a run from the dock: the seeded random numbers restart at `seed` in the same breath as the click, and the loop
 * is paused at once, so the sector's seed and everything after it come from game steps only, not from frame timing.
 */
const launchRun = (side, sector) => [
  { click: '#screen' },
  { click: SIDE_CHOICE(side) },
  { wait: 400 },
  ...launchFromDock(sector),
];
/** The launch itself, from the dock (see launchRun). */
const launchFromDock = (sector) => [
  { call: `(() => { window.__shotReseed(window.__shotSeed); document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); starwake.settleJump(); return 'launched'; })()` },
  ...(sector > 1 ? [{ call: `starwake.jumpToSector(${sector}) || 'FAIL: jumpToSector refused'` }] : []),
  { settle: 1 },
];

const invincible = [
  { key: 'KeyI' },
  { call: `starwake.sim.invincible ? 'ok' : 'FAIL: not invincible'` },
];

/** The Gate alone in a blue sky, lit as its design's pictures are (docs/mockups/starwake-boss/design.js), still in stage `stage`. */
const LAST_BOSS = (stage) => `(() => {
  const sw = starwake;
  if (!sw.jumpToSector(6, { planet: false, twist: null, battle: null, boss: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: 6562 })) return 'FAIL: no sector'; // (SKIES.blue, tests/tools/gamepage.mjs)
  const sim = sw.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor, star = sim.plan.star.pos, up = new V(0, 1, 0);
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  const all = sw.gfx.scene.children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false; // its rocks and hulks
  const turn = new Q().setFromAxisAngle(up, 2.5 - Math.atan2(star[0], -star[2])), at = (p) => new V(...p).applyQuaternion(turn);
  const boss = sim.spawnBoss(new V(), 'greatgate'); boss.ai.rest = 1e9; // it attacks nobody
  const me = at([4000, 4000, 4000]), M = sw.gfx.camera.matrix.constructor;
  sw.view.poseOf(sim.player).traverse((o) => o.layers.set(5)); // you, where the picture is taken from, not in it
  /** It held facing \`yaw\` about, rolled \`spin\`, you far off, \`seconds\` on in \`steps\` steps a second. */
  const hold = (yaw, spin, seconds, steps = 30) => {
    for (let t = 0; t < seconds; t += 1 / steps) {
      f.position.copy(me); f.velocity.set(0, 0, 0);
      boss.arrival = 0; boss.flight.velocity.set(0, 0, 0); boss.flight.position.set(0, 0, 0);
      boss.flight.quaternion.copy(turn).multiply(new Q().setFromAxisAngle(up, yaw)).multiply(new Q().setFromAxisAngle(new V(0, 0, 1), spin));
      sw.advance(1 / steps);
    }
  };
  boss.ai.fly.hold = { way: new V(0, 0, 1), face: new V(0, 0, 1), pace: 0, spin: 0 }; boss.ai.wheels = boss.ai.spins = 0;
  /** Seen from \`eye\` toward \`look\` of the stage. */
  const see = (eye, look, fov, yaw, spin) => {
    const cam = sw.gfx.camera;
    me.copy(at(eye)); f.quaternion.setFromRotationMatrix(new M().lookAt(me, at(look), up)); me.addScaledVector(up, 40); sw.aim.reset(f.quaternion);
    hold(yaw, spin, 0.03); // (what is drawn by how near you are)
    cam.position.copy(at(eye)); cam.up.copy(up); cam.lookAt(at(look)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    sw.view.redraw(); sw.view.redraw(); sw.gfx.render();
  };
  window.__lastBoss = { sim, boss, hold, see, stageOf: (p) => p.clone().applyQuaternion(turn.clone().invert()).toArray() };
  hold(Math.PI, 0, 0.1);
  sim.wearGate(${stage}, true);
  hold(Math.PI, 1.9, 0.5);
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'stage ' + boss.ai.at;
})()`;
/** Its parts `names` ("role arc") shot off it, their gaps a third shut. */
const LAST_BOSS_LOSES = (...names) => `for (const name of ${JSON.stringify(names)}) {
    const [role, arc] = name.split(' '), p = boss.parts.find((x) => x.alive && x.role === role && x.mount.joint.endsWith(arc));
    p.dmg.hull = 0.01;
    for (const s of p.hull.solids) for (const way of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]]) { const w = p.flight.position.clone().set(...way), c = s.center.clone().applyQuaternion(p.flight.quaternion).add(p.flight.position); if (p.alive) { sim.projectiles.spawn({ pos: c.addScaledVector(w, 250), vel: w.clone().multiplyScalar(-900), damage: 1, owner: 'player', life: 0.4, radius: 0.6 }); hold(Math.PI, 1.9, 0.4); } }
    if (p.alive) return 'FAIL: ' + name + ' still stands';
  }
  boss.ai.gaps.forEach((g) => { if (g.state === 'gap') g.shut = 0.33; })`;
/** …turned `yaw` about and rolled `spin`, `then` done to it, seen from `eye` (its face is to +Z of the stage at half a turn), or, `of` a part ("role arc"), from so far off that. */
const LAST_BOSS_FROM = (eye, { look = [0, 0, 0], fov = 44, yaw = Math.PI, spin = 1.9, then = '', on = 0.1, of = null } = {}) => `(() => {
  const { sim, boss, hold, see, stageOf } = window.__lastBoss;
  hold(${yaw}, ${spin}, 0.05); ${then}; hold(${yaw}, ${spin}, ${on});
  const mid = ${JSON.stringify(of)} ? stageOf(boss.parts.find((p) => p.role + ' ' + p.mount.joint.slice(-1) === '${of}').flight.position) : [0, 0, 0], from = (p) => p.map((v, i) => v + mid[i]);
  see(from(${JSON.stringify(eye)}), from(${JSON.stringify(look)}), ${fov}, ${yaw}, ${spin});
  return 'ok';
})()`;

/** The fight over your base flown on `seconds`, you out of its way. */
const PASS_OVER_BASE = (seconds) => `(() => {
  const { sim } = starwake, f = sim.player.flight;
  for (let t = 0; t < ${seconds}; t += 0.5) { f.position.set(-60, 420, 380); f.velocity.set(0, 0, 0); starwake.advance(0.5); }
  return sim.baseFight.fliers.length + ' fliers, ' + sim.baseFight.landings.map((k) => k.phase).join(' ') + ', ' + sim.baseFight.vehicles.length + ' vehicles';
})()`;
/** A twentieth of a second with your ship (`f`) hung at `eye` and turned to `at`. */
const HANG = (eye, at) => `f.position.set(...${eye}); f.velocity.set(0, 0, 0);
          f.quaternion.setFromRotationMatrix(new starwake.gfx.camera.matrix.constructor().lookAt(f.position, ${at}, f.position.clone().set(0, 1, 0)));
          starwake.aim.reset(f.quaternion);
          starwake.advance(0.05);`;
/** A frame of it from `eye` to `at`, the camera alone moved. */
const SEE_BASE = (eye, at) => `(() => {
  const { gfx, view } = starwake, cam = gfx.camera;
  cam.position.set(${eye}); cam.lookAt(${at}); cam.updateMatrixWorld();
  view.redraw();
  gfx.render();
  return 'ok';
})()`;

/** Skip waves until the boss is in the sector, then let it fly in. */
const BOSS_IN = `(() => {
  for (let i = 0; i < 40 && !starwake.sim.boss; i++) { starwake.sim.skipWave(); starwake.advance(2); }
  if (!starwake.sim.boss) return 'FAIL: no boss after 40 skips (phase ' + starwake.sim.phase + ', boss ' + starwake.run.boss + ')';
  starwake.advance(6);
  return 'boss ' + starwake.sim.boss.role;
})()`;

/**
 * From sector n up, jump to the sector and open its route cards, until the cards hold both a boss line and a boss-less
 * (final wave) one. The same seed finds the same sector.
 */
const ROUTE_WITH_BOTH = (from) => `(() => {
  const kinds = () => [...document.querySelectorAll('.route-dest')].map((b) => { b.focus(); return [...document.querySelectorAll('.route-detail .route-line')].map((li) => li.dataset.kind); }).flat();
  for (let n = ${from}; n < ${from} + 60; n++) {
    starwake.jumpToSector(n);
    starwake.warpToRoute();
    const k = kinds();
    document.activeElement?.blur();
    if (k.includes('boss') && k.includes('finale')) return 'cards of sector ' + n + ' hold both';
  }
  return 'FAIL: no sector with both a boss and a boss-less card';
})()`;

/**
 * The warp screen's map as it is met: a run launched for `side` (null: of no side) with the line at +18, four sectors of it flown (the way picks its
 * destinations in turn), then the route from later sectors with three, four and five destinations, the fifth a world in open space, one of them read.
 */
const WARP_MAP = (side, sector) => [
  { click: '#screen' }, { click: SIDE_CHOICE(side ?? 'compact') }, { wait: 400 },
  { call: `(() => { const p = starwake.progress; p.side = ${JSON.stringify(side)}; p.war.campaign.line = ${side === 'hegemony' ? -18 : 18}; return 'ok'; })()` },
  ...launchFromDock(1), ...invincible,
  ...[0, 1, 2, 3].flatMap((i) => [
    { call: `starwake.warpToRoute() ? 'ok' : 'FAIL: no route in mode ' + starwake.mode` },
    { wait: 200 }, // the mouse is let go
    { call: `(() => {
      for (let f = 0; f < 95; f++) starwake.advance(1 / 60); // until the cards can be chosen
      const all = document.querySelectorAll('.route-dest:not([data-base])'); // your base's card flies no sector
      all[${i} % all.length].click();
      starwake.settleJump();
      return starwake.run.sector === ${i + 2} ? 'ok' : 'FAIL: in sector ' + starwake.run.sector;
    })()` },
    { wait: 200 },
  ]),
  ...[3, 4, 5].flatMap((count) => [
    { call: `(() => {
      const world = { index: 9, sectorSeed: 1, environment: 'belt', planet: true, biome: 'ocean', boss: null, twist: null, mix: { kind: 'solo' }, territory: { kind: 'open', sides: ['rogue'] }, capital: null, battle: null, spaceWaves: 1 };
      for (let n = ${sector > 1 ? sector : 8}; n < ${sector + 80}; n++) {
        starwake.jumpToSector(n, { territory: { kind: 'yours', sides: ['${side === 'compact' ? 'hegemony' : 'compact'}'] } });
        starwake.sim.ship = { ...starwake.sim.ship, perks: { ...starwake.sim.ship.perks, routeExtra: ${count === 3 ? 0 : 2} } }; // a rank's extra cards
        starwake.warpToRoute(${count === 5 ? '[world]' : '[]'});
        if (document.querySelectorAll('.route-dest:not([data-base])').length === ${count} && document.querySelectorAll('.war-map-dot').length === 3) { document.querySelector('.route-dest:not([data-base])').focus(); return 'from sector ' + n; }
      }
      return 'FAIL: no such route';
    })()` },
    { settle: 4 }, { call: `Promise.all(document.querySelector('.route-box').getAnimations().map((a) => a.finished)).then(() => 'faded in')` }, { shot: `${side ?? 'none'}-${count}` },
  ]),
];

/** Focus the route destination whose card has a line of `kind`, so its card shows. */
const FOCUS_CARD = (kind) => `(() => {
  for (const b of document.querySelectorAll('.route-dest')) {
    b.focus();
    if (document.querySelector('.route-detail .route-line[data-kind="${kind}"]')) return 'showing a ${kind} card';
  }
  return 'FAIL: no ${kind} card';
})()`;

/**
 * For the capital's life shots (see docs/superpowers/specs/2026-12-21-living-capitals-design.md §4): your ship held
 * `off` from a point on the flank of the capital `pick` (a page expression over `sim`) picks, looking at it, `frames`
 * steps of `dt`, `hold` (page code, run each step) keeping what the state needs where it is. `flank` is 1 starboard,
 * -1 port, 'lit' the one the star lights or 'shaded' the other; `along` is the point's place along the ship (its z).
 * A near one (under 100 off) looks along the flank instead, to read its windows and bays.
 */
const CAPITAL_LOOK_AT = (pick, off, flank, along, hold = '', hud = false) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = ${pick};
  if (!cap) return 'FAIL: no capital';
  const sunward = new V(...sim.plan.star.pos).sub(cap.flight.position).dot(new V(1, 0, 0).applyQuaternion(cap.flight.quaternion)) > 0 ? 1 : -1;
  const flank = { lit: sunward, shaded: -sunward }['${flank}'] ?? ${Number(flank) || 0};
  const edge = cap.plan.design === 'meridian' ? 80 : 194, near = ${off} < 100;
  for (let k = 0; k < 30; k++) {
    ${hold}
    const local = (x, y, z) => new V(x, y, z).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
    const at = local(edge * flank, cap.plan.design === 'meridian' ? 0 : -18, ${along});
    const eye = local((edge + ${off} * (near ? 0.8 : 0.88)) * flank, ${off} * (near ? 0.15 : 0.32), ${along} - ${off} * (near ? 0.6 : 0.36));
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ${hud ? "['screen']" : "['screen', 'hud']"}) document.getElementById(id)?.style.setProperty('display', 'none'); // the ship, not the pause screen
  return cap.plan.name + ', ${off} off its ${flank} flank';
})()`;

/** Your own capital's sector: a squadron defence with your side's capital in it, every enemy cleared until none is left. */
const OWN_CAPITAL = (side) => [
  { call: JUMP(9, JSON.stringify({
    territory: fillTerritory('yours', side, side === 'compact' ? 'hegemony' : 'compact'), mix: { kind: 'squadron', role: 'defence', wing: 4, capital: side === 'compact' ? 'meridian' : 'bastion' },
    planet: false, twist: null, battle: null, sectorSeed: seedFor('belt', 4242),
  }), `Boolean(starwake.sim.home)`) },
  { call: `(() => { starwake.sim.invincible = true; for (let i = 0; i < 90; i++) { starwake.sim.killAllEnemies(); starwake.advance(1); } starwake.sim.killAllEnemies(); starwake.advance(5); starwake.__intruder = null; return starwake.sim.enemies.filter((e) => e.alive).length + ' enemies left, phase ' + starwake.sim.phase; })()` },
];
const MINE = 'sim.home.cap';
/** Your capital's plates, platforms and decoys stood where they go, on its lit flank (sim/capitalguard.js), and `LOOK_FROM`: from `eye` at `at`, both in its own frame, the lit flank as starboard. */
const LIT_FLANK = (pick = MINE) => `const V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor, M = sw.gfx.camera.matrix.constructor, cap = ${pick};
  const flank = new V(...sim.plan.star.pos).sub(cap.flight.position).dot(new V(1, 0, 0).applyQuaternion(cap.flight.quaternion)) > 0 ? 1 : -1;
  const local = ([x, y, z]) => new V(x * flank, y, z).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);`;
const GUARDS_OUT = `(() => {
  const sw = starwake, sim = sw.sim; ${LIT_FLANK()}
  const stand = (kind, pos, yaw, guns) => ({ kind, alive: true, guns, flight: { position: local(pos), quaternion: cap.flight.quaternion.clone().multiply(new Q().setFromAxisAngle(new V(0, 1, 0), yaw)) } });
  const aim = [{ yaw: -0.9 * flank, pitch: 0.2 }, { yaw: -0.7 * flank, pitch: 0.1 }], out = flank > 0 ? 0 : Math.PI;
  cap.guards = [
    ...[55, -55].map((y) => stand('plate', [285, y, -305], out)), ...[1, -1].map((s) => stand('platform', [s * 245, 118, 0], 0, aim)),
    ...[[430, 60, 60, -1.2], [520, 20, 170, -1.7], [470, 110, 210, -2.1], [560, 65, 100, -1.4]].map(([x, y, z, yaw]) => stand('decoy', [x, y, z], yaw * flank)),
  ];
  return cap.guards.length + ' out';
})()`;
/** Page code: an enemy ship destroyed off your capital's lit flank, and its tug, flown until it has a piece of it on its way into a bay. */
const TUG_HOME = `(() => {
  const sw = starwake, sim = sw.sim; ${LIT_FLANK()}
  for (let i = 0; i < 90; i++) sw.advance(1); // the wrecks of the waves cleared before, built and drawn by nobody, fetched or gone (WRECK_WAIT): only this one is left to fetch
  const e = sim.spawnEnemy('reaver', local([420, 40, 60]), undefined, 5, { side: sim.ship.side === 'compact' ? 'hegemony' : 'compact' });
  e.arrival = 0;
  for (let i = 0; i < 120; i++) { // built and drawn, before it breaks up
    e.stun = 1;
    e.dmg.hull = e.dmg.hullMax;
    e.flight.position.copy(local([420, 40, 60]));
    e.flight.velocity.copy(cap.flight.velocity);
    sw.advance(1 / 60);
  }
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new V(), damage: 1e6, owner: 'player', life: 1, radius: 3 });
  for (let i = 0; i < 60 * 240; i++) {
    sim.player.flight.position.copy(local([700, 300, 0]));
    sw.advance(1 / 60);
    const tug = cap.crew.find((c) => c.kind === 'tug');
    if (tug?.phase !== 'back' || tug.flight.position.distanceTo(cap.flight.position) > 480) continue;
    let drawn = false; // the waves cleared before it fell unbuilt: their pieces are not seen
    sw.gfx.scene.traverse((o) => { drawn ||= o.name === 'chunk' && o.position.distanceTo(tug.wreck.pos) < 1; });
    if (!drawn) continue;
    return 'home with a piece of ' + tug.wreck.radius.toFixed(1);
  }
  return 'FAIL: the tug never came home';
})()`;
/** The camera flown beside the tug, wherever it goes, for half a second. */
const BY_THE_TUG = `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight; ${LIT_FLANK()}
  const tug = cap.crew.find((c) => c.kind === 'tug'), way = tug.go.clone().normalize(), lit = new V(...sim.plan.star.pos).sub(tug.flight.position).projectOnPlane(way).normalize();
  for (let k = 0; k < 30; k++) {
    const at = tug.flight.position.clone().addScaledVector(way, 8), step = tug.flight.velocity.clone().multiplyScalar(1 / 60);
    f.position.copy(at).addScaledVector(lit, 20).addScaledVector(new V(0, 1, 0), 6).add(step);
    f.velocity.copy(tug.flight.velocity);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, at.add(step), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'by the tug';
})()`;
/**
 * The fight flown, your ship held off your capital's lit flank, until page expression `what` gives a point (or `seconds`
 * are up, a failure); then your ship brought to `off` from it and turned to it, as you would see it: from the nearest to
 * straight out of that flank and a little above that has nothing solid in the way, `size` round it aside.
 */
const SEEN_IN_BATTLE = (what, seconds, off, size) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight; let t = 0, at = null;
  ${LIT_FLANK()}
  const put = (from, to) => {
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(from, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
  };
  const find = () => (${what}) ?? null, berth = local([620, 140, 0]);
  for (; t < ${seconds} && !(at = find()); t += 0.1) {
    put(berth, cap.flight.position);
    sw.advance(0.1);
  }
  if (!at) return 'FAIL: not in ${seconds} s, phase ' + sim.phase;
  at = at.clone();
  const drawn = [], out = berth.clone().sub(cap.flight.position).normalize();
  sw.gfx.scene.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.geometry.attributes.position?.count > 200) drawn.push(o); });
  const clear = (way) => {
    const hits = [], ray = { ray: { origin: at.clone().addScaledVector(way, ${off} + 30), direction: way.clone().negate() }, near: 0, far: ${off} + 30 - ${size}, params: {} };
    for (const o of drawn) o.raycast(ray, hits);
    return hits.length === 0;
  };
  const ways = [];
  for (let a = 0; a < 24; a++) for (const y of [-0.5, -0.2, 0.1, 0.4, 0.7, 0.9]) ways.push(new V(Math.cos((a * Math.PI) / 12) * Math.sqrt(1 - y * y), y, Math.sin((a * Math.PI) / 12) * Math.sqrt(1 - y * y)));
  const way = ways.sort((a, b) => b.dot(out) - a.dot(out)).find(clear);
  if (!way) return 'FAIL: it cannot be seen from anywhere';
  for (let k = 0; k < 24; k++) {
    at = find()?.clone() ?? at;
    put(at.clone().addScaledVector(way, ${off}), at);
    sw.advance(1 / 60);
  }
  return 'after ' + t.toFixed(0) + ' s';
})()` });
/** Page code: your own ship not drawn, for a look at something smaller than it. */
const NO_SHIP = `(() => {
  const sw = starwake, near = (o) => o.position.distanceTo(sw.sim.player.flight.position);
  const mesh = [...sw.gfx.scene.getObjectByName('actors').children].filter((o) => o.isGroup || o.isMesh).sort((a, b) => near(a) - near(b))[0];
  mesh.traverse((o) => o.layers.set(31));
  return 'hidden';
})()`;
/** Your capital's flares meeting the enemy's missiles, stood on its lit flank (render/capitalguards.js draws them). */
const CREW_OUT = `(() => {
  const sw = starwake, sim = sw.sim; ${LIT_FLANK()}
  const craft = (kind, pos, to) => { const p = local(pos); return { kind, alive: true, flight: { position: p, quaternion: new Q().setFromRotationMatrix(new M().lookAt(p, local(to), new V(0, 1, 0))), velocity: new V() } }; };
  const fan = [[210, 60, -300], [228, 78, -262], [240, 44, -230], [222, 26, -330], [250, 66, -350], [262, 90, -300], [270, 36, -280], [205, 88, -240]].map((p) => craft('flare', p, [0, 0, 0]));
  cap.guards = [craft('decoy', [330, 30, -180], [600, 60, -100])];
  cap.crew = fan;
  return 'out';
})()`;
/** Page code: the enemy's missiles on their way at your capital's lit flank, two already set off by its flares (see CREW_OUT). */
const MISSILES_IN = `(() => {
  const sw = starwake, sim = sw.sim; ${LIT_FLANK()}
  const flares = cap.crew.filter((g) => g.kind === 'flare'), side = sim.ship.side === 'compact' ? 'hegemony' : 'compact', fx = sw.view.effects, pale = sw.gfx.scene.getObjectByProperty('isDirectionalLight', true).color.clone().set(0xffe0b0);
  for (const g of flares.slice(0, 2)) fx.explosion(g.flight.position, 1.2);
  sw.advance(0.4);
  for (let i = 0; i < 60; i++) { // each one's trail, along its arc out of its rack
    for (const g of flares) fx.flame(local([82, 0, -137]).lerp(g.flight.position, i / 60).add(new V(0, 14 * Math.sin((Math.PI * i) / 60), 0)), pale, 0.5 + i / 60, 0.6);
  }
  for (const [x, y, z] of [[330, 80, -330], [350, 50, -270], [390, 95, -300], [420, 60, -340]]) {
    const pos = local([x, y, z]), vel = local([120, 40, -300]).sub(pos).setLength(90);
    for (let i = 0; i < 24; i++) fx.smoke(pos.clone().addScaledVector(vel, -i * 0.02), 1.2);
    sim.ordnance.spawn({ kind: 'missile', pos, vel, life: 5, damage: 0, blast: 0, owner: 'enemy', side });
  }
  sw.advance(1 / 60);
  return flares.length + ' burning';
})()`;
/** Page code: three menders round the first of your capital's parts `match` picks, on its hull, torches lit; seen from `off` outward. */
const MENDERS = (match, off) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight; ${LIT_FLANK()}
  const p = cap.parts.find((p) => ${match});
  if (!p) return 'FAIL: no such part';
  const n = p.mount.normal.clone(), at = p.mount.offset.clone(), along = new V(0, 0, 1), across = new V().crossVectors(n, along), foot = at.clone().addScaledVector(n, -(p.stands ?? 0));
  cap.crew = [[14, 0, 0], [-13, 7, 1], [-3, -14, 2]].map(([z, x]) => {
    const pos = foot.clone().addScaledVector(along, z).addScaledVector(across, x), q = new Q().setFromRotationMatrix(new M().lookAt(pos, foot, n));
    return { kind: 'drone', alive: true, working: true, flight: { position: pos.applyQuaternion(cap.flight.quaternion).add(cap.flight.position), quaternion: cap.flight.quaternion.clone().multiply(q) } };
  });
  const world = (v) => v.applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  const eye = world(foot.clone().addScaledVector(n, ${off}).addScaledVector(along, -${off} * 0.6).add(new V(0, ${off} * 0.35, 0))), to = world(foot.clone());
  for (let k = 0; k < 20; k++) {
    f.position.copy(eye);
    f.velocity.copy(cap.flight.velocity);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return cap.crew.length + ' at ' + p.role;
})()`;
const LOOK_FROM = (eye, at, pick = MINE, hold = 'sim.killAllEnemies();') => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight; ${LIT_FLANK(pick)}
  for (let k = 0; k < 30; k++) {
    ${hold}
    f.position.copy(local(${JSON.stringify(eye)}));
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, local(${JSON.stringify(at)}), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'looking';
})()`;
/** A dart held `off` from your capital's starboard flank (its hull), far enough aft to stay out of the pictures. */
const INTRUDER = (off) => `if (!sw.__intruder?.alive) sw.__intruder = sim.spawnEnemy('dart', cap.flight.position.clone(), undefined, 5, { side: sim.ship.side === 'compact' ? 'hegemony' : 'compact' });
    if (sw.__intruder) { sw.__intruder.arrival = 0; sw.__intruder.flight.velocity.set(0, 0, 0); sw.__intruder.flight.position.set((cap.plan.design === 'meridian' ? 80 : 194) + ${off}, 60, 330).applyQuaternion(cap.flight.quaternion).add(cap.flight.position); }`;

/** The other side's capital, arrived, alone in the middle of a fresh field: with its parts it is a raid's (at battle stations), without at rest. */
const ENEMY_CAPITAL = (side, parts = true) => [
  { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor('belt', 4242) }), `!starwake.sim.home`) },
  { call: `(() => {
    starwake.sim.invincible = true;
    const sim = starwake.sim, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
    sim.killAllEnemies();
    const design = '${side}' === 'compact' ? 'bastion' : 'meridian';
    return sim.warpCapital(new V(0, 0, 0), new Q(), design, { side: design === 'meridian' ? 'compact' : 'hegemony', parts: ${parts}, arrived: true }) ? design : 'FAIL: no capital';
  })()` },
];
const THEIRS = 'sim.capitals[0]';
const CLEAR_FIELD = 'for (const e of sim.enemies) if (!e.mount) e.alive = false;';

/** The pictures of one state: far and near off the lit flank, the shaded flank at fighting range, and close along it at the bays. */
const STATE_SHOTS = (name, pick, hold = '') => [
  [600, 'lit', 0], [220, 'lit', 0], [450, 'shaded', 0], [55, 'lit', -100],
].flatMap(([off, flank, along]) => [
  { call: CAPITAL_LOOK_AT(pick, off, flank, along === 0 ? 0 : `(cap.plan.design === 'meridian' ? -120 : -170)`, hold) },
  { shot: `${name}-${flank}-${off}` },
]);

/** Page code: `seconds` of game time with `hold` kept each tenth, so a state has settled. */
const SETTLE_STATE = (pick, seconds, hold) => `(() => {
  const sw = starwake, sim = sw.sim, cap = ${pick};
  for (let k = 0; k < ${seconds} * 10; k++) { ${hold} sw.advance(0.1); }
  return 'settled ${seconds} s';
})()`;

const DAMAGE = `for (let i = 0; i < cap.parts.length; i += 3) cap.parts[i].alive = false;`;
const CRIPPLE = `for (const p of cap.parts) if (p.role !== 'engine') p.alive = false; cap.crippled = true; ${CLEAR_FIELD}`;
const EXPOSE = `cap.core ??= { left: 30, foe: -1 }; ${CLEAR_FIELD}`;

/** Fails unless the right roster holds `cards` cards, all on screen, none over another part of the HUD that is showing. */
const ROSTER_CLEAR = (cards) => `(() => {
  const foes = document.querySelector('.foes'), shown = [...foes.querySelectorAll('.roster-card')].filter((c) => c.checkVisibility());
  if (shown.length !== ${cards}) return 'FAIL: ' + shown.length + ' cards';
  const rects = shown.map((c) => c.getBoundingClientRect()), hud = document.getElementById('hud');
  const over = [...hud.querySelectorAll('*')].filter((el) => !foes.contains(el) && !el.contains(foes) && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !el.closest('svg'))
    .filter((el) => { const b = el.getBoundingClientRect(); return rects.some((r) => b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top); });
  if (over.length > 0 || rects.some((r) => r.bottom > innerHeight || r.right > innerWidth)) return 'FAIL: over ' + over.map((el) => el.className || el.tagName).join(', ');
  return 'ok, ' + shown.length + ' cards from ' + Math.round(rects[0].top) + ' to ' + Math.round(rects.at(-1).bottom) + ' of ' + innerHeight;
})()`;

/**
 * Page code: your bolts overwhelming every part of `roles` in the capital's fore section (by its place along the hull,
 * so it reads an older build's too), from just off each, then its doors given time to swing.
 */
const BREAK_FORE = (roles) => `(() => {
  const sw = starwake, sim = sw.sim, cap = sim.capitals[0], fore = cap.plan.design === 'meridian' ? -135 : -80;
  const parts = () => cap.parts.filter((p) => p.alive && ${JSON.stringify(roles)}.includes(p.role) && p.mount.offset.z < fore);
  for (let k = 0; k < 40 && parts().length; k++) {
    for (const p of parts()) {
      const up = p.mount.up.clone().applyQuaternion(cap.flight.quaternion);
      sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    }
    for (const e of sim.enemies) if (!e.mount) e.alive = false;
    sw.advance(0.2);
  }
  return parts().length + ' left of ' + ${JSON.stringify(roles.join(', '))};
})()`;

/** A capital raid as it is met: the rival's capital in its own space, jumped in. */
const RAID = (side) => [
  { call: JUMP(9, JSON.stringify({
    territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), mix: { kind: 'solo', wing: 0 }, capital: side === 'compact' ? 'bastion' : 'meridian',
    planet: false, twist: null, battle: null, sectorSeed: seedFor('belt', 4242),
  }), `Boolean(starwake.run.territory)`) },
  { call: `(() => { starwake.sim.invincible = true; for (let i = 0; i < 60; i++) { for (const e of starwake.sim.enemies) if (!e.mount) e.alive = false; starwake.advance(0.25); } return starwake.sim.phase + ', ' + starwake.sim.capitals.length + ' capital'; })()` },
];

/** Page code: your bolts overwhelming every part of `roles` in the raided capital's section `s` (0 fore), from just off each. */
const BREAK_SECTION = (s, roles) => `(() => {
  const sw = starwake, sim = sw.sim, cap = sim.capitals[0];
  const parts = () => cap.parts.filter((p) => p.alive && ${JSON.stringify(roles)}.includes(p.role) && (p.mount.section ?? p.mount.shields) === ${s});
  for (let k = 0; k < 40 && parts().length; k++) {
    for (const p of parts()) {
      const up = p.mount.up.clone().applyQuaternion(cap.flight.quaternion);
      sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    }
    for (const e of sim.enemies) if (!e.mount) e.alive = false;
    sw.advance(0.2);
  }
  return parts().length + ' left in section ${s}';
})()`;

const NO_FIGHTERS = 'for (const e of sim.enemies) if (!e.mount) e.alive = false;';
/** Page code: a shot of yours at a turret of the raided capital's section `s`, from 40 off it, and the frame or two after. */
const SHOOT_SECTION = (s) => `(() => {
  const sw = starwake, sim = sw.sim, cap = sim.capitals[0];
  const near = cap.parts.filter((p) => p.alive && p.role === 'pdturret' && p.mount.section === ${s})
    .sort((a, b) => a.flight.position.distanceToSquared(sim.player.flight.position) - b.flight.position.distanceToSquared(sim.player.flight.position));
  for (const p of near.slice(0, 3)) {
    const to = sim.player.flight.position.clone().sub(p.flight.position).normalize();
    sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(to, p.radius + 30), vel: to.clone().multiplyScalar(-400), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  }
  for (let k = 0; k < 8; k++) sw.advance(1 / 60);
  return 'shot at ' + Math.min(3, near.length);
})()`;

/**
 * The look of a raided capital's sections side by side (the capital raid design, PR 5): the fore one fallen; then the
 * Meridian's middle opened (its shield down) and its aft shielded, the Bastion's aft works opened (its batteries down,
 * its doors jammed open) and its canyon as it arrived; the HUD off, 500 off both flanks and nearer; then shots turned away from the aft one, and its guns up close.
 */
const LOOK_SHOTS = [
  { call: BREAK_SECTION(0, ['emitter', 'terracegun', 'coolant', 'firenode', 'bay']) },
  { call: BREAK_SECTION(1, ['emitter']) },     // the Meridian's middle, opened
  { call: BREAK_SECTION(2, ['terracegun']) },  // the Bastion's aft, opened (its canyon stays shut)
  { call: SETTLE_STATE(THEIRS, 35, NO_FIGHTERS) },
  ...[['1-far-lit', 500, 'lit', 0], ['2-far-shaded', 500, 'shaded', 0], ['3-near', 250, 'lit', 0], ['4-dead-close', 90, 'lit', -250]].flatMap(([name, off, flank, along]) => [
    { call: CAPITAL_LOOK_AT(THEIRS, off, flank, along, NO_FIGHTERS) },
    { shot: name },
  ]),
  { call: CAPITAL_LOOK_AT(THEIRS, 300, 'lit', 230, NO_FIGHTERS) },
  { call: SHOOT_SECTION(2) },
  { shot: '5-turned-away' },
  { call: CAPITAL_LOOK_AT(THEIRS, 500, -1, 0, NO_FIGHTERS) },
  { shot: '6-far-port' },
  { call: CAPITAL_LOOK_AT(THEIRS, 500, 1, 0, NO_FIGHTERS) },
  { shot: '7-far-starboard' },
  { call: CAPITAL_LOOK_AT(THEIRS, 420, 'lit', 700, NO_FIGHTERS) }, // from off the stern, nearly along its length
  { shot: '8-end-on' },
];

/**
 * Page code: your ship held `off` out from where the raided capital's `nth` last broken part of `role` (any, when empty)
 * was, a little aside of it, looking at it, for half a second.
 */
const AT_BREACH = (role, off, nth = 1) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = sim.capitals[0], part = cap.parts.filter((p) => !p.alive && (!'${role}' || p.role === '${role}')).at(-${nth});
  if (!part) return 'FAIL: no broken ${role || 'part'}';
  const world = (v) => v.applyQuaternion(cap.flight.quaternion);
  for (let k = 0; k < 30; k++) {
    ${NO_FIGHTERS}
    const n = part.mount.normal, aside = new V(n.z + 0.35 * n.y, 0.45 * Math.abs(n.x) + 0.3 * Math.abs(n.z), n.x + 0.6 * n.y);
    const at = world(part.mount.offset.clone().addScaledVector(n, part.role === 'bay' ? 26 : 4)).add(cap.flight.position);
    const eye = at.clone().add(world(n.clone().multiplyScalar(0.8).addScaledVector(aside, 0.6).normalize().multiplyScalar(${off})));
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0.001).normalize()));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return part.role + ', ${off} off';
})()`;

/**
 * A capital burning (the living capitals design, PR 3): its fore section fallen in a raid, from far off in light and in
 * shade and close at its breaches; then falling, its pods out.
 */
const BURNING_SHOTS = [
  { call: BREAK_SECTION(0, ['emitter', 'terracegun', 'coolant', 'firenode', 'bay']) },
  { call: SETTLE_STATE(THEIRS, 14, NO_FIGHTERS) },
  ...[['1-500-lit', 500, 'lit'], ['2-500-shaded', 500, 'shaded'], ['3-800-lit', 800, 'lit'], ['4-800-shaded', 800, 'shaded'], ['5-1300-lit', 1300, 'lit'], ['6-1300-shaded', 1300, 'shaded']].flatMap(([name, off, flank]) => [
    { call: CAPITAL_LOOK_AT(THEIRS, off, flank, 0, NO_FIGHTERS) }, { shot: name },
  ]),
  { call: AT_BREACH('firenode', 130) }, { shot: '7-node-130' },
  { call: AT_BREACH('firenode', 50) }, { shot: '8-node-50' },
  { call: AT_BREACH('firenode', 24) }, { shot: '8-node-crew' },
  { call: AT_BREACH('bay', 110) }, { shot: '9-bay-110' },
  { call: SETTLE_STATE(THEIRS, 10, `${NO_FIGHTERS} cap.core ??= { left: 30, foe: -1 };`) },
  ...[['10-falling-600', 600, 'lit'], ['11-falling-shaded', 500, 'shaded'], ['12-falling-220', 220, 'lit']].flatMap(([name, off, flank]) => [
    { call: CAPITAL_LOOK_AT(THEIRS, off, flank, 0, NO_FIGHTERS) }, { shot: name },
  ]),
];

/** The same at Low, the ship built so. */
const BURNING_LOW = [
  { call: BREAK_SECTION(0, ['emitter', 'terracegun', 'coolant', 'firenode', 'bay']) },
  { call: SETTLE_STATE(THEIRS, 14, NO_FIGHTERS) },
  { call: CAPITAL_LOOK_AT(THEIRS, 500, 'shaded', 0, NO_FIGHTERS) }, { shot: '13-low-500-shaded' },
  { call: AT_BREACH('bay', 110) }, { shot: '14-low-bay-110' },
];

/** Its fore section at each step of a raid, near and at fighting range, the HUD on. */
const RAID_STEPS = [
  ['1-shield', null], ['2-control', ['emitter', 'terracegun']], ['3-bay', ['firenode']], ['4-fallen', ['bay']],
].flatMap(([name, roles]) => [
  ...(roles ? [{ call: BREAK_FORE(roles) }] : []),
  ...[[150, 'near'], [450, 'far']].flatMap(([off, range]) => [
    { call: CAPITAL_LOOK_AT(THEIRS, off, 'lit', `(cap.plan.design === 'meridian' ? -270 : -170)`, 'for (const e of sim.enemies) if (!e.mount) e.alive = false;', true) },
    { shot: `${name}-${range}` },
  ]),
]);

/**
 * Advance `seconds` holding your ship `back` off `aim` (an expression of `sim` and `cap` for a world point) toward
 * `from` (one for the direction, off `aim`), looking at it; the raid's fighters are left flying.
 */
const HELD = (aim, from, back, seconds) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = sim.capitals[0];
  for (let t = 0; t < ${seconds}; t += 1 / 30) {
    const at = ${aim}, eye = ${from}.normalize().multiplyScalar(${back}).add(at);
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 30);
  }
  document.getElementById('screen')?.style.setProperty('display', 'none');
  return sim.enemies.filter((e) => !e.mount).length + ' fighters out';
})()`;

/** The fore bay's middle, the way out of its mouth, and a point on the part `role` first marks. */
const FORE_BAY = `cap.parts.find((p) => p.role === 'bay').flight.position.clone()`;
const OUT_OF_BAY = `new V(...cap.plan.bays[cap.parts.find((p) => p.role === 'bay').mount.bay].open).applyQuaternion(cap.flight.quaternion).add(new V(0.3, 0.45, 0.25).applyQuaternion(cap.flight.quaternion))`;
const NODE_AT = `cap.parts.find((p) => p.role === 'firenode' && p.alive).flight.position.clone()`;
const OVER_NODE = `cap.parts.find((p) => p.role === 'firenode' && p.alive).mount.normal.clone().applyQuaternion(cap.flight.quaternion).add(new V(0.12, 0, -0.2).applyQuaternion(cap.flight.quaternion))`;

/** A raid's first alarm: one light hit of yours on the first part it asks you to break. */
const FIRST_HIT = `(() => {
  const sim = starwake.sim, cap = sim.capitals[0];
  const p = cap.parts.find((q) => q.alive && ['emitter', 'terracegun'].includes(q.role));
  const up = p.mount.up.clone().applyQuaternion(cap.flight.quaternion);
  sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1, owner: 'player', life: 1, radius: 0.6 });
  return 'hit ' + p.role;
})()`;

/** The scramble: its bay flaring, its fighters leaving with their trails, and then the fire-control node close up. */
const SCRAMBLE_SHOTS = [
  { call: FIRST_HIT },
  ...[['1-flare', 1], ['2-launch', 2.3], ['3-out', 2.2]].flatMap(([name, seconds]) => [{ call: HELD(FORE_BAY, OUT_OF_BAY, 230, seconds) }, { shot: name }]),
  { call: BREAK_FORE(['emitter', 'terracegun']) },
  ...[['4-node-close', 55], ['5-node-near', 130], ['6-node-far', 420]].flatMap(([name, back]) => [{ call: HELD(NODE_AT, OVER_NODE, back, 3) }, { shot: name }]),
];

/**
 * Advance `seconds` holding your ship at `from` looking at `to`, both `[x, y, z]` in the raided capital's own frame,
 * its fighters cleared away and the HUD on; `then` runs first.
 */
const ABOARD_AT = (from, to, seconds, then = '') => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  ${then}
  for (let t = 0; t < ${seconds} - 1e-9; t += 1 / 30) {
    const cap = sim.finisher?.cap ?? sim.capitals[0];
    const world = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
    const eye = world(${JSON.stringify(from)});
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, world(${JSON.stringify(to)}), new V(0, 1, 0).applyQuaternion(cap.flight.quaternion)));
    sw.aim.reset(f.quaternion);
    for (const e of sim.enemies) if (!e.mount) e.alive = false;
    sw.advance(1 / 30);
  }
  document.getElementById('screen')?.style.setProperty('display', 'none');
  // Wait for the frames queued: on a busy machine a screenshot taken with them still to draw times out.
  const gl = sw.gfx.renderer.getContext();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  return 'phase ' + sim.phase + ', finisher ' + (sim.finisher ? sim.finisher.kind + ' ' + (sim.finisher.over ?? 'on') : 'none');
})()`;

/** Cripple the raid's capital and let its finisher open. */
const FINISHER_OPEN = `(() => { starwake.sim.skipWave(); starwake.advance(0.3); return starwake.sim.finisher ? 'open' : 'FAIL: no finisher'; })()`;
/** Break finisher part `i` with one overwhelming bolt. */
const BREAK_FINISHER = (i) => `const p = sim.finisher.parts[${i}]; const up = p.mount.up.clone();
  sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  if (p.mount.kind === 'forge') sim.finisher.turnsAway = () => false;`;

/** The finisher: the shell run along its lane, or the forge from over the canyon and inside it; then its end. */
const FINISHER_SHOTS = (design) => (design === 'meridian' ? [
  { call: ABOARD_AT([520, 300, -720], [0, 30, 0], 0.8) }, { shot: '1-open' },
  { call: ABOARD_AT([230, 90, -340], [102, 35, -175], 2) }, { shot: '2-fore' },
  { call: ABOARD_AT([160, 70, -245], [102, 35, -175], 0.4) }, { shot: '2b-coupling' },
  { call: ABOARD_AT([290, 120, -80], [136, 35, 55], 1, BREAK_FINISHER(0)) }, { shot: '3-middle' },
  { call: ABOARD_AT([330, 120, 130], [173, 35, 270], 1.6, BREAK_FINISHER(1)) }, { shot: '4-aft' },
  { call: ABOARD_AT([560, 240, -420], [0, 20, 0], 2.2, BREAK_FINISHER(2)) }, { shot: '5-breakup' },
  { call: ABOARD_AT([720, 300, 200], [0, 0, 0], 3.2) }, { shot: '6-broken' },
  { call: ABOARD_AT([620, 240, 150], [0, 0, 0], 5) }, { shot: '7-wreck' },
] : [
  { call: ABOARD_AT([260, 280, -300], [0, 40, 0], 0.8) }, { shot: '1-open' },
  { call: ABOARD_AT([190, 95, -22], [0, 45, 0], 2.2) }, { shot: '2-dive' },
  { call: ABOARD_AT([105, 62, -24], [0, 45, 0], 1.3) }, { shot: '3-inside' },
  { call: ABOARD_AT([120, 210, -60], [0, 40, 0], 1) }, { shot: '4-over' },
  { call: ABOARD_AT([105, 62, -24], [0, 45, 0], 2.2, BREAK_FINISHER(0)) }, { shot: '5-breakup' },
  { call: ABOARD_AT([520, 200, 0], [0, 0, 0], 3.2) }, { shot: '6-broken' },
  { call: ABOARD_AT([300, 140, 100], [0, 0, 0], 5) }, { shot: '7-wreck' },
]);

/** The Bastion's death from its forge's end (sim/capitalbreak.js), standing off it. */
const BASTION_DEATH = [
  { call: ABOARD_AT([620, 260, -420], [0, 0, 0], 0.6, BREAK_FINISHER(0)) }, { shot: '1-blasts' },
  { call: ABOARD_AT([620, 260, -420], [0, 0, 0], 2.4) }, { shot: '2-blasts' },
  { call: ABOARD_AT([720, 260, -480], [0, 0, 0], 2.4) }, { shot: '3-split' },
  { call: ABOARD_AT([720, 260, -480], [0, 20, 0], 3.6) }, { shot: '4-apart' },
  { call: ABOARD_AT([780, 200, 60], [0, 20, 20], 0.2) }, { shot: '5-abeam' },
  { call: ABOARD_AT([780, 280, -480], [0, 20, 0], 10.8) }, { shot: '6-later' },
];

/** The Talon's death from its bright side, you off to its starboard: the seconds on, and which coupling breaks first (null: none). */
const TALON_DEATH = () => [
  { call: `(() => { window.__of = { talon: starwake.sim.finisher.cap }; return 'ok'; })()` },
  ...[['0-open', 3, null, 640], ['1-shell', 5, 0, 640], ['2-shells', 5, 1, 640], ['3-blasts', 3, 2, 640], ['4-split', 4, null, 700], ['5-apart', 9, null, 800], ['6-later', 12, null, 800]].flatMap(([name, seconds, coupling, d]) => [
    { call: ABOARD_AT([700, 300, 0], [0, 0, 0], seconds, coupling === null ? '' : BREAK_FINISHER(coupling)) }, HUD_OFF,
    CRUISER_EYE('talon', [-0.8 * d, 0.38 * d, -0.62 * d], [0, 30, 0]), { shot: name },
  ]),
];

/** Sector `n` entered through a jump trap, held by `slot`'s owner (null: open space, the rogues'), the fighters cleared. */
const SNARED = (side, n, slot) => ({ call: JUMP(n, JSON.stringify({
  leg: 'trap', snared: true, boss: null, mix: { kind: 'solo', wing: 0 }, planet: false, capital: null, battle: null,
  territory: slot && fillTerritory(slot, side, side === 'compact' ? 'hegemony' : 'compact'), sectorSeed: seedFor('belt', 4242),
}), 'Boolean(starwake.sim.snare)') });

/**
 * Your ship `back` units out from the Snare's joint `i` (out along its mount, or `from`, a direction in the Snare's own
 * frame), facing it; the fighters gone. The sector is not stepped.
 */
const AT_JOINT = (i, back, from = null) => `(() => {
  const { sim } = starwake, part = sim.snare.parts[${i}], f = sim.player.flight;
  for (const e of sim.enemies) if (!e.mount) e.alive = false;
  const out = ${from ? `f.position.clone().set(${from})` : 'part.mount.normal.clone()'}.applyQuaternion(sim.snare.flight.quaternion).normalize();
  f.position.copy(part.flight.position).addScaledVector(out, ${back});
  f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), out.negate());
  f.velocity.copy(out).multiplyScalar(30);
  return 'ok';
})()`;

/** Your ship off the Snare's stern, facing its reactor block, held there while the camera comes round. */
const AT_REACTOR = `(() => {
  const { sim } = starwake, f = sim.player.flight, V = f.position.constructor, { flight } = sim.snare;
  const at = (p) => p.applyQuaternion(flight.quaternion).add(flight.position), a = at(new V(90, 70, 300)), b = at(new V(0, 0, 250));
  for (const e of sim.enemies) if (!e.mount) e.alive = false;
  f.position.copy(a);
  f.quaternion.setFromUnitVectors(new V(0, 0, -1), b.sub(a).normalize());
  const turn = f.quaternion.clone();
  for (let i = 0; i < 24; i++) {
    f.position.copy(a);
    f.quaternion.copy(turn);
    f.velocity.set(0, 0, 0);
    starwake.aim.reset(turn);
    starwake.advance(1 / 60);
  }
  return 'ok';
})()`;

/** A shot of yours through the Snare's joint `i` from just outside it, and `seconds` for it to go off, frame by frame. */
const BREAK_JOINT = (i, seconds) => `(() => {
  const { sim } = starwake, part = sim.snare.parts[${i}];
  const out = part.mount.normal.clone().applyQuaternion(sim.snare.flight.quaternion).normalize();
  sim.projectiles.spawn({ pos: part.flight.position.clone().addScaledVector(out, 20), vel: out.negate().multiplyScalar(400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  for (let k = 0; k < ${seconds} * 60; k++) starwake.advance(1 / 60);
  return part.alive ? 'FAIL: joint standing' : 'broken';
})()`;

/**
 * Your ship held at `eye` looking to `at` for `seconds` as the sector's flare goes on, each a point given by [along its
 * course from beside where it was called, out from its middle line towards there, up]; two raiders held in it if `burning`.
 */
const BY_FLARE = (eye, at, seconds, burning = false) => `(() => {
  const { sim, gfx, aim } = starwake, f = sim.player.flight, e = sim.space, V = f.position.constructor, M = gfx.camera.matrix.constructor, up = new V(0, 1, 0);
  const from = (window.__flareFrom ??= f.position.clone()), along = from.clone().sub(e.from).dot(e.dir), mid = e.from.clone().addScaledVector(e.dir, along), out = from.clone().sub(mid).normalize();
  const P = ([a, o, u]) => mid.clone().addScaledVector(e.dir, a).addScaledVector(out, o).addScaledVector(up, u);
  const near = sim.enemies.filter((x) => x.alive && !x.mount).slice(0, ${burning ? 2 : 0});
  for (let k = 0; k < ${Math.round(60 * seconds)}; k++) {
    f.position.copy(P(${JSON.stringify(eye)})); f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, P(${JSON.stringify(at)}), up));
    aim.reset(f.quaternion);
    near.forEach((x, i) => { x.arrival = 0; x.dmg.hull = x.dmg.hullMax; x.flight.position.copy(P([90 + 50 * i, 120 - 40 * i, 18 - 26 * i])); x.flight.velocity.set(0, 0, 0); });
    starwake.advance(1 / 60);
  }
  return e.phase === 'over' ? 'FAIL: the flare is over' : e.phase + ' ' + e.t.toFixed(1);
})()`;

/**
 * Your ship held at `eye` looking to `at` for `seconds` as the comet flies, each a point given by [back along its trail
 * from its lump, out from its middle line towards where you called it, up]; boosting if `boosting`.
 */
const BY_COMET = (eye, at, seconds, boosting = false) => `(() => {
  const { sim, gfx, aim } = starwake, f = sim.player.flight, e = sim.space, V = f.position.constructor, M = gfx.camera.matrix.constructor, up = new V(0, 1, 0);
  const from = (window.__cometFrom ??= f.position.clone()), out = from.clone().sub(e.from).addScaledVector(e.dir, -from.clone().sub(e.from).dot(e.dir)).normalize();
  const P = ([a, o, u]) => e.from.clone().addScaledVector(e.dir, a).addScaledVector(out, o).addScaledVector(up, u);
  for (let k = 0; k < ${Math.round(60 * seconds)}; k++) {
    f.position.copy(P(${JSON.stringify(eye)})); f.velocity.copy(e.rock.velocity);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, P(${JSON.stringify(at)}), up));
    aim.reset(f.quaternion);
    f.boosting = ${boosting};
    starwake.advance(1 / 60);
  }
  return e.phase === 'over' ? 'FAIL: the comet is gone' : e.phase + ' ' + e.t.toFixed(1);
})()`;

/**
 * Your ship at `from`, facing `to`, its top to the dead ship's (each an expression for a point in that ship's own frame,
 * of its `plan`, `V` a vector and `tight` the middle of its tight way), the fighters gone.
 */
const AT_DEAD_SHIP = (from, to, until = 'i >= 24') => `(() => {
  const { sim } = starwake, { plan, flight } = sim.deadShip, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor;
  const way = plan.pieces.find((p) => p.kind === 'way').middles[0], tight = plan.line.find((p) => p.distanceTo(way) < 1e-6);
  const own = (p) => p.clone().sub(flight.position).applyQuaternion(flight.quaternion.clone().invert()), gun = sim.deadShip.guns[2], crate = sim.deadShip.crates[0];
  /** Near the inside thing p, on its hall's side of it. */
  const by = (p, far) => { const q = own(p), m = plan.pieces.map((k) => k.middles[0]).sort((x, y) => x.distanceTo(q) - y.distanceTo(q))[0]; return q.add(m.clone().sub(q).setLength(far)); };
  const at = (p) => p.clone().applyQuaternion(flight.quaternion).add(flight.position), a = at(${from}), b = at(${to});
  for (const e of sim.enemies) e.alive = false;
  f.position.copy(a);
  f.quaternion.setFromUnitVectors(new V(0, 0, -1), b.sub(a).normalize());
  const top = new V(0, 1, 0).applyQuaternion(flight.quaternion).applyQuaternion(f.quaternion.clone().invert());
  f.quaternion.multiply(new Q().setFromAxisAngle(new V(0, 0, 1), Math.atan2(-top.x, top.y)));
  const turn = f.quaternion.clone();
  for (let i = 0; !(${until}); i++) { // held there while the camera comes round
    if (i > 900) return 'FAIL: it never came to that';
    f.position.copy(a);
    f.quaternion.copy(turn);
    f.velocity.set(0, 0, 0);
    starwake.aim.reset(turn);
    starwake.advance(1 / 60);
  }
  return 'ok';
})()`;

/** Jump to sector n with `changes` (see jumpToSector in src/main.js), failing unless `check` then holds. */
const JUMP = (n, changes, check) => `(() => {
  if (!starwake.jumpToSector(${n}, ${changes})) return 'FAIL: jumpToSector refused';
  return ${check} ? 'sector ${n}, ${changes.replace(/'/g, '')}' : 'FAIL: ' + starwake.sim.phase + ', ' + starwake.sim.waveTotal + ' waves';
})()`;

/**
 * Jump to sector n as an objective sector of `kind` in `slot`'s space, in a nebula (its gas is what hides ships), failing
 * unless `check` then holds. The same seed finds the same nebula.
 */
const OBJECTIVE_SECTOR = (n, side, kind, slot, check) => JUMP(n, JSON.stringify({
  mix: { kind, wing: 0 }, territory: fillTerritory(slot, side, side === 'compact' ? 'hegemony' : 'compact'), sectorSeed: seedFor('nebula', 4242),
  planet: false, twist: null, capital: null, battle: null,
}), check);

/** Clear a bounty sector's field each second until its ace has come, your ship held at the start so no edge warning takes the message slot. */
const ACE_IN = `(() => {
  const sim = starwake.sim, home = sim.player.flight.position.clone();
  for (let i = 0; i < 100; i++) {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    starwake.advance(1);
    const ace = sim.enemies.find((e) => e.ace && e.alive);
    if (ace) return 'ace ' + ace.ace + ' in wave ' + (sim.waveIndex + 1) + ', ' + ace.kit.secondaries.map((s) => s.id).join(' and ');
    sim.killAllEnemies();
  }
  return 'FAIL: no ace in 100 s';
})()`;

/** From sector n up, open the route cards until one says `words` (a page's regular expression), and focus it. */
const CARD_SAYING = (from, words) => `(() => {
  for (let n = ${from}; n < ${from} + 60; n++) {
    starwake.jumpToSector(n);
    starwake.warpToRoute();
    for (const b of document.querySelectorAll('.route-dest')) {
      b.focus();
      if (${words}.test(document.querySelector('.route-detail')?.textContent ?? '')) return 'its card from sector ' + n;
    }
  }
  return 'FAIL: no such card in 60 sectors';
})()`;
const BOUNTY_CARD = (from) => CARD_SAYING(from, '/CREDIT BOUNTY/');

/**
 * Your ship put `far` from the ship `pick` (a page expression over `sim`) on its `side` ('behind': looking at it; 'away':
 * looking the other way, so it is behind you), held there for half a second of game time so the camera and the HUD settle.
 */
const FLY_BY = (pick, far, side) => `(() => {
  const sw = starwake, sim = sw.sim, target = ${pick};
  if (!target?.alive) return 'FAIL: nothing to look at';
  const V = sim.player.flight.position.constructor, M = sw.gfx.camera.matrix.constructor;
  for (let k = 0; k < 30; k++) {
    const at = target.flight.position, fwd = new V(0, 0, -1).applyQuaternion(target.flight.quaternion);
    const eye = new V().copy(at).addScaledVector(fwd, -${far}).add(new V(0, 40, 0));
    const look = ${side === 'away'} ? new V().copy(eye).multiplyScalar(2).sub(at) : at;
    sim.player.flight.position.copy(eye);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.player.flight.quaternion.setFromRotationMatrix(new M().lookAt(eye, look, new V(0, 1, 0)));
    sw.aim.reset(sim.player.flight.quaternion); // the camera follows the aim frame, not the ship
    sw.advance(1 / 60);
  }
  return 'flying ${side} of it, ' + Math.round(sim.player.flight.position.distanceTo(target.flight.position)) + ' off';
})()`;

/**
 * An enemy capital of `design` with its parts, arrived, in the arena's middle (whoever is there cleared away), you `off`
 * from its `flank` (1 starboard, -1 port, 'lit' the one the star lights, 'shaded' the other) and a little over it, looking at the parts amidships, or with `stern` off its engines, held there for half a second of game time.
 */
const CAPITAL_AT = (design, off, flank, stern) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor, M = sw.gfx.camera.matrix.constructor;
  for (const e of sim.enemies) if (!e.mount) e.alive = false;
  let cap = sim.capitals.find((c) => c.plan.design === '${design}');
  if (!cap) {
    if (!sim.warpCapital(new V(0, 0, 0), new Q(), '${design}', { side: '${design}' === 'meridian' ? 'compact' : 'hegemony', parts: true, arrived: true })) return 'FAIL: no capital';
    cap = sim.capitals.at(-1);
  }
  const sunward = new V(...sim.plan.star.pos).sub(cap.flight.position).dot(new V(1, 0, 0).applyQuaternion(cap.flight.quaternion)) > 0 ? 1 : -1;
  const flank = { lit: sunward, shaded: -sunward }['${flank}'] ?? ${Number(flank) || 0};
  for (let k = 0; k < 30; k++) {
    const at = new V(${stern ? '0, 0, 450' : '80 * flank, 0, -130'}).applyQuaternion(cap.flight.quaternion).add(cap.flight.position); // a flank's middle
    const eye = new V(${stern ? 0.4 : 0.86} * flank, 0.32, ${stern ? 0.86 : -0.4}).normalize().multiplyScalar(${off}).applyQuaternion(cap.flight.quaternion).add(at);
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  return cap.plan.name + ', ' + cap.parts.filter((p) => p.alive).length + ' parts, ${off} off its ${stern ? 'stern' : 'flank'}';
})()`;

/** On a surface: a shot from above at every ground target the objective counts, until the gate opens (a boss-less sector's end). */
const TARGETS_DOWN = `(() => {
  const s = starwake.sim;
  if (!s.objective) return 'FAIL: no ground targets';
  for (let i = 0; i < 80 && !s.gate; i++) {
    for (const e of s.enemies) {
      if (!e.alive || !e.objective) continue;
      const pos = e.flight.position.clone(); pos.y += e.radius + 3;
      s.projectiles.spawn({ pos, vel: pos.clone().set(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    }
    starwake.advance(0.25);
  }
  if (!s.gate) return 'FAIL: no gate (phase ' + s.phase + ', ' + JSON.stringify(s.objective) + ')';
  const g = s.gate.pos, p = s.player.flight.position;
  const dir = g.clone().sub(p).normalize();
  s.player.flight.quaternion.setFromUnitVectors(dir.clone().set(0, 0, -1), dir);
  return 'gate at height ' + Math.round(g.y - s.terrain.surfaceAt(g.x, g.z)) + ' over the ground, ceiling ' + Math.round(s.terrain.ceiling - g.y) + ' above it';
})()`;

/**
 * The penetration missile's chain (the weapons and Nightjar design, §1): the run's loadout refitted with it at level 5,
 * the field cleared, a loose pack of gunboats held ahead of you, and one missile dropped on the first (`window.__chain`,
 * with where you are held so the pack stays in view); then `frames` of play at 60 a second.
 */
const FIT_PENETRATOR = `(() => {
  const p = starwake.progress;
  p.items.penetrator = 5;
  starwake.run.loadouts[starwake.run.ship].secondaries[0] = { id: 'penetrator', level: 5 };
  if (!starwake.jumpToSector(starwake.run.sector)) return 'FAIL: jumpToSector refused';
  const sim = starwake.sim;
  sim.invincible = true;
  return sim.player.secondaries[0].id === 'penetrator' ? 'fitted' : 'FAIL: ' + sim.player.secondaries[0].id;
})()`;
const CHAIN_PACK = `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  starwake.advance(1.5);
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion), up = new V(0, 1, 0).applyQuaternion(f.quaternion);
  const spots = [[0, -4, 170], [52, 14, 210], [-8, 30, 260], [-66, 2, 240], [-108, -20, 300], [40, -28, 310], [110, 24, 320], [230, 40, 520]];
  const pack = spots.map(([x, y, z]) => {
    const at = f.position.clone().addScaledVector(fwd, z).addScaledVector(right, x).addScaledVector(up, y);
    const e = sim.spawnEnemy('gunboat', at.clone());
    e.arrival = 0;
    return { e, at };
  });
  window.__chain = { pack, you: f.position.clone(), facing: f.quaternion.clone() };
  return 'pack';
})()`;
const CHAIN_FRAMES = (frames) => `(() => {
  const sim = starwake.sim, { pack, you, facing } = window.__chain, f = sim.player.flight;
  for (let i = 0; i < ${frames}; i++) {
    for (const e of sim.enemies) if (!pack.some((k) => k.e === e) && !e.mount) e.alive = false;
    for (const { e, at } of pack) { e.stun = 100; e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); }
    f.position.copy(you);
    f.quaternion.copy(facing);
    f.velocity.set(0, 0, 0);
    starwake.advance(1 / 60);
  }
  return 'breached ' + pack.filter(({ e }) => e.breach.left > 0).length + ' of ' + pack.length + ', factors ' + pack.map(({ e }) => e.breach.factor).join(' ');
})()`;
const CHAIN_FIRE = `(() => {
  const sim = starwake.sim, { pack } = window.__chain, first = pack[0].e, V = first.flight.position.constructor;
  const st = sim.player.secondaries[0].stats;
  sim.ordnance.spawn({
    kind: 'missile', pos: first.flight.position.clone().add(new V(0, 14, 0)), vel: new V(0, -150, 0), damage: st.damage, life: 2,
    owner: 'player', damageKind: 'kinetic', breachFactor: st.breachFactor, breachTime: st.breachTime, chain: st,
  });
  return 'fired';
})()`;

/**
 * The new primaries (the new primaries design, PR 1): the run's loadout refitted with the Needle gun and the flak
 * cannon at level 5 (owned, rank 1 with the side) and the sector rebuilt with it, three darts held ahead.
 */
const FIT_NEEDLE = `(() => {
  const p = starwake.progress, side = p.side;
  p.standing = { ...p.standing, [side]: { points: Math.max(10, p.standing?.[side]?.points ?? 0) } };
  p.items.needlegun = 5;
  p.items.flak = 5;
  const l = starwake.run.loadouts[starwake.run.ship];
  l.primary = { id: 'needlegun', level: 5 };
  l.secondaries[0] = { id: 'flak', level: 5 };
  starwake.jumpToSector(starwake.run.sector) || 'FAIL: jumpToSector refused';
  const sim = starwake.sim;
  if (sim.player.primary.id !== 'needlegun') return 'FAIL: primary ' + sim.player.primary.id;
  return 'fitted ' + sim.player.primary.id + ' + ' + sim.player.secondaries.map((w) => w.id).join(',');
})()`;
/**
 * Three darts in a loose row `ahead` of you, harmless and held where they are (`window.__held`, see HOLD_FOR), you held
 * where you are, for a gun to be fired at; then `seconds` of play, firing your primary with `fire`, a secondary with `secondary` at the start.
 */
const DARTS_AHEAD = (ahead) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion);
  window.__you = { at: f.position.clone(), facing: f.quaternion.clone() };
  window.__held = [0, 1, 2].map((i) => {
    const at = f.position.clone().addScaledVector(fwd, ${ahead}).addScaledVector(right, (i - 1) * 18);
    const e = sim.spawnEnemy('dart', at.clone());
    e.stun = 100;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    return { e, at };
  });
  return 'darts ahead';
})()`;
/** One harmless gunboat `ahead` of you, held as DARTS_AHEAD's darts are. */
const GUNBOAT_AHEAD = (ahead) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  window.__you = { at: f.position.clone(), facing: f.quaternion.clone() };
  const at = new V(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(${ahead}).add(f.position);
  const e = sim.spawnEnemy('gunboat', at.clone());
  e.stun = 100;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  window.__held = [{ e, at }];
  return 'a gunboat ahead';
})()`;
const HOLD_FOR = (seconds, { fire = false, secondary = false } = {}) => `(() => {
  const f = starwake.sim.player.flight;
  const hold = () => {
    for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); }
    f.position.copy(window.__you.at);
    f.quaternion.copy(window.__you.facing);
    f.velocity.set(0, 0, 0);
  };
  starwake.input.fire = ${fire};
  for (let i = 0; i < Math.round(${seconds} * 60); i++) {
    starwake.input.secondary = ${secondary} && i < 6;
    hold();
    starwake.advance(1 / 60);
  }
  starwake.input.fire = false;
  starwake.input.secondary = false;
  return 'held ${seconds} s';
})()`;


/** The Arc caster (the new primaries design, PR 2): a sector of `environment` with the run's gun refitted to it at level 5. */
const ARC_SECTOR = (environment) => `(() => {
  const p = starwake.progress, side = p.side;
  p.standing = { ...p.standing, [side]: { points: Math.max(60, p.standing?.[side]?.points ?? 0) } };
  p.items.arccaster = 5;
  starwake.run.loadouts[starwake.run.ship].primary = { id: 'arccaster', level: 5 };
  if (!starwake.jumpToSector(starwake.run.sector, { planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor(environment, 4242)} })) return 'FAIL: jumpToSector refused';
  const sim = starwake.sim;
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  if (sim.player.primary.id !== 'arccaster') return 'FAIL: primary ' + sim.player.primary.id;
  return '${environment}, fitted ' + sim.player.primary.id;
})()`;

/**
 * Ships held ahead of you for the arc, each `[ahead, right, up]`: darts, or with `wing` your wingmen; `window.__held`
 * (see ARC_UNTIL) holds them and you.
 */
const ARC_HELD = (darts, wing = []) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion), up = new V(0, 1, 0).applyQuaternion(f.quaternion);
  const where = ([ahead, r, u]) => f.position.clone().addScaledVector(fwd, ahead).addScaledVector(right, r).addScaledVector(up, u);
  for (const e of sim.enemies) e.alive = false;
  for (const w of sim.wing) w.alive = false;
  starwake.advance(1 / 60); // gone before more are called, so there is room for them
  window.__you = { at: f.position.clone(), facing: f.quaternion.clone() };
  const hold = (e, spot) => {
    e.stun = 100;
    e.arrivedAt = -100;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    e.flight.position.copy(where(spot));
    return { e, at: where(spot) };
  };
  const spawned = ${JSON.stringify(darts)}.map((spot) => [sim.spawnEnemy('dart', where(spot)), spot]);
  if (spawned.some(([e]) => !e)) return 'FAIL: no room for darts';
  window.__held = spawned.map(([e, spot]) => hold(e, spot));
  const spots = ${JSON.stringify(wing)};
  if (spots.length) {
    const came = sim.callWing({ elite: false });
    for (const w of came.slice(spots.length)) w.alive = false;
    window.__held.push(...spots.map((spot, i) => hold(came[i], spot)));
  }
  for (let i = 0; i < (spots.length ? 180 : 40); i++) { // a called wingman warps in first
    for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); }
    f.position.copy(window.__you.at); f.velocity.set(0, 0, 0);
    starwake.advance(1 / 60);
  }
  return window.__held.length + ' ships held';
})()`;

/**
 * A frame at a time until the arc shows: with `fire`, your own trigger; else one bolt of `owner`'s (a level-5 gun's)
 * from held ship `from` (null: from behind you) at held ship `to` (null: at you). `bolt`: stop with the bolt in flight.
 */
const ARC_UNTIL = ({ fire = false, owner = 'player', from = null, to = 0, bolt = false } = {}) => `(() => {
  const sim = starwake.sim, f = sim.player.flight;
  const hold = () => {
    for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.stun = 100; }
    f.position.copy(window.__you.at); f.quaternion.copy(window.__you.facing); f.velocity.set(0, 0, 0);
  };
  sim.invincible = ${owner !== 'enemy'}; // an enemy's arc leaps only from a hit that hurts
  sim.player.guard = 0;
  if (!${fire}) {
    const target = ${to === null ? 'sim.player' : `window.__held[${to}].e`}, shooter = ${from === null ? 'null' : `window.__held[${from}].e`};
    const at = target.flight.position, start = shooter ? shooter.flight.position.clone() : at.clone().addScaledVector(new at.constructor(0, 0, -1).applyQuaternion(f.quaternion), 60);
    const dir = at.clone().sub(start).normalize();
    start.addScaledVector(dir, 8);
    sim.projectiles.spawn({
      pos: start, vel: dir.multiplyScalar(4000), damage: 13.5, owner: '${owner}', life: 0.1, radius: 0.6, kind: 'arc', damageKind: 'energy',
      side: ${owner === 'enemy' ? 'shooter?.side ?? null' : 'null'}, leaps: 4, leap: 160, falloff: 0.75,
    });
  }
  const arcs = starwake.gfx.scene.getObjectByName('leapArcs');
  for (let i = 0; i < 90; i++) {
    starwake.input.fire = ${fire};
    hold();
    starwake.advance(1 / 60);
    let flying = false;
    sim.projectiles.forEachActive((s) => { if (s.kind === 'arc') flying = true; });
    if (${bolt} ? flying : arcs.visible) {
      starwake.input.fire = false;
      return 'shown after ' + (i + 1) + ' frames';
    }
  }
  starwake.input.fire = false;
  return 'FAIL: no arc';
})()`;

/** `frames` frames of your own trigger held, your ship and the held ships where they were. */
const ARC_FIRE = (frames) => `(() => {
  const f = starwake.sim.player.flight;
  for (let i = 0; i < ${frames}; i++) {
    starwake.input.fire = true;
    for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.stun = 100; }
    f.position.copy(window.__you.at); f.quaternion.copy(window.__you.facing); f.velocity.set(0, 0, 0);
    starwake.advance(1 / 60);
  }
  return 'fired';
})()`;
/** A held trigger on `darts`, four frames 1/60 s apart: what strobes or hides the target only shows in sequence. */
const ARC_FRAMES = (label, darts) => [
  { call: ARC_HELD(darts) }, { call: ARC_FIRE(40) },
  ...['a', 'b', 'c', 'd'].flatMap((k) => [{ shot: `${label}-${k}` }, { call: ARC_FIRE(1) }]),
];

/** The pictures over one backdrop: your bolt at one dart, your leaps through five, a wingman's and an enemy's. */
const ARC_SHOTS = (label, over = []) => {
  const one = [[170, 0, -4]], pack = [[170, 0, -4], [185, 55, 8], [215, -70, 14], [240, 25, -30], [280, 90, 28]];
  return [
    { call: ARC_SECTOR('belt') }, { settle: 3 },
    ...over,
    { call: ARC_HELD(one) }, { call: ARC_UNTIL({ fire: true, bolt: true }) }, { shot: `${label}-1-one` },
    { call: ARC_HELD(pack) }, { call: ARC_UNTIL({ fire: true }) }, { shot: `${label}-2-jumping` },
    { call: ARC_HELD(pack, [[60, -45, -6]]) }, { call: ARC_UNTIL({ owner: 'wing', from: 5 }) }, { shot: `${label}-3-wingman` },
    { call: ARC_HELD([[200, 0, 20]], [[75, -55, 0], [110, 45, 10]]) }, { call: ARC_UNTIL({ owner: 'enemy', from: 0, to: null }) }, { shot: `${label}-4-enemy` },
    ...ARC_FRAMES(`${label}-5-held`, one), ...ARC_FRAMES(`${label}-6-nothing`, []).slice(0, 4),
  ];
};

/**
 * The Beam carbine (the new primaries design, §5): a sector of `environment` at `quality` with the run's gun refitted to
 * it at level 1 (its warm-up long enough to catch).
 */
const BEAM_SECTOR = (environment, quality) => `(() => {
  const p = starwake.progress, side = p.side;
  p.standing = { ...p.standing, [side]: { points: Math.max(30, p.standing?.[side]?.points ?? 0) } };
  p.items.beamcarbine = 1;
  starwake.run.loadouts[starwake.run.ship].primary = { id: 'beamcarbine', level: 1 };
  starwake.gfx.setQuality('${quality}');
  if (!starwake.jumpToSector(starwake.run.sector, { planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor(environment, 4242)} })) return 'FAIL: jumpToSector refused';
  const sim = starwake.sim;
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  if (sim.player.primary.id !== 'beamcarbine') return 'FAIL: primary ' + sim.player.primary.id;
  return '${environment} ${quality}';
})()`;

/**
 * `frames` frames from cold with the trigger held (`release`: then that many let go), you and the held ships where they
 * are, your nose turning over the last of them to `window.__turn` (a point) when one is set.
 */
const BEAM_FIRE = (frames, { release = 0, turn = 0 } = {}) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, M = starwake.gfx.camera.matrix.constructor;
  const from = window.__you.facing.clone();
  const to = window.__turn ? from.clone().setFromRotationMatrix(new M().lookAt(window.__you.at, window.__turn, new V(0, 1, 0).applyQuaternion(from))) : from;
  const step = (fire, q) => {
    for (const e of sim.enemies) if (!window.__held.some((h) => h.e === e)) e.alive = false; // no wave's strays in the picture
    for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.stun = 100; if (e.__q) e.flight.quaternion.copy(e.__q); }
    f.position.copy(window.__you.at); f.velocity.set(0, 0, 0); f.quaternion.copy(q);
    starwake.aim.reset(q);
    starwake.input.fire = fire;
    starwake.advance(1 / 60);
  };
  for (let i = 0; i < 40; i++) step(false, from); // cold, and what the last shot left is gone
  for (let i = 0; i < ${frames}; i++) step(true, i > ${frames} - ${turn} ? from.clone().slerp(to, Math.min(1, (i - (${frames} - ${turn})) / (${turn} || 1))) : from);
  for (let i = 0; i < ${release}; i++) step(false, from);
  starwake.input.fire = false;
  return 'ramp ' + sim.player.primary.ramp.toFixed(2);
})()`;

/** One ship of `role` held `ahead` of you (`shield`: how much it has), `right` and `up`; a mirror faces you. */
const BEAM_TARGET = (role, ahead, { shield = 0, right = 0, up = -3, keep = false, face = false } = {}) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor;
  if (!${keep}) { for (const e of sim.enemies) e.alive = false; for (const w of sim.wing) w.alive = false; starwake.advance(1 / 60); window.__held = []; window.__turn = null; }
  window.__you ??= { at: f.position.clone(), facing: f.quaternion.clone() };
  const at = new V(${right}, ${up}, -${ahead}).applyQuaternion(window.__you.facing).add(window.__you.at);
  const e = sim.spawnEnemy('${role}', at.clone());
  if (!e) return 'FAIL: no ${role}';
  e.arrivedAt = -100; e.arrival = 0; e.stun = 100;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.dmg.shield = e.dmg.shieldMax = ${shield};
  if (${face}) e.__q = new Q().setFromUnitVectors(new V(0, 1, 0), window.__you.at.clone().sub(at).normalize());
  window.__held.push({ e, at });
  return '${role} held';
})()`;

/** Where you are now, with your nose level and then `pitch` radians down, is where the next shots are fired from. */
const BEAM_POSE = (pitch = 0) => `(() => {
  const f = starwake.sim.player.flight, V = f.position.constructor;
  const q = f.quaternion.clone().multiply(f.quaternion.clone().setFromAxisAngle(new V(1, 0, 0), -${pitch}));
  window.__you = { at: f.position.clone(), facing: q };
  window.__held = []; window.__turn = null;
  for (const e of starwake.sim.enemies) e.alive = false;
  return 'posed';
})()`;

/** Where you face the nearest big rock from 190 off it. */
const BEAM_ROCK = `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, M = starwake.gfx.camera.matrix.constructor;
  for (const e of sim.enemies) e.alive = false;
  const rock = sim.asteroids.filter((a) => a.alive && !a.satellite && a.radius > 14).sort((a, b) => a.pos.distanceTo(f.position) - b.pos.distanceTo(f.position))[0];
  if (!rock) return 'FAIL: no rock';
  rock.hp = rock.hpMax = 1e6;
  const dir = rock.pos.clone().sub(f.position).normalize(), at = rock.pos.clone().addScaledVector(dir, -(rock.radius + 190));
  window.__you = { at, facing: f.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, rock.pos, new V(0, 1, 0))) };
  window.__held = []; window.__turn = null;
  return 'facing a rock';
})()`;

/** The second ship your nose turns to: the last held. */
const BEAM_TURN = `(() => { window.__turn = window.__held[window.__held.length - 1].at; return 'turning'; })()`;

/** The pictures over one backdrop at one quality: `over` what to do after the sector is built. */
const BEAM_SHOTS = (label, quality, over = [], { rock = true, pitch = 0 } = {}) => {
  const shot = (name) => ({ shot: `${label}-${quality}-${name}` });
  const full = quality === 'high';
  return [
    { call: BEAM_SECTOR('belt', quality) }, { settle: 3 },
    ...over,
    { call: BEAM_POSE(pitch) },
    { call: BEAM_TARGET('dart', 170) },
    { call: BEAM_FIRE(8) }, shot('1-cold'),
    ...(full ? [{ call: BEAM_FIRE(22) }, shot('2-warming')] : []),
    { call: BEAM_FIRE(75) }, shot('3-full-hull'),
    ...(full ? [{ call: BEAM_FIRE(75, { release: 9 }) }, shot('4-draining')] : []),
    ...(full ? [
      { call: BEAM_SECTOR('belt', quality) }, { settle: 3 }, ...over, { call: BEAM_POSE(pitch) },
      { call: BEAM_TARGET('dart', 170, { right: -10 }) }, { call: BEAM_TARGET('dart', 210, { right: 50, keep: true }) }, { call: BEAM_TURN },
      { call: BEAM_FIRE(75, { turn: 14 }) }, shot('5-sweeping'),
      { call: BEAM_FIRE(95, { turn: 30 }) }, shot('6-second-ship'),
    ] : []),
    { call: BEAM_SECTOR('belt', quality) }, { settle: 3 }, ...over, { call: BEAM_POSE(pitch) },
    { call: BEAM_TARGET('dart', 170, { shield: 1e6 }) }, { call: BEAM_FIRE(75) }, shot('7-shield'),
    { call: BEAM_TARGET('reflector', 170, { face: true }) }, { call: BEAM_FIRE(75) }, shot('8-mirror'),
    { call: BEAM_SECTOR('belt', quality) }, { settle: 3 }, ...over, { call: BEAM_POSE(pitch) },
    { call: BEAM_TARGET('dart', 170, { right: 900 }) }, { call: BEAM_FIRE(75) }, shot('9-nothing'),
    ...(rock ? [{ call: BEAM_SECTOR('belt', quality) }, { settle: 3 }, { call: BEAM_ROCK }, { call: BEAM_FIRE(75) }, shot('10-rock')] : []),
  ];
};

/** The Ricochet gun (the new primaries design, PR 3): a sector of `environment` with the run's gun refitted to it at level 5. */
const RICO_SECTOR = (environment) => `(() => {
  const p = starwake.progress, side = p.side;
  p.standing = { ...p.standing, [side]: { points: Math.max(150, p.standing?.[side]?.points ?? 0) } };
  p.items.ricochet = 5;
  starwake.run.loadouts[starwake.run.ship].primary = { id: 'ricochet', level: 5 };
  if (!starwake.jumpToSector(starwake.run.sector, { planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor(environment, 4242)} })) return 'FAIL: jumpToSector refused';
  const sim = starwake.sim;
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  if (sim.player.primary.id !== 'ricochet') return 'FAIL: primary ' + sim.player.primary.id;
  return '${environment}, fitted ' + sim.player.primary.id;
})()`;

/**
 * A frame at a time until a slug has bounced (with `fire`, your own trigger; else one level-5 slug of `owner`'s from held
 * ship `from` at held ship `to`), then `after` frames more: the turn and the way out of it. `spent`: until no slug is
 * left in flight instead, its legs still showing.
 */
const RICO_UNTIL = ({ fire = true, owner = 'player', from = null, to = 0, after = 5, spent = false } = {}) => `(() => {
  const sim = starwake.sim, f = sim.player.flight;
  const hold = () => {
    for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.stun = 100; }
    f.position.copy(window.__you.at); f.quaternion.copy(window.__you.facing); f.velocity.set(0, 0, 0);
  };
  sim.invincible = true;
  for (let i = 0; i < 40; i++) { hold(); starwake.advance(1 / 60); } // what came before it is gone
  if (!${fire}) {
    let shooter = null, dir, start;
    if (${from === null}) ({ way: dir, start } = window.__shot);
    else {
      shooter = window.__held[${from ?? 0}].e;
      dir = window.__held[${to}].e.flight.position.clone().sub(shooter.flight.position).normalize();
      start = shooter.flight.position.clone().addScaledVector(dir, 8);
    }
    sim.projectiles.spawn({
      pos: start, vel: dir.multiplyScalar(900), damage: 55, owner: '${owner}', life: 1, radius: 0.6, kind: 'ricochet', damageKind: 'kinetic',
      side: ${owner === 'enemy' ? 'shooter?.side ?? null' : 'null'}, bounces: 2, bounce: sim.player.primary.shot.bounce,
    });
  }
  let left = -1, fired = false;
  for (let i = 0; i < 120; i++) {
    let bounced = false, flying = false;
    sim.projectiles.forEachActive((s) => { if (s.kind === 'ricochet') { flying = true; if (s.bounced) bounced = true; } });
    fired ||= flying;
    starwake.input.fire = ${fire} && !fired;
    if (bounced && left < 0) left = ${after};
    if (${spent} ? fired && !flying : left === 0) { starwake.input.fire = false; return 'shown after ' + i + ' frames'; }
    if (left > 0) left--;
    hold();
    starwake.advance(1 / 60);
  }
  starwake.input.fire = false;
  return 'FAIL: no bounce';
})()`;

/**
 * You `back` short of a spot and `up` over it, nose on it (`spot`: a page expression giving { at, normal }, where a slug
 * is to meet a rock or the ground), the sky cleared, and a dart held `out` along the way it glances off there. With
 * `aside`, the slug is to come from that far to your left (`window.__shot`, see RICO_UNTIL), so its turn is seen side on.
 */
const RICO_BANK = (spot, { back = 170, up = 0, out = 110, aside = 0 } = {}) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  for (const e of sim.enemies) e.alive = false;
  for (const w of sim.wing) w.alive = false;
  const found = ${spot};
  if (!found) return 'FAIL: nowhere to bank off';
  const { at, normal } = found;
  const flat = new V(0, 0, -1).applyQuaternion(f.quaternion).setY(0).normalize();
  const from = at.clone().addScaledVector(flat, -${back}).add(new V(0, ${up}, 0));
  const start = ${aside} ? at.clone().add(new V(-flat.z, 0, flat.x).multiplyScalar(-${aside})).add(new V(0, ${up}, 0)) : from;
  const way = at.clone().sub(start).normalize(), mirror = way.clone().addScaledVector(normal, -2 * way.dot(normal));
  window.__shot = { start, way };
  f.position.copy(from);
  f.quaternion.setFromRotationMatrix(new (starwake.gfx.camera.matrix.constructor)().lookAt(from, at, new V(0, 1, 0)));
  f.velocity.set(0, 0, 0);
  starwake.aim.reset(f.quaternion);
  window.__you = { at: from.clone(), facing: f.quaternion.clone() };
  const where = at.clone().addScaledVector(mirror, ${out});
  const e = sim.spawnEnemy('dart', where.clone());
  if (!e) return 'FAIL: no room for a dart';
  e.stun = 100; e.arrivedAt = -100; e.arrival = 0; e.dmg.hull = e.dmg.hullMax = 1e6;
  window.__held = [{ e, at: where }];
  for (let i = 0; i < 60; i++) {
    e.flight.position.copy(where); e.flight.velocity.set(0, 0, 0); e.stun = 100;
    f.position.copy(from); f.quaternion.copy(window.__you.facing); f.velocity.set(0, 0, 0);
    starwake.advance(1 / 60);
  }
  return 'set to bank';
})()`;
/** A rock near you, met right of and below its middle. */
const RICO_ROCK = `(() => {
  const near = sim.asteroids.filter((a) => a.alive && !a.satellite && a.radius > 14).sort((a, b) => a.pos.distanceTo(f.position) - b.pos.distanceTo(f.position))[0];
  if (!near) return null;
  const right = new V(1, 0, 0).applyQuaternion(f.quaternion), ahead = new V(0, 0, -1).applyQuaternion(f.quaternion).setY(0).normalize();
  const normal = right.clone().multiplyScalar(0.75).addScaledVector(ahead, -0.66).normalize();
  near.hp = near.hpMax = 1e6;
  return { at: near.pos.clone().addScaledVector(normal, near.radius), normal };
})()`;
/** Flat ground ahead of you. */
const RICO_GROUND = `(() => {
  const t = sim.terrain, normal = new V();
  for (let x = 0; x < 600; x += 20) if (t.normalAt(x, 0, normal).y > 0.995) return { at: new V(x, t.surfaceAt(x, 0), 0), normal: normal.clone() };
  return null;
})()`;

/** ARC_HELD, with your aim set along your nose too, so your target is what the nose is on. */
const RICO_HELD = (darts, wing = []) => [{ call: ARC_HELD(darts, wing) }, { call: `(starwake.aim.reset(window.__you.facing), 'aimed')` }];

/** A held trigger on the pack, four frames three steps apart: what clutters or strobes only shows in sequence. */
const RICO_FRAMES = (label, darts) => [
  ...RICO_HELD(darts), { call: ARC_FIRE(70) },
  ...['a', 'b', 'c', 'd'].flatMap((k) => [{ shot: `${label}-${k}` }, { call: ARC_FIRE(3) }]),
];

/** The pictures over one backdrop: your slug, its glance off a ship into another, a wingman's and an enemy's, held fire. */
const RICO_SHOTS = (label, over = []) => {
  const pair = [[170, 0, -4], [165, 80, 4]], pack = [[170, 0, -4], [165, 80, 4], [200, -75, 18], [230, 30, -35], [260, 95, 30]];
  return [
    { call: RICO_SECTOR('belt') }, { settle: 3 },
    ...over,
    ...RICO_HELD(pair), { call: RICO_UNTIL({ after: 3 }) }, { shot: `${label}-1-turn` },
    { call: RICO_UNTIL({ spent: true }) }, { shot: `${label}-2-spent` },
    ...RICO_HELD(pack, [[70, -50, -8]]), { call: RICO_UNTIL({ fire: false, owner: 'wing', from: 5 }) }, { shot: `${label}-3-wingman` },
    ...RICO_HELD([[230, 10, 20]], [[110, -45, -6], [115, 50, 8]]), { call: RICO_UNTIL({ fire: false, owner: 'enemy', from: 0, to: 1 }) }, { shot: `${label}-4-enemy` },
    ...RICO_FRAMES(`${label}-5-held`, pack),
  ];
};

/**
 * Look down at a spot from `eye` (page expressions giving { x, y, z }): the ship held out of the picture behind the
 * camera for half a second of game time (the fliers cleared away), then the camera put at `eye`, looking at `at`, and
 * the frame drawn again; the HUD hidden, its markers being placed for the chase camera.
 */
const LOOK = (eye, at) => `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, e = ${eye}, c = ${at};
  const eyeV = cam.position.clone().set(e.x, e.y, e.z), atV = cam.position.clone().set(c.x, c.y, c.z);
  const back = eyeV.clone().sub(atV).setLength(150).add(eyeV);
  for (let k = 0; k < 30; k++) {
    sim.player.flight.position.copy(back);
    sim.player.flight.velocity.set(0, 0, 0);
    for (const x of sim.enemies) if (x.alive && !x.grounded) x.alive = false;
    sw.advance(1 / 60);
  }
  cam.position.copy(eyeV);
  cam.up.set(0, 1, 0);
  cam.lookAt(atV);
  cam.updateMatrixWorld();
  sw.view.redraw();
  document.getElementById('hud').style.visibility = 'hidden';
  return 'looking from ' + [e.x, e.y, e.z].map(Math.round) + ' at ' + [c.x, c.y, c.z].map(Math.round);
})()`;

/** The city craft of `kind` nearest the middle, seen from close by: where the sim has it half a second on (the steps LOOK takes). */
const CRAFT_CLOSE = (kind) => `(() => {
  const { traffic } = starwake.sim;
  let best = null;
  // A shuttle waits on its pad a while between ways, so the city is run on until one of the kind is out.
  for (let tries = 0; tries < 60 && !best; tries++) {
    if (tries) starwake.advance(1);
    for (const c of traffic.craft) {
      const p = c.kind === '${kind}' && c.gone === Infinity && traffic.whereIs(c, starwake.sim.time + 0.5, {});
      if (p && p.size > 0.99 && (!best || Math.hypot(p.x, p.z) < Math.hypot(best.x, best.z))) best = p;
    }
  }
  if (!best) return 'FAIL: no ${kind} out';
  const { x, y, z, ax, az } = best, k = '${kind}' === 'shuttle' ? 2.2 : 1;
  const eye = { x: x + (ax * 13 - az * 11) * k, y: y + 6 * k, z: z + (az * 13 + ax * 11) * k }, at = { x, y, z };
  return ${LOOK('eye', 'at')};
})()`;

const ROW_FOV = 18;
/**
 * A gunboat, a missile frigate, a Reaver and your own ship in an arc about the camera, `far` from it and each turned
 * alike to it, nose three quarters on, the star behind the camera and the HUD hidden: their sizes side by side, through
 * a long lens (ROW_FOV), which draws the ends of the row no wider than its middle. With
 * `plates`, the Reaver first strips that many wrecks beside it.
 */
const SIZE_ROW = (far, plates = 0) => `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, you = sim.player, V = cam.position.constructor;
  for (const e of sim.enemies) e.alive = false;
  sw.advance(1 / 60);
  const mid = you.flight.position.clone(), away = mid.clone().add(new V(0, 0, 1200));
  const hold = (ship, at) => { ship.flight.position.copy(at); ship.flight.velocity.set(0, 0, 0); };
  const reaver = sim.spawnEnemy('reaver', mid, undefined, 3);
  if (!reaver) return 'FAIL: no Reaver';
  for (let n = 0; n < ${plates}; n++) {
    sim.addWreck(reaver.flight.position.clone().add(new V(0, 0, -30)), 6, n % 2 ? 'hegemony' : 'compact');
    for (let s = 0; s < 40 && (reaver.parts ?? []).filter((p) => p.alive).length <= n; s++) { hold(you, away); sw.advance(1); }
  }
  const plated = (reaver.parts ?? []).filter((p) => p.alive).length;
  if (plated !== ${plates}) return 'FAIL: ' + plated + ' plates';
  for (const h of sim.wreckHulks) h.life = 0;
  const row = [sim.spawnEnemy('gunboat', mid.clone().add(new V(0, 60, 0)), undefined, 3, { side: 'hegemony' }), sim.spawnEnemy('frigate', mid.clone().add(new V(0, -60, 0)), undefined, 3, { side: 'compact' }), reaver, you];
  const star = sim.plan.star.pos, eye = mid.clone(), up = new V(0, 1, 0), look = eye.clone().sub(new V(...star)).setY(0).normalize();
  for (const e of sim.enemies) if (!row.includes(e) && !e.mount) e.alive = false; // a wave that came meanwhile
  for (let k = 0; k < 6; k++) {
    row.forEach((ship, i) => {
      const bearing = ((row.length - 1) / 2 - i) * 0.12;
      hold(ship, look.clone().applyAxisAngle(up, bearing).multiplyScalar(${far}).add(eye));
      ship.flight.quaternion.setFromAxisAngle(up, Math.atan2(-look.x, -look.z) + bearing - (2 * Math.PI) / 3);
    });
    sw.advance(1 / 60);
    sim.projectiles.forEachActive((b) => sim.projectiles.kill(b)); // their bolts would cross each other's hulls
  }
  cam.position.copy(eye).add(new V(0, ${far} * 0.25, 0));
  cam.up.set(0, 1, 0);
  cam.lookAt(eye.clone().addScaledVector(look, ${far}));
  cam.fov = ${ROW_FOV};
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  sw.view.redraw();
  document.getElementById('hud').style.visibility = 'hidden';
  return row.map((s) => (s === you ? 'you' : s.role) + ' ' + s.radius.toFixed(1)).join(', ') + ', from ' + ${far};
})()`;

/** The middle of site `pick` (a page expression over `sites`) and how far its parts spread, or null. */
const SITE_VIEW = (pick, far, up) => {
  const site = `(() => {
    const sim = starwake.sim, sites = sim.sites, site = ${pick};
    if (!site) return null;
    const pts = [...site.targets, ...site.pieces, ...site.guards, ...(site.dome ? site.dome.relays : [])];
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cz = pts.reduce((a, p) => a + p.z, 0) / pts.length;
    const span = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.z - cz)));
    const dist = Math.max(200, span * 1.9) * ${far}, a = site.approach ?? 0, y = sim.terrain.surfaceAt(cx, cz);
    return { site, at: { x: cx, y, z: cz }, eye: { x: cx + Math.cos(a) * dist, y: y + dist * ${up}, z: cz + Math.sin(a) * dist } };
  })()`;
  return site;
};

/** Look at site `pick` (a page expression over `sites`) from its way in, the whole of it in view. */
const LOOK_AT_SITE = (pick, { far = 1, up = 0.75 } = {}) => `(() => {
  const v = ${SITE_VIEW(pick, far, up)};
  if (!v) return 'no such site on this ' + starwake.sim.terrain.plan.biome + ' surface';
  const said = ${LOOK('v.eye', 'v.at')};
  return v.site.kind + (v.site.nest ? ' (nest)' : '') + ': ' + said;
})()`;

/** On the ground in sector `n`, the first whose biome passes `test` (a page expression over `biome`) and that stands a radar guard (a repair rig takes its place on some, and some are laid without one). */
const RADAR_GROUND = (n, test) => `(() => {
  const sw = starwake;
  for (let sectorSeed = 1; sectorSeed <= 200; sectorSeed++) {
    if (!sw.jumpToSector(${n}, { planet: true, leg: 'surface', boss: null, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed })) return 'FAIL: no jump';
    sw.sim.invincible = true;
    sw.advance(1);
    const biome = sw.sim.terrain?.plan.biome;
    if ((${test}) && sw.sim.enemies.some((e) => e.alive && e.caller)) return biome + ', seed ' + sectorSeed;
  }
  return 'FAIL: no radar';
})()`;

/** The first standing radar (a guard that calls), looked at from 130 out and 80 up, with what stands round it. */
const RADAR_CLOSE = `(() => {
  const sim = starwake.sim, e = sim.enemies.find((x) => x.alive && x.caller);
  if (!e) return 'FAIL: no radar';
  const p = e.flight.position, at = { x: p.x, y: p.y, z: p.z }, eye = { x: p.x + 92, y: p.y + 80, z: p.z + 92 };
  return 'a radar ' + e.plan.radius.toFixed(1) + ' round: ' + ${LOOK('eye', 'at')};
})()`;

/** A player bolt dropped straight onto the next standing relay of the first dome with relays: it falls. */
const KILL_A_RELAY = `(() => {
  const sim = starwake.sim, dome = sim.domes.find((d) => d.sources.length > 1);
  if (!dome) return 'FAIL: no dome with relays';
  const id = dome.sources.find((s) => !s.lost)?.id, e = sim.enemies.find((x) => x.id === id);
  if (!e) return 'FAIL: no standing source';
  const p = e.flight.position, from = p.clone().set(p.x, p.y + 30, p.z);
  sim.projectiles.spawn({ pos: from, vel: from.clone().set(0, -600, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6, kind: 'bolt' });
  starwake.advance(0.2);
  return 'relay ' + id + (e.alive ? ' FAIL: still standing' : ' down') + ', ' + dome.sources.filter((s) => !s.lost).length + ' left';
})()`;

/**
 * Sector `from` on up to 40 seeds of its own, each seed's surfaces (L through its biomes) until one has a convoy (`biome`
 * its biome, `kind` its kind, or any but `not`): the same seed finds the same one.
 */
const FIND_CONVOY = (from, { biome = null, not = null, kind = null } = {}) => `(() => {
  const L = () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyL' })); };
  const fits = () => starwake.sim.convoy && ${biome ? `starwake.sim.terrain.plan.biome === '${biome}'` : 'true'} && ${not ? `starwake.sim.convoy.plan.kind !== '${not}'` : 'true'} && ${kind ? `starwake.sim.convoy.plan.kind === '${kind}'` : 'true'};
  const seen = [];
  for (let n = ${from}; n < ${from} + 40; n++) {
    starwake.jumpToSector(${from}, { sectorSeed: n * 7919 }); // a seed of its own each time round
    for (let k = 0; k < 8; k++) {
      L();
      if (fits()) return starwake.sim.convoy.plan.kind + ' on ' + starwake.sim.terrain.plan.biome + ' at sector ${from}, try ' + n;
      seen.push((starwake.sim.terrain?.plan.biome ?? 'space') + (starwake.sim.convoy ? '+' : ''));
    }
  }
  return 'FAIL: no convoy in 40 seeds: ' + seen.slice(0, 40).join(' ');
})()`;

/** Look at the convoy's lead vehicle still on its road from `back` behind it and `up` over it, the column ahead. */
const LOOK_AT_COLUMN = (back, up) => `(() => {
  const c = starwake.sim.convoy, e = c.ships.find((s) => s.alive);
  if (!e) return 'FAIL: no vehicle on the road';
  const p = e.flight.position, v = e.flight.velocity.clone().setY(0).normalize();
  const at = { x: p.x - v.x * 25, y: p.y, z: p.z - v.z * 25 };
  const eye = { x: p.x - v.x * ${back} + v.z * 20, y: p.y + ${up}, z: p.z - v.z * ${back} - v.x * 20 };
  return c.plan.kind + ': ' + ${LOOK('eye', 'at')};
})()`;

/** A round from over the convoy's first vehicle takes `share` of its hull; `seconds` on, look where it stands or stood. */
const HIT_THE_LEAD = (share, seconds) => `(() => {
  const sim = starwake.sim, [e] = sim.convoy.ships, p = e.flight.position, v = e.flight.velocity.clone().setY(0).normalize();
  const from = p.clone().set(p.x, p.y + 30, p.z);
  if (${share}) sim.projectiles.spawn({ pos: from, vel: from.clone().set(0, -600, 0), damage: e.dmg.hullMax * ${share}, owner: 'player', life: 1, radius: 0.6, kind: 'bolt' });
  const before = e.dmg.hull;
  starwake.advance(${seconds});
  return 'hull ' + Math.round(before) + ' to ' + Math.round(e.dmg.hull) + ' of ' + Math.round(e.dmg.hullMax) + ', ' + ${LOOK('{ x: p.x - v.x * 45 + v.z * 30, y: p.y + 28, z: p.z - v.z * 45 - v.x * 30 }', 'p')};
})()`;

/** Look along the convoy's road at its `pick` (a page expression over `c`, the convoy, giving { x, z, dx, dz }), from `far` off and `up` over. */
const LOOK_ALONG_ROAD = (pick, far, up) => `(() => {
  const c = starwake.sim.convoy, sim = starwake.sim, q = ${pick};
  if (!q) return 'none here';
  const y = q.y ?? sim.terrain.surfaceAt(q.x, q.z), at = { x: q.x, y, z: q.z };
  const eye = { x: q.x - q.dx * ${far} + q.dz * ${far} * 0.4, y: y + ${up}, z: q.z - q.dz * ${far} - q.dx * ${far} * 0.4 };
  return ${LOOK('eye', 'at')};
})()`;
/** The convoy's shelter's door, and the way in. */
const SHELTER_DOOR = `(() => { const s = c.plan.shelter; return { x: s.door.x, z: s.door.z, dx: Math.cos(s.yaw), dz: Math.sin(s.yaw) }; })()`;
/** The middle of the convoy's first bridge, and the road's way there; null with none. */
const FIRST_BRIDGE = `(() => {
  const pts = c.plan.points, i = pts.findIndex((p) => p.y !== undefined);
  if (i < 0) return null;
  let j = i; while (pts[j + 1]?.y !== undefined) j++;
  const m = Math.floor((i + j) / 2), a = pts[m], b = pts[m + 1] ?? a, d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: a.x, z: a.z, y: a.y, dx: (b.x - a.x) / d, dz: (b.z - a.z) / d };
})()`;
const CONVOY_SHOTS = [
  { settle: 6 },
  { call: LOOK_AT_COLUMN(70, 35) }, { shot: 'column' },
  { call: LOOK_AT_COLUMN(160, 140) }, { shot: 'road' },
  { call: LOOK_ALONG_ROAD(SHELTER_DOOR, 120, 60) }, { shot: 'shelter' },
];

/** Over the gas giant (Tab+Enter), in your seat at `from` with your nose to `to` ([x, over the level, z] each), two thirds of a second there. */
const GAS_SEAT = (from, to) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, up = sim.terrain.mean;
  const at = new V(${from[0]}, up + ${from[1]}, ${from[2]}), way = new V(${to[0]}, up + ${to[1]}, ${to[2]}).sub(at).normalize(), yaw = Math.atan2(-way.x, -way.z), pitch = Math.asin(way.y);
  f.quaternion.setFromAxisAngle(new V(0, 1, 0), yaw).multiply(f.quaternion.clone().setFromAxisAngle(new V(1, 0, 0), pitch));
  for (let k = 0; k < 40; k++) { f.position.copy(at).addScaledVector(way, k * 0.9 - 36); f.velocity.copy(way).multiplyScalar(54); sw.aim.reset(f.quaternion); sw.advance(1 / 60); }
  sw.view.redraw();
})()`;
/** The first float of `kind` over the gas giant (gen/gasfloats.js), or its works `kind` (a number), from `far` off, `up` over its middle, `round` radians round from the sun's side. */
const GAS_LOOK = (kind, far, up, round = 0.6) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, a = sim.terrain.plan.sunAzimuth + ${round};
  const on = ${typeof kind === 'number' ? `sim.works[${kind}]` : `sim.afloat.find((o) => o.f.kind === '${kind}')`};
  for (let k = 0; k < 40; k++) {
    const at = on.flight.position.clone().add(new V(0, ${kind === 'balloon' ? 45 : kind === 'flaretower' ? 120 : kind === 'station' ? 15 : 10}, 0)), way = new V(-Math.sin(a) * ${far}, -${up}, -Math.cos(a) * ${far}).normalize();
    f.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-way.x, -way.z)).multiply(f.quaternion.clone().setFromAxisAngle(new V(1, 0, 0), Math.asin(way.y)));
    f.position.copy(at).addScaledVector(way, -${far} + k * 0.3 - 12);
    f.velocity.copy(way).multiplyScalar(18); sw.aim.reset(f.quaternion); sw.advance(1 / 60);
  }
  sw.view.redraw();
})()`;
/** The rack under the stern of the first works, its guards on it, from `far` off. */
const GAS_STERN = (far) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor;
  for (let k = 0; k < 20; k++) {
    const w = sim.works[0].flight, at = new V(0, -30, 80).applyQuaternion(w.quaternion).add(w.position), way = new V(-0.45, 0.1, -1).applyQuaternion(w.quaternion).normalize();
    f.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-way.x, -way.z)).multiply(f.quaternion.clone().setFromAxisAngle(new V(1, 0, 0), Math.asin(way.y)));
    f.position.copy(at).addScaledVector(way, -${far}); f.velocity.copy(way).multiplyScalar(18); sw.aim.reset(f.quaternion); sw.advance(1 / 60);
  }
  sw.view.redraw();
})()`;
const GAS_KEY = [{ key: 'Tab+Enter', until: "starwake.sim.terrain?.plan.biome === 'gas'", max: 2 }];
/** L until the surface's biome is `biome` and (if `test`, a page expression over `sim`) it holds. */
const SURFACE = (biome, test = 'true') => [
  { key: 'KeyL', until: `starwake.sim.terrain?.plan.biome === '${biome}' && ((sim) => ${test})(starwake.sim)`, max: 14 },
];
const OPEN_BIOMES = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien'];

/**
 * Ground targets as `tests/tools/groundlit.mjs` measures them. `window.__lit` in the page finds the drawn meshes of the
 * ground ships `pick` (a page expression over `sim`) gives, and hides their lamps and beacons, hides them whole, or draws
 * them flat magenta (their mask); `repaint` builds them again in another paint without stepping the sim.
 */
const LIT_HELPERS = `(() => {
  const near = (o, ships) => ships.some((e) => e.flight.position.distanceTo(o.position) < 0.5);
  const meshes = (ships) => { const out = []; starwake.gfx.scene.traverse((o) => { if (o.userData?.setGlow && near(o, ships)) out.push(o); }); return out; };
  const kept = [];
  const set = (o, key, value) => { kept.push([o, key, o[key]]); o[key] = value; };
  // A kit model (a ground defence) is one mesh: its lamps are dials of its one material, and its mask keeps its motion.
  const masked = (material) => {
    const flat = material.clone();
    flat.userData = material.userData;
    flat.onBeforeCompile = function (shader) {
      material.onBeforeCompile.call(this, shader);
      shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);');
    };
    flat.customProgramCacheKey = () => 'lit-mask';
    return flat;
  };
  window.__lit = {
    reset() { const took = kept.some(([, key]) => key === 'hidden'); while (kept.length) { const [o, key, was] = kept.pop(); o[key] = was; } if (took) this.settle(); else starwake.view.redraw(); },
    bare(ships) {
      for (const g of meshes(ships)) g.traverse((m) => {
        if (m.isSprite || /^(glow|engine|vein|pivot\\d+|sac)$/.test(m.material?.name)) set(m, 'visible', false);
        for (const dial of ['uLamp', 'uVein', 'uFire']) if (m.material?.userData.u?.[dial]) set(m.material.userData.u[dial], 'value', 0);
      });
      starwake.view.redraw();
    },
    // The ground as it is without them: their shadows gone too, and drawn anew (a few frames, a tile each), or a target would be held against its own.
    none(ships) { for (const g of meshes(ships)) set(g, 'visible', false); for (const e of ships) set(e, 'hidden', true); this.settle(); },
    settle() { for (let k = 0; k < 60; k++) starwake.view.redraw(); },
    mask(ships) {
      let flat = null;
      for (const g of meshes(ships)) g.traverse((m) => { if (m.material?.name === 'glow') flat ??= m.material.clone(); });
      if (flat) { flat.color.setRGB(1, 0, 1); flat.fog = false; flat.toneMapped = false; }
      const kit = (m) => Boolean(m.material?.userData.u?.uPaint);
      if (!flat && !meshes(ships).some((g) => g.userData.kit)) return 'FAIL: no glow material to make the mask of';
      for (const g of meshes(ships)) g.traverse((m) => { if (m.isSprite) set(m, 'visible', false); else if (m.isMesh) set(m, 'material', kit(m) ? masked(m.material) : flat); });
      starwake.view.redraw();
      return 'ok';
    },
    repaint(ships, paint) {
      const sim = starwake.sim, cam = starwake.gfx.camera, at = cam.position.clone(), turn = cam.quaternion.clone(), drain = sim.drainEvents;
      for (const e of ships) Object.assign(e.palette, paint);
      sim.drainEvents = () => { sim.drainEvents = drain; return [...drain.call(sim), ...ships.map((e) => ({ type: 'refit', id: e.id }))]; };
      starwake.view.frame(0, 1, starwake.aim.quaternion);
      cam.position.copy(at); cam.quaternion.copy(turn); cam.updateMatrixWorld();
      starwake.view.redraw();
    },
  };
  return 'ok';
})()`;

/** Look at `pick`'s ship `n` from its shaded side (away from the sun), `far` off along the ground and `up` over it. */
const LOOK_SHADED = (pick, n, far, up) => LOOK(
  `(() => { const sim = starwake.sim, p = (${pick})[${n}].flight.position, a = sim.terrain.plan.sunAzimuth; return { x: p.x - Math.sin(a) * ${far}, y: p.y + ${up}, z: p.z - Math.cos(a) * ${far} }; })()`,
  `(() => { const sim = starwake.sim, p = (${pick})[${n}].flight.position; return { x: p.x, y: p.y + 4, z: p.z }; })()`);

/**
 * What floats in a sector's space, from beside it with the HUD away: `pick`, an expression for `{ pos, radius }` in `sim` and `V`, seen from `off` of its
 * radii, on the lit side of it turned by `turn` (radians) toward the shade.
 */
const BY_FLOATING = (pick, off, turn = 0.7, up = 0.25) => `(() => {
  const sw = starwake, { sim } = sw, c = sw.gfx.camera, V = c.position.constructor, it = ${pick};
  if (!it) return 'FAIL: none here';
  for (const id of ['hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  const at = new V().copy(it.pos.isVector3 ? it.pos : new V(...it.pos)), star = sim.plan.star ? new V(...sim.plan.star.pos) : new V(1, 0.6, 0.4).multiplyScalar(1e5);
  const lit = star.sub(at).normalize(), side = new V(0, 1, 0).cross(lit).normalize();
  c.position.copy(at).addScaledVector(lit.multiplyScalar(Math.cos(${turn})).addScaledVector(side, Math.sin(${turn})).add(new V(0, ${up}, 0)).normalize(), it.radius * ${off});
  c.up.set(0, 1, 0); c.lookAt(at); c.updateMatrixWorld(); sw.view.redraw();
  return 'radius ' + it.radius.toFixed(0);
})()`;
/** What the Bloom has that stays put, stood in a row on open ground (window.__still, by name), with a pod and a spire of a nest and the nearest growths. */
const STILL_ROW = `(() => {
  const sw = starwake, { sim } = sw, V = sim.player.flight.position.constructor, still = (window.__still = {});
  sim.invincible = true;
  for (const e of sim.enemies) if (e.alive) e.alive = false;
  const put = (name, e) => { still[name] = { pos: e.flight.position, radius: e.radius, ship: e }; };
  put('spitter', sim.spawnGround('spitter', 0, 0, 5, { objective: false }));
  put('eggsac', sim.spawnGround('eggsac', 70, 0, 5, { objective: false }));
  for (let look = 1; look < 60 && !(still.broadhive && still.tallhive); look++) {
    const e = sim.spawnGround('hive', still.broadhive || still.tallhive ? 140 : 210, 0, look * 977, { objective: false }), name = /tall|spire|chimney/.test(e.plan.design) ? 'tallhive' : 'broadhive';
    if (still[name]) e.alive = false; else put(name, e);
  }
  for (const site of sim.sites ?? []) for (const p of site.pieces ?? []) if (['pod', 'spire'].includes(p.kind) && !still[p.kind]) still[p.kind] = { pos: new V(p.x, sim.terrain.surfaceAt(p.x, p.z) + (p.kind === 'pod' ? 4 : 11), p.z), radius: p.kind === 'pod' ? 6 : 13 };
  return Object.entries(still).map(([k, v]) => k + ' ' + (v.ship?.plan.design ?? '') + ' ' + v.radius.toFixed(1)).join(', ');
})()`;
/** …and those of space: a mimic lying still and one awake, a jelly, a spore. */
const STILL_SPACE = `(() => {
  const sw = starwake, { sim } = sw, V = sim.player.flight.position.constructor, still = (window.__still = {}), from = sim.player.flight.position;
  for (const e of sim.enemies) if (e.alive) e.alive = false;
  for (const a of sim.asteroids) if (a.pos.distanceTo(from) < 420 && a.pos.distanceTo(from) > 1) a.alive = false;
  ['mimic', 'jelly', 'spore', 'awake'].forEach((name, i) => {
    const e = sim.spawnEnemy(name === 'awake' ? 'mimic' : name, new V(from.x + (i - 1.5) * 90, from.y + 60, from.z - 200));
    if (name === 'awake') { e.hidden = false; e.ai.mode = 'circle'; e.ai.timer = 1; }
    still[name] = { pos: e.flight.position, radius: e.radius, ship: e };
  });
  return 'ok';
})()`;

/** A mimic lying on the ground, as a sector of an alien world has them. */
const GROUND_MIMIC = `(() => {
  const sw = starwake, { sim } = sw;
  sim.invincible = true;
  for (const e of sim.enemies) if (e.alive) e.alive = false;
  const V = sim.player.flight.position.constructor, e = sim.spawnEnemy('mimic', new V(260, sim.terrain.surfaceAt(260, 260), 260)); // (spawnGround is for what stands on a foot)
  e.flight.position.y += e.radius * 0.4;
  e.flight.velocity.set(0, 0, 0);
  (window.__still = {}).mimic = { pos: e.flight.position, radius: e.radius, ship: e };
  return 'ok';
})()`;

/** Still creature `name` of STILL_ROW (all as they are) stood as `say` (a body given its handle `u` and its radius `r`) says, on the drawn frame. */
const STANDS = (name, say) => `(() => {
  const sw = starwake, { ship } = window.__still['${name}'];
  let mesh = null;
  sw.gfx.scene.traverse((o) => { if (o.userData.setStruck && o.position.distanceTo(ship.flight.position) < 1) mesh = o; });
  if (!mesh) return 'FAIL: not drawn';
  const u = mesh.userData, r = ship.radius, V = mesh.position.constructor;
  u.setDead(0); u.state.charge = 0; u.fly(9, u.state); u.state.charge = 0;
  ${say}
  u.setEngines(0);
  return '${name}';
})()`;
/** Eighty frames drawn, for what is built a little a frame (kitbuild.js buildSlices). */
const MANY_FRAMES = `(() => { starwake.loop.setPaused(true); for (let i = 0; i < 80; i++) starwake.advance(0.02); return 'ok'; })()`;
/** How light still creature `name` stands on the picture as it now is, by CIE lightness (0 to 100): what it covers and the ground behind it are told apart by drawing the frame without it. */
const LIGHTNESS = (name) => `(() => {
  const sw = starwake, it = window.__still['${name}'], from = sw.gfx.renderer.domElement, hide = [];
  sw.gfx.scene.traverse((o) => { if (it.ship ? o.userData.setEngines && o.position.distanceTo(it.ship.flight.position) < 1 : o.name === 'siteStructures') hide.push(o); });
  if (!hide.length) return 'FAIL: not drawn';
  const w = Math.min(from.width, 640), h = Math.min(from.height, 480), page = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  const read = () => { sw.view.redraw(); page.drawImage(from, (from.width - w) / 2, (from.height - h) / 2, w, h, 0, 0, w, h); return page.getImageData(0, 0, w, h).data; };
  const straight = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), light = (d, i) => { const y = 0.2126 * straight(d[i]) + 0.7152 * straight(d[i + 1]) + 0.0722 * straight(d[i + 2]); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
  const as = read(); for (const o of hide) o.visible = false;
  const bare = read(); for (const o of hide) o.visible = true;
  sw.view.redraw();
  const own = [], ground = [], off = [];
  for (let i = 0; i < as.length; i += 4) if (Math.abs(as[i] - bare[i]) + Math.abs(as[i + 1] - bare[i + 1]) + Math.abs(as[i + 2] - bare[i + 2]) > 18) { own.push(light(as, i)); ground.push(light(bare, i)); off.push(own.at(-1) - ground.at(-1)); }
  const mean = (l) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1), top = [...own].sort((a, b) => b - a).slice(0, Math.ceil(own.length / 10));
  return '${name}: ' + own.length + ' pixels, lightness ' + mean(own) + ' on ' + mean(ground) + ', brightest tenth ' + mean(top) + ', stands off by ' + mean(off.map(Math.abs)) + ', its light in all ' + off.reduce((a, b) => a + Math.max(0, b), 0).toFixed(0);
})()`;
/** The mimic of STILL_SPACE, `open` of the way burst (0: asleep) with `say` done to its handle `u`, its middle `V`, radius `r`; seen from `off` radii, `turn` (radians) round from straight ahead of it. */
const MIMIC = (open, off, turn, say = '') => `(() => {
  const sw = starwake, { ship } = window.__still.mimic, c = sw.gfx.camera, V = c.position.constructor, r = ship.radius;
  for (const id of ['hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  let mesh = null;
  sw.gfx.scene.traverse((o) => { if (o.userData.wake && o.position.distanceTo(ship.flight.position) < 1) mesh = o; });
  if (!mesh) return 'FAIL: not drawn';
  const u = mesh.userData;
  u.state.charge = 0; u.fly(9, u.state); u.wake(${open}, 99); u.setGlow(${open} === 1 ? 1 : 0);
  ${say}
  u.setEngines(0);
  c.position.copy(new V(Math.sin(${turn}), 0.35, -Math.cos(${turn})).normalize().multiplyScalar(r * ${off}).applyQuaternion(mesh.quaternion).add(mesh.position));
  c.up.set(0, 1, 0); c.lookAt(mesh.position); c.updateMatrixWorld(); sw.view.redraw();
  return u.version ? 'open ' + u.state.act : 'FAIL: its inside is not built yet';
})()`;
/** …by what the shot is called. */
const STOOD = {
  rest: '', open: 'u.state.charge = 1;', dead: 'u.setDead(1);',
  struck: 'u.setStruck(new V(...{ spitter: [-0.32, 0.25, -0.2], eggsac: [-0.3, 0.35, -0.45], broadhive: [-0.5, 0.14, -0.44], tallhive: [-0.13, 0.22, -0.2] }[ship.role === "hive" ? (ship.plan.design === "spire" ? "tallhive" : "broadhive") : ship.role].map((x) => x * r))); u.fly(0.12, u.state);',
};

/** The first seed from `from` whose sector in `env` is as `wanted(plan)` says. */
const seedWith = (env, wanted, from = 1) => { for (let s = from; ; s++) { const seed = seedFor(env, s); if (wanted(planSector(seed, env))) return seed; } };
/** The middle of the first dead warship of `navy` (null: either), in two if `broken`. */
const HULK = (navy, broken = false) => `(() => { const i = sim.derelictHulks.findIndex((d, n) => ${broken ? 'sim.plan.wrecks[n].pieces.length > 1 && ' : ''}${navy ? `d.side === '${navy}'` : 'true'}), w = sim.plan.wrecks[i], p = w?.pieces[0]; return p && { pos: ${broken} ? p.centers.at(-1) : p.centers[p.centers.length >> 1], radius: p.radius }; })()`;

/** The first standing structure of `kind`, seen from `out` times its near view. */
const AT_BUILDING = (kind, out) => `(() => {
  const sw = starwake, s = sw.sim.structures.find((x) => x.alive && x.kind === '${kind}');
  if (!s) return 'no ${kind} on this surface';
  const size = { tank: 28, silo: 44, mast: 56, wall: 36, bunker: 26 }['${kind}'] * ${out}, at = { x: s.x, y: s.y + ({ silo: 13, mast: 25 }['${kind}'] ?? 4), z: s.z };
  sw.gfx.camera.position.set(at.x + size * 0.55, at.y + size * 0.35, at.z - size * 0.8);
  sw.gfx.camera.up.set(0, 1, 0);
  sw.gfx.camera.lookAt(at.x, at.y, at.z);
  sw.gfx.camera.updateMatrixWorld();
  sw.view.redraw();
  return '${kind}';
})()`;
/** The ground defences stood in a row on open ground (window.__row, by name), everything else gone. */
const DEFENCE_ROW = `(() => {
  const sim = starwake.sim;
  sim.invincible = true;
  document.getElementById('hud').style.visibility = 'hidden';
  for (const e of sim.enemies) if (e.alive) e.alive = false;
  window.__row = {};
  [['flak', 'flak', 'twin'], ['beamtower', 'beamtower', 'tower'], ['battery', 'battery', 'battery'], ['flak-quad', 'flak', 'quad'], ['mortar', 'mortar', 'mortar'], ['pointdef', 'pointdef', 'pointdef'], ['radar', 'radar', 'dish'], ['generator-pylon', 'generator', 'pylon'], ['generator-dish', 'generator', 'dish'], ['popup', 'popup', 'popup'], ['flakbattery', 'flakbattery', 'tenfold'], ['rocketcarrier', 'rocketcarrier', 'crawler'], ['repairrig', 'repairrig', 'hand'], ['smokegun', 'smokegun', 'smoke']].forEach(([name, role, design], i) => {
    for (let look = 1; look < 60; look++) {
      const e = sim.spawnGround(role, (i % 5) * 60 - 120, Math.floor(i / 5) * 70, look * 977, { objective: false });
      if (e.plan.design === design) { window.__row[name] = e; return; }
      e.alive = false;
    }
  });
  return Object.keys(window.__row).join(' ');
})()`;
/**
 * `seconds` on, your ship held `off` from defence `name` (a world offset) so it turns on you, and seen from `from` of the
 * way there (radii of it, a world offset): a frame of it at work.
 */
const AT_DEFENCE = (name, { off = [60, 45, -150], from = [1.6, 1.1, -2.4], seconds = 1, warn = false } = {}) => `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, e = window.__row['${name}'], at = e.flight.position;
  const you = at.clone().add({ x: ${off[0]}, y: ${off[1]}, z: ${off[2]} });
  ${warn ? "if (e.ai.timer !== undefined && !window.__warned) { e.ai.timer = e.role === 'beamtower' ? 0.1 : 1.4; window.__warned = true; }" : 'window.__warned = false;'}
  for (let t = 0; t < ${Math.max(1, Math.round(seconds * 60))}; t++) {
    sim.player.flight.position.copy(you);
    sim.player.flight.velocity.set(0, 0, 0);
    for (const x of sim.enemies) if (x.alive && !x.grounded) x.alive = false;
    sw.advance(1 / 60);
  }
  cam.position.set(at.x + ${from[0]} * e.radius, at.y + ${from[1]} * e.radius, at.z + ${from[2]} * e.radius);
  cam.up.set(0, 1, 0);
  cam.lookAt(at.x, at.y + e.radius * 0.1, at.z);
  cam.updateMatrixWorld();
  sw.view.redraw();
  return e.plan.design + ' radius ' + e.radius.toFixed(1);
})()`;

/** The weather held off the pictures: walls of dust and tornadoes put off the map, and no gust of snow while they are taken. */
const CALM = { call: `(() => { const h = starwake.sim.hazards; [...(h?.storms ?? []), ...(h?.spouts ?? [])].forEach((s, k) => { s.x = s.z = 9000 + k * 900; }); if (h?.gust) Object.assign(h.gust, { phase: 'idle', timer: 1e9 }); return 'ok'; })()` };
const RUN_JS = (body) => ({ call: `(() => { ${body}; return 'ok'; })()` });

/** The shots that measure `pick`'s ships: `-bare` (no lamps or beacon), `-none` (no ships) and `-mask`, then all drawn. */
const measured = (name, pick) => [
  RUN_JS(`window.__lit.bare(${pick})`), { shot: `${name}-bare` }, RUN_JS(`window.__lit.reset()`),
  RUN_JS(`window.__lit.none(${pick})`), { shot: `${name}-none` }, RUN_JS(`window.__lit.reset()`),
  { call: `window.__lit.mask(${pick})` }, { shot: `${name}-mask` }, RUN_JS(`window.__lit.reset()`),
];

/** Every convoy paint, by whose it is (as the sheet's columns). */
const LIT_PAINTS = (ground) => Object.fromEntries(Object.keys(palettes.DEFENCE_PAINTS).map((side) => [side, palettes.convoyPaint(side, ground)]));
const COLUMN = 'sim.convoy.ships.concat(sim.convoy.gun).filter((e) => e.alive)';
const convoyPick = `(() => { const sim = starwake.sim; return ${COLUMN}; })()`;
const sacsPick = 'starwake.sim.convoy.ships.filter((e) => e.alive)'; // without the spitter riding it, which keeps its own
/** The convoy now found, as `name`: from 250 (measured, and drawn) and from 90 (drawn, for the sheet). */
const sighted = (ground, name, pick) => [
  { call: LOOK_SHADED('starwake.sim.convoy.ships', 1, 233, 90) }, ...measured(`${ground}-${name}`, pick), { shot: `${ground}-${name}-far` },
  { call: LOOK_SHADED('starwake.sim.convoy.ships', 1, 80, 40) }, { shot: `${ground}-${name}-near` },
];
/** Each paint on the convoy now found, sighted in turn. */
const sweep = (ground, paints, pick) => Object.entries(paints).flatMap(([name, paint]) => [RUN_JS(`window.__lit.repaint(${pick}, ${JSON.stringify(paint)})`), ...sighted(ground, name, pick)]);
const LIT_GROUNDS = ['rocky', 'ice', 'desert', 'lava', 'city'];

// The preview's show runs slowly headless (two steps a frame), so a capital ship takes this long to finish jumping in.
const SETTLE_CAPITAL = 30000;

/** Each capital's shots: from attack range, 300, 450 and 600 off its starboard flank, 300 off its port one (one is usually in shadow) and 300 off its engines. */
const capitalShots = (design) => [[300, 1], [450, 1], [600, 1], [300, -1], [300, 1, true]]
  .flatMap(([off, flank, stern = false]) => [{ call: CAPITAL_AT(design, off, flank, stern) }, { shot: `${stern ? 'stern' : flank > 0 ? 'starboard' : 'port'}-${off}` }]);

/**
 * The sector's boss (or, with `roles`, those bosses side by side, the first of them the sector's) held still and level
 * before you, its nose down -Z, and seen from `from` (a direction of its own frame) `off` away, after page code `set`
 * (over `boss`, the first): your ship is put `off` out along `from`, looking at it.
 */
/** Your own rounds down onto the parts of the boss `pick` says, along each one's mount: a gland's from farther out, so it lands after its plate's. */
const LOSE = (pick) => `for (const p of boss.parts.filter(${pick})) { const up = p.mount.up; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.role === 'gland' ? 200 : 40), vel: up.clone().multiplyScalar(-800), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 }); }`;
/** An ovarch's glands `which` (by their order) shot out, the plates over them first. */
const LOSE_GLANDS = (which) => LOSE(`(p) => { const g = boss.parts.filter((x) => x.role === 'gland').filter((_, i) => ${JSON.stringify(which)}.includes(i)); return g.includes(p) || g.some((x) => x.mount.under === p); }`);
const POSE = ({ from = [1, 0.1, 0], off = 260, set = '' } = {}) => `(() => {
  const sw = starwake, sim = sw.sim, boss = sim.boss, f = sim.player.flight;
  const V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const at = (window.__pose ??= boss.flight.position.clone());
  ${set};
  const eye = new V(...${JSON.stringify(from)}).normalize().multiplyScalar(${off}).add(at);
  for (let k = 0; k < 40; k++) {
    for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
    boss.stun = 1;
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.identity();
    for (const p of boss.parts) p.stun = 1;
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  return 'radius ' + boss.radius.toFixed(1) + ', ' + boss.parts.filter((p) => p.alive).length + ' parts';
})()`;

/** The sector's boss with those of `beside` (its role, how many places along) abreast of it, side on, `off` from you: the sizes a player meets them at. */
const ABREAST = (off, beside) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  if (!window.__row) {
    const at = sim.boss.flight.position.clone(), own = sim.boss;
    window.__row = [[own, at.clone(), 0]];
    for (const [role, x] of ${JSON.stringify(beside)}) {
      sim.boss = null;
      window.__row.push([sim.spawnBoss(at.clone().add(new V(0, 0, x * 175)), role), at.clone().add(new V(0, 0, x * 175)), x]);
    }
    sim.boss = own;
    sw.advance(6);
  }
  const at = window.__row[0][1], eye = at.clone().add(new V(-${off}, ${off} * 0.12, 0));
  for (let k = 0; k < 40; k++) {
    for (const e of sim.enemies) if (!e.mount && !window.__row.some(([b]) => b === e)) e.alive = false;
    for (const [boss, p] of window.__row) {
      boss.stun = 1;
      boss.flight.position.copy(p);
      boss.flight.velocity.set(0, 0, 0);
      boss.flight.quaternion.identity();
      for (const part of boss.parts) part.stun = 1;
    }
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  document.querySelectorAll('#hud, .hud').forEach((e) => { e.style.display = 'none'; });
  return window.__row.map(([b]) => b.role + ' ' + b.radius.toFixed(0)).join(', ');
})()`;

/** Into an ovarch's sector (8 up), a belt sector so every run sees the same sky, its boss arrived. */
/**
 * The ovarch, posed, spits the acid `name` at you, held where it stands. After `aimed` seconds (its shots gone, or a jet's
 * line stopped) you are drawn back and aside from where it aimed, so its rings and lines are seen; the shot is at `seconds`.
 */
const SPIT = (name, aimed, seconds) => `(() => {
  const sw = starwake, sim = sw.sim, boss = sim.boss, f = sim.player.flight, at = window.__pose, eye = f.position.clone(), q = f.quaternion.clone();
  const back = eye.clone().sub(at).normalize().multiplyScalar(110).add(eye);
  back.x += 45; back.y += 30;
  Object.assign(boss.ai, { brood: 9, burst: 9, wave: null, volley: null, pick: '${name}', next: 0.05 });
  boss.stun = 0;
  for (let i = 0; i < ${Math.round(seconds * 30)}; i++) {
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.identity();
    f.position.copy(i < ${Math.round(aimed * 30)} ? eye : back);
    f.velocity.set(0, 0, 0);
    f.quaternion.copy(q);
    sim.player.acid = 0;
    sw.advance(1 / 30);
  }
})()`;

const OVARCH_IN = ({ side, sector }) => [
  ...launchRun(side, sector),
  { call: JUMP(Math.max(8, sector), JSON.stringify({ boss: 'ovarch', planet: false, twist: null, capital: null, battle: null, sectorSeed: seedFor('belt', 4242) }), `starwake.run.boss === 'ovarch'`) },
  ...invincible, // the jump's own sim: its acid would take a pilot who never moves while the boss comes in
  { call: BOSS_IN }, { settle: 3 },
];

/**
 * `seconds` of a duel with the sector's boss, held still, you a few of its radii off its flank and looking at it, its
 * guards and guns gone and its shield down, `dps` of your bolts striking it all the while; with `to`, its hull put there first.
 */
const DUEL = (seconds, dps, to = null) => `(() => {
  const sw = starwake, sim = sw.sim, boss = sim.boss, f = sim.player.flight;
  const V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false;
  if (${to} !== null) boss.dmg.hull = ${to} * boss.dmg.hullMax;
  for (let k = 0; k < ${seconds} * 60; k++) {
    boss.stun = 1;
    boss.dmg.shield = 0;
    boss.flight.velocity.set(0, 0, 0);
    for (const p of boss.parts) { p.stun = 1; if (['turret', 'broadside', 'hangar', 'vent', 'gland', 'node', 'clamp'].includes(p.role)) p.alive = false; }
    const at = boss.flight.position, eye = new V(0.75, 0.35, -0.8).normalize().multiplyScalar(boss.radius * 3.2).applyQuaternion(boss.flight.quaternion).add(at);
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    if (k % 6 === 0) {
      const from = new V(k % 12 ? 3 : -3, -1, -8).applyQuaternion(f.quaternion).add(eye), mark = new V((k % 5) - 2, (k % 7) - 3, 0).multiplyScalar(boss.radius * 0.06).add(at);
      sim.projectiles.spawn({ pos: from, vel: mark.sub(from).normalize().multiplyScalar(900), damage: ${dps} / 10, owner: 'player', life: 1, radius: 0.6 });
    }
    sw.advance(1 / 60);
  }
  const s = boss.dmg.staying, tag = document.querySelector('.boss-tag');
  return boss.role + ', hull ' + (100 * boss.dmg.hull / boss.dmg.hullMax).toFixed(0) + '%, heat ' + s.heat.toFixed(0) + ', seal ' + s.seal.toFixed(1) + ', tag "' + (tag.hidden ? '' : tag.textContent) + '"';
})()`;

/**
 * The sector's carrier watched on its course until page expression `until` (over `sim`, `boss` and its `ai`) holds, then
 * for `more` seconds, you unhurt. By `how`: held still 'still', `off` from it, your nose kept on it; 'stare' the same,
 * your nose left where it was, so it crosses the view; 'fly', at cruise `off` from it with it in the corner of your eye.
 * `high` is how far over its level you stand (the tangent of it). `first` runs before, once. Its fighters are cleared
 * away and its flak held but where `fighters` and `flak` say.
 */
const PARADE = ({ until = 'true', more = 0, off = 330, how = 'still', first = '', fighters = false, flak = false, high = 0.18 }) => `(() => {
  const sw = starwake, sim = sw.sim, boss = sim.boss, ai = boss.ai, f = sim.player.flight;
  const V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, up = new V(0, 1, 0);
  const look = (at) => { f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, at, up)); sw.aim.reset(f.quaternion); };
  ${first};
  const place = () => { f.position.sub(boss.flight.position).setY(0).normalize().setY(${high}).normalize().multiplyScalar(${off}).add(boss.flight.position); };
  if ('${how}' !== 'stare') { place(); look(boss.flight.position); }
  let left = null;
  for (let t = 0; t < 60; ) {
    if (!${fighters}) for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
    if (!${flak}) ai.flak = 3;
    if ('${how}' === 'fly') {
      const to = boss.flight.position.clone().sub(f.position), way = to.clone().setY(0).normalize().applyAxisAngle(up, 0.42);
      look(f.position.clone().add(way));
      f.velocity.copy(way).multiplyScalar(60);
      if (to.length() < ${off} * 0.6) place();
    } else {
      f.velocity.set(0, 0, 0);
      if ('${how}' === 'still') look(boss.flight.position);
    }
    if (left === null && t >= 1 && (${until})) left = ${more};
    if (left !== null && left < 0.01) {
      const c = ai.course;
      return 'leg ' + c.legs + (c.run ? ', running' : ', turning') + ' at ' + boss.flight.velocity.length().toFixed(0) + ', ' + boss.flight.position.distanceTo(f.position).toFixed(0) + ' off, ' + boss.fighters + ' fighters, phase ' + boss.phase;
    }
    const dt = left === null ? 0.1 : Math.min(left, 0.05); // each advance draws a frame
    sw.advance(dt);
    t += dt;
    if (left !== null) left -= dt;
  }
  return 'FAIL: not in a minute: ${until.replace(/'/g, '"')}';
})()`;
/** For PARADE's `first`: a hit of yours brings the boss's hull to its mark at `share`, so its next stage starts as it does in a fight. */
const TO_MARK = (share) => `boss.dmg.shield = 0; boss.dmg.hull = ${share + 0.001} * boss.dmg.hullMax;
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new V(0, 0, 0.5)), vel: new V(0, 0, -60), damage: 500, owner: 'player', life: 1, radius: 0.6 })`;
/**
 * A warship boss watched from `off` away along `from` in its own frame, held there whatever way it turns, until page
 * expression `until` (over `sim`, `boss`, `ai` and `broad`, a Dreadnought's guns of the side you are off) holds, then for `more`
 * seconds; `quiet`: its guns asleep. `first` runs before, once. Falling apart, it is watched from where you were.
 */
const BESIDE = ({ from, off = 460, until = 'true', more = 0.5, first = '', quiet = false }) => `(() => {
  const sw = starwake, sim = sw.sim, boss = window.__warship = sim.boss ?? window.__warship, ai = boss.ai, f = sim.player.flight;
  const V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, broad = ai.broadsides?.[${from[0] > 0} ? 'right' : 'left'];
  ${first};
  let left = null;
  for (let t = 0; t < 60; ) {
    for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
    for (const p of boss.parts) p.stun = ${quiet} || t < 1 ? 0.2 : 0; // the eye comes to rest first
    if (broad && t < 1) Object.assign(broad, { from: Infinity, locked: false });
    f.position.copy(new V(${from}).normalize().multiplyScalar(${off}).applyQuaternion(boss.flight.quaternion)).add(boss.flight.position);
    f.velocity.copy(boss.flight.velocity);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, boss.flight.position, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    if (left === null && (${until})) left = ${more};
    if (left !== null && left < 0.01) return 'stage ' + boss.phase + ', ' + boss.parts.filter((p) => p.alive).length + ' parts, ' + sim.wreckHulks.length + ' hulks';
    const dt = left === null ? 0.05 : Math.min(left, 0.05); // each advance draws a frame
    sw.advance(dt);
    t += dt;
    if (left !== null) left -= dt;
  }
  return 'FAIL: never came to it';
})()`;
/** For BESIDE's `until`: as many of an Arsenal's missiles in the air. */
const WAVE = (n) => `sim.ordnance.homingOn(sim.player, []).length >= ${n}`;
/** For BESIDE's `first`: every frame on its right hangs fire with its missiles in it, and the middle one is shot away. */
const ARSENAL_BLOW = `boss.dmg.shield = 0;
  const e = boss.parts.find((p) => p.alive && p.mount.door === 1), out = e.mount.normal.clone().applyQuaternion(boss.flight.quaternion);
  Object.assign(ai.doors.frames[1], { age: 1, rounds: 8 });
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(out, 30), vel: out.multiplyScalar(-900), damage: 2000, owner: 'player', life: 1, radius: 0.6 })`;
/** For BESIDE's `first`: the two foremost frames on its right shot away, and its hull at two fifths. */
const ARSENAL_HURT = `boss.dmg.shield = 0; boss.dmg.hull = 0.4 * boss.dmg.hullMax;
  for (const e of boss.parts.filter((p) => p.role === 'frame' && p.mount.offset.x > 0).slice(0, 2)) {
    const out = e.mount.normal.clone().applyQuaternion(boss.flight.quaternion);
    ai.doors.frames[e.mount.door].age = 2;
    sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(out, 30), vel: out.multiplyScalar(-900), damage: 2000, owner: 'player', life: 1, radius: 0.6 });
  }`;
const SIDE_ON = 'Math.abs(new V(0, 0, -1).applyQuaternion(boss.flight.quaternion).dot(f.position.clone().sub(boss.flight.position).normalize())) < 0.35';
const MID_LEG = `ai.course.run && boss.flight.velocity.length() > 38 && ${SIDE_ON}`;

/** A boss as built, hardened under heavy fire, sealing at its phase mark (as it flares, and a second on), then let go. */
const BRACED = (n, boss, mark) => [
  { call: JUMP(n, JSON.stringify({ boss, planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === '${boss}'`) },
  { call: BOSS_IN },
  { call: DUEL(1, 10) }, { shot: `${boss}-soft` },
  { call: DUEL(2.5, 1200, 1) }, { shot: `${boss}-hardened` },
  { call: DUEL(0.35, 1200, mark + 0.002) }, { shot: `${boss}-sealing` },
  { call: DUEL(1.5, 1200) }, { shot: `${boss}-sealed` },
  { call: DUEL(12, 0) }, { shot: `${boss}-cooled` },
];

/** The Bastion's lit and shaded flanks at attack range and further out, in the open and in a nebula, and close to at low quality. */
const BASTION_HULL = [['ringed', 'high'], ['nebula', 'high'], ['ringed', 'low']].flatMap(([environment, quality]) => [
  { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
  { call: JUMP(4, JSON.stringify({ sectorSeed: seedFor(environment, 4242), planet: false, twist: null, capital: null, battle: null }), `starwake.sim.plan.environment === '${environment}'`) },
  ...(quality === 'low' ? [300] : [300, 600, 900]).flatMap((off) => ['lit', 'shaded'].flatMap((flank) => [
    { call: CAPITAL_AT('bastion', off, flank) }, { shot: `${environment}-${quality === 'low' ? 'low-' : ''}${flank}-${off}` },
  ])),
]);

/**
 * On a desert: its storms stilled and set out for a look, and `__P` the places found for them: `open`, a stretch of sand
 * with room to stand back from it on the `sg` side of x, and `mesa`, a cliff facing that way with sand before it.
 */
const STORM_PLACES = `(() => {
  const sim = starwake.sim, t = sim.terrain, at = (x, z) => t.surfaceAt(x, z), h = sim.hazards;
  if (!h?.storms.length) return 'FAIL: no storms on this ' + t.plan.biome;
  for (const s of h.storms) Object.assign(s, { vx: 0, vz: 0, radius: 220, heading: 0 });
  for (const p of h.spouts) Object.assign(p, { vx: 0, vz: 0, timer: 1e9 });
  const under = (x, z, r, lim) => { for (let a = 0; a < 6.28; a += 0.3) for (const k of [0, 0.4, 0.7, 1]) if (at(x + Math.cos(a) * r * k, z + Math.sin(a) * r * k) > lim) return false; return true; };
  const P = {};
  let high = -1;
  for (let x = -1200; x <= 1200; x += 60) for (let z = -1200; z <= 1200; z += 60) for (const sg of [1, -1]) {
    if (!P.open && at(x, z) < 45 && under(x, z, 330, 60) && under(x + sg * 700, z, 60, 60) && under(x + sg * 400, z, 100, 60)) P.open = { x, z, sg };
    if (at(x, z) > 150 && at(x + sg * 90, z) < 60 && under(x + sg * 330, z, 160, 60) && under(x + sg * 620, z, 100, 70)) {
      let n = 0;
      for (let k = -300; k <= 300; k += 50) n += at(x - sg * 30, z + k) > 150 ? 1 : 0;
      if (n > high) { high = n; P.mesa = { x: x + sg * 10, z, sg }; }
    }
  }
  if (!P.open || !P.mesa) return 'FAIL: no room for the storms: ' + JSON.stringify(P);
  window.__P = P;
  return JSON.stringify(P);
})()`;
/** The storms put at offsets [x to the camera's side, z] from place `at` of STORM_PLACES, or out of the way (null): walls first, then tornadoes. */
const PUT_STORMS = (at, walls, tornadoes = []) => `(() => {
  const P = window.__P.${at}, h = starwake.sim.hazards, t = starwake.sim.terrain;
  const put = (s, o, k) => { s.x = o ? P.x + P.sg * o[0] : 9000 + k * 900; s.z = o ? P.z + o[1] : 9000; };
  h.storms.forEach((s, k) => put(s, ${JSON.stringify(walls)}[k], k));
  h.spouts.forEach((p, k) => { put(p, ${JSON.stringify(tornadoes)}[k], k + 4); p.y = t.surfaceAt(p.x, p.z); });
  return 'storms at the ${at} place';
})()`;
/** Look from offset [x to the camera's side, height over the mean ground, z] of place `at` toward another. */
const LOOK_AT_STORM = (at, eye, to) => LOOK(...[eye, to].map(([x, y, z]) => `{ x: window.__P.${at}.x + window.__P.${at}.sg * ${x}, y: starwake.sim.terrain.mean + ${y}, z: window.__P.${at}.z + ${z} }`));
const QUALITY = (q) => ({ call: `(() => { starwake.gfx.setQuality('${q}'); starwake.view.redraw(); return '${q}'; })()` });

/** Down to a `biome` surface whose landmark is a `kind`, the first of 40 seeds that has one. */
const FIND_LANDMARK = (biome, kind) => ({ call: `(() => {
  const L = () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyL' })); };
  const n = starwake.run.sector;
  for (let i = 1; i <= 40; i++) {
    if (!starwake.jumpToSector(n, { twist: null, battle: null, capital: null, sectorSeed: i * 7919 })) return 'FAIL: jumpToSector refused';
    for (let k = 0; k < 14 && starwake.sim.terrain?.plan.biome !== '${biome}'; k++) L();
    if (starwake.sim.landmark?.kind === '${kind}') return '${kind} at try ' + i;
  }
  return 'FAIL: no ${kind} in 40 seeds';
})()` });
/** Down to a `biome` surface that a warden keeps a site of, the first of 40 seeds. */
const FIND_WARDEN = (biome) => ({ call: `(() => {
  const L = () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyL' })); };
  const n = Math.max(8, starwake.run.sector);
  for (let i = 1; i <= 40; i++) {
    if (!starwake.jumpToSector(n, { twist: null, battle: null, capital: null, sectorSeed: i * 7919 })) return 'FAIL: jumpToSector refused';
    for (let k = 0; k < 14 && starwake.sim.terrain?.plan.biome !== '${biome}'; k++) L();
    const e = starwake.sim.enemies.find((o) => o.role === 'warden');
    if (e) return 'a warden (' + e.side + ') at try ' + i;
  }
  return 'FAIL: no warden in 40 seeds';
})()` });
/** Your ship held `far` from the warden, `turn` degrees round from the line out from its site and `up` over it, facing it, till \`until\` of it (\`e\`, its mind \`a\`) holds, or 12 s; its shots do you no harm. */
/** One of the Bloom's middle-sized flyers (`role`), alone, a gunboat beside it if `beside`; flown on, you held `far` off it at `turn` degrees round it and `up` over, until `until` of its mind `a` (at the most 20 s). */
const BY_FLYER = (role, turn, far, up, until = 'true', { beside = false, least = 60, look = true } = {}) => ({ call: `(() => {
  const sw = starwake, { sim } = sw, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  sim.invincible = true;
  let e = sim.enemies.find((o) => o.alive && o.role === '${role}'), g = sim.enemies.find((o) => o.alive && o.role === 'gunboat');
  if (!e) { const at = f.position.clone().add(new V(0, 10, -200)); if (sim.terrain) at.y = Math.max(at.y, sim.terrain.surfaceAt(at.x, at.z) + 90); e = sim.spawnEnemy('${role}', at); window.__home = at.clone(); }
  if (${beside} && !g) g = sim.spawnEnemy('gunboat', e.flight.position.clone(), undefined, 5, { side: 'hegemony' });
  const a = e.ai, home = window.__home, r = ${turn} * Math.PI / 180;
  let k = 0;
  for (; k < 1200 && !(k >= ${least} && (${until})); k++) {
    for (const o of sim.enemies) if (o.alive && o !== e && o !== g) o.alive = false;
    e.dmg.hull = e.dmg.hullMax;
    if (${beside}) { e.flight.position.copy(home); e.flight.velocity.set(0, 0, 0); g.flight.position.copy(home).add(new V(Math.cos(r) * 15, 0, -Math.sin(r) * 15)); g.flight.velocity.set(0, 0, 0); g.flight.quaternion.copy(e.flight.quaternion); }
    const p = e.flight.position;
    f.position.set(p.x + Math.sin(r) * ${far}, p.y + ${up}, p.z + Math.cos(r) * ${far});
    f.velocity.set(0, 0, 0);
    if (${look}) f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, p, new V(0, 1, 0)));
    sw.advance(1 / 60);
  }
  return k < 1200 ? 'k ' + k : 'FAIL: it never did';
})()` });
const BY_WARDEN = (turn, far, up, until = 'true', least = 60) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor, e = sim.enemies.find((o) => o.role === 'warden');
  if (!e?.alive) return 'FAIL: no warden';
  const a = e.ai, out = Math.atan2(a.post.x - a.site.x, a.post.z - a.site.z) + (${turn} * Math.PI) / 180;
  sim.invincible = true;
  let k = 0;
  for (; k < 720 && !(k >= ${least} && (${until})); k++) {
    for (const o of sim.enemies) if (o.alive && !o.grounded && o !== e) o.alive = false;
    const p = e.flight.position, x = p.x + Math.sin(out) * ${far}, z = p.z + Math.cos(out) * ${far};
    f.position.set(x, Math.max(p.y + ${up}, sim.terrain.surfaceAt(x, z) + 12), z);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, p, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  sw.view.redraw();
  gfx.render();
  return e.side + ' warden, ' + a.mode + ' after ' + k + ' steps, ' + Math.round(e.flight.position.y - sim.terrain.surfaceAt(e.flight.position.x, e.flight.position.z)) + ' up';
})()` });
/** Down to a `biome` surface of `holder`'s (null: open space's) with an airfield, the first of 40 seeds, everybody in the air gone. */
const FIND_AIRFIELD = (biome, holder) => ({ call: `(() => {
  const L = () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyL' })); };
  const n = Math.max(8, starwake.run.sector), territory = ${JSON.stringify(holder && { kind: 'rival', sides: [holder] })};
  for (let i = 1; i <= 40; i++) {
    if (!starwake.jumpToSector(n, { twist: null, battle: null, capital: null, territory, sectorSeed: i * 7919 })) return 'FAIL: jumpToSector refused';
    for (let k = 0; k < 14 && starwake.sim.terrain?.plan.biome !== '${biome}'; k++) L();
    const field = starwake.sim.airfield;
    if (field) return 'an airfield (' + starwake.sim.raiders + ', ' + field.left + ') at try ' + i;
  }
  return 'FAIL: no airfield in 40 seeds';
})()` });
/** Your ship held at `from` looking at `to` (both of the field's own frame, `y` over its deck; a list of [x, y, z]) till `until` of the field (`d`) holds, or 40 s; `first` done to it before. */
const BY_AIRFIELD = (from, to, until = 'true', first = '', least = 30) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor, d = sim.airfield;
  if (!d) return 'FAIL: no airfield';
  const { x, z, level, yaw } = d.site.at, c = Math.cos(yaw), s = Math.sin(yaw), at = ([px, py, pz]) => new V(x + px * c + pz * s, level + 5 + py, z - px * s + pz * c);
  const eye = at(${JSON.stringify(from)}), to = at(${JSON.stringify(to)}), kill = () => sim.projectiles.spawn({ pos: d.e.flight.position.clone().add(new V(0, 30, 0)), vel: new V(0, -420, 0), damage: 1e7, owner: 'player', life: 1, radius: 0.6 });
  eye.y = Math.max(eye.y, sim.terrain.surfaceAt(eye.x, eye.z) + 6);
  sim.invincible = true;
  ${first};
  let k = 0;
  for (; k < 2400 && !(k >= ${least} && (${until})); k++) {
    for (const o of sim.enemies) if (o.alive && !o.grounded && !o.onStrip) o.alive = false;
    sim.spawnTimer = 1e9;
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  sw.view.redraw();
  gfx.render();
  return d.left + ' of ' + d.full + ' left, ' + d.coming + ' coming, after ' + k + ' steps';
})()` });
/** Your ship held `far` from the great walker's middle and `up` over its feet, `turn` degrees round from its front, looking at a point `high` up it. */
const BY_WALKER = (turn, far, up, high) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor;
  if (!sim.walker) return 'FAIL: no walker';
  for (let k = 0; k < 40; k++) {
    const { pos, yaw } = sim.walker.gait, foot = sim.terrain.surfaceAt(pos[0], pos[2]), a = yaw + (${turn} * Math.PI) / 180, x = pos[0] - Math.sin(a) * ${far}, z = pos[2] - Math.cos(a) * ${far};
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false;
    f.position.set(x, Math.max(foot + ${up}, sim.terrain.surfaceAt(x, z) + 25), z);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(pos[0], foot + ${high}, pos[2]), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  sw.view.redraw();
  gfx.render();
  return sim.walker.id + ' on ' + sim.terrain.plan.biome;
})()` });
/** The diving warship fought: your ship held `far` from its middle and `up` over the sea, `turn` degrees round from its bow, looking at a point `high` over its deck and drifting its way, till `sees` (of its attacks `a`, the warship `w`, the `sim`) is so; `strike`, one of its parts ('fore', 'aft' or 'core'), shot out as soon as it can be. */
const DIVER_FIGHT = (sees, turn, far, up, high, strike = null, wait = 60) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, w = sim.diver, p = sim.player, f = p.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor;
  if (!w) return 'FAIL: no warship';
  const part = { fore: w.houses[0], aft: w.houses[1], core: w.core }['${strike}'];
  let t = 0;
  for (; t < ${wait}; t += 1 / 60) {
    const { position: at } = w.body.flight, { yaw } = w.place, a = yaw + (${turn} * Math.PI) / 180, x = at.x - Math.sin(a) * ${far}, z = at.z - Math.cos(a) * ${far};
    if (w.mode === 'work' && !w.under) w.takes(w.core, 'player');
    if (part?.alive && !w.under && (part !== w.core || w.open)) {
      const to = part.flight.position, from = to.clone().add(new V(0, part.radius + 8, 0));
      sim.projectiles.spawn({ pos: from, vel: new V(0, -300, 0), damage: 1e5, owner: 'player', life: 0.3, radius: 0.6 });
    }
    for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
    p.dmg.hull = p.dmg.hullMax;
    f.position.set(x, Math.max(w.water + ${up}, sim.terrain.surfaceAt(x, z) + 12), z);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(at.x, w.water + ${high}, at.z), new V(0, 1, 0)));
    f.velocity.set(0, 0, -80).applyQuaternion(f.quaternion);
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
    if (t > 0.5 && ((a, w) => ${sees})(w.attacks, w)) break;
  }
  sw.view.redraw();
  gfx.render();
  return w.side + ', ' + w.mode + ', ' + w.stage + ' after ' + t.toFixed(1) + ' s';
})()` });
/**
 * The sky fortress fought: `strike` shot out of it first (a list of fans, or 'core'), then your ship held `far` off its middle, `turn` degrees round from its bow and `up` over it (below
 * it, less than 0), your sight `high` over its middle, till `sees` (of its attacks `a`, the fortress `w`) is so, or `wait` seconds.
 */
const FORT_FIGHT = (sees, turn, far, up, high = 0, strike = [], wait = 60) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, w = sim.fort, p = sim.player, f = p.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor, strike = ${JSON.stringify(strike)};
  if (!w) return 'FAIL: no fortress';
  let t = 0;
  for (; t < ${wait}; t += 1 / 60) {
    const { position: at } = w.body.flight, a = w.place.yaw + (${turn} * Math.PI) / 180, x = at.x - Math.sin(a) * ${far}, z = at.z - Math.cos(a) * ${far};
    if (w.mode === 'work') w.takes(w.core, 'player');
    const part = strike === 'core' ? (w.open ? w.core : null) : w.fans[strike.find((i) => w.fans[i].alive)];
    if (part?.alive) {
      const to = part.flight.position, way = new V(0, part === w.core ? -1 : 1, 0);
      sim.projectiles.spawn({ pos: to.clone().addScaledVector(way, part.radius + 30), vel: way.multiplyScalar(-300), damage: 1e5, owner: 'player', life: 0.3, radius: 0.6 });
    }
    for (const e of sim.enemies) if (e.alive && !w.has(e) && !w.attacks.ships.includes(e)) e.alive = false;
    p.dmg.hull = p.dmg.hullMax;
    f.position.set(x, Math.max(at.y + ${up}, sim.terrain.surfaceAt(x, z) + 25), z);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(at.x, at.y + ${high}, at.z), new V(0, 1, 0)));
    f.velocity.set(0, 0, -60).applyQuaternion(f.quaternion);
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
    if (t > 0.5 && ((a, w) => ${sees})(w.attacks, w)) break;
  }
  sw.view.redraw();
  gfx.render();
  return w.side + ', ' + w.mode + ', ' + w.fans.filter((n) => n.alive).length + ' fans, after ' + t.toFixed(1) + ' s';
})()` });
/** The great walker fought: `strike` done to it first (a list of knees to shoot out, its guns from 10 on, or 'core'), then your ship held as BY_WALKER holds it till `sees` (of its attacks `a`, the walker `w`) is so, or `wait` seconds. */
const WALKER_FIGHT = (strike, sees, turn, far, up, high, wait = 25) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, w = sim.walker, p = sim.player, f = p.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor;
  if (!w) return 'FAIL: no walker';
  w.takes(w.core, 'player');
  const shoot = (part) => { // a shell of yours from just off it, enough for whatever is left of it
    const at = part.flight.position, out = at.clone().sub(w.body.flight.position).setY(0).normalize().multiplyScalar(part.radius + 6).add(new V(0, part.radius * 0.7 + 4, 0)).add(at);
    sim.projectiles.spawn({ pos: out, vel: at.clone().sub(out).normalize().multiplyScalar(300), damage: 1e5, owner: 'player', life: 0.3, radius: 0.6 });
  };
  for (const part of ${strike === 'core' ? '[w.core]' : `${JSON.stringify(strike)}
    .map((k) => (k < 10 ? w.knees[k] : w.guns[k - 10]))`}) if (part.alive) shoot(part);
  let t = 0;
  for (; t < ${wait}; t += 1 / 60) {
    const { pos, yaw } = w.gait, foot = sim.terrain.surfaceAt(pos[0], pos[2]), a = yaw + (${turn} * Math.PI) / 180, x = pos[0] - Math.sin(a) * ${far}, z = pos[2] - Math.cos(a) * ${far};
    for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
    p.dmg.hull = p.dmg.hullMax;
    f.position.set(x, Math.max(foot + ${up}, sim.terrain.surfaceAt(x, z) + 12), z);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(pos[0], foot + ${high}, pos[2]), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
    const a2 = w.attacks;
    if (t > 0.5 && ((a, w) => ${sees})(a2, w)) break;
  }
  sw.view.redraw();
  gfx.render();
  return t < ${wait} ? 'seen at ' + t.toFixed(1) : 'FAIL: never seen';
})()` });
/** Your ship held `far` from the landmark and `up` over the ground, `turn` degrees round it from the sun (`front`: from its own front), facing `high` up it. */
const BY_LANDMARK = (turn, far, up, high, front = false) => ({ call: `(() => {
  const sw = starwake, { sim, gfx } = sw, l = sim.landmark, f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor;
  const [[, , fx], , [, , fz]] = l.relic?.pieces[0].turn ?? [[], [], []];
  const a = (${front} ? Math.atan2(-fx, -fz) : sim.terrain.plan.sunAzimuth) + (${turn} * Math.PI) / 180, x = l.x + Math.sin(a) * ${far}, z = l.z + Math.cos(a) * ${far}, foot = sim.terrain.surfaceAt(l.x, l.z);
  for (let k = 0; k < 40; k++) {
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false;
    f.position.set(x, Math.max(foot, sim.terrain.surfaceAt(x, z)) + ${up}, z);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(l.x, foot + ${high}, l.z), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  sw.view.redraw();
  gfx.render();
  return l.kind + ' from ' + ${far};
})()` });

/** Your ship held `far` from the surface's fullest site (nearest the middle), `up` over the ground there, `turn` degrees round it from the sun, facing `high` over it. */
const BY_SITE = (turn, far, up, high) => `(() => {
  const sw = starwake, { sim, gfx } = sw, t = sim.terrain, f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor;
  const spots = sim.sites?.length ? sim.sites.map((s) => s.targets) : [[...sim.enemies].filter((e) => e.grounded).map((e) => e.flight.position)];
  const [c] = spots.filter((s) => s.length).map((s) => ({ x: s.reduce((n, p) => n + p.x, 0) / s.length, z: s.reduce((n, p) => n + p.z, 0) / s.length })).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const best = [0, 15, -15, 30, -30, 45, -45, 60, -60].map((more) => { // the way in the ground between hides least
    const a = t.plan.sunAzimuth + ((${turn} + more) * Math.PI) / 180, x = c.x + Math.sin(a) * ${far}, z = c.z + Math.cos(a) * ${far}, y = t.surfaceAt(x, z), high = t.surfaceAt(c.x, c.z) + ${high};
    let over = y + ${up};
    for (let k = 0.05; k < 0.8; k += 0.05) over = Math.max(over, (t.surfaceAt(x + (c.x - x) * k, z + (c.z - z) * k) + 12 - high * k) / (1 - k));
    return { x, z, y, over, lift: over - y - ${up} + Math.abs(more) * 0.2 };
  }).sort((p, q) => p.lift - q.lift)[0];
  const { x, z, over } = best, to = new V(c.x, t.surfaceAt(c.x, c.z) + ${high}, c.z);
  for (let k = 0; k < 40; k++) {
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false;
    f.position.set(x, over, z);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  sw.view.redraw();
  gfx.render();
  return Math.round(over - best.y) + ' up, ' + spots.length + ' sites';
})()`;

/**
 * Stored run summaries for the run-over screen, one per kind of run it has to lay out. Test data.
 */
const RUN_OVERS = (() => {
  const base = { score: 0, best: 57393, newBest: false, was: 57393, sector: 1, sectorsCleared: 0, kills: 0, credits: 0, fromScore: 0, fromSectors: 0, fromChips: 0, fromTwists: 0, fromRescues: 0, fromWar: 0, spent: 0, mastery: [], standing: null, war: null, word: null };
  const war = (side, from, to, over = {}) => ({ name: 'Varga Shoals', side, from, to, runs: 9, weight: 1, reasons: [{ key: 'rivalCleared', count: 4, move: 8 }, { key: 'fleetWon', count: 1, move: 6 }, { key: 'theirPilots', count: 8, move: -6 }], pilots: [], squadron: [], resolved: null, ...over });
  const mate = (callsign, name, kills, fate, out) => ({ id: callsign, callsign, name, kills, fate, ...(out ? { out } : {}) });
  const news = (callsign, side, what, more = {}) => ({ id: callsign, side, name: `${callsign[0]}${callsign.slice(1).toLowerCase()} Ashdown`, callsign, what, ...more });
  const mastery = (ship, gained, points, rank, reached = false) => ({ ship, gained, points, rank, reached });
  const standing = (side, gained, points, rank, reached = false) => ({ side, gained, points, rank, reached });
  const record = {
    ...base, score: 84210, best: 84210, newBest: true, sector: 14, sectorsCleared: 13, kills: 212, credits: 6480, fromScore: 4210, fromSectors: 1950, fromChips: 640, fromTwists: 830, fromRescues: 300, spent: 1450,
    standing: standing('compact', 54, 104, 4, true), mastery: [mastery('gunship', 9, 16, 2, true)],
    war: war('compact', 22, 36, { squadron: [mate('KITE', 'Ana Voss', 11, 'flew'), mate('XENON', 'Piers Hallam', 7, 'downed', 2), mate('PLUMB', 'Odile Marsh', 4, 'killed'), mate('WREN', 'Tomas Reyl', 9, 'flew')], pilots: [news('DIREWOLF', 'hegemony', 'promoted', { tier: 'veteran' }), news('SABLE', 'compact', 'joined', { tier: 'rookie' }), news('VESPER', 'hegemony', 'killed'), news('RUNE', 'hegemony', 'joined', { tier: 'rookie' }), news('TIDE', 'hegemony', 'downed', { out: 3 })] }),
    word: { callsign: 'DIREWOLF', side: 'hegemony', text: "Somebody fetch them out. I'm not finished with that one." },
  };
  return {
    poor: { ...base, war: war('hegemony', -7, -12, { runs: 3, weight: 0.25, reasons: [{ key: 'ourPilots', count: 7, move: 16.25 }, { key: 'theirPilots', count: 8, move: -21.25 }], squadron: [mate('QUENCH', 'Radomir Ashgrave', 0, 'flew'), mate('BRASS', 'Wilmar Ulmgard', 0, 'flew')], pilots: [news('TIDEMARK', 'hegemony', 'promoted', { tier: 'veteran' })] }), word: { callsign: 'VESPER', side: 'compact', text: 'Out already? I barely got my guns warm.' } },
    record,
    won: { ...base, score: 41870, sector: 9, sectorsCleared: 8, kills: 121, credits: 6120, fromScore: 2090, fromSectors: 1200, fromWar: 4000, spent: 1170, standing: standing('compact', 36, 78, 3), war: war('compact', 91, 100, { runs: 17, squadron: [mate('KITE', 'Ana Voss', 6, 'flew'), mate('WREN', 'Tomas Reyl', 3, 'flew')], resolved: { won: true, runs: 17, path: [10, 20, 40, 55, 91, 100], next: 'Cinder Reach' } }), word: { callsign: 'KITE', side: 'compact', text: "That's their line gone, lead. Take us home." } },
    lost: { ...base, score: 6240, sector: 4, sectorsCleared: 3, kills: 38, credits: -346, fromScore: 312, fromSectors: 250, fromWar: 500, spent: 1408, mastery: [mastery('gunship', 2, 14, 1)], war: war('compact', -94, -100, { runs: 22, reasons: [{ key: 'frontLost', count: 1, move: -4 }, { key: 'theirPilots', count: 8, move: -2 }], squadron: [mate('KITE', 'Ana Voss', 2, 'killed')], resolved: { won: false, runs: 22, path: [-60, -94, -100], next: 'Cinder Reach' } }), word: { callsign: 'DIREWOLF', side: 'hegemony', text: 'Varga is ours. Tell them who took it.' } },
    noside: { ...base, score: 9120, best: 12400, was: 12400, sector: 5, sectorsCleared: 4, kills: 47, credits: 611, fromScore: 456, fromSectors: 140, fromChips: 15, mastery: [mastery('wayfarer', 6, 19, 1)] },
    full: { ...record, sector: 47, score: 1284900, best: 1284900, was: 1100000, kills: 1480, credits: 48210, fromScore: 40000, standing: standing('hegemony', 12, 420, 10), mastery: [mastery('tendership', 14, 72, 3, true), mastery('interceptor', 5, 41, 2), mastery('mattock', 2, 8, 0)], war: war('hegemony', 40, 40, { squadron: [mate('TIDEMARK', 'Radomir Ashgrave-Vantongeren', 61, 'downed', 4), mate('QUENCH', 'Wilmar Ulmgard', 1, 'killed'), mate('BRASS', 'Isaure Delacroix', 0, 'killed'), mate('NIGHTSHADE', 'Benedek Oyelaran', 24, 'flew')], pilots: record.war.pilots }), word: { callsign: 'NIGHTSHADE', side: 'hegemony', text: 'Forty-seven sectors, lead. Nobody back home is going to believe a word of it.' } },
    old: { score: 30500, best: 30500, newBest: true, sector: 8, sectorsCleared: 7, kills: 90, credits: 3100, fromScore: 3050, fromSectors: 700 }, // as saved before this screen: no `was`, no `word`
  };
})();

/** The run-over screen for each of RUN_OVERS over the backdrop now drawn, its shots named `<backdrop>-<run>`. */
const runOvers = (backdrop) => Object.entries(RUN_OVERS).flatMap(([name, s]) => [
  { call: `starwake.showRunOver(${JSON.stringify(s)}, { still: true }) ?? 'ok'` },
  { shot: `${backdrop}-${name}` },
]);

/**
 * The flames scenario: `ship` (a page expression) set to fly at its `top` or `boost` speed (`at`), its numbers
 * `params` (another), with no step of the sim between, so it neither gains nor loses. Only what the ship is at is set,
 * so the same shots run against a build whose flames read the throttle instead (`--before`).
 */
const AT_SPEED = `(ship, params, at) => {
  const f = ship.flight, V = f.position.constructor;
  const speed = { least: params.minSpeed, top: params.maxSpeed, boost: params.boostSpeed }[at];
  f.velocity.copy(new V(0, 0, -1).applyQuaternion(f.quaternion)).multiplyScalar(speed);
  f.throttle = at === 'least' ? 0 : 1;
  f.boosting = at === 'boost';
}`;
/** One frame drawn with no step of the sim, long enough for every flame to have eased to what it reads. */
const STILL_FRAME = `starwake.view.beforeStep(); starwake.view.frame(1.5, 1, starwake.aim.quaternion, 0);`;

/** Your ship in flight at `at` speed, seen from the chase camera, three darts held 160 ahead. */
const FLYING_AT = (at) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight;
  f.position.copy(window.__you.at);
  f.quaternion.copy(window.__you.facing);
  sw.aim.reset(f.quaternion);
  (${AT_SPEED})(sim.player, sim.playerParams, '${at}');
  for (let k = 0; k < 8; k++) { ${STILL_FRAME} }
  return 'at ' + Math.round(f.velocity.length());
})()`;

/** The Compact's Shepherd bought and flown (from the dock, before the launch). */
const FLY_SHEPHERD = `(() => {
  const p = starwake.progress;
  p.fleet.shepherd = { tracks: { hull: 3, engines: 3, boost: 3, tractor: 1, rate: 3, range: 3, damage: 3, hangar: 3 }, secondarySlots: 1, moduleSlots: 1 };
  p.ship = 'shepherd';
  return 'the Shepherd';
})()`;
/** Your ship turned so the star lights its right flank and its nose, for FROM's views. */
const STARLIT = `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const star = new V(...sim.plan.star.pos).sub(f.position).normalize();
  const nose = new V().crossVectors(new V(0, 1, 0), star).normalize().addScaledVector(star, 0.6).normalize();
  f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, f.position.clone().add(nose), new V(0, 1, 0)));
  sw.aim.reset(f.quaternion);
  return 'star-lit';
})()`;
/** The last frame drawn again from `eye` (ship lengths to the right, up and ahead of your ship), looking at it. */
const FROM = (right, up, ahead) => `(() => {
  const sw = starwake, p = sw.sim.player, cam = sw.gfx.camera, V = cam.position.constructor, q = p.flight.quaternion;
  const at = p.flight.position, off = new V(${right}, ${up}, -(${ahead})).multiplyScalar(p.radius).applyQuaternion(q);
  cam.position.copy(at).add(off);
  cam.up.set(0, 1, 0).applyQuaternion(q);
  cam.lookAt(at);
  cam.updateMatrixWorld();
  sw.view.redraw();
  document.getElementById('hud').style.visibility = 'hidden';
  return sw.sim.pack.drones.filter((d) => d.alive).length + ' drones out';
})()`;

/** The Hegemony's Ironclad bought and flown (from the dock, before the launch). */
const FLY_IRONCLAD = `(() => {
  const p = starwake.progress;
  p.fleet.ironclad = { tracks: { hull: 3, engines: 3, boost: 3, tractor: 1, rate: 3, range: 3, damage: 3, mounts: 3 }, secondarySlots: 1, moduleSlots: 1 };
  p.ship = 'ironclad';
  return 'the Ironclad';
})()`;
/** Ships `ids` owned too, as bought (the dock redraws them at its next tab). */
const OWN = (ids) => `(() => {
  const p = starwake.progress;
  const signatures = ['tractor', 'afterburner', 'plating', 'workshop', 'baffles', 'hangar', 'mounts', 'loaders']; // each ship reads its own
  const tracks = { ...Object.fromEntries(signatures.map((t) => [t, 1])), ...p.fleet.wayfarer.tracks };
  for (const id of ${JSON.stringify(ids)}) p.fleet[id] = { tracks: { ...tracks }, secondarySlots: 1, moduleSlots: 1 };
  return 'owned';
})()`;
/** How far the dock's body and the Loadout's side column would scroll, printed. */
const BODY_FITS = `(() => {
  const over = (s) => { const e = document.querySelector(s); return e.scrollHeight - e.clientHeight; };
  return 'body over by ' + over('.dock-body') + ', side column by ' + over('.loadout-side');
})()`;
/** Two tough darts held 220 off each flank, a little forward, for the turrets (see HOLD_FOR). */
const DARTS_ABEAM = `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion);
  const up = new V(0, 1, 0).applyQuaternion(f.quaternion);
  sim.killAllEnemies();
  starwake.advance(1 / 60);
  window.__you = { at: f.position.clone(), facing: f.quaternion.clone() };
  window.__held = [-1, 1].flatMap((side) => [0, 1].map((i) => {
    const at = f.position.clone().addScaledVector(right, side * 220).addScaledVector(fwd, 40 + i * 70).addScaledVector(up, i * 30);
    const e = sim.spawnEnemy('dart', at.clone());
    e.stun = 100;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    return { e, at };
  }));
  return 'darts abeam';
})()`;
/** Both broadsides loaded, or both just fired. */
const FLANKS = (load) => `(() => { for (const f of starwake.sim.batteries.flanks) { f.load = ${load}; f.shells = 0; } return 'flanks at ${load}'; })()`;
const ironcladViews = (name) => [
  { call: HUD_BACK }, { call: HOLD_FOR(0.02) }, { shot: `${name}-chase` },
  { call: FROM(2.6, 0.8, 0) }, { shot: `${name}-right` },
  { call: FROM(-2.6, 0.8, 0) }, { shot: `${name}-left` },
  { call: FROM(1.3, 1, 2.4) }, { shot: `${name}-front` },
  { call: FROM(-1.3, 1.6, -2.4) }, { shot: `${name}-behind` },
  { call: FROM(1.2, 3, -1.2) }, { shot: `${name}-top` },
  { call: FROM(1.6, -2, 1) }, { shot: `${name}-below` },
  { call: FROM(11, 4, 5) }, { shot: `${name}-far` },
];

const HUD_BACK = `(() => { document.getElementById('hud').style.visibility = ''; return 'hud'; })()`;
const shepherdViews = (name) => [
  { call: HUD_BACK }, { call: HOLD_FOR(0.05) }, { shot: `${name}-chase` },
  { call: FROM(3.2, 1, 0) }, { shot: `${name}-side` },
  { call: FROM(1.6, 1.1, 3) }, { shot: `${name}-front` },
  { call: FROM(1.4, 2, -2.8) }, { shot: `${name}-behind` },
];

/** A fourth dart held off to your right, the one that shoots you. */
const DART_ASIDE = `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  const at = f.position.clone().addScaledVector(new V(1, 0, 0).applyQuaternion(f.quaternion), 60).addScaledVector(new V(0, 0, -1).applyQuaternion(f.quaternion), 15);
  const e = window.__aside = sim.spawnEnemy('dart', at.clone());
  e.stun = 100;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  window.__held.push({ e, at });
  return 'a dart aside';
})()`;
/** What the pack is taught in the `shepherd-perks` shots, and the pack so taught, with no memory of the last. */
const PACK_LESSONS = [[], ['finish'], ['picket'], ['guard'], ['hunt'], ['mind'], ['tactics'], ['finish', 'guard', 'mind'], ['picket', 'hunt', 'tactics']];
const TAUGHT = (taught) => `(() => {
  const sim = starwake.sim, pack = sim.ship.pack, lessons = ${JSON.stringify(taught)};
  for (const k of ['finish', 'picket', 'guard', 'hunt', 'mind', 'tactics']) pack[k] = lessons.includes(k);
  sim.hurtYou.at = -Infinity;
  for (const e of sim.enemies) if (!window.__held.some((h) => h.e === e)) e.alive = false; // whoever came meanwhile
  for (const d of sim.pack.drones) d.mind.foe = null;
  return lessons.join(', ') || 'nothing';
})()`;

const PLAYER_SHIPS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock', 'switchblade'];
/** A copy of each of the ships every side can fly as drawn at its `at` speed, kept (with its radius) for FLAME_ROW. */
const SHIP_COPIES = (at) => `(() => {
  const sw = starwake;
  window.__copies = ${JSON.stringify(PLAYER_SHIPS)}.map((id) => {
    sw.run.ship = id;
    if (!sw.jumpToSector(sw.run.sector)) throw new Error('jumpToSector refused');
    const sim = sw.sim;
    (${AT_SPEED})(sim.player, sim.playerParams, '${at}');
    ${STILL_FRAME}
    const mesh = sw.view.poseOf(sim.player);
    return { id, radius: sim.player.radius, mesh: mesh.clone(true) };
  });
  return 'copied ' + window.__copies.map((c) => c.id + ' ' + c.radius.toFixed(1)).join(', ');
})()`;

/**
 * The copies of `names` (yours, see SHIP_COPIES) and the `roles` spawned, at their `at` speed, side by side, seen from
 * above through a long lens, noses to the left, so their flames' lengths compare. `gap` between rows, two columns.
 */
const FLAME_ROW = (at, names, roles, gap, columns) => `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, V = cam.position.constructor;
  const stats = ${JSON.stringify(Object.fromEntries(['gunboat', 'frigate', 'carrier'].map((r) => [r, ROLE_STATS[r].flight])))};
  for (const e of sim.enemies) e.alive = false;
  sw.advance(1 / 60);
  const mid = sim.player.flight.position.clone().add(new V(0, 1500, 0));
  const turned = new V(0, 0, -1), west = new V(-1, 0, 0);
  const spawned = ${JSON.stringify(roles)}.map((role) => {
    const e = sim.spawnEnemy(role, mid.clone(), undefined, 3, { side: role === 'frigate' ? 'compact' : 'hegemony' });
    if (!e) throw new Error('no ' + role);
    e.arrival = 0;
    return e;
  });
  for (const e of sim.enemies) if (!spawned.includes(e) && !e.mount) e.alive = false;
  const copies = ${JSON.stringify(names)}.map((id) => window.__copies.find((c) => c.id === id));
  const all = [...copies, ...spawned];
  const rows = Math.ceil(all.length / ${columns});
  const place = (i) => mid.clone().add(new V((Math.floor(i / rows) - (${columns} - 1) / 2) * ${gap} * 2.4, 0, ((i % rows) - (rows - 1) / 2) * ${gap}));
  spawned.forEach((e, i) => {
    e.flight.position.copy(place(copies.length + i));
    e.flight.quaternion.setFromUnitVectors(turned, west);
    (${AT_SPEED})(e, stats[e.role], '${at}');
  });
  ${STILL_FRAME}
  const root = sw.view.poseOf(sim.player).parent;
  copies.forEach((c, i) => {
    c.mesh.position.copy(place(i));
    c.mesh.quaternion.setFromUnitVectors(turned, west);
    c.mesh.visible = true;
    root.add(c.mesh);
  });
  sw.view.poseOf(sim.player).visible = false;
  const span = Math.max(rows * ${gap}, ${columns} * ${gap} * 2.4 / cam.aspect);
  cam.fov = 18;
  cam.position.copy(mid).add(new V(0, (span / 2) / Math.tan((cam.fov * Math.PI) / 360) * 1.08, 0));
  cam.up.set(0, 0, -1);
  cam.lookAt(mid);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  sw.view.redraw();
  copies.forEach((c) => root.remove(c.mesh));
  document.getElementById('hud').style.visibility = 'hidden';
  return all.map((s) => (s.mesh ? s.id : s.role) + ' ' + s.radius.toFixed(1)).join(', ');
})()`;

const flameShots = (side, sector) => [
  ...launchRun(side, sector), ...invincible,
  { call: DARTS_AHEAD(90) },
  { call: HOLD_FOR(0.5) },
  ...['least', 'top', 'boost'].flatMap((at) => [{ call: FLYING_AT(at) }, { shot: `flying-${at}` }]),
  ...['least', 'top', 'boost'].flatMap((at) => [
    { call: SHIP_COPIES(at) },
    { call: FLAME_ROW(at, PLAYER_SHIPS, ['gunboat', 'frigate'], 14, 2) },
    { shot: `row-${at}` },
    ...(at === 'top' ? [ // a carrier never boosts
      { call: FLAME_ROW(at, ['gunship', 'mattock'], ['gunboat', 'frigate', 'carrier'], 55, 1) },
      { shot: 'carrier' },
    ] : []),
    { call: `(() => { document.getElementById('hud').style.visibility = ''; starwake.jumpToSector(starwake.run.sector); return 'ok'; })()` },
  ]),
  ...['meridian', 'bastion'].flatMap((design) => [{ call: CAPITAL_AT(design, 900, 1, true) }, { wait: 500 }, { shot: `${design}-stern` }]),
];

/**
 * Events handed to the game as the sim's own, so the HUD says them as in play: `events` is a page expression over `sim`
 * giving the list. One frame is drawn.
 */
const INJECT = (events) => `(() => {
  const sim = starwake.sim, drain = sim.drainEvents;
  sim.drainEvents = () => { sim.drainEvents = drain; return [...drain.call(sim), ...(${events})]; };
  starwake.advance(1 / 60);
  return 'ok';
})()`;
/** Fly on until the page expression `until` over `sim` holds, a frame a step, so the HUD's clocks run with the sim's. */
const FLY_UNTIL = (until, seconds = 40) => `(() => {
  const sim = starwake.sim;
  for (let i = 0; i < ${seconds} * 60; i++) { if (${until}) return 'ok'; starwake.advance(1 / 60); }
  return 'FAIL: not in ${seconds} s (' + sim.phase + ')';
})()`;
/** Let what the HUD says run out: `seconds` of frames. */
const QUIET = (seconds = 8) => ({ call: `(() => { for (let i = 0; i < ${seconds} * 60; i++) starwake.advance(1 / 60); return 'ok'; })()` });
/** A pilot's line on the radio, as the sim's `callout` with what the radio build adds. */
const LINE = (name, text, more = {}) => ({ type: 'callout', what: 'kill', id: name, name, text, ...more });
const RIVAL = { side: 'hegemony', foe: true, rival: true };
const NEWS_EVENTS = `[{ type: 'wingDown', callsign: 'TALLOW' }, { type: 'wingDown', callsign: 'BRINE' }, { type: 'bounty', credits: 120 }, { type: 'bounty', credits: 120 }]`;
const EXCHANGE = [
  LINE('Direwolf', 'You put me down at Varga. My turn.', { ...RIVAL, talk: { id: 't1' } }),
  LINE('Xenon', 'He remembers you, lead. Stay close.', { talk: { id: 't1' } }),
  LINE('Direwolf', 'I have looked at that scar every morning since. Then you, Xenon.', { ...RIVAL, talk: { id: 't1', last: true } }),
];
const PILOT_IN = { type: 'pilotArrive', id: 9001, ship: 'gunship', tier: 'veteran', name: 'Magnar Kolvane', callsign: 'PYRE', rival: true, side: 'hegemony' };
const MESSAGES_SECTOR = (side) => JSON.stringify({ territory: fillTerritory('yours', side, 'hegemony'), mix: { kind: 'squadron', role: 'defence', wing: 4 }, planet: false, twist: 'elite', capital: null, battle: null });
const BATTLE_SECTOR = (side) => JSON.stringify({ territory: fillTerritory('rival1', side, 'hegemony'), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival: 'hegemony' } });

/**
 * Your ship held `off` (a page expression: a world offset, `V` and `part` to hand) from the thing `pick` (a page
 * expression over `sim`) picks, pointing at it, long enough for the targeting to have looked; the HUD on. Says what was
 * picked or why not.
 */
const POINT_AT = (pick, off) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const part = ${pick};
  if (!part) return 'FAIL: nothing to point at';
  for (let k = 0; k < 60; k++) {
    const eye = part.flight.position.clone().add(${off});
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, part.flight.position, new V(0, 1, 0.001).normalize()));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  document.getElementById('screen')?.style.setProperty('display', 'none');
  const p = sim.player, name = (e) => e ? e.role + (e === part ? ' (pointed)' : '') : 'none';
  return 'target ' + name(p.target) + ', closed ' + name(p.closed) + ', why ' + p.why;
})()`;
/** The part of the enemy capital of `role` that faces most along `(x, y, z)` in its frame. */
const PART = (role, x, y, z) => `sim.capitals[0].parts.filter((e) => e.alive && e.role === '${role}')
  .sort((a, b) => b.mount.normal.dot({ x: ${x}, y: ${y}, z: ${z} }) - a.mount.normal.dot({ x: ${x}, y: ${y}, z: ${z} }))[0]`;
/** Take every part of the enemy capital's of `roles` down, its state read again. */
const STRIP = (...roles) => ({ call: `(async () => {
  const cap = starwake.sim.capitals[0];
  for (const p of cap.parts) if (${JSON.stringify(roles)}.includes(p.role)) p.alive = false;
  starwake.advance(0.1);
  return 'stripped';
})()` });

/**
 * Page code: your ship held `off` out from the part of the rival's capital that `pick` (an expression over its `parts`)
 * finds, `tilt` aside, looking at it (or `away` from it), the field's fighters left flying.
 */
const BEFORE_PART = (pick, off, { tilt = '0, 0, 0', away = false, until = null } = {}) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = sim.capitals.find((c) => c.side !== sim.ship.side), parts = cap.parts.filter((p) => p.alive);
  // Of the parts named, the first seen as wanted (see until), else the first.
  const all = [${pick}].flat().filter(Boolean);
  if (!all.length) return 'FAIL: no such part';
  let part = all[0];
  for (const candidate of ${until ? 'all' : '[part]'}) {
    part = candidate;
    for (let k = 0; k < 40; k++) {
      // Out the way it faces; a bay, out of its mouth, where its shut door is seen.
      const way = part.role === 'bay' ? new V(...cap.plan.bays[part.mount.bay].open) : part.mount.up.clone();
      const eye = way.applyQuaternion(cap.flight.quaternion).multiplyScalar(${off}).add(part.flight.position).add(new V(${tilt}));
      f.position.copy(eye);
      f.velocity.set(0, 0, 0);
      f.quaternion.setFromRotationMatrix(new M().lookAt(eye, part.flight.position, new V(0, 1, 0.001).normalize()));
      if (${away}) f.quaternion.multiply(new f.quaternion.constructor().setFromAxisAngle(new V(0, 1, 0), 2.4));
      sw.aim.reset(f.quaternion);
      sw.advance(1 / 30);
    }
    if (${until ?? 'true'}) break;
  }
  document.getElementById('screen')?.style.setProperty('display', 'none');
  return part.role + ', target ' + sim.player.target?.role + ', closed ' + sim.player.closed?.role + ', ' + document.querySelector('.status-phase').textContent
    + ' | ' + [...document.querySelectorAll('.battle-broadside')].map((e) => e.textContent).join(' / ') + ' | ' + document.querySelector('.target-line').textContent;
})()`;
/** Your bolts overwhelming every rival part of `role` in the section at its bow (or stern) end. */
const BREAK_IN = (role, section) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, cap = sim.capitals.find((c) => c.side !== sim.ship.side);
  const at = () => cap.parts.filter((p) => p.alive && p.role === '${role}' && p.mount.${role === 'emitter' ? 'shields' : 'section'} === ${section});
  for (let k = 0; k < 40 && at().length; k++) {
    for (const p of at()) {
      const up = p.mount.up.clone().applyQuaternion(cap.flight.quaternion);
      sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, 0.5), vel: up.clone().multiplyScalar(-10), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    }
    sw.advance(1 / 30);
  }
  return at().length + ' ${role} left';
})()` });
/** The rival's (or your) bar set to `share` of full, and the fight a moment on. */
const BAR_AT = (who, share, seconds = 0.8) => ({ call: `(() => {
  const sim = starwake.sim, cap = sim.capitals.find((c) => (c.side === sim.ship.side) === ${who === 'ours'});
  cap.hullBar.hp = Math.max(1e-6, cap.hullBar.max * ${share});
  for (let i = 0; i < ${seconds} * 30; i++) starwake.advance(1 / 30);
  return 'ok';
})()` });

/**
 * Page code: your ship held at `eye` looking at `at` (each an expression over `ours` and `theirs`, the capitals'
 * positions, `V` and `sim`), the fight going on a moment round it.
 */
const STAND = (eye, at) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = (own) => sim.capitals.find((c) => (c.side === sim.ship.side) === own).flight.position;
  for (let k = 0; k < 30; k++) {
    const ours = cap(true), theirs = cap(false), eye = ${eye}, at = ${at};
    if (!eye || !at) {
      if (k > 0) break; // they were there, and are gone: as last seen
      return 'FAIL: nobody there';
    }
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0.001).normalize()));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 30);
  }
  document.getElementById('screen')?.style.setProperty('display', 'none');
  const out = (own) => sim.enemies.filter((e) => e.alive && e.carrier === sim.capitals.find((c) => (c.side === sim.ship.side) === own).id).length;
  return 'out ' + out(true) + ' and ' + out(false) + ', at ' + sim.time.toFixed(0) + ' s, marked ' + [...document.querySelectorAll('.job-mark')].filter((m) => m.style.display !== 'none').map((m) => m.textContent).join(' ')
    + ', arrows ' + [...document.querySelectorAll('.arrow-job')].filter((m) => m.style.display !== 'none').length;
})()` });
/** The fight passed, your ship held where it is, until page expression `until` holds or `seconds` are up (a failure when `must`). */
const PASS = (seconds, until = 'false', must = until !== 'false') => ({ call: `(() => {
  const sim = starwake.sim, f = sim.player.flight, at = f.position.clone();
  for (let t = 0; t < ${seconds}; t += 0.5) {
    if (${until}) return 'ok';
    starwake.advance(0.5);
    if (!sim.opening) f.position.copy(at);
    f.velocity.set(0, 0, 0);
  }
  return ${must} ? 'FAIL: not in ${seconds} s' : 'ok';
})()` });
/** A fleet battle's acts (the fleet war design §3), from the middle and from beside the ships at work. */
const FLEET_WAR = ({ side, sector }) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
  const between = (share, up) => `ours.clone().lerp(theirs, ${share}).add(new V(0, ${up}, 0))`;
  const runner = (own, kinds) => `sim.enemies.filter((e) => e.alive && e.task && ${JSON.stringify(kinds)}.includes(e.task.kind) && Boolean(e.friendly) === ${own} && e.ai.quarry?.mount)
    .sort((a, b) => a.flight.position.distanceTo(a.ai.quarry.flight.position) - b.flight.position.distanceTo(b.ai.quarry.flight.position))[0]`;
  /** Behind and above a ship at work, looking past it at its part. */
  const behind = (who, off) => STAND(`(() => { const e = ${who}; return e && e.flight.position.clone().add(e.flight.position.clone().sub(e.ai.quarry.flight.position).normalize().multiplyScalar(${off})).add(new V(0, ${off} * 0.35, 0)); })()`, `(${who})?.ai.quarry.flight.position`);
  return [
    ...launchRun(side, sector), ...invincible,
    { call: JUMP(sector, changes, `true`) },
    PASS(20, '!sim.opening'), PASS(4), { wait: 300 }, { shot: '1-launched' },
    PASS(20), STAND(between(0.2, 90), 'theirs'), { shot: '2-meeting' },
    PASS(45), STAND(between(0.3, 120), 'theirs'), { shot: '3-middle' },
    PASS(60, `(${runner(true, ['bomb', 'break'])})`), behind(runner(true, ['bomb', 'break']), 90), { shot: '4-run' },
    PASS(90, `(${runner(false, ['bomb', 'break'])})`), behind(runner(false, ['bomb', 'break']), 90), { shot: '5-ours-under' },
    STAND(between(0.45, 60), 'theirs'), { shot: '6-away' },
    BAR_AT('theirs', 0.49), PASS(60, `document.querySelector('.log-turns')?.textContent.includes('RESERVES OUT')`), { wait: 300 }, { shot: '7-reserves' },
    PASS(40), STAND(between(0.25, 140), 'theirs'), { shot: '8-fullest' },
    STAND('ours.clone().add(new V(500, 250, 500))', 'ours'), { shot: '9-ours' },
  ];
};

/** Reading a fleet battle, stage by stage: the opening, NEXT from far and near, a shut part, parts falling, the calls. */
const READ_FIGHT = ({ side, sector }) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
  const open = `['emitter', 'terracegun']`;
  const shut = `parts.filter((p) => p.role === '${rival === 'compact' ? 'pdturret' : 'bay'}')`;
  const next = `parts.find((p) => ${open}.includes(p.role) && (p.mount.shields ?? p.mount.section) === 0)`;
  return [
    ...launchRun(side, sector), ...invincible,
    { call: JUMP(sector, changes, `true`) },
    { call: FLY_UNTIL('sim.time > 0.4') }, { wait: 500 }, { shot: '1-open' },
    { call: FLY_UNTIL('!sim.opening') }, QUIET(4),
    { wait: 300 }, { shot: '2-launched' },
    { call: BEFORE_PART(next, 450) }, { shot: '3-far' },
    { call: BEFORE_PART(next, 200) }, { shot: '4-near' },
    { call: BEFORE_PART(shut, 90, { until: `sim.player.closed === part && ['shield', 'door'].includes(sim.player.why)` }) }, { shot: '5-shut' },
    BREAK_IN(rival === 'compact' ? 'emitter' : 'terracegun', 0),
    { call: BEFORE_PART(`parts.find((p) => p.role === 'firenode' && p.mount.section === 0)`, 220) }, { shot: '6-opened' },
    BREAK_IN('firenode', 0),
    { call: BEFORE_PART(`parts.find((p) => p.role === 'bay' && p.mount.section === 0)`, 200, { away: true }) }, { shot: '7-away' },
    BREAK_IN('bay', 0),
    { call: BEFORE_PART(`parts.find((p) => p.role === 'engine')`, 260) }, { shot: '8-engine' },
    { call: BEFORE_PART(`parts.find((p) => p.role === 'bay' || p.role === 'firenode')`, 200) },
    QUIET(3), BAR_AT('theirs', 0.49), { wait: 300 }, { shot: '9-half' },
    QUIET(6), BAR_AT('theirs', 0, 0.5), { wait: 300 }, { shot: '10-core' },
  ];
};

/** A part of the rival's capital in a fleet battle (an emitter, a battery) left at a third of its hull, seen near: just hurt, as it starts to heal, and twenty seconds on. */
const PARTS_HEAL = ({ side, sector }) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact', hurt = `parts.find((p) => ['emitter', 'terracegun'].includes(p.role))`;
  const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
  const near = { call: BEFORE_PART(hurt, 130) };
  return [
    ...launchRun(side, sector), ...invincible,
    { call: JUMP(sector, changes, `true`) }, { call: FLY_UNTIL('sim.time > 0.4 && !sim.opening') }, near,
    { call: `(() => { const { sim } = starwake, { parts } = sim.capitals.find((c) => c.side !== sim.ship.side), p = ${hurt}; p.dmg.hull = 0.33 * p.dmg.hullMax; p.hurtAt = sim.time - 16; return 'hurt'; })()` },
    near, { shot: '1-hurt' }, QUIET(3), near, { shot: '2-healing' }, PASS(20), near, { shot: '3-later' },
  ];
};

/** The rival's capital's core exposed by yours, its bar down, without waiting for the shell. */
const CORE_OPEN = { call: `(() => { const cap = starwake.sim.capitals.find((c) => c.side !== starwake.sim.ship.side); cap.core ??= { left: 30, foe: starwake.sim.capitals.find((c) => c !== cap).id }; return 'core exposed'; })()` };

/** A fleet battle's capitals hurt, yours with a fifth of its parts down, then the rival's beaten: burning, its core exposed, its shields gone and its pods streaming, your capital's last shells crossing and landing on it, breaking up, split, and its pods flying on. */
const CAPITAL_FALL = ({ side, sector }) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
  const beside = STAND('theirs.clone().add(theirs.clone().sub(ours).normalize().multiplyScalar(-420)).add(new V(0, 170, 120))', 'theirs');
  return [
    ...launchRun(side, sector), ...invincible,
    { call: JUMP(sector, changes, `true`) },
    PASS(20, '!sim.opening'), PASS(12),
    { call: `(() => { const cap = starwake.sim.capitals.find((c) => c.side === starwake.sim.ship.side); for (const [i, p] of cap.parts.entries()) if (i % 5 === 0) p.alive = false; return 'ours hit'; })()` },
    PASS(10), STAND('ours.clone().add(ours.clone().sub(theirs).normalize().multiplyScalar(-430)).add(new V(0, 200, -140))', 'ours'), { shot: '0-ours-burning' },
    BREAK_IN(rival === 'compact' ? 'emitter' : 'terracegun', 0), BREAK_IN('firenode', 0), PASS(9), beside, { shot: '1-burning' },
    BAR_AT('theirs', 0), CORE_OPEN,
    PASS(4), beside, { shot: '2-falling' }, PASS(8), beside, { shot: '3-dark' },
    { call: `(() => { starwake.sim.capitals.find((c) => c.core).core.left = 3.05; return 'the last shells'; })()` },
    PASS(2), { shot: '4-last-shells' }, PASS(2), beside, { shot: '5-landing' }, PASS(3), { shot: '6-breaking' }, PASS(4), { shot: '7-split' }, PASS(2.5), { shot: '8-pods-on' },
  ];
};

/** A fleet battle's finisher taken: the rival's bar down with none of its sections, as FINISHER_SHOTS flies a raid's. */
const BATTLE_FINISHER = ({ side, sector }) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
  return [
    ...launchRun(side, sector), ...invincible,
    { call: JUMP(sector, changes, `true`) },
    PASS(20, '!sim.opening'), PASS(12), BAR_AT('theirs', 0), CORE_OPEN, PASS(0.5),
    ...FINISHER_SHOTS(rival === 'compact' ? 'meridian' : 'bastion'),
  ];
};

/** Your ship flown into the first side-opening bay of your own capital until it is aboard and the bay panel is up. */
const LAND = `(() => {
  const sim = starwake.sim, cap = sim.home?.cap;
  if (!cap) return 'FAIL: no capital of yours';
  const f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor;
  const bay = cap.plan.bays.find((b) => Math.abs(b.open[0]) === 1);
  for (let tries = 0; tries < 4; tries++) {
    const n = new V(...bay.open), mouth = new V(...bay.center).addScaledVector(n, bay.half[0]).addScaledVector(n, 20);
    const dir = n.clone().negate().applyQuaternion(cap.flight.quaternion);
    f.position.copy(mouth).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
    f.quaternion.copy(new Q().setFromUnitVectors(new V(0, 0, -1), dir));
    f.throttle = 0.2;
    f.velocity.copy(dir).multiplyScalar(20).add(cap.flight.velocity);
    for (let i = 0; i < 600; i++) {
      starwake.advance(1 / 60);
      if (starwake.mode === 'aboard') return 'aboard';
    }
  }
  return 'FAIL: not aboard (' + sim.player.landing?.phase + ')';
})()`;

/** Put your wing in a state worth reading: hurt to different depths, one called home, `down` of them out of the fight. */
const HURT_WING = (down) => `(() => {
  const sim = starwake.sim, out = sim.wing.filter((w) => w.alive);
  if (out.length < 2) return 'FAIL: only ' + out.length + ' wingmen';
  out.forEach((w, i) => { w.dmg.hull = w.dmg.hullMax * [0.3, 0.55, 0.95, 0.8][i % 4]; w.dmg.shield = 0; });
  sim.callHome(out[0].id);
  sim.player.dmg.hull = sim.player.dmg.hullMax * 0.5;
  starwake.progress.credits = 3120;
  for (const w of out.slice(out.length - ${down})) w.alive = false;
  return out.length + ' wingmen';
})()`;

/** The bay panel in a squadron sector and a fleet battle (the hangar command design). */
const BAY = ({ side, sector }) => {
  const n = Math.max(sector, 8), rival = side === 'compact' ? 'hegemony' : 'compact';
  const battle = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
  const home = JSON.stringify({ territory: fillTerritory('yours', side, rival), mix: { kind: 'squadron', role: 'defence', wing: 4, capital: side === 'compact' ? 'meridian' : 'bastion' }, planet: false, twist: null, capital: null, battle: null });
  return [
    ...launchRun(side, n), ...invincible,
    { call: JUMP(n, home, `Boolean(starwake.sim.home)`) },
    { call: FLY_UNTIL(`sim.phase === 'wave' && sim.home.cap && !sim.home.cap.arriving`) },
    { call: HURT_WING(1) },
    { call: LAND }, { wait: 500 }, { shot: '1-squadron' },
    QUIET(9), { shot: '2-aboard' },
    { call: `(() => { document.querySelector('[data-act="hurry"]').click(); return 'ok'; })()` }, QUIET(1), { shot: '3-hurried' },
    { key: 'Digit3' }, { key: 'Digit1' }, QUIET(2), { shot: '4-all-hurt' },
    { call: JUMP(n, battle, `true`) },
    PASS(40, '!sim.opening'), PASS(3),
    { call: HURT_WING(0) },
    { call: LAND }, { wait: 500 }, { shot: '5-battle' },
  ];
};

/** Page code: your ship held `off` behind and above the first ship bought aboard your capital (`bombers`: a bomber; or the ship `pick`, a page expression, picks), facing it. */
const BOUGHT_LOOK = (off, bombers = false, pick = null) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const w = ${pick ?? `${bombers ? 'sim.enemies' : 'sim.wing'}.find((s) => s.alive && s.bought)`};
  if (!w) return 'FAIL: nothing bought is out: ' + JSON.stringify([sim.wing.map((s) => [s.callsign, s.alive, s.bought, s.job]), sim.home?.stowed.length, sim.phase, sim.time, sim.player.landing?.phase ?? null]);
  for (let k = 0; k < 6; k++) {
    const fwd = new V(0, 0, -1).applyQuaternion(w.flight.quaternion), side = new V(1, 0, 0).applyQuaternion(w.flight.quaternion);
    const eye = w.flight.position.clone().addScaledVector(fwd, -${off}).addScaledVector(side, ${off} * 0.45).add(new V(0, ${off} * 0.3, 0));
    f.position.copy(eye);
    f.velocity.copy(w.flight.velocity);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, w.flight.position, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'looking at a bought ship';
})()`;

/** Page code: your standing with `side` at `points` (its rank from the next sector jumped to) and `credits` in the bank. */
const PURSE = (side, points, credits) => ({ call: `(() => { starwake.progress.standing = { ...starwake.progress.standing, ${side}: { points: ${points} } }; starwake.progress.credits = ${credits}; return 'ok'; })()` });
const PRESS = (act) => ({ call: `(() => { const b = document.querySelector('#landing-bay [data-act="${act}"]'); if (!b) return 'FAIL: no ${act}'; b.click(); return b.textContent; })()` });

/** Page code: the named pilot out with you shot down off your capital's side, their ship burned: a pod for the shuttle. */
const POD_LEFT = `(() => {
  const sim = starwake.sim, w = sim.wing.find((s) => s.alive && s.mate), cap = sim.home.cap;
  if (!w) return 'FAIL: no named pilot out';
  const V = w.flight.position.constructor, bay = cap.plan.bays.find((b) => Math.abs(b.open[0]) === 1);
  w.flight.position.set(bay.open[0] * 330, 50, 120).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  w.flight.velocity.set(0, 0, -20);
  w.dmg.shield = 0;
  w.dmg.hull = 1;
  const by = sim.enemies.find((e) => e.alive && !e.friendly) ?? sim.spawnEnemy('dart', w.flight.position.clone().add(new V(900, 0, 0)));
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage: 3, owner: 'enemy', life: 1, radius: 0.6, source: by.id, side: by.side });
  starwake.advance(0.1);
  return sim.pods.length === 1 ? sim.pods[0].callsign : 'FAIL: no pod';
})()`;
/** Page code: your ship held off the pod, its capital behind it. */
const POD_VIEW = `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, p = sim.pods[0].pos;
  const eye = p.clone().add(p.clone().sub(sim.home.cap.flight.position).normalize().multiplyScalar(26)).add(new V(0, 8, 0));
  for (let k = 0; k < 30; k++) {
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, p, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  return 'looking at the pod';
})()`;

/** Sending ships out from the bay (the hangar command design): the panel with nothing bought, bought and refused, then the ships; a named pilot, their pod and the shuttle. */
const HANGAR = ({ side, sector }) => {
  const n = Math.max(sector, 8), rival = side === 'compact' ? 'hegemony' : 'compact', capital = side === 'compact' ? 'meridian' : 'bastion';
  const home = (sky) => JSON.stringify({ territory: fillTerritory('yours', side, rival), mix: { kind: 'squadron', role: 'defence', wing: 2, capital }, planet: false, twist: null, capital: null, battle: null, sectorSeed: SKIES[sky] });
  const battle = (sky) => JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival }, sectorSeed: SKIES[sky] });
  const leave = { call: `(() => { if (starwake.mode === 'aboard') document.querySelector('#landing-bay [data-act="launch"]').click(); starwake.advance(0.1); return starwake.mode; })()` };
  const aboard = (sky) => [
    leave, { call: JUMP(n, home(sky), `Boolean(starwake.sim.home)`) },
    { call: FLY_UNTIL(`sim.phase === 'wave' && sim.home.cap && !sim.home.cap.arriving`) },
    { call: LAND }, { wait: 400 },
  ];
  const lift = (sky) => [
    PRESS('fighters'), QUIET(2.6), { shot: `${sky}-1-lifting` }, QUIET(1.4), { shot: `${sky}-2-out-the-mouth` }, QUIET(5),
    PRESS('launch'), QUIET(3), { call: BOUGHT_LOOK(13) }, { shot: `${sky}-3-wing` },
  ];
  return [
    ...launchRun(side, n), ...invincible,
    PURSE(side, 60, 6000), ...aboard('dark'), { shot: 'panel-1-nothing-bought' },
    ...lift('dark'),
    ...aboard('bright'), PRESS('fighters'), QUIET(9), { shot: 'panel-2-fighters-bought-wing-full' },
    PURSE(side, 60, 40), ...aboard('bright'), { shot: 'panel-3-short' },
    PURSE(side, 60, 6000), ...aboard('bright'), { call: `(() => { starwake.sim.waveIndex = starwake.sim.waveTotal - 1; return 'last wave'; })()` }, QUIET(0.2), { shot: 'panel-4-too-late' },
    PURSE(side, 0, 6000), ...aboard('dark'), { shot: 'panel-5-rank' },
    PURSE(side, 60, 6000), ...aboard('bright'), ...lift('bright'),
    ...['dark', 'bright'].flatMap((sky) => [
      ...aboard(sky), PRESS('next'), PRESS('pilot'), ...(sky === 'dark' ? [{ shot: 'panel-8-pilot-sent' }] : []), QUIET(3), { shot: `${sky}-7-pilot-lifting` },
      QUIET(5), PRESS('launch'), QUIET(3), { call: BOUGHT_LOOK(14) }, { shot: `${sky}-8-pilot` },
      { call: POD_LEFT }, { call: POD_VIEW }, { shot: `${sky}-9-pod` },
      { call: LAND }, { wait: 400 }, ...(sky === 'dark' ? [{ shot: 'panel-9-pod-adrift' }] : []),
      PRESS('fetch'), QUIET(0.5), ...(sky === 'dark' ? [{ shot: 'panel-10-fetching' }] : []), QUIET(3), PRESS('launch'), QUIET(1),
      { call: BOUGHT_LOOK(16, false, 'sim.freighters.find((f) => f.alive && f.shuttle)') }, { shot: `${sky}-10-shuttle` },
      PASS(60, `sim.pods[0].state === 'home'`), QUIET(0.3), { shot: `${sky}-11-fetched` },
    ]),
    PURSE(side, 60, 20000), // what the run has spent is still owed from it
    ...['dark', 'bright'].flatMap((sky) => [
      leave, { call: JUMP(n, battle(sky), `true`) }, PASS(40, '!sim.opening'), PASS(3),
      { call: LAND }, { wait: 400 }, ...(sky === 'dark' ? [{ shot: 'panel-6-battle' }] : []),
      PRESS('way'), PRESS('bombers'), PRESS('elite'), QUIET(0.5), ...(sky === 'dark' ? [{ shot: 'panel-7-battle-bought' }] : []),
      QUIET(3), { shot: `${sky}-4-bomber-lifting` }, QUIET(9), PRESS('launch'), QUIET(12),
      { call: BOUGHT_LOOK(32, true) }, { shot: `${sky}-5-bombers` },
      { call: BOUGHT_LOOK(14) }, { shot: `${sky}-6-elite` },
    ]),
  ];
};

/** Page code: the parts of your capital that `match` (a page expression of `p`) picks bombed, whatever shelters them. */
const WRECK_OURS = (match) => `(() => {
  const sw = starwake, sim = sw.sim, cap = sim.home.cap, by = sim.enemies.find((e) => e.alive && e.bomber && e.side !== sim.ship.side);
  if (!by) return 'FAIL: no bomber of theirs is out';
  for (const p of cap.parts.filter((p) => ${match})) {
    if (!p.alive) continue;
    cap.shields.clear();
    for (const d of cap.doors) Object.assign(d, { swing: 1, hold: 1, inHull: false });
    sim.projectiles.spawn({ pos: p.flight.position.clone(), vel: cap.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: by.id, side: by.side });
    sw.advance(1 / 60);
    if (p.alive) return 'FAIL: ' + p.role + ' stands';
  }
  return 'broken';
})()`;
/** Page code: your ship held `off` from the first part of your capital `match` picks, outward and `ahead` of it by so much of that again, facing it. */
const PART_LOOK = (match, off, ahead = 0.7) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, cap = sim.home.cap;
  const p = cap.parts.find((p) => ${match});
  if (!p) return 'FAIL: no such part';
  for (let k = 0; k < 30; k++) {
    const at = p.mount.offset.clone().applyQuaternion(cap.flight.quaternion).add(cap.flight.position), out = p.mount.normal.clone().applyQuaternion(cap.flight.quaternion);
    const eye = at.clone().addScaledVector(out, ${off}).add(new V(0, 0, ${-off * ahead}).applyQuaternion(cap.flight.quaternion)).add(new V(0, ${off} * 0.25, 0));
    f.position.copy(eye);
    f.velocity.copy(cap.flight.velocity);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, at, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  return 'looking at ' + p.role + ', mending ' + p.mending;
})()`;
/**
 * Repairs to your capital in a fleet battle (sim/battlerepairs.js): the panel's block as it opens, stepped on and under
 * way; then what is under repair, seen from outside, and done; a bay, an engine and one the enemy breaks again.
 */
const CAPITAL_REPAIR = ({ side, sector }) => {
  const n = Math.max(sector, 8), rival = side === 'compact' ? 'hegemony' : 'compact', opener = side === 'compact' ? 'emitter' : 'terracegun';
  const fore = `p.role === '${opener}' && (p.mount.shields ?? p.mount.section) === 0`, bay = `p.role === 'bay' && p.mount.bay === cap.plan.bays.length - 1`, engine = `p.role === 'engine'`;
  const battle = (sky) => JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival }, sectorSeed: SKIES[sky] });
  const leave = { call: `(() => { if (starwake.mode === 'aboard') document.querySelector('#landing-bay [data-act="launch"]').click(); starwake.advance(0.1); return starwake.mode; })()` };
  const fight = (sky) => [leave, { call: JUMP(n, battle(sky), 'true') }, PASS(40, '!sim.opening'), PASS(90, `sim.enemies.some((e) => e.alive && e.bomber && e.side !== sim.ship.side)`)];
  const buy = (kind) => ({ call: `(() => {
    const said = () => document.querySelector('#landing-bay [data-act="mend"]').textContent, step = document.querySelector('#landing-bay [data-act="other"]');
    for (let k = 0; k < 8 && !/${kind}/.test(said()); k++) step.click();
    if (!/${kind}/.test(said())) return 'FAIL: no ${kind}: ' + said();
    const what = said();
    document.querySelector('#landing-bay [data-act="mend"]').click();
    return what;
  })()` });
  return [
    ...launchRun(side, n), ...invincible,
    ...['dark', 'bright'].flatMap((sky) => [
      ...fight(sky), { call: WRECK_OURS(`${fore} || (p.role === 'firenode' && p.mount.section === 1)`) }, { call: HURT_WING(0) },
      PURSE(side, 60, 200000), { call: LAND }, { wait: 400 }, ...(sky === 'dark' ? [{ shot: 'panel-1-put-forward' }, PRESS('other'), { shot: 'panel-2-the-next' }] : []),
      buy(side === 'compact' ? 'shield' : 'batteries'), QUIET(2), ...(sky === 'dark' ? [{ shot: 'panel-3-under-way' }] : []),
      PRESS('launch'), QUIET(3), { call: PART_LOOK(fore, 85) }, { shot: `${sky}-1-under-repair` },
      QUIET(30), { call: PART_LOOK(fore, 85) }, { shot: `${sky}-2-repaired` },
      ...fight(sky), { call: WRECK_OURS(bay) }, PURSE(side, 60, 200000), { call: LAND }, { wait: 400 }, buy('bays|hangars'), QUIET(1), PRESS('launch'), QUIET(3),
      { call: PART_LOOK(`${bay} && p.mending`, 120) }, { shot: `${sky}-3-bay-under-repair` },
      ...fight(sky), { call: WRECK_OURS(engine) }, PURSE(side, 60, 200000), { call: LAND }, { wait: 400 }, buy('engine'), QUIET(1), PRESS('launch'), QUIET(3),
      { call: PART_LOOK(`${engine} && p.mending`, 130, -0.8) }, { shot: `${sky}-4-engine-under-repair` },
      { call: WRECK_OURS(`${engine} && p.mending`) }, QUIET(0.5), { shot: `${sky}-5-lost` },
    ]),
  ];
};

/**
 * Your ship held \`off\` from item \`i\` of your capital's traffic (see capitaltraffic.js craftItems), outward of it, so it
 * stands just over your ship, once it is out.
 */
const CRAFT_LOOK = (i, off, hold = '', way = null) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = sim.home.cap;
  let bays = null;
  sw.gfx.scene.traverse((o) => { if (o.name === 'bays' && o.material.userData.uniforms.uCraftAt) bays ??= o; });
  if (!bays) return 'FAIL: no bays';
  const u = bays.material.userData.uniforms, local = (v) => v.clone().applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  for (let k = 0; k < 150 && u.uCraftAt.value[${i}].w < 0.99; k++) {
    ${hold}
    f.position.set(0, 900, 0).add(cap.flight.position);
    f.velocity.set(0, 0, 0);
    sw.advance(0.2);
  }
  for (let k = 0; k < 8; k++) {
    ${hold}
    const c = u.uCraftAt.value[${i}], at = new V(c.x, c.y, c.z), out = new V(${way ? way.join(', ') : 'Math.sign(c.x) || 1, 0.55, 0.5'}).normalize();
    const eye = local(at.clone().addScaledVector(out, ${off})), to = local(at.clone().add(new V(0, -${off} * 0.13, 0)));
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'looking at item ${i}';
})()`;

/** Your capital's traffic: one of each thing that moves, its place in craftItems and how near to look. */
const TRAFFIC_NEAR = {
  compact: [['tug', 0, 45], ['shuttle', 4, 45], ['shuttle-bay', 6, 70], ['gallery-tram', 8, 40, [0.35, 0.25, 1]], ['low-tram', 10, 45], ['crew', 16, 30, [0.4, 1, 0.9]], ['flank-crew', 20, 42]],
  hegemony: [['tug', 0, 55], ['shuttle-bay', 16, 70], ['barge', 4, 60], ['crane', 6, 80], ['crane-2', 7, 90], ['crew', 12, 45], ['belly-crew', 14, 30, [0.5, -1, 0.7]]],
};
const TRAFFIC_SHOTS = ({ side }) => {
  const rest = 'sim.killAllEnemies();';
  const see = (name, off) => [{ call: CAPITAL_LOOK_AT(MINE, off, 'lit', 0, rest) }, { shot: name }];
  const sequence = (name, off) => [0, 1, 2].flatMap((k) => [{ call: SETTLE_STATE(MINE, k ? 1.5 : 0, rest) }, ...see(`${name}-${k}`, off)]);
  return [
    ...OWN_CAPITAL(side), { call: SETTLE_STATE(MINE, 12, rest) },
    ...sequence('rest-220', 220), ...sequence('rest-600', 600), ...see('rest-1200', 1200),
    { call: CAPITAL_LOOK_AT(MINE, 450, 'shaded', 0, rest) }, { shot: 'rest-shaded-450' },
    ...TRAFFIC_NEAR[side].flatMap(([name, i, off, way]) => [{ call: CRAFT_LOOK(i, off, rest, way) }, { shot: `near-${name}` }]),
    { call: SETTLE_STATE(MINE, 4, INTRUDER(500)) }, { call: CAPITAL_LOOK_AT(MINE, 220, 'lit', 0, INTRUDER(500)) }, { shot: 'watch-220' },
    { call: SETTLE_STATE(MINE, 0.5, INTRUDER(80)) }, { call: CAPITAL_LOOK_AT(MINE, 220, 'lit', 0, INTRUDER(80)) }, { shot: 'clearing-220' },
    { call: SETTLE_STATE(MINE, 5, INTRUDER(80)) }, { call: CAPITAL_LOOK_AT(MINE, 220, 'lit', 0, INTRUDER(80)) }, { shot: 'stations-220' },
    { call: SETTLE_STATE(MINE, 8, rest) }, QUALITY('low'), ...see('low-220', 220), ...see('low-600', 600),
    ...TRAFFIC_NEAR[side].slice(0, 2).flatMap(([name, i, off]) => [{ call: CRAFT_LOOK(i, off, rest) }, { shot: `low-${name}` }]),
  ];
};

/** Your Bastion's bay doors (the living capitals design, §5.4): a flank and one bay, with no enemy near, then with one at 80. */
const DOOR_SHOTS = [['open', 'sim.killAllEnemies();'], ['shut', INTRUDER(80)]].flatMap(([name, hold]) => [
  // Held high over the ship while the doors move, so the last view's place off a bay does not land you in it.
  { call: SETTLE_STATE(MINE, 8, `${hold} f: { const f = sim.player.flight; f.position.set(cap.flight.position.x, cap.flight.position.y + 600, cap.flight.position.z); f.velocity.set(0, 0, 0); }`) },
  { call: CAPITAL_LOOK_AT(MINE, 260, 'lit', 170, hold) }, { shot: `${name}-flank` },
  { call: CAPITAL_LOOK_AT(MINE, 90, 'lit', 205, hold) }, { shot: `${name}-bay` },
]);

/**
 * The sky emptied and one armed mine lying `ahead` of you (behind, below 0), a little to the right of your line: an
 * enemy's, or with `yours` one of yours with a dart held 80 past it. Then `seconds` flown at cruise, frame by frame.
 */
const MINE_AT = ({ ahead, seconds = 0.4, yours = false }) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor;
  sim.killAllEnemies(); sim.phaseTimer = Infinity;
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  sw.advance(1);
  for (let k = 0; k < 90; k++) sw.advance(0); // the last picture's flashes go out
  window.__you ??= { at: f.position.clone(), facing: f.quaternion.clone() };
  f.position.copy(window.__you.at); f.quaternion.copy(window.__you.facing);
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion), up = new V(0, 1, 0).applyQuaternion(f.quaternion);
  f.velocity.copy(fwd).multiplyScalar(60);
  sw.aim.reset(f.quaternion);
  const at = f.position.clone().addScaledVector(fwd, ${ahead}).addScaledVector(right, 14).addScaledVector(up, 6);
  const dart = ${yours} ? sim.spawnEnemy('dart', at.clone().addScaledVector(fwd, 80)) : null, there = dart?.flight.position.clone();
  if (dart) dart.stun = 100;
  sim.ordnance.spawn({ kind: 'mine', ...${JSON.stringify({ ...(yours ? ITEMS.mines.base : ENEMY_MINE), arm: 0, life: 25, owner: yours ? 'player' : 'enemy' })}, pos: at, vel: new V() });
  for (let i = 0; i < Math.round(${seconds} * 60); i++) {
    if (dart) { dart.flight.position.copy(there); dart.flight.velocity.set(0, 0, 0); }
    sw.advance(1 / 60);
  }
  const mines = [];
  sim.ordnance.forEachActive((o) => mines.push(o.kind + (o.target ? ' awake ' : ' asleep ') + o.pos.distanceTo(f.position).toFixed(0) + ' off'));
  return mines.join() || 'FAIL: no mine';
})()`;

/**
 * A great ship that keeps its face to you, watched from `off` in front of it (and `aside` of that line), your nose kept
 * on it, unhurt (but with `hurts`), until page expression `until` (over `sim`, `boss` and its `ai`) holds, then for `more` seconds. `first`
 * runs before, once; with `fire`, your guns play on it all the while; with `off` 0, you stay where you were.
 */
const FACING = ({ until = 'true', more = 0, off = 330, aside = 0.25, first = '', fire = false, hurts = false }) => `(() => {
  const sw = starwake, sim = sw.sim, boss = sim.boss, ai = boss.ai, f = sim.player.flight;
  const V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, up = new V(0, 1, 0);
  const look = () => { f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, boss.flight.position, up)); sw.aim.reset(f.quaternion); };
  sim.invincible = ${!hurts};
  ${first};
  if (${off} > 0) {
    const nose = new V(0, 0, -1).applyQuaternion(boss.flight.quaternion).setY(0).normalize();
    f.position.copy(nose.addScaledVector(new V(nose.z, 0, -nose.x), ${aside}).normalize().multiplyScalar(${off}).add(boss.flight.position)).add(new V(0, ${off} * 0.14, 0));
  }
  look();
  let left = null;
  for (let t = 0; t < 40; ) {
    for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
    f.velocity.set(0, 0, 0);
    look();
    sw.input.fire = ${fire};
    if (left === null && (${until})) left = ${more};
    if (left !== null && left < 0.004) {
      sw.input.fire = false;
      return boss.role + ' at ' + boss.flight.velocity.length().toFixed(0) + ', ' + boss.flight.position.distanceTo(f.position).toFixed(0) + ' off, phase ' + boss.phase;
    }
    const dt = left === null ? 1 / 30 : Math.min(left, 1 / 60);
    sw.advance(dt);
    t += dt;
    if (left !== null) left -= dt;
  }
  return 'FAIL: not in 40 s: ${until.replace(/'/g, '"')}';
})()`;

/** A red, a dark and a bright sky, for what must be seen against any. */
const SKIES = { red: seedFor('belt', 4242), dark: seedFor('belt', 4248), bright: seedFor('nebula', 4285) };
/** Into `boss`'s sector (8 up) under sky `seed`, the boss arrived. */
const UNDER = (ctx, boss, seed) => [
  ...launchRun(ctx.side, ctx.sector), ...invincible,
  { call: JUMP(Math.max(8, ctx.sector), JSON.stringify({ boss, planet: false, twist: null, capital: null, battle: null, sectorSeed: seed }), `starwake.run.boss === '${boss}'`) },
  { call: BOSS_IN }, { settle: 3 },
];
/** Every other clock of an Ironmaw's put off, so one attack is seen alone: its rail, spit, jaws, blades and haul. */
const IRONMAW_QUIET = `ai.haul = 99; ai.hauling = 0; ai.spew = 99; ai.slam = 99; ai.jaws = 0; ai.launch = 99; ai.charge.mode = 'idle'; ai.charge.timer = 99; for (const p of boss.parts) { if (p.role === 'launcher') Object.assign(p.ai, { mode: 'reload', clock: 99 }); }`;
/** A loose shock machine of the boss's brought ahead of you, on your way to it: on its own it may stand behind the camera, and one riding is out of its wave's reach, unlit. */
const MACHINE_BEFORE = `(() => {
  const sim = starwake.sim, p = sim.boss.parts.find((q) => q.role === 'pulser' && q.alive && q.mount.free);
  if (!p) return 'FAIL: no loose machine';
  p.flight.position.copy(sim.player.flight.position).lerp(sim.boss.flight.position, 0.3);
  p.flight.position.y += 8;
  p.flight.velocity.set(0, 0, 0);
  return 'ok';
})()`;
const ORDNANCE = (kind) => `(() => { let n = 0; sim.ordnance.forEachActive((o) => { if (o.kind === '${kind}') n++; }); return n; })()`;

const IRONMAW_SHOTS = (seed) => (ctx) => [
  ...UNDER(ctx, 'ironmaw', seed),
  { call: FACING({ first: IRONMAW_QUIET, more: 2, off: 450 }) }, { shot: 'whole' },
  { call: FACING({ first: IRONMAW_QUIET + '; ai.charge.timer = 0', until: `ai.charge.mode === 'charge'`, more: 4, off: 450 }) }, { shot: 'rail-charge' },
  { call: FACING({ off: 0, until: `ai.charge.mode === 'lock'`, more: 0.5 }) }, { shot: 'rail-lock' },
  { call: FACING({ off: 0, until: `ai.charge.mode !== 'lock'`, more: 0.06 }) }, { shot: 'rail-hit' },
  { call: FACING({ first: IRONMAW_QUIET + '; ai.pull = true; ai.spew = 1.05', more: 0.8, off: 240 }) }, { shot: 'spit-warning' },
  { call: FACING({ off: 0, until: '!ai.pull', more: 0.3 }) }, { shot: 'spit' },
  { call: FACING({ first: IRONMAW_QUIET + '; boss.dmg.hull = boss.dmg.hullMax * 0.29; boss.phase = 3; ai.slam = 0', until: 'ai.jaws > 0', more: 1, off: 170, aside: 0 }) }, { shot: 'jaws-warning' },
  { call: FACING({ off: 0, until: 'ai.jaws === 0', more: 0.08 }) }, { shot: 'jaws-slam' },
  { call: FACING({ first: IRONMAW_QUIET + `; boss.dmg.hull = boss.dmg.hullMax * 0.29; boss.phase = 3; for (const p of boss.parts) if (p.role === 'launcher') p.ai.clock = 0.3`, until: ORDNANCE('blade'), more: 0.7, off: 300, aside: 0.9 }) }, { shot: 'blades' },
  { call: FACING({ first: IRONMAW_QUIET, more: 2, off: 200 }) }, { call: MACHINE_BEFORE },
  { call: FACING({ first: IRONMAW_QUIET + `; for (const p of boss.parts) if (p.role === 'pulser') p.ai.pulse = 0.8`, more: 0.6, off: 0 }) }, { shot: 'pulse-warning' },
  { call: FACING({ off: 0, more: 0.55 }) }, { shot: 'pulse' },
  { call: FACING({ first: IRONMAW_QUIET + '; ai.haul = 0', until: 'ai.hauling > 0', more: 2, off: 600 }) }, { shot: 'haul' },
];

/** Your ship mended whole, before a shot that lets itself be hit: what hurt it on the way does not decide whether it lives. */
const WHOLE = 'Object.assign(sim.player.dmg, { hull: sim.player.dmg.hullMax, shield: sim.player.dmg.shieldMax })';

const PRISM_SHOTS = (seed) => (ctx) => [
  ...UNDER(ctx, 'prism', seed),
  { call: FACING({ first: 'ai.next = 99', more: 2 }) }, { shot: 'whole' },
  { call: FACING({ first: 'ai.next = 0', until: 'ai.aims > 0', more: 1.4 }) }, { shot: 'lance-warning' },
  { call: FACING({ off: 0, first: WHOLE, until: `sim.lines.some((l) => l.phase === 'burn')`, hurts: true }) }, { shot: 'lance' }, // on you, just fired: the picture at its brightest
  { call: FACING({ off: 0, more: 0.3 }) }, { shot: 'lance-burning' },
  { call: FACING({ first: 'ai.next = 0', until: 'ai.facets > 0', more: 0.6 }) }, { shot: 'crystals' },
  { call: FACING({ first: 'ai.next = 99', fire: true, more: 1.1, off: 260, aside: 0.45 }) }, { shot: 'mirrors' },
];

/** A sector under sky `seed`, and in it a Swarm come 340 ahead of you (no run meets one yet), half its racks empty. */
const SWARM_MET = (ctx, seed) => [
  { call: JUMP(Math.max(8, ctx.sector), JSON.stringify({ planet: false, twist: null, capital: null, battle: null, boss: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: seed }), 'true') },
  { call: `(() => {
    const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
    sw.loop.setPaused(true); sim.invincible = true; sw.advance(1);
    for (const e of sim.enemies) e.alive = false;
    Object.assign(sim, { phase: 'breather', phaseTimer: 1e9, space: null });
    const home = f.position.clone();
    const hold = (seconds, way, at = home) => { // you held at 'at', looking along way()
      for (let t = 0; t < seconds; t += 1 / 60) {
        f.position.copy(at); f.velocity.set(0, 0, 0);
        f.quaternion.setFromRotationMatrix(new M().lookAt(new V(), way(), new V(0, 1, 0))); sw.aim.reset(f.quaternion);
        sw.advance(1 / 60);
      }
    };
    sim.swarmWay = 'surprise';
    if (!sim.spawnBoss(home.clone().add(new V(0, 0, -340)), 'droneswarm')) return 'FAIL: no Swarm';
    const s = sim.swarm, to = (p) => () => p.clone().sub(home), beside = (turn) => () => s.gap.clone().applyAxisAngle(new V(0, 1, 0), turn);
    window.swarm = { s, V, hold, to, beside, shape(name, seconds, way) { s.begin(name); while (s.act === 'form') hold(0.05, way); hold(seconds, way); } };
    hold(2.6 + sim.boss.arrival, to(s.launch.flight.position));
    return 'met';
  })()` },
];
const SWARM_SHOTS = (seed) => (ctx) => [
  ...launchRun(ctx.side, ctx.sector), ...invincible, ...SWARM_MET(ctx, seed), { shot: 'launch-ship' },
  ...Object.entries({
    wall: "shape('wall', 2, to(s.at))", guns: "shape('guns', 2, () => new V(0.2, 0.12, -1))", run: "shape('run', 1.6, to(s.paths[0].head))",
    spear: "shape('spear', 1, to(s.at))", cage: "shape('cage', 3.2, beside(0.45))", 'cage-shutting': 'hold(2, beside(0.6))',
    defend: "s.begin('defend', s.commands[0]); for (let i = 0; i < 90 || s.act === 'form'; i++) hold(1 / 60, () => new V(0, -10, -150), s.at.clone().add(new V(0, 10, 150)))",
    'lights-out': "shape('wall', 1, to(s.at)); s.commands[1].ship.alive = false; hold(0.55, to(s.at))",
  }).flatMap(([name, code]) => [{ call: `(() => { const { s, V, hold, to, beside, shape } = swarm; while (s.launch) hold(0.1, to(s.bound)); ${code}; return '${name}'; })()` }, { shot: name }]),
];

/** A capital raid on the Hive-ark as sector 8, in a `environment` sector, arrived and alone (see sim/hiveark.js). */
const HIVE_RAID = (environment) => [
  { call: JUMP(8, JSON.stringify({ planet: false, twist: null, battle: null, boss: null, capital: 'hiveark', territory: { kind: 'rival', sides: ['bloom'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor(environment, 4242) }), `starwake.sim.phase !== 'free'`) },
  { call: `(() => { const sim = starwake.sim; sim.invincible = true; starwake.advance(7); return sim.capitals[0]?.design === 'hiveark' ? 'arrived' : 'FAIL: no Hive-ark'; })()` },
];

/** Your ship held at `eye` looking at `at` (each [x, y, z] in the ark's own frame: its bow is -z) for half a second, the field's fighters cleared. */
const HIVE_VIEW = (name, eye, at, keep = false) => [{ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = sim.capitals[0] ?? window.__ark; // broken up, where it was
  window.__ark = cap;
  if (!cap) return 'FAIL: no capital';
  const local = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  for (let k = 0; k < 30; k++) {
    ${keep ? '' : 'for (const e of sim.enemies) if (!e.mount) e.alive = false;'}
    const from = local(${JSON.stringify(eye)}), to = local(${JSON.stringify(at)});
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(from, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'viewed';
})()` }, { shot: name }];

/** Break every part of the ark that `pick` (page code over `p`) takes, one bolt each, and let `seconds` pass. */
const HIVE_BREAK = (pick, seconds = 1, roots = true) => ({ call: `(() => {
  const sim = starwake.sim, cap = sim.capitals[0], V = sim.player.flight.position.constructor;
  const strike = (p) => {
    const up = p.mount.up, from = p.flight.position.clone().addScaledVector(up, p.radius + 4);
    sim.projectiles.spawn({ pos: from, vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    starwake.advance(1 / 30);
  };
  for (const p of [...cap.parts]) if (p.alive && (${pick})) strike(p);
  if (${roots}) for (const p of [...cap.parts]) if (p.alive && p.role === 'root') strike(p);
  starwake.advance(${seconds});
  return cap.parts.filter((p) => p.alive).length + ' parts standing';
})()` });

/**
 * A cruiser stood at the middle of an empty sector, drawn only, `show` how: its name, ` HURT` (every other part that keeps it
 * alive, and a small gun, broken) or ` BREAKING UP`, `charge` how far its great gun is charged; the
 * star `star` radians round from ahead of it, `seconds` gone by: taken from `eye` looking at `at`, all in the cruiser's own
 * frame (its bow is -z). `dress`: page code that stands `ship` as it should be, in place of its hurts. `capital`: its capital by it, [design, place, turned]; `you`: your ship by it, [place, looking at].
 */
const CRUISER = (name, show, [eye, at, fov = 50], { star = 0.9, seconds = 0.4, capital = null, you = [[900, 400, 900], [2000, 400, 2000]], quality = 'high', charge = 0, dress = null } = {}) => [{ call: JUMP(9, JSON.stringify({ planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: 5290 }), 'starwake.sim.waveTotal > 0') }, { call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor, camera = sw.gfx.camera, M = camera.matrix.constructor, up = new V(0, 1, 0);
  sw.gfx.setQuality('${quality}');
  sim.invincible = true;
  // The sector's rocks and freight out of the picture: they stand where the cruiser does. Made next after its lights.
  const made = sw.gfx.scene.children[0].children, lights = made.findIndex((o) => o.isHemisphereLight);
  for (const o of made.slice(lights + 1, lights + 4)) o.visible = false;
  const sun = sim.plan.star.pos, turn = new Q().setFromAxisAngle(up, ${star} - Math.atan2(sun[0], -sun[2])), local = (p) => new V(...p).applyQuaternion(turn);
  const capital = ${JSON.stringify(capital)};
  if (capital && !sim.warpCapital(local(capital[1]), turn.clone().multiply(new Q().setFromAxisAngle(up, capital[2])), capital[0], { side: capital[0] === 'meridian' ? 'compact' : 'hegemony', arrived: true })) return 'FAIL: no capital';
  const [place, to] = ${JSON.stringify(you)}.map(local), show = '${show}', ship = sw.view.cruisers.add('${show.split(' ')[0].toLowerCase()}', { position: new V(), quaternion: turn });
  ${dress ?? `const vital = ship.plan.parts.filter((p) => p.vital), small = ship.plan.parts.filter((p) => !p.vital);
  if (show.endsWith('HURT')) for (const p of [...vital.filter((_, i) => i % 2 === 0), small[0]]) ship.hurt(p.name);
  if (show.endsWith('UP')) { for (const p of vital) ship.hurt(p.name); ship.breakUp(); }`}
  ship.state.charge = ${charge};
  ship.pose();
  for (let i = 0; i < ${Math.round(seconds * 60)}; i++) {
    for (const e of sim.enemies) e.alive = false;
    f.position.copy(place);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(place, to, up));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  camera.position.copy(local(${JSON.stringify(eye)}));
  camera.up.copy(up);
  camera.lookAt(local(${JSON.stringify(at)}));
  camera.fov = ${fov};
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  sw.view.redraw();
  return show;
})()` }, { shot: name }];
/** One cruiser from every side beside its capital and your ship, its guns close to, hurt, and breaking up. */
const CRUISER_SHOTS = (name, capital, guns) => {
  const shot = (what, view, o, show = name) => CRUISER(`${name.toLowerCase()}-${what}`, show, view, o);
  return [
    ...shot('front', [[225, 125, -300], [-10, 52, 0]], { capital: [capital, [-300, 320, 250], 0.25], you: [[186, 98, -266], [0, 0, 60]] }),
    ...shot('side', [[370, 40, -60], [0, 66, -8]], { capital: [capital, [-300, 325, 40], 0], you: [[326, 30, -34], [0, 0, -140]] }),
    ...shot('behind', [[-215, 120, 300], [10, 56, -10]], { star: -2.15, capital: [capital, [190, 330, -470], -1.2], you: [[-182, 96, 262], [40, 0, -200]] }),
    ...guns.flatMap((view, i) => shot(`guns-${i + 1}`, view)),
    ...shot('far', [[900, 500, -1400], [0, 0, 0], 12]),
    ...shot('hurt', [[235, 110, -230], [0, 20, -10], 45], { star: 0.7, seconds: 2 }, `${name} HURT`),
    ...[[1.4, 'blasts'], [3.12, 'breaks'], [6, 'apart'], [12, 'drifting']].flatMap(([seconds, what]) => shot(what, [[330, 110, -190], [0, 20, 0], 45], { star: 0.7, seconds }, `${name} BREAKING UP`)),
    ...shot('low', [[225, 125, -300], [0, 10, 0], 40], { star: 0.7, seconds: 2, quality: 'low' }, `${name} HURT`),
  ];
};

/** The Crescent in a fresh field, `seconds` after it has come, four wrecks near it: then `body` (its `c`, `local` a point of it in the world), and the camera at `eye` looking at `at` (its own frame). */
const CRESCENT_FIELD = (n) => [
  { call: JUMP(n, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor('belt', 4242) }), `!starwake.sim.home`) },
  { call: `(() => {
    const sw = starwake, sim = sw.sim, V = sim.player.flight.position.constructor;
    sim.invincible = true;
    sim.killAllEnemies();
    const c = sim.callCrescent(new V(0, 0, -1));
    if (!c) return 'FAIL: no Crescent';
    window.__c = c;
    for (let i = 0; i < 200; i++) sw.advance(1 / 60);
    for (const at of [[260, 60, -60], [240, -120, 30], [-230, 40, -90]]) {
      const [e] = sim.spawnGroup('gunboat', new V(...at).applyQuaternion(c.flight.quaternion).add(c.flight.position), 1, undefined, undefined, { side: 'hegemony' });
      if (e) sim.wakeWreck(e);
    }
    return c.wrecks.length + ' wrecks';
  })()` },
];
const CRESCENT_DO = (body, seconds = 0) => ({ call: `(() => { const sw = starwake, sim = sw.sim, c = window.__c, V = sim.player.flight.position.constructor, local = (p) => new V(...p).applyQuaternion(c.flight.quaternion).add(c.flight.position); const on = (s, till = () => false, at = null) => { for (let i = 0; i < s * 60 && !till(); i++) { if (at) { sim.player.flight.position.copy(local(at)); sim.player.flight.velocity.set(0, 0, 0); } sw.advance(1 / 60); } }; ${body}; on(${seconds}); return 'ok'; })()` });
/** You held still abeam of it, your nose on it, till `till` of its beam; it goes for you at once if none is under way. */
const CRESCENT_BEAM = (till) => CRESCENT_DO(`if (!c.beam.phase) { c.beam.next = 0; window.__at = local([-640, 30, -60]); } const f = sim.player.flight, M = sw.gfx.camera.matrix.constructor; for (let i = 0; i < 1600 && !(${till}); i++) { f.position.copy(window.__at); f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, c.flight.position, new V(0, 1, 0))); sw.aim?.reset?.(f.quaternion); sw.advance(1 / 40); } if (!(${till})) return 'FAIL: ' + c.beam.phase + ' ' + c.beam.t;`);
/** You at `eye` by the ship (its own frame), your nose on `at` (its frame, or 'wreck': the first on a line), the fight run on a blink there with the HUD. */
const CRESCENT_SEAT = (eye, at) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, c = window.__c, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, local = (p) => new V(...p).applyQuaternion(c.flight.quaternion).add(c.flight.position);
  document.getElementById('hud')?.style.removeProperty('display');
  const to = ${JSON.stringify(at)}, mark = () => (to === 'wreck' ? (c.lines.find((l) => l.wreck && l.state !== 'out')?.wreck.pos ?? c.flight.position) : local(to)), up = new V(0, 1, 0);
  for (let i = 0; i < 40; i++) {
    if (to === 'wreck') f.position.copy(mark()).add(new V(...${JSON.stringify(eye)}).setLength(70).applyQuaternion(c.flight.quaternion)); else f.position.copy(local(${JSON.stringify(eye)}));
    f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, mark(), up));
    sw.advance(1 / 60);
  }
  return 'ok';
})()` });
/** The camera held at `eye` by the ship (its own frame) for the next frame. */
const CRESCENT_EYE = (name, eye, at, fov = 50) => [{ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, c = window.__c, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, local = (p) => new V(...p).applyQuaternion(c.flight.quaternion).add(c.flight.position), camera = sw.gfx.camera;
  f.position.copy(local(${JSON.stringify(eye)})).addScaledVector(new V(0, 1, 0), 4000); f.velocity.set(0, 0, 0);
  sw.advance(1 / 60);
  const eye = local(${JSON.stringify(eye)}), was = camera.onBeforeRender;
  camera.fov = ${fov}; camera.updateProjectionMatrix();
  camera.position.copy(eye); camera.quaternion.setFromRotationMatrix(new M().lookAt(eye, local(${JSON.stringify(at)}), new V(0, 1, 0))); camera.updateMatrixWorld(true);
  for (const id of ['hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  sw.view.crescent.sync(0, 1, eye, sw.gfx.quality);
  sw.gfx.render();
  return 'looking';
})()` }, { shot: name }];
/** Into a fleet battle for `side` at sector `n`, both fleets out, the HUD off: its cruisers in `window.__of` by design. */
/**
 * The destroyers, drawn only: an empty sector with the navy of `side`'s cruiser in it, off which DESTROYER_SHOT
 * stands them in its frame (bow -z).
 */
const DESTROYER_SECTOR = (side) => CRUISER('', side === 'compact' ? 'VIGIL' : 'BOMBARD', [[0, 0, 400], [0, 0, 0]], { dress: 'sw.stood = turn.clone();' }).slice(0, -1);
/**
 * `name`'s picture from `eye` looking at `at`: destroyers as `[side, place, turned, how it stands]` (`{ state: fittings by name, gone: names }`);
 * `beside`: the cruiser of DESTROYER_SECTOR is kept, at `cruiser`, and a gunboat stands at `gunboat`; `quality`.
 */
const DESTROYER_SHOT = (name, ships, [eye, at, fov = 40], { beside = null, quality = 'high' } = {}) => [{ call: `(() => {
  const sw = starwake, { sim, view, gfx } = sw, V = sim.player.flight.position.constructor, { camera } = gfx, Q = camera.quaternion.constructor, up = new V(0, 1, 0), beside = ${JSON.stringify(beside)};
  const local = (p) => new V(...p).applyQuaternion(sw.stood), facing = (a) => sw.stood.clone().multiply(new Q().setFromAxisAngle(up, a));
  gfx.setQuality('${quality}');
  for (const c of view.cruisers.ships) { c.object.visible = Boolean(beside); if (beside) c.object.position.copy(local(beside.cruiser)); }
  for (const e of sim.enemies) e.alive = false;
  if (beside) {
    const e = sim.spawnEnemy('gunboat', local(beside.gunboat), undefined, 3, { side: beside.side });
    for (let i = 0; i < 60; i++) { // (its model is built a slice a frame)
      e.flight.position.copy(local(beside.gunboat));
      e.flight.quaternion.copy(sw.stood);
      e.flight.velocity.set(0, 0, 0);
      sw.advance(1 / 60);
    }
  }
  sw.advance(1 / 60);
  sw.advance(1 / 60);
  view.destroyers.clear();
  for (const [side, place, turned = 0, { state = {}, gone = [] } = {}] of ${JSON.stringify(ships)}) {
    const ship = view.destroyers.add(side, { position: local(place), quaternion: facing(turned) });
    for (const [name, how] of Object.entries(state)) Object.assign(ship.fittings[name], how);
    for (const name of gone) ship.hurt(name);
    ship.pose();
  }
  camera.position.copy(local(${JSON.stringify(eye)}));
  camera.up.copy(up);
  camera.lookAt(local(${JSON.stringify(at)}));
  camera.fov = ${fov};
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  for (let i = 0; i < 30; i++) view.destroyers.update(1 / 10, i / 10, gfx.quality, camera.position);
  view.redraw();
  return '${name}';
})()` }, { shot: name }];
/**
 * A navy's destroyer as its debug `key` brings it into a fight (the Hegemony's by Tab+F2, the Compact's by Tab+F4) in a sector of `star`, flown by the sim round you, who stand where you are put: moments of what it does,
 * each `[name, page code done first, seconds stepped (or 'until ...', page code), eye, at, fov]`, seen from your seat (`eye` null) or from `eye`, both in its own frame.
 * In the page code `c` is the sim's ship, `put(x, y, z)` stands you there off it in its frame, `hit(at, out, damage)` a shot of yours landing at `at` of its hull from `out`, and `still` true holds it in place as it is.
 */
const DESTROYER_FLIES = (moments, key = 'Tab+F2', star = 'corona') => [
  { call: JUMP(6, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, cruiserMet: true, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor(star, 4242) }), '!starwake.sim.home') },
  { call: `(() => { const sim = starwake.sim; sim.invincible = true; sim.killAllEnemies(); starwake.advance(1); document.getElementById('hud').style.display = 'none'; return 'alone'; })()` },
  { key, until: "starwake.sim.enemies.some((e) => e.role.startsWith('destroyer')) || new Promise((ok) => setTimeout(() => ok(starwake.sim.enemies.some((e) => e.role.startsWith('destroyer'))), 4000))", max: 3 },
  { call: `(() => {
    const sw = starwake, { sim, view, gfx } = sw, f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor, up = new V(0, 1, 0), stood = f.position.clone(), look = new V();
    const c = sim.enemies.find((e) => e.role.startsWith('destroyer')); if (!c) return 'FAIL: it did not come';
    window.__d = { c, stood, V,
      step() {
        for (const e of sim.enemies) if (e.alive && e !== c && e !== this.friend && e.role !== 'deckdrone') e.alive = false;
        if (this.flee) { const side = new V(1, 0, 0).applyQuaternion(c.flight.quaternion); stood.addScaledVector(side, this.flee / 60); }
        if (this.met) this.inTheWay();
        f.velocity.set(0, 0, 0); f.position.copy(stood); f.quaternion.setFromRotationMatrix(new M().lookAt(stood, c.flight.position, up)); sw.aim.reset(f.quaternion);
        sim.player.dmg.hull = sim.player.dmg.hullMax;
        sw.advance(1 / 60);
      },
      on(until) { for (let i = 0; i < 3600; i++) { if (typeof until === 'number' ? i >= until * 60 : until()) return true; this.step(); } return false; },
      put(x, y, z) { stood.set(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position); },
      /** A rock and a friend of its held on its lane. */
      inTheWay() {
        const { lane } = c.attacks, on = (far, out) => out.copy(lane.from).addScaledVector(lane.dir, far);
        if (!lane.phase) return;
        this.friend = this.friend?.alive ? this.friend : sim.spawnEnemy('strafer', on(330, new V()), c.flight.quaternion.clone(), { side: 'hegemony' });
        if (lane.phase === 'wait' || lane.phase === 'burn') return;
        on(330, this.friend.flight.position); this.friend.flight.velocity.set(0, 0, 0); this.friend.stun = 9;
        this.rock ??= sim.asteroids.find((a) => a.alive && a.hp !== Infinity && !a.structure && a.radius < 12 && a.radius > 5);
        if (this.rock?.alive) { on(190, this.rock.pos); sim.obstacleGrid.insert(this.rock, this.rock.pos, this.rock.radius); }
      },
      hit(at, out, damage) {
        const to = new V(...at).applyQuaternion(c.flight.quaternion).add(c.flight.position), way = new V(...out).applyQuaternion(c.flight.quaternion);
        c.dmg.shield = 0; c.dmg.hull = damage > 1e4 ? c.dmg.hull : c.dmg.hullMax;
        sim.projectiles.spawn({ pos: to.addScaledVector(way, 30), vel: way.multiplyScalar(-900), damage, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
      },
      /** The Compact's drones that are out, and a shot of yours into each. */
      drones: () => sim.enemies.filter((e) => e.alive && e.role === 'deckdrone'),
      downs() {
        for (const { flight } of this.drones()) sim.projectiles.spawn({ pos: flight.position.clone().add(new V(0, 20, 0)), vel: new V(0, -900, 0).add(flight.velocity), damage: 99, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
        return !this.drones().length;
      },
      look(eye, at, fov) {
        if (!eye) return;
        const cam = gfx.camera, { position, quaternion } = this.frame ?? c.flight, was = cam.fov;
        cam.position.set(...eye).applyQuaternion(quaternion).add(position); cam.up.copy(this.frame ? this.frame.up : up); cam.lookAt(look.set(...at).applyQuaternion(quaternion).add(position));
        cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); view.redraw(); cam.fov = was; cam.updateProjectionMatrix();
      } };
    return 'here';
  })()` },
  ...moments.flatMap(([name, does, until, eye = null, at = [0, 0, 0], fov = 45]) => [
    { call: `(() => { const d = __d, { c, stood, V } = d, { sim } = starwake, put = d.put.bind(d), hit = d.hit.bind(d); ${does};
      if (!d.on(${typeof until === 'number' ? until : `() => ${until}`})) return 'FAIL: never ${name}';
      d.look(${JSON.stringify(eye)}, ${JSON.stringify(at)}, ${fov});
      return '${name}: ' + c.flight.position.distanceTo(stood).toFixed(0) + ' off, hull ' + c.dmg.hull.toFixed(0) + ', going ' + c.flight.velocity.length().toFixed(0); })()` },
    { shot: name },
  ]),
];
/** Its railgun, for `destroyer-rail`: `RAIL_NOW` has it warn at once; `rock(far, aside)` and `friend(far)` put one on its lane. */
const RAIL_NOW = `const now = () => { c.small.left.fill(99); c.attacks.lane.phase = null; c.attacks.now = null; c.attacks.rest = 0; c.turns.end(c.id, -99); }, lane = c.attacks.lane`;
const RAIL_ALONG = (i, first) => (i ? '' : first);
const RAIL_SHOTS = [
  ['set', `${RAIL_NOW}; put(0, 10, -420); c.attacks.rest = 99; c.small.left.fill(99)`, 4],
  ...Array.from({ length: 24 }, (_, i) => [`side-${String(i).padStart(2, '0')}`, RAIL_ALONG(i, `${RAIL_NOW}; now()`), i ? 0.2 : "c.attacks.lane.phase === 'follow'", [95, 45, -150], [0, 5, -50], 50]),
  ['streak-rest', `${RAIL_NOW}; c.attacks.rest = 99`, 5],
  ['streak-0', `${RAIL_NOW}; now()`, "c.attacks.lane.phase === 'wait'", [95, 45, -150], [0, 5, -50], 50],
  ...[1, 2, 3, 4].map((i) => [`streak-${i}`, '', 0.033, [95, 45, -150], [0, 5, -50], 50]),
  ['rest', `${RAIL_NOW}; c.attacks.rest = 99; put(60, 20, -380)`, 5],
  ...Array.from({ length: 16 }, (_, i) => [`flee-${String(i).padStart(2, '0')}`, `${RAIL_ALONG(i, `${RAIL_NOW}; now()`)}; d.flee = 55`, i ? 0.3 : "c.attacks.lane.phase === 'follow'"]),
  ['rest-2', `${RAIL_NOW}; d.flee = 0; c.attacks.rest = 99; put(0, 10, -560)`, 6],
  ['cross-hold', `${RAIL_NOW}; now(); d.met = true`, "c.attacks.lane.phase === 'hold'", [260, 110, -240], [0, 0, -260], 60],
  ['cross-shot', '', "c.attacks.lane.phase === 'wait'", [260, 110, -240], [0, 0, -260], 60],
  ['cross-0.05', '', 0.05, [260, 110, -240], [0, 0, -260], 60],
  ['cross-1', '', 1, [260, 110, -240], [0, 0, -260], 60],
  ['cross-2.5', '', 1.5, [260, 110, -240], [0, 0, -260], 60],
  ['along', `${RAIL_NOW}; d.met = false; c.attacks.rest = 99`, 5],
  ['along-hold', `${RAIL_NOW}; now(); d.met = true`, "c.attacks.lane.phase === 'hold' && c.attacks.lane.t < 0.3", [16, 24, -40], [0, 0, -300], 50],
  ['along-1', '', 1.5, [16, 24, -40], [0, 0, -300], 50],
  ['along-from-you', '', 0.5, [30, 14, -600], [0, 0, 0], 50],
];
/** What burns along its slug's way and its missile's opening, for `destroyer-looks`: the same moments from a pilot's place 200, 400 and 600 off, beside the lane and ahead of the missile. */
const LOOKS_OFF = [200, 400, 600], LOOKS_ALONG = (from, way) => `d.frame = { position: ${from}.clone(), up: new V(0, 1, 0), quaternion: sim.player.flight.quaternion.clone().setFromRotationMatrix(starwake.gfx.camera.matrix.clone().lookAt(new V(), ${way}, new V(0, 1, 0))) }`;
const LOOKS_SHOTS = () => [
  ['set', `${RAIL_NOW}; put(0, 10, -420); c.attacks.rest = 99; c.small.left.fill(99)`, 4],
  ['shot', `${RAIL_NOW}; now()`, "c.attacks.lane.phase === 'burn'"],
  ...[0.4, 1.0, 1.7, 2.4].flatMap((t, k, all) => LOOKS_OFF.map((off, i) => [`line-${t}-at-${off}`, i ? '' : `${RAIL_NOW}; ${LOOKS_ALONG('lane.from', 'lane.dir')}`, i ? 0 : t - (all[k - 1] ?? 0), [14, 7, -off], [0, 0, 0], 65])),
  ['clear', `d.frame = null; ${MISSILE_NOW(700)}`, 'd.big()'],
  ['opens', 'c.attacks.rest = 99', 'd.six() > 0'],
  ...[0.03, 0.12, 0.25, 0.4, 0.7].flatMap((t, k, all) => LOOKS_OFF.map((off, i) => [`opening-${t}-at-${off}`, k + i ? '' : 'const mid = new V(), on = new V(); let n = 0; sim.ordnance.forEachActive((m) => { if (m.petal) { mid.add(m.pos); on.add(m.vel); n++; } }); mid.divideScalar(n); ' + LOOKS_ALONG('mid', 'on'), i ? 0 : t - (all[k - 1] ?? 0), [16, 11, -off], [0, 0, 0], 65])),
];
/** Its great missile, for `destroyer-missile`: one from its cradle as you sit at 620, seen by you as it lights, flies and opens; then others from beside, the six on their way, one shot down. `own` rides with the missile, or where it opened. */
const MISSILE_NOW = (z) => `put(0, 10, ${-z}); c.small.left.fill(99); c.attacks.last = "railgun"; c.attacks.now = null; c.attacks.rest = 0; c.turns.end(c.id, -99); d.big = () => { let o = null; sim.ordnance.forEachActive((m) => { if (m.big) o = m; }); return o; }; d.six = () => { let n = 0; sim.ordnance.forEachActive((m) => { if (m.petal) n++; }); return n; }; d.one = () => { let o = null; sim.ordnance.forEachActive((m) => { if (m.petal) o = m; }); return o; }; d.off = () => d.big()?.pos.distanceTo(stood) ?? Infinity; d.frame = null`;
const MISSILE_LIT = (t) => `c.attacks.cradle.phase === 'light' && c.attacks.cradle.t < ${t}`;
const MISSILE_RIDE = (who) => `const o = ${who}; d.frame = { position: o.pos.clone(), up: new V(0, 1, 0), quaternion: sim.player.flight.quaternion.clone().setFromRotationMatrix(starwake.gfx.camera.matrix.clone().lookAt(new V(), o.vel, new V(0, 1, 0))) }`;
const MISSILE_SEAT = 'd.frame = { position: stood.clone(), up: new V(0, 1, 0), quaternion: sim.player.flight.quaternion.clone() }', MISSILE_SEEN = [[0, 4, -9], [0, 4, -100], 60];
const MISSILE_SHOTS = [
  ['set', 'put(0, 20, 300); c.attacks.rest = 99; c.small.left.fill(99)', 3],
  ['lights', MISSILE_NOW(1060), MISSILE_LIT(1.15), [75, -30, -70], [0, -18, -15], 45],
  ['lit', '', MISSILE_LIT(0.8), [75, -30, -70], [0, -18, -15], 45],
  ['lowered', '', MISSILE_LIT(0.3), [75, -30, -70], [0, -18, -15], 45],
  ['seat-lit', MISSILE_SEAT, 0.1, ...MISSILE_SEEN],
  ['leaves', 'd.frame = null', 'd.big()'],
  ['leaving', '', 0.5, [110, -20, -90], [0, -40, -60], 50],
  ...[900, 400, 310].map((r) => [`seat-${r}`, MISSILE_SEAT, `d.off() < ${r}`, ...MISSILE_SEEN]),
  ['seat-opens', '', 'd.six() > 0'],
  ...[['flash', 0.05], ['parts', 0.25], ['six', 0.3], ['six-200', 0.45], ['six-near', 0.7]].map(([name, s]) => [`seat-${name}`, '', s, ...MISSILE_SEEN]),
  ['again', MISSILE_NOW(620), 'd.six() === 0 && d.big()'],
  ['to-beside', '', 'd.off() < 420'],
  ['beside', MISSILE_RIDE('d.big()'), 0.02, [-70, 25, -25], [0, 0, 0], 45],
  ['to-open', '', 'd.off() < 306'],
  ['side-opens', `${MISSILE_RIDE('d.big()')}; d.frame.position.addScaledVector(o.vel, 0.15)`, 'd.six() > 0'],
  ...[['flash', 0.05], ['parts', 0.2], ['apart', 0.25]].map(([name, s]) => [`side-${name}`, '', s, [-75, 30, -25], [0, 0, -8], 50]),
  ['side-six', MISSILE_RIDE('d.one()'), 0.02, [-30, 12, -12], [0, 0, 0], 50],
  ['rest', 'c.attacks.rest = 99', 1],
];
/** Its seismic charge, for `destroyer-charge`: `CHARGE_NOW` rolls one at once. Every eye stands by the charge, in its ring's plane (x aside, y off the plane, z astern), so that edge-on is edge-on. */
const CHARGE_NOW = 'put(0, 20, 300); const q = c.attacks.charge; c.small.left.fill(99); c.attacks.last = "missile"; c.attacks.now = null; c.attacks.rest = 0; c.turns.end(c.id, -99); q.behind = 5';
const CHARGE_LAMPS = "c.attacks.charge.phase === 'roll' && c.attacks.charge.t < 0.48", CHARGE_HUSH = "c.attacks.charge.phase === 'hush' && c.attacks.charge.t < 0.12";
const CHARGE_AT = (r) => `c.attacks.charge.phase === 'ring' && c.attacks.charge.r >= ${r}`;
const CHARGE_EYE = `const q2 = c.attacks.charge, side = new V().crossVectors(q2.up, q2.aft); d.frame = { position: q2.at, up: q2.up, quaternion: c.flight.quaternion.clone().setFromRotationMatrix(starwake.gfx.camera.matrix.clone().makeBasis(side, q2.up, q2.aft)) }`;
/** A stone held in the ring's way, 90 aside of the charge and 40 astern. */
const CHARGE_STONE = `d.rock = sim.asteroids.find((a) => a.alive && a.hp !== Infinity && !a.structure && a.radius < 12 && a.radius > 6); if (!d.rock) return 'FAIL: no stone'; d.rock.pos.set(90, 0, 40).applyQuaternion(d.frame.quaternion).add(d.frame.position); d.rock.vel?.set(0, 0, 0); sim.obstacleGrid.insert(d.rock, d.rock.pos, d.rock.radius)`;
const CHARGE_SHOTS = [
  ['set', 'put(0, 20, 300); c.attacks.rest = 99; c.small.left.fill(99)', 3],
  ...[['pilot', [0, 14, 150], [0, 6, 0], 70], ['edge', [330, 0, 0], [0, 0, 0], 60], ['above', [60, 420, 260], [0, 0, 0], 60]].flatMap(([from, eye, at, fov]) => {
    const near = from === 'pilot' ? eye : eye.map((v) => v * 0.45);
    return [
      [`${from}-rolls`, CHARGE_NOW, "c.attacks.charge.phase === 'roll'"],
      [`${from}-drum`, CHARGE_EYE, CHARGE_LAMPS, near, at, fov],
      [`${from}-hush`, from === 'above' ? CHARGE_STONE : '', CHARGE_HUSH, near, at, fov],
      ...[100, 250, 400].map((r) => [`${from}-${r}`, '', CHARGE_AT(r), eye, at, fov]),
      [`${from}-rest`, 'c.attacks.rest = 99', 1],
    ];
  }),
  ['far-rolls', CHARGE_NOW, "c.attacks.charge.phase === 'roll'"],
  ['far-drum', CHARGE_EYE, CHARGE_LAMPS, [40, 20, 390], [0, 0, 0], 70],
  ['stone', CHARGE_STONE, CHARGE_AT(104), [40, 45, 120], [90, 0, 40], 60],
  ['stone-cut', '', 0.25, [40, 45, 120], [90, 0, 40], 60],
];
/** Every way each destroyer stands: [name, its fittings, what is shot off it, from where]. */
const DESTROYER_POSES = {
  hegemony: [
    ['rest', {}, [], [[115, 45, -95], [0, 0, 0]]], ['astern', {}, [], [[85, 40, 125], [0, 0, 0]]], ['below', {}, [], [[90, -75, -80], [0, 0, 0]]], ['dark-side', {}, [], [[-115, 45, -95], [0, 0, 0]]],
    ['gun-charged', { gun: { open: 1, heat: 1 } }, [], [[62, 58, -92], [0, 2, -6]]], ['missile', { missile: { open: 0.5, heat: 1 } }, [], [[95, -25, -70], [0, 0, 0]]], ['charge', { charge: { open: 0.5, heat: 1 } }, [], [[65, 40, 105], [0, 0, 20]]],
    ['hurt', {}, ['plate-r1', 'plate-r2', 'plate-r3', 'engine-r'], [[100, 35, 70], [0, 0, 0]]], ['gun-gone', {}, ['gun'], [[90, 40, -100], [0, 0, 0]]],
  ],
  compact: [
    ['rest', {}, [], [[115, 45, -95], [0, 0, 0]]], ['astern', {}, [], [[85, 40, 125], [0, 0, 0]]], ['below', {}, [], [[90, -75, -80], [0, 0, 0]]], ['dark-side', {}, [], [[-115, 45, -95], [0, 0, 0]]],
    ['dish-up', { dish: { open: 1, heat: 1 } }, [], [[62, 58, -92], [0, 2, -6]]], ['hatches', Object.fromEntries(['hatch-1', 'hatch-2', 'hatch-3', 'hatch-4', 'great'].map((h) => [h, { open: 1, heat: 1 }])), [], [[50, 75, -30], [0, 4, 10]]],
    ['racks', { 'rack-r': { open: 0.67 }, 'cells-r': { heat: 1 } }, [], [[120, 20, 10], [0, 0, 0]]],
    ['hurt', {}, ['dish', 'rack-r', 'engine-r'], [[100, 45, 70], [0, 0, 0]]], ['dish-gone', {}, ['dish'], [[70, 50, -90], [0, 0, 0]]],
  ],
};
const CRUISER_BATTLE = (side, n, seconds = 30) => [
  { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival: side === 'compact' ? 'hegemony' : 'compact' }, sectorSeed: SKIES.dark }), 'true') },
  QUALITY('high'), PASS(30, 'sim.capitals.length === 2 && !sim.opening'), PASS(seconds), HUD_OFF,
  { call: `(() => { window.__of = Object.fromEntries(starwake.sim.cruisers.map((c) => [c.design, c])); return Object.keys(window.__of).join(' and ') || 'FAIL: none'; })()` },
];
/** The camera at `eye` looking at `at`, both in the frame of `of` ('vigil', 'bombard', or 'between': the middle of the two capitals, x from yours to theirs). */
const CRUISER_EYE = (of, eye, at, fov = 50) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, V = cam.position.constructor, Q = cam.quaternion.constructor, M = cam.matrix.constructor;
  const ours = sim.capitals.find((c) => c.side === sim.ship.side), theirs = sim.capitals.find((c) => c !== ours);
  let place = window.__of['${of}']?.flight;
  if (!place) {
    const x = theirs.flight.position.clone().sub(ours.flight.position).normalize(), y = new V(0, 1, 0), z = x.clone().cross(y).normalize();
    place = { position: ours.flight.position.clone().add(theirs.flight.position).multiplyScalar(0.5), quaternion: new Q().setFromRotationMatrix(new M().makeBasis(x, z.clone().cross(x), z)) };
  }
  const local = (p) => new V(...p).applyQuaternion(place.quaternion).add(place.position);
  sw.view.poseOf(sim.player).visible = false;
  cam.position.copy(local(${JSON.stringify(eye)}));
  cam.up.set(0, 1, 0);
  cam.lookAt(local(${JSON.stringify(at)}));
  cam.fov = ${fov};
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  sw.view.redraw();
  return 'ok';
})()` });
/** The battle's Bombard about to fire: its lane from its side, just lit, then 0.7 s from its shot. */
const BOMBARD_BATTLE_SHOTS = [
  { call: `(() => { const { bombard } = window.__of; bombard.wait = 10; for (let i = 0; i < 258; i++) starwake.advance(1 / 60); return bombard.volley ? 'lit' : 'FAIL: not charging'; })()` },
  CRUISER_EYE('bombard', [420, 60, -170], [0, 0, -170], 60), { shot: 'bombard-lit' },
  { call: `(() => { for (let i = 0; i < 300; i++) starwake.advance(1 / 60); return window.__of.bombard.volley ? 'about to fire' : 'FAIL: no shot'; })()` },
  CRUISER_EYE('bombard', [420, 60, -170], [0, 0, -170], 60), { shot: 'bombard-about-to-fire' },
];
/** The two navies' cruisers at work in a battle: in their places, the lamps' beams, the great gun's glow and shot, and one coming apart. */
const CRUISER_BATTLE_SHOTS = (side, n) => {
  const theirs = side === 'compact' ? 'bombard' : 'vigil';
  const step = (body) => ({ call: `(() => { const sw = starwake, sim = sw.sim, { vigil, bombard } = window.__of, V = sim.player.flight.position.constructor; ${body} })()` });
  const missiles = step(`for (let i = 0; i < 5; i++) sim.ordnance.spawn({ kind: 'missile', pos: new V((i - 2) * 70, 60 + 40 * (i % 3), -150 - 20 * (i % 2)).applyQuaternion(vigil.flight.quaternion).add(vigil.flight.position), vel: new V(0, 0, 30).applyQuaternion(vigil.flight.quaternion), damage: 1, owner: 'enemy', side: 'hegemony', life: 30, radius: 1, speed: 30, turn: 0, target: null });
    for (const l of vigil.lamps) l.wait = 0;
    for (let i = 0; i < 40 && !vigil.lamps.some((l) => l.shot); i++) sw.advance(1 / 60);
    return vigil.lamps.filter((l) => l.shot).length + ' lit';`);
  const ahead = (seconds) => step(`for (let i = 0; i < ${Math.round(seconds * 60)}; i++) sw.advance(1 / 60); return 'ok';`); // drawn on as it goes, so its blasts come and clear
  const fire = step(`for (let i = 0; i < 90 && bombard.volley?.shells[0].state !== 'away'; i++) sw.advance(1 / 60); for (let i = 0; i < 8; i++) sw.advance(1 / 60); return bombard.volley ? 'away' : 'FAIL: no shot';`);
  const kill = step(`for (const p of [...${theirs}.vital]) { sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); sw.advance(1 / 30); } return ${theirs}.alive ? 'FAIL: it stands' : 'broken';`);
  const near = [[330, 110, -190], [0, 20, 0], 45];
  return [
    ...CRUISER_BATTLE(side, n),
    CRUISER_EYE('between', [0, 420, 1250], [0, 90, 0], 55), { shot: 'in-station' },
    CRUISER_EYE('between', [-1250, 520, 330], [0, 160, 0], 50), { shot: 'in-station-from-yours' },
    missiles, ahead(0.3), CRUISER_EYE('vigil', [150, 95, -330], [0, 40, -60], 55), { shot: 'vigil-beams' },
    ahead(0.15), CRUISER_EYE('vigil', [150, 95, -330], [0, 40, -60], 55), { shot: 'vigil-burns' },
    ...BOMBARD_BATTLE_SHOTS,
    CRUISER_EYE('bombard', [95, 120, 150], [0, 0, -60], 55), { shot: 'bombard-glow' },
    CRUISER_EYE('bombard', [150, 90, 420], [0, -30, -400], 60), { shot: 'bombard-lane' },
    fire, CRUISER_EYE('bombard', [150, 60, -330], [0, 0, -120], 60), { shot: 'bombard-shot' },
    kill, ahead(1.4), CRUISER_EYE(theirs, ...near), { shot: 'dying' },
    ahead(1.7), CRUISER_EYE(theirs, ...near), { shot: 'breaks' },
    ahead(5), CRUISER_EYE(theirs, ...near), { shot: 'apart' },
  ];
};

/** A Bombard leading a wave, alone before you: its lane seen from your seat, from its side and from behind it, as it swings, lies still and fires. */
const BOMBARD_GUN_SHOTS = () => {
  const run = (body) => ({ call: `(() => { const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, c = sim.waveCruiser;
    const its = (x, y, z) => new V(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
    const clear = () => { for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') e.alive = false; };
    const frames = (till) => { for (let i = 0; i < 720 && !till(); i++) { clear(); f.position.copy(window.__stood); f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(new (sw.gfx.camera.matrix.constructor)().lookAt(f.position, c.flight.position, new V(0, 1, 0))); sw.advance(1 / 60); } };
    ${body} })()` });
  const look = (name, eye, at, fov = 55) => [run(`const cam = sw.gfx.camera; cam.position.copy(its(${eye})); cam.up.set(0, 1, 0); cam.lookAt(its(${at})); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); sw.view.redraw(); return 'ok';`), { shot: name }];
  const moment = (name) => [{ shot: `${name}-seat` }, ...look(`${name}-side`, '620, 60, -270', '0, 0, -270'), ...look(`${name}-behind`, '40, 80, 330', '0, 0, -500')];
  return [
    { call: `(() => { const sw = starwake, sim = sw.sim, V = sim.player.flight.position.constructor; sim.killAllEnemies(); const c = sim.callCruiser('bombard', new V(0, 0, -1)); if (!c) return 'FAIL: none';
      const clear = () => { for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') e.alive = false; };
      window.__stood = new V(0, 0, 0); for (let i = 0; i < 360; i++) { clear(); sw.advance(1 / 60); }
      window.__stood.set(-160, 60, -430).applyQuaternion(c.flight.quaternion).add(c.flight.position); c.wait = 7; return 'here'; })()` },
    run(`frames(() => c.volley?.t > 1.5); return c.volley ? 'swinging' : 'FAIL: no shot';`), ...moment('swinging'),
    run(`frames(() => c.volley?.t > 5); return c.volley && !c.volley.swings ? 'still' : 'FAIL: not still';`), ...moment('still'),
    run(`frames(() => c.volley?.shells[0].state === 'away'); frames(((n) => () => n-- <= 0)(6)); return c.volley ? 'away' : 'FAIL: no shot';`), ...moment('firing'),
  ];
};

/**
 * The rogues' cruiser flown by the sim round you where you hang still, alone with you: `n` pictures `every` seconds apart of what it does from when `till` (page code, `c` the sim's) first holds,
 * after `does` (page code; `shoot(name)` shoots a part of its plan off, `shoot()` breaks the ship). `eye`: from where, in its own frame as it then stood, the camera going along with it but never turning; null, from your seat with the HUD off;
 * `both`: each moment from your seat and then from there; `at: 'you'`: in your ship's frame instead. `starts`: the attacks it begins at you, as soon as it is open and over again as they end, each `[name, seconds it waits first]`, and none but those; null, whatever it likes. `hurts`: its hits tell on you (you are made whole again each step): nothing shocks you else.
 */
const ROGUE_CRUISER = ({ till = 'true', does = '', eye = null, on = [0, 0, 0], fov = 50, n = 8, every = 0.25, both = false, at = 'it', starts = null, hurts = false, flies = 0, back }) => [
  { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sheathFrom: 99, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor('corona', 4242) }), '!starwake.sim.home') }, // few rocks, and no freight
  { call: `(() => {
    const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, eye = ${JSON.stringify(eye)}, starts = ${JSON.stringify(starts)}, up = new V(0, 1, 0);
    sim.invincible = ${!hurts}; sim.killAllEnemies(); document.getElementById('hud').style.display = 'none';
    const c = sim.callRogueCruiser(9, ${JSON.stringify({ back })}), stood = f.position.clone();
    if (!c) return 'FAIL: it did not come';
    const step = () => {
      for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') e.alive = false;
      f.velocity.set(0, 0, 0);
      if (${flies} && c.arms.guns.some((g) => g.lit > 0.4)) { f.velocity.subVectors(c.flight.position, stood).normalize(); const to = f.velocity.clone(); f.velocity.multiplyScalar(0.5).addScaledVector(to.cross(up).normalize(), 0.866).multiplyScalar(${flies}); stood.addScaledVector(f.velocity, 1 / 60); }
      f.position.copy(stood); f.quaternion.setFromRotationMatrix(new M().lookAt(stood, c.flight.position, up)); sw.aim.reset(f.quaternion);
      if (starts) {
        const { arms, fly } = c;
        arms.rest = 9; arms.under = null;
        if (!arms.now.length && fly.state === 'glide' && fly.act >= 1 && fly.stay - fly.since > 5) { arms.yours = true; arms.now = starts.map(([name, wait]) => ({ name, wait, mark: sim.player, begun: false, struck: false, lines: [], gun: -1, t: 0 })); }
      }
      const { dmg } = sim.player;
      dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
      sw.advance(1 / 60);
    };
    const shot = (pos, way, radius) => sim.projectiles.spawn({ pos: pos.clone().addScaledVector(way, radius), vel: way.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    const shoot = (name) => {
      const p = name ? c.parts.find((q) => q.of === name) : c, way = name && new V(p.mount.offset.x, p.mount.offset.y, 0).normalize().applyQuaternion(c.flight.quaternion);
      if (name) shot(p.flight.position, way, p.radius + 6); else shot(c.flight.position, new V(0, 1, 0).applyQuaternion(c.flight.quaternion), 60);
    };
    let i = 0;
    for (; i < 7200 && !(${till}); i++) step();
    if (i === 7200) return 'FAIL: it never did that';
    const q = c.flight.quaternion.clone();
    window.__rc = { off: () => (c.gone.size ? 'off: ' + [...c.gone].join(', ') : 'whole'), on(seconds) { for (let k = Math.round(seconds * 60); k > 0; k--) step(); }, look() {
      if (!eye) return;
      const cam = sw.gfx.camera, { position, quaternion } = ${at === 'you' ? 'f' : '{ position: c.flight.position, quaternion: q }'}, at = new V(${on}).applyQuaternion(quaternion).add(position);
      cam.position.set(...eye).applyQuaternion(quaternion).add(position); cam.up.copy(up); cam.lookAt(at); const was = cam.fov; cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); sw.view.redraw();
      cam.fov = was; cam.updateProjectionMatrix();
    } };
    ${does};
    return 'after ' + sim.time.toFixed(1) + ' s: ' + c.fly.state + ', ' + __rc.off();
  })()` },
  ...Array.from({ length: n }, (_, i) => {
    const on = `__rc.on(${i ? every : 1 / 60})`, nth = String(i + 1).padStart(2, '0');
    if (!both) return [{ call: `(() => { ${on}; __rc.look(); return __rc.off(); })()` }, { shot: `rogue-${nth}` }];
    return [{ call: `(() => { ${on}; return __rc.off(); })()` }, { shot: `rogue-${nth}-seat` }, { call: "(() => { __rc.look(); return 'from the side'; })()" }, { shot: `rogue-${nth}-side` }];
  }).flat(),
];
/**
 * The rogues' cruiser as a fight brings it: `dark`, lying on the edge, else jumping in with a raid ahead of you. Each frame: what is done (`does`), stepped till
 * `till`, and seen from your seat (`you` from it), or by a camera `far` from it with you left where you were.
 */
const ROGUE_COMING = (dark, frames) => [
  { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sheathFrom: 99, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor('corona', 4242) }), '!starwake.sim.home') },
  { call: `(() => {
    const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor, M = sw.gfx.camera.matrix.constructor, up = new V(0, 1, 0);
    sim.invincible = true; sim.killAllEnemies();
    const out = new V(0, 0, -1).applyQuaternion(f.quaternion), spot = f.position.clone().addScaledVector(out, ${dark ? 1600 : 1500});
    const lies = new Q().setFromRotationMatrix(new M().lookAt(spot, f.position, up)).multiply(new Q().setFromAxisAngle(up, 0.7));
    const c = sim.callRogueCruiser(9, ${dark ? '{ dark: { position: spot, quaternion: lies } }' : '{ from: spot }'});
    if (!c) return 'FAIL: it did not come';
    let stood = f.position.clone();
    const step = () => {
      for (const e of sim.enemies) if (e.alive && !e.mount && e.role !== 'husk') e.alive = false;
      f.velocity.set(0, 0, 0); f.position.copy(stood); f.quaternion.setFromRotationMatrix(new M().lookAt(stood, c.flight.position, up)); sw.aim.reset(f.quaternion);
      const { dmg } = sim.player; dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
      sw.advance(1 / 60);
    };
    window.__rc = { c, step, to(d) { document.getElementById('hud').style.display = ''; stood = spot.clone().addScaledVector(out, -d); step(); step(); },
      from(d) { const cam = sw.gfx.camera; document.getElementById('hud').style.display = 'none'; cam.position.copy(c.flight.position).addScaledVector(out, -d * 0.94).addScaledVector(up, d * 0.34); cam.up.copy(up); cam.lookAt(c.flight.position); cam.updateMatrixWorld(true); sw.view.redraw(); },
      say: () => (sim.darkCruiser ? 'dark' : c.fly.state + ' act ' + c.fly.act.toFixed(2)) + ', ' + Math.round(c.flight.position.distanceTo(f.position)) + ' from you' };
    for (let i = 0; i < 2; i++) step();
    return __rc.say();
  })()` },
  ...frames.flatMap(([name, { you = null, does = '', till = 'true', far = null }]) => [
    { call: `(() => { const { c, step } = __rc, sim = starwake.sim; ${you ? `__rc.to(${you});` : ''} ${does}; let i = 0; for (; i < 7200 && !(${till}); i++) step(); if (i === 7200) return 'FAIL: it never did that'; ${far ? `__rc.from(${far});` : ''} return __rc.say(); })()` },
    { shot: name },
  ]),
];

const ROGUE_ACROSS = { eye: [-190, 46, -250], on: [0, -4, -245], fov: 62, both: true, hurts: true }, THREAD_LAID = "c.arms.lines.some((l) => l.ship.of === 'prow' && l.phase === 'hold')";
const ROGUE_MISSILE = "while (!c.lamps.some((l) => l.shot)) { if (sim.time % 1 < 1 / 60) sim.ordnance.spawn({ kind: 'missile', pos: stood.clone().addScaledVector(up, -4), vel: c.flight.position.clone().sub(stood).setLength(150), damage: 1, life: 9, turnRate: 1, speed: 150, target: c, targetId: c.id, owner: 'player' }); step(); }";
const ROGUE_BESIDE = [-250, 60, -190], GLIDES = "c.fly.state === 'glide' && c.fly.act === 1 && c.fly.fins.some((f) => f.fire > 0.05)";
/** What it does, by name: from beside it, and as its target sees it. */
const ROGUE_CRUISERS = {
  glide: ['gliding round you on its jets', { till: GLIDES, eye: ROGUE_BESIDE, n: 12 }],
  'glide-seat': ['gliding, from your seat', { till: GLIDES, n: 12 }],
  returned: ['come back a third time with plates against rockets, gliding', { till: GLIDES, eye: [190, 70, -210], n: 4, back: { escapes: 3, plated: 'explosive' } }],
  'returned-seat': ['the same, from your seat', { till: GLIDES, n: 2, back: { escapes: 3, plated: 'explosive' } }],
  opens: ['stopping, turning its prow on you and opening', { till: "c.fly.state !== 'run'", eye: ROGUE_BESIDE, n: 12 }],
  launch: ['shutting, and off at a run', { till: "c.fly.state === 'shuts'", eye: ROGUE_BESIDE, n: 12 }],
  'launch-seat': ['shutting and off at a run, from your seat', { till: "c.fly.state === 'shuts'", n: 12 }],
  kick: ['its engines in the quarter seconds from a launch, from its side', { till: "(c.fly.state === 'run' && window.__was === 'shuts') || ((window.__was = c.fly.state), false)", eye: [-330, 30, 40], n: 9 }],
  parts: ['a fin, a gun and an engine shot off as it glides', { till: GLIDES, does: "shoot('fin 1'); __rc.on(1); shoot('engine 2'); shoot('gun 4')", eye: [-120, 240, -170], n: 12 }],
  breaks: ['breaking up', { till: GLIDES, does: 'shoot(); __rc.on(1.8)', eye: ROGUE_BESIDE, n: 12, every: 0.35 }],
  leaves: ['leaving at its last 15%, from your seat', { till: GLIDES, does: 'c.dmg.hull = 0.14 * c.dmg.hullMax', n: 12, every: 0.7 }],
  lamps: ['its lamps following you, then burning', { till: "c.arms.lines.some((l) => l.ship.of !== 'prow' && l.phase === 'hold')", eye: ROGUE_BESIDE, n: 8 }],
  'lamps-seat': ['its lamps on you, from your seat', { till: "c.arms.lines.some((l) => l.ship.of !== 'prow' && l.phase === 'hold')", n: 8 }],
  nose: ['its point parting for the lightning, from close by', { till: 'c.arms.parts', eye: [-110, 40, -190], on: [0, 0, -90], n: 12 }],
  lightning: ['its lightning, thread then bolt, from your seat and from beside', { ...ROGUE_ACROSS, starts: [['lightning', 0]], till: `${THREAD_LAID} && c.arms.lines[0].t < 0.35`, n: 8, every: 0.1 }],
  thread: ['the thread of its lightning feeling its way to you, from your seat and from beside', { ...ROGUE_ACROSS, starts: [['lightning', 0]], till: 'c.arms.lines.length > 0', n: 8 }],
  shock: ['the shock on your ship', { eye: [6, 5, 16], at: 'you', fov: 50, both: true, hurts: true, starts: [['lightning', 0]], till: 'sim.shocks.length > 0', n: 8, every: 0.2 }],
  thorns: ['the Bloom thorns: the row that warns, then the thorns', { ...ROGUE_ACROSS, eye: [-170, 130, -260], on: [0, 0, -262], starts: [['thorns', 0]], till: 'c.arms.row.fill > 0.3', n: 10 }],
  spit: ['the Bloom spit: the muzzle filling, then the stream', { ...ROGUE_ACROSS, starts: [['spit', 0]], till: 'c.arms.guns.some((g) => g.lit > 0.4)', n: 8, every: 0.2 }],
  'spit-pass': ['its spit as you go past it at boost, from your seat', { ...ROGUE_ACROSS, both: false, eye: null, starts: [['spit', 0]], flies: 150, till: 'c.arms.guns.some((g) => g.lit > 0.4)', n: 16, every: 0.15 }],
  'rocket-burst': ['its two great rockets ending far off, in their bursts', { ...ROGUE_ACROSS, starts: [['rockets', 0]], till: `(() => { let far = false; sim.ordnance.forEachActive((o) => { far ||= !!o.clearOf?.rogue && o.kind === 'missile' && o.pos.distanceTo(c.flight.position) > 260; }); return far; })()`, does: "sim.ordnance.forEachActive((o) => { if (o.clearOf?.rogue) o.life = 0.01; })", n: 8, every: 0.1 }],
  great: ['the great shot: its lane, then the slug down it', { ...ROGUE_ACROSS, starts: [['great', 0]], till: 'c.arms.lines.length > 0 && c.arms.lines[0].t < 0.6', n: 12 }],
  'great-fires': ['the great shot as it leaves', { ...ROGUE_ACROSS, starts: [['great', 0]], till: "c.arms.lines.length > 0 && c.arms.lines[0].phase === 'hold' && c.arms.lines[0].t < 0.04", n: 8, every: 1 / 30 }],
  volley: ['the volley: its four lanes, then two shells from each gun', { ...ROGUE_ACROSS, starts: [['volley', 0]], till: 'c.arms.lines.length > 0 && c.arms.lines[0].t < 1.1', n: 10 }],
  'volley-fires': ['the volley as it is fired, its guns swinging over', { ...ROGUE_ACROSS, starts: [['volley', 0]], till: 'c.arms.lines.length > 0 && c.arms.lines[0].t < 0.06', n: 12, every: 0.06 }],
  rockets: ['the two great rockets: both muzzles light, then they part and come round', { ...ROGUE_ACROSS, starts: [['rockets', 0]], till: 'c.arms.guns.some((g) => g.lit > 0.3)', n: 14 }],
  charge: ['its charge: its peaks light as it shuts, the lines, then the two beams', { ...ROGUE_ACROSS, eye: [-330, 110, -190], on: [0, 0, -170], starts: [['charge', 0]], till: "c.fly.charging && c.fly.state === 'shuts'", n: 18 }],
  'charge-near': ['its peaks lighting as it shuts, close by', { eye: [-60, 70, -190], on: [0, 10, -60], fov: 50, hurts: true, starts: [['charge', 0]], till: "c.fly.charging && c.fly.state === 'shuts'", n: 14 }],
  'charge-lightning': ['its charge with its lightning', { ...ROGUE_ACROSS, eye: [-330, 110, -190], on: [0, 0, -170], starts: [['lightning', 0], ['charge', 1]], till: "c.fly.charging && c.fly.state === 'shuts'", n: 16 }],
  navies: ['lamps, volley and thorns together', { ...ROGUE_ACROSS, starts: [['lamps', 0], ['volley', 0.4], ['thorns', 0.8]], till: 'c.arms.lines.length > 3', n: 14 }],
  missile: ['a lamp burning a missile of yours', { ...ROGUE_ACROSS, starts: [], does: ROGUE_MISSILE, n: 8, every: 0.08 }],
  'lamps-thorns': ['its lamps and thorns together', { ...ROGUE_ACROSS, eye: [-170, 130, -260], on: [0, 0, -262], starts: [['lamps', 0], ['thorns', 1]], till: 'c.arms.row.fill > 0.3 && c.arms.lines.length > 0', n: 10 }],
  'lightning-spit': ['its lightning and spit together', { ...ROGUE_ACROSS, starts: [['lightning', 0], ['spit', 2.1]], till: `${THREAD_LAID} && c.arms.lines[0].t < 0.5`, n: 10, every: 0.2 }],
};

const HIVE_AROUND = (tag) => [
  ...HIVE_VIEW(`${tag}-starboard-far`, [900, 180, -120], [0, 0, 0]),
  ...HIVE_VIEW(`${tag}-port-far`, [-900, 180, -120], [0, 0, 0]),
  ...HIVE_VIEW(`${tag}-near-flank`, [330, 60, -150], [140, -10, 0]),
  ...HIVE_VIEW(`${tag}-bow`, [150, 40, -700], [0, -20, -300]),
  ...HIVE_VIEW(`${tag}-below`, [220, -600, 120], [0, -40, 0]),
  ...HIVE_VIEW(`${tag}-stern`, [200, 140, 760], [0, -10, 380]),
  ...HIVE_VIEW(`${tag}-top-near`, [120, 300, -80], [0, 70, 120]),
  // Its parts, known by their shapes: the sacs from 300 off, then each kind closer.
  ...HIVE_VIEW(`${tag}-sacs-300`, [470, -50, -100], [170, -66, -40]),
  ...HIVE_VIEW(`${tag}-sac`, [250, -45, -120], [170, -66, -70]),
  ...HIVE_VIEW(`${tag}-gland`, [200, 165, -60], [96, 85, 0]),
  ...HIVE_VIEW(`${tag}-knot`, [50, 240, -300], [0, 160, -230]),
  ...HIVE_VIEW(`${tag}-spitter`, [110, 225, -380], [33, 165, -300]),
];

const HIVE_SHOTS = [
  ...HIVE_RAID('belt'),
  ...HIVE_AROUND('rest'),
  HIVE_BREAK(`p.role === 'emitter' && p.mount.shields === 1`, 0.3, false), // the alarm: battle stations, a membrane gone
  ...HIVE_VIEW('stations-veil', [700, 200, -350], [0, 0, 0], true),
  HIVE_BREAK(`p.role === 'firenode' && p.mount.section === 1`, 0.5, false),
  HIVE_BREAK(`p.role === 'bay' && p.mount.section === 1 && p.mount.offset.z < 0`, 3, false),
  ...HIVE_VIEW('root-bare', [300, 20, -160], [167, -30, -70]),
  HIVE_BREAK(`p.role === 'root' || (p.role === 'bay' && p.mount.section === 1)`, 9),
  ...HIVE_VIEW('dead-mid-starboard', [800, 160, -200], [0, 0, 0]),
  ...HIVE_VIEW('dead-mid-below', [200, -560, 60], [0, -40, 0]),
  HIVE_BREAK(`(p.role === 'emitter' && p.mount.shields === 0) || (p.role === 'firenode' && p.mount.section === 0)`, 0.3, false),
  HIVE_BREAK(`p.role === 'bay' && p.mount.section === 0`, 9),
  ...HIVE_VIEW('dead-fore', [800, 160, -200], [0, 0, 0]),
  HIVE_BREAK(`(p.role === 'emitter' && p.mount.shields === 2) || (p.role === 'firenode' && p.mount.section === 2)`, 0.3, false),
  HIVE_BREAK(`p.role === 'bay' && p.mount.section === 2`, 1.5),
  ...HIVE_VIEW('finisher-maw', [90, 30, -600], [0, -30, -320]),
  ...HIVE_VIEW('finisher-throat', [0, -20, -420], [0, -30, -266]),
  ...HIVE_VIEW('finisher-far', [900, 180, -500], [0, -20, -200]),
  QUALITY('low'),
  ...HIVE_VIEW('low-crippled', [800, 160, -200], [0, 0, 0]),
  QUALITY('high'),
  ...HIVE_RAID('nebula'),
  ...HIVE_VIEW('nebula-starboard', [700, 150, -250], [0, 0, 0]),
  ...HIVE_VIEW('nebula-near', [330, 60, -150], [140, -10, 0]),
  ...HIVE_RAID('ringed'),
  ...HIVE_VIEW('ringed-starboard', [700, 150, -250], [0, 0, 0]),
  QUALITY('low'),
  ...HIVE_VIEW('low-ringed', [700, 150, -250], [0, 0, 0]),
  ...HIVE_VIEW('low-near', [330, 60, -150], [140, -10, 0]),
  QUALITY('high'),
  ...HIVE_RAID('belt'),
  { call: `(() => { // finished: the heart struck down its throat, and two seconds of its break-up
    const sim = starwake.sim;
    sim.skipWave(); starwake.advance(2);
    const cap = sim.capitals[0], to = sim.finisher.parts[0].flight.position, V = to.constructor;
    const from = new V(0, -30, -360).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
    sim.player.flight.position.copy(from);
    sim.projectiles.spawn({ pos: from.clone(), vel: to.clone().sub(from).setLength(400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    starwake.advance(0.6);
    window.__ark = cap;
    return cap.breakup ? 'breaking up' : 'FAIL: not breaking up';
  })()` },
  ...HIVE_VIEW('breakup', [800, 200, -300], [0, 0, 0]),
  { call: 'starwake.advance(6) ?? "on"' },
  ...HIVE_VIEW('breakup-later', [800, 200, -300], [0, 0, 0]),
];

/** The three capitals side by side: each brought whole into an open sector, seen from the same places. */
const COMPARE = (environment) => ['hiveark', 'meridian', 'bastion'].flatMap((design) => [
  { call: JUMP(8, JSON.stringify({ planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor(environment, 4242) }), '!starwake.sim.home') },
  { call: `(() => {
    const sim = starwake.sim, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
    sim.invincible = true; sim.killAllEnemies(); delete window.__ark;
    if (!sim.warpCapital(new V(0, 0, 0), new Q(), '${design}', { side: '${design === 'meridian' ? 'compact' : design === 'bastion' ? 'hegemony' : 'bloom'}', parts: true, arrived: true })) return 'FAIL: no capital';
    starwake.advance(3);
    return '${design}';
  })()` },
  ...[['900', [900, 180, -120], [0, 0, 0]], ['700', [700, 150, -250], [0, 0, 0]], ['near', [330, 60, -150], [140, -10, 0]], ['bow', [150, 40, -700], [0, -20, -380]]]
    .flatMap(([from, eye, at]) => HIVE_VIEW(`${environment}-${from}-${design}`, eye, at)),
]);
/** The kinds shown flying: the two hinged and belled, and two of the first build's beside them. */
const BROOD_SHOWN = ['mimic', 'jelly', 'skimmer', 'needlefin'];
/** `members` made of `kinds`, each at `xp` food, named apart and picked, one look each. */
const BROOD_OF = `(members, kinds, xp) => kinds.map((kind, i) => ({ ...members[0], id: 'brood' + (i + 1), kind, name: ['Thresh', 'Sisk', 'Vael', 'Mott', 'Quill'][i],
  look: 1000 + i * 77, xp, picked: i < 4, regrow: i === 4 ? 2 : 0, fell: false, fallen: i === 4 ? 1 : 0 }))`;
/** A Bloom pilot of the top rank with credits, a brood of five (one of each kind, one regrowing) to read and buy for. */
const BROOD_PICKED = `(() => {
  const p = starwake.progress;
  p.standing = { ...p.standing, bloom: { points: 400 } };
  p.credits = 20000;
  p.brood = (${BROOD_OF})([{ temperament: 'ravenous', kills: 12, sectors: 4 }], [...${JSON.stringify(BROOD_SHOWN)}, 'veilwing'], 4);
  return 'ranked';
})()`;
/** The run's creatures (and those it entered the sector with) as the four shown, at `xp` food (0, 4 or 12). */
const BROOD_FED = (xp) => `(() => {
  const run = starwake.run;
  for (const brood of [run.brood, run.entry?.brood]) {
    if (!brood) continue;
    brood.members = (${BROOD_OF})(brood.members, ${JSON.stringify(BROOD_SHOWN)}, ${xp});
    brood.slots = 4;
  }
  return 'fed ${xp}';
})()`;
/** A seed pod hung ahead of your nose. */
const BROOD_SEED = (ahead) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  for (const e of sim.enemies) e.alive = false;
  const at = new V(3, 0, -${ahead}).applyQuaternion(f.quaternion).add(f.position);
  f.velocity.set(0, 0, 0);
  const pod = sim.addPickup('seed', at, new V(), false, 'mimic');
  starwake.advance(1 / 30);
  return pod ? 'seed' : 'FAIL: no room';
})()`;
/** The spore call, carried and used. */
const BROOD_SPORES = `(() => {
  const sim = starwake.sim;
  for (const e of sim.enemies) e.alive = false;
  sim.player.consumables = [{ id: 'beacon', count: 1 }];
  sim.player.pick = 0;
  starwake.advance(1 / 30);
  return 'carried';
})()`;
/** Shop categories opened until the Seeds are on the page. */
const SEEDS_SHOWN = `(() => {
  for (const b of document.querySelectorAll('.shop-cat')) {
    document.querySelector('.shop-cat[data-cat="' + b.dataset.cat + '"]').click();
    const h = [...document.querySelectorAll('h3, h4')].find((x) => x.textContent === 'Seeds');
    if (h) { h.scrollIntoView(); return 'seeds in ' + b.dataset.cat; }
  }
  return 'FAIL: no seeds';
})()`;
/**
 * The brood set beside your nose, everything still: `near` it close by (else at a wingman's distance), with `foes` an
 * enemy creature of each of their kinds, at 'far' beyond them or 'beside' each of yours, and a navy's dart beyond them
 * all (what a mimic opens for); `yaw` how far they are turned from your heading (radians; near π they face you).
 */
const BROOD_POSE = (foes, near = false, yaw = 0.5) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion), up = new V(0, 1, 0).applyQuaternion(f.quaternion);
  const at = (x, y, z) => f.position.clone().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(fwd, z);
  const spin = (x, y, z, a) => new f.quaternion.constructor().setFromAxisAngle(new V(x, y, z), a);
  const turned = f.quaternion.clone().multiply(spin(0, 1, 0, ${yaw})).multiply(spin(1, 0, 0, -0.5)); // yawed and nosed down
  f.velocity.set(0, 0, 0);
  const near = ${near}, foes = '${foes || ''}';
  const spots = near ? [[-11, 1, 7], [11, 1, 7], [-5, 6, 13], [5, 6, 13]] : [[-16, 1, 11], [16, 1, 11], [-6, 5, 25], [6, 5, 25]];
  for (const e of sim.enemies) e.alive = false; // a mimic lies shut with none near
  const pose = sim.wing.filter((w) => w.brood).map((w, i) => [w, at(...spots[i])]);
  if (foes) ['skimmer', 'veilwing', 'needlefin'].forEach((role, i) => {
    const p = foes === 'beside' ? at(...(near ? [[-10, 5, 7], [10, 5, 7], [6, 7, 12]] : [[-13, 7, 8], [13, 7, 8], [6, 8, 20]])[i]) : at((i - 1) * 17, 12, 36);
    const e = sim.spawnEnemy(role, p); if (e) { e.arrival = 0; pose.push([e, p]); }
  });
  if (foes) { const e = sim.spawnEnemy('dart', at(0, 14, 90)); if (e) { e.arrival = 0; e.side = 'compact'; pose.push([e, at(0, 14, 90)]); } }
  window.__brood = { pose, you: f.position.clone(), facing: f.quaternion.clone(), turned };
  return 'posed ' + sim.wing.filter((w) => w.brood).map((w) => w.brood.stage).join(' ');
})()`;
/** The pose held for `steps` of `dt` (s), as they are drawn: creatures turned a little, so their wings show. */
const BROOD_HOLD = (steps = 6, dt = 1 / 12) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, { pose, you, facing, turned } = window.__brood;
  for (let k = 0; k < ${steps}; k++) {
    for (const [s, p] of pose) { s.flight.position.copy(p); s.flight.quaternion.copy(turned); s.flight.velocity.set(0, 0, 0); }
    f.position.copy(you); f.quaternion.copy(facing); f.velocity.set(0, 0, 0);
    starwake.advance(${dt});
  }
  return 'held';
})()`;
const STAGE_OF = { 0: 'hatchling', 4: 'grown', 12: 'elder' };
const BROOD_SKIES = [['dark', seedFor('belt', 4248)], ['bright', seedFor('nebula', 4285)]];
/** A heavy shot on the first creature, and the step it takes to fall. */
const BROOD_FELL = `(() => {
  const sim = starwake.sim, w = sim.wing.find((x) => x.brood);
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage: 1e6, owner: 'enemy', side: 'rogue', life: 1, radius: 5 });
  starwake.advance(1 / 3);
  return w.alive ? 'FAIL: still alive' : 'fallen';
})()`;
/** The first creature says it feeds, as a kill of its own would have it. */
const BROOD_EATS = `(() => {
  const sim = starwake.sim, w = sim.wing.find((x) => x.brood);
  const ahead = new w.flight.position.constructor(0, 0, -160).applyQuaternion(sim.player.flight.quaternion);
  const e = sim.spawnEnemy('dart', w.flight.position.clone().add(ahead)); // far enough that its blast does not hide the swallow
  e.flight.velocity.set(0, 0, 0);
  e.dmg.hull = 0.01; e.dmg.shield = 0;
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e6, owner: 'wing', side: 'bloom', source: w.id, life: 1, radius: 5 });
  starwake.advance(1 / 3);
  return 'fed';
})()`;

/**
 * The main batteries (see docs/superpowers/specs/2026-12-23-main-batteries-design.md): the two capitals, armed, broadside
 * 900 apart in an empty field (the Meridian to port, the Bastion to starboard), each from near its fore battery and from
 * far off: at rest, swinging out, laid, a broadside frame by frame through its recoil, and a fore section fallen.
 */
const PAIR = (design, { foe = true } = {}) => ({ call: `(() => {
  const sim = starwake.sim, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
  sim.invincible = true;
  sim.killAllEnemies();
  for (const c of sim.capitals) c.alive = false;
  sim.capitals.length = 0;
  starwake.advance(1 / 60);
  const warp = (d) => sim.warpCapital(new V(d === 'meridian' ? -450 : 450, 0, -900), new Q(), d, { side: d === 'meridian' ? 'compact' : 'hegemony', hull: 1, arrived: true });
  if (!warp('${design}')) return 'FAIL: no capital';
  if (${foe} && !warp('${design}' === 'meridian' ? 'bastion' : 'meridian')) return 'FAIL: no foe';
  for (const c of sim.capitals) c.guns.reload = 60;
  return 'ok';
})()` });
/** Where each design is looked at from (its own frame, its foe on +x for the Meridian, −x for the Bastion). */
const BATTERY_VIEWS = {
  meridian: { near: [[62, 130, -385], [8, 56, -325]], far: [[330, 270, -560], [0, 30, -150]], across: [[-340, 300, -620], [300, 0, -100]], raise: [[-190, 190, -400], [0, 110, -60]], above: [[520, 60, -760], [60, 260, -100]] },
  bastion: { near: [[-75, 195, -285], [-8, 112, -205]], far: [[-390, 330, -560], [0, 40, -130]], across: [[340, 340, -620], [-300, 0, -100]], raise: [[60, 190, -480], [-20, 130, -200]], above: [[-520, 60, -760], [-60, 260, -100]] },
};
/** `frames` frames of a sixtieth (none but the last drawn: only where things then stand is looked at), your ship pinned at `view` of the first capital and looking along it. */
const WATCH = (design, view, frames = 1) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = sim.capitals[0], [eye, at] = ${JSON.stringify(BATTERY_VIEWS[design][view])}, { render } = sw.gfx;
  sw.gfx.render = () => {};
  for (let k = 0; k < ${frames}; k++) {
    for (const e of sim.enemies) e.alive = false; // no fighters, and no aim lines, across the picture
    const local = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
    f.position.copy(local(eye));
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, local(at), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
    // Your own ship out of the picture: it flies between the camera and what is looked at.
    sw.gfx.scene.traverse((o) => { if (o.isObject3D && !o.__hid && o.position.distanceToSquared(f.position) < 1e-6 && o !== sw.gfx.camera) { o.__hid = true; Object.defineProperty(o, 'visible', { get: () => false, set() {} }); } });
  }
  sw.gfx.render = render;
  sw.advance(1 / 60);
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'ok';
})()` });
/** The first capital's broadside away. */
const FIRED = { call: `(() => { const c = starwake.sim.capitals[0]; for (let i = 0; i < 240 && !c.volley?.fired; i++) starwake.advance(1 / 60); return c.volley?.fired ? 'ok' : 'FAIL: did not fire'; })()` };
/** Its guns loaded `lead` seconds from now, and the fight watched until they fire. */
const VOLLEY = (design, view, lead = 2.5) => [
  { call: `(() => { starwake.sim.capitals[0].guns.reload = ${lead}; return 'ok'; })()` },
  WATCH(design, view, Math.round(lead * 60) - 6),
  FIRED,
];
const BATTERY_SHOTS = (design, sky, quality = 'high') => {
  const tag = `${design}-${sky}${quality === 'low' ? '-low' : ''}`, full = quality === 'high';
  const shot = (name) => ({ shot: `${tag}-${name}` });
  return [
    { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: SKIES[sky] }), `!starwake.sim.home`) },
    { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
    PAIR(design, { foe: false }),
    WATCH(design, 'near', 30), shot('1-rest-near'),
    ...(full ? [WATCH(design, 'far', 2), shot('2-rest-far')] : []),
    PAIR(design),
    WATCH(design, 'near', 270), ...(full ? [shot('3-swinging-near'), WATCH(design, 'far', 2), shot('4-swinging-far')] : []),
    WATCH(design, 'near', 600), shot('5-laid-near'),
    ...VOLLEY(design, 'near'),
    ...(full
      ? [['a', 2], ['b', 5], ['c', 12], ['d', 24], ['e', 45]].flatMap(([k, frames]) => [WATCH(design, 'near', frames), shot(`6${k}-firing`)])
      : [WATCH(design, 'near', 7), shot('6b-firing')]),
    ...(full ? [...VOLLEY(design, 'far'), WATCH(design, 'far', 12), shot('7-firing-far'), ...VOLLEY(design, 'across'), WATCH(design, 'across', 45), shot('7b-shells-across')] : []),
    ...(full ? [{ call: `(() => { starwake.sim.capitals[0].fallen.add(0); starwake.sim.capitals[0].guns.reload = 60; return 'ok'; })()` }, WATCH(design, 'near', 240), shot('8-dead-near')] : []),
  ];
};

/** The Bastion's guns after a rival `up` degrees over its deck: laid between shots, then its lanes lit. */
const RAISED = (up, design = 'bastion') => [
  PAIR(design),
  { call: `(() => {
    const [b, foe] = starwake.sim.capitals, a = ${up} * Math.PI / 180;
    foe.flight.position.copy(b.flight.position).add({ x: ${design === 'bastion' ? -900 : 900} * Math.cos(a), y: 900 * Math.sin(a), z: 0 });
    return 'ok';
  })()` },
  WATCH(design, 'raise', 780), { shot: `${up}-1-laid` },
  { call: `(() => { starwake.sim.capitals[0].guns.reload = 2; return 'ok'; })()` },
  WATCH(design, 'raise', 66), { shot: `${up}-2-lanes` },
  WATCH(design, 'above', 2), { shot: `${up}-3-lanes-far` },
];

/**
 * The small guns that turn (living capitals PR 2): your capital of `design` in a squadron sector, seen near its fore
 * mounts and from the usual distance, at rest, as a dart is carried round in reach (tracking and firing, frame by
 * frame), at stations (its beacons), and its main batteries swinging to a dart far off.
 * `sky` 'dark' is a belt's; 'bright' a star corona's, seen with the star behind the ship.
 */
const GUN_VIEWS = {
  meridian: { near: [[108, 66, -360], [68, 38, -335]], usual: [[430, 130, -200], [0, 0, -100]], main: [[75, 135, -390], [0, 52, -312]], dart: [230, 110, -300] },
  bastion: { near: [[-112, 86, -208], [-80, 67, -181]], usual: [[-470, 170, -150], [0, 20, -60]], main: [[-90, 210, -300], [-8, 118, -205]], dart: [-230, 110, -90] },
};
GUN_VIEWS.meridian.far = [[430, 330, 1000], [430, 0, 0]];
const GUN_SKY = seedFor('belt', 4248); // its star is big and near: behind the ship, a truly bright sky; behind the camera, a dark one
const GUN_SECTOR = (design, sky) => [
  { call: JUMP(9, JSON.stringify({
    territory: fillTerritory('yours', 'compact', 'hegemony'), mix: { kind: 'squadron', role: 'defence', wing: 1, capital: design },
    planet: false, twist: null, battle: null, sectorSeed: GUN_SKY,
  }), `Boolean(starwake.sim.home)`) },
  { call: `(() => {
    const sw = starwake, sim = sw.sim, f = sim.player.flight, home = f.position.clone().set(0, 500, 900);
    sim.invincible = true;
    for (let i = 0; i < 400 && !(i > 40 && sim.phase !== 'wave'); i++) { sim.killAllEnemies(); f.position.copy(home); f.velocity.set(0, 0, 0); sw.advance(0.5); } // its waves cleared, your ship held off it, so it never lands
    sim.killAllEnemies();
    sw.__dart = null;
    return sim.phase !== 'wave' ? 'ok' : 'FAIL: waves still coming';
  })()` },
];
/**
 * `frames` frames with the camera at `view` of your capital (or of the first capital, `pick`): with a `dart` (a point in
 * the ship's frame, held still unless it swings `sweep` rad/s about the point under it) kept alive there, else none. The
 * ship is turned for the picture so that the star is behind what the camera looks at (`bright`) or behind the camera.
 */
const GUN_WATCH = (design, sky, view, { frames = 1, dart = null, sweep = 0, pick = 'sim.home.cap', low = false } = {}) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const cap = ${pick}, [eye, at] = ${JSON.stringify(GUN_VIEWS[design][view])}, dart = ${JSON.stringify(dart)};
  const local = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  const toStar = new V(...sim.plan.star.pos).sub(cap.flight.position).normalize();
  const turn = cap.flight.quaternion.clone().setFromUnitVectors(new V(...at).sub(new V(...eye)).normalize(), '${sky}' === 'bright' ? toStar : toStar.multiplyScalar(-1));
  for (let k = 0; k < ${frames}; k++) {
    if (sim.home) cap.flight.quaternion.copy(turn);
    for (const e of sim.enemies) if (e !== sw.__dart && !e.mount) e.alive = false;
    for (const w of sim.wing) w.alive = false;
    if (dart) {
      if (!sw.__dart?.alive) { sw.__dart = sim.spawnEnemy('dart', local(dart), undefined, 5, { side: 'hegemony' }); sw.__swing = 0; }
      const d = sw.__dart;
      sw.__swing += ${sweep} / 60;
      d.arrival = 0; d.dmg.hull = d.dmg.hullMax; d.flight.velocity.set(0, 0, 0);
      d.flight.position.copy(local([dart[0] * Math.cos(sw.__swing), dart[1], dart[2] + Math.abs(dart[0]) * Math.sin(sw.__swing)]));
    } else if (sw.__dart) { sw.__dart.alive = false; sw.__dart = null; }
    const lookAt = local(at), from = local(eye);
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(from, lookAt, new V(0, 1, 0).applyQuaternion(cap.flight.quaternion)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
    sw.gfx.scene.traverse((o) => { if (o.isObject3D && !o.__hid && o.position.distanceToSquared(f.position) < 1e-6 && o !== sw.gfx.camera) { o.__hid = true; Object.defineProperty(o, 'visible', { get: () => false, set() {} }); } });
  }
  sw.advance(1 / 60);
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return 'ok';
})()` });
const GUN_SHOTS = (design, sky, quality = 'high') => {
  const full = quality === 'high', tag = `${design}-${sky}${full ? '' : '-low'}`, dart = GUN_VIEWS[design].dart;
  const shot = (name) => ({ shot: `${tag}-${name}` });
  const W = (view, o) => GUN_WATCH(design, sky, view, o);
  return [
    ...GUN_SECTOR(design, sky),
    { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
    W('near', { frames: 400 }), shot('1-rest-near'),
    ...(full ? [W('usual', { frames: 2 }), shot('2-rest-usual')] : []),
    W('near', { frames: 8, dart, sweep: 0.5 }), shot('3a-turning'),
    W('near', { frames: 60, dart, sweep: 0.5 }), shot('3b-firing'),
    ...(full ? [W('near', { frames: 4, dart, sweep: 0.5 }), shot('3c-firing'), W('near', { frames: 90, dart, sweep: 0.5 }), shot('3d-tracking'), W('near', { frames: 240, dart, sweep: 0.5 }), shot('3e-tracking')] : []),
    W('usual', { frames: 60, dart, sweep: 0.5 }), shot('4-stations-usual'),
    ...(full ? [
      W('main', { frames: 1200 }), shot('6a-idle-rest'),
      W('main', { frames: 180, dart: [design === 'bastion' ? -1200 : 1200, 150, -300] }), shot('6b-idle-swinging'),
      W('main', { frames: 900, dart: [design === 'bastion' ? -1200 : 1200, 150, -300] }), shot('6c-idle-laid'),
      W('usual', { frames: 2, dart: [design === 'bastion' ? -1200 : 1200, 150, -300] }), shot('6d-idle-usual'),
    ] : []),
  ];
};
/** A capital of \`design\` carrying its parts: its turrets' beacons, then its fore section fallen, its guns hung and dark. */
const GUN_PARTS = (design) => [
  { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: GUN_SKY }), `!starwake.sim.home`) },
  { call: `starwake.gfx.setQuality('high') ?? 'ok'` },
  { call: `(() => {
    const sim = starwake.sim, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
    sim.invincible = true;
    sim.killAllEnemies();
    for (const c of sim.capitals) c.alive = false;
    sim.capitals.length = 0;
    starwake.advance(1 / 60);
    return sim.warpCapital(new V(0, 0, -900), new Q(), '${design}', { side: 'hegemony', parts: true, arrived: true }) ? 'ok' : 'FAIL: no capital';
  })()` },
  GUN_WATCH(design, 'dark', 'near', { frames: 420, pick: 'sim.capitals[0]' }), { shot: `${design}-parts-1-near` },
  GUN_WATCH(design, 'dark', 'usual', { frames: 4, pick: 'sim.capitals[0]' }), { shot: `${design}-parts-2-usual` },
  { call: BREAK_SECTION(0, ['emitter', 'terracegun', 'coolant', 'firenode', 'bay']) },
  GUN_WATCH(design, 'dark', 'near', { frames: 420, pick: 'sim.capitals[0]' }),
  { call: `starwake.sim.capitals[0].fallen.has(0) ? 'ok' : 'FAIL: the section stands'` },
  { shot: `${design}-parts-3-dead-near` },
];
/** Turn the two capitals of PAIR, as one, so the far view looks at them with the star behind them (\`bright\`) or behind it. */
const TURN_PAIR = (sky) => `(() => {
  const sim = starwake.sim, [a, b] = sim.capitals, V = a.flight.position.constructor;
  const [eye, at] = ${JSON.stringify(GUN_VIEWS.meridian.far)};
  const mid = a.flight.position.clone().add(b.flight.position).multiplyScalar(0.5);
  const toStar = new V(...sim.plan.star.pos).sub(mid).normalize();
  const view = new V(...at).sub(new V(...eye)).normalize().applyQuaternion(a.flight.quaternion);
  const turn = a.flight.quaternion.clone().setFromUnitVectors(view, '${sky}' === 'bright' ? toStar : toStar.multiplyScalar(-1));
  for (const c of [a, b]) {
    c.flight.position.sub(mid).applyQuaternion(turn).add(mid);
    c.flight.quaternion.premultiply(turn);
  }
  return 'ok';
})()`;
/** A broadside seen from a kilometre off: the two capitals of PAIR, seen from abeam and behind. */
const FAR_VOLLEY = (sky, quality = 'high') => [
  { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: GUN_SKY }), `!starwake.sim.home`) },
  { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
  PAIR('meridian'),
  { call: TURN_PAIR(sky) },
  GUN_WATCH('meridian', sky, 'far', { frames: 900, pick: 'sim.capitals[0]' }),
  { call: `(() => { starwake.sim.capitals[0].guns.reload = 2.5; return 'ok'; })()` },
  GUN_WATCH('meridian', sky, 'far', { frames: 144, pick: 'sim.capitals[0]' }),
  FIRED,
  ...[['a', 3], ['b', 14], ['c', 30], ['d', 50], ['e', 70]].flatMap(([k, frames]) => [GUN_WATCH('meridian', sky, 'far', { frames, pick: 'sim.capitals[0]' }), { shot: `volley-${sky}${quality === 'low' ? '-low' : ''}-${k}` }]),
];

/** A run in sector `sector` (7 where none is asked) with a usual base, its Radar station II, at the warp with an attack on it offered, by the other navy or `by`. */
const ATTACKED = (side, sector, by = null) => [
  { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
  { call: `(() => { const p = starwake.progress; p.credits = 6200; Object.assign(p.base, { last: 'raid',
    lots: { l1: { id: 'homes', level: 2 }, l2: { id: 'power', level: 1 }, l3: { id: 'workshop', level: 1 }, l4: { id: 'radar', level: 2 } }, walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: n % 2 + 1 }])),
    spots: { ...p.base.spots, i1: { id: 'generator', level: 1 }, i2: { id: 'mortar', level: 1 }, i5: { id: 'battery', level: 2 }, w2: { id: 'fieldgun', level: 1 }, w4: { id: 'beamtower', level: 1 }, w7: { id: 'fieldgun', level: 1 }, o1: { id: 'popup', level: 1 } } }); return 'ok'; })()` },
  ...launchFromDock(sector > 1 ? sector : 7), ...invincible,
  { call: `(() => starwake.anger(${by ? `'${by}'` : "starwake.run.side === 'compact' ? 'hegemony' : 'compact'"}) && starwake.warpToRoute() ? 'ok' : 'FAIL')()` }, { wait: 200 }, FRAMES(130), { wait: 1700 },
];
/** `n` frames of the game, each its step and its drawing. */
const FRAMES = (n) => ({ call: `(() => { for (let i = 0; i < ${n}; i++) starwake.advance(1 / 60); return 'ok'; })()` });
/** A shot at each of the frames `at`, named by `name` and the frame. */
const JUMP_STRIP = (name, at) => at.flatMap((frame, i) => [FRAMES(frame - (at[i - 1] ?? 0)), { shot: `${name}-${String(frame).padStart(2, '0')}` }]);
/** The sector's waves skipped until its gate is open, and your ship flown at it from near by, until it is through. */
const THROUGH_GATE = `(() => {
  const sw = starwake, sim = sw.sim;
  for (let i = 0; i < 60 && !sim.gate; i++) { sim.skipWave(); sim.killAllEnemies(); sw.advance(1); }
  if (!sim.gate) return 'FAIL: no gate';
  const f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  f.position.copy(sim.gate.pos).addScaledVector(sim.gate.normal, 150); // near enough that no rock stands in the way
  f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, sim.gate.pos, new V(0, 1, 0)));
  f.velocity.set(0, 0, -90).applyQuaternion(f.quaternion);
  sw.aim.reset(f.quaternion);
  for (let i = 0; i < 600 && sw.mode === 'playing'; i++) sw.advance(1 / 60);
  return sw.mode === 'route' ? 'ok' : 'FAIL: not through the gate';
})()`;
/** The jump out to a sector whose card `says` (a page test of its lines' texts), at `quality`: a shot at frames along it from the choice. */
const JUMP_OUT = (name, says, { quality = 'high' } = {}) => [
  { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
  { call: `(() => {
    const says = ${says};
    for (let n = 3; n < 63; n++) {
      starwake.jumpToSector(n, { planet: false, battle: null, capital: null, lastPlanet: 0 }); // so that any card may be a planet's
      starwake.advance(1 / 60);
      starwake.warpToRoute();
      const at = [...document.querySelectorAll('.route-dest')].findIndex((b) => { b.focus(); return says([...document.querySelectorAll('.route-detail .route-line')].map((li) => li.textContent)); });
      if (at < 0) continue;
      window.__card = at;
      return 'from sector ' + n;
    }
    return 'FAIL: no such card in sixty sectors';
  })()` },
  FRAMES(100), // until the cards can be chosen
  { wait: 300 }, // and the mouse has been let go
  { call: `(() => { document.querySelectorAll('.route-dest')[window.__card].click(); starwake.loop.setPaused(true); return starwake.mode === 'jump' ? 'ok' : 'FAIL: not chosen'; })()` },
  ...JUMP_STRIP(`${name}-out`, [2, 9, 16, 21, 25, 28, 32, 36, 42, 50, 62, 80]),
];

/** A Bloom incursion's territory, as a route card holds it. */
const INCURSION_SPACE = { kind: 'rival', sides: ['bloom'] };
/**
 * From sector n up, jump to the sector (with `changes` over the run) and open its route cards, until one is a Bloom
 * incursion, and show it. A Bloom pilot (`none`) is never offered one over the same sixty sectors.
 */
const ROUTE_INCURSION = (from, changes = '{}', none = false) => `(() => {
  for (let n = ${from}; n < ${from} + 60; n++) {
    starwake.jumpToSector(n, ${changes});
    starwake.warpToRoute();
    const card = document.querySelector('.route-dest[data-incursion]');
    if (card && ${none}) return 'FAIL: a Bloom pilot offered an incursion at sector ' + n;
    if (card) { card.focus(); return 'an incursion offered after sector ' + n; }
  }
  return ${none} ? 'no incursion in sixty sectors' : 'FAIL: no incursion card';
})()`;
/**
 * From sector n up, open the route cards until one of them holds the Hive-ark, and show its card (see sim/run.js
 * drawRaids); then choose it, and come out of the jump as the ark does.
 */
const ROUTE_ARK = (from) => `(() => {
  for (let n = ${from}; n < ${from} + 60; n++) {
    starwake.jumpToSector(n, { lastBattle: n, lastPlanet: n }); // neither due, so the cards are as they fall
    starwake.warpToRoute();
    for (const card of document.querySelectorAll('.route-dest[data-incursion]')) {
      card.focus();
      const says = document.querySelector('.route-detail').textContent;
      if (!says.includes('HIVE-ARK') || says.includes('NEBULA')) continue; // a nebula hides it
      window.__card = [...document.querySelectorAll('.route-dest')].indexOf(card);
      return 'the ark offered after sector ' + n;
    }
  }
  return 'FAIL: no card with the Hive-ark';
})()`;
const TAKE_ARK = `(() => {
  document.querySelectorAll('.route-dest')[window.__card].click();
  starwake.settleJump();
  return starwake.run.capital === 'hiveark' ? 'to the ark, sector ' + starwake.run.sector : 'FAIL: capital ' + starwake.run.capital;
})()`;
/** `seconds` on, your ship turned to face the ark where it is. */
const FACE_ARK = (seconds) => `(() => {
  const sw = starwake, sim = sw.sim, cap = sim.capitals[0], f = sim.player.flight, M = sw.gfx.camera.matrix.constructor;
  if (cap?.design !== 'hiveark') return 'FAIL: no Hive-ark';
  for (const dt of [${seconds}, 1 / 60, 1 / 60]) { // few frames drawn: a software GPU falls behind
    sw.advance(dt);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, cap.flight.position, f.position.clone().set(0, 1, 0)));
    sw.aim.reset(f.quaternion);
  }
  sw.advance(1 / 60);
  return Math.round(f.position.distanceTo(cap.flight.position)) + ' off';
})()`;
/**
 * Into sector n as a Bloom incursion flown with `changes` over it, under `sky`, its Bloom's waves flown in: skip to the
 * second wave (a mixed one) and give it time to close.
 */
const INCURSION_IN = (n, sky, changes) => [
  { call: JUMP(n, `{ territory: ${JSON.stringify(INCURSION_SPACE)}, sectorSeed: ${sky}, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, ...${changes} }`, 'true') },
  { call: `(() => { const sim = starwake.sim; for (let i = 0; i < 40 && sim.enemies.filter((e) => e.alive).length === 0; i++) starwake.advance(1); sim.skipWave(); for (let i = 0; i < 40 && sim.enemies.filter((e) => e.alive).length < 5; i++) starwake.advance(1); for (let i = 0; i < 4; i++) starwake.advance(1); const n = sim.enemies.filter((e) => e.alive).length; return n ? n + ' of the Bloom flying' : 'FAIL: none flying'; })()` },
];
/** A clump of the Bloom flying, set `off` ahead of your ship and a little above it, and held while the chase camera settles. */
const INCURSION_LOOK = (off, yaw = 0) => `(() => {
  const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor;
  if (${yaw}) f.quaternion.multiply(f.quaternion.clone().setFromAxisAngle(new V(0, 1, 0), ${yaw})); // to open sky
  const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion), up = new V(0, 1, 0).applyQuaternion(f.quaternion);
  const you = f.position.clone(), facing = f.quaternion.clone();
  const turned = facing.clone().multiply(new facing.constructor().setFromAxisAngle(new V(0, 1, 0), 0.7)); // yawed: their flanks show
  const spots = [[-9, 5, 0], [8, 7, 4], [-2, 10, 9], [15, 3, 12], [-16, 9, 14], [3, 2, 18], [-7, 15, 20], [11, 13, 22], [-18, 2, 26]];
  const held = sim.enemies.filter((e) => e.alive).slice(0, spots.length).map((e, i) => {
    const [x, y, z] = spots[i];
    return [e, you.clone().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(fwd, ${off} + z)];
  });
  if (!held.length) return 'FAIL: none flying';
  for (let k = 0; k < 120; k++) {
    for (const [e, p] of held) { e.arrival = 0; e.flight.position.copy(p); e.flight.quaternion.copy(turned); e.flight.velocity.set(0, 0, 0); }
    f.position.copy(you); f.quaternion.copy(facing); f.velocity.set(0, 0, 0);
    starwake.aim.reset(facing);
    starwake.advance(1 / 60);
  }
  return held.map(([e]) => e.role).join(' ');
})()`;


/** A Bloom pilot's home sector (sim/hivehome.js), the Compact attacking, in the sky of `seed`. */
const HOME_ARK = (seed) => ({ call: JUMP(9, JSON.stringify({
  territory: fillTerritory('yours', 'bloom', 'compact'), mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' },
  planet: false, twist: null, battle: null, capital: null, sectorSeed: seed,
}), `starwake.sim.home?.cap.design === 'hiveark'`) });
/**
 * Your ship put at `eye` looking at `look` (both in the ark's frame) at `speed` toward it, held `frames` frames (each of
 * them), the field cleared when `quiet`; the HUD and screen kept unless `bare`.
 */
const AT_ARK = (eye, look, { speed = 0, frames = 20, quiet = true, bare = true } = {}) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, cap = sim.home.cap;
  const world = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  for (let k = 0; k < ${frames}; k++) {
    ${quiet ? 'for (const e of sim.enemies) if (!e.friendly) e.alive = false;' : ''}
    const eye = world(${JSON.stringify(eye)}), look = world(${JSON.stringify(look)});
    f.position.copy(eye);
    f.velocity.copy(look).sub(eye).normalize().multiplyScalar(${speed});
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, look, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', ${bare} && id === 'hud' || id === 'screen' ? 'none' : '');
  return 'at the ark';
})()` });
/** Flown straight into the maw until aboard. */
const INTO_MAW = { call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, cap = sim.home.cap, maw = cap.plan.maw;
  const way = new V(...maw.open), eye = new V(...maw.center).addScaledVector(way, maw.half[2] + 60).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  const inward = way.negate().applyQuaternion(cap.flight.quaternion);
  f.position.copy(eye);
  f.quaternion.setFromUnitVectors(new V(0, 0, -1), inward);
  f.velocity.copy(inward).multiplyScalar(30);
  f.throttle = 0.2;
  sw.aim.reset(f.quaternion);
  for (let k = 0; k < 600 && sim.player.landing?.phase !== 'aboard'; k++) { for (const e of sim.enemies) if (!e.friendly) e.alive = false; sw.advance(1 / 60); }
  document.getElementById('hud')?.style.setProperty('display', '');
  document.getElementById('screen')?.style.setProperty('display', '');
  const local = f.position.clone().sub(cap.flight.position).applyQuaternion(cap.flight.quaternion.clone().invert());
  return sim.player.landing?.phase === 'aboard' ? 'aboard' : 'FAIL: ' + sim.player.landing?.phase + ' at ' + local.toArray().map(Math.round) + ', speed ' + Math.round(f.velocity.length()) + ', alive ' + sim.player.alive + ', phase ' + sim.phase;
})()` };
/** Its cover at work: a dart held off its flank among the spitters, seen from a little way out. */
const ARK_FIRES = `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, cap = sim.home.cap;
  const world = (x, y, z) => new V(x, y, z).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  for (const e of sim.enemies) if (!e.friendly) e.alive = false;
  const dart = sim.spawnEnemy('dart', world(230, 110, -160), undefined, 5, { side: 'compact' });
  for (let k = 0; k < 140; k++) {
    if (dart) { dart.arrival = 0; dart.dmg.hull = dart.dmg.hullMax; dart.dmg.shield = dart.dmg.shieldMax; dart.flight.velocity.set(0, 0, 0); dart.flight.position.copy(world(230, 110, -160)); }
    const eye = world(330, 120, -300), look = world(90, 40, -140);
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(eye, look, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
  return dart ? 'firing' : 'FAIL: no dart';
})()`;
const ARK_HOME_SHOTS = [['dark', seedFor('belt', 4248)], ['bright', seedFor('belt', 4242)]].flatMap(([sky, seed]) => ['high', 'low'].flatMap((quality) => [
  { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
  HOME_ARK(seed), { call: `(() => { starwake.sim.invincible = true; starwake.advance(1.5); return starwake.sim.enemies.filter((e) => e.keeps).length + ' skimmers'; })()` },
  { shot: `${sky}-${quality}-1-arrival` }, // as the sector opens, at the distance it lies
  AT_ARK([620, 200, -520], [0, -20, -60]), { shot: `${sky}-${quality}-2-flank` },
  AT_ARK([60, 0, -540], [0, -30, -295], { speed: 30, frames: 4, bare: false }), { shot: `${sky}-${quality}-3-approach` },
  AT_ARK([250, 60, -260], [100, 40, -160], { frames: 40 }), { shot: `${sky}-${quality}-4-near` },
  INTO_MAW, { wait: 500 }, { shot: `${sky}-${quality}-5-aboard` },
  { call: `(() => { document.querySelector('#landing-bay .dock-launch').click(); for (let k = 0; k < 75; k++) starwake.advance(1 / 60); return starwake.sim.player.landing?.phase ?? 'out'; })()` },
  { shot: `${sky}-${quality}-6-launch` },
  { call: ARK_FIRES }, { shot: `${sky}-${quality}-7-fire` },
]));
/** Page code: the first of your brood out with you shot down, by an enemy's round. */
const BROOD_FALLS = `(() => {
  const sim = starwake.sim, w = sim.wing.find((s) => s.alive && s.brood);
  if (!w) return 'FAIL: no brood out';
  const V = w.flight.position.constructor, by = sim.spawnEnemy('dart', w.flight.position.clone().add(new V(900, 0, 0)), undefined, 5, { side: 'compact' });
  w.dmg.shield = 0;
  w.dmg.hull = 1;
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage: 3, owner: 'enemy', life: 1, radius: 0.6, source: by.id, side: by.side });
  starwake.advance(0.1);
  return sim.brood.fell.length === 1 ? w.callsign + ' fell' : 'FAIL: ' + sim.brood.fell.length + ' fell';
})()`;
/** The creature bought back, `off` from it, on its way out of the maw. */
const REGROWN_LOOK = (off) => BOUGHT_LOOK(off, false, 'sim.wing.filter((s) => s.alive && s.brood).at(-1)');
/** Regrow in the maw's panel (bayorders.js SOLD.maw): each word it has, then the creature leaving, over a dark and a bright sky. */
const ARK_REGROW_SHOTS = [['dark', seedFor('belt', 4248)], ['bright', seedFor('belt', 4242)]].flatMap(([sky, seed]) => {
  const home = [{ call: BROOD_FED(4) }, HOME_ARK(seed), { call: `(() => { starwake.sim.invincible = true; starwake.advance(3); return starwake.sim.phase; })()` }];
  return [
    PURSE('bloom', 60, 6000), ...home, INTO_MAW, { wait: 500 }, { shot: `${sky}-1-none-fallen` },
    ...home, { call: BROOD_FALLS }, INTO_MAW, { wait: 500 }, { shot: `${sky}-2-one-fallen` },
    PRESS('regrow'), QUIET(0.3), { shot: `${sky}-3-sold` },
    QUIET(2.5), { shot: `${sky}-4-past-you` }, QUIET(0.3), { shot: `${sky}-5-to-the-teeth` },
    PRESS('launch'), QUIET(3), { call: REGROWN_LOOK(16) }, { shot: `${sky}-6-flying` },
    PURSE('bloom', 60, 40), ...home, { call: BROOD_FALLS }, INTO_MAW, { wait: 500 }, { shot: `${sky}-7-short` },
  ];
});
/**
 * A Bloom pilot's own ground: down from their home sector to its surface leg, a landing force of `attacker`'s on it.
 * Then looks at it: `at` and `eye` page expressions over its `sim` and first landing's ships, the pilot held high and
 * out of the picture and nothing cleared away (LOOK clears the fliers), stepped a frame at a time.
 */
const HOME_GROUND = (n, attacker) => [
  { call: JUMP(n, JSON.stringify({ territory: fillTerritory('yours', 'bloom', attacker), mix: { kind: 'squadron', role: 'defence', wing: 0 }, planet: true, twist: null, capital: null, battle: null, sectorSeed: seedFor('belt', 4242) }), 'true') },
  { key: 'KeyL', until: 'Boolean(starwake.sim.landing)', max: 2 },
];
const FIND = "const of = (role) => sim.enemies.find((e) => e.alive && e.role === role), ship = of('dropship'), burner = of('burner'), gun = of('flak'), p = (e, x, y, z) => ({ x: e.flight.position.x + x, y: e.flight.position.y + y, z: e.flight.position.z + z }), clear = (a, b) => { for (let t = 0.02; t < 0.95; t += 0.02) if (a.y + (b.y - a.y) * t < sim.terrain.surfaceAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) + 2) return false; return true; }, round = (e, out, up) => { const at = p(e, 0, 6, 0); for (let k = 0; k < 16; k++) { const a = Math.PI / 4 + k * Math.PI / 8, eye = p(e, Math.sin(a) * out, up, Math.cos(a) * out); if (clear(eye, at)) return eye; } return p(e, 0, out + up, 1); };"; // round: from that far out and up, the first bearing the ground does not hide it from
const HOLD_OFF = "sim.player.flight.position.set(0, sim.terrain.surfaceAt(0, 0) + 560, 1100); sim.player.flight.velocity.set(0, 0, 0);";
/** Step until `until` holds over the landing force (`seconds` at most). */
const GROUND_UNTIL = (until, seconds = 90) => ({ call: `(() => {
  const sim = starwake.sim;
  for (let k = 0; k < ${seconds} * 60; k++) { ${FIND} if (${until}) return 'at ' + sim.time.toFixed(1); ${HOLD_OFF} starwake.advance(1 / 60); }
  return 'FAIL: not in ${seconds} s';
})()` });
const GROUND_LOOK = (eye, at) => ({ call: `(() => {
  const sim = starwake.sim, cam = starwake.gfx.camera; ${FIND}
  const e = ${eye}, c = ${at};
  cam.position.set(e.x, Math.max(e.y, sim.terrain.surfaceAt(e.x, e.z) + 6), e.z); cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, c.z); cam.updateMatrixWorld();
  starwake.view.redraw();
  document.getElementById('hud').style.visibility = 'hidden';
  return 'ok';
})()` });
const GROUND_SHOTS = (q) => [
  { call: `(() => { starwake.sim.invincible = true; document.getElementById('hud').style.visibility = ''; starwake.advance(1 / 60); return 'ok'; })()` }, { shot: `${q}-1-hud` },
  GROUND_UNTIL('ship && sim.time > 20'), GROUND_LOOK('p(ship, 46, 16, 52)', 'p(ship, 0, 0, 0)'), { shot: `${q}-2-dropship` },
  GROUND_UNTIL('burner && ship.landing'), GROUND_LOOK('round(ship, 86, 30)', 'p(ship, 0, 4, 0)'), { shot: `${q}-3-landing` },
  GROUND_UNTIL('sim.landing.fires.some((f) => f.r > 55)'), GROUND_LOOK('round(burner, 46, 20)', 'p(burner, 0, 2, 0)'), { shot: `${q}-4-burner` },
  GROUND_LOOK('round(burner, 150, 80)', 'p(burner, 0, 0, 0)'), { shot: `${q}-5-beachhead` },
  GROUND_UNTIL('sim.enemies.some((e) => e.burning)'), GROUND_LOOK('round(sim.enemies.find((e) => e.burning), 130, 60)', 'p(sim.enemies.find((e) => e.burning), 0, 6, 0)'), { shot: `${q}-6-nest` },
  GROUND_LOOK('round(sim.enemies.find((e) => e.burning), 450, 260)', 'p(sim.enemies.find((e) => e.burning), 0, 0, 0)'), { shot: `${q}-7-ground` },
  { call: `(() => {
    const sim = starwake.sim, f = sim.player.flight, cam = starwake.gfx.camera; ${FIND}
    const from = round(burner, 260, 110), at = burner.flight.position;
    f.position.set(from.x, from.y, from.z); cam.position.copy(f.position); cam.lookAt(at); f.quaternion.copy(cam.quaternion); f.velocity.set(0, 0, 0);
    document.getElementById('hud').style.visibility = '';
    for (let k = 0; k < 20; k++) starwake.advance(1 / 60);
    return 'ok';
  })()` }, { shot: `${q}-8-marks` },
];

/** The fullest kit the Wayfarer can own (its model has seats for no more; `tests/decklayout.test.js` has the fullest deck there is), or an everyday one, on the flown ship: for the HUD's shots. */
const HUD_KIT = (side, full, guns = 3) => ({ call: `(() => {
  const p = starwake.progress, run = starwake.run, full = ${full};
  const secondaries = (full ? ['seeker', 'flak', 'mines'] : ['seeker', 'flak']).slice(0, ${guns}), modules = full ? ['cloak', 'overdrive'] : ['cloak'];
  const ability = { compact: 'arcburst', hegemony: 'mortarstrike', bloom: 'callshoal' }['${side}'];
  for (const id of [...secondaries, ...modules, ability]) p.items[id] = 3;
  Object.assign(p.fleet[run.ship], { secondarySlots: ${guns}, moduleSlots: 2 });
  p.standing = { ...p.standing, ${side}: { points: Math.max(60, p.standing?.${side}?.points ?? 0) } };
  const item = (id) => (id ? { id, level: 3 } : null), slots = (ids, n) => Array.from({ length: n }, (_, i) => item(ids[i]));
  run.loadouts[run.ship] = { primary: item('pulse'), secondarySlots: ${guns}, secondaries: slots(secondaries, ${guns}), shield: item('standard'), moduleSlots: 2, modules: slots(modules, 2),
    consumables: ['repairkit', null, null, null], abilities: { '${side}': item(ability) } };
  return 'ok';
})()` });
/** The kit caught mid-fight: a hurt ship, one secondary ready, one empty, one full; a module cooling, one running; a missile on you and a lock. */
const HUD_WORN = { call: `(() => {
  const sw = starwake, sim = sw.sim, p = sim.player, V = p.flight.position.constructor;
  p.dmg.shield = p.dmg.shieldMax * 0.18; p.dmg.hull = p.dmg.hullMax * 0.38; p.flight.boost *= 0.6;
  const put = (i, charges, share) => { const s = p.secondaries[i]; if (s) { s.charges = Math.min(charges, s.stats.charges); s.rechargeT = share * s.stats.recharge; } };
  put(0, 2, 0.4); put(1, 0, 0.55); put(2, 9, 0);
  p.selected = 0;
  const cool = (m, active, cooldown) => { if (m) { m.active = active; m.cooldown = cooldown; } };
  cool(p.modules[0], 0, p.modules[0].stats.cooldown * 0.6); cool(p.modules[1], 3.2, 0); cool(p.ability, 0, 0);
  p.consumables = ([['repairkit', 2], ['shieldcell', 1], ['overcharge', 0], ['scanner', 3]]).map(([id, count]) => ({ id, count }));
  sim.combo = 4; sim.comboTimer = 2.6;
  const locker = sim.enemies.find((e) => e.alive && !e.friendly && e.kit?.secondaries.length);
  if (locker) sim.lockingPlayer.push(locker);
  sim.ordnance.homingOn(p, []).forEach((o) => sim.ordnance.kill(o)); // the last picture's missile
  const side = new V(0.75, 0.1, 0.55).applyQuaternion(p.flight.quaternion), at = p.flight.position.clone().addScaledVector(side, 210);
  sim.ordnance.spawn({ kind: 'missile', pos: at, vel: side.clone().multiplyScalar(-150), damage: 1, life: 6, turnRate: 3, owner: 'enemy', target: p, targetId: p.id });
  sw.advance(0);
  return document.querySelector('.missile-warn').textContent || 'no missile';
})()` };
/** What the HUD says now, printed as a line of JSON the mock-ups read (docs/mockups/flight-hud): its marks as drawn, its words, bars and kit. */
const HUD_STATE = (name) => ({ call: `(() => {
  const sim = starwake.sim, p = sim.player, $ = (q, r = document) => r.querySelector(q), all = (q, r = document) => [...r.querySelectorAll(q)], text = (q, r) => $(q, r)?.textContent ?? '';
  const shown = (e) => e && !e.hidden && getComputedStyle(e).display !== 'none', share = (e) => Number(/scaleX\\(([^)]+)\\)/.exec(e?.style.transform ?? '')?.[1] ?? 0);
  const marks = all('.hud-svg > *').filter((e) => e.style.display !== 'none').map((e) => e.outerHTML).join('');
  const cards = (q) => all(q + ' .roster-card').map((c) => ({ name: text('.roster-name', c), left: text('.roster-left', c), tag: text('.roster-tag', c), hull: share($('.roster-hull', c)), shield: share($('.roster-shield', c)),
    mark: c.style.getPropertyValue('--mark'), targeted: c.classList.contains('targeted'), chips: all('.chip', c).map((k) => ({ kind: k.dataset.kind, text: k.firstChild?.nodeType === 3 ? k.firstChild.data : '', icon: $('path', k)?.getAttribute('d') ?? '', pips: text('.chip-pips', k) })) }));
  const bars = (q) => ({ name: text(q + ' .battle-name'), state: text(q + ' .battle-state'), hull: share($(q + ' .battle-hull')), broadside: text(q + ' .battle-broadside') });
  const gun = (s) => ({ id: s.id, charges: s.charges, max: s.stats.charges, share: s.charges >= s.stats.charges ? 1 : s.rechargeT / s.stats.recharge, left: s.charges >= s.stats.charges ? 0 : s.stats.recharge - s.rechargeT });
  const mod = (m) => m && ({ id: m.id, active: m.active, cooldown: m.cooldown, share: m.active > 0 ? 1 : 1 - m.cooldown / m.stats.cooldown });
  return 'HUD ' + JSON.stringify({ name: '${name}', width: innerWidth, height: innerHeight, side: sim.ship.side, marks, radar: $('.radar').outerHTML, legend: $('.radar-legend')?.outerHTML ?? '',
    shield: [p.dmg.shield, p.dmg.shieldMax], hull: [p.dmg.hull + p.dmg.flesh, p.dmg.hullMax + p.dmg.fleshMax], boost: [p.flight.boost, sim.playerParams.boostMax],
    secondaries: p.secondaries.map(gun), selected: p.selected, modules: p.modules.map(mod), ability: mod(p.ability), consumables: p.consumables.map((c) => ({ id: c.id, count: c.count })), pick: p.pick,
    sector: text('.status-sector'), phase: text('.status-phase'), steps: all('.status-step').filter(shown).map((e) => ({ text: e.textContent, state: e.dataset.state })), twist: text('.status-twist'), calls: text('.status-calls'),
    score: text('.score'), combo: sim.combo > 1 ? text('.combo-text') : '', comboLeft: share($('.combo-fill')), wing: cards('.roster:not(.foes)'), foes: cards('.foes'),
    battle: shown($('.battle')) ? { ours: bars('.battle-side.ours'), theirs: bars('.battle-side.theirs') } : null, boss: shown($('.boss')) ? { name: text('.boss-name'), tag: text('.boss-tag'), hull: share($('.boss-hull')), shield: share($('.boss-shield')) } : null,
    turns: all('.log .turn').map((e) => ({ text: e.textContent, tone: e.dataset.tone })), news: all('.log .news').map((e) => ({ text: e.textContent, tone: e.dataset.tone })), voices: all('.log .voice').map((e) => ({ foe: e.classList.contains('foe'), css: e.style.getPropertyValue('--mark'), mark: text('.voice-mark', e), name: text('.voice-name', e), text: text('.voice-text', e) })),
    card: shown($('.flight-card')) ? { over: text('.flight-card-over'), head: text('.flight-card-head'), under: text('.flight-card-under') } : null, lock: all('.warn:not(.missile-warn)').map((e) => e.textContent).filter(Boolean), missile: text('.missile-warn') });
})()` });
/** The frame as it is, then with no HUD at all, and what the HUD said: one state of the HUD's shots. */
const HUD_PAIR = (name) => {
  const show = (on) => ({ call: `(() => { document.getElementById('hud').style.visibility = '${on ? '' : 'hidden'}'; return 'ok'; })()` });
  return [HUD_STATE(name), { shot: `${name}-today` }, show(false), { shot: `${name}-bare` }, show(true)];
};
/** A point to look at from `eye` (page code in STAND's terms) that puts the sector's star `right` degrees right of the screen's middle and `down` under it. */
const STARWARD = (eye, right, down) => `(() => {
  const from = ${eye}, star = new V(...sim.plan.star.pos).sub(from).normalize(), Y = new V(0, 1, 0);
  const level = star.clone().applyAxisAngle(Y, ${(right * Math.PI) / 180}), side = level.clone().cross(Y).normalize();
  return from.addScaledVector(level.applyAxisAngle(side, ${(down * Math.PI) / 180}), 500);
})()`;
const HUD_FLIGHT = ({ side, sector }) => {
  const rival = side === 'hegemony' ? 'compact' : 'hegemony', n = Math.max(sector, 8);
  const quiet = (env, seed) => JUMP(3, JSON.stringify({ boss: null, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: seedFor(env, seed) }), 'true');
  const battle = (env, seed) => JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival }, sectorSeed: seedFor(env, seed) }), 'true');
  const middle = 'ours.clone().lerp(theirs, 0.3).add(new V(0, 120, 0))';
  const fight = (env, seed) => [HUD_KIT(side, true), { call: battle(env, seed) }, PASS(20, '!sim.opening'), PASS(66)];
  const view = (name, at) => [STAND(middle, at), HUD_WORN, { wait: 400 }, ...HUD_PAIR(name)];
  return [
    ...launchRun(side, 1), ...invincible, HUD_KIT(side, false),
    { call: quiet('belt', 4248) }, QUIET(9), { call: `(() => { starwake.sim.player.consumables = [{ id: 'repairkit', count: 2 }]; starwake.advance(0); return 'ok'; })()` }, { wait: 300 }, ...HUD_PAIR('quiet'),
    { call: OWN(['tendership']) }, { call: `(() => { starwake.run.ship = 'tendership'; return 'ok'; })()` }, HUD_KIT(side, true, 2), { call: quiet('belt', 4248) }, QUIET(4), HUD_WORN, { wait: 300 }, ...HUD_PAIR('tender'),
    { call: `(() => { starwake.run.ship = 'wayfarer'; return 'ok'; })()` },
    ...(side === 'bloom' ? [ // no fleet battle for the Bloom: its home sector, the Hive-ark in it and the Compact come for it
      HUD_KIT(side, true),
      { call: JUMP(n, JSON.stringify({ territory: fillTerritory('yours', side, 'compact'), mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' }, planet: false, twist: null, battle: null, capital: null, sectorSeed: seedFor('wrecks', 4260) }), 'true') },
      PASS(24), HUD_WORN, { wait: 400 }, ...HUD_PAIR('busy-dark'),
    ] : [
      ...fight('wrecks', 4260), ...view('busy-dark', 'theirs'),
      ...fight('corona', 4242), ...view('busy-sun', STARWARD(middle, 38, 24)), ...view('busy-sunlow', STARWARD(middle, 4, 27)),
    ]),
  ];
};

/** Your ship held `off` units from the boss, else from the first of what flies against you, looking at it: a fight as you see it. */
const FACE_FIGHT = (off) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  for (let k = 0; k < 40; k++) {
    const foes = sim.boss?.alive ? [sim.boss] : sim.enemies.filter((e) => e.alive && !e.friendly && !e.hidden && !(e.arrival > 0));
    if (!foes.length) return 'FAIL: nobody to face';
    const mid = foes[0].flight.position, way = f.position.clone().sub(mid);
    if (way.length() < 1) way.set(0, 0, 1);
    f.position.copy(mid).addScaledVector(way.normalize(), ${off}); f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, mid, new V(0, 1, 0.001).normalize()));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 30);
  }
  return 'ok';
})()` });
/** The warnings and the arrows held lit, not caught mid-blink; then the page laid out and a frame drawn over what it measured. */
const HUD_LIT = [
  { call: `(() => { if (!document.getElementById('lit')) document.head.append(Object.assign(document.createElement('style'), { id: 'lit', textContent: '.warnings *, .hud-svg * { animation: none !important; }' })); return 'ok'; })()` },
  { wait: 300 }, { call: `(() => { starwake.advance(0); return 'ok'; })()` },
];
/** What the warnings say at their fullest, put there by hand: a lock, two missiles, a broadside and a tractor's hold. */
const EVERY_WARNING = { call: `(() => {
  const say = (q, text) => { document.querySelector(q).textContent = text; };
  say('.lock-warn', 'LOCK'); say('.missile-warn', 'MISSILE ×2 1.4s'); say('.broadside-warn', 'BROADSIDE'); say('.hold-warn', 'TRACTOR LOCK · BOOST TO BREAK FREE');
  return 'ok';
})()` };
/** The HUD's arrows, labels and warnings: a wave with a missile coming, a fleet battle and a boss, then every warning at once. */
const HUD_WARNED = ({ side, sector }) => {
  const rival = side === 'hegemony' ? 'compact' : 'hegemony', n = Math.max(sector, 8);
  const plain = (boss) => JSON.stringify({ boss, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: SKIES.dark });
  return [
    ...launchRun(side, 1), ...invincible, HUD_KIT(side, true),
    { call: JUMP(6, plain(null), 'true') }, QUIET(7), FACE_FIGHT(70), HUD_WORN, ...HUD_LIT, { shot: 'fight' },
    { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival }, sectorSeed: seedFor('wrecks', 4260) }), 'true') },
    PASS(20, '!sim.opening'), PASS(66), STAND('ours.clone().lerp(theirs, 0.3).add(new V(0, 120, 0))', 'theirs'), HUD_WORN, ...HUD_LIT, { shot: 'battle' },
    { call: JUMP(n, plain('carrier'), 'true') }, { call: BOSS_IN }, FACE_FIGHT(330), HUD_WORN, ...HUD_LIT, { shot: 'boss' },
    EVERY_WARNING, { shot: 'every' },
  ];
};
/** The top and the left of the HUD: a wave starting with your wing out, a fleet battle, a boss, a duel, a planet, and the pause screen. */
const HUD_TOP = ({ side, sector }) => {
  const rival = side === 'hegemony' ? 'compact' : 'hegemony', n = Math.max(sector, 8);
  const inSpace = (more) => JSON.stringify({ boss: null, planet: false, twist: null, capital: null, battle: null, sectorSeed: SKIES.dark, ...more });
  const squadron = { territory: fillTerritory('rival1', side, rival), mix: { kind: 'squadron', role: 'attack', wing: 3 } };
  const chat = { call: INJECT(`[{ type: 'waveStart', index: sim.waveIndex, total: sim.waveTotal }, { type: 'aceArrive', name: 'VEX', role: 'strafer' }, ${JSON.stringify(LINE('Hawser', 'I see you, Wayfarer.', { side: rival, foe: true }))}]`) };
  return [
    ...launchRun(side, 1), ...invincible, HUD_KIT(side, true),
    { call: JUMP(n, inSpace(squadron), 'true') }, QUIET(9), FACE_FIGHT(70), HUD_WORN, chat, ...HUD_LIT, { shot: 'wave' },
    { call: JUMP(n, inSpace({ ...squadron, mix: { kind: 'battle', wing: 0 }, territory: fillTerritory('rival1', side, rival), battle: { rival }, sectorSeed: seedFor('wrecks', 4260) }), 'true') },
    PASS(20, '!sim.opening'), PASS(66), STAND('ours.clone().lerp(theirs, 0.3).add(new V(0, 120, 0))', 'theirs'), HUD_WORN, ...HUD_LIT, { shot: 'battle' },
    { call: JUMP(n, inSpace({ boss: 'carrier', mix: { kind: 'solo', wing: 0 } }), 'true') }, { call: BOSS_IN }, FACE_FIGHT(330), HUD_WORN, ...HUD_LIT, { shot: 'boss' },
    { call: JUMP(n, inSpace({ ...squadron, mix: { kind: 'squadron', role: 'attack', wing: 3, duel: { theirs: 4 } } }), 'true') },
    { call: FLY_UNTIL(`sim.phase === 'wave' && sim.enemies.length > 0`) }, { call: `(starwake.sim.skipWave(), 'ok')` }, { call: FLY_UNTIL(`sim.phase === 'formup'`) }, { call: `(starwake.sim.skipWave(), 'ok')` },
    { call: FLY_UNTIL(`sim.phase === 'duel' && sim.enemies.some((e) => e.role === 'rival' && !(e.arrival > 0))`) }, QUIET(6), HUD_WORN, ...HUD_LIT, { shot: 'duel' },
    { call: JUMP(n, inSpace({ mix: { kind: 'solo', wing: 0 } }), 'true') }, ...SURFACE('desert'), QUIET(6), HUD_WORN, ...HUD_LIT, { shot: 'planet' },
    { call: `(() => { document.getElementById('screen').style.display = ''; return 'ok'; })()` }, { key: 'Escape' }, { wait: 500 }, { shot: 'pause' },
  ];
};

/**
 * A broadside as you meet it (the fleet war design, §3): the two capitals 900 apart, the first's lanes laid and held at
 * `t` seconds of their glow (its shells leave at 2), your ship at `eye` looking at `at`, each a point in terms of its
 * volley's `lane(k, along)` (shell k, 0 at its gun to 1 at its mark), `V` and `up`. `hud` keeps your ship and the HUD in
 * the picture. A gunboat of theirs is held behind the lanes.
 */
const IN_LANES = (t, eye, at, hud = false) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, cap = sim.capitals[0], up = (y) => new V(0, y, 0);
  const lane = (k, a) => { const s = v.shells[k % v.shells.length], j = 1 - a; return s.from.clone().multiplyScalar(j * j).addScaledVector(s.mid, 2 * a * j).addScaledVector(s.to, a * a); };
  if (!cap.volley || cap.volley.t > ${t}) { cap.volley = null; cap.guns.reload = 2; sw.advance(1 / 60); }
  const v = cap.volley;
  if (!v) return 'FAIL: no lanes laid';
  for (let i = 0; i < 400; i++) {
    for (const e of sim.enemies) if (e.role !== 'gunboat') e.alive = false;
    const boat = sim.enemies.find((e) => e.role === 'gunboat' && e.alive) ?? sim.spawnEnemy('gunboat', lane(2, 0.55).add(up(-60)));
    if (boat) { boat.arrival = 0; boat.flight.position.copy(lane(2, 0.55).add(up(-60))); boat.flight.velocity.set(0, 0, 0); }
    f.position.copy(${eye}); f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, ${at}, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    if (i > 20 && v.t >= ${t} - 1e-6) break;
    sw.advance(v.t >= ${t} - 1e-6 ? 0 : 1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', ${hud} ? '' : 'none');
  for (const el of document.querySelectorAll('.warn')) el.style.animation = 'none'; // held lit, not caught mid-blink
  return 'lanes at ' + v.t.toFixed(2);
})()` });
const LANE_EYES = {
  inside: ['lane(1, 0.5).add(up(4))', 'lane(1, 0.1)', true],
  beside: ['lane(1, 0.5).add(new V(-60, 45, 190))', 'lane(2, 0.55)', true],
  above: ['lane(2, 0.5).add(new V(-420, 420, 760))', 'lane(2, 0.5)'],
  gun: ['lane(0, 0).add(new V(-120, 90, -160))', 'lane(2, 0.8)'],
  star: ['lane(2, 0.5).addScaledVector(new V(...sim.plan.star.pos).sub(lane(2, 0.5)).normalize(), -320)', 'lane(2, 0.5)', true], // the star behind them
};
const BROADSIDE_SHOTS = (design, sky, quality = 'high') => [
  { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: sky === 'bright' ? GUN_SKY : SKIES[sky] }), `!starwake.sim.home`) },
  { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
  PAIR(design), WATCH(design, 'far', 700),
  ...Object.entries(LANE_EYES).flatMap(([name, eye]) => [['lit', 0.6], ['due', 1.9], ['shells', 2.9]].flatMap(([when, t]) => [
    IN_LANES(t, ...eye), { shot: `${design}-${sky}-${quality}-${name}-${when}` },
  ])),
];
const HUD_OFF = { call: `(() => { for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none'); return 'ok'; })()` };
const HUD_ON = { call: `(() => { for (const id of ['screen', 'hud']) document.getElementById(id)?.style.removeProperty('display'); return 'ok'; })()` };
/**
 * The camera alone, your ship out of the picture, `d` from burning wreck `n` (oldest first), from the first of some
 * angles with no rock and no capital between or by it: with the star behind the wreck (`bright`), or off to a side.
 */
const LOOK_AT_FALLEN = (n, d, bright) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, V = cam.position.constructor, all = [];
  sw.gfx.scene.traverse((o) => { if (o.name === 'fallen') all.push(o); });
  const at = all[${n}]?.position;
  if (!at) return 'FAIL: no wreck';
  const star = new V(...sim.plan.star.pos).sub(at).normalize(), side = new V(0, 1, 0).cross(star).normalize(), up = star.clone().cross(side), eye = new V(), p = new V();
  const clear = () => {
    const near = (pos, r) => { const k = Math.min(1, Math.max(0, p.copy(pos).sub(eye).dot(at.clone().sub(eye)) / ${d * d})); return p.copy(at).sub(eye).multiplyScalar(k).add(eye).distanceTo(pos) < r; };
    return !sim.asteroids.some((a) => a.alive && near(a.pos, a.radius * 1.4 + 8)) && !sim.capitals.some((c) => near(c.flight.position, 330));
  };
  let found = false;
  for (let i = 0; i < 400 && !found; i++) {
    const turn = i * 2.4, off = ${bright ? '0.1 + 0.001 * i' : '1.2 + 0.0015 * i'}; // off the star, round it
    eye.copy(star).multiplyScalar(-Math.cos(off)).addScaledVector(side, Math.sin(off) * Math.cos(turn)).addScaledVector(up, Math.sin(off) * Math.sin(turn)).multiplyScalar(${d}).add(at);
    found = clear();
  }
  if (!found) return 'FAIL: rocks all round it';
  sw.view.poseOf(sim.player).visible = false;
  cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(at); cam.updateMatrixWorld();
  sw.view.redraw();
  return 'wreck ' + ${n} + ' of ' + all.length + ' at ' + ${d};
})()` });
/** The big ships a fleet battle leaves burning (the fleet war design, §3): four of them downed at a battle's speed over your capital, from three distances. */
const FALLEN_SHOTS = ({ side, sector }, sky, quality) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival }, sectorSeed: sky === 'bright' ? GUN_SKY : SKIES[sky] });
  return [
    { call: JUMP(sector, changes, 'true') }, QUALITY(quality), PASS(30, 'sim.capitals.length === 2 && !sim.opening'),
    { call: `(() => {
      const sw = starwake, sim = sw.sim, V = sim.player.flight.position.constructor, ours = sim.capitals.find((c) => c.side === sim.ship.side).flight.position;
      for (const [i, role] of ['frigate', 'gunboat', 'gunboat', 'frigate'].entries()) {
        const e = sim.spawnEnemy(role, ours.clone().add(new V((i - 1) * 90, 420 + 12 * (i % 2), 60 * (i % 3))));
        if (!e) return 'FAIL: no room for the ' + role;
        sw.advance(1 / 60);
        e.flight.velocity.set(i % 2 ? 50 : -55, 12, i < 2 ? 30 : -30); // as fast as they fly in a battle
        for (let k = 0; k < 30 && e.alive; k++) { sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new V(0, 0, 1), damage: 1e7, owner: 'player', life: 1, radius: 5 }); sw.advance(1 / 60); }
        if (e.alive) return 'FAIL: the ' + role + ' stands';
      }
      for (let k = 0; k < 240; k++) sw.advance(1 / 30); // drawn on until the blasts have cleared and the smoke has streamed out
      return 'down';
    })()` },
    HUD_OFF,
    ...[['near', 30], ['usual', 90], ['far', 400]].flatMap(([name, d]) => [LOOK_AT_FALLEN(1, d, sky === 'bright'), { shot: `${sky}-${quality}-${name}` }]),
    LOOK_AT_FALLEN(0, 90, sky === 'bright'), { shot: `${sky}-${quality}-frigate` },
  ];
};
/** The kit ships' pictures: what you own and fly, written to the saved game (the page is loaded again to take it up). */
const FITTED = (ship, primary, secondaries, modules = []) => `(() => {
  const p = starwake.progress, at = (id) => ({ id, level: 5 });
  for (const id of ${JSON.stringify([primary, ...secondaries, ...modules])}) p.items[id] = 5;
  p.items.bulwark = 5;
  p.fleet['${ship}'] = { tracks: { hull: 3, engines: 3, boost: 3, tractor: 1, rate: 3, range: 3, damage: 3, mounts: 3, sap: 3 }, secondarySlots: ${secondaries.length}, moduleSlots: ${Math.max(1, modules.length)} };
  p.ship = '${ship}';
  localStorage.setItem('starwake:progress', JSON.stringify(p));
  localStorage.setItem('starwake:loadouts', JSON.stringify({ '${ship}': { primary: at('${primary}'), secondarySlots: ${secondaries.length}, secondaries: ${JSON.stringify(secondaries)}.map(at), shield: at('bulwark'), moduleSlots: ${Math.max(1, modules.length)}, modules: ${JSON.stringify(modules)}.map(at) } }));
  Storage.prototype.setItem = () => {}; // what the page saves as it goes would write over this
  setTimeout(() => location.reload(), 0);
  return '${ship} fitted';
})()`;
const KEEP_YOU = `(() => { const f = starwake.sim.player.flight; window.__you = { at: f.position.clone(), facing: f.quaternion.clone() }; return 'kept'; })()`;
/** Your ship at `at` ('top', 'boost', or 'brake': slowed under its cruise), flown a moment so every moving part stands as it would. */
const POSED = (at) => `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight;
  f.position.copy(window.__you.at);
  f.quaternion.copy(window.__you.facing);
  sw.aim.reset(f.quaternion);
  sim.player.cloaked = false; // a Nightjar goes dark by itself
  if (sim.player.dark) sim.player.dark.active = 0;
  (${AT_SPEED})(sim.player, sim.playerParams, '${at === 'brake' ? 'top' : at}');
  if ('${at}' === 'brake') f.velocity.setLength(sim.playerParams.minSpeed);
  for (let k = 0; k < 90; k++) { starwake.view.beforeStep(); starwake.view.frame(1 / 60, 1, starwake.aim.quaternion, 0); }
  return '${at}';
})()`;
const HULLS = [
  { ship: 'wayfarer', name: 'wayfarer-a', primary: 'pulse', secondaries: ['seeker', 'mines', 'swarm'], modules: ['drone'] },
  { ship: 'wayfarer', name: 'wayfarer-b', primary: 'rail', secondaries: ['penetrator', 'flak', 'lance'], modules: ['overdrive'] },
  { ship: 'ironclad', name: 'ironclad', side: 'hegemony', primary: 'scatter', secondaries: ['siegemortar', 'emp', 'seeker'], modules: ['repair'] },
];
const MORE_HULLS = [
  { ship: 'interceptor', name: 'interceptor', primary: 'pulse', secondaries: ['seeker', 'mines', 'swarm'], modules: ['overdrive'], act: '' },
  { ship: 'gunship', name: 'gunship', primary: 'scatter', secondaries: ['swarm', 'lance', 'penetrator'], modules: ['repair'], act: `if (k === 9) { const real = sim.drainEvents; sim.drainEvents = () => { sim.drainEvents = real; return [...real(), { type: 'hit', targetId: p.id, shield: false, pos: f.position.clone(), normal: f.position.clone().normalize() }]; }; }` },
  { ship: 'tendership', name: 'tendership', primary: 'rail', secondaries: ['seeker', 'flak'], modules: ['repair', 'drone', 'flares'], act: 'p.modules[0].active = 9' },
  { ship: 'nightjar', name: 'nightjar', primary: 'pulse', secondaries: ['penetrator', 'emp'], modules: ['overdrive'], act: 'p.cloaked = true' },
  { ship: 'mattock', name: 'mattock', side: 'hegemony', primary: 'scatter', secondaries: ['swarm', 'seeker', 'siegemortar', 'mines'], modules: ['repair'], act: `p.secondaries[0].phase = 'locking'` },
  { ship: 'switchblade', name: 'switchblade', primary: 'pulse', secondaries: ['seeker', 'flak'], modules: ['repair'], act: 'p.wings.open = false; p.wings.t = 0' },
  { ship: 'shepherd', name: 'shepherd', side: 'compact', primary: 'pulse', secondaries: ['seeker', 'lance'], modules: ['repair'], act: 'sim.pack.drones.forEach((d, i) => { d.alive = i < k / 6; d.pos.copy(f.position); })' },
];
/** Your ship's own motion set off (`act`, on `p`, your ship, and `sim`) and seen from its right, above; with none, as it flies. */
const ASIDE = (act) => `(() => {
  const sw = starwake, sim = sw.sim, p = sim.player, f = p.flight, cam = sw.gfx.camera, V = cam.position.constructor;
  for (let k = 0; k < 40; k++) { ${act}; sw.view.beforeStep(); sw.view.frame(1 / 60, 1, sw.aim.quaternion, 0); }
  cam.position.set(1.7, 0.75, 0.6).multiplyScalar(p.radius * 1.75).applyQuaternion(f.quaternion).add(f.position);
  cam.up.set(0, 1, 0).applyQuaternion(f.quaternion);
  cam.lookAt(new V(0, 0, 0.12 * p.radius).applyQuaternion(f.quaternion).add(f.position));
  cam.updateMatrixWorld();
  sw.view.redraw();
  return 'aside';
})()`;
const hullShots = (hulls, chosen, sector) => hulls.flatMap(({ side = chosen, ...h }) => [
  { click: '#screen' }, { call: `(() => { document.querySelector('#sides button[data-side="${side}"]')?.click(); return 'side'; })()` }, { wait: 400 },
  { call: FITTED(h.ship, h.primary, h.secondaries, h.modules) }, { wait: 2500 },
  { click: '#screen' }, { call: `(() => { document.querySelector('#sides button[data-side="${side}"]')?.click(); return 'side'; })()` }, { wait: 900 },
  { click: '#dock-tab-loadout' }, { wait: 900 }, { shot: `${h.name}-dock` },
  ...launchFromDock(sector), ...invincible,
  { settle: 3.5 }, { call: KEEP_YOU }, // a Shepherd's pack out, its deck shut again
  { call: POSED('top') }, { wait: 300 }, { shot: `${h.name}-cruise` },
  { call: POSED('boost') }, { wait: 300 }, { shot: `${h.name}-boost` },
  { call: POSED('brake') }, { wait: 300 }, { shot: `${h.name}-brake` },
  HUD_OFF, { call: POSED('top') }, { call: ASIDE('') }, { wait: 300 }, { shot: `${h.name}-side` },
  ...(h.act ? [{ call: ASIDE(h.act) }, { wait: 300 }, { shot: `${h.name}-own` }] : []), HUD_ON,
  { call: FLY_UNTIL(`sim.phase === 'wave' && sim.enemies.some((e) => e.alive && !e.arrival)`) },
  { call: `(() => { const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor; const e = sim.enemies.filter((x) => x.alive && !x.arrival)[0]; const dir = e.flight.position.clone().sub(f.position).normalize(); f.quaternion.setFromUnitVectors(new V(0, 0, -1), dir); f.position.copy(e.flight.position).addScaledVector(dir, -110); starwake.aim.reset(f.quaternion); const at = f.position.clone(); for (let i = 0; i < 24; i++) { starwake.input.fire = true; f.position.copy(at); starwake.advance(1 / 60); } return sim.enemies.length + ' enemies'; })()` }, { wait: 300 }, { shot: `${h.name}-fight` },
  { call: `(() => { Storage.prototype.setItem = () => {}; setTimeout(() => { localStorage.clear(); location.reload(); }, 0); return 'again'; })()` }, { wait: 2500 },
]);

/** What your Grafter wears: `guns`, each `[kind, side]` or null, in that side's paint, as brought from the last sector. */
const WEARS = (guns) => `(() => {
  const sim = starwake.sim;
  for (const e of sim.enemies) e.alive = false;
  const paints = (window.__paints ??= {}), paint = (side) => paints[side] ??= (() => { const e = sim.spawnEnemy('dart', sim.player.flight.position.clone().setY(5000), undefined, 7, { side }); e.alive = false; return e.palette; })();
  sim.rack.guns = ${JSON.stringify(guns)}.map((g) => g && { kind: g[0], paint: paint(g[1]) });
  for (const m of sim.rack.mounts) m.cool = 3; // none fires in the first pictures
  starwake.advance(1 / 60);
  return 'wearing ' + sim.rack.guns.map((g) => g?.kind ?? 'none').join(', ');
})()`;
/** The middle one of the ships held ahead is hurt enough to tear, or (`hurt` false) whole again. */
const TORN = (hurt) => `(() => { const { e } = window.__held[Math.floor(window.__held.length / 2)]; e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax * ${hurt ? 0.4 : 1}; e.disarmed = false; return 'pull ' + starwake.sim.rack.pull.toFixed(2) + ', wearing ' + starwake.sim.rack.guns.map((g) => g?.kind ?? 'none').join(', '); })()`;
const NONE_HELD = `(() => { for (const { e } of window.__held ?? []) e.alive = false; window.__held = []; return 'clear'; })()`;
/** A Grafter's mastery at 60 with choices `perks`, saved as FITTED's reload loses what the page saves (before it). */
const MASTERED = (perks) => `(() => { const p = starwake.progress; p.mastery = { ...p.mastery, grafter: { points: 60, perks: ${JSON.stringify(perks)} } }; return 'mastered'; })()`;
/**
 * The empty field holds a big ship, boss `kind` or a capital of that design, and you 45 off one of its guns, looking at
 * it: the first the tendril can take hold of now, hurt enough. BY_GUN keeps you there.
 */
const BIG_GUN = (kind) => `(() => {
  const sim = starwake.sim, p = sim.player, f = p.flight, V = f.position.constructor, Q = f.quaternion.constructor, M = starwake.gfx.camera.matrix.constructor;
  sim.phaseTimer = Infinity;
  for (const e of sim.enemies) e.alive = false;
  const capital = ${JSON.stringify(['meridian', 'bastion'])}.includes('${kind}');
  const host = capital ? sim.warpCapital(new V(0, 0, 0), new Q(), '${kind}', { side: '${kind}' === 'meridian' ? 'compact' : 'hegemony', parts: true, arrived: true }) : sim.spawnBoss(new V(0, 0, 0), '${kind}');
  window.__by = (gun, off, dt) => {
    const up = gun.mount.up, along = new V(0, 0, -1).applyQuaternion(gun.mount.host.flight.quaternion), at = gun.flight.position;
    f.position.copy(at).addScaledVector(up, gun.radius + p.radius + off * 0.62).addScaledVector(along, -off * 0.78);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, at.clone().addScaledVector(up, 4), up));
    f.velocity.set(0, 0, 0);
    starwake.aim.reset(f.quaternion);
    starwake.advance(dt);
  };
  for (let i = 0; i < 20 && host.arrival > 0; i++) starwake.advance(0.5);
  for (const gun of host.parts.filter((e) => e.plan.guns.length > 0)) {
    const hull = gun.dmg.hull;
    gun.dmg.shield = 0;
    gun.dmg.hull = 0.4 * gun.dmg.hullMax;
    window.__by(gun, 45, 1 / 60);
    window.__by(gun, 45, 1 / 60);
    if (sim.rack.prey === gun) { window.__gun = gun; return 'a ' + gun.role + ' of the ${kind}'; }
    gun.dmg.hull = hull;
  }
  return 'FAIL: no gun of the ${kind} to take';
})()`;
/** `seconds` by that gun, `off` from it. */
const BY_GUN = (seconds, off = 45) => `(() => {
  for (let i = 0; i < Math.round(${seconds} * 60); i++) window.__by(window.__gun, ${off}, 1 / 60);
  return 'wearing ' + starwake.sim.rack.guns.map((g) => g?.kind ?? 'none').join(', ') + ', the gun ' + (window.__gun.alive ? 'whole' : 'gone');
})()`;
const YOUR_HULL = (share) => `(() => { const d = starwake.sim.player.dmg; d.shield = d.shieldMax * ${share}; d.hull = d.hullMax * ${share}; return 'hull at ${share}'; })()`;
const grafterViews = (name) => [
  { call: HUD_BACK }, { call: HOLD_FOR(0.05) }, { shot: `${name}-chase` },
  { call: FROM(2.7, 0.9, -0.4) }, { shot: `${name}-right` },
  { call: FROM(-1.5, 1.1, 2.5) }, { shot: `${name}-front` },
  { call: FROM(-1.4, 1.8, -2.3) }, { shot: `${name}-behind` },
  { call: FROM(1.6, -2, -1) }, { shot: `${name}-below` },
];

/**
 * You held `off` from the satellite that holds a recording, its lit side partly toward you, looking just past it, until its light is `lit` seconds into its
 * beat (render/satellites.js); nothing else flies.
 */
const AT_RECORDING = (off, lit = 0.9) => `(() => {
  const { sim } = starwake, { amber } = sim.voyage, f = sim.player.flight, V = f.position.constructor;
  sim.invincible = true;
  sim.phaseTimer = Infinity;
  const sun = new V(...(sim.plan.star?.pos ?? [0, 1e4, 0])).sub(amber.pos).normalize(), home = amber.pos.clone().negate();
  const back = home.addScaledVector(sun, -home.dot(sun)).normalize().addScaledVector(sun, 0.4).normalize(), side = new V(0, 1, 0).cross(back).normalize();
  const at = amber.pos.clone().addScaledVector(back, ${off}), to = amber.pos.clone().addScaledVector(side, ${off} * 0.12).addScaledVector(new V(0, 1, 0), -${off} * 0.06);
  const M = starwake.gfx.camera.matrix.constructor, turn = f.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, to, new V(0, 1, 0)));
  for (let i = 0; i < 480 && (i < 90 || Math.abs((sim.time % 3.6) - ${lit}) > 0.02); i++) {
    ${CLEAR_FIELD}
    f.position.copy(at);
    f.quaternion.copy(turn);
    f.velocity.set(0, 0, 0);
    starwake.aim.reset(turn);
    starwake.advance(1 / 60);
  }
  return 'ok';
})()`;
/** That satellite broken open by a shot of yours. */
const OPEN_RECORDING = `(() => {
  const { sim } = starwake, { amber } = sim.voyage, from = amber.pos.clone();
  from.y += amber.radius + 5;
  sim.projectiles.spawn({ pos: from, vel: from.clone().set(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  starwake.advance(1 / 60);
  return sim.voyage.opened ? 'opened' : 'FAIL: not opened';
})()`;

/** Your Switchblade's wings held `t` of the way open for a moment. */
const WINGS_AT = (t) => `(() => {
  const w = starwake.sim.player.wings, f = starwake.sim.player.flight;
  for (let i = 0; i < 30; i++) {
    Object.assign(w, { t: ${t}, open: ${t >= 0.5} });
    f.position.copy(window.__you.at);
    f.quaternion.copy(window.__you.facing);
    f.velocity.set(0, 0, 0);
    starwake.advance(1 / 60);
  }
  return 'wings at ' + w.t.toFixed(2);
})()`;
const WINGS = [['folded', 0], ['half', 0.5], ['open', 1]];

/**
 * A gun from close by: `pick` (a page expression after `sim`, `V`, `Q`) gives { at, up, fwd, r } of it, the camera stands
 * `off` times `r` from it, ahead of its rest aim on the sun's side (`side` -1: the other), your ship held 45 degrees
 * round from the camera for `seconds`, so the guns lay on it (and are drawn near) with their barrels seen from the side.
 */
const GUN_LOOK = (pick, off, side = 1, seconds = 1.5) => `(() => {
  const sw = starwake, sim = sw.sim, cam = sw.gfx.camera, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
  const g = () => (${pick});
  const eye = new V(), at = new V(), up = new V();
  let turn = 1;
  const stand = () => {
    const { at: a, up: u, fwd, r } = g();
    at.copy(a); up.copy(u);
    const right = new V().crossVectors(fwd, up).normalize();
    let sun = null;
    sw.gfx.scene.traverse((o) => { if (o.isDirectionalLight && (!sun || o.intensity > sun.intensity)) sun = o; });
    turn = ${side} * (sun.position.clone().sub(sun.target.position).dot(right) < 0 ? -1 : 1);
    eye.copy(fwd).addScaledVector(right, turn * 0.8).addScaledVector(up, 0.75).normalize().multiplyScalar(${off} * r).add(at);
  };
  for (let k = 0; k < ${seconds} * 60; k++) {
    stand();
    sim.player.flight.position.copy(eye).sub(at).applyAxisAngle(up, turn * 0.8).multiplyScalar(1.3).add(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sw.advance(1 / 60);
  }
  stand();
  cam.position.copy(eye);
  cam.up.copy(up);
  cam.lookAt(at);
  cam.updateMatrixWorld();
  sw.view.redraw();
  document.getElementById('hud').style.visibility = 'hidden';
  return 'gun at ' + at.toArray().map(Math.round);
})()`;

/** A raider of `role` built by `side`, alone ahead, kept as `starwake.shown`. */
const GUN_RAIDER = (role, side) => `(() => {
  const sim = starwake.sim, V = sim.player.flight.position.constructor;
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  for (const c of sim.capitals) c.alive = false;
  sim.capitals.length = 0;
  starwake.advance(0.1);
  starwake.shown = sim.spawnEnemy('${role}', new V(0, 0, -400), undefined, 3, ${side ? `{ side: '${side}' }` : '{}'});
  return starwake.shown ? 'ok' : 'FAIL: no ${role}';
})()`;
const RAIDER_GUN = `(() => { const e = starwake.shown, q = e.flight.quaternion, p = e.plan.pivots[0]; return { at: new V(...p.at).applyQuaternion(q).add(e.flight.position), up: new V(0, 1, 0).applyQuaternion(q), fwd: new V(0, 0, -1).applyQuaternion(q), r: e.radius }; })()`;

/** The Carrier alone ahead, and its highest deck gun as GUN_LOOK picks. */
const GUN_CARRIER = `(() => {
  const sim = starwake.sim, V = sim.player.flight.position.constructor;
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  starwake.advance(0.1);
  starwake.shown = sim.spawnEnemy('carrier', new V(0, 0, -900), undefined, 3);
  starwake.advance(0.5);
  return starwake.shown ? 'deck guns ' + sim.enemies.filter((e) => e.alive && e.role === 'deckgun').length : 'FAIL: no carrier';
})()`;
const CARRIER_GUN = `(() => { const host = starwake.shown, t = sim.enemies.filter((e) => e.alive && e.role === 'deckgun' && e.mount?.host === host).sort((a, b) => b.flight.position.y - a.flight.position.y)[0], q = t.flight.quaternion; return { at: t.flight.position.clone(), up: t.mount.normal ? t.mount.normal.clone().applyQuaternion(host.flight.quaternion) : new V(0, 1, 0).applyQuaternion(q), fwd: new V(0, 0, -1).applyQuaternion(host.flight.quaternion), r: t.radius }; })()`;

/** A capital of `design` alone ahead with its parts, at rest. */
const GUN_CAPITAL = (design, side) => `(() => {
  const sim = starwake.sim, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
  sim.invincible = true;
  for (const e of sim.enemies) e.alive = false;
  for (const c of sim.capitals) c.alive = false;
  sim.capitals.length = 0;
  starwake.advance(0.1);
  return sim.warpCapital(new V(0, 0, -1400), new Q(), '${design}', { side: '${side}', parts: true, arrived: true }) ? 'ok' : 'FAIL: no capital';
})()`;
/** Its first part of `role`, or its main battery `n`, as GUN_LOOK picks. */
const PART_GUN = (role, r) => `(() => { const c = sim.capitals[0], p = c.parts.find((x) => x.role === '${role}'); const q = c.flight.quaternion; return { at: p.flight.position.clone(), up: p.mount.normal.clone().applyQuaternion(q), fwd: new V(0, 0, -1).applyQuaternion(q), r: ${r} }; })()`;
const MAIN_GUN = (r) => `(() => { const c = sim.capitals[0], m = c.plan.mounts.find((x) => x.kind === 'main' && x.up[1] > 0.9), q = c.flight.quaternion, up = new V(...m.up).applyQuaternion(q); return { at: new V(...m.pos).applyQuaternion(q).add(c.flight.position).addScaledVector(up, 8), up, fwd: new V(...m.aim).applyQuaternion(q), r: ${r} }; })()`;

const TURRET_SHOTS = [
  { call: GUN_CARRIER },
  { call: GUN_LOOK(CARRIER_GUN, 4.5) }, { shot: 'carrier-close' },
  { call: GUN_LOOK(CARRIER_GUN, 4.5, -1) }, { shot: 'carrier-following' },
  { call: GUN_LOOK(CARRIER_GUN, 16) }, { shot: 'carrier-far' },
  ...[['gunboat', 'compact'], ['gunboat', 'hegemony'], ['gunboat', 'rogue'], ['dropship', 'compact'], ['dropship', 'hegemony'], ['reaver', null]].flatMap(([role, side]) => {
    const tag = `${role}${side ? `-${side}` : ''}`;
    return [
      { call: GUN_RAIDER(role, side) },
      { call: GUN_LOOK(RAIDER_GUN, 0.8) }, { shot: `${tag}-close` },
      { call: GUN_LOOK(RAIDER_GUN, 0.8, -1) }, { shot: `${tag}-following` },
      { call: GUN_LOOK(RAIDER_GUN, 5) }, { shot: `${tag}-far` },
    ];
  }),
  ...[['meridian', 'compact'], ['bastion', 'hegemony']].flatMap(([design, side]) => [
    { call: GUN_CAPITAL(design, side) },
    { call: GUN_LOOK(PART_GUN('pdturret', 8), 3) }, { shot: `${design}-point-close` },
    { call: GUN_LOOK(MAIN_GUN(30), 3) }, { shot: `${design}-main-close` },
    { call: GUN_LOOK(MAIN_GUN(30), 9) }, { shot: `${design}-main-far` },
    ...(design === 'bastion' ? [
      { call: GUN_LOOK(PART_GUN('terracegun', 16), 2.6) }, { shot: `${design}-terrace-close` },
      { call: GUN_LOOK(PART_GUN('terracegun', 16), 14) }, { shot: `${design}-terrace-far` },
      { call: `(() => { const sim = starwake.sim, p = sim.capitals[0].parts.find((x) => x.role === 'terracegun'); starwake.broken = p.flight.position.clone(); starwake.brokenUp = p.mount.normal.clone().applyQuaternion(sim.capitals[0].flight.quaternion); p.alive = false; starwake.advance(3); return 'broken'; })()` },
      { call: GUN_LOOK(`({ at: starwake.broken, up: starwake.brokenUp, fwd: new V(0, 0, -1).applyQuaternion(sim.capitals[0].flight.quaternion), r: 16 })`, 2.6) }, { shot: `${design}-terrace-destroyed` },
    ] : []),
  ]),
];

/** Over your base in the air (--gpu): `air(state)` takes off from it in one of BASE_STATES, all screens away; `from(shot, hour, eye, at, fov, on)` a picture from there, `on` s later. */
const OVER_CAIRN = (() => {
  const air = (state) => ({ call: `(() => { const sw = starwake; sw.showBase('${state}', 'strip'); document.querySelector('.dock-launch').click(); sw.loop.setPaused(true); for (let i = 0; i < 1500 && sw.takeoff?.phase !== 'air'; i++) sw.advance(1 / 60);
    for (const id of ['dock', 'screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none'); sw.sim.invincible = true; return sw.takeoff?.phase === 'air' ? 'ok' : 'FAIL: ' + sw.takeoff?.phase; })()` });
  const from = (shot, hour, eye, at, fov, on = 0) => [{ call: `(() => { const sw = starwake, f = sw.sim.player.flight, c = sw.gfx.camera; sw.day.set(${hour}); if (${on}) sw.view.frame(${on}, 1, f.quaternion);
    for (let i = 0; i < 20; i++) { f.position.set(900, 320, 900); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
    f.position.set(900, 320, 900); c.position.set(${eye}); c.up.set(0, 1, 0); c.lookAt(${at}); c.fov = ${fov}; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.redraw(); return 'ok'; })()` }, { shot }];
  return { air, from };
})();


/** The Gate broken open as the last sector leaves it, cut out of the game's own picture as a black shape: kept as `window.__shape`, a canvas. */
const GATE_SHAPE = `(() => {
  const { sim, boss } = window.__lastBoss, sw = starwake, me = sim.player.flight, V = me.position.constructor, cam = sw.gfx.camera;
  for (let i = 0; i < 400 && !sim.gateWreck; i++) {
    boss.dmg.hull = 0; boss.dmg.staying.heat = 0;
    sim.projectiles.spawn({ pos: (boss.parts.find((p) => p.alive) ?? boss).flight.position.clone(), vel: new V(), damage: 1e6, owner: 'player', life: 0.1, radius: 2 });
    me.position.set(4000, 4000, 4000); me.velocity.set(0, 0, 0);
    sw.advance(1 / 60);
  }
  if (!sim.gateWreck) return 'FAIL: it did not break';
  for (let t = 0; t < 14; t += 1 / 30) { me.position.set(4000, 4000, 4000); me.velocity.set(0, 0, 0); sw.advance(1 / 30); }
  const f = sim.gateWreck.flight, gl = document.getElementById('game'), w = gl.width, h = gl.height, its = [];
  sw.gfx.scene.traverse((o) => { if (o.isGroup && o.children.length > 3 && o.position.distanceTo(f.position) < 5 && o.userData.dispose) its.push(o); });
  if (its.length === 0) return 'FAIL: it stands nowhere';
  const look = (away) => {
    cam.position.set(0.42, 0.3, -1).applyQuaternion(f.quaternion).multiplyScalar(2300).add(f.position); cam.fov = 40; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(f.position); cam.updateMatrixWorld();
    for (const o of its) o.visible = !away;
    sw.view.redraw(); sw.gfx.render();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.drawImage(gl, 0, 0); return x;
  };
  const a = look(false), b = look(true), one = a.getImageData(0, 0, w, h), two = b.getImageData(0, 0, w, h);
  let n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < one.data.length; i += 4) {
    const d = Math.abs(one.data[i] - two.data[i]) + Math.abs(one.data[i + 1] - two.data[i + 1]) + Math.abs(one.data[i + 2] - two.data[i + 2]), on = d > 14, x = (i / 4) % w, y = Math.floor(i / 4 / w);
    one.data[i] = one.data[i + 1] = one.data[i + 2] = 0; one.data[i + 3] = on ? 255 : 0;
    if (on) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (n < 2000) return 'FAIL: nothing of it seen, ' + n + ' of ' + its.length;
  a.putImageData(one, 0, 0);
  const cut = document.createElement('canvas'); cut.width = x1 - x0 + 1; cut.height = y1 - y0 + 1;
  cut.getContext('2d').drawImage(a.canvas, -x0, -y0);
  window.__shape = cut;
  return 'cut ' + cut.width + ' by ' + cut.height;
})()`;
/** A step of the page: you held at `at` in the rogues' space, looking `to` (code), until the camera is behind you; the gangs do not mind you there. */
const inRogueSpace = (at, to) =>({ call: `(() => { const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, thick = sim.plan.litter.ships.find((s) => s.kind === 'thick'), first = sim.plan.litter.ships[0].pieces, way = thick.through.map((p) => new V(...p));
      if (/bow|engines/.test(thick.pieces[0].name)) way.reverse(); // from its open end
      const at = ${at}, dir = ${to}.sub(at).normalize(), yaw = Math.atan2(-dir.x, -dir.z), up = f.quaternion.clone();
      dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true }));
      for (let i = 0; i < 40; i++) { f.position.copy(at); f.quaternion.setFromAxisAngle(new V(0, 1, 0), yaw).multiply(up.setFromAxisAngle(new V(1, 0, 0), Math.asin(dir.y))); starwake.aim.reset(f.quaternion); f.velocity.set(0, 0, 0); sim.gangs.crews.forEach((g) => { g.lingered = 0; }); starwake.advance(0.05); }
      return 'ok'; })()` });
/** A step of the page: you held at `at` on the Breaking Shore, looking `to` (code), until the camera is behind you, all enemies gone. `on(x, z, y)`: off the open hull, x out to its side, z along it in its lengths; `by(x, y, z)`: off the stern of the next hull of the row. */
const onShore = (at, to, stays = 'false') => ({ call: `(() => { const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, { shore } = sim.terrain.plan, [a, b] = shore.through.map((p) => new V(...p)), mid = a.clone().lerp(b, 0.5);
      const on = (x, z, y) => new V(mid.x + x, y, mid.z + z * Math.abs(b.z - a.z)), next = shore.hulls.slice(1).filter((h) => h.name === 'whole' && !h.inland).sort((p, q) => Math.abs(p.pos[2]) - Math.abs(q.pos[2]))[0], by = (x, y, z) => new V(next.pos[0] + 440 * next.size + x, y, next.pos[2] + z);
      const at = ${at}, dir = ${to}.sub(at).normalize(), yaw = Math.atan2(-dir.x, -dir.z), up = f.quaternion.clone();
      for (const e of [...sim.enemies]) if (!(${stays})) e.flight.position.set(0, -4000, 0);
      dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true }));
      for (let i = 0; i < 40; i++) { f.position.copy(at); f.quaternion.setFromAxisAngle(new V(0, 1, 0), yaw).multiply(up.setFromAxisAngle(new V(1, 0, 0), Math.asin(dir.y))); starwake.aim.reset(f.quaternion); f.velocity.set(0, 0, 0); starwake.advance(0.05); }
      return 'ok'; })()` });
/** What the Bloom's digger is shown drilling, and page code for which `e` that is. */
const DIGGER_AT = {
  tower: ['the tower', "e.stand?.id === 'tower'"], house: ['the homes', "e.stand?.id === 'homes'"], power: ['the power house', "e.stand?.id === 'power'"], generator: ['the shield generator', "e.role === 'generator'"], battery: ['a gun battery', "e.role === 'battery'"],
  wall: ['the wall', "e === d.pack.section"], gate: ['the gate', "e === gate()"],
};
/** A page step for the new looks: \`sw\`, \`sim\`, \`V\`, \`stage\` (open space above the start), \`step(seconds)\`, \`clear()\` and \`look(at, off, lift)\`: the camera \`off\` from \`at\`. */
const NEW_LOOK = (body) => ({ call: `(() => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, cam = sw.gfx.camera;
  sw.loop.setPaused(true); document.getElementById('hud').style.display = 'none';
  const stage = window.__stage ??= f.position.clone().add(new V(0, 60, -200));
  const step = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) sw.advance(1 / 60); };
  const clear = () => { for (const e of [...sim.enemies, ...sim.wing]) e.alive = false; step(1 / 30); };
  const look = (at, off, lift = 0.35) => {
    cam.position.copy(at).add(new V(0.7, lift, 0.65).normalize().multiplyScalar(off));
    cam.fov = 55; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(at); cam.updateMatrixWorld();
    for (let i = 0; i < 30; i++) sw.view.frame(1 / 60, 1, sw.aim.quaternion, 0); cam.position.copy(at).add(new V(0.7, lift, 0.65).normalize().multiplyScalar(off)); cam.lookAt(at); cam.updateMatrixWorld(); sw.view.redraw(); // frames first: a thing just spawned is not drawn at once
  };
  ${body};
  return 'ok';
})()` });
const NEW_LOOKS_SPACE = [
  NEW_LOOK("clear(); window.__fins = sim.spawnGroup('needlefin', stage.clone()); if (!window.__fins?.length) return 'FAIL: no shoal'; step(0.5); look(window.__fins[0].flight.position, 12)"), { shot: 'needlefin-near' },
  NEW_LOOK('look(window.__fins[0].flight.position, 300)'), { shot: 'needlefin-shoal-300' },
  ...['hegemony', 'compact', 'rogue'].flatMap((navy) => [
    NEW_LOOK(`clear(); const e = sim.spawnEnemy('burner', stage.clone(), f.quaternion.clone(), 7, { side: '${navy}' }); if (!e) return 'FAIL: no burner'; step(1 / 30); e.flight.position.copy(stage); look(stage, e.radius * 3.5)`),
    { shot: `burner-${navy}` },
  ]),
  NEW_LOOK("clear(); const e = sim.spawnEnemy('gunboat', stage.clone()); if (!e) return 'FAIL: no gunboat'; e.arrival = 0; step(1 / 30); sim.wakeWreck(e); step(1 / 30); const h = sim.enemies.find((x) => x.alive && x.role === 'husk'); if (!h) return 'FAIL: no husk'; window.__husk = h; look(h.flight.position, h.radius * 3.5)"),
  { shot: 'husk-0s' },
  ...[2, 4, 6].flatMap((t) => [NEW_LOOK('step(2); look(window.__husk.flight.position, window.__husk.radius * 3.5)'), { shot: `husk-${t}s` }]),
  NEW_LOOK("clear(); sim.pods.length = 0; sim.pods.push({ mate: null, ship: -1, callsign: 'Pod', pos: stage.clone(), state: 'adrift' }); look(stage, 9)"), { shot: 'pod-near' },
  NEW_LOOK('look(stage, 160)'), { shot: 'pod-far' },
];
/** The wingman drone, docked and flying, and the decoy beacon, thrown: a Wayfarer fitted with both. */
const NEW_LOOKS_MODULES = (side, sector) => [
  { click: '#screen' }, { call: `(() => { document.querySelector('${SIDE_CHOICE(side)}')?.click(); return 'side'; })()` }, { wait: 400 },
  { call: FITTED('wayfarer', 'pulse', ['seeker'], ['drone', 'decoy']) }, { wait: 2500 },
  { click: '#screen' }, { call: `(() => { document.querySelector('${SIDE_CHOICE(side)}')?.click(); return 'side'; })()` }, { wait: 900 },
  ...launchFromDock(sector), ...invincible,
  NEW_LOOK('clear(); step(0.5); look(f.position, sim.player.radius * 2.6, 0.8)'), { shot: 'drone-docked' },
  NEW_LOOK("sim.player.modules[0].active = 99; step(1.5); if (!sim.drone.active) return 'FAIL: no drone'; look(sim.drone.pos, 7)"), { shot: 'drone-flying' },
  { call: `(() => { starwake.sim.player.consumables = [{ id: 'decoy', count: 1 }]; starwake.sim.player.pick = 0; return 'ok'; })()` }, { key: 'KeyF' },
  NEW_LOOK("step(0.15); if (!sim.decoy) return 'FAIL: no decoy'; look(sim.decoy.flight.position, 8)"), { shot: 'decoy-thrown' },
  NEW_LOOK('step(2); look(sim.decoy.flight.position, 8)'), { shot: 'decoy-2s' },
];
/** The station a defend sector holds, in your navy's look. */
const NEW_LOOKS_STATION = (side, sector) => [
  { call: JUMP(sector, JSON.stringify({ territory: { kind: 'yours', sides: [side === 'compact' ? 'hegemony' : 'compact'] }, mix: { kind: 'defend', wing: 0 }, planet: false, twist: null, capital: null, battle: null }), 'Boolean(starwake.sim.station)') },
  { settle: 1 },
  NEW_LOOK('step(0.5); look(sim.station.flight.position, sim.station.radius * 3)'), { shot: 'station-near' },
  NEW_LOOK('look(sim.station.flight.position, sim.station.radius * 12)'), { shot: 'station-far' },
];

/** Page code of 'nebula-place': the nebula of `seed`, and in it `by`, what you look at (`eye`; `flank`: a pillar at the lane's height, where most fights are; `pillar`: its foot in the sea), from `off` past its skin (`at`); `hold(at, eye)`: you there, facing it. */
const NEBULA_AT = (seed, by, off) => `const sw = starwake; sw.nebula(${seed}); sw.loop.setPaused(true); const { sim } = sw, place = sim.plan.place, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  const near = (list) => list.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]))[0], { from, to } = place.bolts[0];
  const c = '${by}' === 'arch' ? near(place.pillars.flatMap((p) => p.spine).filter((c) => c[1] > 250)) : '${by}' === 'bolt' ? [...from.map((v, i) => (v + to[i]) / 2), 0] : near('${by}' === 'flank' ? place.pillars.flatMap((p) => p.spine.slice(1)).filter((c) => Math.abs(c[1]) < 160) : place.pillars.map((p) => p.spine[1]));
  const eye = '${by}' === 'arch' ? new V(c[0], c[1] - 200, c[2]) : new V(c[0], c[1] + 120, c[2]), at = '${by}' === 'arch' ? new V(c[0], 0, c[2] + c[3] + 160) : new V(-c[0], 0, -c[2]).normalize().multiplyScalar(c[3] + ${off}).add(eye);
  const hold = (at, eye) => { f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, eye, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); };`;
/** …a fight of `who` (navy or bloom) before its nearest pillar, both sides shooting, with a drop of two kinds. */
const NEBULA_FIGHT = (seed, who) => [{ call: `(() => { ${NEBULA_AT(seed, 'flank', 620)}
  hold(at, eye); sw.advance(0.5); for (const e of sim.enemies) e.flight.position.set(0, -4000, 0);
  const out = eye.clone().sub(at).normalize(), side = new V(-out.z, 0, out.x), kinds = '${who}' === 'navy' ? [['dart', 'compact'], ['strafer', 'hegemony'], ['gunboat', 'compact'], ['frigate', 'hegemony'], ['dart', 'hegemony']] : [['skimmer'], ['striker'], ['leech'], ['gunner'], ['skimmer']];
  kinds.forEach(([kind, of], i) => sim.spawnEnemy(kind, at.clone().addScaledVector(out, [130, 210, 260, 380, 300][i]).addScaledVector(side, [-40, 60, -90, 70, 5][i]).add(new V(0, [20, 34, 10, 50, 62][i], 0)), undefined, 5 + i, { side: of ?? 'bloom' }));
  ['hull', 'seed'].forEach((kind, i) => sim.addPickup(kind, at.clone().addScaledVector(out, 90).addScaledVector(side, i ? 34 : -34).add(new V(0, -8, 0)), new V()));
  sw.input.fire = true; for (let i = 0; i < 150; i++) { hold(at, eye); sw.input.secondary = '${who}' === 'navy' && i === 110; sw.advance(1 / 60); } sw.input.fire = false; return sim.enemies.filter((e) => e.alive).length + ' foes'; })()` }, { shot: `${seed}-${who}`, say: `Seed ${seed}: ${who}` }];
/** …the same six foes of `who`, two each at 150, 300 and 500, in this nebula and in today's (`now`) from one place, and that place without them: to compare how well each is seen. Says where each stands in the picture. */
const NEBULA_SEEN = (seed, who) => ['new', 'now'].flatMap((how) => [{ call: `(() => { ${how === 'new' ? `${NEBULA_AT(seed, process.env.DEEP ? 'pillar' : 'flank', 620)} window.nebulaSeen = { at, eye };` : `const sw = starwake, { at, eye } = window.nebulaSeen; sw.nebula(${seed}, { place: false }); sw.loop.setPaused(true);
  const { sim } = sw, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor; const hold = (at, eye) => { f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, eye, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); };`}
  document.getElementById('hud').style.visibility = 'hidden'; hold(at, eye); sw.advance(0.5); for (const e of sim.enemies) e.flight.position.set(0, -4000, 0);
  const out = eye.clone().sub(at).normalize(), side = new V(-out.z, 0, out.x).normalize(), kinds = '${who}' === 'navy' ? [['dart', 'compact'], ['dart', 'hegemony'], ['strafer', 'compact'], ['strafer', 'hegemony'], ['gunboat', 'compact'], ['gunboat', 'hegemony']] : [['skimmer'], ['striker'], ['leech'], ['gunner'], ['skimmer'], ['striker']];
  const foes = kinds.map(([kind, of], i) => sim.spawnEnemy(kind, new V(), undefined, 5 + i, { side: of ?? 'bloom' })), spots = foes.map((e, i) => { const far = [150, 300, 500][i >> 1]; return at.clone().addScaledVector(out, far).addScaledVector(side, far * (i % 2 ? 0.34 : -0.34) * (1 - 0.3 * (i >> 1))).add(new V(0, far * [0.02, 0.16, 0.3][i >> 1], 0)); });
  const stand = window.nebulaStand = (away) => { for (let n = 0; n < 20; n++) { hold(at, eye); foes.forEach((e, i) => { e.flight.position.copy(spots[i]); if (away) e.flight.position.y -= 4000; e.flight.velocity.set(0, 0, 0); e.flight.quaternion.setFromRotationMatrix(new M().lookAt(spots[i], at.clone().addScaledVector(side, 90), new V(0, 1, 0))); }); sw.advance(1 / 60); } };
  stand(false); const { camera } = sw.gfx; camera.updateMatrixWorld(); return 'at ' + foes.map((e) => { const q = e.flight.position.clone().project(camera); return Math.round((q.x + 1) * innerWidth / 2) + ',' + Math.round((1 - q.y) * innerHeight / 2); }).join(' '); })()` },
  { shot: `${seed}-${who}-${how}`, say: `Seed ${seed}: ${who}, ${how}` }, { call: 'window.nebulaStand(true)' }, { shot: `${seed}-${who}-${how}-bare`, say: 'without them' }]);
/** …six frames a tenth of a second apart at 110 a second: in under the arch, along a canyon's wall (`flank`), or across from a bolt. */
const NEBULA_PAST = (seed, by) => [0, 1, 2, 3, 4, 5].flatMap((n) => [{ call: `(() => { ${n ? 'const { hold, at, eye, step, sw } = window.nebulaPast;' : `${NEBULA_AT(seed, by, by === 'flank' ? 170 : 260)} document.getElementById('hud').style.visibility = 'hidden'; for (const e of sim.enemies) e.flight.position.set(0, -4000, 0);
  const out = eye.clone().sub(at).normalize(), step = '${by}' === 'arch' ? out.clone().setY(0).multiplyScalar(11) : new V(-out.z, 0, out.x).multiplyScalar(11); if ('${by}' === 'flank') eye.copy(at).addScaledVector(step, 30).addScaledVector(out, 130); hold(at, eye); sw.advance(0.5); sim.time = Math.ceil(sim.time / 5.3) * 5.3 + 3.7 - 0.15; window.nebulaPast = { hold, at, eye, step, sw };`}
  for (let i = 0; i < 6; i++) { at.addScaledVector(step, 1 / 6); eye.addScaledVector(step, 1 / 6); hold(at, eye); sw.advance(1 / 60); } return 'ok'; })()` }, { shot: `${seed}-${by}-${n}`, say: `${by}, ${n / 10} s` }]);

export const SCENARIOS = {
  'rogue-space': {
    describe: "the rogues' space (Tab+Home; `--seed` lays it out): from the seat as you come in, back along the lane, in the mouth of a thick place, inside it, beside the first ship and from afar; `BARE=1`: without the HUD",
    steps({ side, sector, seed }) {
      const views = [
        ['seat', 'new V(0, 0, 0)', 'new V(0, 0, -100)', 'As you come in'],
        ['lane', 'new V(0, 20, 690)', 'new V(0, 10, 0)', 'Back along the lane'],
        ['mouth', 'way[0].clone().lerp(way[1], 0.25)', 'way.at(-1).clone()', 'At a thick place'],
        ['through', 'way[1].clone()', 'way.at(-1).clone()', 'Inside it'],
        ['beside', 'new V(...first[1].pos).multiplyScalar(0.55)', 'new V(...first[1].pos)', 'Beside the first ship'],
        ['afar', 'new V(760, 430, 1050)', 'new V(0, -40, -560)', 'From afar'],
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector ?? 6), ...invincible,
        { call: `(() => { starwake.loop.setPaused(true); starwake.rogueSpace(${seed ?? 3}); ${process.env.BARE ? "document.getElementById('hud').style.visibility = 'hidden';" : ''} return starwake.sim.plan.environment === 'rogue' ? 'ok' : 'FAIL: ' + starwake.sim.plan.environment; })()` }, { settle: 1 },
        ...views.flatMap(([name, at, to, say]) => [inRogueSpace(at, to), { shot: name, say }]),
      ];
    },
  },
  'rogue-world': {
    describe: "the world under the rogues' space as you come down to it (`--seed`): from the middle, half way and just above its air, straight down; its edge from the middle, from its air and from high above; `BARE=1`: without the HUD",
    steps({ side, sector, seed }) {
      const way = (along, aside = 0) => `new V(-0.156, -0.934, -0.322).multiplyScalar(${along}).add(new V(0.9, -0.15, 0).multiplyScalar(${aside}))`;
      const views = [
        ['middle', 'new V(0, 0, 0)', way(100), 'From the middle, straight down'],
        ['halfway', way(700), way(800), 'Half way to its air'],
        ['air', way(1300), way(1400), 'Just above its air'],
        ['middle-edge', 'new V(0, 0, 0)', way(40, 100), 'Its edge from the middle'],
        ['air-edge', way(1300), way(1340, 100), 'Its edge from just above its air'],
        ['above', way(-1500), way(-1460, 100), 'Its edge from high above, where it has drawn in'],
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector ?? 6), ...invincible,
        { call: `(() => { starwake.loop.setPaused(true); starwake.rogueSpace(${seed ?? 3}); ${process.env.BARE ? "document.getElementById('hud').style.visibility = 'hidden';" : ''} return starwake.sim.plan.environment === 'rogue' ? 'ok' : 'FAIL: ' + starwake.sim.plan.environment; })()` }, { settle: 1 },
        ...views.flatMap(([name, at, to, say]) => [inRogueSpace(at, to), { shot: name, say }]),
      ];
    },
  },
  richer: {
    describe: 'rough pictures of richer places beside today (--gpu; PLACE=ring|canyon|moon|ice|belt|lava|city|bloomworld|twilight|cloudsea|mirror|harvest|pillars|wrecks|ocean|forest|rocky|blackhole|comet|twins): today from the first eye, then the draft (render/drafts/) from three places; ONLY=first,near,third,within,today for some; COST=<n>: the milliseconds a frame with and without the draft\'s n-th part',
    sheet: { columns: 2, kb: 900 },
    steps({ side, seed }) {
      const place = process.env.PLACE ?? 'harvest', only = (process.env.ONLY ?? 'today,first,near,third,within').split(',');
      // Each: the sector it is of, what today is looked at, its three views, and those without your ship in them.
      const [env, face, views, bare = ''] = {
        ring: ['ringed', 'new V(...(sim.plan.planets[0]?.pos ?? [0, 0, -9000]))', [['first', [0, 6, 60], [100, -8, -600], 'As you arrive'], ['near', [-160, 15, -240], [-330, -30, -560], 'At the ice works'], ['third', [330, 40, -560], [-420, -60, -600], 'From a third side']], 'near third'],
        canyon: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [0, 150, 900], [-60, 70, -200], 'As you arrive'], ['near', [130, 190, 290], [-25, -10, -30], 'At the pumping town'], ['third', [-285, 42, -660], [-255, 86, -260], 'From a third side']], 'near third'],
        twilight: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [-250, 232, 700], [60, 135, -150], 'As you arrive'], ['near', [-330, 150, 130], [40, 165, -330], 'At the city on rails, from its dark side'], ['third', [500, 190, -860], [-120, 160, -400], 'From the burning side']], 'near third'],
        cloudsea: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [-70, 520, 900], [40, 430, -420], 'As you arrive'], ['near', [-150, 545, -20], [90, 490, -330], 'At the monastery on the cliff'], ['third', [1010, 330, -470], [-300, 420, -590], 'Under the bridges, into the sun']], 'near third'],
        mirror: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [-30, 84, 560], [30, 62, -820], 'As you arrive'], ['near', [-120, 52, -400], [-520, 175, -860], 'At the foot of the gate'], ['third', [820, 46, 60], [1500, 200, -900], 'Among the stranded ships, toward the moon']], 'near third'],
        moon: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [-130, 215, 760], [-345, 160, -300], 'As you arrive'], ['near', [222, 70, 232], [-60, 42, -95], 'At the moon base'], ['third', [10, 66, -545], [-395, 190, -1190], 'Up the launch rail']], 'near third'],
        ice: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [345, 200, 560], [-10, 222, -500], 'As you arrive'], ['near', [330, 48, -290], [75, 105, -760], 'At the frozen falls'], ['third', [303, -48, 540], [168, -2, 20], 'Down the crevasse']], 'near third'],
        belt: ['belt', 'new V(...(sim.plan.planets[0]?.pos ?? [0, 0, -9000]))', [['first', [0, 60, 760], [20, -30, -500], 'As you arrive'], ['near', [-170, -25, -80], [170, -45, -420], 'At the boring machine'], ['third', [-925, -140, -328], [800, -10, -850], 'Out of the tunnel']], 'near third'],
        lava: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [25, 150, 500], [50, 135, -420], 'As you arrive'], ['near', [262, 208, -125], [18, 150, -450], 'At the foundry'], ['third', [375, 62, -600], [-60, 165, -400], 'From beside the falls']], 'near third'],
        city: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [-30, 128, 800], [-110, 560, -1250], 'As you arrive'], ['near', [-470, 330, -560], [60, 560, -1250], 'At the great tower'], ['third', [560, 150, -820], [-60, 260, -1300], 'From the ring road']], 'near third'],
        bloomworld: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [0, 150, 860], [0, 250, -1380], 'As you arrive'], ['near', [-330, 300, -420], [60, 430, -1380], 'At the great shell'], ['third', [615, 320, -790], [-80, 400, -1230], 'Beside it, over the pools']], 'near third'],
        harvest: ['corona', 'new V(...sim.plan.star.pos)', [['first', [0, 60, 90], [20, 60, -1000], 'As you arrive'], ['near', [-130, 110, -700], [-520, 230, -1150], 'Before the mirrors'], ['within', [150, 60, -450], [500, 330, -1180], 'In their shade']]],
        pillars: ['nebula', 'new V(0, 0, -1000)', [['first', [0, 0, 0], [0, 130, -1000], 'As you arrive'], ['near', [-120, -150, -420], [300, 70, -760], 'At the lighthouse'], ['within', [-200, 300, -1300], [300, 200, -2400], 'Between the pillars']], 'near'],
        wrecks: ['wrecks', 'new V(0, 0, -1000)', [['first', [90, 130, 1000], [30, 70, 0], 'As you arrive'], ['near', [225, 25, 375], [10, 0, 0], 'At the wound'], ['within', [-640, -190, 330], [90, 120, -90], 'From a third side']], 'near'],
        ocean: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [60, 112, 530], [55, 128, -100], 'As you arrive'], ['near', [120, 62, 190], [-30, 92, -90], 'At the harbour'], ['within', [735, 88, -388], [300, 122, -211], 'Through the arch']]],
        forest: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [14, 168, 215], [0, 128, -430], 'As you arrive'], ['near', [-112, 74, -150], [34, 92, -430], 'At the broken dam'], ['within', [96, 46, -215], [-120, 118, 330], 'Under the crowns, back down the valley']]],
        rocky: ['', 'at.clone().add(new V(-60, -80, -1100))', [['first', [-170, 262, 470], [-10, 125, -420], 'As you arrive'], ['near', [-385, 132, -200], [40, 128, -560], 'At the hung dish'], ['within', [-420, 40, -90], [60, 130, 430], 'What they all listen to']]],
        comet: ['corona', 'new V(0, 0, -1000)', [['first', [0, 0, 0], [75, 75, -1000], 'As you arrive'], ['near', [430, 470, -1010], [-20, 640, -1700], 'At the hunters'], ['within', [480, 125, -825], [0, 480, -1700], 'Out of a shell of ice']], 'within'],
        twins: ['corona', 'new V(0, 0, -1000)', [['first', [-250, 240, -260], [-250, -190, -2700], 'As you arrive'], ['near', [-700, 420, -1750], [30, -60, -2760], 'At the ring'], ['within', [1080, 560, -2120], [-420, -330, -2850], 'Down the rope to the sea']]],
        blackhole: ['corona', 'new V(0, 0, -1000)', [['first', [0, 0, 0], [-210, 5, -1000], 'As you arrive'], ['near', [-748, -51, -663], [-509, -140, -1021], 'Where it was torn'], ['within', [-310, -81, -1114], [-366, -31, -1794], 'Along the stream']]],
      }[place];
      const today = env
        ? [{ call: JUMP(6, JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedFor(env, seed ?? 5) }), `starwake.sim.plan.environment === '${env}'`) }]
        : { city: SURFACE('city'), bloomworld: SURFACE('alien'), ocean: SURFACE('ocean'), forest: SURFACE('forest'), rocky: SURFACE('rocky') }[place] ?? [{ call: `(() => { starwake.run.sectorSeed = 5; return starwake.groundWar('push', 8, false, '${{ ice: 'ice', lava: 'lava' }[place] ?? 'desert'}') ? 'ok' : 'FAIL'; })()` }];
      return [
        ...launchRun(side, 6), ...invincible, ...today, { settle: 5 },
        { call: `(() => { const sw = starwake, { sim } = sw; sw.loop.setPaused(true); document.getElementById('hud').style.visibility = 'hidden'; const f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor; for (const e of [...sim.enemies]) e.flight.position.set(0, -4000, 0);
          const at = f.position.clone(); ${env ? '' : 'at.y = sim.terrain.surfaceAt(at.x, at.z) + 150;'} const to = ${face}; for (let i = 0; i < 40; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } return 'ok'; })()` },
        ...(only.includes('today') && !['moon', 'twilight', 'cloudsea', 'mirror'].includes(place) ? [{ shot: 'today', say: 'Today' }] : []),
        { call: `(window.__draft = starwake.draft('${place}'), 'ok')` },
        ...views.filter(([name]) => only.includes(name)).flatMap(([name, from, to, say]) => [{ call: `(() => { const said = window.__draft.look(${JSON.stringify(from)}, ${JSON.stringify(to)}, 40, ${!bare.split(' ').includes(name)}); console.log(said); return said; })()` }, { shot: name, say }, ...(process.env.COST ? [{ call: `window.__draft.cost(${process.env.COST})` }] : [])]),
      ];
    },
  },
  'lava-country': {
    describe: 'the lava country (src/gen/places/lava.js, off in play) as six seeds land on it, in its own look (src/render/places/lava.js; --gpu; SEEDS=1,2,3; CLOSE=1: the foundry of those with one, near, from two sides, and of the others the first and the last of what is left about; CLOSE=plain: the nearest tilted slab, heap and open tube too): each from the eye of a ship on its way in, high enough to read the land. `node tests/tools/landmap.mjs` draws its maps',
    sheet: { columns: 2, kb: 900 },
    steps({ side }) {
      const seeds = process.env.SEEDS?.split(',').map(Number) ?? [1, 2, 3, 4, 5, 9], HIGH = Number(process.env.HIGH ?? 330);
      // What each region is looked at for, `to` and from how far `off`: the lake in its walls, where the rivers meet the sea, the stair, the thick of the cones.
      const looks = `{ caldera: (c) => [c.views[0], 1000], rivers: (c) => [c.views[seen], 820], basalt: (c) => [c.views[0], 820], vents: (c) => [c.views[0], 760] }`;
      return [
        ...launchRun(side, 6), ...invincible,
        ...seeds.flatMap((seed, i) => (process.env.CLOSE ? [[-120, 30, 330], [300, -45, 190], ...(process.env.CLOSE === 'plain' ? ['slab', 'heap', 'tube'] : [])] : [null]).flatMap((side, v) => {
          const { kind } = planLava(seed).region, seen = seeds.slice(0, i).filter((s) => planLava(s).region.kind === kind).length; // (a second of the rivers: where they meet, not where they end)
          return [
            { call: `starwake.country(${seed})` }, { settle: 2 },
            { call: `(() => { const sw = starwake, { sim } = sw, land = sim.terrain, country = land.plan.country, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor; sw.loop.setPaused(true); document.getElementById('hud').style.visibility = 'hidden';
              for (const e of sim.enemies) e.flight.position.set(0, -4000, 0);
              const seen = ${seen}, [to, off] = (${looks})[country.region.kind](country), near = Math.hypot(to.x, to.z) || 1, at = new V(to.x - to.x / near * off, 0, to.z - to.z / near * off), eye = new V(to.x, land.surfaceAt(to.x, to.z) + 30, to.z); at.y = land.surfaceAt(at.x, at.z) + ${HIGH};
              const w = country.works, side = ${JSON.stringify(side)}; if (w && side && typeof side !== 'string') { const s = Math.sin(w.yaw), k = Math.cos(w.yaw); at.set(w.x + w.size * (side[0] * k + side[2] * s), w.y + w.size * side[1], w.z + w.size * (side[2] * k - side[0] * s)); eye.set(w.x, w.y + 40 * w.size, w.z); }
              const t = typeof side !== 'string' && !w && side && sim.countryWorks.at(${v ? -1 : 0})?.plan; if (t) { const way = t.yaw + 0.6, off = t.reach * 1.7 + 25; at.set(t.x + Math.sin(way) * off, t.y + t.reach * 0.75 + 12, t.z + Math.cos(way) * off); at.y = Math.max(at.y, land.surfaceAt(at.x, at.z) + 12); eye.set(t.x, t.y + (t.kind === 'lookout' ? 32 : 8), t.z); }
              if (typeof side === 'string') { let b = null; const go = (x, y, z) => { if (!b || Math.hypot(x, z) < Math.hypot(b.x, b.z)) b = { x, y, z }; }; // the nearest of what breaks the plain up (src/render/places/lavaplain.js)
                sw.gfx.scene.traverse((o) => { const g = o.geometry?.attributes, own = o.material?.uniforms; if (side === 'slab' && o.isInstancedMesh && g.position.count === 72) for (let i = 0; i < o.count; i++) go(...o.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15)); else if (side !== 'slab' && own?.uGlass && g.aOn) for (let i = 0; i < g.aOn.count; i += 7) if (side === 'heap' ? g.aOn.getX(i) === 1 : Math.abs(g.aOn.getX(i) - 0.55) < 0.01 && g.aOn.getZ(i) > 0.2) go(g.position.getX(i), g.position.getY(i), g.position.getZ(i)); });
                if (b) { at.set(b.x + 62, b.y + 34, b.z + 62); at.y = Math.max(at.y, land.surfaceAt(at.x, at.z) + 20); eye.set(b.x, b.y, b.z); } }
              for (let i = 0; i < 40; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, eye, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } return '${kind}'; })()` },
            { shot: `${seed}-${kind}${side ? `-close${v + 1}` : ''}`, say: `Seed ${seed}: ${{ caldera: 'the caldera', rivers: 'rivers', basalt: 'the basalt stairs', vents: 'cones and vents' }[kind]}` },
          ];
        })),
      ];
    },
  },
  'nebula-place': {
    describe: 'the nebula of its layout (src/gen/places/nebula.js, off in play) in its own look (src/render/places/nebula.js; --gpu), one of each stand from where you come in, down the lane, as lightning strikes (SEEDS=1,2,3: these, neighbours being alike; CLOSE=1: under the arch, at the lighthouse, by a pillar, and ships before the gas; CLOSE=fight: navies and the Bloom shooting before the violet, the rose and the orange gas; CLOSE=motion: six frames a tenth of a second apart along the canyon\'s wall, under the arch and by a bolt; CLOSE=seen: six foes before the gas, here and in the nebula as played, for tests/tools/seenfoes.py)',
    sheet: { columns: process.env.CLOSE === 'motion' ? 6 : 2, kb: 900 },
    steps({ side }) {
      const closes = [[0, 'arch'], [300, 'lighthouse'], [30, 'pillar'], [60, 'ships'], [300, 'ships']];
      if (process.env.CLOSE === 'fight') return [...launchRun(side, 6), ...invincible, ...[60, 0, 30].flatMap((seed) => ['navy', 'bloom'].flatMap((who) => NEBULA_FIGHT(seed, who)))];
      if (process.env.CLOSE === 'seen') return [...launchRun(side, 6), ...invincible, ...(process.env.SEEDS?.split(',').map(Number) ?? [60, 0, 30]).flatMap((seed) => ['navy', 'bloom'].flatMap((who) => NEBULA_SEEN(seed, who)))];
      if (process.env.CLOSE === 'motion') return [...launchRun(side, 6), ...invincible, ...[[30, 'flank'], [0, 'arch'], [30, 'bolt']].flatMap(([seed, by]) => NEBULA_PAST(seed, by))];
      const looks = process.env.CLOSE ? closes : (process.env.SEEDS?.split(',').map(Number) ?? [30, 60, 0, 300, 450, 150]).map((seed) => [seed, 'start']);
      return [
        ...launchRun(side, 6), ...invincible,
        ...looks.flatMap(([seed, look]) => [
          { call: `starwake.nebula(${seed})` }, { settle: 2 },
          { call: `(() => { const sw = starwake, { sim } = sw, place = sim.plan.place, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, look = '${look}'; sw.loop.setPaused(true); document.getElementById('hud').style.visibility = 'hidden';
            for (const e of sim.enemies) e.flight.position.set(0, -4000, 0);
            const { points } = place.lane, at = new V(...points[0]), eye = new V(...points[2]), house = place.lighthouse;
            if (look === 'arch') { const top = place.pillars.flatMap((p) => p.spine).filter((c) => c[1] > 250).sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]))[0]; eye.set(top[0], top[1] - 200, top[2]); at.set(top[0], 0, top[2] + 700); }
            if (look === 'lighthouse' && house) { eye.set(...house.at); at.copy(eye).add(new V(300, 60, 560).multiplyScalar(house.size)); eye.y += 130 * house.size; }
            if (look === 'pillar') { const c = place.pillars.map((p) => p.spine[1]).sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]))[0]; eye.set(c[0], c[1] + 120, c[2]); at.copy(eye).add(new V(-c[0], 0, -c[2]).normalize().multiplyScalar(c[3] + 340)); }
            const foes = look === 'ships' ? ['reaver', 'mimic', 'dart', 'burner', 'gunboat'].map((kind) => sim.spawnEnemy(kind, new V(), undefined, 5)) : [], out = new V().copy(eye).sub(at).normalize();
            const strike = 1.6 - 0.05, hold = () => { f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, eye, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion);
              foes.forEach((e, i) => { e.flight.position.copy(at).addScaledVector(out, 90 + 60 * i).add(new V(-out.z, 0, out.x).multiplyScalar([-34, 30, 64, -84, 8][i])).add(new V(0, [22, 26, 2, 6, 44][i], 0)); e.flight.velocity.set(0, 0, 0); e.flight.quaternion.copy(f.quaternion).multiply(new f.quaternion.constructor(0, 1, 0, 0)); }); };
            sim.time = Math.ceil(sim.time / 5.3) * 5.3 + 5.3 - strike - 0.5; for (let i = 0; i < 35; i++) { hold(); sw.input.fire = look === 'ships'; sw.advance(1 / 60); } sw.input.fire = false; return place.stand + (house ? ' with a lighthouse' : ''); })()` },
          { shot: `${seed}-${look}`, say: `Seed ${seed}: ${look}` },
        ]),
      ];
    },
  },
  'rogue-boss': {
    describe: "the prison barge, the end of the rogues' space (`--seed` lays it out): as she comes, from the seat and turned to her; then among the wrecks in each of her stages, a riot line and a round of elites on their way, and her end; `BARE=1`: without the HUD",
    steps({ side, sector, seed }) {
      // One step: her hull at `left` of it, till `until` (code, of `b`, her) or `most` seconds; then you held at (x, y, z) off her in her own lengths' frame, looking at her; `each`: done on the way (either wave may come first: the line is asked for).
      const at = (left, until, most, [x, y, z], each = '') => ({ call: `(() => { const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor, b = sim.boss, turn = new Q(), eye = new V(), dir = new V(), over = new V(0, 1, 0);
        const hold = () => { eye.set(${x}, ${y}, ${z}).applyQuaternion(b.flight.quaternion).add(b.flight.position); dir.copy(b.flight.position).sub(eye).normalize(); f.position.copy(eye); f.velocity.set(0, 0, 0);
          f.quaternion.setFromAxisAngle(over, Math.atan2(-dir.x, -dir.z)).multiply(turn.setFromAxisAngle(new V(1, 0, 0), Math.asin(dir.y))); starwake.aim.reset(f.quaternion); };
        dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true }));
        let t = 0; for (; t < ${most} && !(t > 2 && (${until})); t += 0.25) { b.dmg.hull = b.dmg.hullMax * ${left}; b.phase = ${Math.min(4, 5 - Math.ceil(left * 4))}; ${each} hold(); starwake.advance(0.25); }
        for (let i = 0; i < 12; i++) { hold(); starwake.advance(0.05); }
        return (${until}) ? 'ok' : 'FAIL: not in ${most} s'; })()` });
      const seat = (until, most) => ({ call: `(() => { const sim = starwake.sim; for (let t = 0; t < ${most} && !(${until}); t += 0.2) starwake.advance(0.2); return (${until}) ? 'ok' : 'FAIL: not in ${most} s'; })()` });
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector ?? 6), ...invincible,
        { call: `(() => { starwake.loop.setPaused(true); ${process.env.BARE ? "document.getElementById('hud').style.visibility = 'hidden';" : ''} starwake.rogueSpace(${seed ?? 3}, { leg: 'orbit' }); starwake.loop.setPaused(true); return starwake.run.boss === 'barge' ? 'ok' : 'FAIL: ' + starwake.run.boss; })()` }, { settle: 1 },
        seat('sim.time > 2', 10), { shot: 'warned', say: 'As she is warned of' },
        seat('sim.boss', 12), seat('sim.time > 5.5', 4), { shot: 'arrives', say: 'She is in, from the seat' },
        // you turn to her where you are, by the arrow or by eye
        { call: `(() => { const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor;
          for (let i = 0; i < 20; i++) { const dir = sim.boss.flight.position.clone().sub(f.position).normalize();
            f.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-dir.x, -dir.z)).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), Math.asin(dir.y))); starwake.aim.reset(f.quaternion); starwake.advance(0.05); }
          return 'ok'; })()` }, { shot: 'come', say: 'Turned to her' },
        at(1, 't > 12', 14, [620, 240, -420]), { shot: 'first', say: 'Her first stage' },
        at(0.7, "b.ai.line.mode === 'stands'", 60, [420, 260, 520], "b.ai.waves.kind ??= 'line';"),
        { call: `(() => { const sim = starwake.sim, f = sim.player.flight, l = sim.boss.ai.line, V = f.position.constructor, Q = f.quaternion.constructor; for (let i = 0; i < 24; i++) { const dir = l.way.clone().negate(); f.position.copy(l.at).addScaledVector(l.way, 150).add(new V(0, 12, 0)); f.velocity.set(0, 0, 0);
          f.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-dir.x, -dir.z)).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), Math.asin(dir.y))); starwake.aim.reset(f.quaternion); starwake.advance(0.05); } return l.mode === 'stands' ? 'ok' : 'FAIL: ' + l.mode; })()` }, { shot: 'riot', say: 'A riot line' },
        at(0.45, 't > 10', 12, [-560, 120, 380]), { shot: 'third', say: 'Her third stage' },
        at(0.2, 't > 12', 14, [640, 330, 260]), { shot: 'last', say: 'Her last' },
        at(0.001, 't > 2.5', 3, [700, 260, -500]),
        { call: `(() => { const sim = starwake.sim, b = sim.boss; for (const x of [-170, 170]) sim.projectiles.spawn({ pos: b.flight.position.clone().add(new b.flight.position.constructor(x, 120, 0).applyQuaternion(b.flight.quaternion)), vel: new b.flight.position.constructor(0, -400, 0).applyQuaternion(b.flight.quaternion), damage: 1e6, owner: 'player', life: 1, radius: 40 }); for (let i = 0; i < 70; i++) starwake.advance(0.05); return 'ok'; })()` }, { shot: 'end', say: 'Her end' },
      ];
    },
  },
  'rogue-shore': {
    describe: "the Breaking Shore, the rogues' planet (`--seed` lays it out): coming in over the row, against the sun, at the open hull and inside it, by the engines, into the sun, the row from the sea, and from behind; `BARE=1`: without the HUD",
    steps({ side, sector, seed }) {
      const views = [
        ['in', 'on(508, 1.7, 330)', 'on(23, 0.5, 40)', 'Coming in over the row'],
        ['sun', 'on(-457, 0.53, 190)', 'on(23, -0.07, 120)', 'Against the sun'],
        ['open', 'on(213, 0.48, 130)', 'on(33, 0.19, 120)', 'At the open hull'],
        ['inside', 'on(0, 0.42, 92)', 'on(0, -0.5, 92)', 'Inside it'],
        ['engines', 'by(70, 100, 190)', 'by(-30, 70, -160)', 'By the engines'],
        ['away', 'new V(420, 60, 200)', 'new V(1420, 330, -410)', 'Into the sun'],
        ['row', 'on(560, 0.1, 110)', 'on(-300, -0.55, 150)', 'The row from the sea'],
        ['moon', 'on(620, 0.1, 90)', 'on(-380, 0.5, 500)', 'The moon still up'],
        ['huts', 'new V(shore.edge(0) - 1150, 150, 420)', 'new V(shore.edge(-200) - 420, 40, -260)', 'Behind the row'],
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector ?? 6), ...invincible,
        { call: `(() => { starwake.loop.setPaused(true); ${process.env.BARE ? "document.getElementById('hud').style.visibility = 'hidden';" : ''} starwake.rogueSpace(${seed ?? 3}, { leg: 'surface' }); return starwake.sim.terrain?.plan.shore ? 'ok' : 'FAIL: no shore'; })()` }, { settle: 1 },
        ...views.flatMap(([name, at, to, say]) => [onShore(at, to), { shot: name, say }]),
      ];
    },
  },
  'shore-fights': {
    describe: "the fights on the Breaking Shore (`--seed` lays it out): a yard from inland and from over the sea, its reactor and a gun on its hull's back close by, a wave on its way in, and the yard broken; `BARE=1`: without the HUD",
    steps({ side, sector, seed }) {
      const at = (x, y, z) => `sim.yards.list[0].e.flight.position.clone().add(new V(${x}, ${y}, ${z}))`, gun = (i, x, y, z) => `sim.yards.list[0].guns[${i}].flight.position.clone().add(new V(${x}, ${y}, ${z}))`, look = (from, to) => onShore(from, to, 'e.grounded'), wave = 'sim.enemies.find((e) => e.onStrip).flight';
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector ?? 8), ...invincible,
        { call: `(() => { starwake.loop.setPaused(true); ${process.env.BARE ? "document.getElementById('hud').style.visibility = 'hidden';" : ''} starwake.rogueSpace(${seed ?? 3}, { leg: 'surface', sector: ${sector ?? 8} }); starwake.loop.setPaused(true); return starwake.sim.yards ? 'ok' : 'FAIL: no yards'; })()` }, { settle: 1 },
        look(at(-330, 150, 170), at(80, 40, 0)), { shot: 'yard', say: 'A yard from inland' },
        look(at(560, 330, 150), at(60, 60, 0)), { shot: 'sea', say: 'From over the sea' },
        look(at(-95, 34, 70), at(0, 4, 0)), { shot: 'reactor', say: 'Its reactor' },
        look(gun(0, 60, 26, 60), gun(0, 0, 0, 0)), { shot: 'gun', say: 'A gun on her back' },
        { call: `(() => { const sim = starwake.sim; for (let i = 0; i < 400 && !sim.shoreWaves.coming; i++) starwake.advance(0.1); return sim.shoreWaves.coming ? 'ok' : 'FAIL: none came'; })()` },
        onShore(`${wave}.position.clone().addScaledVector(${wave}.velocity, 2.6).add(new V(24, 22, 0))`, `${wave}.position.clone()`, 'true'), { shot: 'wave', say: 'A wave on its way in' },
        { call: `(() => { const sim = starwake.sim, { e } = sim.yards.list[0], V = e.flight.position.constructor, f = sim.player.flight; f.position.set(0, 700, 0); sim.projectiles.spawn({ pos: e.flight.position.clone().setY(e.flight.position.y + e.radius + 5), vel: new V(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); for (let i = 0; i < 90; i++) { f.position.set(0, 700, 0); starwake.advance(0.1); } return e.alive ? 'FAIL: it stands' : 'ok'; })()` },
        look(at(-250, 130, 250), at(110, 60, 0)), { shot: 'broken', say: 'The yard broken' },
        look(`new V(...sim.yards.list[0].plan.seats[0].hang.at(-1)).add(new V(-150, 50, 130 * Math.sign(sim.yards.list[0].plan.seats[0].hang.at(-1)[2] - sim.yards.list[0].plan.seats[0].pos[2])))`, `new V(...sim.yards.list[0].plan.seats[0].hang.at(-1))`), { shot: 'hung', say: 'What hangs down her side' },
      ];
    },
  },
  'rogue-gangs': {
    describe: 'the rogues at work in their space (`--seed` lays it out): cutters close by, the tugs with their ring, the crane over the hauler, a carrier with its plate, the seat, and the cutters once stirred; `BARE=1`: without the HUD',
    steps({ side, sector, seed }) {
      const crew = (kind) => `sim.gangs.crews.find((g) => g.kind === '${kind}').ships`, spot = (kind, i = 0) => `${crew(kind)}[${i}].flight.position.clone()`;
      // Beside the first cutter whose beam is on, square to the beam.
      const bite = '(sim.gangs.beams.find((b) => b.on) ?? sim.gangs.beams[0])', mid = `${bite}.from.clone().lerp(${bite}.to, 0.5)`;
      const views = [
        ['cutters', `(() => { const b = ${bite}, along = b.to.clone().sub(b.from).normalize(); return b.from.clone().addScaledVector(along, -45).addScaledVector(along.clone().cross(new V(0, 1, 0)).normalize(), 45).add(new V(0, 14, 0)); })()`, mid, 'Cutters at work, close by'],
        ['tugs', "sim.gangs.ring.pos.clone().addScaledVector(sim.gangs.ring.dir, 190).add(new V(0, 20, 0)).addScaledVector(sim.gangs.ring.dir.clone().cross(new V(0, 1, 0)).normalize(), 60)", 'sim.gangs.ring.pos.clone().addScaledVector(sim.gangs.ring.dir, 60)', 'Two tugs and their ring'],
        ['hauler', "(() => { const w = sim.plan.litter.work, at = new V(...w.hauler.at), along = new V(...w.hauler.out).sub(at).normalize(), side = at.clone().sub(new V(...w.crane.pos)); side.y = 0; side.addScaledVector(along, -side.dot(along)).normalize(); return at.clone().addScaledVector(side, 400).addScaledVector(along, 220).add(new V(0, 90, 0)); })()", 'new V(...sim.plan.litter.work.hauler.at).add(new V(0, 60, 0))', 'The crane and the hauler'],
        ['carrier', `${spot('carriers')}.add(new V(45, 18, 45))`, spot('carriers'), 'A carrier'],
        ['seat', 'new V(0, 0, 0)', 'new V(0, 0, -100)', 'As you come in'],
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector ?? 6), ...invincible,
        { call: `(() => { starwake.loop.setPaused(true); starwake.rogueSpace(${seed ?? 3}); ${process.env.BARE ? "document.getElementById('hud').style.visibility = 'hidden';" : ''} starwake.loop.setPaused(true); return starwake.sim.gangs ? 'ok' : 'FAIL: no gangs'; })()` },
        ...views.flatMap(([name, at, to, say]) => [inRogueSpace(at, to), ...(name === 'cutters' ? [{ call: `(() => { const b = starwake.sim.gangs.beams, near = b.reduce((x, y) => (x.from.distanceTo(starwake.sim.player.flight.position) < y.from.distanceTo(starwake.sim.player.flight.position) ? x : y)); const f = starwake.sim.player.flight, at = f.position.clone(); for (let i = 0; i < 400 && !near.on; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); starwake.sim.gangs.crews.forEach((g) => { g.lingered = 0; }); starwake.advance(1 / 60); } return near.on ? 'ok' : 'FAIL: no beam at work'; })()` }] : []), { shot: name, say }]),
        { call: `(() => { const sim = starwake.sim, f = sim.player.flight, V = f.position.constructor; sim.gangs.stir('cutters'); const g = sim.gangs.crews.find((c) => c.state === 'fight'), dir = new V(0, 0, -1).applyQuaternion(f.quaternion);
          for (let i = 0; i < 400; i++) { f.velocity.set(0, 0, 0); g.ships[0].flight.velocity.setLength(20); if (i % 40 === 0 || !g.jobs[0].beam.on) { g.ships[0].flight.position.copy(f.position).addScaledVector(dir, 62).add(new V(8, 5, 0)); g.ships[0].flight.quaternion.copy(f.quaternion).multiply(f.quaternion.clone().set(0, 1, 0, 0)); } starwake.advance(1 / 60); if (g.jobs[0].beam.on && g.jobs[0].beam.t < 0.6 && i > 60) return 'ok'; }
          return 'FAIL: no beam'; })()` }, { shot: 'stirred', say: 'A gang you have stirred' },
      ];
    },
  },
  switchblade: {
    describe: "the Switchblade: its Shop card and Loadout with both stances' numbers, then under a dark and a bright sky, High and Low, folded, half way and open, from the chase camera and all round, firing folded and open, a boost and a brake as they swing it, and with its biggest weapons (--side compact|hegemony|bloom)",
    steps: ({ side, sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 }, { call: FITTED('switchblade', 'pulse', ['seeker', 'flak'], ['repair']) }, { wait: 2500 },
      { click: '#screen' }, { call: `(() => { document.querySelector('${SIDE_CHOICE(side).replaceAll('"', '\\"')}')?.click(); return 'side'; })()` }, { wait: 900 },
      { click: '#dock-tab-loadout' }, { wait: 900 }, { shot: 'dock-loadout' }, { click: '#dock-tab-shop' }, { wait: 600 }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 900 }, { shot: 'dock-shop' },
      ...launchFromDock(sector), ...invincible,
      ...[['dark', 'high', seedFor('belt', 4248)], ['bright', 'high', seedFor('nebula', 4285)], ['dark', 'low', seedFor('belt', 4248)]].flatMap(([sky, quality, seed]) => [
        { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` }, { wait: 1500 },
        { call: JUMP(sector, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sectorSeed: seed }), 'true') },
        { call: STARLIT }, { call: DARTS_AHEAD(230) }, { call: HOLD_FOR(1) },
        ...WINGS.flatMap(([name, t]) => [
          { call: HUD_BACK }, { call: WINGS_AT(t) }, { shot: `${sky}-${quality}-${name}-chase` },
          { call: FROM(-1.5, 1.1, 2.5) }, { shot: `${sky}-${quality}-${name}-front` },
          { call: FROM(-1.4, 1.8, -2.3) }, { shot: `${sky}-${quality}-${name}-behind` },
          { call: FROM(1.6, -2, -1) }, { shot: `${sky}-${quality}-${name}-below` },
        ]),
      ]),
      { call: HUD_BACK }, { call: HOLD_FOR(1.2, { fire: true, secondary: true }) }, { shot: 'firing-open' },
      { call: `(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); for (let i = 0; i < 12; i++) starwake.advance(1 / 60); return 'folding ' + starwake.sim.player.wings.t.toFixed(2); })()` }, { shot: 'boost-folding' },
      { call: `(() => { for (let i = 0; i < 40; i++) starwake.advance(1 / 60); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); return starwake.sim.player.wings.t === 0 ? 'folded' : 'FAIL: not folded'; })()` }, { shot: 'boost-folded' },
      { call: `(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' })); for (let i = 0; i < 40; i++) starwake.advance(1 / 60); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' })); return starwake.sim.player.wings.t === 1 ? 'open' : 'FAIL: not open'; })()` }, { shot: 'brake-open' },
    ],
  },
  recordings: {
    describe: "the Starwake's story: the amber light on a dead satellite from 1100, 500 and 130 off and dark between beats, its recording in the comms alone and over the pilots' lines, and the Log in the hangar with nothing, some and all of the first chapter (--size 390x844: on a phone)",
    steps: ({ side }) => {
      const told = (heard) => JSON.stringify({ heard, done: 0, rank: 2, opened: 0, openedIn: 0, waiting: [] });
      const sector = (heard) => `{ territory: ${JSON.stringify(fillTerritory('yours', side, 'hegemony'))}, mix: { kind: 'solo' }, planet: false, twist: null, boss: null, capital: null, battle: null, voyage: ${told(heard)} }`;
      const log = (points, heard, shot) => [
        { click: '#dock-tab-shop' }, { call: `(() => { starwake.progress.standing = { '${side}': { points: ${points} } }; starwake.progress.voyage = { heard: ${heard}, done: 0 }; return 'ok'; })()` },
        { click: '#dock-tab-log' }, { wait: 500 }, { shot },
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 },
        ...log(0, 0, 'log-none'), ...log(30, 2, 'log-some'), ...log(30, 4, 'log-all'),
        ...launchFromDock(4), ...invincible,
        { call: JUMP(4, sector(2), 'starwake.sim.voyage?.amber') },
        { call: FLY_UNTIL('sim.time > 1') }, QUIET(6),
        { call: AT_RECORDING(1100) }, { wait: 400 }, { shot: 'far' },
        { call: AT_RECORDING(500) }, { wait: 400 }, { shot: 'middle' },
        { call: AT_RECORDING(130) }, { wait: 400 }, { shot: 'near' },
        { call: AT_RECORDING(130, 2.6) }, { wait: 400 }, { shot: 'dark' },
        { call: OPEN_RECORDING }, { call: FLY_UNTIL(`document.querySelector('.voice.recording')`) }, QUIET(1), { wait: 400 }, { shot: 'heard' },
        { call: INJECT(JSON.stringify([LINE('Xenon', 'He is on your six, lead.'), LINE('Fletcher', 'Splash one.')])) }, { wait: 500 }, { shot: 'heard-over' },
      ];
    },
  },
  grafter: {
    describe: "the Bloom's Grafter: its Shop card and Loadout, then under a dark and a bright sky, High and Low, from the chase camera and all round with no stolen gun and with three, its tendril taking hold, pulling and reeling a gun in, the guns firing, and hurt",
    steps: ({ sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE('bloom') }, { wait: 400 }, { call: FITTED('grafter', 'pulse', ['seeker', 'mines'], ['drone', 'repair']) }, { wait: 2500 },
      { click: '#screen' }, { wait: 900 }, // it knows its side by now
      { click: '#dock-tab-loadout' }, { wait: 900 }, { shot: 'dock-loadout' }, { click: '#dock-tab-shop' }, { wait: 600 }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 900 }, { shot: 'dock-shop' },
      ...launchFromDock(sector), ...invincible,
      ...['high', 'low'].flatMap((quality) => [
        { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` }, { wait: 1500 },
        ...[['dark', seedFor('belt', 4248)], ['bright', seedFor('nebula', 4285)]].flatMap(([sky, seed]) => [
          { call: JUMP(sector, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sectorSeed: seed }), 'true') },
          { call: STARLIT }, { call: WEARS([null, null, null]) }, { call: DARTS_AHEAD(60) }, { call: HOLD_FOR(1) }, ...grafterViews(`${sky}-${quality}-bare`),
          { call: TORN(true) }, { call: HOLD_FOR(0.08) }, { call: HUD_BACK }, { call: TORN(true) }, { shot: `${sky}-${quality}-tear-1` },
          { call: HOLD_FOR(0.3) }, { shot: `${sky}-${quality}-tear-2` }, { call: FROM(-2.2, 1.6, 0.6) }, { shot: `${sky}-${quality}-tear-2-side` },
          { call: HUD_BACK }, { call: HOLD_FOR(0.4) }, { shot: `${sky}-${quality}-tear-3` }, { call: HOLD_FOR(0.45) }, { shot: `${sky}-${quality}-tear-4` },
          { call: NONE_HELD }, { call: WEARS([['repeater', 'compact'], ['cannon', 'hegemony'], ['lance', 'compact']]) }, { call: HOLD_FOR(1) }, ...grafterViews(`${sky}-${quality}-three`),
          { call: DARTS_AHEAD(230) }, { call: HOLD_FOR(2.2) }, { call: HUD_BACK }, { shot: `${sky}-${quality}-firing` },
          { call: NONE_HELD }, { call: WEARS([['launcher', 'hegemony'], ['launcher', 'compact'], ['launcher', 'hegemony']]) }, { call: HOLD_FOR(0.8) }, { call: HUD_BACK }, { shot: `${sky}-${quality}-launchers` },
          { call: YOUR_HULL(0.15) }, { call: HOLD_FOR(2) }, { shot: `${sky}-${quality}-hurt-chase` }, { call: FROM(-1.4, 1.8, -2.3) }, { shot: `${sky}-${quality}-hurt-behind` }, { call: YOUR_HULL(1) },
        ]),
      ]),
    ],
  },
  'grafter-giants': {
    describe: "the Grafter with all its perks: its Loadout and Shop card, then a gun torn off a Bastion and one off a Carrier, step by step, and worn, with a fourth on its tail (--size 390x844: on a phone)",
    steps: ({ sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE('bloom') }, { wait: 400 }, { call: MASTERED(['a', 'a', 'a']) }, { call: FITTED('grafter', 'pulse', ['seeker'], ['drone']) }, { wait: 2500 },
      { click: '#screen' }, { wait: 900 }, { click: '#dock-tab-loadout' }, { wait: 900 }, { shot: 'dock' },
      { click: '#dock-tab-shop' }, { wait: 600 }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 900 },
      { call: `([...document.querySelectorAll('.mastery')].find((m) => m.offsetParent)?.scrollIntoView({ block: 'center' }), 'perks')` }, { wait: 500 }, { shot: 'dock-perks' },
      ...launchFromDock(sector), ...invincible,
      ...[['bastion', 'compact'], ['carrier', 'hegemony']].flatMap(([kind, worn]) => [
        { call: JUMP(sector, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sectorSeed: seedFor('belt', 4248) }), 'true') },
        { call: WEARS([['repeater', worn], null, ['lance', worn], ['repeater', worn]]) }, { call: BIG_GUN(kind) },
        { call: BY_GUN(0.5) }, { call: HUD_BACK }, { wait: 4000 }, { shot: `${kind}-1-hold` }, { call: BY_GUN(0.8) }, { shot: `${kind}-2-pull` },
        { call: BY_GUN(0.35) }, { shot: `${kind}-3-torn` }, { call: BY_GUN(0.25) }, { shot: `${kind}-4-reel` }, { call: BY_GUN(1.2) }, { shot: `${kind}-5-worn` },
        { call: FROM(2.4, 1.5, -1.2) }, { shot: `${kind}-worn-right` }, { call: FROM(-1.4, 1.8, -2.3) }, { shot: `${kind}-worn-behind` }, { call: HUD_BACK },
      ]),
    ],
  },
  hulls: {
    describe: 'the Wayfarer with two loadouts and the Ironclad: the dock, and in flight at cruise, boost, braking, from the side and in a fight',
    steps: ({ side, sector }) => hullShots(HULLS, side, sector),
  },
  'hulls-more': {
    describe: 'the other ships you fly, as `hulls`, from the side, and at their own motion',
    steps: ({ side, sector }) => hullShots(MORE_HULLS, side, sector),
  },
  cruisers: {
    describe: "the two navies' cruisers, the Vigil and the Bombard, stood alone: each from the front, side and behind by its capital and your ship, its guns close to, far off, hurt, breaking up, and on Low",
    steps: ({ side }) => [
      ...launchRun(side, 1), ...invincible,
      ...CRUISER_SHOTS('VIGIL', 'meridian', [[[70, 60, -190], [10, 10, -70], 40], [[90, 70, 210], [0, 10, 80], 40], [[90, -80, -160], [0, -5, -60], 40]]),
      ...CRUISER_SHOTS('BOMBARD', 'bastion', [[[90, 60, -110], [10, 10, -40], 40], [[20, 150, 30], [0, 0, 20], 45], [[120, 60, 220], [0, 5, 90], 45]]),
      ...CRUISER('bombard-charged', 'BOMBARD', [[60, 110, 90], [0, 10, 0], 45], { charge: 0.9 }),
    ],
  },
  destroyers: {
    describe: "a navy's destroyer, drawn only: beside a gunboat and a cruiser, from every side, in every pose, its parts shot off, on Low, and either side of where its cheap drawing takes over; `--side` picks whose",
    steps: ({ side }) => {
      const whose = side === 'compact' ? 'compact' : 'hegemony', alone = (how = {}) => [[whose, [0, 0, 0], 0, how]];
      return [
        ...launchRun(side, 1), ...invincible, ...DESTROYER_SECTOR(whose),
        ...DESTROYER_SHOT('beside', alone(), [[180, 190, -330], [80, 0, 30], 50], { beside: { side: whose, cruiser: [250, 0, 60], gunboat: [-55, 0, -25] } }),
        ...DESTROYER_POSES[whose].flatMap(([name, state, gone, view]) => DESTROYER_SHOT(name, alone({ state, gone }), view)),
        ...DESTROYER_SHOT('low', alone(), DESTROYER_POSES[whose][0][3], { quality: 'low' }),
        ...[610, 630].flatMap((far) => DESTROYER_SHOT(far < 620 ? 'swap-near' : 'swap-far', alone(), [[far * 0.72, far * 0.29, -far * 0.63], [0, 0, 0], 12])),
      ];
    },
  },
  'destroyer-flies': {
    describe: "the Hegemony's destroyer as its debug key brings it into a fight (Tab+F2; add --sheet): jumping in, coming on, turning after you far and near, its small guns, a plate, its gun and an engine shot off, and its end",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES([
      ['01-arrives', '', 0.1],
      ['02-comes', '', 3],
      ['03-comes-side', '', 0.2, [150, 40, -60]],
      ['04-nearer', '', 2],
      ['05-far-turn', 'put(900, 120, 0)', 3],
      ['06-far-turn-above', '', 0.2, [60, 190, 120]],
      ['07-near-turn', 'put(170, 30, -60)', 1.5],
      ['08-near-turn-behind', '', 1, [60, 50, 130]],
      ['09-guns', 'put(50, 50, -230); c.small.left.fill(0.1)', '(c.small.left.some((t) => t > 1.44))'],
      ['10-guns-side', 'c.small.left.fill(0.1)', '(c.small.left.some((t) => t > 1.46))', [110, 60, -90], [0, 0, -20]],
      ['11-plate', 'put(230, 30, 0); hit([20, 2, 15.25], [1, 0, 0], 20)', 'c.plates.some((p) => p.off)', [110, 30, 10], [0, 0, 10]],
      ['12-plate-gone', '', 0.8, [110, 30, 10], [0, 0, 10]],
      ['13-gun-gone', 'hit([0, 7.5, -48], [0, 0, -1], c.dmg.hullMax * 0.6)', 0.9, [70, 40, -130], [0, 0, -30]],
      ['14-engine-gone', 'hit([12.5, 0, 53], [1, 0, 0], c.dmg.hullMax * 0.6)', 0.7, [60, 35, 130], [0, 0, 30]],
      ['15-dying', 'put(200, 40, -120); hit([15, 2, -33], [1, 0, 0], 1e6)', 1.5, [170, 60, 20]],
      ['16-breaks', '', 1.6, [190, 60, 20]],
      ['17-apart', '', 2.5, [210, 70, 20]],
    ])],
  },
  'destroyer-breach': {
    describe: "the Compact's destroyer and its penetrating missile (add --sheet): the great hatch opening, the missile going up out of it, coming round, and on its way to you",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES([
      ['01-hatch-opens', "put(90, 120, -560); c.attacks.last = 'salvo'; c.attacks.rest = 0", "c.attacks.breach.phase === 'lifts' && c.attacks.breach.t < 1.1", [30, 45, 40], [0, 10, 5]],
      ['02-open', '', "c.attacks.breach.t < 0.2", [30, 45, 40], [0, 10, 5]],
      ['03-goes', '', "c.attacks.breach.phase !== 'lifts'", [70, 50, 70], [0, 20, 0]],
      ['04-up', '', 0.35, [70, 50, 70], [0, 30, 0]],
      ['05-from-your-seat', '', 3],
    ], 'Tab+F4')],
  },
  // (Both flown as the Hegemony: a Compact pilot is no foe of the Compact's destroyer, and it turns nothing of theirs.)
  'destroyer-turnback': {
    describe: "the Compact's destroyer turning a missile of yours back (add --sheet): its dish folded, half turned to your missile, fully on it, the missile coming about, and from your seat on its way back, warned of",
    steps: () => [...launchRun('hegemony', 1), ...DESTROYER_FLIES([
      ['01-dish-folded', 'c.attacks.rest = 999; c.attacks.turnback.wait = 999; put(0, 60, -2500)', 1, [55, 55, -40], [0, 10, -13]],
      ['02-dish-stands', 'put(0, 60, -480)', 2.5, [55, 55, -40], [0, 10, -13]],
      // A missile of yours off its right side, flying in at it: as if loosed by you from there.
      ['03-half-turned', `c.attacks.turnback.wait = 0; {
        const pos = new V(440, 20, 0).applyQuaternion(c.flight.quaternion).add(c.flight.position);
        __d.shot = sim.ordnance.spawn({ kind: 'missile', pos, vel: c.flight.position.clone().sub(pos).setLength(145), speed: 145, turnRate: 2, life: 8, damage: 40, target: c, targetId: c.id, owner: 'player', source: sim.player.id, side: sim.player.side });
      }`, "c.attacks.turnback.phase === 'lights' && c.attacks.turnback.t < 1.08", [55, 55, -40], [0, 10, -13]],
      ['04-on-it', '', "c.attacks.turnback.t < 0.1", [55, 55, -40], [0, 10, -13]],
      ['05-dish-and-missile', '', 0.02, [130, 230, 90], [130, 0, -15], 65],
      ['06-coming-about', '', "__d.shot.turned && c.attacks.turnback.wait < 19.4", [130, 230, 90], [130, 0, -15], 65],
      ['07-from-your-seat', "document.getElementById('hud').style.display = ''", 0.5],
      ['08-nearly-on-you', '', 0.8],
    ], 'Tab+F4')],
  },
  'destroyer-jam': {
    describe: "the Compact's destroyer jamming your radar (add --sheet): your screen at 700 from it with its dish standing, the radar alone at 3 times its size at two moments of the snow 0.5 s apart, then the dish shot off",
    steps: () => {
      // A moment of your whole screen, left 1.5 s before its picture so that the snow has faded in, as it has in play.
      const SHOTS = (moment) => {
        const [call, shot] = DESTROYER_FLIES([moment], 'Tab+F4').slice(DESTROYER_FLIES([], 'Tab+F4').length);
        return [call, { wait: 1500 }, shot];
      };
      // The radar at 3 times its size, its snow held `at` ms into its own animation.
      const RADAR = (name, at) => [{ call: `(() => {
        const r = document.querySelector('.radar');
        r.style.width ||= 3 * r.getBoundingClientRect().width + 'px';
        for (const a of document.querySelector('.radar-snow').getAnimations({ subtree: true })) { a.pause(); a.currentTime = ${at}; }
        return '${name}';
      })()` }, { shot: name, of: '.radar' }];
      const SMALL = { call: "(() => { document.querySelector('.radar').style.width = ''; for (const a of document.querySelector('.radar-snow').getAnimations({ subtree: true })) a.play(); return 'small'; })()" };
      return [...launchRun('hegemony', 1), ...DESTROYER_FLIES([], 'Tab+F4'), ...SHOTS(['01-jammed', "document.getElementById('hud').style.display = ''; c.attacks.rest = 0; c.attacks.last = 'breach'; c.attacks.turnback.wait = 999; put(0, 80, -700)", "(__d.up ||= c.attacks.salvo.phase === 'lifts') && c.attacks.salvo.phase !== 'lifts' && (__d.out = (__d.out ?? 0) + 1) > 90 && (__d.aside ||= (__d.put(560, 80, -420), true)) && __d.out > 100"]),
      ...RADAR('02-radar-jammed', 3000), ...RADAR('03-radar-jammed-half-a-second-on', 3500), SMALL,
      ...SHOTS(['04-dish-shot-off', "hit(c.pieces.list.find((p) => p.does === 'dish').at.toArray(), [0, 1, 0], c.dmg.hullMax * 0.6)", 4]),
      ...RADAR('05-radar-clear', 0), SMALL];
    },
  },
  'destroyer-drones': {
    describe: "the Compact's destroyer's drones (add --gpu --sheet): hung in their racks, a rack warning, three on their way out, six at their places, one near by from its side and its front, its bolt leaving the muzzle, the racks empty, the new ones coming up, and the ship dead with its drones dark and adrift",
    steps: () => {
      const RACK = [[74, 14, -8], [26, -1, 11], 38], DRONE = '__d.frame = { position: __d.one.flight.position, quaternion: __d.one.flight.quaternion, up: new V(0, 1, 0) }';
      return [...launchRun('hegemony', 1), ...DESTROYER_FLIES([
        ['01-racks-full', 'c.attacks.rest = 999; put(0, 60, -900)', 4, ...RACK],
        ['02-warns', 'c.attacks.rest = 0; c.attacks.turnback.wait = 999; put(230, 40, -60)', 'c.attacks.racks.at >= 0 && c.attacks.racks.t < 0.05', ...RACK],
        ['03-leaves', '', '__d.drones().length && __d.drones()[0].deck.way > 30', ...RACK],
        ['04-on-their-way', '', '__d.drones()[0].deck.way > 52', [95, 45, 75], [40, 0, 11]],
        ['05-six-at-their-places', '', '__d.drones().filter((e) => e.deck.there).length === 6', [150, 100, 200], [0, 0, 0], 50],
        ['06-one-from-its-side', `__d.one = __d.drones()[0]; ${DRONE}`, '__d.one.deck.next > 1 && __d.one.deck.next < 1.5', [13, 4, -3], [0, 0, 0]],
        ['07-one-from-its-front', '', 0.02, [4, 3, -13], [0, 0, 0]],
        ['08-its-bolt-leaves', "{ const at = __d.one.deck.place.clone().applyQuaternion(c.flight.quaternion.clone().invert()).multiplyScalar(1.5); put(at.x, at.y, at.z); }", '__d.one.deck.next > 3.14', [24, 9, -2], [0, 0, -8], 50],
        ['09-racks-empty', '__d.frame = null', 0.02, ...RACK],
        // All six shot down; you away, so that the new ones stay in.
        ['10-new-ones-start', 'put(0, 60, -900)', '__d.downs() && c.attacks.racks.list[0].t > 17.5', ...RACK],
        ['11-new-ones-half-up', '', 'c.attacks.racks.list[0].t > 18.5', ...RACK],
        ['12-they-sit', '', 'c.attacks.racks.list[0].full', ...RACK],
        ['13-ship-dead', 'put(230, 40, -60)', "(__d.died ||= __d.drones().length >= 3 && __d.drones().every((e) => e.deck.there) && (hit([0, 0, 0], [1, 0, 0], 1e6), true)) && !c.alive && (__d.out = (__d.out ?? 0) + 1) > 60", [-190, 60, 120], [40, 0, 0], 60],
        ['14-adrift', '', 3, [-190, 60, 120], [40, 0, 0], 60],
      ], 'Tab+F4', 'belt')];
    },
  },
  'destroyer-salvo': {
    describe: "the Compact's destroyer as its debug key brings it into a fight (Tab+F4; add --sheet): coming on, its hatches lifting, its eight missiles going up and on their way, its dish and an engine shot off, and its end",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES([
      ['01-comes', 'c.attacks.rest = 9', 2],
      ['02-hatches', 'put(90, 120, -560); c.attacks.rest = 0', "c.attacks.salvo.phase === 'lifts' && c.attacks.salvo.t < 0.4", [45, 75, 50], [0, 0, -5]],
      ['03-go', '', "c.attacks.salvo.phase !== 'lifts'", [90, 60, 90], [0, 15, 0]],
      ['04-climb', '', 0.4, [150, 60, 90], [0, 30, 0]],
      ['05-on-their-way', '', 2, [170, 90, 130], [0, 40, -80]],
      ['06-from-your-seat', '', 1.5],
      ['07-dish-gone', "put(200, 120, -60); hit(c.pieces.list.find((p) => p.does === 'dish').at.toArray(), [0, 1, 0], c.dmg.hullMax * 0.6)", 0.7, [80, 60, 60], [0, 5, 0]],
      ['08-engine-gone', "hit(c.pieces.list.find((p) => p.does === 'engine').at.toArray(), [0, 0, 1], c.dmg.hullMax * 0.6)", 0.7, [60, 35, 130], [0, 0, 30]],
      ['09-dying', 'put(200, 40, -120); hit([0, 0, 0], [1, 0, 0], 1e6)', 1.5, [170, 60, 20]],
      ['10-apart', '', 4, [200, 70, 20]],
    ], 'Tab+F4')],
  },
  'destroyer-looks': {
    describe: "what burns along its railgun's way, and its great missile's opening, each at the same moments from a pilot's place 200, 400 and 600 off",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES(LOOKS_SHOTS())],
  },
  'destroyer-rail': {
    describe: "the Hegemony's destroyer's railgun (add --gpu --sheet): one shot every 0.2 s from the side near by, one from your own ship fleeing sideways, and its line seen across and along with a rock and a friend of its in the way",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES(RAIL_SHOTS)],
  },
  'destroyer-charge': {
    describe: "the Hegemony's destroyer's seismic charge (add --gpu --sheet): its drum, its silence and its ring at 100, 250 and 400, from 150 behind, edge-on and from above; its lamps from 390, and a stone cut",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES(CHARGE_SHOTS)],
  },
  'destroyer-missile': {
    describe: "the Hegemony's destroyer's great missile (add --gpu --sheet): its cradle lighting, the missile from your seat at 900 and 400 and from beside, its shell parting, and the six on their way to you",
    steps: ({ side }) => [...launchRun(side, 1), ...DESTROYER_FLIES(MISSILE_SHOTS)],
  },
  'destroyer-guide': {
    describe: "each navy's destroyer on its guide page (add --fonts)",
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 }, { call: `(() => { Object.assign(starwake.progress.defeated, { destroyerhegemony: 1, destroyercompact: 1 }); return 'ok'; })()` },
      { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 },
      ...['hegemony', 'compact'].flatMap((navy) => [{ call: `(() => { document.querySelector('.enc-page-tab[data-page="${navy}"]').click(); document.querySelector('.enc-tile[data-id="destroyer${navy}"]').click(); return 'ok'; })()` }, { settle: 6 }, { wait: 9000 }, { shot: navy },
        { call: `(() => { const e = [...document.querySelectorAll('*')].filter((n) => n.textContent.includes('warship between') && n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)).pop(); if (!e) return 'nothing scrolls'; e.scrollTop = e.scrollHeight; return e.className; })()` }, { wait: 400 }, { shot: `${navy}-tip` }]),
    ],
  },
  'rogue-cruiser': {
    describe: "the rogues' cruiser, drawn only (it is in no fight yet): shut, opening, open from ahead, its jets, its point parted, parts off",
    steps: ({ side, sector }) => {
      const at = (state, more = '') => ({ dress: `Object.assign(ship.state, ${JSON.stringify({ engine: 0.3, ...state })}); ${more}` }), open = { act: 1, heat: [0.8, 0.8, 0.8] };
      const shot = (what, view, o) => CRUISER(what, 'sheath', view, o);
      return [
        ...launchRun(side, sector),
        ...shot('1-shut', [[280, 100, -230], [0, 0, 0], 40], at({})),
        ...shot('2-opening', [[280, 100, -230], [0, 0, 0], 46], at({ act: 0.66, heat: [0.4, 0.4, 0.4] })),
        ...shot('3-ahead', [[0, 12, -420], [0, 0, -90], 36], { star: 0.5, ...at({ ...open, bores: [1, 1, 1, 1, 1, 1] }) }),
        ...shot('4-jets', [[330, 90, -260], [20, 0, 40], 46], at({ ...open, heat: [1, 0.3, 1], jets: [1, 0, 0.6] })),
        ...shot('5-point', [[78, 30, -262], [2, -3, -140], 36], at({ ...open, parted: 1, spark: 1 })),
        ...shot('6-off', [[230, 130, -200], [0, 0, 0], 46], at(open, "for (const p of ['fin 1', 'gun 4', 'prow']) ship.lose(p);")),
      ];
    },
  },
  'rogue-cruiser-back': {
    describe: "the rogues' cruiser as it comes back, a row of five: new, then one escape with plates against energy, two against solid shot, three against rockets, three against acid; shut and open, from ahead, the side and behind, and each near by",
    steps: ({ side, sector }) => {
      const five = [null, { escapes: 1, plated: 'energy' }, { escapes: 2, plated: 'kinetic' }, { escapes: 3, plated: 'explosive' }, { escapes: 3, plated: 'acid' }];
      // All five stood in a row `apart` from the next, each as `act` has it: `along` x or y of the first's own frame.
      const row = (along, apart, act, more = '') => ({ dress: `const five = ${JSON.stringify(five)}.map((back, i) => { const p = local(${along === 'x' ? `[(i - 2) * ${apart}, 0, 0]` : `[0, (2 - i) * ${apart}, 0]`}); if (!i) { ship.object.position.copy(p); return ship; } return sw.view.cruisers.add('sheath', { position: p, quaternion: turn }, back); });
  for (const s of five) { Object.assign(s.state, ${JSON.stringify({ engine: 0.3, act, heat: [0.5 * act, 0.5 * act, 0.5 * act] })}); s.pose(); } ${more}` });
      const shot = (what, view, o, star = 0.9) => CRUISER(what, 'sheath', view, { star, ...o });
      return [
        ...launchRun(side, sector),
        ...[['shut', 0], ['open', 1]].flatMap(([is, act], i) => [
          ...shot(`${i * 3 + 1}-${is}-ahead`, [[0, 360, -2600], [0, 0, 0], 17], row('x', 290, act)),
          ...shot(`${i * 3 + 2}-${is}-side`, [[3000, 300, 0], [0, 0, 0], act ? 26 : 17], row('y', act ? 260 : 165, act), 1.6),
          ...shot(`${i * 3 + 3}-${is}-behind`, [[0, 360, 2600], [0, 0, 0], 17], row('x', 290, act), 2.4),
        ]),
        ...[1, 2, 3, 4].map((n) => shot(`${n + 6}-near-${five[n].escapes}-${five[n].plated}`, [[(n - 2) * 600 + 230, 110, -190], [(n - 2) * 600, 0, 0], 50], row('x', 600, 0))).flat(),
        ...shot('11-below-3-explosive', [[780, -170, -170], [600, 0, 0], 50], row('x', 600, 0), 0.6),
        ...shot('12-off-3-explosive', [[830, 120, 210], [600, 0, 40], 50], row('x', 600, 1, "five[3].lose('engine 2');"), 2.2),
      ];
    },
  },
  'rogue-cruiser-dark': {
    describe: "the rogues' cruiser lying dark on the edge: from your seat at 800, by a camera from 4000 to 300, and as it wakes",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...ROGUE_COMING(true, [
      ['1-seat-800', { you: 800 }], ['2-at-4000', { far: 4000 }], ['3-at-1500', { far: 1500 }], ['4-at-1000', { far: 1000 }], ['5-at-500', { far: 500 }], ['6-at-300', { far: 300 }],
      ['7-wakes', { you: 480, till: '!sim.darkCruiser' }], ['8-woken-half-s', { does: 'for (let k = 0; k < 30; k++) step()' }], ['9-woken-3s', { does: 'for (let k = 0; k < 150; k++) step()' }],
    ])],
  },
  'rogue-cruiser-arrives': {
    describe: "the rogues' cruiser jumping in with a raid and coming on till it opens, from your seat",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...ROGUE_COMING(false, [
      ['1-jump', { till: 'c.arrival > 0 || true' }], ['2-run', { till: 'c.arrival === 0', does: 'for (let k = 0; k < 90; k++) step()' }],
      ['3-stops', { till: "c.fly.state !== 'run'" }], ['4-open', { till: 'c.fly.act >= 1' }],
    ])],
  },
  ...Object.fromEntries(Object.entries(ROGUE_CRUISERS).map(([name, [what, how]]) => [`rogue-cruiser-${name}`, {
    describe: `the rogues' cruiser flown by the sim: ${what}`,
    steps: ({ side, sector }) => [...launchRun(side, sector), ...ROGUE_CRUISER(how)],
  }])),
  crescent: {
    describe: "the Crescent, the Bloom's cruiser, in play: its lines out, a wreck in the cradle, going aft, out of the gate awake, a winch off, broken up",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...CRESCENT_FIELD(6),
      CRESCENT_DO('', 5), ...CRESCENT_EYE('1-lines', [330, 90, -300], [30, 0, -60]), ...CRESCENT_EYE('2-from-300', [230, 60, -170], [20, 0, 0], 60),
      CRESCENT_DO('on(20, () => c.lines.some((l) => l.state === "in" && l.t > 2.2) )'), ...CRESCENT_EYE('3-cradle', [130, 50, -190], [0, 0, -50]),
      CRESCENT_DO('on(20, () => c.load && c.load.z > 3)'), ...CRESCENT_EYE('4-passage', [190, 40, 60], [0, 0, 60]),
      CRESCENT_DO('on(20, () => c.load?.raider && c.load.z > 10.5)'), ...CRESCENT_EYE('5-gate', [110, 40, 340], [0, 0, 190]),
      CRESCENT_DO('for (const n of [0, 2]) { const p = c.vital[n]; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: "player", life: 1, radius: 0.6 }); }', 2), ...CRESCENT_EYE('6-winches-off', [270, 120, -380], [0, 0, -40]),
      CRESCENT_DO('for (const p of c.vital) if (p.alive) sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: "player", life: 1, radius: 0.6 })', 6), ...CRESCENT_EYE('7-apart', [480, 120, -260], [0, 0, 0]),
    ],
  },
  'crescent-seat': {
    describe: "the Crescent from the pilot's seat with the HUD, side on from 300 and from 800 with wrecks on its lines, one bracketed, a raider out of the gate and its trail, a burnt hull close; then its guide page",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...CRESCENT_FIELD(6),
      CRESCENT_DO('', 5), CRESCENT_SEAT([-300, 40, 0], [0, 0, 0]), { shot: '1-300' }, CRESCENT_SEAT([-800, 60, 0], [0, 0, 0]), { shot: '2-800' },
      CRESCENT_SEAT([-90, 0, -90], 'wreck'), { shot: '3-wreck' },
      CRESCENT_DO('on(25, () => c.load?.raider && !c.load.raider.onStrip)'), CRESCENT_DO('', 0.7), CRESCENT_SEAT([-300, 40, 160], [0, 0, 230]), { shot: '4-raider-300' }, CRESCENT_SEAT([-700, 60, 200], [0, 0, 230]), { shot: '5-raider-700' },
    ],
  },
  'crescent-guns': {
    describe: "what the Crescent defends itself with: its spitters turned on you, a horn's thorns half lit, held, in the air and gone from its edge, close and from the seat; its two flank spitters shot off",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...CRESCENT_FIELD(6),
      CRESCENT_DO('', 5), CRESCENT_SEAT([-260, 60, -90], [0, 60, -40]), CRESCENT_DO('on(12, () => c.thorns.horn >= 0 && c.thorns.t > 0.5, [-260, 60, -90])'), ...CRESCENT_EYE('1-lighting', [-150, 40, -150], [0, 10, -20]),
      CRESCENT_DO('on(12, () => c.thorns.horn >= 0 && c.thorns.t > 0.46, [-260, 60, -90])'), CRESCENT_SEAT([-260, 60, -90], [0, 20, -40]), { shot: '2-held-seat' },
      CRESCENT_DO('on(12, () => c.thorns.horn >= 0 && c.thorns.t > 1.05, [-260, 60, -90])'), CRESCENT_SEAT([-260, 60, -90], [0, 20, -40]), { shot: '3-thrown-seat' },
      CRESCENT_DO('on(15, () => sim.time - Math.max(...c.thorns.thrown) > 0.3 && sim.time - Math.max(...c.thorns.thrown) < 0.4, [-260, 60, -90])'), ...CRESCENT_EYE('4-thrown', [-60, 190, -330], [-90, 20, -60]),
      ...CRESCENT_EYE('5-spitter', [-100, 110, -60], [-30, 100, 0], 40),
      CRESCENT_DO('for (const n of [4, 6]) { const p = c.parts.find((q) => q.of === `spit-${n}`); sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: "player", life: 1, radius: 0.6 }); }', 2), ...CRESCENT_EYE('6-side-opened', [-230, 60, -120], [0, 0, 0]),
    ],
  },
  'crescent-pack': {
    describe: "the Crescent's own pack coming out of its stern",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...CRESCENT_FIELD(6),
      CRESCENT_DO('for (const p of c.parts) if (p.role === "pdturret") p.stun = 1e9; c.thorns.next = c.beam.next = 1e9; c.pack.next = 0; for (let i = 0; i < 400 && c.pack.t < 1.4; i++) { for (const w of c.wrecks) if (w.husk) w.husk.alive = false; else w.left = 0; for (const e of sim.enemies) if (e.alive && e !== c && !e.mount && !e.borne && e.role !== "husk") e.alive = false; sim.player.flight.position.copy(local([-420, 60, 200])); sw.advance(0.1); } if (c.pack.t < 0) return `FAIL: no pack: ${JSON.stringify([c.pack.next, c.pack.idle, !!c.load, c.lines.map((l) => l.state)])}`;'), ...CRESCENT_EYE('pack', [-130, 90, 380], [0, 0, 170]),
    ],
  },
  'crescent-beam': {
    describe: "the Crescent's beam: its horns feed one ball ahead of its bow and the beam comes out of that, from abeam, above, ahead and from the seat; spent; and with a horn off the other firing alone",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...CRESCENT_FIELD(6),
      CRESCENT_DO('for (const p of c.parts) if (p.role === "pdturret") p.stun = 1e9; c.thorns.next = c.pack.next = 1e9; for (const w of c.wrecks) if (w.husk) w.husk.alive = false;'),
      CRESCENT_BEAM(`c.beam.phase === 'wind' && c.beam.t > 0.15`), ...CRESCENT_EYE('01-feeds', [-420, 150, -330], [0, 0, -190]),
      CRESCENT_BEAM(`c.beam.phase === 'wind' && c.beam.t > 0.9`), { shot: '02-seat-winds' }, ...CRESCENT_EYE('03-line', [-420, 150, -330], [0, 0, -190]),
      CRESCENT_BEAM(`c.beam.phase === 'wind' && c.beam.t > 1.6`), ...CRESCENT_EYE('04-still', [-420, 150, -330], [0, 0, -190]),
      CRESCENT_BEAM(`c.beam.phase === 'fire' && c.beam.t > 0.08`), ...CRESCENT_EYE('05-out', [-420, 150, -330], [0, 0, -190]),
      CRESCENT_BEAM(`c.beam.phase === 'fire' && c.beam.t > 1.2`), { shot: '06-seat-fires' }, ...CRESCENT_EYE('07-fires', [-420, 150, -330], [0, 0, -190]), ...CRESCENT_EYE('08-above', [0, 620, -200], [0, 0, -201]),
      CRESCENT_BEAM(`c.beam.phase === 'spent' && c.beam.t > 1.8`), ...CRESCENT_EYE('09-spent', [-240, 110, 330], [0, 10, 60]),
      CRESCENT_DO('const p = c.parts.find((q) => q.of === "peak-1"); sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, 20), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: "player", life: 1, radius: 0.6 }); c.beam.next = 1e9; for (let i = 0; i < 120 && c.beam.phase; i++) sw.advance(0.1);'),
      CRESCENT_BEAM(`c.beam.phase === 'wind' && c.beam.t > 1.2`), ...CRESCENT_EYE('10-one-winds', [-420, 150, -330], [0, 0, -190]),
      CRESCENT_BEAM(`c.beam.phase === 'fire' && c.beam.t > 1`), { shot: '11-one-seat' }, ...CRESCENT_EYE('12-one-fires', [-420, 150, -330], [0, 0, -190]),
    ],
  },
  'crescent-guide': {
    describe: "the Crescent's page in the dock's Encounters tab, met",
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 }, { call: `(() => { starwake.progress.defeated.crescent = 1; return 'ok'; })()` },
      { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 },
      { call: `(() => { document.querySelector('.enc-page-tab[data-page="cruisers"]').click(); document.querySelector('.enc-tile[data-id="crescent"]').click(); return 'ok'; })()` },
      { settle: 6 }, { wait: 9000 }, { shot: 'guide' },
    ],
  },
  'cruisers-battle': {
    describe: "the cruisers at work in a fleet battle: both in their places, the Vigil's lamps lighting and burning missiles, the Bombard's breech, lane and shot, and the rival's dying, breaking and apart (--side compact|hegemony; --sector 8)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...CRUISER_BATTLE_SHOTS(side, sector)],
  },
  'bombard-battle': {
    describe: "a fleet battle's Bombard and the lane of its great shot, from its side, as it lights and just before it fires (--side compact|hegemony; --sector 8)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...CRUISER_BATTLE(side, sector, 5), QUALITY('low'), ...BOMBARD_BATTLE_SHOTS],
  },
  'bombard-gun': {
    describe: "a Bombard leading a wave and the lane of its great shot, from your seat, its side and behind it, as it swings, lies still and fires (--side compact)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, QUALITY('high'), ...BOMBARD_GUN_SHOTS()],
  },
  'battle-wrecks': {
    describe: 'the big ships a fleet battle leaves burning where they fell, near, from the usual distance and far, on a dark sky and with the star behind them, High and Low (--side compact|hegemony; --sector 8)',
    steps: (o) => [...launchRun(o.side, o.sector), ...invincible, ...FALLEN_SHOTS(o, 'dark', 'high'), ...FALLEN_SHOTS(o, 'bright', 'high'), ...FALLEN_SHOTS(o, 'dark', 'low'), ...FALLEN_SHOTS(o, 'bright', 'low')],
  },
  broadsides: {
    describe: "a capital's broadside as you meet it: its lanes just lit, about to fire and with the shells in flight, from inside one, beside them, far above, by the guns and against the star, dark and bright, High and Low",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible, ...BROADSIDE_SHOTS('meridian', 'dark'), ...BROADSIDE_SHOTS('bastion', 'bright'), ...BROADSIDE_SHOTS('meridian', 'bright', 'low')],
  },
  'flight-hud': {
    describe: 'the whole flight HUD, and the same frames with none of it, with what it says as JSON: a quiet sector, a full Tender, then a fleet battle with every slot full, a missile and a lock on you, in the dark and against a star',
    steps: HUD_FLIGHT,
  },
  'hud-warnings': {
    describe: "the HUD's arrows, labels and warnings: a wave with a missile and a lock on you, a fleet battle, a boss, and every warning at once (--side compact|hegemony)",
    steps: HUD_WARNED,
  },
  'hud-top': {
    describe: "the top and the left of the HUD: a wave starting with your wing and the comms, a fleet battle, a boss, a duel, a planet, and the pause screen (--side compact|hegemony)",
    steps: HUD_TOP,
  },
  ...Object.fromEntries(Object.entries(SKIES).flatMap(([sky, seed]) => [
    [`ironmaw-${sky}`, {
      describe: `the Ironmaw under a ${sky} sky: whole, its rail charging, locked and fired, its spit's flare and spit, its jaws wide and shut, its blades, its machines' pulses and a haul`,
      steps: IRONMAW_SHOTS(seed),
    }],
    [`prism-${sky}`, {
      describe: `the Prism, its three warships locked in one, under a ${sky} sky: whole, its lance warned and fired, its crystals, gliding round to a new side, and your own shots coming back off its mirrors`,
      steps: PRISM_SHOTS(seed),
    }],
    [`swarm-${sky}`, {
      describe: `the Swarm from the seat under a ${sky} sky: its launch ship, each of its six shapes, its cage about to shut, and a command drone's drones going dark`,
      steps: SWARM_SHOTS(seed),
    }],
  ])),
  batteries: {
    describe: 'the main batteries of the Meridian and the Bastion, near and far: at rest, swinging, firing frame by frame, a fallen section, High and Low, under a dark and a bright sky',
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible, ...['meridian', 'bastion'].flatMap((design) => [
      ...BATTERY_SHOTS(design, 'dark'), ...BATTERY_SHOTS(design, 'bright'), ...BATTERY_SHOTS(design, 'dark', 'low'),
    ])],
  },
  turrets: {
    describe: "the turret family on the ships: each raider's turret close, from the other side (it follows your ship) and from fighting distance; the capitals' point defence, main and terrace batteries, and one destroyed",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible, ...TURRET_SHOTS],
  },
  'capital-guns': {
    describe: "the small guns that turn, the beacons and the idle main batteries of your Meridian and Bastion, near and from the usual distance, dark and bright, High and Low; and a broadside from a kilometre off",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible,
      ...['meridian', 'bastion'].flatMap((design) => [...GUN_SHOTS(design, 'dark'), ...GUN_SHOTS(design, 'bright'), ...GUN_SHOTS(design, 'dark', 'low'), ...GUN_PARTS(design)]),
      ...FAR_VOLLEY('dark'), ...FAR_VOLLEY('bright'), ...FAR_VOLLEY('dark', 'low')],
  },
  'capital-compare': {
    describe: 'the Hive-ark, the Meridian and the Bastion whole, each from the same four places, in the open and in a nebula',
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible, ...COMPARE('belt'), ...COMPARE('nebula')],
  },
  'hive-ark': {
    describe: "a raid on the Bloom's Hive-ark (--side compact): all round it at rest, at battle stations, a root bared, each section dead, its maw in the finisher, at High and Low, in three sectors",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible, ...HIVE_SHOTS],
  },
  'home-ground': {
    describe: "a Bloom pilot's own ground under a landing force: the HUD on arrival, a dropship coming down, landed, its burner at work, the beachhead, a nest burning, the ground from over it, and its markers; the Hegemony's on High, then the Compact's on Low (Bloom side, sector 8 up; add --gpu)",
    steps: ({ sector }) => [
      ...launchRun('bloom', Math.max(sector, 8)),
      ...HOME_GROUND(Math.max(sector, 8), 'hegemony'), { settle: 1 }, ...GROUND_SHOTS('high'),
      ...HOME_GROUND(Math.max(sector, 8), 'compact'), QUALITY('low'), { settle: 1 }, ...GROUND_SHOTS('low'),
    ],
  },
  'ark-home': {
    describe: "a Bloom pilot's home sector: the Hive-ark as it arrives, its flank, the approach to its maw, close to its sacs and spitters, aboard and the launch, over a dark and a bright sky at High and Low",
    steps: (o) => [...launchRun('bloom', o.sector), ...invincible, ...ARK_HOME_SHOTS],
  },
  'ark-grown': {
    describe: "the Hive-ark in a Bloom pilot's home sector plain and grown in every part: its flank, from far off, from behind, the approach to its maw and close by its sacs, its bladders and its back, over a dark and a bright sky; then grown at Low",
    steps: ({ sector }) => [
      ...launchRun('bloom', sector), ...invincible,
      ...[['dark', 'plain', 'high'], ['dark', 'grown', 'high'], ['bright', 'plain', 'high'], ['bright', 'grown', 'high'], ['dark', 'grown', 'low']].flatMap(([sky, state, quality]) => [
        { call: `(() => { starwake.gfx.setQuality('${quality}'); starwake.run.home.levels = ${JSON.stringify(state === 'grown' ? { sacs: 2, bladders: 1, gut: 2 } : {})}; return 'ok'; })()` },
        HOME_ARK(seedFor('belt', sky === 'dark' ? 4248 : 4242)), { call: `(starwake.sim.invincible = true, starwake.advance(1.5), 'ok')` }, { wait: 1500 },
        ...Object.entries({
          flank: [[620, 200, -520], [0, -20, -60]], far: [[1700, 420, -900], [0, 0, 0]], behind: [[-560, 170, 760], [0, 0, 60]], approach: [[60, 0, -640], [0, -30, -295]],
          sacs: [[330, 40, 40], [130, -20, 60]], bladders: [[300, 60, 500], [60, 20, 330]], back: [[110, 260, -260], [0, 130, -60]],
        }).flatMap(([name, [eye, to]]) => [AT_ARK(eye, to, { frames: 20 }), { shot: `${sky}-${quality}-${state}-${name}` }]),
      ]),
    ],
  },
  mines: {
    describe: "a minelayer's mine and one of yours as you fly: theirs asleep 130 ahead, waking, close, and coming from behind (the warning and the radar's blip), then yours after a dart, over a dark and a bright sky at High and Low",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      ...[['dark', seedFor('belt', 4248)], ['bright', seedFor('nebula', 4285)]].flatMap(([sky, seed]) => [
        { call: JUMP(Math.max(5, sector), JSON.stringify({ boss: null, planet: false, twist: null, capital: null, battle: null, sectorSeed: seed }), 'true') }, { settle: 3 },
        ...['high', 'low'].flatMap((quality) => [
          { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
          { call: MINE_AT({ ahead: 130 }) }, { shot: `${sky}-${quality}-1-asleep` },
          { call: MINE_AT({ ahead: 95, seconds: 0.5 }) }, { shot: `${sky}-${quality}-2-awake` },
          { call: MINE_AT({ ahead: 95, seconds: 0.95 }) }, { shot: `${sky}-${quality}-3-close` },
          { call: MINE_AT({ ahead: -60, seconds: 1.5 }) }, { shot: `${sky}-${quality}-4-behind` },
          { call: MINE_AT({ ahead: 60, seconds: 0.7, yours: true }) }, { shot: `${sky}-${quality}-5-yours` },
        ]),
      ]),
    ],
  },
  'ark-regrow': {
    describe: "Regrow in the Hive-ark's maw: its panel with none fallen, one fallen, sold and short of credits, then the creature leaving between the teeth and flying, over a dark and a bright sky",
    steps: (o) => [...launchRun('bloom', o.sector), ...invincible, ...ARK_REGROW_SHOTS],
  },
  bay: {
    describe: "the bay panel aboard your capital: a squadron sector with the wing in every state, the crews hurried, every hurt ship called, and a fleet battle's (--sector 8, or later)",
    steps: BAY,
  },
  hangar: {
    describe: 'sending ships out from your capital (--side compact|hegemony): the bay panel with nothing bought, bought and each refusal, then the ships leaving the bay and fighting, over a dark and a bright sky',
    steps: HANGAR,
  },
  'capital-repair': {
    describe: "repairs to your capital in a fleet battle (--side compact|hegemony): the panel's block put forward, stepped on and under way; a ring or a battery, a bay and an engine under repair from outside, done, and lost, over a dark and a bright sky",
    steps: CAPITAL_REPAIR,
  },
  'parts-heal': {
    describe: "a damaged part of the rival's capital in a fleet battle: just hurt, as it starts to heal, and twenty seconds on (--side compact|hegemony)",
    steps: PARTS_HEAL,
  },
  'capital-traffic': {
    describe: "your own capital's traffic (--side compact: the Meridian, hegemony: the Bastion): at rest a second and a half apart from 220 and 600, from 1,200 and in shade, each thing that moves close by, on watch, clearing off, at battle stations and at Low",
    steps: (o) => [...launchRun(o.side, o.sector), ...invincible, ...TRAFFIC_SHOTS(o)],
  },
  'capital-doors': {
    describe: "your own Bastion's bay doors: open with no enemy near its hull, shut with one at 80, along a flank and at one bay",
    steps: (o) => [...launchRun('hegemony', o.sector), ...invincible, ...OWN_CAPITAL('hegemony'), ...DOOR_SHOTS],
  },
  'capital-fall': {
    describe: "a fleet battle's capitals burning, yours first, then the rival's falling: its core exposed and its escape pods streaming, going dark, the last shells crossing and landing, breaking up, split, the pods flying on (--side compact: the Bastion, hegemony: the Meridian; --sector 8)",
    steps: CAPITAL_FALL,
  },
  readfight: {
    describe: "a fleet battle read stage by stage: the opening, NEXT from far and near, a shut part, a section opened and silenced, a bay, an engine, the turning point and the core (--side compact: against the Bastion, hegemony: the Meridian; --sector 8)",
    steps: READ_FIGHT,
  },
  fleetwar: {
    describe: 'a fleet battle as a war, act by act, held between the capitals: launched, the first groups meeting, the middle filled, a bombing run at the rival from behind, your own capital under its breakers, the reserves out and the field at its fullest (--side compact|hegemony; --sector 8)',
    steps: FLEET_WAR,
  },
  warrivals: {
    describe: "the rival's named squadron in a fleet battle: its hail at 1:00 and its strikers on your capital; then the battle lost, said in the comms, and the way out (--side compact|hegemony; --sector 8)",
    steps: ({ side, sector }) => {
      const rival = side === 'compact' ? 'hegemony' : 'compact';
      const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
      const striker = `sim.enemies.find((e) => e.alive && e.role === 'rival' && e.strike?.part)`;
      return [
        ...launchRun(side, sector), ...invincible,
        { call: JUMP(sector, changes, `true`) },
        PASS(20, '!sim.opening'),
        PASS(70, `sim.enemies.some((e) => e.alive && e.role === 'rival')`), { wait: 600 }, { shot: '1-squadron' },
        PASS(12), STAND(`(() => { const e = ${striker}; return e && e.flight.position.clone().add(e.flight.position.clone().sub(e.strike.part.flight.position).normalize().multiplyScalar(80)).add(new V(0, 30, 0)); })()`, `${striker}?.flight.position`), { shot: '2-striker' },
        BAR_AT('ours', 0, 1.5), STAND('ours.clone().add(new V(450, 200, 450))', 'ours'), { wait: 400 }, { shot: '3-lost' },
        PASS(6), { wait: 400 }, { shot: '4-way-out' },
      ];
    },
  },
  flames: {
    describe: 'engine flames: your ship at the least, top and boost speed with darts ahead; the ships every side can fly, a gunboat and a frigate side by side, at the three speeds, and beside a carrier at top; a Meridian and a Bastion from astern',
    steps: ({ side, sector }) => flameShots(side, sector),
  },
  messages: {
    describe: "what flight says: a squadron sector's arrival and a wave, a charging beam over an exchange of three lines, a rival's arrival, and a fleet battle's opening and fight (--sector 9)",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 9);
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, MESSAGES_SECTOR(side), `starwake.sim.phase === 'arrive'`) },
        { call: FLY_UNTIL('sim.time > 0.4') }, { wait: 500 }, { shot: 'arrival' },
        { call: FLY_UNTIL(`sim.phase === 'wave'`) },
        { call: INJECT(`[{ type: 'pickup', kind: 'credits', credits: 30 }, { type: 'callout', what: 'kill', id: 'x', name: 'Xenon', text: 'splash one' }]`) },
        { wait: 500 }, { shot: 'wave' },
        QUIET(),
        { call: INJECT(`[...${NEWS_EVENTS}, ...${JSON.stringify(EXCHANGE)}, { type: 'beamCharge', role: 'dreadnought', pos: starwake.sim.player.flight.position }]`) },
        { wait: 500 }, { shot: 'exchange' },
        QUIET(10),
        { call: INJECT(`[${JSON.stringify(PILOT_IN)}]`) },
        { wait: 500 }, { shot: 'hail' },
        { call: JUMP(n, BATTLE_SECTOR(side), `true`) },
        { call: FLY_UNTIL('sim.time > 0.4') }, { wait: 500 }, { shot: 'battle-open' },
        { call: FLY_UNTIL(`sim.opening?.phase === 'bay'`) }, { wait: 500 }, { shot: 'battle-bay' },
        { call: FLY_UNTIL('!sim.opening') }, QUIET(10),
        { call: INJECT(`[{ type: 'fighterDocked', first: true }, ...${NEWS_EVENTS}, ...${JSON.stringify([LINE('Xenon', 'That one was on your tail, lead. Was.'), LINE('Sable', 'Enjoy it, Xenon. I am coming for you.', { side: 'hegemony', foe: true })])}]`) },
        { wait: 500 }, { shot: 'battle' },
      ];
    },
  },
  comms: {
    describe: "where what happens is said (--side compact|hegemony; --sector 9): a sector's arrival, a boss arriving, a sector cleared, a fleet battle's opening, a raid's step and a missile coming",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 9), rival = side === 'compact' ? 'hegemony' : 'compact';
      const open = { planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, territory: fillTerritory('rival1', side, rival) };
      const at = (changes) => ({ call: JUMP(n, JSON.stringify({ ...open, ...changes }), 'true') });
      const fly = (seconds) => ({ call: `(() => { for (let i = 0; i < ${seconds} * 60; i++) starwake.advance(1 / 60); return 'ok'; })()` });
      const say = (events) => ({ call: INJECT(JSON.stringify(events)) });
      return [
        ...launchRun(side, n), ...invincible,
        at({ boss: null, sectorSeed: SKIES.bright }), fly(1), { wait: 400 }, { shot: '1-arrival' },
        QUIET(), at({ boss: 'dreadnought', sectorSeed: SKIES.dark }),
        { call: BOSS_IN.replace('starwake.advance(6)', 'starwake.advance(1)') }, { wait: 400 }, { shot: '2-boss' },
        QUIET(), at({ boss: null, sectorSeed: SKIES.dark }), QUIET(),
        { call: `(() => { const sim = starwake.sim; for (let i = 0; i < 80 && !sim.gate; i++) { sim.skipWave(); sim.killAllEnemies(); starwake.advance(0.5); } return sim.gate ? 'cleared' : 'FAIL: no gate'; })()` }, { wait: 400 }, { shot: '3-clear' },
        at({ boss: null, mix: { kind: 'battle', wing: 0 }, battle: { rival }, sectorSeed: SKIES.dark }),
        { call: FLY_UNTIL(`sim.opening?.phase === 'bay'`) }, fly(0.5), { wait: 400 }, { shot: '4-fleet' },
        QUIET(), at({ boss: null, capital: 'meridian', territory: { kind: 'rival', sides: [rival] }, sectorSeed: SKIES.dark }), QUIET(),
        say([{ type: 'alarm', count: 7 }, { type: 'sectionShield' }]), { wait: 400 }, { shot: '5-raid' },
        QUIET(), at({ boss: null, sectorSeed: SKIES.bright }), fly(10),
        { call: `(() => {
          const sim = starwake.sim, p = sim.player, V = p.flight.position.constructor;
          const side = new V(0.75, 0.1, 0.55).applyQuaternion(p.flight.quaternion);
          sim.ordnance.spawn({ kind: 'missile', pos: p.flight.position.clone().addScaledVector(side, 210), vel: side.clone().multiplyScalar(-150), damage: 1, life: 6, turnRate: 3, owner: 'enemy', target: p, targetId: p.id });
          starwake.advance(1 / 60);
          return document.querySelector('.missile-warn').textContent || 'FAIL: no missile';
        })()` }, { shot: '6-missile' },
      ];
    },
  },
  radio: {
    describe: 'your squadmates on the radio, as the sim has them talk: an escort (an ordinary fight) at its first two lines and a squadron sector at its first four; then the longest line',
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 5);
      return [
        ...launchRun(side, n), ...invincible,
        ...[['escort', 2, { kind: 'escort', wing: 2 }], ['squadron', 4, { kind: 'squadron', role: 'attack', wing: 3 }]].flatMap(([name, shots, mix]) => [
          { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, 'hegemony'), mix, planet: false, twist: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) },
          ...Array.from({ length: shots }, (_, i) => [{ call: FLY_UNTIL(`document.querySelector('.log .voice')`, 120) }, { wait: 500 }, { shot: `${name}-${i + 1}` }, QUIET(6)]).flat(),
        ]),
        { call: INJECT(JSON.stringify([LINE('Fletcher', "Dear Tilde: we lost Tinderbox. I can't write this one yet.")])) },
        { call: `(() => { const v = [...document.querySelectorAll('.log .voice')].at(-1), rows = Math.round((v.clientHeight - 6) / (15 * 1.35)); return rows <= 2 ? rows + ' rows' : 'FAIL: ' + rows + ' rows'; })()` },
        { wait: 500 }, { shot: 'longest' },
      ];
    },
  },
  rivals: {
    describe: "the other side on the radio, over a squadron sector: a rival's hail and the exchange it opens in the log, their last words, the Bloom's echo, a carrier's LAST STAND over them, and the run-over screen's quoted word",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 5);
      const talk = (last) => ({ talk: { id: 'h1', ...(last ? { last } : {}) } });
      const hail = { ...RIVAL, what: 'hail', id: 'p' };
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, 'hegemony'), mix: { kind: 'squadron', role: 'attack', wing: 3 }, planet: false, twist: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) },
        QUIET(10),
        { call: INJECT(JSON.stringify([PILOT_IN, LINE('Pyre', 'Two ships I\'ve lost to you, and I\'ve never heard your voice.', { ...hail, hail: true, ...talk() })])) },
        { wait: 500 }, { shot: 'hail' },
        QUIET(4),
        { call: INJECT(JSON.stringify([LINE('Pyre', 'Not even now?', { ...hail, ...talk() }), LINE('Kite', "Don't take it to heart. Lead doesn't talk to us either.", { what: 'hail', ...talk(true) })])) },
        { wait: 500 }, { shot: 'log' },
        QUIET(12),
        { call: INJECT(JSON.stringify([LINE('Pyre', "If there's a pod in this heap, I'll see you again.", { ...RIVAL, what: 'lastWords' }), LINE('Xenon', 'tucked in... close. tucked in. close.', { what: 'echo', echo: true }), LINE('Kite', 'Switch channels. Please, somebody switch channels.', { what: 'echoed' })])) },
        { wait: 500 }, { shot: 'echo' },
        { call: JUMP(n + 1, JSON.stringify({ territory: fillTerritory('rival1', side, 'hegemony'), mix: { kind: 'squadron', role: 'attack', wing: 3 }, planet: false, twist: null, capital: null, battle: null }), `true`) },
        QUIET(10),
        { call: INJECT(JSON.stringify([{ ...PILOT_IN, callsign: 'SABLE' }, { type: 'lastStand', role: 'carrier' }])) },
        { wait: 500 }, { shot: 'last-stand' },
        { call: `starwake.showRunOver(${JSON.stringify(RUN_OVERS.record)}, { still: true }) ?? 'ok'` },
        { wait: 300 }, { shot: 'run-over' },
      ];
    },
  },
  trust: {
    describe: 'a squadmate calls for help (the mark on whoever is on them, ahead and off the screen), your hit answers it, one comes for you as your hull goes (GUARDING YOU), the warned enemy on the arrows and the radar and one shot down with nobody come',
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 8), STAGE = 'window.__aid';
      // Your ship, the mates and the enemy held where the picture needs them, step by step.
      const fly = (seconds, hold, until = 'false') => ({ call: `(() => {
        const sim = starwake.sim, p = sim.player, f = p.flight, V = f.position.constructor, s = ${STAGE};
        const ahead = () => new V(0, 0, -1).applyQuaternion(f.quaternion), up = () => new V(0, 1, 0).applyQuaternion(f.quaternion), right = () => new V(1, 0, 0).applyQuaternion(f.quaternion);
        const hit = (ship, source, damage) => sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new V(0, ship.radius + 3, 0)), vel: new V(0, -420, 0).add(ship.flight.velocity), damage, owner: source === p.id ? 'player' : 'enemy', life: 0.2, radius: 0.6, source });
        for (let i = 0; i < ${seconds} * 60; i++) { ${hold}; if (${until}) return 'ok'; starwake.advance(1 / 60); }
        return ${until === 'false' ? `'ok'` : `'FAIL: never ' + ${JSON.stringify(until)}`};
      })()` });
      const spawn = (role) => ({ call: `(() => {
        const sim = starwake.sim, w = ${STAGE}.w;
        ${CLEAR_FIELD}
        const e = ${STAGE}.foe = sim.spawnEnemy('${role}', w.flight.position.clone());
        e.arrival = 0;
        return 'ok';
      })()` });
      const TROUBLE = `s.foe.stun = 1; s.w.dmg.shield = 0; s.foe.dmg.hull = s.foe.dmg.hullMax; s.w.flying.traits = { ...s.w.flying.traits, nerve: 1 }; s.foe.flight.velocity.copy(s.w.flight.velocity)`;
      const AHEAD = `s.w.flight.position.copy(f.position).addScaledVector(ahead(), 190).addScaledVector(right(), 30); s.foe.flight.position.copy(s.w.flight.position).addScaledVector(ahead(), 60).addScaledVector(up(), 34).addScaledVector(right(), -60)`;
      const ASIDE = `s.w.flight.position.copy(f.position).addScaledVector(ahead(), -160).addScaledVector(right(), 260); s.foe.flight.position.copy(s.w.flight.position).addScaledVector(right(), 90)`;
      const squad = `starwake.sim.wing.filter((w) => w.mate)`;
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), mix: { kind: 'squadron', role: 'attack', wing: 3 }, planet: false, twist: null, boss: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) },
        { call: FLY_UNTIL(`sim.wing.every((w) => !(w.arrival > 0))`) }, { call: `(() => { const sim = starwake.sim; ${CLEAR_FIELD} sim.phaseTimer = Infinity; return 'ok'; })()` }, QUIET(10),
        { call: `(() => { const sim = starwake.sim, [w, far] = ${squad}; if (!far) return 'FAIL: not two mates'; ${STAGE} = { w, near: w, far }; return 'ok'; })()` },
        spawn('strafer'),
        fly(3, `${TROUBLE}; ${AHEAD}; if (i % 30 === 0) hit(s.w, s.foe.id, 1)`, `sim.aid.call && document.querySelector('.log .voice')`),
        fly(0.5, `${TROUBLE}; ${AHEAD}`), { wait: 300 }, { shot: 'call' },
        fly(0.5, `${TROUBLE}; ${ASIDE}`), { wait: 300 }, { shot: 'call-behind' },
        fly(3, `${TROUBLE}; ${AHEAD}; if (i % 30 === 0) hit(s.foe, p.id, 1)`, `!sim.aid.call`),
        fly(1.5, `${TROUBLE}; ${AHEAD}; s.w.dmg.shield = 20`), { wait: 300 }, { shot: 'news' },
        fly(3, `${TROUBLE}; ${AHEAD}; s.w.dmg.shield = 20`), { wait: 300 }, { shot: 'answered' },
        QUIET(8),
        { call: `(() => { const sim = starwake.sim; sim.invincible = false; sim.pilotLog[${STAGE}.near.mate.id].trust = 3; return 'ok'; })()` },
        spawn('strafer'),
        fly(3, `s.foe.stun = 1; p.dmg.shield = 0; if (!s.hurt) { p.dmg.hull = p.dmg.hullMax * 0.36; s.hurt = true; } s.foe.flight.position.copy(f.position).addScaledVector(ahead(), 330).addScaledVector(up(), 60); s.foe.dmg.hull = s.foe.dmg.hullMax; if (i % 30 === 0 && !sim.aid.guard) hit(p, s.foe.id, 4); s.near.flight.position.copy(f.position).addScaledVector(ahead(), 170).addScaledVector(right(), 40)`, `sim.aid.guard`),
        fly(1.2, `s.foe.stun = 1; p.dmg.regenTimer = 9; s.foe.dmg.hull = s.foe.dmg.hullMax; Object.assign(sim.hurtYou, { by: s.foe.id, at: sim.time }); s.foe.flight.position.copy(f.position).addScaledVector(ahead(), 330).addScaledVector(up(), 60); s.near.flight.position.copy(f.position).addScaledVector(ahead(), 170).addScaledVector(right(), 40)`),
        { wait: 300 }, { shot: 'rescue' },
        { call: `(() => { starwake.sim.invincible = true; return 'ok'; })()` }, QUIET(10),
        spawn('rammer'),
        fly(4, `s.foe.stun = 1; const c = Math.max(0, 399 - i * 0.4); s.foe.flight.position.copy(f.position).addScaledVector(ahead(), -c * 0.9).addScaledVector(right(), c * 0.43); s.foe.flight.velocity.copy(f.velocity).addScaledVector(f.position.clone().sub(s.foe.flight.position).normalize(), 70); [s.w, s.far].forEach((w, k) => w.flight.position.copy(f.position).addScaledVector(ahead(), 120).addScaledVector(right(), 80 * k - 40))`, `sim.aid.warned && document.querySelector('.log .voice')`),
        QUIET(0.3), ...[1, 2, 3].flatMap((k) => [{ wait: 130 }, { shot: `warned-${k}` }]), // its marks blink
        QUIET(8), spawn('strafer'),
        { call: `(() => { const s = ${STAGE}; s.w = s.far; s.w.mate.trust = 2; s.foe.flight.position.copy(s.w.flight.position); return 'ok'; })()` },
        fly(3, `${TROUBLE}; ${AHEAD}; if (i % 30 === 0) hit(s.w, s.foe.id, 1)`, `sim.aid.call`),
        fly(5, `${TROUBLE}; ${AHEAD}`),
        fly(1, `if (s.w.alive) { ${TROUBLE}; ${AHEAD}; } if (i === 0) hit(s.w, s.foe.id, 1e6)`), { wait: 300 }, { shot: 'nobody-came' },
      ];
    },
  },
  parley: {
    describe: 'a rival who talks terms: a lone one calls you out (news, the nameplate, their line), the one on one taken and won, another asks for quarter and is let go, and one who owes you holding fire',
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 6), theirs = side === 'compact' ? 'hegemony' : 'compact';
      // One rival of theirs, `more` over their record, arriving ahead; the draws settled so that the moment comes.
      const arrive = (i, more, nature) => ({ call: `(() => {
        const sim = starwake.sim, f = sim.player.flight;
        ${CLEAR_FIELD}
        sim.phaseTimer = Infinity;
        const all = starwake.run.war.pilots.filter((p) => p.side === '${theirs}');
        const pilot = { ...all[${i}], habit: 'hunter', rival: true, traits: { ...all[${i}].traits, nerve: 0.7 }, ...${JSON.stringify(more)} };
        const [e] = sim.spawnFlight([pilot], f.position.clone().set(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(300).add(f.position));
        if (!e) return 'FAIL: nobody arrived';
        e.nature = ${JSON.stringify(nature)};
        window.__rival = e;
        window.__hurt = false; // your wing is kept from felling them until a picture hurts them
        return pilot.callsign;
      })()` });
      // Fly until `until`, the rival held 260 ahead of you and, but for a `hit` that fells them, their hull up (your wing
      // would have them down before the picture); `hit` damage put into them on the first step (again and again till they fall, if it fells them).
      const fly = (seconds, { until = 'false', hit = 0 } = {}) => ({ call: `(() => {
        const sim = starwake.sim, p = sim.player, f = p.flight, V = f.position.constructor, e = window.__rival;
        for (let i = 0; i < ${seconds} * 60; i++) {
          if (e.alive && !(e.arrival > 0)) {
            e.flight.position.copy(f.position).addScaledVector(new V(0, 0, -1).applyQuaternion(f.quaternion), 260).addScaledVector(new V(0, 1, 0).applyQuaternion(f.quaternion), 30);
            e.flight.velocity.copy(f.velocity);
            if (${hit} < 1e3 && !e.terms && !window.__hurt) e.dmg.hull = e.dmg.hullMax;
          }
          if (${hit} >= 1e3) Object.assign(e.dmg, { shield: 0, hull: 1 });
          if (${hit} && (i === 0 || (${hit} >= 1e3 && i % 10 === 0))) sim.projectiles.spawn({ pos: e.flight.position.clone().add(new V(0, e.radius + 3, 0)), vel: new V(0, -420, 0).add(e.flight.velocity), damage: ${hit}, owner: 'player', life: 1, radius: 0.6, source: p.id });
          if (${until}) return 'ok';
          starwake.advance(1 / 60);
        }
        return ${until === 'false' ? `'ok'` : `'FAIL: never ' + ${JSON.stringify(until)}`};
      })()` });
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, theirs), mix: { kind: 'squadron', role: 'attack', wing: 3 }, planet: false, twist: null, boss: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) },
        { call: FLY_UNTIL(`sim.wing.every((w) => !(w.arrival > 0))`) }, { call: `(() => { const sim = starwake.sim; ${CLEAR_FIELD} sim.phaseTimer = Infinity; return 'ok'; })()` }, QUIET(10),
        arrive(0, {}, { asks: false, calls: true }),
        fly(20, { until: 'sim.parley.call' }), fly(1.2), { wait: 400 }, { shot: 'called' },
        fly(1.5, { hit: 1 }), { wait: 400 }, { shot: 'taken' },
        QUIET(6), fly(3, { hit: 1e6, until: '!e.alive' }), fly(1), { wait: 400 }, { shot: 'won' },
        QUIET(10),
        arrive(1, {}, { asks: true, calls: false }), fly(4),
        { call: `(() => { const e = window.__rival; e.flying.fly = { ...e.flying.fly, breakAt: 0.9 }; window.__hurt = true; e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax * 0.4; return 'ok'; })()` },
        fly(1.2, { until: 'false' }), { wait: 400 }, { shot: 'asks' },
        fly(8, { until: '!e.alive' }), fly(1), { wait: 400 }, { shot: 'let-go' },
        QUIET(10),
        arrive(2, { debt: true }, { asks: false, calls: false }), fly(3), { wait: 400 }, { shot: 'owes' },
      ];
    },
  },
  flights: {
    describe: 'a rival flight of five over a squadron sector: arriving in formation with its one hail, the fight joined, a mate of yours picked on (the pickers marked ON them), one pulling out hurt, and THEY BREAK OFF',
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 15);
      const arrive = `(() => {
        const sim = starwake.sim, f = sim.player.flight;
        ${CLEAR_FIELD}
        const at = f.position.clone().set(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(320).add(f.position);
        sim.phaseTimer = Infinity;
        return sim.spawnFlight(starwake.run.war.pilots.slice(0, 5), at).length === 5 ? 'ok' : 'FAIL: no flight';
      })()`;
      const hurt = (pick, share) => `(() => { const e = ${pick}; e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax * ${share}; e.dmg.regenTimer = 1e9; return 'ok'; })()`;
      const STAYING = `starwake.sim.enemies.filter((e) => e.alive && e.role === 'rival' && !e.pilot.broke && e.flying.habit !== 'stubborn')`;
      const watch = `(() => { // your ship put 90 off the mate picked on, facing them
        const sim = starwake.sim, f = sim.player.flight, on = sim.enemies.find((e) => e.order?.on)?.order.on;
        const mate = sim.wing.find((w) => w.callsign === on);
        if (!mate) return 'FAIL: no one picked on';
        const to = f.position.clone().set(0, 0, -1).applyQuaternion(f.quaternion);
        f.position.copy(mate.flight.position).addScaledVector(to, -90);
        return 'ok, watching ' + on;
      })()`;
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, JSON.stringify({ territory: fillTerritory('rival1', side, 'hegemony'), mix: { kind: 'squadron', role: 'attack', wing: 3 }, planet: false, twist: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) },
        { call: FLY_UNTIL(`sim.wing.every((w) => !(w.arrival > 0))`) }, QUIET(6),
        { call: arrive },
        { call: FLY_UNTIL(`sim.enemies.some((e) => e.role === 'rival' && !(e.arrival > 0))`) }, { wait: 500 }, { call: ROSTER_CLEAR(5) }, { shot: 'arrival' },
        QUIET(3), { wait: 300 }, { shot: 'joined' },
        { call: hurt('starwake.sim.wing[0]', 0.15) },
        { call: FLY_UNTIL(`sim.enemies.some((e) => e.order?.on)`) }, QUIET(3), { call: watch }, QUIET(0.4), { wait: 300 }, { shot: 'picked' },
        { call: hurt(`${STAYING}.at(-1)`, 0.2) },
        QUIET(1), { wait: 300 }, { shot: 'pulls-out' },
        { call: `(() => { for (const e of starwake.sim.enemies.filter((e) => e.alive && e.role === 'rival' && !e.pilot.broke)) { e.flying.habit = 'jinker'; e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax * 0.2; e.dmg.regenTimer = 1e9; } return 'ok'; })()` },
        { call: FLY_UNTIL(`sim.enemies.filter((e) => e.alive && e.role === 'rival').every((e) => e.pilot.broke)`) }, { wait: 300 }, { shot: 'break-off' },
      ];
    },
  },
  duel: {
    describe: 'a squadron duel: its card on the route, the arrival card, forming up, their squadron arriving with the two nerve bars and the way out, the fight, one of theirs and one of yours falling back, THEY BREAK OFF, then another lost (WE BREAK OFF)',
    steps: ({ side }) => {
      const theirs = side === 'compact' ? 'hegemony' : 'compact';
      const jump = { call: JUMP(8, JSON.stringify({ territory: fillTerritory('rival1', side, theirs), mix: { kind: 'squadron', role: 'attack', wing: 3, duel: { theirs: 4 } }, planet: false, twist: null, boss: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) };
      const toDuel = [
        { call: FLY_UNTIL(`sim.phase === 'wave' && sim.enemies.length > 0`) }, { call: `(starwake.sim.skipWave(), 'ok')` },
        { call: FLY_UNTIL(`sim.phase === 'formup'`) }, QUIET(3),
      ];
      const arrive = [
        { call: `(starwake.sim.skipWave(), 'ok')` },
        { call: FLY_UNTIL(`sim.phase === 'duel' && sim.enemies.some((e) => e.role === 'rival' && !(e.arrival > 0))`) },
      ];
      const hurt = (pick) => ({ call: `(() => { const e = ${pick}; e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax * 0.2; e.dmg.regenTimer = 1e9; return 'ok'; })()` });
      const ON_ROUTE = `(() => {
        for (let n = 8; n < 40; n++) {
          starwake.jumpToSector(n);
          starwake.warpToRoute();
          for (const b of document.querySelectorAll('.route-dest')) {
            b.focus();
            if (document.querySelector('.route-detail').textContent.includes('SQUADRON DUEL')) return 'a duel card from sector ' + n;
          }
        }
        return 'FAIL: no duel card';
      })()`;
      return [
        ...launchRun(side, 8), ...invincible,
        jump, QUIET(0.6), { wait: 300 }, { shot: 'arrival-card' },
        ...toDuel, { wait: 300 }, { shot: 'form-up' },
        ...arrive, { wait: 500 }, { shot: 'their-squadron' },
        QUIET(6), { wait: 300 }, { shot: 'joined' },
        hurt(`starwake.sim.enemies.filter((e) => e.alive && e.role === 'rival').at(-1)`), hurt('starwake.sim.wing.find((w) => w.alive && w.mate)'),
        QUIET(1), { wait: 300 }, { shot: 'falling-back' },
        QUIET(5), { wait: 300 }, { shot: 'down-one' },
        { call: `(starwake.sim.duel.theirs.broken = true, starwake.advance(0.5), 'ok')` }, { wait: 300 }, { shot: 'they-break' },
        { call: FLY_UNTIL(`sim.phase === 'gate'`) }, { wait: 400 }, { shot: 'won' },
        jump, ...toDuel, ...arrive, QUIET(4),
        { call: `(starwake.sim.duel.ours.nerve = 0, starwake.advance(0.5), 'ok')` }, { wait: 300 }, { shot: 'we-break' },
        { call: FLY_UNTIL(`sim.phase === 'gate'`) }, QUIET(3), { wait: 300 }, { shot: 'lost' },
        { call: ON_ROUTE }, { settle: 4 }, { wait: 1500 }, { shot: 'route-card' },
      ];
    },
  },
  'capital-tab': {
    describe: "the hangar's Capital tab: your side's ship whole, hurt, a part being fixed and all of it broken; an improvement on offer, once bought, the second still closed, all of them, and one asleep; the defences' and the engines' first, second and both bought; each part's third; the run's end naming what broke, and the tab its line opens (--side bloom: the Hive-ark's three parts, hurt, healed and grown)",
    steps: ({ side }) => {
      const left = (parts, levels = {}, won = 0) => ({ call: `(() => { starwake.progress.capitals = ${JSON.stringify({ [side]: { broken: parts, levels } })}; starwake.progress.warsWon = { '${side}': ${won} }; starwake.progress.credits = 18420; return 'ok'; })()` });
      const tab = (id) => ({ click: `#dock-tab-${id}` });
      const again = (parts, shot, levels, won, pick) => [tab('shop'), left(parts, levels, won), tab('capital'), ...(pick ? [{ click: `.cap-part.${pick}` }] : []), { wait: 1200 }, { shot }]; // the tab draws what it is opened on
      const each = (level) => ({ bays: level, defences: level, engines: level, decks: level }), every = each(3);
      const open = [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 }];
      if (side === 'bloom') {
        const all = { sacs: 2, bladders: 1, gut: 2 };
        return [
          ...open, tab('capital'), { wait: 1200 }, { shot: 'whole' },
          ...again(['sacs', 'gut'], 'hurt'), { click: '.cap-told .cap-buy' }, { wait: 900 }, { shot: 'healing' }, { wait: 5000 }, { shot: 'healed' },
          ...again(['sacs', 'bladders', 'gut'], 'all-broken'),
          ...again([], 'offered', {}, 0, 'sacs'), { click: '.cap-told .cap-buy' }, { wait: 1200 }, { shot: 'grown-one' },
          ...[['sacs', 2], ['bladders', 1], ['gut', 1], ['gut', 2]].flatMap(([id, n]) => again([], `${id}-${n}`, { [id]: n }, 0, id)),
          ...again([], 'all-grown', all, 0, 'gut'), ...again(['sacs', 'gut'], 'asleep', all, 0, 'sacs'),
        ];
      }
      return [
        ...open, tab('capital'), { wait: 1200 }, { shot: 'whole' },
        ...again(['bays', 'defences'], 'hurt'),
        { click: '.cap-told .cap-buy' }, { wait: 900 }, { shot: 'fixing' }, { wait: 5000 }, { shot: 'fixed' },
        ...again(['bays', 'defences', 'engines', 'decks'], 'all-broken'),
        ...again([], 'offered', {}, 0, 'bays'), { click: '.cap-told .cap-buy' }, { wait: 1200 }, { shot: 'bought-one' },
        ...again([], 'second-open', { engines: 1, decks: 1 }, 1, 'engines'),
        ...again([], 'all-bought', every, 1, 'decks'), ...again(['bays', 'engines'], 'asleep', every, 1, 'bays'),
        ...['defences', 'engines'].flatMap((id) => ['first', 'second', 'both'].flatMap((name, n) => again([], `${id}-${name}`, { [id]: n }, 1, id))),
        ...['bays', 'defences', 'engines', 'decks'].flatMap((id) => again([], `${id}-third`, each(2), 1, id)),
        ...launchFromDock(1), left(['bays', 'defences']),
        { call: `starwake.showRunOver(${JSON.stringify({ ...RUN_OVERS.lost, credits: 480, war: null, word: null, capital: { design: side === 'compact' ? 'meridian' : 'bastion', broken: ['bays', 'defences'] } })}, { still: true }) ?? 'ok'` },
        { wait: 300 }, { shot: 'run-over' }, { call: `(() => {
          const b = document.querySelector('.ro-capital button'), r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (!b.contains(hit)) return 'FAIL: the line takes no click';
          b.click(); // by script, as Details is in run-over
          return 'opened';
        })()` }, { wait: 1200 }, { shot: 'from-run-over' },
      ];
    },
  },
  'capital-own': {
    describe: "the hangar's Capital tab with the upgrades only your side's ship has: on offer, one bought, all, and short of credits",
    steps: ({ side }) => {
      const own = OWN_UPGRADES[side], ship = side === 'bloom' ? { broken: [] } : { broken: [], levels: { bays: 2, decks: 1 } };
      const has = (bought, credits, shot) => [{ click: '#dock-tab-shop' }, { call: `(() => { starwake.progress.capitals = ${JSON.stringify({ [side]: { ...ship, own: bought } })}; starwake.progress.credits = ${credits}; return 'ok'; })()` }, { click: '#dock-tab-capital' }, { wait: 1200 }, { shot }];
      return [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 }, ...has([], 24500, 'offered'), { click: `.cap-up.${own.at(-1)} .cap-buy` }, { wait: 600 }, { shot: 'one' }, ...has(own, 4500, 'all'), ...has([], 4500, 'short')];
    },
  },
  'run-over': {
    describe: 'the run-over screen for every kind of run, over a bright planet, open space and pure white; then mid-reveal, and its Details',
    steps: ({ side }) => [
      ...launchRun(side, 6), ...invincible,
      { key: 'KeyL' },
      { key: 'KeyL', until: `starwake.sim.terrain?.plan.biome === 'ice'`, max: 12 },
      { settle: 3 },
      ...runOvers('planet'),
      { call: `starwake.jumpToSector(1) || 'FAIL: jumpToSector refused'` },
      { settle: 1 },
      ...runOvers('space'),
      { call: `starwake.showRunOver(${JSON.stringify(RUN_OVERS.record)}) ?? 'ok'` },
      { wait: 1100 },
      { shot: 'reveal' },
      { call: `starwake.showRunOver(${JSON.stringify(RUN_OVERS.full)}, { still: true }) ?? 'ok'` },
      { call: `document.querySelector('#btn-details').click() ?? 'ok'` }, // by script: a click here trips over the cursor parked on the run-over screen
      { shot: 'details' },
      { call: `document.querySelector('.ro-close').click() ?? 'ok'` },
      { call: `(() => { document.getElementById('game').style.visibility = 'hidden'; document.body.style.background = '#fff'; return 'ok'; })()` },
      ...runOvers('white'),
    ],
  },
  'sky-gate': {
    describe: 'the story won: the broken Gate in the sky of the Bloom\'s space, under a red, a dark and a bright sky (--gpu)',
    sheet: { columns: 1, kb: 700 },
    steps: () => [
      ...launchRun('compact', 1), ...invincible,
      ...Object.entries(SKIES).flatMap(([name, seed]) => [
        { call: JUMP(8, `{ territory: ${JSON.stringify(INCURSION_SPACE)}, sectorSeed: ${seed}, planet: false, twist: null, capital: null, battle: null, boss: null, mix: { kind: 'solo', wing: 0 }, voyage: { ...starwake.run.voyage, heard: 20, done: 5 } }`, 'starwake.sim.skyGate') },
        { call: `(() => { const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, Q = f.quaternion.constructor;
          for (const a of sim.asteroids) a.pos.y -= 9000;
          const way = new V(...sim.skyGate);
          f.quaternion.setFromRotationMatrix(new M().lookAt(new V(), way, new V(0, 1, 0))).multiply(new Q().setFromAxisAngle(new V(0, 1, 0), 0.22)).multiply(new Q().setFromAxisAngle(new V(1, 0, 0), -0.1)); sw.aim.reset(f.quaternion);
          for (let i = 0; i < 100; i++) { for (const e of sim.enemies) e.alive = false; sw.advance(1 / 60); } return 'ok'; })()` },
        { shot: name },
      ]),
    ],
  },
  'gate-shape': {
    describe: 'the broken Gate as the game draws it, traced into the mask the sky paints: run by scripts/skygate-shape.mjs, not by hand (--gpu)',
    steps: () => [
      ...launchRun('compact', 1), { call: LAST_BOSS(5) }, { call: GATE_SHAPE },
      { call: `(() => { const w = 320, h = Math.round(w * __shape.height / __shape.width), c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.drawImage(__shape, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, runs = []; let on = false, n = 0;
        for (let i = 3; i < d.length; i += 4) { if ((d[i] >= 128) !== on) { runs.push(n.toString(36)); n = 0; on = !on; } n++; }
        runs.push(n.toString(36)); return 'MASK ' + w + ' ' + h + ' ' + runs.join('.'); })()` },
      { shot: 'seen' },
    ],
  },
  'title-won': {
    describe: 'the title screen of a pilot who has won the story: the Starwake out in the dark with its wake, in the paint of --side (--gpu --fonts)',
    steps: ({ side }) => [
      { wait: 600 }, { call: `(() => { const p = starwake.progress; p.voyage = { heard: 20, done: 5, ship: true, seen: true }; localStorage.setItem('starwake:progress', JSON.stringify({ ...p, side: '${side}' }));
        Storage.prototype.setItem = () => {}; setTimeout(() => location.reload(), 0); return 'again'; })()` },
      { wait: 800 }, { call: `(async () => { for (let i = 0; i < 600 && !document.querySelector('#game.shown'); i++) await new Promise((r) => setTimeout(r, 100)); return 'ok'; })()` }, { wait: 1200 }, { shot: 'title' },
      { click: '#screen' }, { wait: 1500 }, { shot: 'hangar' },
    ],
  },
  title: {
    describe: 'the title screen',
    steps: () => [{ wait: 600 }, { shot: 'title' }],
  },
  ironclad: {
    describe: "the Hegemony's Ironclad: its Shop card and Loadout, then from the chase camera, all sides and far off, turrets at rest, firing and loosing a broadside, at high and low, under a dark and a bright sky",
    steps: ({ sector }) => [
      // Bought before the dock is drawn, as the Shepherd's: the dock keeps its own view of the ship.
      { click: '#screen' }, { call: FLY_IRONCLAD }, { click: SIDE_CHOICE('hegemony') }, { wait: 600 },
      { click: '#dock-tab-loadout' }, { wait: 600 }, { shot: 'dock-loadout' }, { click: '#dock-tab-shop' }, { wait: 800 }, { shot: 'dock-shop' },
      ...launchFromDock(sector), ...invincible,
      // High first (the quality the page starts at), then Low: one switch, as each makes its shaders again.
      ...['high', 'low'].flatMap((quality) => [
        { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` }, { wait: 1500 },
        ...[['dark', seedFor('belt', 4248)], ['bright', seedFor('nebula', 4285)]].flatMap(([sky, seed]) => [
          { call: JUMP(sector, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sectorSeed: seed }), 'true') },
          { call: STARLIT }, { call: DARTS_AHEAD(160) }, { call: FLANKS(0.4) }, { call: HOLD_FOR(1.5) }, ...ironcladViews(`${sky}-${quality}-rest`),
          { call: DARTS_ABEAM }, { call: FLANKS(0) }, { call: HOLD_FOR(2) }, ...ironcladViews(`${sky}-${quality}-firing`),
          { call: FLANKS(1) }, { call: HOLD_FOR(0.3) }, ...ironcladViews(`${sky}-${quality}-broadside`),
          { call: `(() => { for (const { e } of window.__held) e.alive = false; window.__held = []; return 'clear'; })()` }, { call: FLANKS(1) }, { call: HOLD_FOR(1) }, { call: HUD_BACK }, { shot: `${sky}-${quality}-loaded-chase` },
        ]),
      ]),
    ],
  },
  brood: {
    describe: "a Bloom pilot's brood: its dock page with upgrades and the Shop's seeds, each stage near (a mimic shut) and at a wingman's distance (open, with enemy creatures) over dark, bright and ice, a seed pod and its pick-up, the spore call, then feeding, falling and regrowing",
    steps: ({ sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE('bloom') }, { wait: 600 }, { call: BROOD_PICKED },
      { click: '#dock-tab-war' }, { wait: 400 }, { click: '.war-page[data-page="squadron"]' }, { wait: 600 },
      { click: '.squad-pick[data-id="brood1"]' }, { wait: 400 }, { shot: 'page' },
      { click: '.squad-pick[data-id="brood5"]' }, { wait: 400 }, { shot: 'page-regrowing' },
      { click: '#dock-tab-shop' }, { wait: 600 }, { call: SEEDS_SHOWN }, { wait: 400 }, { shot: 'shop' },
      ...launchFromDock(sector), ...invincible,
      ...BROOD_SKIES.flatMap(([sky, seed]) => [0, 4, 12].flatMap((xp) => [
        { call: BROOD_FED(xp) },
        { call: JUMP(Math.max(sector, 3), JSON.stringify({ sectorSeed: seed, planet: false, twist: null, capital: null, battle: null }), 'true') },
        { settle: 1 }, { call: `starwake.advance(4) ?? 'the sector card gone'` }, { call: BROOD_POSE(false, true) }, { call: BROOD_HOLD() }, { shot: `near-${sky}-${STAGE_OF[xp]}` },
        { call: BROOD_POSE(false, true, 2.6) }, { call: BROOD_HOLD() }, { shot: `face-shut-${sky}-${STAGE_OF[xp]}` },
        { call: BROOD_POSE('far', true, 2.6) }, { call: BROOD_HOLD() }, { shot: `face-open-${sky}-${STAGE_OF[xp]}` },
        { call: BROOD_POSE('beside', true) }, { call: BROOD_HOLD() }, { shot: `open-${sky}-${STAGE_OF[xp]}` },
        { call: BROOD_POSE('far') }, { call: BROOD_HOLD() }, { shot: `far-${sky}-${STAGE_OF[xp]}` },
      ])),
      // Over ice, the brightest ground.
      { call: BROOD_FED(4) }, { call: JUMP(Math.max(sector, 3), '{ planet: false }', 'true') }, ...SURFACE('ice'), CALM, { settle: 3 },
      { call: BROOD_POSE(false, true) }, { call: BROOD_HOLD() }, { shot: 'near-ice' },
      { call: BROOD_POSE('far') }, { call: BROOD_HOLD() }, { shot: 'far-ice' },
      // A bell's beat and a shell opening, frame by frame.
      { call: BROOD_FED(4) }, { call: JUMP(3, JSON.stringify({ sectorSeed: BROOD_SKIES[0][1], planet: false, twist: null, capital: null, battle: null }), 'true') }, { settle: 1 },
      { call: BROOD_POSE(false, true) }, { call: BROOD_HOLD() },
      { call: BROOD_POSE('beside', true) }, ...[1, 2, 3, 4].flatMap((k) => [{ call: BROOD_HOLD(1, 0.09) }, { shot: `frame-${k}` }]),
      { call: BROOD_SEED(30) }, { shot: 'seed' }, { call: BROOD_SEED(6) }, { call: `starwake.advance(0.3) ?? 'on'` }, { shot: 'seed-taken' },
      { call: BROOD_SPORES }, { key: 'KeyF' }, { call: `starwake.advance(0.15) ?? 'on'` }, { shot: 'spore-burst' },
      { call: `starwake.advance(1.2) ?? 'on'` }, { shot: 'spore-wing' },
      { call: BROOD_FED(4) }, { call: JUMP(3, '{}', 'true') }, { settle: 3 }, { call: BROOD_POSE(false) }, { call: BROOD_HOLD(1) },
      { call: BROOD_EATS }, { shot: 'feeding' },
      { call: BROOD_FELL }, { wait: 300 }, { shot: 'falling' },
    ],
  },
  shepherd: {
    describe: "the Compact's Shepherd: its dock page, then from the chase camera, the side, the front and behind, its pack at home, attacking and coming home, at low and high",
    steps: ({ sector }) => [
      { click: '#screen' }, { call: FLY_SHEPHERD }, { click: SIDE_CHOICE('compact') }, { wait: 600 },
      { click: '#dock-tab-loadout' }, { wait: 600 }, { shot: 'dock' }, { click: '#dock-tab-shop' }, { wait: 600 }, { shot: 'dock-shop' },
      ...launchFromDock(sector), ...invincible,
      { call: STARLIT }, { call: DARTS_AHEAD(160) },
      ...['low', 'high'].flatMap((quality) => [
        { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
        { call: HOLD_FOR(2.5) }, ...shepherdViews(`${quality}-home`),
        { call: HOLD_FOR(2, { fire: true }) }, { call: HUD_BACK }, { call: `(() => { starwake.input.fire = true; starwake.advance(1 / 60); return 'firing'; })()` }, { shot: `${quality}-out-chase` },
        { call: FROM(9, 4, -6) }, { shot: `${quality}-out-behind` },
        { call: HOLD_FOR(0.6) }, { call: HUD_BACK }, { call: HOLD_FOR(0.05) }, { shot: `${quality}-coming-home` },
      ]),
    ],
  },
  'shepherd-perks': {
    describe: "what the Shepherd's perks teach its pack: the dock's sheet and mastery, then the pack with none, each perk alone and three together, firing at the middle of three darts and 3 s after letting go, one that shot you off to the right",
    steps: ({ sector }) => [
      { click: '#screen' }, { call: FLY_SHEPHERD }, { call: `(() => { starwake.progress.mastery.shepherd = { points: 100, perks: ['a', 'b', 'a'] }; return 'mastered'; })()` },
      { click: SIDE_CHOICE('compact') }, { wait: 600 }, { click: '#dock-tab-loadout' }, { wait: 600 }, { shot: 'dock' }, { click: '#dock-tab-shop' }, { wait: 600 }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 600 },
      { call: `(() => { [...document.querySelectorAll('.mastery')].find((m) => m.offsetParent).scrollIntoView({ block: 'center' }); return 'mastery'; })()` }, { shot: 'dock-mastery' },
      ...launchFromDock(sector), ...invincible,
      // A sky with few rocks, and nobody but the darts.
      { call: JUMP(sector, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, sectorSeed: seedFor('nebula', 4285) }), 'true') },
      { call: STARLIT }, { call: DARTS_AHEAD(90) }, { call: DART_ASIDE },
      ...PACK_LESSONS.flatMap((taught) => [
        { call: TAUGHT(taught) }, { call: HOLD_FOR(5) },
        { call: HOLD_FOR(3, { fire: true }) }, { call: FROM(0, 14, -12) }, { shot: `${taught.join('-') || 'none'}-firing` },
        { call: `(() => { const sim = starwake.sim; Object.assign(sim.hurtYou, { by: window.__aside.id, at: sim.time }); return 'shot at'; })()` },
        { call: HOLD_FOR(3) }, { call: FROM(0, 14, -12) }, { shot: `${taught.join('-') || 'none'}-let-go` },
      ]),
    ],
  },
  'starwake-dock': {
    describe: "the Starwake in the dock: the ships to choose from before it is earned, then with it (Shift+W), chosen, its breath in the hangar, and the Shop's ships",
    steps: () => [
      { click: '#screen' }, { click: SIDE_CHOICE('compact') }, { wait: 600 },
      { click: '#dock-tab-loadout' }, { click: '.sheet-pick' }, { wait: 800 }, { shot: 'before' },
      { key: 'Shift+KeyW' }, { click: '#dock-tab-shop' }, { click: '#dock-tab-loadout' }, { wait: 800 }, { shot: 'given' },
      { click: '#dock-tab-shop' }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 800 }, { shot: 'shop' },
    ],
  },
  'starwake-strip': {
    describe: 'the Starwake on the strip of your whole base, rolling and just off it, and off it on Low',
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { key: 'Shift+KeyW' }, { call: `starwake.showBase('full') && 'ok'` },
      { call: `(() => { document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); return 'ok'; })()` },
      FRAMES(20), { shot: '1-strip' }, FRAMES(130), { shot: '2-rolling' },
      { call: `(() => { const sw = starwake; for (let i = 0; i < 1500 && sw.takeoff?.phase !== 'air'; i++) sw.advance(1 / 60); return sw.takeoff?.phase === 'air' ? 'ok' : 'FAIL: still ' + sw.takeoff?.phase; })()` },
      FRAMES(70), { shot: '3-off' },
      { call: `starwake.gfx.setQuality('low') ?? 'ok'` }, FRAMES(10), { shot: '4-off-low' },
    ],
  },
  'starwake-bay': {
    describe: 'the Starwake in flight, landing in a bay of your own capital and aboard it, High and Low',
    steps: ({ side, sector }) => {
      const rival = side === 'compact' ? 'hegemony' : 'compact', n = Math.max(sector, 8);
      const home = JSON.stringify({ territory: fillTerritory('yours', side, rival), mix: { kind: 'squadron', role: 'defence', wing: 4, capital: side === 'compact' ? 'meridian' : 'bastion' }, planet: false, twist: null, capital: null, battle: null });
      return [
        ...launchRun(side, n), ...invincible, { key: 'Tab+KeyW' },
        ...['high', 'low'].flatMap((quality) => [
          { call: JUMP(n, home, `Boolean(starwake.sim.home)`) }, { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
          { call: FLY_UNTIL(`sim.phase === 'wave' && sim.home.cap && !sim.home.cap.arriving`) }, { shot: `${quality}-1-flight` },
          { call: LAND.replace("if (starwake.mode === 'aboard')", "if (sim.player.landing)").replace("return 'aboard'", "return 'crossing'") }, FRAMES(40), { shot: `${quality}-2-gliding` },
          { call: LAND }, { wait: 500 }, { shot: `${quality}-3-aboard` },
          { call: `(() => { document.querySelector('#landing-bay [data-act="launch"]').click(); starwake.advance(0.1); return starwake.mode; })()` },
        ]),
      ];
    },
  },
  'loadout-ships': {
    describe: "choosing your ship in the Loadout: one, three and every ship owned, a side ship of a side you have left, the Shop's Ships page and its way back, and paused in a run (take it at --size 1280x720 and narrow)",
    steps: ({ sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE('compact') }, { wait: 600 },
      { click: '#dock-tab-loadout' }, { click: '.sheet-pick' }, { wait: 800 }, { call: BODY_FITS }, { shot: 'one' },
      { call: OWN(['gunship', 'shepherd']) }, { click: '#dock-tab-shop' }, { click: '#dock-tab-loadout' }, { wait: 800 }, { call: BODY_FITS }, { shot: 'three' },
      { call: OWN(['interceptor', 'tender', 'nightjar', 'mattock', 'ironclad']) }, { click: '#dock-tab-shop' }, { click: '#dock-tab-loadout' }, { wait: 800 }, { call: BODY_FITS }, { shot: 'all' },
      { click: '.choice[data-id="gunship"]' }, { wait: 800 }, { shot: 'picked' },
      { call: `(() => { starwake.progress.side = 'hegemony'; return 'turned'; })()` }, { click: '#dock-tab-shop' }, { click: '#dock-tab-loadout' }, { wait: 800 },
      { call: `(() => { document.querySelector('.choice[data-id="shepherd"]').scrollIntoView({ block: 'nearest' }); return 'locked'; })()` }, { shot: 'locked' },
      { click: '#dock-tab-shop' }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 800 }, { shot: 'shop' },
      { click: '.shop-row .hcard-buy[data-key="ship:interceptor"]' }, { wait: 800 }, { shot: 'from-shop' },
      ...launchFromDock(sector), { key: 'Escape' }, { wait: 300 }, { click: '#btn-loadout' }, { wait: 800 }, { shot: 'paused' },
    ],
  },
  pause: {
    describe: 'the title and the pause screen, and the settings page from each and from the hangar\'s corner button: its three tabs (take it at --size 1440x900 and 1920x1080)',
    steps: ({ side, sector }) => [
      { shot: '1-title' }, { click: '#btn-settings' }, { wait: 300 }, { shot: '2-title-settings' }, { key: 'Escape' },
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { shot: '2-hangar-corner' },
      { click: '#btn-corner' }, { wait: 300 }, { shot: '2-hangar-settings' }, { key: 'Escape' }, { wait: 300 }, ...launchFromDock(sector),
      { key: 'Escape' }, { wait: 400 }, { shot: '3-paused' }, { key: 'KeyM' }, // M: sound on, for the page
      { click: '#btn-settings' }, { wait: 300 }, { shot: '4-sound' },
      { click: '#set-tab-graphics' }, { shot: '5-graphics' },
      { click: '#set-tab-controls' }, { shot: '6-controls' },
    ],
  },
  dock: {
    describe: 'the dock (the Shop) for the chosen side',
    steps: ({ side }) => [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { shot: 'dock' }],
  },
  base: {
    describe: 'your base, Cairn: the dock over your ship on its strip; then the free start, a middle base, the full one and a broken one, from the strip, from out over the drop and from over the wall; and the nine buildings one by one at level III',
    steps: ({ side }) => {
      const bare = `(() => { for (const id of ['dock', 'screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none'); return 'ok'; })()`;
      const seen = (state, from, shot = `${from}-${state}`) => [{ call: `starwake.showBase('${state}', '${from}') && 'ok'` }, { wait: 300 }, { call: `(() => { starwake.view.redraw(); return 'ok'; })()` }, { shot }];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { shot: 'dock' }, { call: bare },
        ...['start', 'middle', 'full', 'broken'].flatMap((state) => ['strip', 'wide', 'wall'].flatMap((from) => seen(state, from))),
        ...['homes', 'hangar', 'power', 'workshop', 'radar', 'builders', 'gunnery', 'beacon', 'medical'].flatMap((id) => seen('yard3', id, id)),
      ];
    },
  },
  cairnport: {
    describe: 'the trade port on the cliff of your base (--gpu --sheet), its five levels, each whole and with the top one broken, by day and at night, then level V close; PORT=3,5 for some, PORTHOURS=day',
    steps: ({ side }) => {
      const { air, from } = OVER_CAIRN, levels = (process.env.PORT ?? '1,2,3,4,5').split(','), hours = Object.entries({ day: 12, night: 23 }).filter(([name]) => (process.env.PORTHOURS ?? 'day,night').includes(name));
      const FRONT = ['95, 235, 760', '92, 158, 400', 46], CLOSE = [['west', ['-85, 215, 560', '70, 160, 420', 50]], ['east', ['330, 190, 520', '110, 160, 430', 50]]];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        air(`port${levels[0]}`),
        ...levels.flatMap((n) => ['', 'broken'].flatMap((hurt) => [{ call: `starwake.showBase('port${n}${hurt}', 'strip') && 'ok'` }, ...hours.flatMap(([name, hour]) => from(`${n}${hurt && `-${hurt}`}-${name}`, hour, ...FRONT, 14)),
          ...(n === '5' && !hurt ? hours.flatMap(([name, hour]) => CLOSE.flatMap(([at, view]) => from(`5-${at}-${name}`, hour, ...view, 6))) : [])])),
      ];
    },
  },
  cairngarage: {
    describe: 'the Garage by the west gate of your base (--gpu --sheet): its three levels, some of it hurt, broken and being mended, by day and at night; GARAGE=1,2,3,hurt,heavy,empty,broken,mended for some, GARAGEVIEW=garage,garagegate,garagestreet,garagelift,garageover (your seat over the gate), GARAGEHOURS=day',
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side }) => {
      const { air, from } = OVER_CAIRN, { GARAGE = '1,2,3,hurt,broken', GARAGEVIEW = 'garage,garagegate', GARAGEHOURS = 'day,night' } = process.env, hours = Object.entries({ day: 12, dusk: 18.6, night: 23 }).filter(([name]) => GARAGEHOURS.split(',').includes(name));
      return [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, air('full'), ...GARAGE.split(',').flatMap((state) => [{ call: `starwake.showBase('garage${state}', 'strip') && 'ok'` },
        ...hours.flatMap(([h, hour]) => GARAGEVIEW.split(',').flatMap((view, i) => { const { eye, look, fov } = BASE_VIEWS[view]; return from(`${state}-${h}-${view.replace('garage', '') || 'front'}`, hour, eye.join(), look.join(), fov, i ? 0 : 14); }))])];
    },
  },
  cairngaragefight: {
    describe: 'the Garage\'s vehicles in an attack on your base (--gpu --sheet, GARAGE=3|2|1|heavy, BY=hegemony|compact|bloom): out of the gate, on the road round, at their posts, firing, one on its way in, in the bay with its arms at it, one that is lost, and the way home',
    sheet: { columns: 3, kb: 900 },
    steps: ({ side }) => {
      const { GARAGE = '3', BY = side === 'hegemony' ? 'compact' : 'hegemony' } = process.env;
      const WHOLE = BY === 'bloom' ? 'if (!s.baseFight.over && !sw.fell) for (const e of s.enemies) if (e.role === "bell" && e.alive) e.dmg.hull = e.dmg.hullMax; ' : ''; // (a raid is over before all of it is seen)
      // Steps the fight till `until` (of `g`, the Garage's part, and `c`, one of its cars), you far off and nothing hurting you; then the camera `eye` from, and looking at, `at` ([x, y, z] of c, or a place).
      const till = (until, pick, shot, eye, at = '[c.pose.x, c.pose.y + 4, c.pose.z]', first = '', fov = 50) => [{ call: `(() => { const sw = starwake, s = sw.sim, g = s.baseFight.garage; let c = null, n = 0; ${first}
        for (; n < 4000; n++) { c = ${pick}; if (c && (${until})) break; s.player.flight.position.set(900, 520, 900); s.player.flight.velocity.set(0, 0, 0); ${WHOLE}sw.advance(0.1); }
        if (n === 4000) return 'FAIL: never ${shot}: ' + g.cars.map((o) => o.at); const v = sw.gfx.camera, at = ${at}, e = ${eye};
        v.position.set(at[0] + e[0], at[1] + e[1], at[2] + e[2]); v.up.set(0, 1, 0); v.lookAt(...at); v.fov = ${fov}; v.updateProjectionMatrix(); v.updateMatrixWorld(); sw.view.redraw(); return 'ok'; })()` }, { shot }];
      const SHOT = `g.cars.filter((o) => o.at === 'post' && o.ship.pivots[0].fired > s.time - 0.12)[0]`, view = (name) => [`[${BASE_VIEWS[name].eye.map((v, k) => v - BASE_VIEWS[name].look[k])}]`, `[${BASE_VIEWS[name].look}]`, '', BASE_VIEWS[name].fov];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 }, ...launchFromDock(8), { call: `starwake.attackBase('garage${GARAGE}', '${BY}', ${BY === 'bloom' ? `'raid'` : `'assault'`}) ? 'ok' : 'FAIL'` },
        { call: `(() => { const sw = starwake; sw.loop.setPaused(true); sw.sim.invincible = true; sw.day.set(12); for (const id of ['screen', 'dock']) document.getElementById(id)?.style.setProperty('display', 'none'); return 'ok'; })()` },
        ...till(`g.gate > 6 && s.time > 11`, 'g.cars[0]', '1-gate', ...view('garagegate')),
        ...till(`s.time > 22`, `g.cars.filter((o) => o.at === 'out')[0]`, '2-road', '[-50, 26, -60]'),
        ...till('true', SHOT, '3-fires', '[45, 20, 45]'),
        ...till('true', `g.cars.filter((o) => o.at === 'post' && o.ship.dmg.hull < o.ship.dmg.hullMax * 0.95)[0] ?? g.cars.filter((o) => o.at === 'post')[0]`, '4-post', '[-65, 45, -65]'),
        ...till(`c.at === 'home'`, `(sw.mine ??= g.cars.find((o) => o.at === 'post'))`, '5-goes', '[60, 30, 45]', undefined, `(sw.mine ??= g.cars.find((o) => o.at === 'post')).ship.dmg.hull = sw.mine.ship.dmg.hullMax * 0.25;`),
        ...till(`c.at === 'bay' && c.mend && c.mend.t > 1`, 'sw.mine', '6-bay', ...view('garage')),
        ...till(`c.at === 'down' && s.time > (sw.fell ??= s.time) + 7`, `(sw.lost ??= g.cars.find((o) => o !== sw.mine && o.at === 'post'))`, '7-lost', '[50, 28, 50]', undefined, `const o = (sw.lost ??= g.cars.find((o) => o !== sw.mine && o.at === 'post')); s.projectiles.spawn({ pos: o.ship.flight.position.clone(), vel: o.ship.flight.velocity.clone().setScalar(0), damage: 1e6, owner: 'enemy', side: '${BY}', life: 0.2, radius: 3 });`),
        ...till(`s.baseFight.over && c.at === 'home'`, `(s.enemies.forEach((e) => { if (!e.friendly) e.alive = false; }), g.cars.find((o) => o.at === 'home'))`, '8-home', '[-60, 32, 50]'),
        ...till('g.settled', 'g.cars[0]', '9-parked', ...view('garage')),
      ];
    },
  },
  cairngaragescreen: {
    describe: "the Garage on the base's screen among everything else (--gpu --sheet, --size 900x620 for a small window): not built, built, with vehicles of all kinds ready, hurt, broken and in store, one opened, one on sale told of, the Garage broken, and with no vehicle's place free",
    sheet: { columns: 3, kb: 1400 },
    steps: ({ side }) => {
      const tap = (at) => ({ call: `(() => { const b = document.querySelector('${at}'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const has = (garage, vehicles = []) => [{ call: `(() => { const { base } = starwake.progress; base.lots.l10 = ${garage}; base.vehicles = ${JSON.stringify(vehicles)}; return 'ok'; })()` }, tap('.bm-at[data-at="l1"]'), tap('.bm-at[data-at="l10"]'), { wait: 100 }];
      const own = side === 'hegemony' ? 'hegemony' : 'compact', v = (id, level = 1, more = {}) => ({ id, make: own, level, ...more }), all = [v('tank', 2), v('shield', 1, { hull: 0.55 }), v('flaktank'), v('rack', 1, { broken: true }), v('arcgun', 3), v('siegegun')];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { call: `starwake.showBase('full') && 'ok'` },
        { call: `(() => { starwake.progress.credits = 9000; const { base } = starwake.progress; ['hangar', 'power', 'workshop', 'radar', 'builders', 'gunnery', 'beacon', 'medical'].forEach((id, i) => { base.lots['l' + (i + 2)] = { id, level: 1 + (i % 3) }; }); return 'ok'; })()` },
        { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 }, tap('.bm-at[data-at="l10"]'), { wait: 100 }, { shot: 'none' },
        ...has("{ id: 'garage', level: 1 }"), { shot: 'built' }, ...has("{ id: 'garage', level: 2, bay: 2 }", all), { shot: 'all' }, tap('.bm-pick[data-go="veh0"]'), { wait: 100 }, { shot: 'opened' }, tap('.bm-pick[data-row="rack"]'), { wait: 100 }, { shot: 'sale' },
        ...has("{ id: 'garage', level: 3, bay: 3, broken: true }", all), { shot: 'broken' },
      ];
    },
  },
  cairnoutposts: {
    describe: 'the west outpost of your base (--gpu --sheet): from Cairn, 300 up, from its near side and low along its strip, whole, burnt and being mended, by day and at night; the four of them; POST=whole,burnt,mended,2,2burnt,3,3burnt,4,4burnt for some (else the first three), POSTVIEW=near,strip, POSTHOURS=day, POSTAT=north',
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side }) => {
      const { air, from } = OVER_CAIRN, { POST = 'whole,burnt,mended', POSTHOURS = 'day,night', POSTAT = 'west', POSTVIEW = 'cairn,over,near,strip' } = process.env, hours = Object.entries({ day: 12, night: 23 }).filter(([name]) => POSTHOURS.includes(name));
      const o = OUTPOSTS.find(({ id }) => id === POSTAT), on = (along, up, across) => { const [x, z] = onPost(o, along, across); return `${x}, ${o.top + POST_FLOOR + up}, ${z}`; }, d = Math.hypot(o.x, o.z), k = 260 / d;
      const AT = { cairn: [`${o.x * k}, 300, ${o.z * k}`, `${o.x}, ${o.top + 5}, ${o.z}`, 50], over: [on(-60, 300, 200), on(0, 0, 0), 46], near: [on(70, 44, 92), on(-4, 2, 2), 52], strip: [on(-108, 16, 34), on(20, 3, 16), 62] };
      return [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, air('outposts'), ...Object.entries({ whole: 'outposts', burnt: 'outpostburnt', mended: 'outpostmended', ...Object.fromEntries([2, 3, 4].flatMap((n) => [[`${n}`, `outposts${n}`], [`${n}burnt`, `outposts${n}burnt`]])) }).filter(([name]) => POST.split(',').includes(name))
        .flatMap(([name, state]) => [{ call: `starwake.showBase('${state}', 'strip') && 'ok'` }, ...hours.flatMap(([h, hour]) => Object.entries(AT).filter(([at]) => POSTVIEW.split(',').includes(at)).flatMap(([at, view], i) => from(`${name}-${h}-${at}`, hour, ...view, i ? 0 : 14)))])];
    },
  },
  rivalsat: {
    describe: "a navy's satellite over the planet you attack (--gpu --sheet, --side for whose, `bloom` the Bloom's; RIVALSAT=4,8,12 the sectors): as you arrive, close with its dish on you, without its dish and two guns and burning, and broken apart",
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side }) => [...launchRun(side === 'bloom' ? 'compact' : side, 1), ...(process.env.RIVALSAT ?? '4,8,12').split(',').flatMap((n) => {
      const far = [165, 260, 430][n < 6 ? 0 : n < 10 ? 1 : 2], eye = (x, y, z) => CRUISER_EYE('sat', [x * far, y * far, z * far], [0, 0, 0], 45);
      const shoot = (which, damage = 1e6) => ({ call: `(() => { const { sim } = starwake; for (const p of sim.rivalSat.parts.filter((q) => q.alive && ${which})) sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 4), vel: p.mount.up.clone().multiplyScalar(-400), damage: ${damage}, owner: 'player', life: 1, radius: 0.6 }); return 'ok'; })()` });
      return [
        { call: JUMP(n, JSON.stringify({ territory: { kind: 'rival', sides: [side === 'bloom' ? 'bloom' : side === 'compact' ? 'hegemony' : 'compact'] }, mix: { kind: 'solo' }, planet: true, spaceWaves: 2, boss: null, twist: null, capital: null, battle: null, sectorSeed: seedFor('belt', 4242) }), 'Boolean(starwake.sim.rivalSat)') },
        { call: "(() => { const sw = starwake; sw.settleJump(); sw.loop.setPaused(true); sw.sim.invincible = true; window.__of = { sat: sw.sim.rivalSat }; return 'ok'; })()" },
        FRAMES(90), { shot: `${n}-1-arrive` },
        FRAMES(570), eye(-0.42, 0.32, -0.85), { shot: `${n}-2-near` },
        shoot("(q.of === 'dish' || q.of === 'gun-1' || q.of === 'gun-2')"), FRAMES(30), shoot("q.of === 'store-1' || q.of === 'horn' || q.of === 'ribs-2'"), shoot("q.of === 'keep' || q.of === 'hull' || q.of === 'body'", 700), FRAMES(60), eye(-0.42, 0.32, -0.85), { shot: `${n}-3-hurt` },
        shoot("q.role === 'satheart'"), FRAMES(6), shoot("q.role === 'satheart'"), FRAMES(420), eye(-0.42, 0.32, -0.85), { shot: `${n}-4-broken` },
      ];
    })],
  },
  satbelow: {
    describe: "a satellite of theirs over a planet, from the ground (--gpu --sheet, --side for whose, `bloom` the Bloom's; SATBELOW=rocky,lava the grounds (the Bloom's is always `alien`), --sector its size, SATPARTS=sky,shot,wreck, or `strike`: the wreck falling, striking and just after, from the cockpit's distance and near): in the sky as you come out of the clouds, its marker over you, its shot landing and after; broken, its wreck coming down, and where it lies",
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side, sector }) => {
      const whose = side === 'bloom' ? 'bloom' : side === 'compact' ? 'hegemony' : 'compact', n = sector ?? 8, k = n < 6 ? 1 : n < 10 ? 2 : 3, parts = (process.env.SATPARTS ?? 'sky,shot,wreck').split(',');
      const design = { bloom: 'seedcrown', hegemony: 'ironstar', compact: 'lensstation' }[whose] + k;
      const down = (biome, state) => ({ call: `(() => { const sw = starwake; let sectorSeed = 1, found = false;
        for (; sectorSeed < 60 && !found; sectorSeed++) {
          if (!sw.jumpToSector(${n}, { planet: true, leg: 'surface', spaceWaves: 2, territory: { kind: 'rival', sides: ['${whose}'] }, boss: null, twist: null, capital: null, battle: null, mix: { kind: 'solo' }, sectorSeed, carry: { shield: 60, boost: 100, combo: 1, comboTimer: 0, flawless: true, novaArmed: false, overcharge: null, scan: null, secondaries: [], modules: [], satellite: { design: '${design}', state: '${state}' } } })) return 'FAIL: no jump';
          if (sw.sim.terrain.plan.biome === '${biome}' && !sw.sim.walker && !sw.sim.diver && !sw.sim.fort) found = true;
        }
        if (!found || !sw.sim.satBelow) return 'FAIL: no such ground, or no satellite'; sw.loop.setPaused(true); sw.sim.invincible = true; document.getElementById('hud').style.visibility = 'hidden'; return 'seed ' + sectorSeed; })()` });
      /** Until its clock says `t`; your ship held where it came out, or up over the ground where the shot falls. */
      const till = (t) => ({ call: `(() => { const { sim } = starwake, f = sim.player.flight; window.__at ??= f.position.clone(); for (let i = 0; i < 6000 && sim.satBelow.time < ${t}; i++) { f.position.copy(window.__at); starwake.advance(1 / 60); } return 'ok'; })()` });
      const look = (eye, at, fov = 60) => ({ call: `(() => { const sw = starwake, { sim } = sw, b = sim.satBelow, c = sw.gfx.camera, V = c.position.constructor, me = sim.player.flight.position, sky = new V().copy(sw.view.satBelow.way), g = (b.wreck?.at ?? b.landed?.pos ?? b.mark?.pos ?? me).clone(); const up = (x, y, z) => { const p = g.clone().add(new V(x, 0, z)); p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z)) + y; return p; }; const side = sky.clone().setY(0).normalize(), right = new V(-side.z, 0, side.x), from = (back, y, off) => up(-side.x * back + right.x * off, y, -side.z * back + right.z * off);
        c.position.copy(${eye}); c.up.set(0, 1, 0); c.lookAt(${at}); c.fov = ${fov}; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.satBelow.sync(0, sim.time, c.position); sw.view.redraw(); return 'ok'; })()` });
      const SKY = ['from(60, 14, 0)', 'c.position.clone().addScaledVector(sky, 100)'], MARK = ['from(150, 26, 30)', 'g.clone().setY(g.y + 40)'], WRECK = ['from(75, 22, 30)', 'g.clone().setY(g.y + 8)'];
      return [...launchRun(side === 'bloom' ? 'compact' : side, 1), ...(process.env.SATBELOW ?? (whose === 'bloom' ? 'alien' : 'rocky,lava')).split(',').flatMap((biome) => [
        ...(parts.includes('sky') || parts.includes('shot') ? [down(biome, 'whole'), { call: "(() => { window.__at = null; return 'ok'; })()" }, till(8), ...(parts.includes('sky') ? [{ shot: `${biome}-1-cockpit` }, look(...SKY), { shot: `${biome}-2-sky` }, look(SKY[0], SKY[1], 12), { shot: `${biome}-3-glass` }] : [])] : []),
        ...(parts.includes('shot') ? [till(37), look(...MARK), { shot: `${biome}-4-marker` }, till(38.6), look(...MARK), { shot: `${biome}-5-falls` }, till(40.4), look(...MARK), { shot: `${biome}-6-lands` }, till(43), look(...MARK), { shot: `${biome}-7-after` }] : []),
        ...(parts.includes('strike') ? [down(biome, 'broken'), { call: "(() => { window.__at = null; return 'ok'; })()" }, ...[9.4, 10.1, 10.8].flatMap((t, i) => [till(t), look('from(190, 60, 30)', 'g.clone().setY(g.y + 15)'), { shot: `${biome}-strike-${i + 1}-far` }, look('from(80, 28, 30)', 'g.clone().setY(g.y + 12)'), { shot: `${biome}-strike-${i + 1}-near` }])] : []),
        ...(parts.includes('wreck') ? [down(biome, 'broken'), { call: "(() => { window.__at = null; return 'ok'; })()" }, till(8), look('from(420, 60, 60)', 'g.clone().setY(g.y + 190)', 70), { shot: `${biome}-8-comes` }, till(16), look(...WRECK), { shot: `${biome}-9-lies` }] : []),
      ])];
    },
  },
  satellite: {
    describe: 'the satellite over your base (--gpu --sheet): from the strip by day and by night, each level and one broken; in View city; its place on the base\'s screen. SAT=1,2,3,4,1broken,... for some, or SATVIEW=near,far: over Cairn in space, SATHOURS=day',
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side }) => {
      const { air, from } = OVER_CAIRN, { SAT = '1,2,3,4,4broken', SATVIEW = 'strip,map,city', SATHOURS = 'day,night' } = process.env, views = SATVIEW.split(','), sats = SAT.split(',').map((s) => [s, `${s[0]}, ${s.endsWith('broken')}`]);
      const hours = Object.entries({ day: 12, night: 23 }).filter(([name]) => SATHOURS.includes(name)), tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const NEAR = [150, 190, 340, 520], OFF = { near: [-0.5, 0.3, 1], far: [-1.4, 0.7, 2.6] };
      /** It in space, seen from `way` (right, up, toward them) of it. */
      const over = (shot, level, [x, y, z]) => [{ call: `(() => { const sw = starwake, c = sw.gfx.camera, s = sw.gfx.scene.getObjectByName('satellite'), V = c.position.constructor, d = ${NEAR[level - 1]}; if (!s) return 'FAIL: no satellite';
        for (const id of ['hud']) document.getElementById(id)?.style.setProperty('display', 'none');
        const at = (p) => new V(...p).applyQuaternion(s.quaternion).add(s.position), l = ${level === 4 ? -45 : 0}; c.position.copy(at([${x} * d, ${y} * d + l, ${-z} * d])); c.up.copy(new V(0, 1, 0).applyQuaternion(s.quaternion)); c.lookAt(at([0, l, 0])); c.fov = 42; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.redraw(); return 'ok'; })()` }, { shot }];
      const space = sats.flatMap(([name, sat]) => hours.flatMap(([h, hour]) => [
        { call: `(() => { starwake.loop.setPaused(true); starwake.day.set(${hour}); starwake.satellite(${sat}); return starwake.attackBase('full', 'hegemony', 'assault', null, 'space') ? 'ok' : 'FAIL'; })()` }, { call: "(() => { for (let i = 0; i < 40; i++) starwake.advance(1 / 60); return 'ok'; })()" },
        ...Object.entries(OFF).filter(([v]) => views.includes(v) && (v !== 'far' || h === 'day')).flatMap(([v, way]) => over(`${name}-${v}-${h}`, Number(name[0]), way)),
      ]));
      if (['near', 'far'].some((v) => views.includes(v))) return [...launchRun(side, 10), ...invincible, ...space];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        ...(views.includes('map') ? [{ call: `(() => { starwake.satellite(0); starwake.progress.credits = 20000; return 'ok'; })()` }, { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 }, tap('.bm-at[data-at="sat"]'), { wait: 100 }, { shot: 'map-none' }, tap('.bm-panel .bm-do'), tap('.bm-panel .bm-do'), { wait: 100 }, { shot: 'map-two' },
          { call: `(() => { starwake.progress.base.sat.broken = true; return 'ok'; })()` }, tap('.bm-at[data-at="l1"]'), tap('.bm-at[data-at="sat"]'), { wait: 100 }, { shot: 'map-broken' }, { call: `(() => { starwake.progress.base.sat = null; return 'ok'; })()` }] : []),
        ...(views.includes('city') ? hours.flatMap(([h, hour]) => [{ call: `(() => { starwake.day.set(${hour}); starwake.satellite(4); starwake.showBase('full'); return 'ok'; })()` }, { click: '.dock-view' }, { wait: 300 }, { call: `(() => { [...document.querySelectorAll('.cityview-names button')].find((b) => b.textContent === 'Satellite').click(); return 'ok'; })()` }, { wait: 4000 }, { shot: `city-${h}` }, { click: '.cityview-back' }, { wait: 200 }]) : []),
        ...(views.includes('strip') ? [air('full'), ...sats.flatMap(([name, sat], i) => [{ call: `(() => { starwake.satellite(${sat}); return starwake.showBase('full', 'strip') && 'ok'; })()` }, ...hours.flatMap(([h, hour]) => from(`${name}-strip-${h}`, hour, '-120, 226, 372', '110, 430, -300', 62, i ? 0 : 14))])] : []),
      ];
    },
  },
  cairnreacts: {
    describe: 'the moods of your base from your height (--gpu), by day and night: calm, the feast after an attack won and its last sector, hurt, and with its tower fallen; cairnalarm has the attack',
    steps: ({ side }) => {
      const { air, from } = OVER_CAIRN, SEAT = ['250, 430, 640', '0, 215, 40', 62], HURT = ['190, 330, 250', '20, 205, -20', 60];
      const both = (state, tag, at) => [air(state), ...[['day', 12], ['night', 23]].flatMap(([name, hour]) => from(`${tag}-${name}`, hour, ...at, 8))];
      return [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...both('fullport', 'calm', SEAT), ...both('feast', 'won', SEAT), ...both('feastlast', 'wonlast', SEAT), ...both('mending', 'hurt', HURT), ...both('broken', 'fallen', SEAT)];
    },
  },
  cairnalarm: {
    describe: 'an attack on your base beginning (--gpu), 0.5, 3, 6, 10 and 30 s in, from out over the drop and from over the wall, by day and night, and 4 and 22 s after it is won',
    steps: ({ side }) => {
      const DROP = ['250, 430, 640', '0, 215, 40', 62], WALLS = ['330, 330, 300', '-20, 215, 30', 62];
      const look = (until, at, shot) => [{ call: `(() => { const sw = starwake, f = sw.sim.player.flight, c = sw.gfx.camera, from = sw.sim.time; for (let n = 0; n < 6000 && !(${until}); n++) { f.position.set(700, 420, 700); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
        c.position.set(${at[0]}); c.up.set(0, 1, 0); c.lookAt(${at[1]}); c.fov = ${at[2]}; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.redraw(); return 'ok'; })()` }, { shot }];
      const fight = (name, hour) => [{ call: `starwake.attackBase('fullport') ? 'ok' : 'FAIL'` }, { call: `(() => { const sw = starwake; sw.loop.setPaused(true); sw.sim.invincible = true; for (const id of ['hud', 'screen', 'dock']) document.getElementById(id)?.style.setProperty('display', 'none'); sw.day.set(${hour}); return 'ok'; })()` },
        ...[0.5, 3, 6, 10, 30].flatMap((t) => [DROP, WALLS].flatMap((at, i) => look(`sw.sim.time >= ${t}`, at, `${name}-${i ? 'wall' : 'drop'}-${t}`))),
        { call: `(() => { const sw = starwake; for (let n = 0; n < 1500 && sw.sim.baseFight.over !== 'won'; n++) { for (const e of sw.sim.enemies) if (!e.friendly) e.alive = false; sw.sim.player.flight.position.set(700, 420, 700); sw.advance(0.2); } return sw.sim.baseFight.over === 'won' ? 'ok' : 'FAIL'; })()` }, ...[4, 22].flatMap((t) => look(`sw.sim.time >= from + ${t === 4 ? 4 : 18}`, DROP, `${name}-won-${t}`))];
      return [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 }, ...launchFromDock(6), ...fight('day', 12), ...fight('night', 23)];
    },
  },
  basespace: {
    describe: "the attack on your base fought in space (--gpu, `--sector 8`): the way in, the ships rising past you, the dropships behind their raiders, the cruiser's lane lit and its shot landing on Cairn, one that gets past, from your seat and from beside it; `BY=compact` for the Vigil",
    sheet: { columns: 3, kb: 700 },
    steps: ({ side, sector }) => {
      const by = process.env.BY ?? 'hegemony';
      // Steps the fight till `until`, you held still where you came out and nothing hurting you, nor the cruiser and the last two dropships; then the camera at `from` looking at `to` (of the sim), or your own.
      const till = (until, shot, say, from = null, to = null, fov = 62) => [{ call: `(() => { const sw = starwake, s = sw.sim, p = s.player.flight, V = p.position.constructor; s.invincible = true; let n = 0; sw.loop.setPaused(true);
        for (; n < 15000 && !(${until}); n++) { s.player.dmg.hull = s.player.dmg.hullMax; p.position.copy(sw.held ??= p.position.clone()); p.velocity.setLength(1); sw.advance(1 / 60); s.combo = 0; const c = s.baseFight.cruiser; for (const x of [...(c ? [c, ...c.parts] : []), ...s.baseFight.landings.slice(-2).map((k) => k.ship)]) if (x.alive) x.dmg.hull = x.dmg.hullMax; }
        if (n === 15000) return 'FAIL: never ${shot}'; const f = s.baseFight, c = sw.gfx.camera;
        ${from ? `c.position.copy(${from}); c.up.set(0.26, 0.836, 0.483); c.lookAt(${to}); c.fov = ${fov}; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.redraw();` : ''} return 'ok'; })()` }, { shot, say }];
      const CAIRN = 'new V(-93.6, -301, -173.9)', gun = 'f.cruiser.flight.position';
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector > 1 ? sector : 8),
        { call: `starwake.attackBase('full', '${by}', 'assault', null, 'space') ? 'ok' : 'FAIL'` }, { wait: 400 },
        ...till('s.time > 1.5', '1-in', 'The way in: Cairn below you'),
        ...till('s.time > 11', '2-rise', "Cairn's ships come up into your view"),
        ...till('s.time > 14', '3-risen', 'and go on ahead of you'),
        ...till('f_(s).landings.some((k) => k.gone > 500)', '4-dropships', 'Dropships crossing to the way down', 'f.landings[0].ship.flight.position.clone().add(new V(60, 45, 60))', 'f.landings[0].ship.flight.position'),
        ...till('f_(s).cruiser?.volley && f_(s).cruiser.wait < 2', '5-aims', 'The cruiser takes aim, from your seat'),
        ...till('f_(s).cruiser?.volley && f_(s).cruiser.wait < 1', '6-aims-near', 'and from below it', `${gun}.clone().lerp(${CAIRN}, 0.17).add(new V(50, 0, -40))`, `${gun}.clone().lerp(${CAIRN}, 0.04)`),
        ...till('f_(s).towerShare() < 1 && (sw.hitAt ??= s.time) < s.time - 0.25', '7-lands', 'Its shot lands on Cairn', `${CAIRN}.multiplyScalar(-0.35).add(new V(160, 0, -120))`, CAIRN),
        ...till('s.time > sw.hitAt + 0.5', '8-flash', 'and from your seat'),
        ...till('s.time > sw.hitAt + 13', '9-seat', 'Cairn smokes, from your seat'),
        ...till("f_(s).landings.some((k) => k.phase === 'crosses' && k.long - k.gone < 70)", '10-past', 'One that gets past', "f.landings.findLast((k) => k.phase === 'crosses' && k.long - k.gone < 90).ship.flight.position.clone().add(new V(40, 60, 50))", CAIRN),
        ...till("f_(s).landings.filter((k) => k.phase === 'past').length > (sw.were ??= f_(s).landings.filter((k) => k.phase === 'past').length) && (sw.pastAt ??= s.time) < s.time - 1.4", '11-down', 'and burns down to Cairn', `${CAIRN}.multiplyScalar(0.4).add(new V(110, 40, -110))`, CAIRN),
        { call: `(() => { const f = starwake.sim.baseFight; while (f.broken.length < 9) f.broken.push(f.broken[0]); return 'ok'; })()` },
        ...till('(sw.fireAt ??= s.time) < s.time - 14', '12-burns', 'Nine things broken, from your seat'),
        ...till('sw.fireAt < s.time - 15', '13-burns-near', 'and from over it', `${CAIRN}.multiplyScalar(0.25).add(new V(90, 40, -90))`, CAIRN),
      ].map((st) => (st.call ? { call: st.call.replaceAll('f_(s)', 's.baseFight') } : st));
    },
  },
  satoff: {
    describe: 'your satellite as you come out of the clouds off your base (--gpu --sheet): as the cloud leaves you, and as you boost by it; SAT=1,3,4,4broken or others, SATHOUR=12 the hour',
    sheet: { columns: 2, kb: 1200 },
    steps: ({ side }) => {
      const { SAT = '1,3,4,4broken', SATHOUR = '12' } = process.env, until = (what) => ({ call: `(() => { const sw = starwake; for (let i = 0; i < 4000 && !(${what}); i++) sw.advance(1 / 60); return ${what} ? 'ok' : 'FAIL: still ' + sw.takeoff?.phase; })()` });
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        ...SAT.split(',').flatMap((name) => [
          { call: `(() => { const sw = starwake; sw.day.set(${SATHOUR}); sw.satellite(${name[0]}, ${name.endsWith('broken')}); sw.showBase('full'); document.querySelector('.dock-launch').click(); sw.loop.setPaused(true); return 'ok'; })()` },
          until("sw.takeoff?.phase === 'space'"), { call: "starwake.gfx.scene.getObjectByName('satellite') ? 'ok' : 'FAIL: no satellite'" }, FRAMES(110), { shot: `${name}-1-out` }, until('sw.takeoff?.gathered > 0.4'), { shot: `${name}-2-by` },
          { call: `(() => { window.dispatchEvent(new Event('blur')); document.getElementById('btn-endrun').click(); return starwake.mode; })()` },
        ]),
      ];
    },
  },
  satfight: {
    describe: 'your satellite in the attack on your base in space (--gpu --sheet): each level with its guns firing and a ship in a berth (no berth to see from there at I), then at IV its shield hit, the great gun on the cruiser, it broken, and your own seat (its words on the base\'s screen: `satellite`, SATVIEW=map); `BY=compact` for the Vigil, `SATS=4` for some, `PARTS=levels,gun,seat` for a few, `claws` for a ship held in its jaws, 60 off at every level',
    sheet: { columns: 3, kb: 900 },
    steps: ({ side, sector }) => {
      const { BY: by = 'hegemony', SATS = '1,2,3,4', PARTS = 'levels,gun,seat' } = process.env, parts = PARTS.split(','), D = [135, 180, 330, 430];
      const start = (level, state = 'full') => [{ call: `(() => { starwake.loop.setPaused(true); starwake.satellite(${level}); starwake.held = null; return starwake.attackBase('${state}', '${by}', 'assault', null, 'space') ? 'ok' : 'FAIL'; })()` }, { wait: 200 }];
      // Steps the fight, you unhurt and out of the way, till `until`; then the camera at `way` (right, up, toward them; of the satellite's frame) looking at it, or your own seat (null).
      const till = (until, shot, say, way = null, to = [0, 0, 0], fov = 46) => [{ call: `(() => { const sw = starwake, s = sw.sim, f = s.baseFight, sat = f.sat, p = s.player.flight; let n = 0; s.invincible = true;
        for (; n < 16000 && !(${until}); n++) { sw.held ??= p.position.clone(); p.position.copy(sw.held); p.velocity.setLength(1); sw.advance(1 / 60); s.combo = 0; }
        if (n === 16000) return 'FAIL: never ${shot}';
        ${way ? `const c = sw.gfx.camera, o = sw.gfx.scene.getObjectByName('satellite'), V = c.position.constructor, at = (q) => new V(...q).applyQuaternion(o.quaternion).add(o.position); for (const id of ['hud']) document.getElementById(id)?.style.setProperty('visibility', 'hidden');
        c.position.copy(at([${way}])); c.up.copy(new V(0, 1, 0).applyQuaternion(o.quaternion)); c.lookAt(at([${to}])); c.fov = ${fov}; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.redraw();` : "document.getElementById('hud')?.style.setProperty('visibility', 'visible');"} return 'ok'; })()` }, { shot, say }];
      const hurtOne = { call: `(() => { const o = starwake.sim.baseFight.ships.own.filter((x) => x.at === 'up' && !x.w.withYou); for (const x of o.slice(0, 3)) x.w.dmg.hull = 0.3 * x.w.dmg.hullMax; return 'ok'; })()` };
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector > 1 ? sector : 8),
        ...(parts.includes('levels') ? SATS.split(',').map(Number).flatMap((l) => [...start(l), ...till('s.time > 12', `${l}-0`, ''), hurtOne, ...till(l > 1 ? 'sat.berths.some((b) => b.held) && sat.guns.some((g) => g.kick > 0.95)' : 'sat.berths.some((b) => b.held)', `level-${l}`, ['Level I: a berth', 'Level II: four guns', 'Level III: four berths, missiles, your dock', 'Level IV: eight guns, the great gun'][l - 1], [-0.55 * D[l - 1], 0.3 * D[l - 1], -D[l - 1]])]).filter((st) => !st.shot?.endsWith('-0')) : []),
        ...(parts.includes('claws') ? SATS.split(',').map(Number).flatMap((l) => [...start(l), ...till('s.time > 12', 'up', '').slice(0, 1), hurtOne, ...till("(sw.lies = sat.berths.find((b) => b.held && b.jaw === 1 && b.ship.taxi?.at === 'lies'))", 'held', '').slice(0, 1),
          { call: `(() => { const sw = starwake, c = sw.gfx.camera, b = sw.lies, o = sw.gfx.scene.getObjectByName('satellite'), up = b.pos.clone().set(0, 1, 0).applyQuaternion(o.quaternion), side = up.clone().cross(b.out);
            for (const id of ['hud']) document.getElementById(id)?.style.setProperty('visibility', 'hidden'); c.position.copy(b.pos).addScaledVector(b.out, 34).addScaledVector(up, 40).addScaledVector(side, 28); c.up.copy(up); c.lookAt(b.pos); c.fov = 40; c.updateProjectionMatrix(); c.updateMatrixWorld(); sw.view.redraw(); return 'ok'; })()` }, { shot: `claws-${l}`, say: `Level ${['I', 'II', 'III', 'IV'][l - 1]}: a ship in its claws` }]) : []),
        ...(parts.includes('gun') ? [...start(4),
          ...till("(s.drainedStruck ??= f.cruiser?.volley?.shells[0].state === 'away' ? s.time : null) && sat.dmg.shield === 0", 'shield', 'Its shield takes the first shot', [-260, 120, -420], [0, -20, 0]),
          ...till("(sat.great.fired > 0 ? (sw.fired ??= s.time) < s.time - 0.12 : (f.cruiser && s.time > 101 && f.cruiser.volley && f.mark(f.cruiser.vital.find((x) => x.alive)), false))", 'gun', 'The great gun, on their cruiser', [430, 60, 260], [-60, 70, -300], 66),
          ...till('!sat.whole && (sw.fell ??= s.time) < s.time - 0.9', 'broken', 'Broken by the fourth', [-300, 90, -430], [0, -30, 0]),
        ] : []),
        ...(parts.includes('sear') ? [...start(4), ...till('f.cruiser?.beam.phase === \'fire\' && f.cruiser.beam.sat && f.cruiser.beam.t > 1', 'beam', 'The Crescent, its beam on it (BY=bloom)', [-420, 200, -160], [0, 0, -300]),
          ...till('sat.seared > 0 && sat.seared < 57', 'seared', 'Seared: its lights and guns out', [260, 90, 330], [0, -20, 0]), ...till('sat.seared < 56', 'seared-seat', 'From your seat')] : []),
        ...(parts.includes('seat') ? [...start(4), ...till('s.time > 1.2', 'seat', 'From your seat, as you come out'), ...till("f.cruiser?.volley && s.time > 80", 'seat-aims', 'Their cruiser takes aim at it')] : []),
      ];
    },
  },
  baselife: {
    describe: 'what moves over your base at peace (--gpu): from the strip, 60, 150 and 400 up and as View city has it, four shots six seconds apart each, by day, dusk and night; then near: the lift, what lands by its bridge, carts, crew, tug',
    steps: ({ side }) => {
      const { air, from } = OVER_CAIRN;
      const FAR = { strip: ['262, 205, 274', '318, 187, 267', 66], up60: ['420, 260, 330', '0, 235, 60', 62], up150: ['260, 350, 520', '0, 215, 60', 62], up400: ['200, 600, 450', '0, 200, 60', 62], city: ['234, 410, 354', '0, 245, 20', 48] };
      const NEAR = { lift: ['-190, 230, 420', '-60, 170, 350', 55], freight: ['40, 232, 500', '-60, 200, 420', 50], carts: ['178, 250, 128', '90, 200, 88', 55], crew: ['30, 206, 322', '4, 199, 306', 40], tug: ['-60, 226, 384', '-60, 197, 341', 45] };
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, air('full'),
        ...[['day', 12], ['dusk', 18.9], ['night', 23]].flatMap(([name, hour]) => [...Object.entries(FAR).flatMap(([k, at]) => [1, 2, 3, 4].flatMap((n) => from(`${name}-${k}-${n}`, hour, ...at, n > 1 ? 6 : 0))), ...Object.entries(NEAR).flatMap(([k, at]) => from(`${name}-${k}`, hour, ...at))]),
      ];
    },
  },
  baseships: {
    describe: "Cairn's defending ships, for the owner (--gpu --fonts --sheet): none, eight and sixteen of them from out over the drop and by the strip, those in the Hangar's halls, broken ones, and the shop: all of them, and one's own page",
    sheet: { columns: 3, kb: 1150 },
    steps: ({ side }) => {
      const hidden = (yes) => ({ call: `(() => { for (const id of ['dock', 'screen', 'hud']) document.getElementById(id).style.display = ${yes ? "'none'" : "''"}; return 'ok'; })()` });
      const seen = (state, from, say) => [{ call: `starwake.showBase('${state}', '${from}') && 'ok'` }, { wait: 300 }, { call: `(() => { starwake.view.redraw(); return 'ok'; })()` }, { shot: `${from}-${state}`, say }];
      const press = (what) => ({ call: `(() => { const b = document.querySelector('${what}'); if (!b) return 'FAIL: no ${what}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const own = (what) => ({ call: `(() => { const p = starwake.progress; p.credits = 60000; Object.assign(p.base, ${what}); return 'ok'; })()` });
      const states = [['ships0', 'None'], ['ships8', 'Eight'], ['full', 'Sixteen']];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        own(`{ lots: { l5: { id: 'hangar', level: 2 } }, ships: [{ ship: 'wayfarer', level: 1, look: 0 }, { ship: 'interceptor', level: 2, look: 1 }, { ship: 'gunship', level: 1, look: 2, broken: true }] }`),
        hidden(true), ...states.flatMap(([state, n]) => seen(state, 'wide', `${n}, from off the cliff`)), ...states.flatMap(([state, n]) => seen(state, 'pads', `${n}, by the strip`)),
        ...seen('full', 'halls', "The other eight, in the Hangar's halls"), ...seen('shipsburnt', 'pads', 'Broken ones, till they are fixed'),
        hidden(false), { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 }, { shot: 'map', say: 'The build map' },
        press('.bm-at[data-at="ship"]'), { wait: 100 }, { shot: 'shop', say: 'Their page in the shop', of: '.bm-panel', tall: 420 },
        press('.bm-pick[data-row="nightjar"]'), { wait: 100 }, { shot: 'shop-row', say: 'One picked', of: '.bm-panel', tall: 420 },
        press('.bm-pick[data-go="ship1"]'), { wait: 100 }, { shot: 'shop-ship', say: "One ship opened", of: '.bm-panel', tall: 420 },
      ];
    },
  },
  groundwar: {
    describe: 'Two armies over a strip of desert (Tab+PgUp; --gpu --sheet): as you come down on it, from 150 and from 60 up as they meet, over a tank, a bunker, and what it looks like minutes later',
    sheet: { columns: 2, kb: 900 },
    steps: ({ side, sector }) => {
      const from = (u, v, up, tu, tv, tup = 0) => ({ call: `(() => { const sw = starwake, { sim } = sw, { at } = sim.groundFight.field, f = sim.player.flight, V = f.position.constructor, F = (sim.groundFight.armies[0].fore + 1200 - sim.groundFight.armies[1].fore) / 2, X = sim.groundFight.exchanges?.[0]?.across ?? 0, B = sim.groundFight.places[3].from.bunker, BU = at.u(B.x, B.z), BV = at.v(B.x, B.z), M = sw.gfx.camera.matrix.constructor, on = (u, v, up) => new V(at.x(u, v), sim.terrain.surfaceAt(at.x(u, v), at.z(u, v)) + up, at.z(u, v));
        f.position.copy(on(${u}, ${v}, ${up})); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, on(${tu}, ${tv}, ${tup}), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); return 'ok'; })()` });
      const bare = { call: `(() => { document.getElementById('hud').style.display = 'none'; return 'ok'; })()` };
      const hot = { call: `(() => { const sw = starwake, { sim } = sw; for (let i = 0; i < 1800; i++) { let n = 0; sim.projectiles.forEachActive(() => n++); if (n > 9 && (sim.groundFight.exchanges?.length ?? 2) > 1) break; sw.advance(1 / 60); } return 'ok'; })()` }; // till they are at it
      return [
        ...launchRun(side, sector), { call: `(() => starwake.groundWar('push') ? 'ok' : 'FAIL')()` }, { wait: 400 }, ...invincible, FRAMES(30), { shot: '1-coming-down' }, bare,
        FRAMES(1500), hot, from('F - 250', 'X * 0.6', 150, 'F + 10', 'X * 0.8'), { shot: '2-from-150' }, hot, from('F - 150', 'X + 40', 60, 'F + 20', 'X'), { shot: '3-from-60' },
        hot, from('F - 95', 'X - 30', 26, 'F + 20', 'X', 6), { shot: '4-close' }, from('BU - 110', 'BV - 60', 40, 'BU', 'BV'), { shot: '5-bunker' },
        FRAMES(6000), hot, from('F - 250', 0, 150, 'F + 10', 0), { shot: '6-later' },
      ];
    },
  },
  groundfront: {
    describe: "The front line as a battle won or lost (Tab+PgUp; --gpu --fonts --sheet), with the display: as you come down on it, a dropship of theirs from 300, 150 and 60 up, one of yours, a place that falls, and the end won and lost with the gate",
    sheet: { columns: 3, kb: 1200 },
    steps: ({ side, sector }) => {
      const own = `const sw = starwake, { sim } = sw, g = sim.groundFight, { at } = g.field, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor,
        on = (u, v, up) => { const x = at.x(u, v), z = at.z(u, v); return new V(x, sim.terrain.surfaceAt(x, z) + up, z); }, F = (g.armies[0].fore + 1200 - g.armies[1].fore) / 2,
        look = (from, to, frames = 20) => { for (let i = 0; i < frames; i++) { f.position.copy(from); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } },
        till = (cond, most) => { for (let i = 0; i < most * 60 && !cond(); i++) { f.position.copy(on(F - 200, 0, 300)); f.velocity.set(0, 0, 0); sw.advance(1 / 60); } if (!cond()) throw new Error('it never came'); },
        ship = (hers) => g.landings.find((k) => k.ship.alive && Boolean(k.ship.friendly) !== hers)?.ship, low = (hers) => { const s = ship(hers); return s && s.flight.position.y - sim.terrain.surfaceAt(s.flight.position.x, s.flight.position.z) < 26; }`;
      const run = (body) => ({ call: `(() => { try { ${own}; ${body}; } catch (e) { return 'FAIL: ' + e.message; } return 'ok'; })()` });
      const battle = () => [{ call: `(() => starwake.groundWar('push', ${Math.max(5, sector ?? 5)}) ? 'ok' : 'FAIL')()` }, { wait: 400 }, ...invincible];
      const near = (hers, back, up) => run(`const q = ship(${hers}).flight.position, u = at.u(q.x, q.z), v = at.v(q.x, q.z); look(on(u ${hers ? '-' : '+'} ${back}, v * 0.5, ${up}), q, 2)`);
      // Won: their armour gone and their posts open. Lost: both armies spent, and you have broken too little of theirs.
      const ends = (won) => run(`const gone = ${won ? '[g.armies[1]]' : 'g.armies'}; for (const a of gone) Object.defineProperty(a.forces, 'left', { value: 0 }); if (${won}) for (const p of g.places) if (p.side === g.theirs) for (const e of [p.gun, p.bunker]) if (e) e.alive = false; till(() => { for (const a of gone) for (const v of a.driven.list) v.ship.alive = false; return g.over !== null; }, 150); if (g.over !== '${won ? 'won' : 'lost'}') throw new Error(g.over)`);
      return [
        ...launchRun(side, sector), ...battle(), FRAMES(60), { shot: '1-start', say: 'As you come down on it' },
        run('till(() => low(true), 200)'), near(true, 420, 300), { shot: '2-lands-300', say: 'A dropship of theirs, from 300 up' }, near(true, 260, 150), { shot: '3-lands-150', say: 'From 150' }, near(true, 110, 60), { shot: '4-lands-60', say: 'From 60' },
        run('till(() => low(false), 300)'), near(false, 120, 60), { shot: '5-yours', say: 'One of yours, from 60 up' },
        run('const held = () => g.places.filter((p) => p.side === g.yours).length, was = held(); for (const p of g.places) if (p.side === g.theirs && p.n === was) for (const e of [p.gun, p.bunker]) if (e) e.alive = false; till(() => held() !== was, 300); look(on(F - 260, 0, 150), on(F + 60, 0, 0), 40)'), { shot: '6-falls', say: 'A place changes hands' },
        ends(true), run('look(on(F - 260, 0, 150), on(F + 100, 0, 60), 120)'), { shot: '7-won', say: 'Won' },
        ...battle(), FRAMES(300), ends(false), run('look(on(F - 260, 0, 150), on(F + 100, 0, 60), 120)'), { shot: '8-lost', say: 'Lost' },
      ];
    },
  },
  groundlook: {
    describe: "How a battle on the ground looks (--gpu --sheet; --side, BIOME=desert|forest|lava|ice|rocky, SUN=low|high, QUALITY=low): from the pilot's seat and from above as the lines meet, a post fought over with its smoke, the dust before their next wave, and later on; BIOMES=lava,ice,...: each of those from low down, from 200 and from 400 up instead (PITS=1: and at a great pit)",
    sheet: { columns: 3, kb: 1300 },
    steps: ({ side, sector }) => {
      const biome = process.env.BIOME ?? 'desert', seeds = { desert: { low: 9, high: 5 }, forest: { low: 9, high: 5 } }, seed = seeds[biome]?.[process.env.SUN ?? 'high'] ?? 5; // (the ground's own seeds with the sun as low and as high as it gets there)
      const run = (body) => ({ call: `(() => { const sw = starwake, { sim } = sw, g = sim.groundFight, { at } = g.field, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor,
        on = (u, v, up) => { const x = at.x(u, v), z = at.z(u, v); return new V(x, sim.terrain.surfaceAt(x, z) + up, z); }, front = () => (g.armies[0].fore + 1200 - g.armies[1].fore) / 2, across = () => g.exchanges[0]?.across ?? 0,
        look = (from, to, frames = 24) => { for (let i = 0; i < frames; i++) { f.position.copy(from); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } },
        till = (cond, most) => { for (let i = 0; i < most * 60 && !cond(); i++) { f.position.copy(on(front() - 260, 0, 320)); f.velocity.set(0, 0, 0); sw.advance(1 / 60); } return cond(); },
        shots = () => { let n = 0; sim.projectiles.forEachActive(() => n++); return n; }, atIt = () => shots() > 9 && g.exchanges.length > 1;
        ${body}; return 'ok'; })()` });
      const hud = (on) => ({ call: `(() => { document.getElementById('hud').style.display = '${on ? '' : 'none'}'; return 'ok'; })()` });
      const navy = side === 'hegemony' ? 'Hegemony' : 'Compact';
      const heights = (biome) => [
        { call: `(() => { starwake.run.sectorSeed = ${Number(process.env.SEED ?? 5)}; return starwake.groundWar('push', ${Math.max(8, sector ?? 8)}, true, '${biome}') ? 'ok' : 'FAIL'; })()` }, { wait: 400 }, ...invincible, hud(false),
        run('till(() => sim.time > 24 && atIt(), 60); look(on(front() - 130, across() * 0.6, 26), on(front() + 60, across(), 10))'), { shot: `${biome}-low`, say: `${biome}, you fly for the ${navy}: near the ground` },
        run('till(atIt, 30); look(on(front() - 250, across() * 0.5, 200), on(front() + 60, across() * 0.5, 0))'), { shot: `${biome}-200`, say: `${biome}, you fly for the ${navy}: from 200 up` },
        run('till(atIt, 30); look(on(front() - 420, 0, 400), on(front() + 60, 0, 0))'), { shot: `${biome}-400`, say: `${biome}, you fly for the ${navy}: from 400 up` },
        ...(process.env.PITS ? [run('const p = g.field.pits.filter((o) => Math.abs(o.v) < 240).reduce((a, b) => (Math.abs(b.u - front()) - 12 * b.r < Math.abs(a.u - front()) - 12 * a.r ? b : a)); look(on(p.u - 95, p.v + 20, 42), on(p.u, p.v, 0))'), { shot: `${biome}-pit`, say: `${biome}: a great pit` }] : []),
      ];
      if (process.env.BIOMES) return [...launchRun(side, sector), ...process.env.BIOMES.split(',').flatMap(heights)];
      return [
        ...launchRun(side, sector), ...(process.env.QUALITY === 'low' ? [{ call: `(() => { starwake.gfx.setQuality('low'); return 'ok'; })()` }] : []),
        { call: `(() => { starwake.run.sectorSeed = ${seed}; return starwake.groundWar('push', ${Math.max(8, sector ?? 8)}, true, '${biome}') ? 'ok' : 'FAIL'; })()` }, { wait: 400 }, ...invincible,
        run('till(() => sim.time > 16 && atIt(), 60); look(on(front() - 210, across() * 0.7, 75), on(front() + 40, across(), 12))'), { shot: '1-seat', say: 'From the seat, as the lines meet' }, hud(false),
        run('till(atIt, 30); look(on(front() - 330, 0, 330), on(front() + 20, 0, 0))'), { shot: '2-above', say: 'From above' },
        run('till(atIt, 30); look(on(front() - 90, across() - 45, 24), on(front() + 60, across(), 8))'), { shot: '3-low', say: 'Low, among them' },
        run('till(() => g.armies[1].forces.waves.breath && g.armies[1].forces.waves.wave >= 1, 120); look(on(front() - 200, 40, 110), on(front() + 500, 0, 30), 560)'), { shot: '4-dust', say: 'Their next wave gathers' },
        run('const p = g.places.reduce((a, b) => (Math.abs(b.u - front()) < Math.abs(a.u - front()) ? b : a)), v = at.v(p.mast.x, p.mast.z); look(on(p.u - 190, v - 60, 80), on(p.u, v, 35), 60)'), { shot: '5-post', say: 'A post fought over' },
        run('till(() => g.over !== null || (sim.time > 150 && atIt()), 120); look(on(front() - 230, across() * 0.5, 120), on(front() + 60, across() * 0.8, 5))'), { shot: '6-later', say: 'Later on' },
      ];
    },
  },
  groundwalker: {
    describe: 'The great walker that leads their army (Tab+PgUp; --gpu --sheet; WALKER=siege|keep|gantry): out of the haze, its line on your tanks and its strike, you at its knees with the battle behind, its end and what their army does',
    sheet: { columns: 2, kb: 1100 },
    steps: ({ side, sector }) => {
      const shape = process.env.WALKER ?? 'siege';
      const own = `const sw = starwake, { sim } = sw, g = sim.groundFight, w = sim.walker, { at } = g.field, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, W = w.body.flight.position, wu = at.u(W.x, W.z), wv = at.v(W.x, W.z), side = Math.sign(wv), F = (g.armies[0].fore + 1200 - g.armies[1].fore) / 2,
        on = (u, v, up) => { const x = at.x(u, v), z = at.z(u, v); return new V(x, sim.terrain.surfaceAt(x, z) + up, z); }, look = (from, to, frames = 24) => { for (let i = 0; i < frames; i++) { f.position.copy(from); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } }`;
      const run = (body) => ({ call: `(() => { ${own}; ${body}; return 'ok'; })()` });
      // The battle goes on, somebody hanging at `from` who looks at `to`, till `till`.
      const till = (cond, most = 6000) => run(`for (let i = 0; i < ${most} && !(${cond}); i++) sw.advance(1 / 60)`);
      const kill = `for (const k of w.knees.slice(0, 3)) if (k.alive) { k.dmg.hull = 0.01; sim.projectiles.spawn({ pos: k.flight.position.clone().add(new V(0, 40, 0)), vel: new V(0, -300, 0), damage: 60, owner: 'player', life: 1, radius: 3 }); }`;
      const bare = { call: `(() => { document.getElementById('hud').style.display = 'none'; return 'ok'; })()` };
      return [
        ...launchRun(side, sector), { call: `(() => starwake.groundWar('push', ${Math.max(5, sector ?? 5)}, '${shape}') && starwake.sim.walker ? 'ok' : 'FAIL: no walker')()` }, { wait: 400 }, ...invincible, bare,
        till('w.army.out', 7000), till('at.u(w.body.flight.position.x, w.body.flight.position.z) < F + 640', 4000), run('look(on(F - 190, wv * 0.35, 60), on(wu, wv * 0.8, 70), 90)'), { shot: '1-comes', say: 'Out of the haze, over your own armour' },
        till('w.army.shot?.phase === "lays" && w.army.shot.held'), run('const s = w.army.shot.at, u = at.u(s.x, s.z), v = at.v(s.x, s.z); look(on(u - 170, v - side * 60, 90), on(u + 60, v + side * 40, 10), 14)'), { shot: '2-line', say: 'Its mark, on your tanks' },
        till(shape === 'gantry' ? 'w.army.shot?.phase === "burns" && w.army.shot.t > 0.6' : 'w.army.landing && w.army.landing.left < 0.02', 900), run('for (let i = 0; i < 10; i++) sw.advance(1 / 60)'), { shot: '3-strike', say: 'Its strike' },
        till('wu < F + 330 || at.u(w.body.flight.position.x, w.body.flight.position.z) < F + 260', 5000), run('look(on(wu + 190, wv + side * 40, 48), on(F, wv * 0.4, 60), 90)'), { shot: '4-knees', say: 'At its knees, the battle behind' },
        run('look(on(wu - 230, wv - side * 190, 70), on(wu, wv, 60)); w.takes(w.knees[0], "player", 999)'), till('w.attacks.lines.length || w.attacks.lit.salvo > 0.8 || w.attacks.lit.sweep > 0.8', 900), run('look(on(wu - 230, wv - side * 190, 70), on(wu, wv, 60))'), { shot: '5-turned', say: 'Turned on you' },
        run(kill), FRAMES(200), run('w.core.dmg.hull = 0.01; sim.projectiles.spawn({ pos: w.core.flight.position.clone().add(new V(0, 40, 0)), vel: new V(0, -300, 0), damage: 60, owner: "player", life: 1, radius: 3 }); look(on(wu - 260, wv - side * 230, 90), on(wu, wv, 40))'), FRAMES(170), run('look(on(wu - 260, wv - side * 230, 90), on(wu, wv, 40))'), { shot: '6-falls', say: 'Its end' },
        FRAMES(200), run('look(on(F - 150, wv * 0.3, 120), on(F + 200, wv * 0.4, 10))'), { shot: '7-gives-way', say: 'Their army gives way' },
      ];
    },
  },
  groundcrawlers: {
    describe: "The two armies' command crawlers (Tab+PgUp, sector 8 up; --gpu --sheet): theirs with its guard from 150 up, close from the front and the side, its flares, its parts gone, its smoke and its end, then yours",
    sheet: { columns: 2, kb: 1000 },
    steps: ({ side, sector }) => {
      // From `ahead`, `aside` and `up` of crawler `n` (0 yours), looking at its middle, `then` done to it first.
      const at = (n, ahead, aside, up, then = '') => ({ call: `(() => { const sw = starwake, { sim } = sw, c = sim.groundFight.crawlers[${n}], f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, q = c.ship.flight.position; ${then};
        f.position.set(${aside} * Math.sign(c.site.v) * (c.a.way > 0 ? -1 : 1), 0, ${-1} * ${ahead}).applyQuaternion(c.ship.flight.quaternion).add(q); f.position.y = q.y + ${up}; f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, q, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); return 'ok'; })()` });
      const salvo = `const O = sim.ordnance; for (const k of [0, 1, 2]) { const from = new V(170, 60 + 14 * k, 30 * k).applyQuaternion(c.ship.flight.quaternion).add(q); O.spawn({ kind: 'missile', pos: from, vel: q.clone().sub(from).normalize().multiplyScalar(80), life: 8, damage: 1, blast: 0, turnRate: 1, speed: 80, target: c.ship, targetId: c.ship.id, owner: 'player' }); }`;
      const breaks = (...names) => `for (const p of c.parts) if (${JSON.stringify(names)}.includes(p.of)) { p.dmg.hull = 0.01; sim.projectiles.spawn({ pos: p.flight.position.clone().add(new V(0, 40, 0)), vel: new V(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 }); }`;
      const bare = { call: `(() => { document.getElementById('hud').style.display = 'none'; return 'ok'; })()` };
      return [
        ...launchRun(side, Math.max(sector, 8)), { call: `(() => starwake.groundWar('push') ? 'ok' : 'FAIL')()` }, { wait: 400 }, ...invincible, bare, FRAMES(780),
        at(1, 260, 150, 150), FRAMES(40), at(1, 260, 150, 150), { shot: '1-theirs-from-150', say: 'Theirs and its guard, from 150 up' }, at(1, 90, 60, 40), { shot: '2-theirs-close', say: 'Close' },
        at(1, 30, 130, 60, salvo), FRAMES(26), { shot: '3-flares', say: 'Three missiles on their way: its flares' },
        at(1, 30, 110, 60, breaks('flares', 'quick', 'flak')), FRAMES(24), { shot: '4-parts', say: 'A rack, a quick gun and its flak shot off' }, FRAMES(150), at(1, 30, 110, 60), { shot: '5-parts-gone', say: 'Without them' },
        at(1, 150, 120, 90, 'c.ship.dmg.hull = c.ship.dmg.hullMax * 0.49'), FRAMES(70), { shot: '6-smoke', say: 'At half its hull: smoke' },
        at(1, 120, 120, 80, "c.ship.dmg.hull = 0.01; sim.projectiles.spawn({ pos: q.clone().add(new V(0, 90, 0)), vel: new V(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 })"), FRAMES(40), { shot: '7-end', say: 'Its end' }, FRAMES(560), at(1, 90, 95, 55), { shot: '8-after', say: 'Its wreck, which stays' },
        at(0, 260, 150, 150), FRAMES(40), at(0, 260, 150, 150), { shot: '9-yours-from-150', say: 'Yours and its guard, from 150 up' }, at(0, 90, 60, 40), { shot: '10-yours-close', say: 'Close' },
      ];
    },
  },
  baseworks: {
    describe: "Cairn's Builders' yard, Gunnery school and Beacon and the tower's armour, for the owner (--gpu --fonts --sheet): each at its three levels close and from the seat, the Beacon's ships, what the yard mends in scaffolding, and the four in the shop",
    sheet: { columns: 3, kb: 1150 },
    steps: ({ side }) => {
      const LEVELS = [['works1', 'I'], ['works2', 'II'], ['full', 'III']], NAMES = { builders: "Builders' yard", gunnery: 'Gunnery school', beacon: 'Beacon', tower: "The tower's armour" };
      const hidden = (yes) => ({ call: `(() => { for (const id of ['dock', 'screen', 'hud']) document.getElementById(id).style.display = ${yes ? "'none'" : "''"}; return 'ok'; })()` });
      const seen = (state, from, say) => [{ call: `starwake.showBase('${state}', '${from}') && 'ok'` }, { wait: 300 }, { call: `(() => { starwake.view.redraw(); return 'ok'; })()` }, { shot: `${from}-${state}`, say }];
      const flyTo = (at, to) => ({ call: `(() => { const sw = starwake, f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, first = sw.sim.baseFight.ships.ships.find((w) => w.beat >= 16)?.flight.position; f.position.${to ? `set(${at})` : 'copy(first).add({ x: 30, y: 14, z: 30 })'}; f.velocity.set(0, 0, 0);
        const to = ${to ? `new V(${to})` : 'first.clone().add({ x: 9, y: 3, z: -9 })'}; sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); return 'ok'; })()` });
      const fight = (state) => [{ call: `starwake.attackBase('${state}') ? 'ok' : 'FAIL'` }, { wait: 300 }, ...invincible];
      const pick = (at) => ({ call: `(() => { const b = document.querySelector('.bm-at[data-at="${at}"]'); if (!b) return 'FAIL: no ${at}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const panel = (at, shot, say, tall = 250) => [pick(at), { wait: 100 }, { shot, say, of: '.bm-panel', tall }];
      const own = (what) => ({ call: `(() => { const p = starwake.progress; p.credits = 60000; Object.assign(p.base, ${what}); return 'ok'; })()` });
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        own(`{ lots: { l2: { id: 'homes', level: 2 } } }`),
        hidden(true), ...Object.entries(NAMES).flatMap(([id, name]) => LEVELS.flatMap(([state, n]) => seen(state, id, id === 'tower' && n === 'I' ? 'The tower with no armour' : `${name}, level ${n}`))),
        ...seen('mending', 'workshop', 'What the yard mends next: a building'), ...seen('mending', 'wall', 'and a section of the wall'), ...seen('mending', 'wide', 'and a gun, from far off'),
        hidden(false), { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 },
        ...panel('l3', 'shop', 'In the shop', 320),
        own(`{ lots: { l2: { id: 'homes', level: 2 }, l9: { id: 'builders', level: 1 }, l1: { id: 'gunnery', level: 1 }, l7: { id: 'beacon', level: 1 } }, tower: { level: 2 } }`),
        ...panel('l9', 'shop-yard', "The yard's page"), ...panel('l1', 'shop-school', "The school's"), ...panel('l7', 'shop-beacon', "The Beacon's"), ...panel('tower', 'shop-tower', "The tower's"),
        ...launchFromDock(8), ...invincible,
        ...LEVELS.flatMap(([state, n]) => [...fight(state), flyTo([-340, 310, 290], [-50, 268, 30]), { shot: `seat-${state}`, say: `From the seat, all four at ${n === 'I' ? 'I, no armour' : n}` }]),
        FRAMES(600), { call: `(() => { const { dmg } = starwake.sim.baseFight.stands.tower; dmg.hull = 0.45 * dmg.hullMax; starwake.advance(1 / 60); const n = starwake.sim.baseFight.ships.ships.filter((w) => w.beat >= 16).length; return n === 3 ? 'ok' : 'FAIL: ' + n + ' came'; })()` },
        FRAMES(80), flyTo(), { shot: 'seat-ships', say: "One of the Beacon's three ships" },
      ];
    },
  },
  baseyard: {
    describe: "the Builders' yard over three sectors (--gpu): the build map with Homes broken and what it mends next, another marked with N, then three sectors cleared and left through the warp map, the comms saying what it mended, and the map after",
    steps: ({ side }) => {
      const tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const sectorOn = (n) => [
        { call: `(() => { starwake.sim.cleared = true; return starwake.warpToRoute() ? 'ok' : 'FAIL'; })()` }, { wait: 200 }, FRAMES(130),
        tap('.route-dest'), { wait: 100 },
        { call: `(() => { starwake.settleJump(); starwake.loop.setPaused(true); starwake.sim.invincible = true; const { yard, lots } = starwake.run.base; return 'ok, ' + yard.cleared + ' counted, the Beacon ' + (lots.l6.broken ? 'broken' : 'whole'); })()` },
        ...(n === 3 ? [FRAMES(100), { shot: '3-told' }] : []),
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        { call: `(() => { const p = starwake.progress, gun = { id: 'fieldgun', level: 1 }, broken = true; p.credits = 260; Object.assign(p.base, { last: 'raid',
          lots: { l1: { id: 'homes', level: 2, broken }, l2: { id: 'builders', level: 1 }, l4: { id: 'gunnery', level: 1 }, l6: { id: 'beacon', level: 1, broken } }, walls: { 1: { level: 1, broken }, 2: { level: 2 }, 3: { level: 1 }, 8: { level: 1 } }, tower: { level: 3 },
          spots: { ...p.base.spots, i2: { id: 'mortar', level: 1 }, i5: { id: 'battery', level: 2 }, w2: gun, w3: gun, o1: { id: 'popup', level: 2, broken }, o3: { id: 'mortar', level: 1 }, s2: { id: 'flak', level: 1 } } }); return 'ok'; })()` },
        { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 }, { shot: '1-map' }, tap('.bm-at[data-at="l6"]'),
        { call: `(() => { document.querySelector('.bm-at[data-at="l6"]').focus(); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', bubbles: true })); return starwake.progress.base.yard.next === 'l6' ? 'ok' : 'FAIL: not marked'; })()` }, { wait: 100 }, { shot: '2-marked' },
        ...launchFromDock(2), ...invincible, ...[1, 2, 3].flatMap(sectorOn),
        { call: `(() => { window.dispatchEvent(new Event('pagehide')); return starwake.mode; })()` }, { wait: 2600 }, { shot: '4-run-over' },
      ];
    },
  },
  basebeacon: {
    describe: 'the Beacon in an attack on a base with everything built (--gpu): its three ships coming in as the tower falls under half, the comms and the count by the tower\'s bar, and them at work',
    steps: ({ side, sector }) => {
      const from = (at, to) => ({ call: `(() => { const sw = starwake, f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor; f.position.set(${at}); f.velocity.set(0, 0, 0);
        sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, ${to}, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); return 'ok'; })()` });
      const ours = 'sw.sim.baseFight.ships.ships.reduce((p, w) => p.add(w.flight.position), new V()).divideScalar(sw.sim.baseFight.ships.ships.length)';
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(sector > 1 ? sector : 8), ...invincible,
        { call: `(() => starwake.attackBase('full') ? 'ok' : 'FAIL')()` }, { wait: 300 }, ...invincible, FRAMES(600), { shot: '1-before' },
        from([330, 420, 420], 'new V(0, 380, 0)'),
        { call: `(() => { const { dmg } = starwake.sim.baseFight.stands.tower; dmg.hull = 0.45 * dmg.hullMax; starwake.advance(1 / 60); const n = starwake.sim.baseFight.ships.ships.filter((w) => w.beat >= 16).length; return n === 3 ? 'ok' : 'FAIL: ' + n + ' came'; })()` },
        from([330, 420, 420], ours), FRAMES(24), from([330, 420, 420], ours), { shot: '2-coming' }, FRAMES(70), from([330, 420, 420], ours), { shot: '3-here' }, FRAMES(180), from([330, 420, 420], ours), { shot: '4-at-work' },
        { call: `(() => { const sw = starwake, w = sw.sim.baseFight.ships.ships.find((w) => w.beat >= 16), f = sw.sim.player.flight; f.position.copy(w.flight.position).add({ x: 26, y: 9, z: 26 }); return 'ok'; })()` }, 
        { call: `(() => { const sw = starwake, f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, w = sw.sim.baseFight.ships.ships.find((w) => w.beat >= 16); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, w.flight.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); f.velocity.copy(w.flight.velocity); sw.advance(1 / 60); return 'ok'; })()` }, { shot: '5-one-close' },
      ];
    },
  },
  guardhelp: {
    describe: "the old guard come to help you, from your seat: as he comes in, beside you with nobody about, in the fight, his star up for you, and leaving; in space and over a planet",
    sheet: { columns: 5, kb: 700 },
    steps: ({ side }) => {
      const at = (changes) => ({ call: `(() => { const sw = starwake; sw.progress.voyage = { heard: 16, done: 4, rank: 8, opened: 0, openedIn: 0, waiting: [] }; sw.progress.relic = 'lamp'; sw.run.voyage = { ...sw.progress.voyage, relic: 'lamp' }; if (!sw.jumpToSector(7, { twist: null, battle: null, capital: null, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'solo', wing: 0 }, voyage: sw.run.voyage, ${changes} })) return 'FAIL: no sector'; return sw.sim.guardHelp ? 'ok' : 'FAIL: no lamp'; })()` });
      const come = { call: `(() => { const sw = starwake, s = sw.sim, d = s.player.dmg; s.invincible = true; s.player.flight.throttle = 0.5; for (let i = 0; i < 2000 && !s.guardHelp.carried.lamp.came; i++) { d.hull = d.hullMax * (i % 2 ? 0.2 : 0.6); sw.advance(1 / 60); } for (let i = 0; i < 300 && !s.helper; i++) sw.advance(1 / 60); return s.helper ? 'ok' : 'FAIL: he does not come'; })()` };
      const each = (more, n) => ({ call: `(() => { const sw = starwake, s = sw.sim, p = s.player, w = s.helper; for (let i = 0; i < ${n}; i++) { ${more}; sw.advance(1 / 60); } return 'ok'; })()` });
      const alone = 'for (const e of s.enemies) e.alive = false', foe = 's.enemies.find((e) => e.alive && !e.arrive)';
      const all = (name) => [
        come, FRAMES(20), { shot: `${name}-1-comes` }, FRAMES(50), { shot: `${name}-2-in` }, each(alone, 400), { shot: `${name}-3-beside` },
        { call: `(() => { const sw = starwake, s = sw.sim; for (let i = 0; i < 6000 && !${foe}; i++) sw.advance(1 / 60); return ${foe} ? 'ok' : 'FAIL: nobody'; })()` },
        each(`const e = ${foe}; if (e) { s.guardHelp.youHit(); s.hurtYou.by = e.id; s.hurtYou.at = s.time; p.target = e; } if (!i) w.guarding.wait = 0; if (w) s.hurtYou.at = s.time`, 150), { shot: `${name}-4-post` }, FRAMES(300), { shot: `${name}-5-fight` },
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(6), at('planet: false, sectorSeed: 5'), FRAMES(120), ...all('space'),
        at('planet: true, sectorSeed: 9'), { call: `(() => { for (let i = 0; i < 12 && starwake.sim.terrain?.plan.biome !== 'rocky'; i++) { for (const on of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(on, { code: 'KeyL' })); starwake.advance(1 / 60); } return starwake.sim.guardHelp && starwake.sim.terrain ? 'ok' : 'FAIL: no lamp over a planet'; })()` }, FRAMES(120), ...all('planet'),
      ];
    },
  },
  lastwatch: {
    describe: "the story's fourth sector (--gpu): as you arrive, the old guard before you, his star, his missiles away, beaten, and come in with the beacon lit",
    steps: ({ side }) => {
      const open = { call: `(() => { const sw = starwake; if (!sw.jumpToSector(7, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 4421, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'lastwatch', wing: 0 } })) return 'FAIL: no sector'; sw.sim.invincible = true; return 'ok'; })()` };
      const by = (r, u, a, more = '') => ({ call: `(() => { const sw = starwake, s = sw.sim, e = s.enemies.find((x) => x.plan.role === 'oldguard') ?? s.wing.find((w) => w.guard), f = s.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
        ${more}; f.position.copy(new V(${r}, ${u}, ${-a}).applyQuaternion(e.flight.quaternion).add(e.flight.position)); f.velocity.set(0, 0, 0); f.throttle = 0; sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, e.flight.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); return 'ok'; })()` });
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(6), open, FRAMES(200), { shot: '1-arrive' },
        by(9, 5, 24), { shot: '2-near' }, by(0, 3, 22, 'e.guarding.left = 6; e.guarding.open = 1'), FRAMES(3), by(4, 3, 22), { shot: '3-star' }, by(-10, 6, -22), { shot: '4-behind' },
        FRAMES(500), { shot: '5-fight' }, by(10, 5, 26, 'e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax * 0.3'), FRAMES(3), by(-10, 5, 26), { shot: '6-hurt' },
        by(-12, 4, 20), { call: `(() => { const sw = starwake, s = sw.sim, e = s.enemies.find((x) => x.plan.role === 'oldguard'); for (let i = 0; i < 900 && !(e.guarding.glows > 0.8); i++) sw.advance(1 / 60); return e.guarding.glows > 0.8 ? 'ok' : 'FAIL: no thorns'; })()` }, by(-12, 4, 20), { shot: '6b-thorns' },
        { call: `(() => { const s = starwake.sim, e = s.enemies.find((x) => x.plan.role === 'oldguard'); s.projectiles.spawn({ pos: e.flight.position.clone().add({ x: 0, y: 7, z: 0 }), vel: e.flight.velocity.clone().add({ x: 0, y: -420, z: 0 }), damage: 1e6, owner: 'player', life: 1, radius: 0.6 }); return 'ok'; })()` },
        FRAMES(200), by(-10, 5, 26), { shot: '7-voice' }, FRAMES(420), by(-10, 5, 26), { shot: '8-free' }, FRAMES(180), { shot: '9-lit' },
      ];
    },
  },
  lastsector: {
    describe: "the story's last sector (--gpu): its card on the route map, the Gate standing ahead as you arrive, the duel's bar, stopped, on the road out, its warp gate, the ending's page for --side (NOSIDE=1: of a pilot of no side), the next cards after it, and the Gate's page in Encounters",
    steps: ({ side }) => {
      const none = process.env.NOSIDE === '1'; // the page of a pilot of no side: no door offers one, so the run's side is put away at the warp gate
      const steps = (n, until = 'false') => `for (let i = 0; i < ${n} && !(${until}); i++) sw.advance(1 / 60);`;
      const call = (body) => ({ call: `(() => { const sw = starwake, s = () => sw.sim; ${body} })()` });
      const down = (what) => call(`const V = s().player.flight.position.constructor, M = sw.gfx.camera.matrix.constructor; s().step = ((step) => (dt, c) => step.call(s(), dt, { ...c, aimDir: s().starwake.ending.gate.pos.clone().sub(s().player.flight.position).normalize(), throttle: 1, boost: false }))(s().step); ${what}`);
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        call(`sw.progress.voyage = { heard: 20, done: 5, ship: true, ends: [${none ? "'none'" : 'sw.progress.side'}] }; sw.progress.defeated.greatgate = 1; return 'ok';`), // the dock as it is with the story over: the Gate's page, and the log with its ending
        { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 }, call(`document.querySelector('.enc-page-tab[data-page="bosses"]').click(); document.querySelector('.enc-tile[data-id="greatgate"]').click(); return 'ok';`), { settle: 6 }, { wait: 9000 }, { shot: '0-guide' },
        ...[2, 3, 4, 5].flatMap((n) => [{ click: `[data-act="phase"][data-phase="${n}"]` }, { settle: 6 }, { wait: 5000 }, { shot: `0-guide-${n}` }]), // each of its stages
        { click: '.dock-tab[data-tab="log"]' }, { wait: 600 }, call(`for (const e of document.querySelectorAll('.dock-box *')) if (e.scrollHeight > e.clientHeight) e.scrollTop = e.scrollHeight; return 'ok';`), { wait: 200 }, { shot: '0-log' },
        call(`sw.progress.voyage = { heard: 20, done: 4 }; return 'ok';`), { click: '.dock-tab[data-tab="loadout"]' }, { wait: 300 }, { click: '.dock-tab[data-tab="log"]' }, { wait: 600 }, { shot: '0-log-unwon' }, // its fifth chapter has no name yet
        call(`sw.progress.voyage = { heard: 20, done: 4 }; sw.progress.standing = { [sw.progress.side ?? 'compact']: { points: 1e6 } }; return 'ok';`), { click: '.dock-tab[data-tab="loadout"]' }, { wait: 300 }, ...launchFromDock(6),
        call(`sw.run.bossless = 0; sw.run.sector = 7; return sw.warpToRoute() ? 'ok' : 'FAIL: no route';`), FRAMES(95), { wait: 2600 },
        call(`const i = [...document.querySelectorAll('.route-dest')].findIndex((b) => /Gate/i.test(b.textContent + b.getAttribute('aria-label'))); if (i < 0) return 'FAIL: no card of the story'; document.querySelectorAll('.route-dest')[i].focus(); window.__card = i; return 'ok';`), { wait: 300 }, { shot: '1-card' },
        call(`document.querySelectorAll('.route-dest')[window.__card].click(); sw.settleJump(); s().invincible = true; return s().mix.story ? 'ok' : 'FAIL: not its sector';`), FRAMES(120), { shot: '2-gate' },
        call(`const g = s().boss; s().wearGate(5, true); ${steps(4000, 's().starwake.waits === false || (s().boss && (s().boss.dmg.hull = 0, s().boss.dmg.staying.heat = 0, s().projectiles.spawn({ pos: s().boss.parts.find((p) => p.alive)?.flight.position.clone() ?? s().boss.flight.position.clone(), vel: s().player.flight.velocity.clone(), damage: 1e6, owner: "player", life: 0.1, radius: 2 }), false))')} return s().starwake.waits ? 'FAIL: it never opened' : 'ok';`), FRAMES(300), { shot: '3-duel' },
        call(`s().starwake.beaten(); return 'ok';`), FRAMES(300), { shot: '4-stopped' }, FRAMES(700),
        down(`${steps(200, 's().starwake.ending.lit >= 1')} return s().ship.id === 'starwake' && sw.progress.voyage.ship ? 'ok' : 'FAIL: not aboard';`), FRAMES(30), { shot: '5-road' },
        FRAMES(280), { shot: '6-lit' }, call(`${steps(1200, 's().gate && s().gate.pos.distanceTo(s().player.flight.position) < 260')} return s().gate ? 'ok' : 'FAIL: no gate';`), { shot: '7-gate' },
        ...(none ? [call(`sw.run.side = null; return 'ok';`)] : []), // (no door offers a pilot of no side: the page goes by the run's)
        call(`${steps(600, "sw.mode === 'route'")} return sw.mode === 'route' ? 'ok' : 'FAIL: not through, ' + sw.mode;`), FRAMES(100), { wait: 1400 }, { shot: '8-page' },
        { click: '.ending-on' }, FRAMES(120), { wait: 2600 }, { shot: '9-cards' },
        call(`document.querySelectorAll('.route-dest')[0].click(); sw.settleJump(); return s().ship.id === 'starwake' ? 'ok' : 'FAIL: not in it';`), FRAMES(200), { shot: '10-on' },
      ];
    },
  },
  standoff: {
    describe: "the story's third sector (--gpu): as you arrive, from the gap with both ships angry and a strike in, one close to firing out of sight, both firing, and won, their guns lowered as they turn away",
    steps: ({ side }) => {
      const open = { call: `(() => { const sw = starwake; if (!sw.jumpToSector(6, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 4421, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'standoff', wing: 0 } })) return 'FAIL: no sector'; sw.sim.invincible = true; return 'ok'; })()` };
      const at = (a, u, o, to) => ({ call: `(() => { const sw = starwake, s = sw.sim, [m, b] = s.capitals, f = s.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
        const along = window.__along ??= b.flight.position.clone().sub(m.flight.position).setY(0).normalize(), out = along.clone().cross(new V(0, 1, 0)), mid = window.__mid ??= m.flight.position.clone().add(b.flight.position).multiplyScalar(0.5);
        const place = (a, u, o) => mid.clone().addScaledVector(along, a).addScaledVector(out, o).add(new V(0, u, 0));
        f.position.copy(place(${a}, ${u}, ${o})); f.velocity.set(0, 0, 0); f.throttle = 0; sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, place(${to}), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); return 'ok'; })()` });
      const anger = (a, b) => ({ call: `(() => { const [m, b] = starwake.sim.capitals; m.anger = ${a}; b.anger = ${b}; starwake.advance(1 / 60); return 'ok'; })()` });
      const gap = at(0, 40, 480, '0, 20, 0');
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, ...launchFromDock(6), open, FRAMES(400), { shot: '1-arrive' },
        FRAMES(1200), gap, anger(0.35, 0.65), FRAMES(4), gap, { shot: '2-angry' },
        at(230, 60, 330, '300, 20, 0'), anger(0.1, 0.95), FRAMES(4), at(230, 60, 330, '300, 20, 0'), { shot: '3-near' }, at(0, 40, 300, '-400, 0, 200'), FRAMES(60), at(0, 40, 300, '-400, 0, 200'), { shot: '4-marker' },
        gap, { call: `(() => { const s = starwake.sim, [, b] = s.capitals; b.anger = 0.999; b.struck({ owner: 'enemy', side: 'rogue', damage: 1e6 }); return s.mission.won === false ? 'ok' : 'FAIL: not lost'; })()` }, FRAMES(80), gap, { shot: '5-lanes' }, FRAMES(60), gap, { shot: '6-firing' },
        open, FRAMES(900), gap, { call: `(() => { starwake.sim.mission.elapsed = 149.9; return 'ok'; })()` }, FRAMES(240), at(0, 150, 900, '0, 0, 0'), { shot: '7-won' }, FRAMES(1800), at(0, 150, 900, '0, 0, 0'), { shot: '8-away' },
      ];
    },
  },
  takeoff: {
    describe: 'the start of a run, over your whole base: rolling, off the strip, low over the wall, between the buildings, past the tower, from out over the drop, the clouds, space over the planet, and gathering the jump; the pause screen there; then hands off from the strip, with it broken; and four of them on Low',
    steps: ({ side }) => {
      const off = (state) => [
        { call: `starwake.showBase('${state}') && 'ok'` },
        { call: `(() => { window.__shotReseed(window.__shotSeed); document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); return 'ok'; })()` },
      ];
      // Your ship at \`at\` and flying to \`to\` for \`frames\`, the aim held on it: the last of them is seen.
      const from = (at, to, frames = 40) => ({ call: `(() => {
        const sw = starwake, f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, to = new V(${to});
        f.position.set(${at});
        for (let i = 0; i < ${frames}; i++) {
          sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, to, new V(0, 1, 0)));
          if (i === 0) { f.quaternion.copy(sw.aim.quaternion); f.velocity.set(0, 0, -55).applyQuaternion(f.quaternion); }
          sw.advance(1 / 60);
        }
        return sw.takeoff.phase;
      })()` });
      const until = (what, most = 1500) => ({ call: `(() => { const sw = starwake; for (let i = 0; i < ${most} && !(${what}); i++) sw.advance(1 / 60); return ${what} ? 'ok' : 'FAIL: still ' + sw.takeoff?.phase; })()` });
      const phase = (p) => until(`sw.takeoff?.phase === '${p}'`);
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        ...off('full'), FRAMES(20), { shot: '01-engines' }, FRAMES(150), { shot: '02-rolling' }, phase('air'), FRAMES(70), { shot: '03-off' },
        from([330, 250, 150], [120, 232, -20]), { shot: '04-wall' }, from([190, 226, 60], [150, 226, -110], 50), { shot: '05-between' },
        from([40, 300, 190], [-26, 325, -60], 60), { shot: '06-tower' }, from([-120, 214, 268], [600, 205, 268], 90), { shot: '07-strip' }, from([560, 300, 430], [0, 250, 60], 60), { shot: '08-drop' },
        from([120, 470, 200], [-300, 760, -100], 60), { shot: '09-haze' }, phase('cloud'), FRAMES(40), { shot: '10-cloud' }, phase('space'), FRAMES(75), { shot: '11-space' }, FRAMES(200), { shot: '12-planet' },
        until('sw.takeoff?.gathered > 0.7'), { shot: '13-gathering' }, { call: `(() => { window.dispatchEvent(new Event('blur')); return starwake.mode; })()` }, { shot: '14-paused' },
        { call: `(() => { document.getElementById('btn-endrun').click(); return starwake.mode; })()` }, { shot: '15-back' },
        ...off('broken'), FRAMES(60), { shot: '16-hurt' }, phase('air'), ...[2, 5, 8].flatMap((n, i) => [FRAMES(i ? 180 : 120), { shot: `17-hands-off-${n}` }]),
        { call: `(() => { window.dispatchEvent(new Event('blur')); document.getElementById('btn-endrun').click(); return starwake.mode; })()` }, QUALITY('low'), ...off('full'), phase('air'), FRAMES(70),
        from([330, 250, 150], [120, 232, -20]), { shot: '18-low-wall' }, from([190, 226, 60], [150, 226, -110], 50), { shot: '18-low-between' }, from([40, 300, 190], [-26, 325, -60], 60), { shot: '18-low-tower' }, from([560, 300, 430], [0, 250, 60], 60), { shot: '18-low-drop' },
      ];
    },
  },
  cairn: {
    describe: "the hangar's Cairn tab, the build map (--gpu): the free start, an empty spot with what it sells, a few things bought, one thing's panel and moving it, something broken with Fix and Salvage, and the city after",
    steps: ({ side }) => {
      const tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const spot = (at) => tap(`.bm-at[data-at="${at}"]`);
      const build = (at, id) => [spot(at), tap(`.bm-pick[data-row="${id}"]`), tap('.bm-row.on .bm-do')];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        { call: `(() => { starwake.progress.credits = 60000; return 'ok'; })()` },
        { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 }, { shot: 'start' },
        spot('i2'), tap('.bm-pick[data-row="flakbattery"]'), { shot: 'empty' }, tap('.bm-row.on .bm-do'), { wait: 200 },
        ...build('l3', 'homes'), tap('.bm-panel .bm-do'),
        spot('wall1'), tap('.bm-panel .bm-do'), spot('wall2'), tap('.bm-panel .bm-do'), tap('.bm-panel .bm-do'), spot('wall8'), tap('.bm-panel .bm-do'),
        ...build('w2', 'fieldgun'), ...build('o1', 'rocketcarrier'), ...build('o6', 'popup'), ...build('s2', 'smokegun'), ...build('i4', 'mortar'), ...build('i6', 'battery'),
        spot('i4'), { shot: 'thing' },
        { call: `(() => { document.querySelector('.bm-at[data-at="i4"]').focus(); window.dispatchEvent(new Event('noop')); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', code: 'KeyM', bubbles: true })); return 'ok'; })()` },
        { shot: 'moving' }, spot('i5'), { wait: 200 }, { shot: 'moved' },
        { call: `(() => { const p = starwake.progress.base; p.spots.i6.broken = true; p.walls[2].broken = true; p.spots.w2.broken = true; return 'ok'; })()` },
        spot('l1'), spot('i6'), { shot: 'broken' }, tap('.bm-panel .bm-do[data-do*="salvage"]'), { shot: 'salvage' },
        { click: '.dock-view' }, { wait: 5000 }, { shot: 'city' },
      ];
    },
  },
  cairnmap: {
    describe: "the four outposts on the hangar's build map (--gpu --fonts --size 1728x1000, and 1280x720): none bought with the west's panel open, two bought, the south one picked with the ships' sign by it, one hit",
    steps: ({ side }) => {
      const tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` }), at = (key) => tap(`.bm-at[data-at="${key}"]`);
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { call: `(() => { starwake.progress.credits = 12000; Object.assign(starwake.progress.base, { port: { level: 2 }, ships: [{ ship: 'interceptor', level: 1, look: 0 }, { ship: 'gunship', level: 1, look: 1 }] }); return 'ok'; })()` },
        { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 }, at('postwest'), { wait: 100 }, { shot: 'west-unbought' }, tap('.bm-panel .bm-do'), { wait: 100 }, { shot: 'west-bought' },
        at('postsouth'), tap('.bm-panel .bm-do'), { wait: 100 }, { shot: 'south-bought' },
        { call: `(() => { starwake.progress.base.posts.west.broken = true; return 'ok'; })()` }, at('postnorth'), at('postwest'), { wait: 100 }, { shot: 'west-hit' },
      ];
    },
  },
  'cairn-store': {
    describe: "the hangar's Cairn tab, the store (as docs/mockups/base-store/store.jpg has it): a free spot of the wall, a gun of the store in hand, the ships' line with one open, the store itself, something just bought, a sale asked, a drag under way (timed) and 40 things in store",
    steps: ({ side }) => {
      const tap = (selector, more = '') => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; ${more}b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const point = (x, y) => ({ call: `(() => { document.querySelector('.bm').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: ${x}, clientY: ${y} })); return 'ok'; })()` });
      const gun = (id, level = 1, more = {}) => ({ id, level, ...more });
      const base = {
        lots: { l1: { id: 'homes', level: 2 }, l2: { id: 'radar', level: 1 }, l3: { id: 'hangar', level: 2 }, l5: { id: 'power', level: 1 }, l6: { id: 'workshop', level: 1 } },
        walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: n < 3 ? 2 : 1 }])),
        spots: { i2: gun('mortar', 2), w2: gun('fieldgun'), w4: gun('beamtower'), w7: gun('fieldgun'), o1: gun('popup'), o4: gun('rocketcarrier'), i5: gun('battery', 2), s1: gun('flak', 2), s3: gun('flak') },
        store: [gun('fieldgun', 3), gun('fieldgun'), gun('fieldgun'), gun('pointdef', 2), gun('smokegun'), gun('rocketcarrier', 2), gun('flakbattery', 1, { broken: true })],
        ships: [['nightjar', 3], ['nightjar', 2], ['gunship', 3], ['interceptor', 2], ['interceptor', 1], ['wayfarer', 2], ['gunship', 1, true], ['wayfarer', 1], ['wayfarer', 1], ['mattock', 1], ['interceptor', 1]]
          .map(([ship, level, broken], look) => ({ ship, level, look, ...(broken && { broken }) })),
      };
      const forty = Object.keys({ flak: 0, fieldgun: 0, popup: 0, pointdef: 0, smokegun: 0, mortar: 0, repairrig: 0, rocketcarrier: 0, battery: 0, flakbattery: 0, beamtower: 0, generator: 0 })
        .flatMap((id) => [gun(id), gun(id, 2), gun(id, 3), gun(id, 1, { broken: true })]).slice(0, 40);
      const set = (what) => ({ call: `(() => { const p = starwake.progress; p.credits = 6000; Object.assign(p.base, ${JSON.stringify(what)}); return 'ok'; })()` });
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, set(base),
        { click: '.dock-tab[data-tab="cairn"]' }, { wait: 300 },
        tap('.bm-at[data-at="w6"]'), { wait: 100 }, { shot: '1-wall-spot' },
        tap('.bm-open[data-go="store"]'), point(690, 280), tap('.bm-pick[data-go="store0"]'), { wait: 100 }, { shot: '2-in-hand' },
        tap('.bm-open[data-go="ship"]'), tap('.bm-pick[data-go="ship3"]'), { wait: 100 }, { shot: '3-ships' },
        tap('.bm-open[data-go="store"]'), { wait: 100 }, { shot: '4-store' },
        tap('.bm-pick[data-row="fieldgun"] ~ .bm-do'), { wait: 100 }, { shot: '5-bought' },
        tap('.bm-panel .bm-do[data-do*="salvage"]'), { wait: 100 }, { shot: '6-sell-asked' },
        tap('.bm-open[data-go="store"]'), tap('.bm-at[data-at="s1"]'), { wait: 100 }, { shot: '7-taken-spot' },
        set({ store: forty }), tap('.bm-open[data-go="store"]'), { wait: 100 }, { shot: '8-forty' },
        // The panel's redraw with 40 things in store: a press and what it draws, the page laid out again. §12a asks under 8 ms.
        { call: `(() => { const press = (q) => document.querySelector(q).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })), worst = {}; const time = (name, q) => { const at = performance.now(); press(q); document.querySelector('.bm-panel').scrollHeight; (worst[name] ??= []).push(performance.now() - at); };
          for (let i = 0; i < 40; i++) { time('store', '.bm-open[data-go="store"]'); time('row told', '.bm-pick[data-row="flak"]'); time('in hand', '.bm-pick[data-go="store0"]'); time('spot', '.bm-at[data-at="i1"]'); }
          return 'ok, ' + Object.entries(worst).map(([n, t]) => (t.sort((a, b) => a - b), n + ' median ' + t[20].toFixed(1) + ' ms, worst ' + t.at(-1).toFixed(1))).join('; '); })()` },
      ];
    },
  },
  'cairn-visit': {
    describe: 'a visit to your base between two sectors (--gpu): it stands on the warp map, the way in over the drop, on the strip, the build map there with the hull mended and something bought, the take-off, and the same choices again',
    steps: ({ side, sector }) => {
      const tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      const until = (what, most = 1500) => ({ call: `(() => { const sw = starwake; for (let i = 0; i < ${most} && !(${what}); i++) sw.advance(1 / 60); return ${what} ? 'ok' : 'FAIL: ' + sw.mode + ' ' + sw.takeoff?.phase; })()` });
      const cards = `[...document.querySelectorAll('.route-dest')].map((b) => b.getAttribute('aria-label') + b.style.left + b.style.top).join() + [...document.querySelectorAll('.route-offer-name')].map((o) => o.textContent)`;
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        { call: `(() => { const p = starwake.progress; p.credits = 6200; p.base.lots = { l3: { id: 'homes', level: 2 } }; p.base.walls = { 1: { level: 2 }, 2: { level: 1 }, 8: { level: 1, broken: true } }; Object.assign(p.base.spots, { i6: { id: 'battery', level: 1 }, w2: { id: 'flak', level: 1 }, o1: { id: 'popup', level: 1 } }); return 'ok'; })()` },
        ...launchFromDock(sector ?? 5), ...invincible,
        { call: `(() => { starwake.sim.player.dmg.hull *= 0.62; return starwake.warpToRoute() ? 'ok' : 'FAIL'; })()` }, { wait: 200 }, FRAMES(130),
        { call: `(() => { window.__dealt = ${cards}; document.querySelector('.route-dest[data-base]').focus(); return 'ok'; })()` }, { wait: 1700 }, { shot: '1-map' },
        tap('.route-dest[data-base]'), { call: `(() => { starwake.jump.finish(); starwake.loop.setPaused(true); return starwake.takeoff?.phase === 'coming' ? 'ok' : 'FAIL: ' + starwake.mode; })()` },
        FRAMES(20), { shot: '2-out' }, FRAMES(240), { shot: '3-nearer' }, FRAMES(180), { shot: '4-close' },
        until(`sw.takeoff?.phase === 'glide'`), FRAMES(30), { shot: '5-over-the-strip' }, FRAMES(60), { shot: '6-down' }, until(`sw.mode === 'docked'`), { wait: 200 }, { shot: '7-build-map' },
        tap('.bm-do.mend'), tap('.bm-at[data-at="i2"]'), tap('.bm-pick[data-row="flakbattery"]'), { shot: '8-empty-spot' }, tap('.bm-row.on .bm-do'), { wait: 200 }, tap('.bm-do.all'), { wait: 300 }, { shot: '9-bought' },
        tap('.bm-do.leave'), { wait: 100 }, { call: `(() => { starwake.loop.setPaused(true); return starwake.takeoff?.phase === 'strip' ? 'ok' : 'FAIL: ' + starwake.mode; })()` }, FRAMES(200), { shot: '10-off-again' },
        until(`sw.takeoff?.phase === 'space'`), until(`sw.mode === 'route'`), FRAMES(100),
        { call: `(() => ${cards} === window.__dealt && starwake.run.sector === ${sector ?? 5} ? 'ok' : 'FAIL: other cards')()` }, { wait: 800 }, { shot: '11-same-again' },
        { call: `(() => { window.dispatchEvent(new Event('pagehide')); return starwake.mode; })()` }, { wait: 300 }, { click: '#btn-details' }, { wait: 200 }, { shot: '12-run-over' },
      ];
    },
  },
  baseattack: {
    describe: 'an attack on your base met in a run (--gpu): the warning at the warp, its card, the build map before you go, the way in, the pause screen with its tower low, and the run-over screen after leaving it',
    steps: ({ side, sector }) => {
      const tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      return [
        ...ATTACKED(side, sector), { shot: '1-warning' },
        { call: `(() => { document.querySelector('.route-dest[data-base]').focus(); return 'ok'; })()` }, { wait: 100 }, { shot: '2-card' },
        tap('.route-dest[data-base]'), { wait: 200 }, { shot: '3-build-map' },
        tap('.bm-at[data-at="o3"]'), tap('.bm-pick[data-row="popup"]'), tap('.bm-row.on .bm-do'), { wait: 100 },
        { call: `(() => { for (let i = 0; i < 2; i++) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return starwake.mode === 'route' && starwake.run.base.spots.o3?.id === 'popup' ? 'ok' : 'FAIL: ' + starwake.mode; })()` },
        FRAMES(60), { shot: '4-back' }, tap('.route-dest[data-base]'), tap('.bm-do.leave'), { wait: 100 },
        { call: `(() => { starwake.settleJump(); starwake.loop.setPaused(true); starwake.sim.invincible = true; return starwake.sim.baseFight ? 'ok' : 'FAIL: ' + starwake.mode; })()` },
        FRAMES(45), { shot: '5-out-of-the-clouds' }, FRAMES(150), { shot: '6-over-it' },
        { call: `(() => { starwake.sim.baseFight.stands.tower.dmg.hull *= 0.4; for (let i = 0; i < 40; i++) starwake.advance(1 / 60); window.dispatchEvent(new Event('blur')); return starwake.mode; })()` }, { wait: 200 }, { shot: '7-pause' },
        { call: `(() => { window.dispatchEvent(new Event('pagehide')); return starwake.progress.base.fell ? 'ok' : 'FAIL: it stands'; })()` }, { wait: 2600 }, { shot: '8-run-over' },
      ];
    },
  },
  bloomcomes: {
    describe: 'the Bloom comes for your base in a run (--gpu --sheet): the warning and your base on the map, its card, the build map, and by turns an attack on the ground, over it and in both places: the first pods, `MORE PODS`, held to its end, then one lost and the page after',
    steps: ({ side, sector }) => {
      const card = `document.querySelector('.route-dest[data-base]')`, go = `[...document.querySelectorAll('.bm-panel .bm-do')].find((b) => b.textContent === 'Go')`;
      /** The first attack from the asked sector on whose card says `what`, chosen on the map. */
      const met = (what) => ({ call: `(() => {
        for (let n = ${sector > 1 ? sector : 8}; n < 60; n++) {
          starwake.jumpToSector(n, { planet: false, battle: null, capital: null, warped: false }); starwake.advance(1 / 60);
          if (!starwake.anger('bloom') || !starwake.warpToRoute()) return 'FAIL: no attack';
          ${card}.focus();
          if (${what}.test(${card}.getAttribute('aria-label'))) return 'from sector ' + n;
        }
        return 'FAIL: none so';
      })()` });
      const fly = (seconds, until) => ({ call: `(() => { const s = starwake.sim; for (let i = 0; i < ${seconds} * 30; i++) { s.invincible = true; for (const t of s.standing) if (t.stand.kind === 'tower') t.dmg.hull = t.dmg.hullMax; if (${until}) return 'ok'; starwake.advance(1 / 30); } return 'FAIL: ' + starwake.mode; })()` });
      const begun = [{ call: `(() => { ${card}.click(); ${go}.click(); return 'ok'; })()` }, { wait: 100 }, { call: `(() => { starwake.settleJump(); starwake.loop.setPaused(true); starwake.sim.invincible = true; return starwake.sim.baseFight?.by === 'bloom' ? 'ok' : 'FAIL: ' + starwake.mode; })()` }];
      const said = (word) => `/${word}/.test(document.getElementById('hud').textContent)`;
      return [
        ...ATTACKED(side, sector, 'bloom'), met('/ASSAULT.*ABOVE AND BELOW/s'), FRAMES(130), { wait: 1700 }, { shot: '1-map' }, { call: `(() => { document.activeElement.blur(); ${card}.focus(); return 'ok'; })()` }, { wait: 100 }, { shot: '2-card' },
        { call: `(() => { ${card}.click(); return 'ok'; })()` }, { wait: 200 }, { shot: '3-build-map' }, { call: `(() => { for (let i = 0; i < 2; i++) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return 'ok'; })()` },
        met('/ON THE GROUND/'), FRAMES(130), { wait: 1700 }, ...begun, fly(60, `s.baseFight.landings.some((k) => k.phase === 'falls')`), FRAMES(60), { shot: '4-pods' }, fly(150, said('MORE PODS')), FRAMES(20), { shot: '5-more-pods' },
        { call: `(() => { const s = starwake.sim; for (let i = 0; i < 400 * 30 && s.baseFight.over === null; i++) { s.invincible = true; if (i % 15 === 0) s.killAllEnemies(); starwake.advance(1 / 30); } return s.baseFight.over === 'won' ? 'ok' : 'FAIL: ' + s.baseFight.over; })()` }, FRAMES(30), { shot: '6-held' },
        met('/IN SPACE/'), FRAMES(130), { wait: 1700 }, ...begun, fly(90, `s.enemies.some((e) => e.role === 'shellpod')`), FRAMES(400), { shot: '7-in-space' },
        met('/ON THE GROUND/'), FRAMES(130), { wait: 1700 }, ...begun, FRAMES(120),
        { call: `(() => { starwake.sim.baseFight.stands.tower.dmg.hull = 1; window.dispatchEvent(new Event('blur')); return starwake.mode; })()` }, { wait: 200 }, { call: `(() => { window.dispatchEvent(new Event('pagehide')); return starwake.progress.base.fell ? 'ok' : 'FAIL: it stands'; })()` }, { wait: 2600 }, { shot: '8-fallen' },
      ];
    },
  },
  basebothrun: {
    describe: 'an attack fought above and below at once met in a run (--gpu --sheet): the warning, its card, the build map as it opens, `Above` chosen by the keys alone, the fight begun above and its way in, and begun on the ground',
    steps: ({ side, sector }) => {
      const card = `document.querySelector('.route-dest[data-base]')`, button = (label) => `[...document.querySelectorAll('.bm-panel .bm-do')].find((b) => b.textContent === '${label}')`;
      const says = (what, or) => ({ call: `(() => (${what} ? 'ok' : 'FAIL: ' + (${or ?? 'starwake.mode'})))()` }), press = (key) => `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: '${key}', bubbles: true }));`;
      const met = { call: `(() => {
        const by = starwake.run.side === 'compact' ? 'hegemony' : 'compact';
        for (let n = ${sector > 1 ? sector : 8}; n < 40; n++) {
          starwake.jumpToSector(n, { planet: false, battle: null, capital: null, warped: false }); starwake.advance(1 / 60);
          if (!starwake.anger(by) || !starwake.warpToRoute()) return 'FAIL: no attack';
          ${card}.focus();
          if (/ABOVE AND BELOW/.test(${card}.getAttribute('aria-label'))) return 'from sector ' + n;
        }
        return 'FAIL: none in both places';
      })()` };
      const begun = (above) => [
        { call: `(() => { starwake.settleJump(); starwake.loop.setPaused(true); starwake.sim.invincible = true; const f = starwake.sim.baseFight; return f?.handBack && Boolean(f.inSpace) === ${above} ? 'ok' : 'FAIL: not there'; })()` },
        FRAMES(60), { shot: above ? '5-begun-above' : '7-begun-below' }, ...(above ? [FRAMES(420), { shot: '6-above' }] : []),
      ];
      return [
        ...ATTACKED(side, sector), met, FRAMES(130), { wait: 1700 }, { shot: '1-warning' },
        { call: `(() => { ${card}.focus(); return 'ok'; })()` }, { wait: 100 }, { shot: '2-card' }, { call: `(() => { ${card}.click(); return 'ok'; })()` }, { wait: 200 }, { shot: '3-build-map' },
        { call: `(() => { ${button('On the ground')}.focus(); ${press('ArrowRight')} return 'ok'; })()` }, { key: 'Enter' }, says(`${button('Above')}.getAttribute('aria-pressed') === 'true' && document.activeElement === ${button('Above')}`), { shot: '4-above-chosen' },
        { call: `(() => { ${press('ArrowDown')} return document.activeElement === ${button('Go')} ? 'ok' : 'FAIL: not on Go'; })()` }, { key: 'Enter' }, { wait: 100 }, ...begun(true),
        met, FRAMES(130), { wait: 1700 }, { call: `(() => { ${card}.click(); ${button('Go')}.click(); return 'ok'; })()` }, { wait: 100 }, ...begun(false),
      ];
    },
  },
  baseskip: {
    describe: 'an attack on your base skipped in a run (--gpu): what the comms say in the sector after, and the warp map and the build map with what broke',
    steps: ({ side, sector }) => {
      const tap = (selector) => ({ call: `(() => { const b = document.querySelector('${selector}'); if (!b) return 'FAIL: nothing at ${selector.replaceAll("'", '')}'; b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); return 'ok'; })()` });
      return [
        ...ATTACKED(side, sector), tap('.route-dest'), { wait: 100 },
        { call: `(() => { starwake.settleJump(); starwake.loop.setPaused(true); starwake.sim.invincible = true; return starwake.run.held ? 'ok, ' + starwake.run.held.broken + ' broken' : 'FAIL: ' + starwake.mode; })()` },
        FRAMES(100), { shot: '1-told' },
        { call: `(() => { window.dispatchEvent(new Event('pagehide')); return starwake.mode; })()` }, { wait: 2600 }, { shot: '2-run-over' },
        tap('.ro-capital button'), { wait: 600 }, { shot: '3-cairn' },
      ];
    },
  },
  cityview: {
    describe: "the hangar's View city (--gpu): the dock with its button, then the full base from over the city, turned by the arrows, close in, far out, and the dock again after Esc",
    steps: ({ side }) => {
      const key = (code, type = 'keydown') => ({ call: `window.dispatchEvent(new KeyboardEvent('${type}', { code: '${code}' })) && 'ok'` });
      const hold = (code, ms) => [key(code), { wait: ms }, key(code, 'keyup'), { wait: 400 }];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 },
        { call: `starwake.showBase('full') && 'ok'` }, { shot: 'dock' },
        { click: '.dock-view' }, { wait: 4500 }, { shot: 'city' },
        ...hold('ArrowLeft', 1800), { shot: 'turned' },
        ...hold('ArrowLeft', 1800), { shot: 'turned-further' },
        ...hold('Equal', 2500), { shot: 'near' },
        ...hold('ArrowDown', 1500), { shot: 'near-low' },
        ...hold('Minus', 3000), { shot: 'far-low' },
        ...hold('ArrowUp', 2000), { shot: 'far-high' },
        key('Escape'), { wait: 600 },
        { call: `(() => document.body.dataset.mode === 'hangar' && document.activeElement?.classList.contains('dock-view') ? 'ok' : 'FAIL: ' + document.body.dataset.mode + ' ' + document.activeElement?.className)()` },
        { shot: 'back' },
      ];
    },
  },
  encounters: {
    describe: "the dock's Encounters tab on the Meridian's and the Bastion's previews, three ground defences', the three buildings' and the great walker's previews, and each navy's pilots page (its roster in the ships they fly, the first shown and then another, or for your own navy a note; --side bloom shows both rosters)",
    steps: ({ side }) => {
      const open = (id, page) => [
        { call: `(() => { const b = document.querySelector('.enc-page-tab[data-page="${page}"]'); if (!b) return 'FAIL: no page ${page}'; b.click(); const t = document.querySelector('.enc-tile[data-id="${id}"]'); if (!t) return 'FAIL: no tile ${id}'; t.click(); return 'ok'; })()` },
        { settle: 6 }, { wait: 4000 },
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
        { call: `(() => { for (const id of ['meridian', 'bastion', 'carrier', 'dreadnought', 'flak', 'battery', 'beamtower', 'tank', 'mast', 'silo', 'walkercore']) starwake.progress.defeated[id] = 1; return 'ok'; })()` },
        { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 },
        ...open('meridian', 'capital-ships'), { wait: SETTLE_CAPITAL }, { shot: 'meridian' },
        ...open('bastion', 'capital-ships'), { wait: SETTLE_CAPITAL }, { shot: 'bastion' },
        ...['flak', 'battery', 'beamtower', 'tank', 'mast', 'silo'].flatMap((id) => [...open(id, 'ground'), { shot: id }]),
        ...open('walkercore', 'ground'), { shot: 'walkercore' }, { wait: 9000 }, { shot: 'walkercore-fighting' },
        ...['compact', 'hegemony'].flatMap((navy) => [
          { call: `(() => { const b = document.querySelector('.enc-page-tab[data-page="${navy}-pilots"]'); if (!b) return 'FAIL: no pilots page'; b.click(); return document.querySelector('.enc-page :is(.enc-tile, .dock-note)') ? 'ok' : 'FAIL: an empty pilots page'; })()` },
          { settle: 6 }, { wait: 4000 }, { shot: `${navy}-pilots` },
          { call: `(() => { const t = document.querySelectorAll('.enc-page .enc-tile')[3]; if (t) t.click(); return 'ok'; })()` },
          { settle: 6 }, { wait: 4000 }, { shot: `${navy}-pilot` },
        ]),
      ];
    },
  },
  warmap: {
    describe: "the War tab's map for the four kinds of pilot, the Compact having gained 12 to stand at +18 (--size 390x844 for a phone)",
    steps: () => [
      { click: '#screen' }, { click: SIDE_CHOICE('compact') }, { wait: 600 },
      { call: `(() => { Object.assign(starwake.progress.war.campaign, { line: 18, runs: 4, path: [-4, 9, 6, 18] }); return 'ok'; })()` },
      ...['compact', 'hegemony', 'bloom', null].flatMap((side) => [
        { call: `(() => { starwake.progress.side = ${JSON.stringify(side)}; return 'ok'; })()` },
        { click: '.dock-tab[data-tab="shop"]' }, { click: '.dock-tab[data-tab="war"]' }, { wait: 700 }, { shot: side ?? 'none' },
      ]),
    ],
  },
  memory: {
    describe: "what pilots remember, in their dossier: the War tab's front page (a rival) and squadron page (one of yours)",
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
      { call: REMEMBERED },
      { click: '.dock-tab[data-tab="war"]' }, { wait: 600 },
      OPEN_DOSSIER(`.war-roster ~ .war-roster .war-pilot`, '#war-dossier'), { wait: 900 }, { shot: 'rival' },
      { click: '.war-page[data-page="squadron"]' }, { wait: 400 },
      OPEN_DOSSIER('.squad-pick', '#squad-detail'), { wait: 400 }, { shot: 'squadron' },
    ],
  },
  nemesis: {
    describe: "a score to settle and the nemesis: the War tab with them at the head of the rivals and their dossier, the hail, the names under the ships, the nemesis beaten a last time, the run-over screen's news, and the bars painted on each of your ships",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 9), theirs = side === 'compact' ? 'hegemony' : 'compact';
      const news = (callsign, what) => ({ id: callsign, side: theirs, name: 'Magnar Kolvane', callsign, what, title: 'the Closer' });
      const over = RUN_OVERS.record;
      const jump = (k) => ({ call: JUMP(k, JSON.stringify({ territory: fillTerritory('rival1', side, theirs), mix: { kind: 'squadron', role: 'attack', wing: 3 }, planet: false, twist: null, capital: null, battle: null }), `starwake.sim.wing.some((w) => w.mate)`) });
      const arrive = `(() => {
        const sim = starwake.sim, f = sim.player.flight, cast = starwake.run.war.pilots;
        ${CLEAR_FIELD}
        sim.phaseTimer = Infinity;
        const at = f.position.clone().set(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(260).add(f.position);
        const flight = [cast.find((p) => p.nemesis), cast.find((p) => p.owes && p.owes !== 'you'), cast.find((p) => !p.owes)];
        return flight.every(Boolean) && sim.spawnFlight(flight, at).length === 3 ? 'ok' : 'FAIL: not all of them are in the cast';
      })()`;
      const FALL = `(() => {
        const sim = starwake.sim, e = sim.enemies.find((x) => x.alive && x.pilot?.nemesis), p = e.flight.position;
        e.dmg.shield = 0;
        sim.projectiles.spawn({ pos: p.clone().setY(p.y + e.radius + 3), vel: p.clone().set(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6, source: sim.player.id });
        for (let i = 0; i < 40; i++) starwake.advance(1 / 60);
        return e.alive ? 'FAIL: missed' : 'ok';
      })()`;
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
        { call: NEMESIS(3) },
        { click: '.dock-tab[data-tab="war"]' }, { wait: 900 },
        { call: `(document.querySelector('.war-standing').scrollIntoView({ block: 'center' }), 'ok')` }, { wait: 300 }, { shot: 'war' },
        OPEN_DOSSIER('.war-roster ~ .war-roster .war-pilot', '#war-dossier'), { wait: 500 }, { shot: 'dossier' },
        ...launchFromDock(n), ...invincible, jump(n), QUIET(10),
        { call: arrive }, QUIET(0.5), { wait: 500 }, { shot: 'hail' },
        QUIET(6), { wait: 300 }, { shot: 'names' },
        { call: FALL }, { wait: 300 }, { shot: 'finished' },
        QUIET(11), { wait: 300 }, { shot: 'after' },
        { call: `starwake.showRunOver(${JSON.stringify({ ...over, war: { ...over.war, side, pilots: [news('CINDER', 'beaten'), ...over.war.pilots] } })}, { still: true }) ?? 'ok'` },
        { wait: 300 }, { shot: 'run-over' },
      ];
    },
  },
  bars: {
    describe: 'the bars on your hull, one a nemesis finished: each of your ships with six from the chase camera and from above, and one in the dock',
    steps: ({ side, sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 }, { call: BEATEN(6) },
      { click: '.dock-tab[data-tab="war"]' }, { click: '.dock-tab[data-tab="shop"]' }, { wait: 2500 }, { shot: 'dock' }, // drawn anew
      ...launchFromDock(sector), ...invincible,
      ...PLAYER_SHIPS.flatMap((id) => [
        { call: `(() => { starwake.run.ship = '${id}'; return starwake.jumpToSector(starwake.run.sector) && starwake.sim.player.plan.parts.filter((p) => p.material === 'bar').length === 6 ? 'ok' : 'FAIL: no bars'; })()` },
        QUIET(3), { wait: 200 }, { shot: `${id}-chase` },
        { call: `(() => { const sw = starwake, cam = sw.gfx.camera, f = sw.sim.player.flight, V = f.position.constructor;
          cam.position.copy(new V(-3.2, 5, 5).applyQuaternion(f.quaternion).add(f.position)); cam.up.set(0, 1, 0).applyQuaternion(f.quaternion); cam.lookAt(f.position); cam.updateMatrixWorld(); sw.view.redraw(); return 'ok'; })()` },
        { shot: `${id}-close` },
      ]),
    ],
  },
  chain: {
    describe: 'the penetration missile: its Loadout row, then one hit on a pack of gunboats, its arc running link by link and the marks it leaves (the last beyond reach)',
    steps: ({ side, sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
      { call: `(() => { starwake.progress.items.penetrator = 5; return 'ok'; })()` },
      { click: '.dock-tab[data-tab="loadout"]' }, { wait: 400 },
      { click: '[data-act="slot"][data-group="secondary"][data-index="0"]' }, { wait: 300 },
      { click: '[data-act="pick"][data-id="penetrator"]' }, { wait: 500 }, { shot: 'loadout' },
      ...launchFromDock(sector), ...invincible,
      { call: FIT_PENETRATOR },
      { call: CHAIN_PACK },
      { call: CHAIN_FRAMES(20) }, { shot: 'before' },
      { call: CHAIN_FIRE },
      { call: CHAIN_FRAMES(8) }, { shot: 'hit' },
      { call: CHAIN_FRAMES(8) }, { shot: 'chaining' },
      { call: CHAIN_FRAMES(14) }, { shot: 'chained' },
      { call: CHAIN_FRAMES(60) }, { shot: 'marks' },
    ],
  },
  nightjar: {
    describe: "the Nightjar's own cloak: its Shop sheet and its module slot in the Loadout (no cloak offered), then its mark under the boost bar while firing, holding fire, dark, striking and recharging",
    steps: ({ side, sector }) => [
      { click: '#screen' },
      { call: `(() => {
        const p = starwake.progress;
        p.fleet.nightjar = { tracks: { hull: 3, engines: 3, boost: 3, rate: 3, range: 3, damage: 3, baffles: 3 }, secondarySlots: 1, moduleSlots: 2 };
        Object.assign(p.items, { cloak: 2, repair: 2 });
        p.ship = 'nightjar';
        return 'the Nightjar';
      })()` },
      { click: SIDE_CHOICE(side) }, { wait: 600 },
      { click: '.dock-tab[data-tab="shop"]' }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 1500 }, { shot: 'shop' },
      { click: '.dock-tab[data-tab="loadout"]' }, { click: '[data-group="module"]' }, { wait: 1500 }, { shot: 'loadout' },
      ...launchFromDock(sector), ...invincible, { settle: 1 },
      { call: `(() => { const sim = starwake.sim; sim.killAllEnemies(); ${CLEAR_FIELD} sim.phaseTimer = Infinity; return sim.player.dark && !sim.player.modules.some((m) => m.id === 'cloak') ? 'ok' : 'FAIL: not on its own cloak'; })()` },
      { call: DARTS_AHEAD(220) },
      { call: HOLD_FOR(4, { fire: true }) }, { shot: 'firing' },
      { call: HOLD_FOR(1.2) }, { shot: 'holding' },
      { call: HOLD_FOR(8, {}) }, { call: `(() => { Object.assign(starwake.sim.player.dark, { quiet: 2, active: 0, strike: 0, cooldown: 0 }); return 'ready'; })()` },
      { call: HOLD_FOR(1.5) }, { call: `starwake.sim.player.cloaked ? 'dark' : 'FAIL: not dark'` }, { shot: 'dark' },
      { call: HOLD_FOR(0.6, { fire: true }) }, { shot: 'strike' },
      { call: HOLD_FOR(5) }, { shot: 'recharge' },
    ],
  },
  scatter: {
    describe: 'the scatter gun: its spray at ships 100, 250 and 400 off, the boost bar flashing as a close kill refills it, and its Loadout and Shop entries',
    steps: ({ side, sector }) => {
      const fit = `(() => {
        const p = starwake.progress;
        p.items.scatter = 5;
        p.loadouts ??= {};
        const l = p.loadouts[p.ship] ?? (p.loadouts[p.ship] = {});
        l.primary = { id: 'scatter', level: 5 };
        return 'ok';
      })()`;
      const aim = (ahead) => [
        { call: `(() => { const sim = starwake.sim; sim.killAllEnemies(); ${CLEAR_FIELD} sim.phaseTimer = Infinity; return 'ok'; })()` },
        QUIET(2), { call: GUNBOAT_AHEAD(ahead) }, { call: HOLD_FOR(1.2, { fire: true }) },
        { call: `(() => { starwake.input.fire = true; for (let i = 0; i < 6; i++) starwake.advance(1 / 60); starwake.input.fire = false; return 'ok'; })()` },
        { shot: `at-${ahead}` },
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 }, { call: fit },
        { click: '.dock-tab[data-tab="shop"]' }, { click: '.shop-cat[data-cat="weapons"]' }, { click: '.shop-pick[data-pick="item:scatter"]' }, { wait: 1500 }, { shot: 'shop' },
        { click: '.dock-tab[data-tab="loadout"]' }, { click: '.choice[data-group="primary"][data-id="scatter"]' }, { wait: 1500 }, { shot: 'loadout' },
        ...launchFromDock(sector),
        { call: `(() => { const l = starwake.run.loadouts[starwake.run.ship]; l.primary = { id: 'scatter', level: 5 }; starwake.jumpToSector(starwake.run.sector); return starwake.sim.player.primary.id === 'scatter' ? 'ok' : 'FAIL: primary ' + starwake.sim.player.primary.id; })()` },
        ...invincible, { settle: 1 },
        ...aim(100), ...aim(250), ...aim(400),
        { call: `(() => { const sim = starwake.sim; sim.killAllEnemies(); ${CLEAR_FIELD} const f = sim.player.flight; f.boost = sim.playerParams.boostMax * 0.1; return 'ok'; })()` },
        QUIET(0.2), { shot: 'boost-low' },
        { call: DARTS_AHEAD(90) },
        { call: `(() => {
          const sim = starwake.sim, f = sim.player.flight;
          for (const { e } of window.__held) { e.dmg.shield = 0; e.dmg.hull = 1; }
          f.boost = sim.playerParams.boostMax * 0.1;
          starwake.input.fire = true;
          for (let i = 0; i < 40 && f.boost < sim.playerParams.boostMax * 0.9; i++) {
            for (const { e, at } of window.__held) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); }
            f.position.copy(window.__you.at); f.quaternion.copy(window.__you.facing); f.velocity.set(0, 0, 0);
            starwake.advance(1 / 60);
          }
          starwake.input.fire = false;
          return f.boost > sim.playerParams.boostMax * 0.9 ? 'refilled' : 'FAIL: boost ' + f.boost;
        })()` },
        { call: `(() => { const a = document.querySelector('.vital.boost i').getAnimations(); if (!a.length) return 'FAIL: no cue'; for (const x of a) { x.pause(); x.currentTime = 40; } return 'cue held'; })()` },
        { shot: 'refill' },
      ];
    },
  },
  flight: {
    describe: 'a run started, invincible, in space',
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, { settle: 2 }, { shot: 'flight' }],
  },
  reaver: {
    describe: "a Reaver beside a gunboat, a frigate and your ship at one distance, bare and with four plates, and its Encounters preview",
    steps: ({ side, sector }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
      { call: `(() => { starwake.progress.defeated.reaver = 1; return 'ok'; })()` },
      { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 },
      { click: '.enc-page-tab[data-page="rogue"]' }, { click: '.enc-tile[data-id="reaver"]' },
      { wait: 6000 }, { shot: 'preview' },
      ...launchFromDock(sector), ...invincible,
      { call: SIZE_ROW(150) }, { shot: 'row' },
      { call: SIZE_ROW(150, 4) }, { shot: 'row-plated' },
    ],
  },
  arc: {
    describe: "the Arc caster: your bolt on one dart, leaping through five, a wingman's and an enemy's arcs, in dark space and over bright ice",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...ARC_SHOTS('dark'), ...ARC_SHOTS('bright', [...SURFACE('ice'), CALM, { settle: 3 }])],
  },
  beam: {
    describe: 'the Beam carbine: cold, warming, warm, draining, sweeping to a second ship, on a hull, a shield, a mirror plate, a rock and nothing, in dark space and over bright ice, at High and Low',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      ...['high', 'low'].flatMap((quality) => BEAM_SHOTS('dark', quality)),
      ...['high', 'low'].flatMap((quality) => BEAM_SHOTS('bright', quality, [...SURFACE('ice'), CALM, { settle: 3 }], { rock: false, pitch: 0.12 })),
    ],
  },
  ricochet: {
    describe: "the Ricochet gun: your slug, its glance off a ship into another, off a rock and off the ground, a wingman's and an enemy's, held fire, in dark space and over bright ice",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...RICO_SHOTS('dark'),
      { call: RICO_SECTOR('belt') }, { settle: 3 }, { call: RICO_BANK(RICO_ROCK) }, { call: RICO_UNTIL({ after: 3 }) }, { shot: 'dark-6-rock' },
      ...RICO_SHOTS('bright', [...SURFACE('ice'), CALM, { settle: 3 }]),
      { call: RICO_BANK(RICO_GROUND, { back: 170, up: 60, out: 110, aside: 120 }) }, { call: RICO_UNTIL({ fire: false, after: 6 }) }, { shot: 'bright-6-ground' },
    ],
  },
  needle: {
    describe: 'the Needle gun firing at three darts ahead, then a flak shell bursting among them (level 5 each)',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: FIT_NEEDLE },
      { settle: 1 },
      { call: DARTS_AHEAD(160) },
      { call: HOLD_FOR(2) },
      { call: HOLD_FOR(0.5, { fire: true }) },
      { shot: 'darts' },
      { call: HOLD_FOR(1.5) },
      { call: HOLD_FOR(0.62, { secondary: true }) },
      { call: `'flak charges ' + starwake.sim.player.secondaries[0].charges` },
      { shot: 'flak' },
    ],
  },
  boss: {
    describe: 'waves skipped until the sector boss has arrived',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: BOSS_IN },
      { shot: 'boss' },
    ],
  },
  carrier: {
    describe: 'the carrier on its course: on a leg, the same leg 4 s on from where you were looking, turning, its guns and its hatches close up, a shut bay pointed at, its guns blown off at its first mark, launching, its flak ring ahead of you and its burst, its side flares, and its last stand',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: JUMP(sector, JSON.stringify({ boss: 'carrier', planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === 'carrier'`) },
      { call: BOSS_IN }, { settle: 3 },
      { call: PARADE({ until: MID_LEG }) }, { shot: 'leg' },
      { call: PARADE({ how: 'stare', more: 4 }) }, { shot: 'leg-4s-on' },
      { call: PARADE({ until: '!ai.course.run && ai.course.age > 1.5' }) }, { shot: 'turn' },
      { call: PARADE({ until: SIDE_ON, more: 0.5, off: 130, high: 0.7 }) }, { shot: 'guns' },
      { call: PARADE({ until: SIDE_ON, more: 0.5, off: 130, high: -0.8 }) }, { shot: 'hatches' },
      { call: POINT_AT(`sim.boss.parts.find((e) => e.role === 'hangar')`, 'part.mount.up.clone().add(new V(0, 0.6, 0)).multiplyScalar(110)') }, { shot: 'shut' },
      { call: PARADE({ first: TO_MARK(BOSS_PHASES.carrier[1].at), until: 'boss.phase === 2', more: 0.7, off: 200, high: 0.5 }) }, { shot: 'guns-gone' },
      { call: PARADE({ until: 'boss.fighters >= 2', more: 1.1, off: 260, fighters: true }) }, { shot: 'launch' },
      { call: PARADE({ until: 'ai.flak > (ai.was ?? 9) || (ai.was = ai.flak, false)', more: 0.4, off: 300, how: 'fly', flak: true }) }, { shot: 'flak-ring' },
      { call: PARADE({ more: 0.55, off: 300, how: 'fly', flak: true }) }, { shot: 'flak-burst' },
      { call: PARADE({ until: `(() => { let n = 0; sim.flares.forEachAlive((x) => { if (x.from === boss) n++; }); return n > 0; })()`, more: 0.6, off: 200 }) }, { shot: 'side-flares' },
      { call: PARADE({ first: TO_MARK(BOSS_PHASES.carrier[2].at), until: 'ai.stood', more: 1.3, off: 300, fighters: true }) }, { shot: 'last-stand' },
    ],
  },
  dreadnought: {
    describe: 'the dreadnought from its side, its bow and over its stern, then its fight: a broadside told and fired, its racks bared and firing, its bow falling away, its beam charging and sweeping, and the way it breaks up',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector),
      { call: JUMP(sector, JSON.stringify({ boss: 'dreadnought', planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === 'dreadnought'`) },
      { call: BOSS_IN }, ...invincible, { settle: 3 }, // after the jump: its sector's sim starts you mortal
      { call: BESIDE({ from: [1, 0.16, 0], quiet: true }) }, { shot: 'side' },
      { call: BESIDE({ from: [0.55, 0.25, -1], quiet: true }) }, { shot: 'bow' },
      { call: BESIDE({ from: [-0.6, 0.6, 0.9], quiet: true }) }, { shot: 'stern' },
      { call: BESIDE({ from: [1, 0.1, -0.25], off: 330, until: 'broad.from < sim.time + 0.4', more: 0.1 }) }, { shot: 'broadside-told' },
      { call: BESIDE({ from: [1, 0.1, -0.25], off: 330, until: 'broad.from < sim.time - 0.6', more: 0.1 }) }, { shot: 'broadside' },
      ...[1000, 1400].flatMap((off) => [{ call: BESIDE({ from: [1, 0.1, -0.25], off, until: 'broad.from < sim.time + 0.4', more: 0.1 }) }, { shot: `broadside-told-${off}` }]),
      { call: BESIDE({ from: [0.9, 0.5, 0.1], off: 330, first: TO_MARK(BOSS_PHASES.dreadnought[1].at), until: 'boss.phase === 2', more: 0.3 }) }, { shot: 'slabs-fall' },
      { call: BESIDE({ from: [0.7, 0.75, 0.2], off: 270, first: `sim.boss.ai.salvo = 2.5`, until: 'sim.ordnance.activeCount >= 3', more: 0.35 }) }, { shot: 'racks' },
      { call: BESIDE({ from: [0.6, 0.35, -1], off: 360, first: `boss.dmg.staying.seal = 0; ${TO_MARK(BOSS_PHASES.dreadnought[2].at)}`, until: 'boss.phase === 3', more: 1.2 }) }, { shot: 'bow-falls' },
      { call: BESIDE({ from: [0.12, 0.08, -1], off: 420, until: `ai.beam.mode === 'charge' && ai.beam.charge > 0.8`, more: 0.1 }) }, { shot: 'beam-charge' },
      { call: BESIDE({ from: [0.5, 0.2, -1], off: 420, until: `ai.beam.mode === 'sweep' && ai.beam.sweep > 0.4`, more: 0.1 }) }, { shot: 'beam' },
      { call: BESIDE({ from: [1, 0.25, -0.2], first: `boss.dmg.staying.seal = 0; ${TO_MARK(0)}`, until: '!boss.alive', more: 1.7 }) }, { shot: 'dying' },
      { call: BESIDE({ from: [1, 0.25, -0.2], more: 6 }) }, { shot: 'broken' },
    ],
  },
  arsenal: {
    describe: 'the arsenal beside a carrier for size, from its side, its bow and over its stern, its turrets firing, a wave out of its launch doors, a full frame blown, hurt, and the way it breaks in two',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector),
      { call: JUMP(sector, JSON.stringify({ boss: 'arsenal', planet: false, twist: null, capital: null, battle: null, sectorSeed: SKIES.red }), `starwake.run.boss === 'arsenal'`) },
      { call: BOSS_IN }, ...invincible, { settle: 3 },
      { call: BESIDE({ from: [1, 0.16, 0], more: 5, quiet: true }) }, { shot: 'side' },
      { call: BESIDE({ from: [0.55, 0.25, -1], quiet: true }) }, { shot: 'bow' },
      { call: BESIDE({ from: [0, 0.06, -1], off: 330, quiet: true }) }, { shot: 'front' },
      { call: BESIDE({ from: [-0.6, 0.6, 0.9], quiet: true }) }, { shot: 'stern' },
      { call: BESIDE({ from: [0.8, -0.3, -0.5], off: 330, until: 'sim.projectiles.activeCount > 1', more: 0.8 }) }, { shot: 'turrets' },
      { call: BESIDE({ from: [1, 0.2, -0.35], off: 330, until: WAVE(5), more: 0.5 }) }, { shot: 'wave' },
      { call: BESIDE({ from: [1, 0.3, 0.2], off: 420, until: WAVE(8), more: 1.6 }) }, { shot: 'trails' },
      { call: BESIDE({ from: [1, 0.2, -0.1], off: 250, first: ARSENAL_BLOW, more: 0.8 }) }, { shot: 'blown' },
      { call: BESIDE({ from: [1, 0.25, -0.5], off: 330, quiet: true, first: ARSENAL_HURT, more: 7 }) }, { shot: 'hurt' },
      { call: BESIDE({ from: [1, 0.25, -0.2], first: `boss.dmg.staying.seal = 0; ${TO_MARK(0)}`, until: '!boss.alive', more: 1.7 }) }, { shot: 'dying' },
      { call: BESIDE({ from: [1, 0.25, -0.2], more: 6 }) }, { shot: 'broken' },
    ],
  },
  arsenalline: {
    describe: 'the arsenal and the carrier abreast, side on: their sizes beside each other',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: JUMP(sector, JSON.stringify({ boss: 'arsenal', planet: false, twist: null, capital: null, battle: null, sectorSeed: SKIES.red }), `starwake.run.boss === 'arsenal'`) },
      { call: BOSS_IN }, { settle: 3 },
      { call: ABREAST(420, [['carrier', -1.7]]) }, { shot: 'abreast' },
    ],
  },
  'last-boss': {
    describe: 'the Gate, the last boss, as its design is drawn (--gpu): its five stages, whole, from the side, behind and close by, far off, its gaps closing, a change half way, its dead ring, and its great fires',
    sheet: { columns: 5, kb: 900 },
    steps: ({ side, sector }) => {
      const far = [1.12, 1.24, 1.42, 1.85, 0.84], off = (k) => [380 * k, 400 * k, 1800 * k], see = (name, eye, options) => [{ call: LAST_BOSS_FROM(eye, options) }, { shot: name }];
      const stage = (n) => ({ call: LAST_BOSS(n) }), fire = (kind, t) => ({ then: `boss.ai.fire.length = 0; sim.lightGate('${kind}', ${t})`, on: 0.03 });
      return [
        ...launchRun(side, sector),
        stage(1), ...see('1-asleep', off(far[0])),
        stage(2), ...see('2-awake', off(far[1])),
        ...see('2-whole', [540, 480, 1580], { look: [-20, -10, 0], fov: 56 }), ...see('2-side', [1180, 510, 1030], { look: [40, 10, 0], fov: 57, spin: 0.7 }), ...see('2-behind', [480, 320, 1450], { fov: 52, yaw: 0, spin: 0.35 }),
        ...see('2-near', [330, 200, 420], { look: [250, 200, 0], fov: 60 }), ...see('2-guns', [120, 140, 260], { of: 'gategun 0', fov: 60 }), ...see('2-guns-compact', [120, 80, 260], { of: 'gategun 2', fov: 60 }), ...see('2-in-the-door', [0, 0, 330], { look: [0, 0, 0], fov: 60 }), ...see('2-far', [1300, 1300, 6000], { fov: 22 }),
...see('2-gaps', [540, 480, 1580], { then: LAST_BOSS_LOSES('gatehorn 1', 'gatehorn 3', 'gatepetal 0', 'gategun 0'), on: 2 }), // new growth closing over what was shot off
        ...[0.05, 0.5, 0.95].flatMap((shut) => see(`2-gap-${100 * shut}`, [520, 160, 60], { of: "gatehorn 1", fov: 60, then: `boss.ai.gaps.forEach((g) => { if (g.state === 'gap') g.shut = ${shut}; })` })),
        stage(3), ...see('3-unfolded', off(far[2])),
        ...see('wall', [190, 120, 900], { ...fire('wall', 2.35), fov: 70 }), ...see('slot', [0, 0, 1300], { ...fire('slot', 3.2), fov: 70 }), ...see('hollow', [20, 20, 1250], { ...fire('hollow', 2.6), fov: 70 }), ...see('filled', [380, 90, 900], { ...fire('filled', 3.4), look: [0, 40, 200], fov: 70 }),
        stage(4), ...see('4-broken', off(far[3])),
        stage(5), ...see('5-heart', off(far[4]), { spin: 0.2 }),
      ];
    },
  },
  gateattacks: {
    describe: 'each of the Gate\'s first seven attacks as you fly on and watch it from your own ship (--gpu): its sign, and its fire',
    sheet: { columns: 4, kb: 900 },
    steps: ({ side, sector }) => {
      /** Its attack `what` (\`form\`: of the barrel) in \`stage\`, flown on till its fire is \`t\` seconds on; you hang about where you are, turned to it. */
      const until = (stage, what, form, t, start) => ({ call: `(() => {
        const sw = starwake, sim = sw.sim, f = sim.player.flight, M = sw.gfx.camera.matrix.constructor, up = f.position.clone().set(0, 1, 0);
        sim.invincible = true;
        if (${start}) {
          sim.waveIndex = sim.waveTotal;
          for (const rock of sim.asteroids) rock.pos.y -= 9000;
          for (const e of sim.enemies) e.alive = false;
          const ahead = f.position.clone().set(0, 0, '${what}' === 'door' ? -1700 : -1100).applyQuaternion(f.quaternion).add(f.position);
          const boss = sim.spawnBoss(ahead, 'greatgate');
          for (const e of [boss, ...boss.parts]) e.arrival = 0;
          if (${stage} > 1) sim.wearGate(${stage}, true);
          boss.flight.velocity.set(0, 0, 0);
          boss.flight.quaternion.setFromRotationMatrix(new M().lookAt(boss.flight.position, f.position, up));
          Object.assign(boss.ai, { next: '${what}', filled: '${form}' === 'filled', rest: 0 });
        }
        const boss = sim.boss, ai = boss.ai;
        for (const g of ai.guns) g.t = 9;
        for (let k = 0; k < 1200; k++) {
          const fire = ai.fire.find((x) => x.of === '${what}');
          if (fire && fire.t >= ${t}) return 'ok';
          if (!ai.act && !fire) { ai.next = '${what}'; ai.rest = 0; }
          if (ai.act) ai.act.chains = false;
          f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, boss.flight.position, up));
          sw.aim.reset(f.quaternion);
          sw.advance(fire ? 1 / 20 : 0.15);
        }
        return 'FAIL: no ${what}: ' + JSON.stringify([ai.act?.what, ai.act?.mode, ai.act?.t]);
      })()` });
      const each = [[1, 'wall', '', 1.4, 2.7], [1, 'pinwheel', '', 1.2, 3.6], [1, 'lid', '', 1, 4.4], [2, 'barrel', 'hollow', 1.5, 3.2], [2, 'barrel', 'filled', 3.6, 5], [2, 'door', '', 1.4, 3.6], [2, 'oldwar', '', 1, 2.6], [2, 'slot', '', 0.9, 3]];
      return [
        ...launchRun(side, sector), ...invincible,
        ...each.flatMap(([stage, what, form, sign, does]) => [{ call: JUMP(6, JSON.stringify({ boss: null, planet: false, twist: null, capital: null, battle: null, sectorSeed: 6562, mix: { kind: 'solo', wing: 0 } }), 'true') }, until(stage, what, form, sign, true), { shot: `${form || what}-sign` }, until(stage, what, form, does, false), { shot: `${form || what}-fire` }]),
      ];
    },
  },
  devilfish: {
    describe: 'the Devilfish held still: from in front, a quarter, behind, above and below, near and far, its horns apart, its tail up over it, turning, its parts shot off, and wheeling over a pilot who sits',
    steps: ({ side, sector }) => {
      const body = (state) => `Object.assign(boss.ai.body, ${JSON.stringify(state)}); Object.assign(boss.ai.want, ${JSON.stringify(state)})`;
      const view = (name, options) => [{ call: POSE({ off: 380, ...options }) }, { shot: name }];
      return [
        ...launchRun(side, sector),
        { call: JUMP(Math.max(4, sector), JSON.stringify({ boss: 'devilfish', planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === 'devilfish'`) },
        ...invincible,
        { call: BOSS_IN }, { settle: 2 },
        ...view('front', { from: [0.2, 0.25, -1] }),
        ...view('quarter', { from: [0.75, 0.4, -0.65] }),
        ...view('behind', { from: [0.4, 0.35, 1] }),
        ...view('above', { from: [0.1, 1, 0.1], off: 470 }),
        ...view('below', { from: [0.3, -0.9, -0.3] }),
        ...view('near', { from: [0.6, 0.35, -0.8], off: 200 }),
        ...view('horns-apart', { from: [0.3, 0.4, -1], set: body({ open: 1 }) }),
        ...view('tail-up', { from: [0.55, 0.35, -0.8], set: body({ open: 0, cock: 1 }) }),
        ...view('turning', { from: [0.3, 0.6, 1], set: body({ cock: 0, bend: 1, lift: 0.6, sway: -1 }) }),
        { call: POSE({ off: 380, from: [-0.5, 0.5, -0.8], set: body({ bend: 0, lift: 0, sway: 0 }) }) },
        ...view('parts-gone', { from: [-0.5, 0.5, -0.8], set: LOSE("(p) => p.mount.joint !== 'horn left' && p.mount.joint !== 'wing left'") }),
      ];
    },
  },
  devilfishattacks: {
    describe: 'each of the Devilfish\'s ten attacks as you sit and watch it from your own ship: its warning, and the attack',
    steps: ({ side, sector }) => {
      /** Its attack `what`, flown on till it is `t` seconds into `mode`; you turn to face it, but have it leave you behind for its tail's. */
      const until = (what, mode, t, start) => ({ call: `(() => {
        const sw = starwake, sim = sw.sim, boss = sim.boss, f = sim.player.flight, ai = boss.ai, M = sw.gfx.camera.matrix.constructor;
        const up = f.position.clone().set(0, 1, 0), way = f.position.clone();
        if (${start}) {
          boss.phase = 3; ai.wrapped = true; ai.act = null; ai.noose = null; ai.caught = null; ai.last = []; ai.used = {}; ai.next = '${what}'; ai.rest = 0; ai.seeks = 1e9; ai.salvo = null;
          sim.projectiles.forEachActive((b) => { b.life = 0; });
          f.velocity.set(0, 0, 0);
          if ('${what}' === 'lance') { ai.next = null; ai.rest = 1e9; way.set(0, 0, -1).applyQuaternion(boss.flight.quaternion).multiplyScalar(-260); f.position.copy(boss.flight.position).add(way); }
        }
        for (let k = 0; k < 240; k++) { // few frames drawn: a software GPU falls behind
          const act = [ai.over, ai.act].find((a) => a?.what === '${what}') ?? ai.act; // (its last shots go as the next begins)
          if (act?.what === '${what}' && act.mode === '${mode}' && act.t >= ${t}) return 'ok';
          if ('${what}' === 'lance' && !act) { f.position.copy(way.set(0, 0, 1).applyQuaternion(boss.flight.quaternion).multiplyScalar(260).add(boss.flight.position)); }
          else ai.last = ['lance', 'ripple', 'whip', 'cross', 'shears'].filter((w) => w !== '${what}'); // none of its short ones on the way
          if ('${what}' !== 'lance' && ${start} && (!act || (act.what !== '${what}' && act.mode === 'set'))) { ai.act = null; ai.next = '${what}'; ai.rest = 0; } // (it gave up getting there)
          const breaching = '${what}' === 'breach' || '${what}' === 'noose';
          if (!breaching) f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, boss.flight.position, up));
          sw.aim.reset(f.quaternion);
          sw.advance(act?.what === '${what}' && act.mode !== 'set' ? 1 / 15 : 0.2);
        }
        return 'FAIL: no ${what}: ' + JSON.stringify([ai.act?.what, ai.act?.mode, ai.act?.t]);
      })()` });
      const each = [['ripple', 0.75, 0.45], ['drill', 0.9, 1.6], ['horns', 1.1, 0.2], ['lance', 1.3, 0.15], ['whip', 1.0, 1.1], ['cross', 0.7, 1.3], ['breach', 1.4, 1.0], ['noose', 0.9, 2.2], ['shears', 0.8, 0.8], ['wrap', 2.2, 1.5]];
      return [
        ...launchRun(side, sector),
        { call: JUMP(Math.max(4, sector), JSON.stringify({ boss: 'devilfish', planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === 'devilfish'`) },
        ...invincible,
        { call: BOSS_IN }, { settle: 2 },
        ...each.flatMap(([what, tell, does]) => [until(what, 'tell', tell, true), { shot: `${what}-1-warning` }, until(what, 'do', does, false), { shot: `${what}-2` }, ...(what === 'horns' ? [until(what, 'do', 0.4, false), { shot: 'horns-3' }] : [])]),
        // Its hold: the web from inside its horns, with your nose to it and away from it.
        until('horns', 'tell', 0.5, true), { call: `(() => { const sw = starwake, { ai } = sw.sim.boss; ai.act.holds = true; for (let k = 0; k < 60 && !ai.caught; k++) sw.advance(1 / 15); sw.advance(0.4); return ai.caught ? 'ok' : 'FAIL: it holds nobody'; })()` }, { shot: 'held-to-it' },
        { call: `(() => { const sw = starwake, f = sw.sim.player.flight; f.quaternion.copy(sw.sim.boss.flight.quaternion); sw.aim.reset(f.quaternion); sw.advance(0.3); return sw.sim.boss.ai.caught ? 'ok' : 'FAIL: let go'; })()` }, { shot: 'held-from-it' },
        { call: `(() => { const { ai } = starwake.sim.boss; ai.act = null; ai.noose = null; ai.rest = 1e9; ai.seeks = 0; for (let k = 0; k < 60 && !ai.salvo; k++) starwake.advance(0.1); for (let k = 0; k < 14; k++) starwake.advance(0.1); return 'ok'; })()` }, { shot: 'missiles' },
      ];
    },
  },
  ovarch: {
    describe: 'the ovarch held still: at its fighting distance from in front, a quarter, a flank, behind, above and below, near and far, telling its birth and its lob, in its last phase, its glands close up, two of them shot out, and on Low',
    steps: (ctx) => {
      const off = BOSS_PHASES.ovarch[0].range;
      const view = (name, options) => [{ call: POSE({ off, ...options }) }, { shot: name }];
      const bare = `${LOSE("(p) => p.role === 'plate'")}; boss.phase = 3`;
      return [
        ...OVARCH_IN(ctx),
        ...view('front', { from: [0.2, 0.2, -1], set: 'boss.ai.brood = 9; boss.ai.next = 9' }),
        ...view('quarter', { from: [0.75, 0.35, -0.65] }),
        ...view('flank', { from: [1, 0.1, 0] }),
        ...view('behind', { from: [0.4, 0.3, 1] }),
        ...view('above', { from: [0.25, 1, 0.15] }),
        ...view('below', { from: [0.5, -0.8, 0.2] }),
        ...view('near', { from: [0.75, 0.3, -0.5], off: off * 0.55 }),
        ...view('far', { from: [0.75, 0.3, -0.5], off: 600 }),
        QUALITY('low'),
        ...view('low-quarter', { from: [0.75, 0.35, -0.65] }),
        ...view('low-flank', { from: [1, 0.1, 0] }),
        QUALITY('high'),
        ...view('birth', { from: [0.8, 0.2, 0.6], set: 'boss.ai.brood = 0.15' }),
        ...view('last-phase', { from: [0.75, 0.35, -0.45], set: `boss.ai.next = 9; ${bare}` }),
        ...view('glands', { from: [0.8, 0.55, -0.2], off: off * 0.5 }),
        ...view('gland-gone', { from: [0.8, 0.55, -0.2], off: off * 0.5, set: LOSE_GLANDS([0, 2]) }),
      ];
    },
  },
  ovarchburst: {
    describe: "the ovarch's attacks: its sacs standing out for a burst (whole, and with a gland dead), the wall on its way and as it reaches you, the gap from the open side, the marks on its covered glands, and its acid: each shape's rings and globs on their way, and its jets",
    steps: (ctx) => {
      const off = BOSS_PHASES.ovarch[0].range;
      const view = (name, options) => [{ call: POSE({ off, ...options }) }, { shot: name }];
      const calm = 'const d = sim.player.dmg; d.hull = d.hullMax; d.shield = d.shieldMax; sim.player.acid = 0; boss.ai.brood = 9; boss.ai.next = 9; boss.ai.volley = null; boss.ai.wave = null';
      const front = [0.15, 0.2, -1], sac = 'const c = at.clone().add(new V(...boss.plan.sac))';
      const wall = (r) => `${calm}; boss.ai.burst = Infinity; ${sac}; boss.ai.wave = { r: ${r} - 147, center: c, frame: boss.flight.quaternion.clone().identity(), done: true, struck: false, met: new Set() }`;
      const dead = LOSE_GLANDS([0]);
      const spit = (name, shape, aimed, seconds) => [{ call: POSE({ off, from: front, set: `${calm}; boss.ai.burst = Infinity; boss.phase = 3` }) }, { call: SPIT(shape, aimed, seconds) }, { shot: name }];
      return [
        ...OVARCH_IN(ctx),
        ...view('gland-marks', { from: front, set: `${calm}; boss.ai.burst = Infinity` }),
        ...view('tell-early', { from: front, set: `${calm}; boss.ai.burst = 1.5` }),
        ...view('tell-late', { from: front, set: `${calm}; boss.ai.burst = 0.15` }),
        ...view('tell-side', { from: [1, 0.25, 0.1], off: 200, set: `${calm}; boss.ai.burst = 0.15` }),
        ...view('wall-coming', { from: front, set: wall(190) }),
        ...view('wall-reaching', { from: front, set: wall(off - 6) }),
        ...view('wall-past', { from: front, set: wall(off + 70) }),
        ...view('tell-gap', { from: front, set: `${calm}; ${dead}; boss.ai.burst = 0.3` }),
        ...view('wall-gap', { from: front, set: `${wall(200)}` }),
        ...view('wall-gap-side', { from: [1, 0.35, -0.6], off: 520, set: wall(230) }),
        ...spit('maw-lit', 'fan', 1, 0.3),
        ...spit('fan', 'fan', 0.3, 1.2),
        ...spit('string', 'string', 1.75, 2.1),
        ...spit('ring', 'ring', 0.3, 1.2),
        ...spit('curtain', 'curtain', 0.3, 1.2),
        ...spit('jets-holding', 'jets', 1.1, 1.35),
        ...spit('jets-burning', 'jets', 1.1, 1.75),
      ];
    },
  },
  ovarchline: {
    describe: 'the carrier, the ovarch and the dreadnought abreast, side on, at the fighting distance and farther off: their sizes beside each other',
    steps: (ctx) => [...OVARCH_IN(ctx), { call: ABREAST(330, [['carrier', -1], ['dreadnought', 1]]) }, { shot: 'abreast' }],
  },
  braced: {
    describe: 'a carrier and an ovarch (sector 8 up): as built, hardened under heavy fire, sealing at a phase mark, sealed, and cooled',
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...['carrier', 'ovarch'].flatMap((boss) => BRACED(Math.max(8, sector), boss, BOSS_PHASES[boss][1].at))],
  },
  targeting: {
    describe: 'what the target bracket says: a capital\'s turret (--side hegemony: a Meridian\'s, shielded; compact: a Bastion\'s, which has no shield), the part that opens a section, one behind the hull, a shut rack of a dreadnought, and a city target under its dome',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      ...ENEMY_CAPITAL(side),
      { call: CLEAR_FIELD.replace('for', '(() => { const sim = starwake.sim; for') + " return 'ok'; })()" },
      { call: POINT_AT(PART('pdturret', 1, 0, 0), 'part.mount.up.clone().multiplyScalar(90)') }, { shot: side === 'compact' ? 'turret' : 'shielded' },
      // What opens a section: a Meridian's shield emitter, a Bastion's terrace battery.
      { call: POINT_AT(side === 'compact' ? PART('terracegun', 0, 1, 0) : PART('emitter', 1, 0, 0), 'part.mount.up.clone().multiplyScalar(200)') }, { shot: 'open' },
      { call: `(() => { const cap = starwake.sim.capitals[0], keep = ${PART('pdturret', 0, -1, 0).replace('sim.', 'starwake.sim.')}; for (const p of cap.parts) if (p !== keep) p.alive = false; return 'ok'; })()` },
      { call: POINT_AT(PART('pdturret', 0, -1, 0), 'new V(0, 220, 0)') }, { shot: 'behind' },
      { call: JUMP(9, JSON.stringify({ boss: 'dreadnought', planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === 'dreadnought'`) },
      { call: BOSS_IN },
      { call: POINT_AT(`sim.boss.parts.find((e) => e.alive && e.role === 'rack')`, 'new V(120, 160, 0)') }, { shot: 'dreadnought' },
      ...SURFACE('city', 'sim.domes.length > 0'),
      { settle: 1 },
      { call: POINT_AT(`sim.enemies.find((e) => e.alive && e.grounded && sim.domes.some((d) => d.up && d.center.distanceTo(e.flight.position) < d.radius))`, 'new V(150, 110, 100)') }, { shot: 'domed' },
    ],
  },
  meridian: {
    describe: "an enemy Meridian with its parts, seen from attack range (300, 450 and 600 off its starboard flank, 300 off its port and its stern)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...capitalShots('meridian')],
  },
  bastion: {
    describe: "an enemy Bastion with its parts, seen from attack range (300, 450 and 600 off its starboard flank, 300 off its port and its stern)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...capitalShots('bastion')],
  },
  'raid-steps': {
    describe: "a capital raid's fore section at each step (shield or batteries, fire control, bay, fallen), 150 and 450 off, the HUD on (--side compact: the Bastion, hegemony: the Meridian)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...RAID(side), ...RAID_STEPS],
  },
  'raid-scramble': {
    describe: "a capital raid's first alarm seen from off its bay (flare, launch, fighters out), then its fire-control node 55, 130 and 420 off (--side compact: the Bastion, hegemony: the Meridian)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...RAID(side), ...SCRAMBLE_SHOTS],
  },
  'capital-burning': {
    describe: "a raided capital with its fore section fallen, 500, 800 and 1,300 off in light and in shade and close at its breaches, then falling with its escape pods out, and burning at Low (--side compact: the Bastion, hegemony: the Meridian)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...RAID(side), ...BURNING_SHOTS, QUALITY('low'), ...RAID(side), ...BURNING_LOW],
  },
  'raid-look': {
    describe: "a raided capital with a fallen, an opened and a shut section, 500 off both flanks and nearer, then shots turned away (--side compact: the Bastion, hegemony: the Meridian)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...RAID(side), ...LOOK_SHOTS],
  },
  'battle-finisher': {
    describe: "a fleet battle's finisher taken, from its core exposed to the break-up (--sector 8, or later; --side compact: the Bastion's forge, hegemony: the Talon's shell run), the HUD on",
    steps: BATTLE_FINISHER,
  },
  'raid-finisher': {
    describe: "a capital raid's finisher from opening to the break-up (--side compact: the Bastion's forge, hegemony: the Talon's shell run), the HUD on",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...RAID(side), { call: FINISHER_OPEN }, ...FINISHER_SHOTS(side === 'compact' ? 'bastion' : 'meridian')],
  },
  'raid-jump': {
    describe: "a capital raid's finisher missed: the capital jumping away (--side as raid-finisher)",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...RAID(side), { call: FINISHER_OPEN },
      { call: ABOARD_AT([700, 300, -500], [0, 0, 0], 3) }, { shot: '1-counting' },
      { call: ABOARD_AT([700, 300, -500], [0, 0, 0], 0.6, 'sim.finisher.jump = 0.05;') }, { shot: '2-jumping' },
      { call: ABOARD_AT([700, 300, -500], [0, 0, 0], 2) }, { shot: '3-gone' },
    ],
  },
  'capital-rest': {
    describe: "your own capital (--side compact: the Meridian, hegemony: the Bastion) at rest, no enemy near: 600, 220 and 55 off its lit flank and 450 off its shaded one",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...OWN_CAPITAL(side), ...STATE_SHOTS('rest', MINE, 'sim.killAllEnemies();')],
  },
  'capital-improved': {
    describe: "your own capital in flight plain, improved once and improved twice in each part (--side compact: the Meridian, hegemony: the Bastion): 600, 220 and 55 off its lit flank, 450 off its shaded one, and close by its engines",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      ...[['plain', {}], ['once', { bays: 1, defences: 1, engines: 1, decks: 1 }], ['all', { bays: 2, defences: 2, engines: 2, decks: 2 }]].flatMap(([name, levels]) => [
        { call: `(starwake.run.home.levels = ${JSON.stringify(levels)}, 'ok')` }, ...OWN_CAPITAL(side), { settle: 2 }, { wait: 4000 }, ...STATE_SHOTS(name, MINE, 'sim.killAllEnemies();'),
        { call: CAPITAL_LOOK_AT(MINE, 130, 'lit', 370, 'sim.killAllEnemies();') }, { shot: `${name}-engines` },
      ]),
    ],
  },
  'old-capital': {
    describe: "the rival's capital in a raid (--side compact: the Bastion, hegemony: the Meridian): one nobody improved, your old ship with all you bought for it, and a ship scarred in all four parts, each 600, 220 and 55 off its lit flank and 450 off its shaded one, then from above its bow",
    steps: ({ side, sector }) => {
      const other = side === 'compact' ? 'hegemony' : 'compact', ships = { [other]: { levels: { bays: 3, defences: 3, engines: 3, decks: 3 }, own: OWN_UPGRADES[other] } };
      const at = (name, eye, to) => [{ call: LOOK_FROM(eye, to, THEIRS, CLEAR_FIELD) }, { shot: name }];
      return [
        ...launchRun(side, sector), ...invincible,
        ...[['plain', { ships: {}, scars: null }], ['old', { ships, scars: null }], ['scarred', { ships: {}, scars: { side: other, broken: ['bays', 'defences', 'engines', 'decks'] } }]].flatMap(([name, foes]) => [
          { call: `(starwake.run.foes = ${JSON.stringify(foes)}, 'ok')` }, ...RAID(side), { settle: 2 }, { wait: 3000 }, ...STATE_SHOTS(name, THEIRS, CLEAR_FIELD), ...at(`${name}-above`, [330, 330, -520], [20, 20, -60]),
          ...(name === 'scarred' ? at('scarred-stern', [420, 160, 480], [120, 40, 280]) : []),
        ]),
      ];
    },
  },
  'old-armed': {
    describe: "the ship you left fighting you with all you bought for it (--side compact: the Bastion, hegemony: the Meridian; --sector 8): in a battle its plates and platforms out, and of the Bastion's a leader in axe plates from two sides",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 8), other = side === 'compact' ? 'hegemony' : 'compact', foes = { ships: { [other]: { levels: { bays: 3, defences: 3, engines: 3, decks: 3 }, own: OWN_UPGRADES[other] } }, scars: null };
      const changes = JSON.stringify({ territory: fillTerritory('rival1', side, other), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival: other } });
      const its = 'sim.capitals.find((c) => c.side !== sim.ship.side)', leader = "(sim.enemies.find((e) => e.alive && e.fits?.plates.length && e.fits.plates.every((l) => l > 0) && !e.dock) ?? sim.player)";
      return [
        ...launchRun(side, n), ...invincible, { call: `(starwake.run.foes = ${JSON.stringify(foes)}, 'ok')` }, { call: JUMP(n, changes, 'true') }, PASS(20, 'sim.home && !sim.opening'), PASS(12, 'false'), { wait: 2000 },
        ...[['all', [760, 210, -560], [60, 20, 0]], ['plates', [560, 60, -470], [230, 0, -250]], ['platforms', [330, 160, -90], [240, 112, 10]]].flatMap(([name, eye, at]) => [{ call: LOOK_FROM(eye, at, its, '') }, { shot: name }]),
        ...(other === 'hegemony' ? [['leader-behind', [6, 9, 16], [0, 0, 0]], ['leader-side', [15, 8, -6], [0, 0, 0]]].flatMap(([name, eye, at]) => [{ call: LOOK_FROM(eye, at, leader, '') }, { shot: name }]) : []),
      ];
    },
  },
  'capital-guards': {
    describe: "what your own capital puts out once improved (--side compact: the Meridian, hegemony: the Bastion): its shield plates, gun platforms and decoys, the whole ship, then each close by, and its decoy launchers",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, { call: `(starwake.run.home.levels = { defences: 2, engines: 2 }, 'ok')` }, ...OWN_CAPITAL(side), { settle: 2 }, { wait: 3000 }, { call: GUARDS_OUT },
      ...[['all', [760, 210, -560], [60, 20, 0]], ['plates', [560, 60, -470], [230, 0, -250]], ['behind-a-plate', [130, 70, -520], [280, 5, -300]], ['platforms', [330, 160, -90], [240, 112, 10]], ['decoys', [500, 130, 420], [440, 55, 90]], ['launchers', [150, 150, 70], [30, 60, 36]]]
        .flatMap(([name, eye, at]) => [{ call: LOOK_FROM(eye, at) }, { shot: name }]),
    ],
  },
  'capital-upgrades': {
    describe: "a finished capital's upgrades at work in a fleet battle, from your own seat with the HUD on, a battle to each (--side compact|hegemony; --sector 8): launched off the rails, its plates under the enemy's shells, a platform firing, decoys, flares, the drones and the tug with a wreck",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 8), rival = side === 'compact' ? 'hegemony' : 'compact';
      const changes = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival } });
      const battle = [{ call: `(starwake.run.home.levels = { bays: 3, defences: 3, engines: 3, decks: 3 }, 'ok')` }, { call: JUMP(n, changes, 'true') }, PASS(20, 'sim.home && !sim.opening')];
      const guard = (kind) => `cap.guards.find((g) => g.alive && g.kind === '${kind}'`;
      // Its flares wait for a salvo on its way to it, which a battle may not bring: one of theirs at a gun of yours.
      const salvo = { call: `(() => { const { sim } = starwake, cap = sim.home.cap, p = cap.parts.find((x) => x.alive), at = p.flight.position, out = p.mount.normal.clone().applyQuaternion(cap.flight.quaternion); for (let i = 0; i < 4; i++) { const pos = at.clone().addScaledVector(out, 190 + 8 * i); sim.ordnance.spawn({ kind: 'missile', pos, vel: at.clone().sub(pos).setLength(60), life: 8, damage: 0, blast: 0, turnRate: 1, speed: 60, target: p, targetId: p.id, owner: 'enemy', side: '${rival}' }); } return 'salvo'; })()` };
      // Its menders wait for something broken: its first small gun.
      const broken = { call: `(() => { const p = starwake.sim.home.cap.parts.find((x) => x.alive && x.role === 'pdturret'); p.alive = false; return 'broken'; })()` };
      return [
        ...launchRun(side, n), ...invincible, ...battle, { shot: '1-launched' },
        SEEN_IN_BATTLE(`sim.capitals.some((c) => c.volley?.foe === cap && c.volley.fired) && ${guard('plate')})?.flight.position`, 90, 260, 70), { shot: '2-plates' },
        ...battle, SEEN_IN_BATTLE(`${guard('platform')} && g.guns.some((gun) => gun.kick > 0.3))?.flight.position`, 200, 130, 60), { shot: '3-platform' },
        ...battle, SEEN_IN_BATTLE(`${guard('decoy')})?.flight.position`, 240, 150, 12), { shot: '4-decoys' },
        ...battle, salvo, SEEN_IN_BATTLE(`cap.crew.find((g) => g.alive && g.kind === 'flare')?.flight.position`, 240, 110, 3), { shot: '5-flares' },
        ...battle, broken, SEEN_IN_BATTLE(`cap.crew.find((g) => g.alive && g.working)?.flight.position`, 300, 45, 4), { shot: '6-drones' },
        ...battle, SEEN_IN_BATTLE(`cap.crew.find((g) => g.alive && g.kind === 'tug' && g.held)?.flight.position`, 300, 45, 22), { shot: '7-tug' },
      ];
    },
  },
  'capital-crew': {
    describe: "your own capital's third improvements (--side compact: the Meridian, hegemony: the Bastion; --sector 8 or later): its launch rails, its tug bringing a wreck home, its flares setting missiles off, the whole ship, then its menders at a small broken gun in a fleet battle",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 8), rival = side === 'compact' ? 'hegemony' : 'compact', X = side === 'compact' ? 80 : 194, Y = side === 'compact' ? 0 : -24, Z = side === 'compact' ? 135 : 170, B = side === 'compact' ? 179 : 205;
      const gun = `p.role === 'pdturret' && p.mount.offset.x * flank > 0 && p.mount.offset.y > 0`;
      const battle = JSON.stringify({ territory: fillTerritory('rival1', side, rival), mix: { kind: 'battle', wing: 0 }, planet: false, twist: null, capital: null, battle: { rival }, sectorSeed: SKIES.red });
      return [
        ...launchRun(side, n), ...invincible, { call: `(starwake.run.home.levels = { bays: 3, defences: 3, engines: 3, decks: 3 }, 'ok')` }, ...OWN_CAPITAL(side), { settle: 2 }, { wait: 3000 },
        { call: LAND }, { wait: 400 }, { call: `(() => { document.querySelector('#landing-bay [data-act="launch"]').click(); for (let i = 0; i < 15; i++) starwake.advance(1 / 60); const lamps = starwake.gfx.scene.getObjectByName('launch rails'), c = lamps.clone(), cap = starwake.sim.home.cap.flight.position, then = cap.clone(); c.onBeforeRender = () => c.matrixWorld.setPosition(cap.clone().sub(then)); lamps.parent.add(starwake.__lamps = c); return 'away'; })()` }, { shot: 'launching' }, { call: `(starwake.__lamps.removeFromParent(), 'on')` }, { settle: 2 },
        { call: LOOK_FROM([X + 190, Y + 60, Z - 90], [X + 30, Y - 10, Z]) }, { shot: 'rails' },
        { call: LOOK_FROM([X + 12, Y, B], [X + 400, Y, B]) }, { shot: 'rails-leaving' },
        { call: TUG_HOME }, { call: NO_SHIP }, { call: BY_THE_TUG }, { shot: 'tug' }, { call: CREW_OUT },
        { call: LOOK_FROM([350, 85, -420], [220, 50, -280]) }, { call: MISSILES_IN }, { shot: 'flares' },
        { call: GUARDS_OUT }, { call: LOOK_FROM([620, 200, -520], [80, 20, 0]) }, { shot: 'all' },
        { call: JUMP(n, battle, 'true') }, PASS(40, '!sim.opening'), PASS(90, `sim.enemies.some((e) => e.alive && e.bomber && e.side !== sim.ship.side)`),
        { call: WRECK_OURS(gun.replace('flank', '(new sim.player.flight.position.constructor(...sim.plan.star.pos).sub(cap.flight.position).dot(new sim.player.flight.position.constructor(1, 0, 0).applyQuaternion(cap.flight.quaternion)) > 0 ? 1 : -1)')) },
        QUIET(3), { call: NO_SHIP }, { call: MENDERS(gun, 32) }, { shot: 'menders' },
      ];
    },
  },
  'capital-stations': {
    describe: "battle stations: your own capital with an enemy 80 off its hull (and on watch, with one 500 off), then the other side's in a raid",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...OWN_CAPITAL(side),
      { call: SETTLE_STATE(MINE, 8, INTRUDER(500)) }, ...STATE_SHOTS('watch', MINE, INTRUDER(500)).slice(0, 4),
      { call: SETTLE_STATE(MINE, 4, INTRUDER(80)) }, ...STATE_SHOTS('own', MINE, INTRUDER(80)),
      ...ENEMY_CAPITAL(side), { call: SETTLE_STATE(THEIRS, 4, CLEAR_FIELD) }, ...STATE_SHOTS('enemy', THEIRS, CLEAR_FIELD),
    ],
  },
  'capital-states': {
    describe: "one sheet to compare two looks by: your own capital then the other side's, at rest and at battle stations (the other side's damaged too; yours cannot be), 600 and 220 off its lit flank and 450 off its shaded one",
    steps: ({ side, sector }) => {
      const three = (name, pick, hold) => STATE_SHOTS(name, pick, hold).slice(0, 6);
      return [
        ...launchRun(side, sector), ...invincible, ...OWN_CAPITAL(side),
        ...three('own-rest', MINE, 'sim.killAllEnemies();'),
        { call: SETTLE_STATE(MINE, 5, INTRUDER(80)) }, ...three('own-stations', MINE, INTRUDER(80)),
        ...ENEMY_CAPITAL(side, false), { call: SETTLE_STATE(THEIRS, 4, CLEAR_FIELD) }, ...three('enemy-rest', THEIRS, CLEAR_FIELD),
        ...ENEMY_CAPITAL(side), { call: SETTLE_STATE(THEIRS, 4, CLEAR_FIELD) }, ...three('enemy-stations', THEIRS, CLEAR_FIELD),
        { call: SETTLE_STATE(THEIRS, 4, `${CLEAR_FIELD} ${DAMAGE}`) }, ...three('enemy-damaged', THEIRS, CLEAR_FIELD),
      ];
    },
  },
  'capital-damaged': {
    describe: "the other side's capital damaged (a third of its parts down), then crippled as its power dies and once it has, then falling",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, ...ENEMY_CAPITAL(side),
      { call: SETTLE_STATE(THEIRS, 4, `${CLEAR_FIELD} ${DAMAGE}`) }, ...STATE_SHOTS('damaged', THEIRS, CLEAR_FIELD),
      { call: SETTLE_STATE(THEIRS, 3, CRIPPLE) }, ...STATE_SHOTS('crippling', THEIRS, CRIPPLE).slice(0, 2),
      { call: SETTLE_STATE(THEIRS, 6, CRIPPLE) }, ...STATE_SHOTS('crippled', THEIRS, CRIPPLE),
      ...ENEMY_CAPITAL(side),
      { call: SETTLE_STATE(THEIRS, 12, EXPOSE) }, ...STATE_SHOTS('falling', THEIRS, EXPOSE).slice(0, 4),
    ],
  },
  'bastion-guns': {
    describe: "the Bastion's main batteries after a rival level with it, half way up and overhead: laid, and their lanes lit",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible,
      { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: SKIES.dark }), `!starwake.sim.home`) }, ...[0, 42, 80].flatMap((up) => RAISED(up))],
  },
  'talon-guns': {
    describe: "the Meridian's main batteries after a rival level with it, half way up and overhead: laid, and their lanes lit",
    steps: (o) => [...launchRun(o.side ?? 'hegemony', 1), ...invincible,
      { call: JUMP(9, JSON.stringify({ planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: SKIES.dark }), `!starwake.sim.home`) }, ...[0, 42, 80].flatMap((up) => RAISED(up, 'meridian'))],
  },
  'talon-death': {
    describe: "a raid's Meridian from its first coupling broken to its pieces drifting off: each shell tearing loose, the blasts, its hull breaking in three (flown by the Hegemony, whose raids meet one)",
    steps: ({ sector }) => [...launchRun('hegemony', sector), ...invincible, ...RAID('hegemony'), { call: FINISHER_OPEN }, ...TALON_DEATH()],
  },
  'bastion-death': {
    describe: "a raid's Bastion from its forge broken to its pieces drifting off, from abeam and from its bow quarter, 0.6, 3, 5.4, 9 and 20 seconds on (--side compact)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...RAID(side), { call: FINISHER_OPEN }, ...BASTION_DEATH],
  },
  'bastion-works': {
    describe: "an enemy Bastion's fire control on its stern and its two coolant stacks beside its furnace, as you come at them and close by",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible,
      { call: JUMP(4, JSON.stringify({ sectorSeed: SKIES.dark, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 } }), '!starwake.sim.home') },
      { call: CAPITAL_AT('bastion', 600, 'lit') }, { call: `(() => { window.__of = { bastion: starwake.sim.capitals[0] }; return 'ok'; })()` }, HUD_OFF,
      ...Object.entries({ stern: [[190, 120, 760], [0, 10, 420]], control: [[30, 60, 520], [0, 30, 420]], cleft: [[-150, 260, -30], [0, 30, 0]], coolant: [[-10, 95, -40], [39, 30, 53]] }).flatMap(([name, [eye, at]]) => [CRUISER_EYE('bastion', eye, at), { shot: name }])],
  },
  'gun-seats': {
    describe: "what the after guns of both navies' capitals, and the Bastion's under its bilge, stand on, close by: from above, abeam, behind and below, and 1,000 off",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible,
      { call: JUMP(4, JSON.stringify({ sectorSeed: SKIES.dark, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 } }), '!starwake.sim.home') }, HUD_OFF,
      ...Object.entries({
        bastion: { above: [[210, 230, 470], [70, 70, 330]], abeam: [[300, 90, 330], [90, 60, 330]], behind: [[120, 130, 560], [60, 70, 340]], below: [[260, -10, 420], [95, 60, 326]], keel: [[260, -60, -90], [86, -75, -82]], far: [[700, 330, 1000], [60, 60, 300]] },
        meridian: { above: [[190, 320, 440], [58, 130, 292]], behind: [[110, 170, 500], [58, 140, 292]] },
      }).flatMap(([design, views]) => [
        { call: `(() => { const s = starwake.sim; s.capitals.length = 0; return 'ok'; })()` }, { call: CAPITAL_AT(design, 600, 'lit') },
        { call: `(() => { window.__of = { ${design}: starwake.sim.capitals.at(-1) }; return 'ok'; })()` },
        ...Object.entries(views).flatMap(([name, [eye, at]]) => [CRUISER_EYE(design, eye, at), { shot: `${design}-${name}` }])])],
  },
  'gun-seats-close': {
    describe: "one of each kind of place a live turret, a terrace gun and a collar stands on both navies' capitals, 60 to 120 off and low over the hull: is there a gap under it?",
    steps: (o) => [...launchRun(o.side ?? 'compact', 1), ...invincible,
      ...Object.entries({
        bastion: { bow: [[165, 70, -285], [101, 58, -236]], after: [[150, 72, 320], [91, 65, 266]], bilge: [[190, -62, 40], [113, -51, -6]], keel: [[140, -100, 50], [85, -73, 0]], terrace: [[205, 62, -100], [126, 46, -158]], belly: [[70, -185, 80], [0, -164, 20]], sternnode: [[70, 60, 450], [0, 32, 418]] },
        meridian: { prow: [[110, 60, -345], [53, 42, -305]], under: [[120, -50, -320], [62, -38, -279]], lip: [[185, 30, -190], [116, 42, -146]], belly: [[160, -100, 100], [95, -80, 56]], after: [[250, 25, 250], [175, 42, 206]] },
      }).flatMap(([design, views]) => [
        { call: JUMP(4, JSON.stringify({ sectorSeed: SKIES.dark, planet: false, twist: null, capital: null, battle: null, mix: { kind: 'solo', wing: 0 } }), '!starwake.sim.home') }, HUD_OFF, { call: CAPITAL_AT(design, 600, 'lit') },
        { call: `(() => { window.__of = { ${design}: starwake.sim.capitals.at(-1) }; return 'ok'; })()` },
        ...Object.entries(views).flatMap(([name, [eye, at]]) => [CRUISER_EYE(design, eye, at, 42), { shot: `${design}-${name}` }])])],
  },
  'bastion-hull': {
    describe: "an enemy Bastion's lit and shaded flanks, 300, 600 and 900 off, in the open and in a nebula, and 300 off at low quality",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...BASTION_HULL],
  },
  ace: {
    describe: "a bounty sector (sector 4 up; 10 up for its second secondary): its opening note, the ace's arrival call, the ace with its roster card, and a bounty's card on the route",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 4);
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, JSON.stringify({ twist: 'bounty', planet: false, capital: null, battle: null, mix: { kind: 'solo', wing: 0 } }), `starwake.sim.twist === 'bounty'`) },
        { settle: 1 },
        { shot: 'note' },
        { call: ACE_IN },
        { wait: 1500 },
        { shot: 'arrival' },
        { settle: 2 },
        { call: FLY_BY('sim.enemies.find((e) => e.ace && e.alive)', 160, 'behind') },
        { shot: 'flying' },
        { call: BOUNTY_CARD(n) },
        { settle: 2 }, { wait: 800 },
        { shot: 'card' },
      ];
    },
  },
  wing: {
    describe: "a squadron sector with a wing of four: gathered on your shoulders while you hold your fire, then GOING IN on two of their cards as you fight",
    steps: ({ side, sector }) => {
      const n = Math.max(sector, 3);
      return [
        ...launchRun(side, n), ...invincible,
        { call: JUMP(n, JSON.stringify({ twist: null, planet: false, capital: null, battle: null, mix: { kind: 'squadron', role: 'attack', wing: 4 } }), `starwake.sim.lead && starwake.sim.wing.length > 0`) },
        { settle: 1 },
        { call: `starwake.advance(8), starwake.sim.wing.some((w) => w.turn.hunting) && 'FAIL: they hunt with your fire held'` },
        { shot: 'waiting' },
        { call: `(starwake.sim.lead.shotAt = starwake.sim.time, starwake.advance(0.5), starwake.sim.wing.some((w) => w.turn.hunting) || 'FAIL: no one hunts')` },
        { shot: 'going-in' },
      ];
    },
  },
  snare: {
    describe: 'a jump trap (the Snare): dropped in front of it in the rival\'s space, beside a joint, at its reactor block, the joint breaking, the warp gate out, and the rogues\' scrap-built one',
    steps: ({ side }) => [
      ...launchRun(side, 1),
      ...invincible,
      SNARED(side, 8, 'rival1'),
      { settle: 1.5 },
      { shot: 'dropped' },
      { call: AT_JOINT(0, 150, '-0.2, 0.25, -1') },
      { settle: 0.1 },
      { shot: 'joint' },
      { call: AT_REACTOR },
      { shot: 'reactor' },
      { call: AT_JOINT(0, 130, '-0.2, 0.25, -1') },
      { call: BREAK_JOINT(0, 0.2) },
      { shot: 'breaking' },
      FRAMES(72),
      { shot: 'broke' },
      { call: BREAK_JOINT(1, 0.1) },
      { call: BREAK_JOINT(2, 0.1) },
      { call: `(() => { const { sim } = starwake, f = sim.player.flight; for (const e of sim.enemies) e.alive = false; if (!sim.gate) return 'FAIL: no gate'; f.position.copy(sim.gate.pos).addScaledVector(sim.gate.normal, 260); f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), sim.gate.normal.clone().negate()); f.velocity.set(0, 0, 0); return 'ok'; })()` },
      FRAMES(90),
      { shot: 'gate' },
      SNARED(side, 8, null),
      { settle: 1.5 },
      { shot: 'rogue' },
    ],
  },
  flare: {
    describe: "a star corona's solar flare: its course showing beside you, its front going by, burning beside you, you and two raiders in it, and the clear space on its far side, High then Low",
    steps: ({ side, sector }) => [
      ...launchRun(side, 1),
      ...invincible,
      { call: JUMP(Math.max(sector, 6), JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedFor('corona', 5) }), `starwake.sim.phase !== 'cleared'`) },
      { settle: 7 },
      { key: 'Tab+KeyP' },
      { call: `starwake.sim.space?.phase === 'warn' || 'FAIL: no flare'` },
      { call: BY_FLARE([0, 340, 30], [420, 60, 0], 4) }, { shot: 'showing' },
      { call: BY_FLARE([0, 340, 30], [-500, 60, 0], 6.2) }, { shot: 'front' },
      { call: BY_FLARE([0, 340, 40], [420, 40, 0], 3) }, { shot: 'beside' },
      { call: BY_FLARE([0, 90, 0], [300, 60, 0], 3, true) }, { shot: 'inside' },
      { call: `(starwake.gfx.setQuality('low'), 'low')` }, { call: BY_FLARE([0, 90, 0], [300, 60, 0], 0.2, true) }, { shot: 'inside-low' },
      { call: BY_FLARE([0, 340, 40], [420, 40, 0], 0.2) }, { shot: 'beside-low' },
      { call: `(starwake.gfx.setQuality('high'), 'high')` },
    ],
  },
  floating: {
    describe: 'what floats in space (--gpu --sheet): the five kinds of sector whole, a rock of each stuff near and close by, the six dead satellites, the dead warships near, close by, far and stripped, under another sky with --seed; KINDS=sectors,rocks,satellites,hulks for some, SKY=nebula (or belt, ringed, corona) for the satellites there, QUALITY=low',
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side, seed }) => {
      const { KINDS = 'sectors,rocks,satellites,hulks', SKY = 'wrecks', QUALITY = 'high' } = process.env, kinds = KINDS.split(',');
      const go = (env, wanted = () => true) => [
        { call: `(starwake.loop.setPaused(false), 'ok')` },
        { call: JUMP(6, JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedWith(env, wanted, seed ?? 5) }), `starwake.sim.plan.environment === '${env}'`) },
        { settle: 5 }, { call: `(starwake.loop.setPaused(true), 'ok')` },
      ];
      const ROCK = (least) => `sim.asteroids.filter((a) => a.alive && a.satellite === null && a.radius > ${least}).sort((a, b) => b.radius - a.radius)[2]`;
      const look = (shot, ...how) => [{ call: BY_FLOATING(...how) }, { shot }];
      /** A wreck field with all of it; under another sky, where no more than two to six satellites are, one of three kinds. */
      const dead = (plan) => { const has = new Set(plan.satellites.map((q) => q.design)).size; return SKY !== 'wrecks' ? has >= 3 : has === SATELLITE_DESIGNS.length && new Set(plan.wrecks.map((w) => hulkSide(w.seed))).size === 2 && plan.wrecks.some((w) => w.pieces.length > 1); };
      return [
        ...launchRun(side, 1), ...invincible, { call: `(starwake.gfx.setQuality('${QUALITY}'), 'ok')` },
        ...(kinds.includes('sectors') ? ['belt', 'ringed', 'corona', 'nebula', 'wrecks'].flatMap((env) => [...go(env), ...look(`sector-${env}`, '{ pos: [0, 0, 0], radius: 900 }', 0.9, 1.2)]) : []),
        ...(kinds.includes('rocks') ? [['belt', 'rock'], ['belt', 'metal'], ['ringed', 'ice'], ['corona', 'carbon']].flatMap(([env, stuff]) => [...go(env, (plan) => plan.material === stuff), ...look(`${stuff}-near`, ROCK(10), 3.4), ...look(`${stuff}-close`, ROCK(10), 1.5)]) : []),
        ...(kinds.includes('satellites') || kinds.includes('hulks') ? go(SKY, dead) : []),
        ...(kinds.includes('satellites') ? SATELLITE_DESIGNS.filter((d) => planSector(seedWith(SKY, dead, seed ?? 5), SKY).satellites.some((q) => q.design === d)).flatMap((d) => look(`satellite-${d}`, `sim.asteroids.filter((a) => a.satellite === '${d}').sort((a, b) => b.radius - a.radius)[0]`, 2.2)) : []),
        ...(kinds.includes('hulks') ? [
          ...['compact', 'hegemony'].flatMap((navy) => [['near', 6], ['close', 2.1], ['far', 13]].flatMap(([shot, off]) => look(`hulk-${navy}-${shot}`, HULK(navy), off, 1))),
          ...look('hulk-broken', HULK(null, true), 8, 1), ...look('hulk-end', HULK(null, true), 4, 2.4),
          { call: "(() => { for (const d of starwake.sim.derelictHulks) d.stripped = true; for (let i = 0; i < 300; i++) starwake.view.redraw(); return 'ok'; })()" }, ...['compact', 'hegemony'].flatMap((navy) => look(`hulk-${navy}-stripped`, HULK(navy), 6, 1)),
        ] : []),
      ];
    },
  },
  'still-creatures': {
    describe: "the Bloom's living things that stay put (--gpu --sheet): on alien ground the spitter, the hatching sac, both hives, a nest's pod and spire and a whole nest, in space the mimic, the jelly and a spore, each close by and from the usual distance; KINDS=ground,space for some",
    sheet: { columns: 4, kb: 1400 },
    steps: ({ side, seed }) => {
      const kinds = (process.env.KINDS ?? 'ground,space').split(','), near = (name, off, shot) => [{ call: BY_FLOATING(`window.__still['${name}']`, off) }, HUD_OFF, { shot: `${name}-${shot}` }];
      const both = (names) => names.flatMap((name) => [...near(name, 3, 'near'), ...near(name, name === 'spore' ? 40 : 14, 'usual')]);
      return [
        ...launchRun(side, 9), ...invincible, { call: `(starwake.gfx.setQuality('${process.env.QUALITY ?? 'high'}'), 'ok')` },
        ...(kinds.includes('ground') ? [...SURFACE('alien'), CALM, { call: STILL_ROW }, { settle: 1.5 }, { call: `(starwake.loop.setPaused(true), 'ok')` }, ...both(['spitter', 'eggsac', 'broadhive', 'tallhive', 'pod', 'spire']), { call: BY_FLOATING(`window.__still.pod`, 26) }, HUD_OFF, { shot: 'nest' }, { call: `(starwake.loop.setPaused(false), 'ok')` }] : []),
        ...(kinds.includes('space') ? [{ call: JUMP(6, JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedWith(process.env.SKY ?? 'belt', (plan) => plan.material === 'rock', seed ?? 5) }), `starwake.sim.plan.environment === '${process.env.SKY ?? 'belt'}'`) }, { settle: 3 }, { call: STILL_SPACE }, { call: MANY_FRAMES }, ...both(['mimic', 'jelly', 'spore', 'awake'])] : []),
      ];
    },
  },
  shelled: {
    describe: "the Bloom's rooted creatures in shell on real ground (--gpu --sheet), each at rest, with its act due, struck and dead, then from far; ROOTED=spitter,eggsac,broadhive,tallhive for some, BIOME=alien (rocky, lava, ice, desert…)",
    sheet: { columns: 5, kb: 1400 },
    steps: ({ side }) => {
      const kinds = (process.env.ROOTED ?? 'spitter,eggsac,broadhive,tallhive').split(','), by = (name, off, up) => ({ call: BY_FLOATING(`window.__still.${name}`, off, 1.1, up) });
      return [
        ...launchRun(side, 9), ...invincible, { call: `(starwake.gfx.setQuality('${process.env.QUALITY ?? 'high'}'), 'ok')` }, ...SURFACE(process.env.BIOME ?? 'alien'), CALM, { call: STILL_ROW }, { settle: 1.5 }, { call: `(starwake.loop.setPaused(true), 'ok')` },
        ...kinds.flatMap((name) => process.env.PLAIN ? [by(name, 2.7, 0.62), HUD_OFF, { shot: `${name}-rest` }] : [ // (PLAIN=1: as each stands, which a build from before the shells can too)
          ...Object.entries(STOOD).flatMap(([as, say]) => [by(name, 2.7, 0.62), { call: STANDS(name, say) }, by(name, 2.7, 0.62), HUD_OFF, { shot: `${name}-${as}` }]),
          { call: STANDS(name, '') }, by(name, 14, 0.5), HUD_OFF, { shot: `${name}-far` },
        ]),
      ];
    },
  },
  'still-light': {
    describe: "how light the Bloom's rooted creatures, its spore and a mimic awake stand against what is behind them, from where they are fought, in figures (each line's answer): BIOMES=alien,lava, KINDS=ground,space, ROUND=4 sides of each. For a change to their paint or light, here and in a checkout of the base",
    steps: ({ side, seed }) => {
      const kinds = (process.env.KINDS ?? 'ground,space').split(','), sides = Number(process.env.ROUND ?? 4), off = { spitter: 13, eggsac: 12, broadhive: 12, tallhive: 12, pod: 25, spire: 12, spore: 60, mimic: 16 };
      const seen = (name) => Array.from({ length: sides }, (_, k) => [{ call: BY_FLOATING(`window.__still['${name}']`, off[name], 0.4 + (k * 2 * Math.PI) / sides, name === 'spore' || name === 'mimic' ? 0.25 : 0.6) }, HUD_OFF, { call: LIGHTNESS(name) }]).flat();
      return [
        ...launchRun(side, 9), ...invincible,
        ...(kinds.includes('ground') ? (process.env.BIOMES ?? 'alien,lava').split(',').flatMap((biome) => [...SURFACE(biome), CALM, { call: STILL_ROW }, { call: MANY_FRAMES }, ...['spitter', 'eggsac', 'broadhive', 'tallhive', ...(biome === 'alien' ? ['pod', 'spire'] : [])].flatMap(seen), { shot: biome }]) : []),
        ...(kinds.includes('space') ? [{ call: JUMP(6, JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedWith('belt', (plan) => plan.material === 'rock', seed ?? 5) }), `starwake.sim.plan.environment === 'belt'`) }, { settle: 3 }, { call: STILL_SPACE }, { call: `(window.__still.mimic = window.__still.awake, 'ok')` }, { call: MANY_FRAMES }, ...['spore', 'mimic'].flatMap(seen), { shot: 'space' }] : []),
      ];
    },
  },
  mimic: {
    describe: 'a wild mimic among its field, or with GROUND=alien one lying on a world (--gpu --sheet; QUALITY=low): asleep, bursting, awake, about to bite, struck, from beside and behind and from the usual distance asleep and awake; STUFF=rock (ice, metal, carbon), ENV=belt (ringed, nebula, corona)',
    sheet: { columns: 5, kb: 900 },
    steps: ({ side, seed }) => {
      const stuff = process.env.STUFF ?? 'rock', env = process.env.ENV ?? 'belt', shots = {
        asleep: [0, 3.2, 0.6], bursting: [0.35, 3.2, 0.6], awake: [0.8, 3.2, 0.6], biting: [1, 3.2, 0.3], struck: [0.8, 3.2, 0.6, 'u.setStruck(new V(-0.45, 0.3, -0.5).multiplyScalar(r)); u.fly(0.1, u.state);'],
        beside: [0.8, 3.2, 1.6], behind: [0.8, 3.2, 2.7], 'asleep-usual': [0, 16, 0.6], 'awake-usual': [0.8, 16, 0.6], 'biting-usual': [1, 16, 0.3],
      };
      return [
        ...launchRun(side, 9), ...invincible, { call: `(starwake.gfx.setQuality('${process.env.QUALITY ?? 'high'}'), 'ok')` },
        ...(process.env.GROUND ? [...SURFACE(process.env.GROUND), CALM, { call: GROUND_MIMIC }, { call: MANY_FRAMES }, ...['asleep', 'awake', 'asleep-usual', 'awake-usual'].flatMap((shot) => [{ call: MIMIC(...shots[shot]) }, HUD_OFF, { shot: `ground-${shot}` }])] : [
        { call: JUMP(6, JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedWith(env, (plan) => plan.material === stuff, seed ?? 5) }), `starwake.sim.plan.environment === '${env}'`) },
        { settle: 3 }, { call: STILL_SPACE }, { call: MANY_FRAMES }, { call: `(starwake.loop.setPaused(true), 'ok')` },
        ...Object.entries(shots).flatMap(([shot, how]) => [{ call: MIMIC(...how) }, HUD_OFF, { shot }]),
        ]),
      ];
    },
  },
  comet: {
    describe: 'a comet: coming from afar, passing close by, its trail from beside it and from inside it, its lump from its trail, High then Low (--seed: another belt)',
    steps: ({ side, sector, seed }) => [
      ...launchRun(side, 1),
      ...invincible,
      { call: JUMP(Math.max(sector, 6), JSON.stringify({ planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seedFor('belt', seed ?? 5) }), `starwake.sim.phase !== 'cleared'`) },
      { settle: 7 },
      { key: 'Tab+KeyP' },
      { call: `(starwake.sim.invincible = true, starwake.sim.space?.kind === 'comet' || 'FAIL: no comet')` },
      { call: BY_COMET([-560, 330, 60], [0, 0, 0], 4) }, { shot: 'coming' },
      { call: BY_COMET([-60, 190, 40], [40, 0, 0], 5) }, { shot: 'lump' },
      { call: BY_COMET([600, 420, 60], [300, 0, 0], 2) }, { shot: 'beside' },
      { call: BY_COMET([700, 40, 20], [0, -20, 0], 2, true) }, { shot: 'inside' },
      { call: BY_COMET([260, 60, 40], [0, 0, 0], 1, true) }, { shot: 'inside-near' },
      { call: `(starwake.gfx.setQuality('low'), 'low')` }, { call: BY_COMET([700, 40, 20], [0, -20, 0], 0.2, true) }, { shot: 'inside-low' },
      { call: BY_COMET([600, 420, 60], [300, 0, 0], 0.2) }, { shot: 'beside-low' },
      { call: `(starwake.gfx.setQuality('high'), 'high')` },
    ],
  },
  'dead-ship': {
    describe: 'a dead ship adrift: where you drop in, over its torn roof, at its bow, in the middle hall and in its tight way, and in there one of its guns awake and firing, one shot out and a crate (--seed: another ship)',
    steps: ({ side, seed }) => [
      ...launchRun(side, 1),
      ...invincible,
      { call: JUMP(6, JSON.stringify({
        deadShip: true, boss: null, mix: { kind: 'solo', wing: 0 }, planet: false, capital: null, battle: null,
        territory: fillTerritory('open', side, side === 'compact' ? 'hegemony' : 'compact'), sectorSeed: seedFor('belt', seed ?? 4242),
      }), 'Boolean(starwake.sim.deadShip)') },
      { settle: 1.5 },
      { shot: 'dropped' },
      { call: AT_DEAD_SHIP('new V(260, 300, -330)', 'new V(0, 0, 0)') },
      { shot: 'over' },
      { call: AT_DEAD_SHIP('plan.line[0].clone().add(new V(60, 40, -60))', 'plan.line[1]') },
      { shot: 'bow' },
      { call: AT_DEAD_SHIP('plan.pieces[3].middles[0]', 'plan.pieces[4].middles[0]') },
      { shot: 'heart' },
      { call: AT_DEAD_SHIP("plan.line[plan.line.indexOf(tight) - 2]", 'tight') },
      { shot: 'tight' },
      { call: AT_DEAD_SHIP('by(gun.pos, 34)', 'own(gun.pos)', "i >= 24 && gun.mode === 'burst' && gun.left < 4") },
      { shot: 'gun' },
      { call: "(() => { for (const g of starwake.sim.deadShip.guns) { g.hp = 0; g.alive = false; } return 'ok'; })()" },
      { call: AT_DEAD_SHIP('by(gun.pos, 34)', 'own(gun.pos)') },
      { shot: 'broken' },
      { call: AT_DEAD_SHIP('by(crate.pos, 26)', 'own(crate.pos)') },
      { shot: 'crate' },
    ],
  },
  incursion: {
    describe: 'a Bloom incursion: its route card as a navy pilot is offered it (--side compact|hegemony; bloom: checked never offered) and as an unaligned one is, then its Bloom near and far, at High and Low, under a dark and a bright sky',
    steps: ({ side, sector }) => {
      const s = Math.max(sector, 8), none = side === 'bloom';
      const flyers = none ? [['bloom', '{}']] : [[side ?? 'compact', `{ side: '${side ?? 'compact'}' }`], ['unaligned', '{ side: null }']];
      return [
        ...launchRun(side ?? 'compact', 1), ...invincible,
        ...flyers.flatMap(([who, changes]) => [
          ...['high', 'low'].flatMap((quality) => [
            { call: `starwake.gfx.setQuality('${quality}') ?? 'ok'` },
            ...[['dark', seedFor('belt', 4248), 2.4], ['bright', seedFor('nebula', 4285), 2.4]].flatMap(([sky, seed, yaw]) => [
              ...INCURSION_IN(s, seed, changes),
              { call: INCURSION_LOOK(20, yaw) }, { wait: 3000 }, { shot: `${who}-${quality}-${sky}-near` },
              { call: INCURSION_LOOK(90) }, { shot: `${who}-${quality}-${sky}-far` },
            ]),
          ]),
          { call: `starwake.gfx.setQuality('high') ?? 'ok'` },
        ]),
        // The route screens last: the sim waits there.
        ...flyers.flatMap(([who, changes]) => [{ call: ROUTE_INCURSION(s, changes, none) }, { settle: 4 }, { wait: 1500 }, { shot: `${who}-route` }]),
      ];
    },
  },
  'ark-route': {
    describe: 'the Hive-ark as a run meets it (--side compact|hegemony): its route card from sector 8, then that card chosen and the ark seen coming, with the HUD',
    steps: ({ side, sector }) => [
      ...launchRun(side ?? 'compact', 1), ...invincible,
      { call: ROUTE_ARK(Math.max(sector, 7)) }, { settle: 4 }, { wait: 1500 }, { shot: 'card' },
      FRAMES(100), { wait: 300 }, // until the cards can be chosen, and the mouse has been let go
      { call: TAKE_ARK },
      ...[1, 2].flatMap((s, i) => [{ call: FACE_ARK(s) }, { settle: 1 }, { shot: `arrival-${i + 1}` }]),
    ],
  },
  jump: {
    describe: 'the jump between sectors frame by frame: Boost held on the strip, through a gate into the tunnel, then out to a dark sector, a bright one, a planet, and a bright one on Low (stills: the motion is not in them)',
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 },
      { call: `(() => { window.__shotReseed(window.__shotSeed); document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); return 'ok'; })()` },
      ...JUMP_STRIP('launch', [10, 30, 50, 65, 75, 85, 110, 150, 190, 215, 240, 280]),
      { call: `(() => { window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); starwake.settleJump(); return starwake.mode === 'playing' ? 'ok' : 'FAIL: ' + starwake.mode; })()` },
      ...invincible,
      { call: THROUGH_GATE },
      { call: `(() => { document.getElementById('route').style.visibility = 'hidden'; return 'ok'; })()` }, // the cards come later: their fade runs by the clock on the wall
      ...JUMP_STRIP('gate-in', [1, 5, 10, 15, 19, 23, 27, 34]),
      { call: `(() => { document.getElementById('route').style.visibility = ''; return 'ok'; })()` },
      ...JUMP_OUT('dark', `(lines) => lines.includes('WRECK FIELD') && lines.length < 6`),
      ...JUMP_OUT('bright', `(lines) => lines.includes('STAR CORONA') && lines.length < 6`),
      ...JUMP_OUT('planet', `(lines) => lines.some((t) => t.startsWith('PLANET'))`),
      ...JUMP_OUT('low', `(lines) => lines.includes('STAR CORONA') && lines.length < 6`, { quality: 'low' }),
    ],
  },
  route: {
    describe: "the warp tunnel's route screen: the map with its boss marks, a boss card and a boss-less (final wave) card",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: ROUTE_WITH_BOTH(sector) },
      { settle: 4 },
      { wait: 1500 },
      { shot: 'map' },
      { call: FOCUS_CARD('boss') },
      { shot: 'boss-card' },
      { call: FOCUS_CARD('finale') },
      { shot: 'finale-card' },
    ],
  },
  'hired-front': {
    describe: 'a pilot of no side hired for a front line that the navy HIRER (compact, hegemony) pays: its route card, then its battle as it opens',
    steps: () => [
      { click: '#screen' }, { click: SIDE_CHOICE('compact') }, { wait: 400 },
      { call: `(() => { starwake.progress.side = null; return 'ok'; })()` },
      ...launchFromDock(1), ...invincible,
      ...[process.env.HIRER ?? 'compact'].flatMap((hired) => [
        { call: `(() => { // the first run seed whose sector 5 offers one this navy pays for, its card focused
          for (let seed = 1; seed < 100; seed++) {
            Object.assign(starwake.run, { seed, sector: 4 });
            starwake.jumpToSector(4);
            Object.assign(starwake.run, { seed, sector: 4 });
            if (!starwake.warpToRoute()) return 'FAIL: no route in mode ' + starwake.mode;
            for (const b of document.querySelectorAll('.route-dest')) { b.focus(); if (document.querySelector('.route-detail')?.textContent.includes('THE ${hired.toUpperCase()} PAYS')) return 'ok'; }
          }
          return 'FAIL: none offered';
        })()` },
        FRAMES(100), { wait: 1500 },
        { call: `(() => { [...document.querySelectorAll('.route-dest')].find((b) => { b.focus(); return document.querySelector('.route-detail')?.textContent.includes('THE ${hired.toUpperCase()} PAYS'); }); return 'ok'; })()` }, // (the focus may have moved while the cards came in)
        { shot: `${hired}-card` },
        { call: `(() => { [...document.querySelectorAll('.route-dest')].find((b) => { b.focus(); return document.querySelector('.route-detail')?.textContent.includes('THE ${hired.toUpperCase()} PAYS'); }).click(); starwake.settleJump(); return starwake.mode === 'playing' ? 'ok' : 'FAIL: still in ' + starwake.mode; })()` },
        { call: `starwake.jumpToSector(5, { planet: true, leg: 'surface', capital: null, battle: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: 9, front: { theirs: '${hired === 'compact' ? 'hegemony' : 'compact'}', hired: '${hired}', role: 'attack' } }) && starwake.sim.groundFight ? 'ok' : 'FAIL: no battle'` },
        { wait: 400 }, { call: `(() => { starwake.sim.invincible = true; return 'ok'; })()` }, FRAMES(240), { wait: 800 }, { shot: `${hired}-opens` },
      ]),
    ],
  },
  'route-map': {
    describe: "the warp screen's map after four sectors of a run, with three, four and five destinations (--side compact|hegemony|bloom, --size 390x844 for a phone)",
    steps: ({ side, sector }) => WARP_MAP(side, sector),
  },
  'route-map-none': {
    describe: 'the same for a pilot of no side',
    steps: ({ sector }) => WARP_MAP(null, sector),
  },
  planet: {
    describe: 'L: a planet surface (the first biome)',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { key: 'KeyL' },
      { settle: 3 },
      { shot: 'planet' },
    ],
  },
  'planet-down': {
    describe: 'a straight-down planet sector (its boss kept): it opens in orbit, the descent open at once',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: JUMP(sector, '{ planet: true, spaceWaves: 0 }', `starwake.sim.phase === 'descend'`) },
      { settle: 2 },
      { shot: 'arrival' },
    ],
  },
  'planet-waves': {
    describe: 'a planet sector of 3 space waves (its boss kept): the arrival line, the descent shut until they are down',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 4)), ...invincible, // 3 waves need a sector of 4 (the cap: an ordinary sector's less one)
      { call: JUMP(Math.max(sector, 4), '{ planet: true, spaceWaves: 3 }', 'starwake.sim.waveTotal === 3') },
      { settle: 2 },
      { shot: 'arrival' },
    ],
  },
  'two-guns-jump': {
    describe: "the third chapter's relic through a jump: the two guns joining as the ship goes through the gate and in the tunnel, and with it as it drops out",
    sheet: { columns: 4, kb: 400 },
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 },
      { call: `(() => { Object.assign(starwake.progress, { voyage: { heard: 12, done: 3 }, relic: 'twoguns' }); window.__shotReseed(window.__shotSeed); document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); return 'ok'; })()` },
      { call: `(() => { starwake.settleJump(); return starwake.sim.twoGuns ? 'ok' : 'FAIL: no guns'; })()` }, ...invincible, { settle: 4 },
      { call: THROUGH_GATE }, { call: `(() => { document.getElementById('route').style.visibility = 'hidden'; return 'ok'; })()` },
      ...JUMP_STRIP('in', [1, 5, 10, 19, 27, 50, 70, 90]),
      { call: `(() => { document.getElementById('route').style.visibility = ''; return 'ok'; })()` },
      ...JUMP_OUT('out', `(lines) => lines.length < 6`),
    ],
  },
  'two-guns': {
    describe: "the third chapter's relic: its row in Loadout, fitted, and the two guns joined at the ship's tail in the hangar",
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
      { call: `(() => { starwake.progress.voyage = { heard: 12, done: 3 }; return 'ok'; })()` },
      { click: '.dock-tab[data-tab="shop"]' }, { click: '.dock-tab[data-tab="loadout"]' }, { wait: 500 },
      { click: '.relics .card:nth-child(3)' }, { wait: 500 }, { shot: 'fitted' },
      { click: '#dock-tab-shop' }, { wait: 600 }, { click: '.shop-cat[data-cat="ships"]' }, { wait: 1600 }, { shot: 'hangar' },
    ],
  },
  berth: {
    describe: "the last chapter's relic: the five relics in Loadout with the berth fitted, the sector a run then begins in, and the last sector's card offered again for a side whose ending is not had",
    steps: () => [
      { click: '#screen' }, { click: SIDE_CHOICE('hegemony') }, { wait: 600 },
      { call: `(() => { starwake.progress.voyage = { heard: 20, done: 5, ship: true, seen: true, ends: ['compact'] }; return 'ok'; })()` },
      { click: '.dock-tab[data-tab="shop"]' }, { click: '.dock-tab[data-tab="loadout"]' }, { wait: 500 },
      { click: '.relics .card:nth-child(5)' }, { wait: 700 }, { shot: 'loadout' },
      ...launchFromDock(1), ...invincible, { call: `starwake.run.sector === 4 && starwake.run.skipped === 3 ? 'ok' : 'FAIL: sector ' + starwake.run.sector` }, { shot: 'begins' },
      { call: `starwake.jumpToSector(5) || 'FAIL'` }, { settle: 1 }, { call: `starwake.run.bossless = 0, 'no boss owed'` }, // (a run owed a boss is not offered the story's: by the seed, this one may be)
      { call: `starwake.warpToRoute() ? 'ok' : 'FAIL: no route'` }, { wait: 200 }, FRAMES(95), { wait: 2200 },
      { call: `/An ending you have not had/i.test(document.getElementById('route').innerText) ? 'ok' : 'FAIL: it is not offered'` }, { shot: 'again' },
    ],
  },
  relic: {
    describe: "the first chapter's relic: its row in Loadout, fitted, and the route screen with the gate key's button, before and after it is used",
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
      { call: `(() => { starwake.progress.voyage = { heard: 4, done: 1 }; return 'ok'; })()` },
      { click: '.dock-tab[data-tab="shop"]' }, { click: '.dock-tab[data-tab="loadout"]' }, { wait: 500 },
      { click: '.relics .card' }, { wait: 700 }, { shot: 'loadout' },
      { click: '.dock-tab[data-tab="war"]' }, { wait: 700 }, { shot: 'war' },
      ...launchFromDock(1), ...invincible,
      { call: `starwake.warpToRoute() ? 'ok' : 'FAIL: no route'` }, { wait: 200 }, FRAMES(95), { wait: 2200 }, { shot: 'route' },
      { call: `(() => { document.querySelector('.route-redraw').click(); return document.querySelector('.route-redraw') ? 'FAIL: still there' : 'ok'; })()` }, FRAMES(60), { wait: 1500 }, { shot: 'redrawn' },
    ],
  },
  'gate-ring': {
    describe: 'the gate of an ordinary sector (a boss-less sector 5) as it opens: before the first chapter, then lit, the light a third round, nearly round and settled, under a dark, a bright and a red sky',
    steps: ({ side }) => {
      const story = (done) => `voyage: { ...starwake.run.voyage, heard: 4, done: ${done} }`;
      const opens = { call: `(() => { const sw = starwake; for (let i = 0; i < 150 && !sw.sim.gate; i++) { sw.sim.killAllEnemies(); sw.advance(2); } const { gate, player: { flight: f } } = sw.sim; if (!gate) return 'FAIL: no gate, ' + sw.sim.phase;
        f.position.copy(gate.pos).addScaledVector(gate.normal, 110); f.velocity.set(0, 0, 0); f.throttle = 0; f.quaternion.setFromUnitVectors(new f.position.constructor(0, 0, -1), gate.normal.clone().negate()); sw.aim.reset(f.quaternion); return 'ok'; })()` };
      return [
        ...launchRun(side, 5), ...invincible,
        ...Object.entries(SKIES).flatMap(([sky, seed]) => (sky === 'dark' ? [0, 1] : [1]).flatMap((done) => [
          { call: JUMP(5, `{ boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seed}, ${story(done)} }`, `starwake.sim.lit === ${done === 1}`) },
          opens, ...(done ? [FRAMES(34), { shot: `${sky}-third` }, FRAMES(50), { shot: `${sky}-round` }, FRAMES(120), { shot: `${sky}-stays` }] : [FRAMES(60), { shot: `${sky}-before` }]),
        ])),
      ];
    },
  },
  'small-things': {
    describe: 'what floats and is small: enemy mines asleep, awake and about to blow, close by, 60 and 200 off, the three pickups and a seed near and at 60, and the gate from 110, 350 and 700 off and as a warp hole, over a dark, a bright and a red sky at High and (dark) Low',
    sheet: { columns: 3, kb: 900 },
    steps: ({ side }) => {
      const clear = `const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor; for (const e of sim.enemies) e.alive = false; for (const a of sim.asteroids) if (a.pos.y > -5000) a.pos.y -= 9000; sim.phaseTimer = Infinity; sim.ordnance.forEachActive((o) => { Object.defineProperty(o, 'target', { configurable: true, writable: true, enumerable: true, value: null }); sim.ordnance.kill(o); }); for (const p of sim.pickups) p.alive = false; sim.gate = null; for (let k = 0; k < 90; k++) sw.advance(1 / 60);
        f.velocity.set(0, 0, 0); f.throttle = 0; const fwd = new V(0, 0, -1).applyQuaternion(f.quaternion), right = new V(1, 0, 0).applyQuaternion(f.quaternion), up = new V(0, 1, 0).applyQuaternion(f.quaternion), at = (d, x, y) => f.position.clone().addScaledVector(fwd, d).addScaledVector(right, x).addScaledVector(up, y);`;
      const mines = (d, gap, owner = 'enemy') => ({ call: `(() => { ${clear}
        const mark = { id: -7, alive: true, radius: 2, flight: { position: null, velocity: new V() } }, lay = (x, target, near) => { const pos = at(${d}, x, ${gap} * 0.55), o = sim.ordnance.spawn({ kind: 'mine', pos, vel: new V(), damage: 0, blast: 18, fuse: 12, arm: 0, life: 25, reach: 0, speed: 0, accel: 0, chase: 0, owner: '${owner}', source: -1 }); const after = target ? { ...mark, flight: { position: pos.clone().addScaledVector(up, near ? 20 : 80), velocity: new V() } } : null; Object.defineProperty(o, 'target', { configurable: true, get: () => after, set() {} }); };
        lay(-${gap}, false); lay(0, true, false); lay(${gap}, true, true); sw.advance(1 / 60); return 'ok'; })()` });
      const drops = (d, gap) => ({ call: `(() => { ${clear} ['hull', 'credits', 'consumable', 'seed'].forEach((kind, i) => sim.addPickup(kind, at(${d}, (i - 1.5) * ${gap}, ${gap} * 0.6), new V(), false, kind === 'consumable' ? 'scanner' : null)); sw.advance(1 / 60); return 'ok'; })()` });
      const gate = (d, how = 'show') => ({ call: `(() => { ${clear} const g = { pos: at(${d}, 0, ${d} * 0.04), normal: fwd.clone().negate().addScaledVector(right, 0.45).normalize(), radius: 30, hole: ${how === 'hole'}, lit: false }; sim.gate = g; const drain = sim.drainEvents; sim.drainEvents = () => { sim.drainEvents = drain; return [...drain.call(sim), { type: 'gateOpen', pos: g.pos.clone(), hole: g.hole }]; }; for (let k = 0; k < 150; k++) sw.advance(1 / 60); return 'ok'; })()` });
      const all = (name) => [
        mines(26, 7), { shot: `${name}-mines-26` }, mines(60, 9), { shot: `${name}-mines-60` }, mines(200, 22), { shot: `${name}-mines-200` },
        drops(22, 5), { shot: `${name}-drops-22` }, drops(60, 9), { shot: `${name}-drops-60` },
        gate(110), { shot: `${name}-gate-110` }, gate(350), { shot: `${name}-gate-350` }, gate(700), { shot: `${name}-gate-700` },
        ...(name === 'dark' ? [gate(110, 'hole'), { shot: `${name}-gate-hole` }] : []),
      ];
      const into = (seed) => ({ call: JUMP(5, `{ boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seed} }`, 'true') }); // (a gate once open stands till the next sector: it comes last in each)
      return [
        ...launchRun(side, 5), ...invincible,
        ...Object.entries(SKIES).flatMap(([sky, seed]) => [
          into(seed), FRAMES(240), ...all(sky),
        ]),
        into(SKIES.dark), FRAMES(240), mines(26, 7, 'player'), { shot: 'yours-26' }, mines(60, 9, 'player'), { shot: 'yours-60' }, // your own mines, then a gate that stands dead (the road's end)
        ...[45, 110, 350].flatMap((d) => [into(SKIES.dark), FRAMES(240), { call: `(() => { ${clear} const was = sim.starwake, { mission } = sim; sim.mission ??= { beaten: 0 }; sim.starwake = { dark: 0, road: { again: { near: 0, hunting: false }, communion: null, stars: { window: { front: 0 } } }, ending: { goesOn: 0, gate: { pos: at(${d}, 0, ${d} * 0.04), normal: fwd.clone().negate().addScaledVector(right, 0.45).normalize(), radius: 30 } } }; try { sw.advance(1 / 60); } catch (e) { return 'FAIL: ' + e.message; } finally { sim.starwake = was; sim.mission = mission; } sw.advance(1 / 60); return 'ok'; })()` }, { shot: `dead-${d}` }]),
        into(SKIES.dark), FRAMES(240), { call: `starwake.gfx.setQuality('low') ?? 'ok'` },
        mines(60, 9), { shot: 'low-mines-60' }, drops(22, 5), { shot: 'low-drops-22' }, gate(110), { shot: 'low-gate-110' },
      ];
    },
  },
  'convoy-look': {
    describe: "an escort's convoy, near, from beside it as you start, and far, over a dark, a bright and a red sky at High and (dark) Low; then two of it shot up, and one as it is lost (SKY=dark for one sky)",
    sheet: { columns: 3, kb: 900 },
    steps: ({ side }) => {
      const only = process.env.SKY?.split(',') ?? Object.keys(SKIES);
      // Beside freighter `n`, `x` to its right, `y` over it and `z` behind it, looking at `to` in the same frame, all else gone.
      const by = (n, [x, y, z], to = [0, 0, 0]) => ({ call: `(() => { const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, ship = sim.freighters[${n}]; for (const e of sim.enemies) e.alive = false; for (const a of sim.asteroids) if (a.pos.y > -5000) a.pos.y -= 9000; sim.phaseTimer = Infinity;
        const at = (p) => new V(...p).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), M = sw.gfx.camera.matrix.constructor;
        for (let k = 0; k < 20; k++) { f.position.copy(at([${x}, ${y}, ${z}])); f.velocity.set(0, 0, 0); f.throttle = 0; f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, at([${to}]), new V(0, 1, 0))); sw.aim.reset(f.quaternion); sw.advance(1 / 60); }
        return sim.freighters.map((s) => s.plan.design + ' ' + s.radius.toFixed(2)).join(', '); })()` });
      const into = (seed) => [{ call: JUMP(5, `{ boss: null, planet: false, twist: null, battle: null, capital: null, mix: { kind: 'escort', wing: 0 }, sectorSeed: ${seed} }`, 'starwake.sim.freighters.length === 3') }, FRAMES(300)];
      const hull = (share) => ({ call: `(() => { starwake.sim.freighters.forEach((s, i) => { if (i < 2) { s.dmg.shield = 0; s.dmg.hull = s.dmg.hullMax * ${share}; } }); starwake.advance(1 / 30); return 'ok'; })()` });
      const views = (name) => [by(0, [-26, 11, -24], [0, 0, 2]), { shot: `${name}-near` }, by(0, [-110, 16, 10], [0, 0, 34]), { shot: `${name}-beside` }, by(0, [-330, 60, 150], [0, 0, 34]), { shot: `${name}-far` }];
      return [
        ...launchRun(side, 5), ...invincible,
        ...only.flatMap((sky) => [...into(SKIES[sky]), ...views(sky)]),
        ...[55, 35, 15].flatMap((share) => [hull(share / 100), FRAMES(24), by(0, [-24, 15, 20]), { shot: `hurt-${share}-lead` }, by(1, [-24, 15, 20]), { shot: `hurt-${share}-second` }]),
        by(0, [-30, 15, 24]), { call: `starwake.sim.wakeWreck(starwake.sim.freighters[0]) ?? 'ok'` }, FRAMES(20), { shot: 'lost' }, FRAMES(70), { shot: 'lost-later' },
        ...into(SKIES.dark), { call: `starwake.gfx.setQuality('low') ?? 'ok'` }, ...views('low').slice(0, 4),
      ];
    },
  },
  'surface-gate': {
    describe: "a boss-less sector's surface (L): the ground targets down, the sector clear, its gate open over the ground",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: JUMP(sector, '{ boss: null }', 'starwake.run.boss === null') },
      { key: 'KeyL' },
      { settle: 1 },
      { shot: 'surface' },
      { call: TARGETS_DOWN },
      { settle: 2 },
      { shot: 'gate' },
    ],
  },
  sites: {
    describe: "every open biome's sites (the six layouts and the alien nests), each from its way in (sector 9 up)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible,
      ...OPEN_BIOMES.flatMap((biome) => [
        ...SURFACE(biome),
        { settle: 1 },
        ...[0, 1, 2].flatMap((i) => [{ call: LOOK_AT_SITE(`sites[${i}]`) }, { shot: `${biome}-${i}` }]),
      ]),
    ],
  },
  storms: {
    describe: "a desert's walls of dust and tornadoes: on open sand, across a mesa, at the edge, inside, two at once, from afar; High and then Low (VIEWS=open,near for some of them; add --gpu)",
    steps: ({ side, sector }) => {
      const views = [
        ['open', PUT_STORMS('open', [[0, 0]]), LOOK_AT_STORM('open', [640, 95, -200], [0, 145, 0])],
        ['mesa', PUT_STORMS('mesa', [[0, 0]]), LOOK_AT_STORM('mesa', [640, 95, -200], [0, 145, 0])],
        ['near', PUT_STORMS('open', [[0, 0]]), LOOK_AT_STORM('open', [260, 65, 20], [0, 80, 0])],
        ...[230, 165, 135, 100].map((x, k) => [`entry-${k + 1}`, PUT_STORMS('open', [[0, 0]]), LOOK_AT_STORM('open', [x, 65, 20], [0, 60, 60])]),
        ['along', PUT_STORMS('open', [[0, 0]]), LOOK_AT_STORM('open', [210, 60, -420], [120, 90, 300])],
        ['inside', PUT_STORMS('open', [[0, 0]]), LOOK_AT_STORM('open', [60, 40, 0], [400, 20, 60])],
        ['over', PUT_STORMS('open', [[0, 0]]), LOOK_AT_STORM('open', [420, 480, -300], [0, 200, 0])],
        ['tornado', PUT_STORMS('open', [], [[0, 0]]), LOOK_AT_STORM('open', [560, 85, -160], [0, 215, 0])],
        ['tornado-near', PUT_STORMS('open', [], [[0, 0]]), LOOK_AT_STORM('open', [170, 40, -40], [0, 90, 0])],
        ['two', PUT_STORMS('open', [[-320, -160], [-80, 620]], [[60, 230]]), LOOK_AT_STORM('open', [700, 120, 60], [0, 150, 150])],
        ['afar', PUT_STORMS('open', [[-700, -260]], [[-450, 260]]), LOOK_AT_STORM('open', [700, 120, 0], [0, 190, 0])],
      ];
      const only = process.env.VIEWS && process.env.VIEWS.split(',');
      const shots = (as) => views.filter(([name]) => !only || only.includes(name)).flatMap(([name, put, look]) => [{ call: put }, { call: look }, { shot: `${name}${as}` }]);
      return [...launchRun(side, sector ?? 9), ...invincible, ...SURFACE('desert'), { settle: 1 }, { call: STORM_PLACES }, ...shots(''), QUALITY('low'), ...shots('-low')];
    },
  },
  'bloom-flyers': {
    describe: 'the Bloom\'s striker, gunner and shutter: beside a gunboat, at rest, warning, firing (ROLES=striker,gunner,shutter; BIOME=desert for over a planet; add --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 6)), ...invincible, ...(process.env.BIOME ? [...SURFACE(process.env.BIOME), CALM] : []),
      ...(process.env.ROLES?.split(',') ?? ['striker', 'gunner', 'shutter']).flatMap((role) => [
        BY_FLYER(role, 65, 24, 7, 'true', { beside: true }), { shot: `${role}-beside` }, BY_FLYER(role, 150, 24, 7, 'true', { beside: true, least: 5 }), { shot: `${role}-behind` }, RUN_JS('for (const o of starwake.sim.enemies) o.alive = false'),
        ...{
          striker: [['line', 0, 90, 14, "a.mode === 'line' && a.charge > 0.6"], ['fires', 40, 40, 8, "a.mode === 'line' && a.timer < 0.02"], ['shot', 40, 40, 8, "a.mode === 'rest'", 2]],
          gunner: [['lamps', 0, 70, 8, "a.mode === 'lamps' && a.charge > 0.6"], ['fires', 25, 60, 10, "a.mode === 'fire' && a.clock > 0.8"], ['close', 60, 26, 4, "a.mode === 'fire'"]],
          shutter: [['shut', 20, 34, 6, 'true'], ['full', 0, 34, 6, 'a.load = 0.9', 40], ['opens', 0, 34, 6, "(a.mode === 'shut' && (a.load = 1), a.mode === 'opens' && a.open > 0.7)"], ['throws', 30, 60, 10, "a.mode === 'bare'", 2]],
        }[role].flatMap(([name, turn, far, up, until, least = 30]) => [BY_FLYER(role, turn, far, up, until, { least }), { shot: `${role}-${name}` }]),
        RUN_JS('for (const o of starwake.sim.enemies) o.alive = false'),
      ]),
    ],
  },
  warden: {
    describe: 'a warden at its site: waiting low, up at 300 with its lamps lit, close to its plough, and from behind and above (BIOMES=desert,ice for some; add --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...(process.env.BIOMES?.split(',') ?? ['desert', 'ice', 'lava']).flatMap((biome) => [
        FIND_WARDEN(biome),
        ...[['waits', 0, 560, 90], ['at-300', 10, 300, 40, "a.mode === 'lamps' && a.charge > 0.6", 200], ['plough', 25, 90, 14, "a.mode === 'burst'"], ['behind', 150, 60, 26, 'true', 10]]
          .flatMap(([name, ...v]) => [BY_WARDEN(...v), { shot: `${biome}-${name}` }]),
      ]),
    ],
  },
  airfield: {
    describe: 'a planet\'s airfield: from afar, its sheds and lamps, one rolling out, one off its ramp, half its lamps dark, its end and what is left (HOLDERS=hegemony,compact,rogue, BIOMES=desert,ice,rocky, one each; VIEWS; add --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...(process.env.HOLDERS?.split(',') ?? ['hegemony', 'compact', 'rogue']).flatMap((holder, i) => {
        const biome = (process.env.BIOMES?.split(',') ?? ['desert', 'ice', 'rocky'])[i], only = process.env.VIEWS?.split(',');
        return [
          FIND_AIRFIELD(biome, holder === 'rogue' ? null : holder),
          ...[
            ['afar', [330, 130, -260], [0, 0, 10]], ['front', [120, 42, -70], [-10, 6, 22]], ['above', [60, 170, 40], [2, 0, 12]], ['sheds', [52, 16, 34], [-14, 6, 22]],
            ['rolls', [46, 12, -4], [-6, 5, 24], 'sim.enemies.some((o) => o.onStrip && o.flight.velocity.length() > 11)', "d.send('dart', 4)"],
            ['ramp', [70, 14, -130], [18, 10, -60], 'sim.enemies.some((o) => o.onStrip && o.flight.velocity.length() > 70)'], ['half', [60, 20, 60], [-14, 8, 20], 'd.left <= 7', "d.send('dart', 4)"],
            ['goes', [130, 50, -60], [-10, 6, 22], 'd.down > 1.2', 'kill()'], ['falls', [90, 34, 110], [-10, 10, 40], 'd.down > 3.4'], ['ruin', [100, 40, -60], [-10, 4, 22], 'd.down > 12'],
          ].filter(([name]) => !only || only.includes(name)).flatMap(([name, ...v]) => [BY_AIRFIELD(...v), { shot: `${holder}-${name}` }]),
        ];
      }),
    ],
  },
  walker: {
    describe: 'a great walker on its beat: from afar, near by, close in and from its flank (BIOMES=desert,ice,rocky, WALKERS=siege,keep,gantry; add --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...(process.env.WALKERS?.split(',') ?? ['siege']).flatMap((id) => (process.env.BIOMES?.split(',') ?? ['desert']).flatMap((biome) => [
        ...SURFACE(biome), { key: 'Tab+Backquote', until: `starwake.sim.walker?.id === '${id}'`, max: 4 }, CALM, { settle: 1 },
        ...[['afar', 40, 760, 130, 110], ['near', -35, 330, 120, 80], ['close', 25, 190, 60, 70], ['flank', 95, 240, 90, 70]].flatMap(([name, ...v]) => [BY_WALKER(...v), { shot: `${id}-${biome}-${name}` }]),
      ])),
    ],
  },
  walkerfight: {
    describe: 'the siege gun fighting: its line on you, its shot, its cone, its stamp, its missiles, knees out, its core open and its fire, and its fall (BIOMES as walker; add --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...SURFACE(process.env.BIOMES ?? 'desert'), { key: 'Tab+Backquote', until: "starwake.sim.walker?.id === 'siege'", max: 4 }, CALM, { settle: 1 },
      ...[
        ['line', [], 'a.lines[0] && a.lines[0].t < 1.2', 4, 420, 90, 90], ['stopped', [], 'a.still()', 4, 420, 90, 90], ['shot', [], 'starwake.sim.time - w.kicked < 0.12 && starwake.sim.time > w.kicked', 25, 330, 120, 80],
        ['cone', [], 'a.lit.cone > 0.8', 8, 200, 80, 80], ['stamp', [], 'a.ring && a.ring.r > 60', 60, 118, 45, 60], ['hatches', [], 'a.lit.missiles > 0.8', 200, 130, 260, 80, 40],
        ['knee', [0], 'w.gait.legs[0].fold > 0.9', 30, 260, 90, 60], ['open', [3, 4], 'w.open && w.gait.legs[4].fold >= 1 && w.attacks.lit.vents < 0', 150, 210, 110, 45], ['vent', [], 'a.vent', 150, 170, 80, 45, 60],
        ['falling', 'core', 'w.gait.dying > 1.6', 40, 300, 110, 45], ['down', [], 'w.settled', 40, 300, 110, 30],
      ].flatMap(([name, ...v]) => [WALKER_FIGHT(...v), { shot: name }]),
    ],
    },
  diverfight: {
    describe: "the diving warship: under water, its missiles, a spout, coming up, its guns, its vents open, its steam, a gun house gone, and its end (add --gpu)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...SURFACE('ocean'), { key: 'Tab+Backquote', until: 'starwake.sim.diver', max: 4 }, CALM, { settle: 1 },
      ...[
        ['under', 'w.stage === "under" && w.clock > 4', 60, 260, 90, 10], ['rings', 'a.lit.missiles > 0.8 && w.under', 60, 260, 90, 0], ['spout', 'a.spouts[0] && a.spouts[0].t < 0.35 && a.spouts[0].t > 0', 40, 330, 90, 0], ['column', 'a.spouts[0] && a.spouts[0].t < -0.3', 40, 330, 90, 0],
        ['rising', 'w.stage === "under" && w.clock > 6 && w.depth < 0.45', 60, 230, 70, 10], ['guns', 'w.stage === "guns" && sim.time - Math.max(...w.kicked) < 0.1', 70, 230, 70, 10], ['vents', 'w.stage === "open" && w.lids >= 1 && w.clock > 16', 110, 170, 90, 14], ['steam', 'a.steam && a.steam.t > 0.35', 110, 260, 100, 14],
        ['house', 'w.stage === "guns" && w.clock > 9', 40, 200, 80, 10, 'fore'], ['breaking', 'w.mode === "dead" && sim.time - w.sunkAt > 3.5', 80, 260, 80, 0, 'core'], ['sinking', 'w.mode === "dead" && sim.time - w.sunkAt > 7', 80, 260, 80, 0], ['oil', 'w.settled', 80, 300, 110, 0],
      ].flatMap(([name, ...v]) => [DIVER_FIGHT(...v), { shot: name }]),
    ],
  },
  fortfight: {
    describe: 'the sky fortress fighting: at its work, its guns, the ring where its flak will burst, its rockets\' lids and its rockets, its missiles, its jaws and its fighters, its beam\'s line and its beam, one fan out, its core bare, and breaking up (BIOMES=city,lava,gas, default the city; add --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...(process.env.BIOMES?.split(',') ?? ['city']).flatMap((biome) => [...(biome === 'gas' ? GAS_KEY : SURFACE(biome)), { key: 'Tab+Backquote', until: 'starwake.sim.fort', max: 4 }, CALM, { settle: 1 }, ...[
        ['guns', 'a.lit.guns > 0.45', 60, 330, 60], ['flak', 'a.lit.flak > 0.8', 40, 420, 90], ['jaws', 'w.launching && a.ships.length > 0 && sim.time > 0', 12, 330, 30, -10], ['rockets', 'w.rockets.spent > 0.5', 50, 300, 210, 20], ['missiles', 'a.lit.missiles > 1', 40, 150, 260, 20],
        ['line', 'a.beam && !a.beam.burns && a.lit.beam > 1.3', 70, 200, -190, -60], ['beam', 'a.beam?.burns > 0 && a.beam.burns < 0.9', 70, 200, -190, -60], ['fan', '!w.fans[0].alive && w.fans[1].alive', -50, 300, 80, 0, [0]], ['bare', 'w.place.sunk > 85', -60, 260, -150, -60, [0, 1]],
        ['breaking', 'w.mode === "dead" && sim.time - w.diedAt > 3.4', -40, 420, 60, 0, 'core'],
      ].flatMap(([name, ...v]) => [FORT_FIGHT(...v), { shot: `${biome}-${name}` }])]),
    ],
  },
  keepfight: {
    describe: "the Keep fighting: two of its guns on you, its flak and its ring, its crown's missiles, a gun out, its wheel's lines and its wheel, knees out, its core open and its fire, and its fall (BIOMES as walker; add --gpu)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...SURFACE(process.env.BIOMES ?? 'ice'), { key: 'Tab+Backquote', until: "starwake.sim.walker?.id === 'keep'", max: 4 }, CALM, { settle: 1 },
      ...[
        ['guns', [], 'a.pair.length > 1 && a.lit.guns > 0.8', 20, 230, 110, 80], ['flak', [], 'a.lit.flak > 0.6', 60, 300, 130, 90], ['crown', [], 'a.salvo > 0.5 && a.salvo < 1', 100, 300, 160, 130], ['missiles', [], 'a.salvo === 1', 100, 420, 200, 120],
        ['gun', [10, 11], 'starwake.sim.time > 0', -100, 200, 100, 70, 2.5], ['lines', [0], 'a.lit.wheel > 1.4', -40, 380, 150, 80, 60], ['wheel', [], 'a.wheel && a.wheel.t > 1.6', -40, 420, 230, 60, 60],
        ['open', [2, 3], 'w.open && w.gait.legs[3].fold >= 1 && a.lit.vents < 0', 150, 230, 130, 70], ['vent', [], 'a.vent', 150, 190, 130, 90, 60],
        ['falling', 'core', 'w.gait.dying > 1.9', 40, 320, 110, 60], ['down', [], 'w.settled', 40, 320, 130, 30],
      ].flatMap(([name, ...v]) => [WALKER_FIGHT(...v), { shot: name }]),
    ],
  },
  gantryfight: {
    describe: "the gantry fighting: its sweep's line following you, stopped with the way it will go, and the beam; its rockets, its curtain's box and its fire, its beam gun out, its missiles, knees out, its core open, and its fall (BIOMES as walker, GANTRY=beam,rockets for some; add --gpu)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector ?? 0, 8)), ...invincible,
      ...SURFACE(process.env.BIOMES ?? 'desert'), { key: 'Tab+Backquote', until: "starwake.sim.walker?.id === 'gantry'", max: 4 }, CALM, { settle: 1 },
      ...[
        ['line', [], 'a.lit.sweep > 0.4 && a.lines[0] && !a.lines[0].stopped', 15, 330, 110, 80], ['stopped', [], 'a.lines[0]?.stopped && a.lines[0].t < 0.7', 15, 330, 110, 80],
        ['beam', [], 'a.sweep && a.sweep.t > 0.35', 15, 330, 110, 80], ['level', [], 'a.sweep && a.sweep.t > 0.55', 15, 330, 110, 80], ['under', [], 'a.sweep && a.sweep.t > 0.6', 40, 300, 60, 80],
        ['racks', [], 'a.lit.rockets > 1.2', 6, 260, 100, 100], ['rockets', [], 'a.rockets === 1 && (window.__left ??= starwake.sim.time) < starwake.sim.time - 1', 6, 330, 110, 90], ['box', [], 'a.lit.curtain > 1', 180, 86, 45, 50, 60], ['curtain', [], 'a.curtain && a.curtain.t > 0.6', 180, 86, 45, 50, 60],
        ['gun', [10], 'starwake.sim.time > 0', 30, 200, 90, 70, 2.5], ['missiles', [], 'a.lit.missiles > 0.8', 180, 330, 230, 90, 40],
        ['open', [0, 1, 2], 'w.open && w.gait.legs[0].fold >= 1 && a.lit.vents < 0', 150, 230, 130, 60], ['vent', [], 'a.vent', 150, 190, 130, 80, 60],
        ['falling', 'core', 'w.gait.dying > 1.9', 40, 320, 110, 60], ['down', [], 'w.settled', 40, 320, 130, 30],
      ].filter(([name]) => !process.env.GANTRY || process.env.GANTRY.split(',').includes(name)).flatMap(([name, ...v]) => [WALKER_FIGHT(...v), { shot: name }]),
    ],
  },
  grounds: {
    describe: 'every planet from the pilot\'s seat, the same places every run: out of the clouds, at fighting height, low, into the sun and by a target (GROUNDS=desert,ice for some, VIEWS=low,fight for some; add --gpu)',
    steps: ({ side, sector }) => {
      const only = process.env.GROUNDS?.split(',') ?? [...OPEN_BIOMES, 'city'], views = process.env.VIEWS?.split(',') ?? ['clouds', 'fight', 'low', 'sun', 'target'];
      // By a site: degrees round it from the sun, how far off, how high over the ground, and how far over it to look.
      const VIEW = { clouds: [150, 1000, 430, 20], fight: [130, 620, 190, 20], low: [100, 420, 24, 26], sun: [195, 420, 60, 40], target: [60, 170, 60, 6] };
      return [
        ...launchRun(side, Math.max(sector, 9)), ...invincible, HUD_OFF,
        ...only.flatMap((biome) => [
          { call: `starwake.jumpToSector(starwake.run.sector, { twist: null, battle: null, capital: null, sectorSeed: ${seedFor('belt', 4242)} }) ? 'ok' : 'FAIL: jumpToSector refused'` },
          ...SURFACE(biome),
          ...views.flatMap((name) => [{ call: BY_SITE(...VIEW[name]) }, HUD_OFF, { wait: 60 }, { shot: `${biome}-${name}` }]),
        ]),
      ];
    },
  },
  landmarks: {
    describe: "the landmarks drawn with the ship kit, each from afar, near by and from its other side, your ship beside it for size (KINDS=ring,needles for some of them, or wreck,ribcage,rig, the three older ones; add --gpu)",
    steps: ({ side, sector }) => {
      const kinds = { ring: ['desert', [60, 460, 100, 110], [330, 200, 150, 100], [150, 330, 60, 120]], walker: ['desert', [60, 270, 80, 30], [20, 150, 60, 20], [180, 130, 55, 20]],
        warship: ['ocean', [110, 270, 60, 40], [0, 170, 50, 45], [200, 260, 50, 40]], needles: ['ocean', [60, 520, 110, 130], [20, 170, 120, 130], [180, 300, 120, 150]],
        dish: ['rocky', [25, 420, 190, 70, true], [-15, 230, 150, 50, true], [100, 230, 110, 60, true]], digger: ['rocky', [70, 420, 130, 80, true], [35, 270, 90, 70, true], [215, 270, 110, 80, true]],
        icebound: ['ice', [70, 420, 80, 40, true], [50, 230, 80, 35, true], [215, 200, 90, 40, true]], drill: ['ice', [60, 520, 100, 110], [330, 230, 100, 110], [180, 170, 130, 120]],
        foundry: ['lava', [20, 520, 110, 90, true], [35, 250, 110, 90, true], [205, 200, 60, 90, true]], dam: ['lava', [25, 480, 130, 70, true], [-20, 290, 90, 80, true], [140, 330, 190, 60, true]],
        bowl: ['city', [20, 520, 150, 60, true], [-35, 300, 170, 50, true], [150, 330, 110, 70, true]], split: ['city', [60, 520, 130, 140, true], [10, 230, 140, 150, true], [180, 170, 60, 130, true]],
        elder: ['forest', [70, 560, 120, 130, true], [30, 300, 130, 130, true], [200, 130, 80, 80, true]],
        shell: ['alien', [90, 520, 110, 100, true], [50, 260, 110, 90, true], [235, 260, 160, 100, true]], stalk: ['alien', [80, 520, 100, 130, true], [40, 260, 90, 140, true], [10, 120, 60, 170, true]],
        wreck: ['rocky', [60, 520, 100, 110], [330, 220, 110, 100], [180, 300, 110, 90]], ribcage: ['ice', [60, 520, 100, 110], [330, 220, 110, 100], [180, 300, 110, 90]], rig: ['lava', [60, 520, 100, 110], [330, 220, 110, 100], [180, 300, 110, 90]],
        arcology: ['city', [20, 620, 180, 180, true], [-30, 260, 150, 170, true], [150, 300, 240, 200, true]], swallowed: ['alien', [70, 500, 120, 90, true], [30, 290, 100, 80, true], [225, 300, 140, 90, true]] };
      const only = process.env.KINDS?.split(',') ?? Object.keys(kinds);
      return [
        ...launchRun(side, Math.max(sector, 9)), ...invincible,
        ...only.flatMap((kind) => {
          const [biome, ...views] = kinds[kind];
          return [FIND_LANDMARK(biome, kind), CALM, { settle: 1 }, ...views.flatMap((v, i) => [BY_LANDMARK(...v), { shot: `${kind}-${['afar', 'near', 'behind'][i]}` }])];
        }),
      ];
    },
  },
  skies: {
    describe: "every planet's clouds from low down, among them and above them, and its war further off; High and then Low (BIOMES=ocean,city for some of them; add --gpu)",
    steps: ({ side, sector }) => {
      const at = (x, up, z) => `{ x: ${x}, y: starwake.sim.terrain.mean + ${up}, z: ${z} }`;
      const smoke = "(() => { const m = starwake.gfx.scene.getObjectByName('far war'); if (!m) throw new Error('no far war'); const { aAt } = m.geometry.attributes; return [aAt.getX(0), aAt.getZ(0)]; })()";
      const views = [
        ['low', LOOK(at(0, 170, 600), at(100, 280, 0))],
        ['among', LOOK(at(0, 480, 600), at(-300, 470, 0))],
        ['above', LOOK(at(0, 740, 900), at(0, 330, 0))], // LOOK stands your ship behind the camera: any higher and it leaves for orbit
        ['war', LOOK(`((s) => (${at('s[0] * 0.4', 230, 's[1] * 0.4')}))(${smoke})`, `((s) => (${at('s[0]', 420, 's[1]')}))(${smoke})`)],
      ];
      const shots = (biome, as) => views.flatMap(([name, look]) => [{ call: look }, { shot: `${biome}-${name}${as}` }]);
      const biomes = process.env.BIOMES?.split(',') ?? ['rocky', 'ice', 'desert', 'lava', 'ocean', 'city', 'alien'];
      return [
        ...launchRun(side, Math.max(sector, 9)), ...invincible,
        ...biomes.flatMap((biome) => [...SURFACE(biome), CALM, { settle: 1 }, ...shots(biome, ''), QUALITY('low'), ...shots(biome, '-low'), QUALITY('high')]),
      ];
    },
  },
  'forest-card': {
    describe: 'a forest on the route: its symbol on the map and its card',
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, { call: CARD_SAYING(Math.max(sector, 4), '/PLANET · FOREST/') }, { settle: 4 }, { wait: 1200 }, { shot: 'card' }],
  },
  'rogue-card': {
    describe: 'rogue space on the route: its picture on the map and its card, coming in with the comms, the shore, the boss over it (WIDE=1: the page in a wide font; `--seed` another run)',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      ...(process.env.WIDE ? [{ call: `(() => { const s = document.createElement('style'); s.textContent = '* { font-family: Verdana, sans-serif !important; }'; document.head.append(s); return 'ok'; })()` }] : []),
      { call: CARD_SAYING(Math.max(sector, 4), '/ROGUE SPACE/') }, { settle: 4 }, { wait: 1200 }, { shot: 'card' }, FRAMES(100), { wait: 300 },
      { call: `(() => { [...document.querySelectorAll('.route-dest')].find((b) => /Rogue space/.test(b.getAttribute('aria-label'))).click(); starwake.settleJump(); return starwake.run.rogue && starwake.sim.plan.litter ? 'ok' : 'FAIL: not there'; })()` },
      FRAMES(320), { shot: 'arrival' },
      ...(process.env.CARD_ONLY ? [] : [
        // The rest as it is flown: down through its air with its waves done, up again with its yards broken, its boss killed, out by the gate, to a sector that is none.
        { call: `(() => { const sw = starwake, { sim } = sw; if (!sw.run.planet) return 'its space alone';
          for (let i = 0; i < 40 && sim.phase !== 'descend'; i++) { sim.skipWave(); sim.killAllEnemies(); sw.advance(1); }
          if (sim.phase !== 'descend') return 'FAIL: no way down, ' + sim.phase;
          const f = sim.player.flight, V = f.position.constructor, w = sim.plan.planets[sim.plan.descent], to = new V(...w.pos).sub(f.position).normalize();
          for (let i = 0; i < 40 && sw.run.leg === 'space'; i++) { f.position.addScaledVector(to, 60); f.velocity.copy(to).multiplyScalar(90); sw.advance(0.2); }
          return sw.run.leg === 'surface' && sw.sim.yards ? 'ok' : 'FAIL: no shore, ' + sw.run.leg; })()` }, FRAMES(320), { shot: 'shore' },
        { call: `(() => { const sw = starwake, { sim } = sw; if (!sw.run.planet) return 'its space alone'; sim.invincible = true;
          for (let i = 0; i < 60 && !sim.objective.done; i++) { for (const e of sim.enemies) if (e.alive && e.objective) sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e6, owner: 'player', life: 1, radius: 5 }); sw.advance(1); }
          if (!sim.objective.done) return 'FAIL: the yards stand';
          for (let i = 0; i < 60 && sw.run.leg === 'surface'; i++) { sim.player.flight.position.y += 80; sw.advance(0.2); }
          return sw.run.leg === 'orbit' ? 'ok' : 'FAIL: not up, ' + sw.run.leg; })()` }, FRAMES(420), { shot: 'boss' },
        { call: THROUGH_GATE }, FRAMES(100), { wait: 300 }, { shot: 'after' },
        { call: `(() => { document.querySelector('.route-dest').click(); starwake.settleJump(); starwake.advance(3); return !starwake.run.rogue && !starwake.sim.plan.litter ? 'sector ' + starwake.run.sector : 'FAIL: still rogue space'; })()` },
      ]),
    ],
  },
  'front-run': {
    describe: 'a battle on a planet\'s ground in a run: its card and its mark on the map, the goal line on the way down, the comms as it is won and lost, the run\'s books and the guide\'s pages (add --fonts --sheet)',
    steps: ({ side, sector }) => {
      const war = Math.max(sector, 5), ends = (whose) => `(() => { const g = starwake.sim.groundFight; for (const p of g.places) p.side = g.${whose}; starwake.advance(0.5); return g.over ? 'ok' : 'FAIL: not over'; })()`;
      const books = { ...RUN_OVERS.full, fronts: { won: 1, lost: 1 }, war: { ...RUN_OVERS.full.war, reasons: [{ key: 'groundWon', count: 1, move: 5 }, ...RUN_OVERS.full.war.reasons] } };
      const open = (id) => [{ call: `(() => { document.querySelector('.enc-page-tab[data-page="ground-war"]').click(); const t = document.querySelector('.enc-tile[data-id="${id}"]'); if (!t) return 'FAIL: no tile'; t.click(); return 'ok'; })()` }, { settle: 6 }, { wait: 4000 }, { shot: id }];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
        { call: `(() => { for (const id of ${JSON.stringify(Object.keys(WAR_UNITS))}) starwake.progress.defeated[id] = 1; return 'ok'; })()` },
        { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 }, ...Object.keys(WAR_UNITS).flatMap(open),
        ...launchFromDock(war), ...invincible,
        { call: `(starwake.jumpToSector(${war}, { planet: true, boss: null, spaceWaves: 2, front: { theirs: '${side === 'hegemony' ? 'compact' : 'hegemony'}', role: 'attack' } }), starwake.advance(3), 'ok')` }, { wait: 500 }, { shot: 'above' },
        ...['yours', 'theirs'].flatMap((whose) => [{ call: `starwake.groundWar('attack', ${war}) ? 'ok' : 'FAIL: no battle'` }, { call: 'starwake.advance(6)' }, { call: ends(whose) }, { settle: 3 }, { shot: whose === 'yours' ? 'won' : 'lost' }]),
        { call: `starwake.jumpToSector(${war}, { planet: false })` }, { call: CARD_SAYING(war, '/FRONT LINE/') }, { settle: 4 }, { wait: 1200 }, { shot: 'map' },
        { call: `(() => { window.dispatchEvent(new Event('pagehide')); return starwake.mode === 'route' ? 'FAIL: the map is still up' : 'ok'; })()` }, { wait: 600 }, // (the run ends: the map goes)
        { call: `starwake.showRunOver(${JSON.stringify(books)}, { still: true }) ?? 'ok'` }, { wait: 300 }, { call: `document.querySelector('#btn-details').click() ?? 'ok'` }, { wait: 300 }, { shot: 'books' },
      ];
    },
  },
  forest: {
    describe: 'the forest world from three heights, along its valley towards the sun and away, and a site in its clearing; High and then Low (BIOMES=rocky for the same places of another; add --gpu)',
    steps: ({ side, sector }) => {
      const over = (x, up, z) => `((x, z) => ({ x, y: starwake.sim.terrain.surfaceAt(x, z) + ${up}, z }))(${x}, ${z})`, plan = 'starwake.sim.terrain.plan', sun = (d, up) => over(`${d} * Math.sin(${plan}.sunAzimuth)`, up, `${d} * Math.cos(${plan}.sunAzimuth)`);
      const site = '(starwake.sim.enemies.find((e) => e.grounded && !e.convoy) ?? starwake.sim.player).flight.position';
      const views = [
        ['skim', LOOK(over(0, 34, 500), over(-150, 30, -200))], ['mid', LOOK(over(200, 150, 400), over(-300, 0, -350))], ['high', LOOK(over(0, 420, 800), over(0, 0, -200))],
        ['sun', LOOK(over(0, 75, 0), sun(500, 45))], ['away', LOOK(over(0, 90, 0), sun(-500, 20))],
        ['river', LOOK(`((o) => { const t = starwake.sim.terrain; if (o?.kind !== 'river') return ${over(0, 60, 0)}; let best = null; for (let x = -900; x < 900; x += 30) for (let z = -900; z < 900; z += 30) if (t.liquidAt(x, z) && (!best || Math.hypot(x, z) < Math.hypot(best.x, best.z))) best = { x, y: t.plan.liquid.level + 45, z }; return best; })(${plan}.overlay)`, `((c) => ({ x: c.x + 300 * Math.cos(${plan}.overlay.angle ?? 0), y: c.y - 30, z: c.z + 300 * Math.sin(${plan}.overlay.angle ?? 0) }))(starwake.gfx.camera.position)`)],
        ['site', LOOK(`((p) => ({ x: p.x + 190, y: p.y + 85, z: p.z + 150 }))(${site})`, `((p) => ({ x: p.x, y: p.y, z: p.z }))(${site})`)],
        ...[['yard', 0, 85, 45], ['yard-near', 0, 45, 22]].map(([name, , off, up]) => [name, LOOK(`((h) => h ? { x: h.shed.x + ${off}, y: h.shed.y + ${up}, z: h.shed.z + ${off} * 0.6 } : ${over(0, 400, 0)})(${'starwake.gfx.scene.getObjectByName("timber")?.userData.shown[0]'})`, `((h) => h ? { x: h.shed.x, y: h.shed.y, z: h.shed.z } : ${over(100, 0, 0)})(${'starwake.gfx.scene.getObjectByName("timber")?.userData.shown[0]'})`)]),
        ['camp', LOOK(`((h) => h ? { x: h.x + 150, y: h.shed.y + 95, z: h.z + 150 } : ${over(0, 400, 0)})(${'starwake.gfx.scene.getObjectByName("timber")?.userData.shown[0]'})`, `((h) => h ? { x: h.x, y: h.shed.y, z: h.z } : ${over(100, 0, 0)})(${'starwake.gfx.scene.getObjectByName("timber")?.userData.shown[0]'})`)],
        ['hamlet', LOOK(`((h) => h ? { x: h.x + 60, y: h.houses[0].y + 30, z: h.z + 40 } : ${over(0, 400, 0)})(${'starwake.gfx.scene.getObjectByName("people of the land")?.userData.shown.find(Boolean)'})`, `((h) => h ? { x: h.x, y: h.houses[0].y + 3, z: h.z } : ${over(100, 0, 0)})(${'starwake.gfx.scene.getObjectByName("people of the land")?.userData.shown.find(Boolean)'})`)],
      ].filter(([name]) => !process.env.VIEWS || process.env.VIEWS.split(',').includes(name));
      const shots = (biome, as) => views.flatMap(([name, look]) => [{ call: look }, { shot: `${biome}-${name}${as}` }]);
      return [
        ...launchRun(side, Math.max(sector, 9)), ...invincible,
        ...(process.env.BIOMES?.split(',') ?? ['forest']).flatMap((biome) => [...SURFACE(biome), CALM, { settle: 3 }, ...shots(biome, ''), ...(process.env.HIGH_ONLY ? [] : [QUALITY('low'), ...shots(biome, '-low'), QUALITY('high')])]),
      ];
    },
  },
  gasgiant: {
    describe: 'the gas giant: high over its sea of cloud, towards the sun and away, low over the billows, half in them, down inside (level, your nose up, and down) and out again; High and then Low (use --gpu)',
    steps: ({ side, sector }) => {
      const views = [
        ['high', [0, 420, 300], [-200, 60, -900]], ['away', [0, 260, 0], [700, 160, 700]], ['low', [200, 95, 500], [-300, 70, -900]],
        ['half', [0, 5, 0], [-600, 10, -500]], ['inside', [300, -50, 0], [-600, -50, -500]], ['deep', [300, -120, 0], [-600, -120, -500]], ['deep-up', [300, -120, 0], [0, 180, -200]], ['deep-down', [300, -100, 0], [0, -330, -160]],
      ];
      const shots = (as) => views.flatMap(([name, from, to]) => [{ call: GAS_SEAT(from, to) }, { shot: `${name}${as}` }]);
      return [...launchRun(side, Math.max(sector, 9)), ...invincible, ...GAS_KEY, { settle: 1 }, ...shots(''), QUALITY('low'), ...shots('-low'), QUALITY('high')];
    },
  },
  gasfloats: {
    describe: 'what floats over the gas giant besides its works, each kind from 200 and from 600 off, and the whole view (use --gpu)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible, ...GAS_KEY, { call: '(() => { starwake.sim.enemies.length = 0; starwake.sim.objective = null; starwake.sim.hazards.bolt.timer = 1e9; })()' }, { settle: 1 },
      ...['waybuoy', 'balloon', 'gasbarge', 'station', 'spentworks', 'flaretower'].flatMap((kind) => [
        { call: GAS_LOOK(kind, kind === 'waybuoy' ? 110 : 200, 40) }, { shot: `${kind}-near` }, { call: GAS_LOOK(kind, 600, 110, 1.5) }, { shot: `${kind}-far` }]),
      { call: GAS_SEAT([0, 420, 300], [-200, 60, -900]) }, { shot: 'whole' }, { call: GAS_SEAT([0, 260, 0], [700, 160, 700]) }, { shot: 'whole-away' },
      { call: GAS_STERN(110) }, { shot: 'rack-near' }, { call: GAS_STERN(260) }, { shot: 'rack' },
    ],
  },
  defences: {
    describe: 'every ground defence and built structure close by and at the distance you come in at, a battery through its salvo, a gun following you, a beam tower charging, a pop-up gun up and down, the wall of a flak battery, the volley of a rocket carrier and a repair rig at work (BIOME=desert for another ground; sector 9 up)',
    steps: ({ side, sector }) => {
      const names = ['flak', 'flak-quad', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'generator-pylon', 'generator-dish', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun'];
      const series = (shot, name, frames) => frames.flatMap((o, i) => [{ call: AT_DEFENCE(name, o) }, { shot: `${shot}-${i}` }]);
      return [
        ...launchRun(side, Math.max(sector, 9)), ...invincible, ...SURFACE(process.env.BIOME ?? 'rocky'), CALM, { settle: 1 }, { call: DEFENCE_ROW },
        ...names.flatMap((name) => [{ call: AT_DEFENCE(name, { seconds: 2 }) }, { shot: `${name}-close` }, { call: AT_DEFENCE(name, { from: [3, 5, -14], seconds: 0.1 }) }, { shot: `${name}-far` }]),
        ...series('salvo', 'battery', [0.1, 0.5, 0.3, 0.3, 0.25, 0.25].map((seconds) => ({ seconds, warn: true }))),
        ...series('follow', 'flak', [[-120, 40, -90], [-50, 70, -140], [40, 90, -130], [120, 60, -60], [130, 40, 50]].map((off) => ({ off, seconds: 0.9 }))),
        ...['tank', 'silo', 'mast', 'wall', 'bunker'].flatMap((kind) => [{ call: AT_BUILDING(kind, 1) }, { shot: `${kind}-close` }, { call: AT_BUILDING(kind, 4.5) }, { shot: `${kind}-far` }]),
        ...series('beam', 'beamtower', [0.1, 0.5, 0.4, 0.4, 0.4, 0.4].map((seconds, i) => ({ seconds, from: [1, 0.8, -1.7], warn: i === 0 }))),
        ...series('rise', 'popup', [0.6, 0.5, 0.5, 0.5, 0.5, 1, 1, 0.5].map((seconds) => ({ seconds }))),
        ...series('wall', 'flakbattery', [0.1, 1.8, 0.4, 0.4, 0.4, 0.4, 0.6, 1].map((seconds, i) => ({ seconds, warn: i === 0 }))),
        ...series('volley', 'rocketcarrier', [0.1, 0.9, 0.5, 0.4, 0.5, 0.5, 0.7, 1.5].map((seconds) => ({ seconds }))),
        ...series('smoke', 'smokegun', [0.1, 1.5, 0.5, 0.5, 1, 1, 1].map((seconds) => ({ seconds }))),
        RUN_JS('const { dmg } = window.__row.radar; dmg.hull = dmg.hullMax * 0.3'),
        ...series('mend', 'repairrig', [1.5, 1.5, 1.5, 1, 1, 1, 1.5, 2].map((seconds) => ({ seconds, from: [1.2, 2.4, -2] }))),
      ];
    },
  },
  'ground-lit': {
    describe: "ground targets from their shaded side: every convoy paint on every ground, the brood, and a fixed target and a guard of each (sector 9 up; tests/tools/groundlit.mjs measures them)",
    steps: ({ side, sector }) => {
      const from = Math.max(sector, 9);
      const target = '(() => { const sim = starwake.sim, c = sim.convoy; return [sim.enemies.find((e) => e.alive && e.grounded && e.required && !c?.ships.includes(e))].filter(Boolean); })()';
      const guard = '(() => { const sim = starwake.sim; return [sim.enemies.find((e) => e.alive && e.grounded && !e.required && !e.caller && e !== sim.convoy?.gun)].filter(Boolean); })()';
      const fixed = (ground) => [['target', target], ['guard', guard]].flatMap(([kind, pick]) => [
        { call: LOOK_SHADED(pick, 0, 105, 60) }, ...measured(`${ground}-${kind}`, pick), { shot: `${ground}-${kind}-far` },
      ]);
      return [
        ...launchRun(side, from), ...invincible, { call: LIT_HELPERS },
        ...(process.env.GROUNDS?.split(',') ?? [...LIT_GROUNDS, 'alien']).flatMap((ground) => [
          { call: FIND_CONVOY(from, { biome: ground }) }, CALM, { settle: 6 },
          ...(ground === 'alien' ? sighted(ground, 'brood', sacsPick) : sweep(ground, LIT_PAINTS(ground), convoyPick)), ...fixed(ground),
        ]),
      ];
    },
  },
  convoy: {
    describe: "a convoy (moving targets): trucks, a city's train and an alien brood, each driving its road (from behind, from over it), its shelter; a bridge (sector 9 up)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible,
      { call: FIND_CONVOY(Math.max(sector, 9), { biome: 'alien' }) },
      ...CONVOY_SHOTS.map((s) => (s.shot ? { shot: `alien-${s.shot}` } : s)),
      { call: FIND_CONVOY(Math.max(sector, 9), { not: 'brood' }) },
      ...CONVOY_SHOTS.map((s) => (s.shot ? { shot: `ground-${s.shot}` } : s)),
      { call: LOOK_ALONG_ROAD(FIRST_BRIDGE, 90, 40) }, { shot: 'ground-bridge' },
      { call: FIND_CONVOY(Math.max(sector, 9), { biome: 'city' }) },
      ...CONVOY_SHOTS.map((s) => (s.shot ? { shot: `city-${s.shot}` } : s)),
    ],
  },
  'convoy-close': {
    describe: "one convoy close by, from over it and its road by its bridge and shelter (BIOME=ice, KIND=train, PAINT=compact for another; sector 9 up)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible, { call: LIT_HELPERS },
      { call: FIND_CONVOY(Math.max(sector, 9), { biome: process.env.BIOME ?? 'desert', kind: process.env.KIND }) }, CALM, { settle: 6 }, ...(process.env.BIOME === 'alien' ? [] : [RUN_JS(`window.__lit.repaint(${convoyPick}, ${JSON.stringify(palettes.convoyPaint(process.env.PAINT ?? 'hegemony', process.env.BIOME))})`)]),
      { call: LOOK_AT_COLUMN(26, 16) }, { shot: 'close' }, ...CONVOY_SHOTS.slice(1),
      { call: LOOK_ALONG_ROAD(FIRST_BRIDGE, 60, 30) }, { shot: 'bridge' },
      ...[['hurt', 0.4, 1.5], ['down', 4, 0.25], ['wreck', 0, 1]].flatMap(([name, share, seconds]) => [{ call: HIT_THE_LEAD(share, seconds) }, { shot: name }]),
    ],
  },
  network: {
    describe: 'a shield network: its dome and relays, then its relays shot down one by one until it falls (sector 9 up)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible,
      { key: 'KeyL', until: `starwake.sim.sites?.some((s) => s.kind === 'network')`, max: 14 },
      { settle: 1 },
      { call: LOOK_AT_SITE(`sites.find((s) => s.kind === 'network')`, { far: 0.9, up: 0.6 }) },
      { shot: 'whole' },
      { call: KILL_A_RELAY }, { call: LOOK_AT_SITE(`sites.find((s) => s.kind === 'network')`, { far: 0.9, up: 0.6 }) }, { shot: 'one-down' },
      { call: KILL_A_RELAY }, { call: LOOK_AT_SITE(`sites.find((s) => s.kind === 'network')`, { far: 0.9, up: 0.6 }) }, { shot: 'two-down' },
    ],
  },
  radar: {
    describe: "a site's radar on open ground and a district's in a city: grown, its amber beacon, and its RADAR marker on the HUD (sector 9 up)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible,
      ...[['open', `biome && biome !== 'city'`], ['city', `biome === 'city'`]].flatMap(([where, test]) => [
        { call: RADAR_GROUND(Math.max(sector, 9), test) },
        { settle: 1 },
        { call: RADAR_CLOSE }, { shot: `${where}-close` },
        { call: `(() => { document.getElementById('hud').style.visibility = ''; return 'HUD shown'; })()` },
        { call: FLY_BY('sim.enemies.find((e) => e.alive && e.caller)', 260, 'behind') }, { shot: `${where}-hud` },
      ]),
    ],
  },
  citynetwork: {
    describe: "a city with a shield network: a district's rooftop relays and their lines over the roofs (sector 9 up)",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 9)), ...invincible,
      ...SURFACE('city'),
      { call: `starwake.sim.domes.some((d) => d.sources.length > 1) ? 'a network' : 'FAIL: no network in this city: try another --seed'` },
      { settle: 1 },
      { call: `(() => {
        const d = starwake.sim.domes.find((x) => x.sources.length > 1), relays = d.sources.slice(1).map((s) => s.from);
        const at = { x: (d.center.x + relays.reduce((a, p) => a + p.x, 0)) / (relays.length + 1), y: d.center.y, z: (d.center.z + relays.reduce((a, p) => a + p.z, 0)) / (relays.length + 1) };
        const eye = { x: at.x + 230, y: at.y + 260, z: at.z + 230 };
        return relays.length + ' rooftop relays: ' + ${LOOK('eye', 'at')};
      })()` },
      { shot: 'relays' },
    ],
  },
  'courier-marks': {
    describe: "an intercept in a nebula (sector 6 up): its courier in view, then behind you, each with its mark, name and distance",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 6)), ...invincible,
      { call: OBJECTIVE_SECTOR(Math.max(sector, 6), side, 'intercept', 'rival1', `starwake.sim.courier?.alive && starwake.sim.plan.environment === 'nebula'`) },
      { settle: 3 },
      { call: FLY_BY('sim.courier', 420, 'behind') },
      { shot: 'in-view' },
      { call: FLY_BY('sim.courier', 420, 'away') },
      { shot: 'out-of-view' },
    ],
  },
  'escort-marks': {
    describe: "an escort in a nebula (sector 6 up): its convoy in view, then behind you, each freighter with its name and distance",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 6)), ...invincible,
      { call: OBJECTIVE_SECTOR(Math.max(sector, 6), side, 'escort', 'rival1', `starwake.sim.freighters.length === 3 && starwake.sim.plan.environment === 'nebula'`) },
      { settle: 3 },
      { call: FLY_BY('sim.freighters[1]', 260, 'behind') },
      { shot: 'in-view' },
      { call: FLY_BY('sim.freighters[1]', 260, 'away') },
      { shot: 'out-of-view' },
    ],
  },
  citylook: {
    describe: "a city's look (--seed is the city's: 1 sandstone, 2 neon noir, 3 …): from high up, at fighting height over each neighbourhood, down an avenue at a target, and along its rail",
    steps: ({ side, seed }) => {
      const plan = planCity(seed), at = (kind) => plan.centres.find((c) => c.kind === kind);
      // A view from `back` off (x, z) and `up` over its ground, at a point `aim` over that ground.
      const view = (shot, { x, z }, back, up, aim = 25) => [
        { call: LOOK(`{ x: ${x + back * 0.6}, y: starwake.sim.terrain.heightAt(${x + back * 0.6}, ${z + back * 0.8}) + ${up}, z: ${z + back * 0.8} }`, `{ x: ${x}, y: starwake.sim.terrain.heightAt(${x}, ${z}) + ${aim}, z: ${z} }`) },
        { shot },
      ];
      return [
        ...launchRun(side, 9), ...invincible,
        { call: `starwake.jumpToSector(9, { sectorSeed: ${seed} }) || 'FAIL: jumpToSector refused'` },
        { key: 'KeyL' },
        { key: 'KeyL', until: `starwake.sim.terrain?.plan.biome === 'city'`, max: 12 },
        { call: `starwake.sim.seed === ${seed} ? 'ok' : 'FAIL: the surface is seed ' + starwake.sim.seed` },
        { settle: 3 },
        ...view('high', plan.downtown, 1100, 600, 0),
        ...view('downtown', plan.downtown, 330, 110, 60),
        ...view('residential', at('residential'), 260, 100),
        ...view('industrial', at('industrial'), 260, 90),
        ...view('spaceport', at('spaceport'), 280, 100, 10),
        { call: `(() => {
          const d = [...starwake.sim.domes].sort((a, b) => Math.hypot(a.center.x, a.center.z) - Math.hypot(b.center.x, b.center.z))[0];
          const x = Math.round(d.center.x / 160) * 160, z = d.center.z + d.radius + 260;
          window.__avenue = { eye: { x, y: starwake.sim.terrain.heightAt(x, z) + 70, z }, at: { x: d.center.x, y: d.center.y + 50, z: d.center.z } };
          return 'ok';
        })()` },
        { call: LOOK('window.__avenue.eye', 'window.__avenue.at') }, { shot: 'avenue-target' },
        { call: `(() => {
          const sim = starwake.sim, d = [...sim.domes].sort((a, b) => Math.hypot(a.center.x, a.center.z) - Math.hypot(b.center.x, b.center.z))[0];
          const t = sim.enemies.find((e) => e.alive && e.objective && Math.hypot(e.flight.position.x - d.center.x, e.flight.position.z - d.center.z) < 1);
          const p = (t ?? { flight: { position: d.center } }).flight.position;
          window.__target = { eye: { x: p.x + d.radius * 0.55, y: p.y + 55, z: p.z + d.radius * 0.6 }, at: { x: p.x, y: p.y - 5, z: p.z } };
          return t ? 'ok' : 'no target at the dome';
        })()` },
        { call: LOOK('window.__target.eye', 'window.__target.at') }, { shot: 'target' },
        { call: `(() => {
          const line = starwake.sim.rails?.lines[0], n = line ? line.deck[Math.floor(line.deck.length / 2)] : { x: 640, z: 640, y: starwake.sim.terrain.heightAt(640, 640) + 40 };
          window.__rail = { eye: { x: n.x + 170, y: n.y + 60, z: n.z + 190 }, at: { x: n.x, y: n.y - 10, z: n.z } };
          return 'ok';
        })()` },
        { call: LOOK('window.__rail.eye', 'window.__rail.at') }, { shot: 'rail' },
      ];
    },
  },
  citylife: {
    describe: "a city's life (--seed is the city's, as citylook's): from high up, down a downtown avenue, over the works and the spaceport, by a traffic lane close up, and six frames half a second apart",
    steps: ({ side, seed }) => {
      const plan = planCity(seed), at = (kind) => plan.centres.find((c) => c.kind === kind);
      const ground = (x, z, up) => `{ x: ${x}, y: starwake.sim.terrain.heightAt(${x}, ${z}) + ${up}, z: ${z} }`;
      const view = (shot, eye, aim) => [{ call: LOOK(eye, aim) }, { shot }];
      const D = plan.downtown, road = Math.round(D.x / 480) * 480, port = at('spaceport'), works = at('industrial');
      const street = [ground(road + 9, D.z + 330, 52), ground(road - 4, D.z - 100, 34)];
      return [
        ...launchRun(side, 9), ...invincible,
        { call: `starwake.jumpToSector(9, { sectorSeed: ${seed} }) || 'FAIL: jumpToSector refused'` },
        { key: 'KeyL' },
        { key: 'KeyL', until: `starwake.sim.terrain?.plan.biome === 'city'`, max: 12 },
        { call: `starwake.sim.seed === ${seed} ? 'ok' : 'FAIL: the surface is seed ' + starwake.sim.seed` },
        { settle: 8 },
        ...view('high', ground(D.x + 620, D.z + 800, 520), ground(D.x, D.z, 0)),
        ...view('downtown', ground(D.x + 200, D.z + 270, 130), ground(D.x, D.z, 60)),
        ...view('street', ...street),
        ...view('works', ground(works.x + 170, works.z + 220, 95), ground(works.x, works.z, 40)),
        ...view('spaceport', ground(port.x + 180, port.z + 230, 110), ground(port.x, port.z, 20)),
        { call: CRAFT_CLOSE('car') }, { shot: 'car' },
        { call: CRAFT_CLOSE('hauler') }, { shot: 'hauler' },
        { call: CRAFT_CLOSE('shuttle') }, { shot: 'shuttle' },
        ...[1, 2, 3, 4, 5, 6].flatMap((n) => view(`move-${n}`, ground(road + 75, D.z + 190, 70), ground(road, D.z + 100, 32))), // over a thoroughfare
      ];
    },
  },
  basefight: {
    describe: "your base under attack on the ground (Tab+A): the way in, the guns at work, a dropship over a landing ground from the wall, and the dome",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 10)), ...invincible,
      { call: `starwake.attackBase() || 'FAIL: no attack'` },
      { settle: 2 }, { shot: 'arrival' },
      { call: PASS_OVER_BASE(36) },
      { call: SEE_BASE([330, 290, 330], [40, 215, 0]) }, { shot: 'over' },
      { call: SEE_BASE([250, 240, -190], [400, 235, -60]) }, { shot: 'wall' },
      { call: PASS_OVER_BASE(34) },
      { call: SEE_BASE([-250, 300, 330], [40, 240, -60]) }, { shot: 'strip' },
      { call: SEE_BASE([420, 330, 160], [230, 230, 60]) }, { shot: 'dome' },
    ],
  },
  'bloom-raid-space': {
    describe: "the Bloom's raid in space over your base (Tab+Insert): as you come out; a pod on its lane, near and from a fighter's distance; one shot apart; its ships about you; one through and burning down to Cairn, and what it strikes",
    steps: ({ side, sector }) => {
      const run = (code) => ({ call: `(() => { const { sim } = starwake, f = sim.player.flight, fight = sim.baseFight, go = (what, most = 90) => { for (let t = 0; t < most; t += 0.1) { if (what()) return true; starwake.advance(0.1); } return false; }; ${code} })()` });
      // From `away` of what `on` is (a string giving its place), looking at it; you hang behind the eye.
      const see = (on, away, fov = 60) => run(`const at = (${on}).clone(), eye = at.clone().add(f.position.clone().set(${away})), cam = starwake.gfx.camera; f.position.copy(eye).add(eye.clone().sub(at).normalize().multiplyScalar(40)); f.velocity.set(0, 0, 0); starwake.advance(1 / 60);
        cam.position.copy(eye); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(at); cam.updateMatrixWorld(); starwake.view.redraw(); starwake.gfx.render(); return 'ok';`);
      const flying = 'fight.landings.find((k) => k.ship.alive).ship.flight.position';
      return [
        ...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "starwake.attackBase('fight', 'bloom', 'raid', null, 'space') || 'FAIL: no attack'" },
        { call: "(() => { for (let i = 0; i < 120; i++) starwake.advance(1 / 20); return 'ok'; })()" }, { shot: '1-out' },
        { call: "(() => { document.getElementById('hud').style.display = 'none'; return 'ok'; })()" },
        run("return go(() => fight.landings.length >= 2 && fight.landings[0].gone > 0.25 * fight.landings[0].long) || 'FAIL: no pod';"),
        see(flying, '16, 8, 26'), { shot: '2-near' }, see(flying, '120, 60, 190'), { shot: '3-far' },
        run("const k = fight.landings.find((o) => o.ship.alive); starwake.lost = k.ship.flight.position.clone(); sim.projectiles.spawn({ pos: k.ship.flight.position.clone(), vel: k.ship.flight.velocity.clone(), damage: 1e5, owner: 'player', life: 0.2, radius: 2, source: sim.player.id }); starwake.advance(0.05); starwake.advance(0.05); return k.phase === 'broken' || 'FAIL: it stands';"),
        { call: "(() => { for (let i = 0; i < 12; i++) starwake.advance(1 / 20); return 'ok'; })()" }, see('starwake.lost', '30, 16, 50'), { shot: '4-apart' },
        run("return go(() => fight.fliers.some((e) => e.alive && ['striker', 'gunner', 'shutter'].includes(e.role)), 60) || 'FAIL: none of its flyers';"),
        see("fight.fliers.find((e) => e.alive && ['striker', 'gunner', 'shutter'].includes(e.role)).flight.position", '14, 8, 30'), { shot: '5-flyer' },
        run("return go(() => fight.landings.some((k) => k.phase === 'past'), 60) || 'FAIL: none is through';"), { call: "(() => { for (let i = 0; i < 24; i++) starwake.advance(1 / 20); return 'ok'; })()" },
        see('fight.landings.find((k) => k.phase === "past").at', '150, 110, 260'), { shot: '6-through' },
      ];
    },
  },
  'crescent-pods': {
    describe: "the Bloom's siege in space over your base (Tab+Insert, twice more there): its Crescent laden, whole and from the seat; a pod in its seat, one lit, one let go, its empty seat, a pod shot there and what is left; a ship of yours hauled in; its charge at your satellite; broken with pods aboard (--gpu)",
    steps: ({ side, sector }) => {
      const run = (code) => ({ call: `(() => { const { sim } = starwake, f = sim.player.flight, fight = sim.baseFight, c = fight.cruiser, V = f.position.constructor, away = () => f.position.set(0, 5000, 0), calm = () => { for (const e of [...fight.fliers, ...(fight.cruiser?.pack.born.map((b) => b.ship) ?? [])]) e.alive = false; for (const w of fight.ships.ships) w.stun = 1e9; }, go = (what, most = 90, by = 0.1) => { for (let t = 0; t < most; t += by) { if (what()) return true; away(); calm(); starwake.advance(by); } return false; }; ${code} })()` });
      // The camera at `eye` off the ship (its own frame), looking at `at` there.
      const see = (name, eye, at, fov = 50) => [run(`away(); calm(); starwake.advance(1 / 60);
        const cam = starwake.gfx.camera, on = (p) => new V(...p).applyQuaternion(c.flight.quaternion).add(c.flight.position), e = on(${JSON.stringify(eye)}); cam.position.copy(e); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0).applyQuaternion(c.flight.quaternion); cam.lookAt(on(${JSON.stringify(at)})); cam.updateMatrixWorld(); starwake.view.redraw(); starwake.gfx.render(); return 'ok';`), { shot: name }];
      // …from your own seat, `off` of the ship.
      const seat = (name, off) => [run(`const M = starwake.gfx.camera.matrix.constructor; document.getElementById('hud').style.display = ''; for (let i = 0; i < 60; i++) { calm(); f.position.copy(new V(...${JSON.stringify(off)}).add(c.flight.position)); f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, c.flight.position, new V(0, 1, 0))); starwake.aim.reset(f.quaternion); starwake.advance(1 / 60); } return 'ok';`), { shot: name }, { call: "(() => { document.getElementById('hud').style.display = 'none'; return 'ok'; })()" }];
      const AT = (n) => SEATS[n].at, off = (n, k, side = 0) => { const { at, out } = SEATS[n]; return at.map((v, i) => v + out[i] * k + [side, 0, 0][i]); };
      return [
        ...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "(() => { starwake.satellite(3); return starwake.attackBase('fight', 'bloom', 'siege', null, 'space') || 'FAIL: no attack'; })()" },
        { call: "(() => { document.getElementById('hud').style.display = 'none'; return 'ok'; })()" },
        run("return go(() => fight.cruiser && !(fight.cruiser.arrival > 0) && fight.cruiser.laden.dip > 0.9, 100, 0.5) || 'FAIL: no Crescent';"),
        ...see('1-laden', [-330, 90, -380], [0, 0, -40]), ...see('2-ahead', [0, 30, -520], [0, 0, 0]), ...see('3-horn', off(0, 70, 60), off(0, 6), 45), ...seat('4-seat', [-300, 110, 260]),
        run("return go(() => fight.landings.some((k) => k.phase === 'lights' && k.t > 1.1), 60) || 'FAIL: none lit';"), ...see('5-lit', off(0, 95, 70), off(0, 6), 45),
        run("return go(() => fight.landings.some((k) => k.seat !== undefined && k.phase === 'crosses' && k.t > 2.4), 60) || 'FAIL: none let go';"), ...see('6-let-go', [-280, 60, -330], [0, 40, -110], 45), ...see('7-empty-seat', off(0, 70, 60), off(0, 4), 45),
        run("const k = fight.landings.find((o) => o.seat === 5); sim.projectiles.spawn({ pos: k.ship.flight.position.clone(), vel: new V(0, 0, 1), damage: 1e3, owner: 'player', life: 0.2, radius: 1, source: sim.player.id }); for (let i = 0; i < 5; i++) { away(); starwake.advance(0.05); } return k.phase === 'broken' || 'FAIL: it stands';"),
        ...see('8-shot-there', [-230, 40, -330], [0, 0, -110], 45),
        run("for (let i = 0; i < 60; i++) { away(); calm(); starwake.advance(0.05); } return 'ok';"),
        ...see('9-torn-seat', off(5, 70, 60), off(5, 4), 45),
        run("c.beam.next = 1e9; if (!sim.wing.some((o) => o.alive)) { sim.callWing(); starwake.advance(0.1); } const w = sim.wing.find((o) => o.alive); if (!w) return 'FAIL: none of yours is up'; w.arrival = 0; w.flight.position.copy(new V(-140, 60, -220).applyQuaternion(c.flight.quaternion).add(c.flight.position)); w.dmg.hull = 0.01; w.dmg.shield = 0; sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: new V(0, 0, 1), damage: 1e6, owner: 'enemy', side: 'bloom', life: 0.2, radius: 4, source: c.id }); const done = go(() => c.lines.some((l) => l.state === 'haul' && l.t > 3), 30); c.charge.next = 0; return done || 'FAIL: it hauls nothing';"),
        ...see('10-hauling', [-60, 330, -520], [-50, 20, -110], 45),
        run("for (const k of fight.landings) if (k.ship.alive && k.phase === 'crosses') k.gone = 0; return go(() => { for (const k of fight.landings) if (k.phase === 'crosses') k.gone = Math.min(k.gone, 0.6 * k.long); return c.beam.phase === 'fire' && c.beam.sat && c.beam.t > 1; }, 130) || 'FAIL: no beam at the satellite';"), ...see('11-at-the-satellite', [-190, 150, 330], [0, 20, -400], 55),
        run("c.dmg.hull = 1; const p = c.vital[0]; sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6, source: sim.player.id }); for (let i = 0; i < 22; i++) { away(); calm(); starwake.advance(0.05); } return !c.alive || 'FAIL: it stands';"), ...see('12-breaking', [-330, 90, -380], [0, 0, -40]),
      ];
    },
  },
  'crescent-above': {
    describe: "the Bloom's assault on your base's ground (Tab+Delete, again there): its Crescent small in the sky over the town, coming, by day and dusk and night, and near through a glass; a pod lit and let go, its line, one shot in the air, where they land outside the wall; the ship as it leaves (--gpu)",
    steps: ({ side, sector }) => {
      const run = (code) => ({ call: `(() => { const { sim } = starwake, f = sim.player.flight, fight = sim.baseFight, ship = fight.overhead, V = f.position.constructor, away = () => { f.position.set(0, 900, 0); f.velocity.set(0, 0, 0); }, calm = () => { for (const e of sim.enemies) if (e.friendly) e.stun = 1e9; else if (e.role !== 'shellpod' && !(e.role === 'bell' && sim.time < 200)) e.alive = false; const [tower] = sim.standing; if (tower) tower.dmg.hull = tower.dmg.hullMax; }, go = (what, most = 90, by = 0.1) => { for (let t = 0; t < most; t += by) { if (what()) return true; away(); calm(); starwake.advance(by); } return false; }; ${code} })()` });
      // The eye beyond the town from the ship, so high over the ground, `over` radians above it; or `on` what (its place), from `off` it.
      const see = (name, hour, { fov = 60, high = 330, back = 300, aside = 260, on = null, off = null, at = 'ship.place' } = {}) => [run(`starwake.day.set(${hour}); away(); starwake.advance(1 / 60);
        const cam = starwake.gfx.camera, to = (${at}).clone(), flat = to.clone().setY(0).normalize(), side = new V(flat.z, 0, -flat.x), e = ${on ? `(${on}).clone().add(new V(${off}))` : `flat.clone().multiplyScalar(-(${back})).addScaledVector(side, ${aside}).setY(${high})`}; f.position.copy(e).add(e.clone().sub(to).normalize().multiplyScalar(60)); starwake.advance(1 / 60);
        cam.position.copy(e); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(to.lerp(e.clone().addScaledVector(flat, 1000), ${fov > 40 && !on ? 0.35 : 0})); cam.updateMatrixWorld(); starwake.view.redraw(); starwake.gfx.render(); return 'ok';`), { shot: name }];
      const falling = "fight.landings.filter((k) => k.seat !== undefined && k.ship?.alive)";
      return [
        ...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "(() => { document.getElementById('hud').style.display = 'none'; return starwake.attackBase('fight', 'bloom', 'assault') || 'FAIL: no attack'; })()" },
        run("return go(() => ship.here && ship.since > 7, 90) || 'FAIL: no ship';"), ...see('1-comes', 12),
        run("return go(() => ship.since > 15.5, 30) || 'FAIL: not there';"), ...see('2-day', 12), ...see('3-dusk', 18.9), ...see('4-night', 23), ...see('5-glass', 12, { fov: 18 }), ...see('6-from-the-strip', 12, { back: -200, aside: 60, high: 235, fov: 75 }),
        run("return go(() => fight.landings.some((k) => k.phase === 'lights' && k.t > 1), 90, 0.05) || 'FAIL: none lit';"), ...see('7-lit', 12, { fov: 18 }),
        run(`return go(() => ${falling}.some((k) => k.phase === 'far' && k.t > 2.2), 60, 0.05) || 'FAIL: none let go';`), ...see('8-let-go', 12, { fov: 18 }),
        run(`return go(() => ${falling}.some((k) => k.phase === 'far' && k.t > 8), 60, 0.05) || 'FAIL: none on its way';`), ...see('9-line', 12), ...see('10-line-dusk', 18.9),
        ...[8.85, 9.05].flatMap((t, i) => [run(`return go(() => { starwake.pod = ${falling}.find((k) => k.phase === 'far' && k.t > ${t} && k.t < 9.2); return starwake.pod; }, 60, 1 / 60) ? 'ok' : 'FAIL: none so far down';`), ...see(['10a-its-ship-draws-it', '10b-its-army-does'][i], 12, { fov: 6, at: 'starwake.pod.ship.flight.position' })]),
        run(`return go(() => { starwake.pod = ${falling}.find((k) => k.phase === 'falls' && k.t > 2.6); return starwake.pod; }, 60, 0.05) ? 'ok' : 'FAIL: none falls';`), ...see('11-falls', 12, { on: 'starwake.pod.at', off: '-110, 70, 210', at: 'starwake.pod.ship.flight.position', fov: 70 }),
        run("const k = starwake.pod; sim.projectiles.spawn({ pos: k.ship.flight.position.clone(), vel: k.ship.flight.velocity.clone(), damage: 1e5, owner: 'player', life: 0.2, radius: 2, source: sim.player.id }); starwake.at = k.ship.flight.position.clone(); for (let i = 0; i < 4; i++) starwake.advance(0.05); return k.phase === 'broken' || 'FAIL: it stands';"), ...see('12-shot', 12, { on: 'starwake.at', off: '30, 12, 60', at: 'starwake.at' }),
        run(`return go(() => { starwake.pod = ${falling}.find((k) => k.phase === 'drills' && k.t > 0.3); return starwake.pod; }, 60, 0.05) ? 'ok' : 'FAIL: none lands';`), ...see('13-lands', 12, { on: 'starwake.pod.at', off: '...starwake.pod.at.clone().setY(0).normalize().multiplyScalar(150).setY(75).toArray()', at: 'starwake.pod.at' }),
        run("return go(() => ship.leaving && ship.since > 0, 200) || 'FAIL: it stays';"), run("go(() => false, 8); return 'ok';"), ...see('14-leaves', 12), run("go(() => false, 9); return ship.gone || 'FAIL: still there';"), ...see('15-gone', 12),
      ];
    },
  },
  'bloom-both-back': {
    describe: "the Bloom's attack in both places, come down to again, HUD on and from your own seat: a pack on its way, a pack that got in, and what the comms say of the tower",
    steps: ({ side, sector }) => {
      const run = (code) => ({ call: `(() => { let { sim } = starwake, f = sim.player.flight; const V = f.position.constructor, up = () => sim.baseFight.inSpace, now = () => { sim = starwake.sim; f = sim.player.flight; },
        calm = () => { for (const e of sim.enemies) if (!e.mount && !e.seatedOn && !e.friendly && !['shellpod', 'bell'].includes(e.role)) e.alive = false; },
        away = () => { if (up()) f.position.set(0, 0, 0).copy(new V(...sim.plan.planets[sim.plan.descent].pos)).normalize().multiplyScalar(-750); else f.position.set(0, 800, 0); f.velocity.set(0, 0, 0); },
        go = (what, most = 120, by = 0.1) => { for (let t = 0; t < most; t += by) { if (what()) return true; away(); calm(); starwake.advance(by); } return false; },
        says = (t) => document.body.innerText.toUpperCase().includes(t),
        cross = () => { const was = up(); for (let i = 0; i < 400 && up() === was; i++) {
          if (was) { const { pos, radius } = sim.plan.planets[sim.plan.descent], c = new V(...pos), n = c.clone().normalize(); f.position.copy(c).addScaledVector(n, -(radius + 110)); f.velocity.copy(n).multiplyScalar(80); } else { f.position.set(0, 1500, 0); f.velocity.set(0, 80, 0); }
          starwake.advance(1 / 60); now(); } return up() !== was; },
        soldiers = () => sim.baseFight.vehicles.map((b) => b.ship).filter((s) => s.alive),
        look = (back, over, fov) => { const all = soldiers(); if (!all.length) return false; const to = all[0].flight.position.clone(), e = to.clone().setY(0).normalize().multiplyScalar(back).add(to), cam = starwake.gfx.camera; e.y = to.y + over;
          cam.position.copy(e); cam.fov = fov; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(to); cam.updateMatrixWorld(); document.getElementById('hud').style.display = 'none'; starwake.view.redraw(); starwake.gfx.render(); return true; }; ${code} })()` });
      const shot = (name) => ({ shot: name });
      const hud = run("document.getElementById('hud').style.display = ''; return 'ok';");
      const see = (name) => [run("return look(230, 110, 50) || 'FAIL: no soldiers';"), shot(`${name}-far`), run("return look(75, 35, 50) || 'FAIL: no soldiers';"), shot(`${name}-near`), hud];
      return [
        ...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "(() => { starwake.day.set(12); return starwake.attackBase('fight', 'bloom', 'assault', null, 'both') || 'FAIL: no attack'; })()" },
        run("return go(() => soldiers().length >= 3) || 'FAIL: none came out';"),
        run("return cross() && up() || 'FAIL: not above';"), run("go(() => false, 12); return 'ok';"), run("return cross() && !up() || 'FAIL: not below';"),
        run("starwake.advance(0.05); return 'ok';"), shot('1-arrive-half-way'), ...see('2-half-way'),
        run("return cross() && up() || 'FAIL: not above';"), run("return go(() => says('PACK IS HITTING THE TOWER'), 120) || 'FAIL: none got in';"), shot('3-got-in-above'),
        run("return cross() && !up() || 'FAIL: not below';"), run("starwake.advance(0.05); return 'ok';"), shot('4-arrive-at-tower'), ...see('5-at-tower'),
        run("return cross() && up() || 'FAIL: not above';"), run("return go(() => says('PACK IS BEATEN'), 120) || 'FAIL: none beaten';"), shot('6-beaten-above'),
      ];
    },
  },
  ...Object.fromEntries(Object.entries({
    // The Bloom's digger (sim/digger.js), a quarter of a second between pictures, each sixtieth of it drawn (advance() draws one frame however long it steps, and sparks, chips and light age by the frame): [what it shows, when it starts, frames, the eye off it by its heading (aside, up, ahead), how wide it looks, what is done as it starts, what sets it before a thing once it is out and rolls, and pictures a second apart when it has drilled for eight seconds and is broken].
    'digger-rolls': ['climbs out of its pod and rolls off, on its rim', "d.phase === 'climbs'", 20, [17, 5, 12], 60],
    'digger-rolls-seat': ['the same from a fighter low over the ground', "d.phase === 'climbs'", 12, [-60, 37, 70], 50],
    'digger-digs': ['tips blades first and cuts itself under', "d.phase === 'tips'", 16, [13, 9, 15], 60],
    'digger-digs-seat': ['the same from a fighter low over the ground', "d.phase === 'tips'", 12, [55, 24, 60], 50],
    'digger-line-seat': ['the line it breaks as it goes under, from a fighter over it', "d.phase === 'under' && d.broken > 5", 12, [95, 45, 60], 50],
    'digger-rises': ['comes up through the floor and makes for what it will drill', "d.phase === 'rises'", 16, [15, 9, -10], 60],
    'digger-drills': ['turning against what it drills, chips flying off', "d.phase === 'drills' && d.face >= 1", 12, [14, 4, 3], 60],
    'digger-drills-seat': ['the same from a fighter low over the ground', "d.phase === 'drills' && d.face >= 1", 12, [60, 26, -65], 50],
    ...Object.fromEntries(Object.entries(DIGGER_AT).map(([name, [what, which]]) => [`digger-at-${name}`, [`against ${what}, then broken there and the scar it leaves`, "d.phase === 'drills' && d.face >= 1", 12, [12, 5, -4], 60, '', `const e = things().find((e) => ${which}); if (!e) return 'FAIL: there is none'; if (!before(d, e)) return 'FAIL: no way to it';`, 6]])),
    'digger-cuts': ['at each of those in turn, four seconds and seven in, from beside it and from a fighter some 70 off; then the scar in each, square on', '', 0, [], 60],
    'digger-thrown': ['thrown out of the ground by a blast: tumbles, stands up, shakes, rolls on', "d.phase === 'under' && d.broken > 5", 14, [18, 9, 16], 60, 'd.ship.thrown = true;'],
    'digger-dies': ['broken as it rolls: its blades fall and stay', "d.phase === 'rolls' && d.t > 1", 10, [15, 7, 13], 60, 'breaks(d);'],
  }).map(([name, [what, when, frames, off, fov, first = '', against = '', more = 0]]) => [name, {
    describe: `the Bloom's digger ${what}${frames ? ': frames a quarter of a second apart' : ''}`,
    steps: ({ side, sector }) => {
      const run = (code) => ({ call: `(() => { const { sim, gfx, view } = starwake, f = sim.player.flight, fight = sim.baseFight;
        const still = () => { for (const e of sim.enemies) { if (e.friendly) e.stun = 1e9; else if (['shellpod', 'bell', 'bulwark', 'digger'].includes(e.role)) { e.hidden = true; if (starwake.digger && e.role === 'bell') e.stun = 1e9; } else if (!e.mount && !e.seatedOn) e.alive = false; } f.position.set(0, 900, 0); f.velocity.set(0, 0, 0); };
        const all = () => fight.packs.flatMap((p) => p.bells).filter((b) => b.digger), step = (s) => { still(); starwake.advance(s); };
        const breaks = (d) => { d.ship.flight.velocity.set(0, 0, 0); sim.projectiles.spawn({ pos: d.ship.flight.position.clone().add({ x: 9 * Math.sin(d.yaw), y: 25, z: 9 * Math.cos(d.yaw) }), vel: d.ship.flight.position.clone().set(-108 * Math.sin(d.yaw), -300, -108 * Math.cos(d.yaw)), damage: 4 * d.ship.dmg.hullMax, owner: 'player', life: 1, radius: 3, source: sim.player.id }); };
        const things = () => [...sim.standing, ...fight.guns.guns.map((g) => g.ship)].filter((e) => e.alive), gate = () => { const g = ${JSON.stringify(gateAt(GATES[2]))}, off = (e) => Math.hypot(e.flight.position.x - g[0], e.flight.position.z - g[1]); return things().filter((e) => e.stand?.kind === 'wall').sort((a, b) => off(a) - off(b))[0]; };
        // Set down beside \`e\` with nothing else to go for as it chooses: all else is elsewhere for that one step.
        const before = (d, e) => {
          for (const b of fight.packs.flatMap((k) => k.bells)) if (b !== d && b.ship.alive) { b.ship.dmg.hull = 0; b.ship.alive = false; } // (a bulwark's way keeps it from a door)
          const p = e.flight.position, wall = e.stand?.kind === 'wall', c = Math.hypot(p.x, p.z), rest = things().filter((o) => o !== e && !(o.stand?.kind === 'wall')).map((o) => [o, o.flight.position.x]);
          for (let k = 0; k < 24 && d.on !== e; k++) {
            const a = wall ? Math.atan2(p.z, p.x) : Math.atan2(-p.z, -p.x) + k * 0.262, far = wall ? 30 : 16 + 2 * (k % 6), x = p.x + far * Math.cos(a), z = p.z + far * Math.sin(a);
            if (wall) { const from = { x: p.x + (80 * p.x) / c, z: p.z + (80 * p.z) / c }; d.pack = { ...d.pack, section: e, lane: { ...d.pack.lane, points: [from, { x: p.x, z: p.z }], went: [0, 80], breach: 1 } }; }
            Object.assign(d, { phase: 'goes', t: 0, look: 0, off: null, on: null, door: null, inside: !wall, out: wall, sink: 0, tip: 0, face: 0 });
            d.ship.under = false; d.ship.hidden = true; d.ship.flight.position.set(x, sim.terrain.surfaceAt(x, z) + 6, z);
            for (const [o] of rest) o.flight.position.x = 1e5;
            step(1 / 60);
            for (const [o, was] of rest) o.flight.position.x = was;
          }
          return d.on === e;
        };
        ${code} })()` });
      const see = `const d = starwake.digger, at = d.ship.flight.position; starwake.eye ??= (() => { const [a, u, h] = ${JSON.stringify(off)}, s = Math.sin(d.yaw), c = Math.cos(d.yaw); return at.clone().add({ x: a * c - h * s, y: u, z: -a * s - h * c }); })();
        const cam = gfx.camera, to = at.clone(); to.y += Math.min(d.sink, 6); cam.position.copy(starwake.eye); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(to); cam.updateMatrixWorld(); view.redraw(); gfx.render(); return d.phase + ' ' + d.t.toFixed(2);`;
      const comes = [...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "(() => { document.getElementById('hud').style.display = 'none'; starwake.day.set(12); return starwake.attackBase('full', 'bloom', 'assault') || 'FAIL: no attack'; })()" }];
      if (!frames) {
        const eye = ([a, u, h], fov, up = 0) => `const { at, yaw } = starwake.at, s = Math.sin(yaw), c = Math.cos(yaw), cam = gfx.camera; cam.position.copy(at).add({ x: ${a} * c - ${h} * s, y: ${u}, z: ${-a} * s - ${h} * c }); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(at.clone().add({ x: 0, y: ${up}, z: 0 })); cam.updateMatrixWorld(); view.redraw(); gfx.render(); return 'ok';`;
        const works = (s) => `for (let k = 0; k < ${s * 30}; k++) { d.on.dmg.hull = d.on.dmg.hullMax; step(1 / 30); }`;
        return [...comes,
          run("for (let t = 0; t < 150; t += 0.25) { step(0.25); const d = all()[0]; if (d?.phase === 'rolls' && d.t > 0.6) { starwake.digger = d; starwake.places = {}; return 'ok'; } } return 'FAIL: none came';"),
          ...Object.entries(DIGGER_AT).flatMap(([thing, [, which]]) => [
            run(`const d = starwake.digger, e = things().find((e) => ${which}); if (!e) return 'FAIL: no ${thing}, but ' + fight.guns.guns.map((g) => g.ship.role + g.ship.alive); if (!before(d, e)) return 'FAIL: no way to ${thing}'; for (let k = 0; k < 900 && !(d.phase === 'drills' && d.face >= 1); k++) { e.dmg.hull = e.dmg.hullMax; step(1 / 30); } if (d.on !== e || d.face < 1) return 'FAIL: it never drilled ${thing}: ' + d.phase; ${works(4)} starwake.at = starwake.places['${thing}'] = { at: d.ship.flight.position.clone(), yaw: d.yaw }; ${eye([17, 4, -4], 50)}`), { shot: `${thing}-1-beside` },
            run(eye([34, 20, -58], 70)), { shot: `${thing}-2-seat` },
            run(`const d = starwake.digger; ${works(3)} ${eye([-30, 30, -55], 70)}`), { shot: `${thing}-3-seat` }]),
          run("starwake.digger.ship.flight.velocity.set(0, 0, 0); for (const b of all()) { b.ship.dmg.hull = 0; b.ship.alive = false; } for (let k = 0; k < 240; k++) step(1 / 30); return 'ok';"),
          ...Object.keys(DIGGER_AT).flatMap((thing) => [run(`starwake.at = starwake.places['${thing}']; ${eye([3, 3, -13], 70)}`), { shot: `${thing}-4-scar` }]),
        ];
      }
      return [...comes,
        run(`for (let t = 0; t < 150;) { const by = starwake.digger ? 0.15 : 0.25; t += by; step(by); const d = starwake.digger ?? all()[0]; if (!d) continue; starwake.digger = d; if (${against ? 'true' : 'false'} && !starwake.set) { if (d.phase !== 'rolls' || d.t < 0.6) continue; starwake.set = true; ${against} } if (${when}) { ${first} return 'at ' + sim.time.toFixed(1); } } return 'FAIL: it never came to that: ' + JSON.stringify([sim.time, sim.baseFight === fight, fight.landings.map((k) => k.phase), fight.packs.map((p) => p.bells.length), starwake.digger?.phase]);`),
        ...Array.from({ length: frames }, (_, i) => [run(`${i ? 'for (let k = 0; k < 15; k++) step(1 / 60);' : ''} ${see}`), { shot: String(i).padStart(2, '0') }]).flat(),
        ...Array.from({ length: more }, (_, i) => [run(`const b = starwake.digger; ${i ? '' : 'for (let k = 0; k < 300; k++) step(1 / 60); breaks(b);'} for (let k = 0; k < 60; k++) step(1 / 60); ${see}`), { shot: `scar-${i}` }]).flat(),
      ];
    },
  }])),
  // The Bloom's sky guard (sim/skyguard.js) as it is drawn (render/skyguards.js), set by hand on open ground before Cairn, near its own pod: [what it shows, pictures, s between them, the eye off where it starts by its heading (aside, up, ahead), how wide it looks, how high up it looks at, and what it does `s` seconds on: `on` units ahead and `turn` round of where it started, its phase and `t`, where its gun points (off its heading, up), whether it is broken].
  ...Object.fromEntries(Object.entries({
    'skyguard-goes': ['rolls ahead, turning, and stops', 16, 0.25, [21, 8, 24], 50, 6, "const v = 9, far = 3; on(v * Math.min(s, far), 0.22 * Math.min(s, far)); is('goes', s); aim(0.25 * Math.sin(s), 0.12);"],
    'skyguard-plants': ['stops, opens its drum into the ground about it and stands', 16, 0.15, [21, 9, 22], 50, 5, "on(9 * Math.min(s, 0.3), 0); if (s < 0.45) is('goes', s); else if (s < 1.65) is('plants', s - 0.45); else is('stands', s - 1.65); aim(0, 0.15 + 0.3 * Math.min(1, s / 2));"],
    'skyguard-lifts': ['lifts again and goes on, the earth it broke left behind it', 14, 0.25, [15, 8, -14], 60, 4, "on(9 * Math.max(0, s - 1.4), 0); if (s < 0.3) is('stands', 5 + s); else if (s < 1.3) is('lifts', s - 0.3); else is('goes', s - 1.3); aim(0, 0.3);"],
    'skyguard-turns': ['planted, its gun coming about and up after what flies by', 12, 0.25, [17, 8, 19], 50, 5.5, "on(0, 0); is('stands', 5 + s); aim(1.1 * s, Math.min(1.25, 0.1 + 0.45 * s));"],
    'skyguard-aims': ['gathering its light and firing, twice', 16, 0.1, [13, 9, 24], 50, 8, "on(0, 0); is('stands', 5 + s); aim(0.5, 0.45); const g = b.ship.skyguard, shot = start + (s < 0.8 ? 0.8 : 1.6); g.fires = shot; g.fired = s < 0.8 ? null : start + 0.8;"],
    'skyguard-dies': ['broken where it stood planted', 12, 0.2, [18, 10, 20], 55, 4, "on(0, 0); is('stands', 5 + s); aim(0.6, 0.5); if (s > 0.15) breaks();"],
    'skyguard-dies-rolling': ['broken as it rolls', 12, 0.2, [18, 10, 20], 55, 4, "on(9 * Math.min(s, 0.2), 0); is('goes', s); aim(0.2, 0.1); if (s > 0.15) breaks();"],
    'skyguard-far': ['as near as it changes to fewer faces and just past that, planted and rolling, through a long glass and as you see it', 0, 0, [], 0, 5, "on(0, 0); if (starwake.goes) is('goes', s); else is('stands', 5 + s); aim(0.5, 0.3);"],
  }).map(([name, [what, frames, gap, off, fov, up, does]]) => [name, {
    describe: `the Bloom's sky guard ${what}${frames ? `: pictures ${gap} s apart` : ''}`,
    sheet: { columns: 4, kb: 700 },
    steps: ({ side, sector }) => {
      const run = (code, from = off.map((k) => (130 * k) / Math.hypot(...off))) => ({ call: `(() => { const { sim, gfx, view } = starwake, f = sim.player.flight, fight = sim.baseFight, b = starwake.skyguard, at = starwake.stood, yaw0 = starwake.faced;
        const still = () => { for (const e of sim.enemies) { if (e === b?.ship) continue; if (e.friendly) e.stun = 1e9; else if (e.role === 'shellpod') e.hidden = true; else if (!e.mount && !e.seatedOn && (b || !['bell', 'bulwark', 'digger', 'skyguard'].includes(e.role))) { e.alive = false; e.flight.position.x = 1e5; } }
          // (you hang behind the eye, near enough or far enough off that it is drawn as it would be for that)
          if (b) { const [a, u, h] = behind, s = Math.sin(yaw0), c = Math.cos(yaw0); f.position.set(at.x0 + a * c - h * s, sim.terrain.surfaceAt(at.x0, at.z0) + u, at.z0 - a * s - h * c); } else f.position.set(0, 900, 0); f.velocity.set(0, 0, 0); };
        const behind = ${JSON.stringify(from)}, start = starwake.start, on = (far, turn) => { const y = yaw0 + turn / 2; at.yaw = yaw0 + turn; at.x = at.x0 - far * Math.sin(y); at.z = at.z0 - far * Math.cos(y); at.y = sim.terrain.surfaceAt(at.x, at.z) + 6.95; }, is = (phase, t) => Object.assign(b.ship.skyguard, { phase, t }), aim = (yaw, pitch) => Object.assign(b.ship.skyguard.aim, { yaw: yaw0 + yaw, pitch });
        const breaks = () => { b.ship.dmg.hull = 0; b.ship.alive = false; }; // (as any ship of this army lies in a scene: a shot's own flash would hide how it falls)
        const step = (dt) => { still(); if (b) { const s = sim.time + dt - start; ${does} } starwake.advance(dt); };
        const see = (eye, fov, up) => { const cam = gfx.camera, s = Math.sin(yaw0), c = Math.cos(yaw0), p = starwake.follows ? b.ship.flight.position : { x: at.x0, z: at.z0 }, y = sim.terrain.surfaceAt(at.x0, at.z0), [a, u, h] = eye;
          cam.position.set(at.x0 + a * c - h * s, y + u, at.z0 - a * s - h * c); cam.position.y = Math.max(cam.position.y, sim.terrain.surfaceAt(cam.position.x, cam.position.z) + 3); cam.fov = fov; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(p.x, sim.terrain.surfaceAt(p.x, p.z) + up, p.z); cam.updateMatrixWorld(); view.redraw(); gfx.render(); };
        ${code} })()` });
      const steps = (s) => `for (let k = 0; k < ${Math.round(s * 60)}; k++) step(1 / 60);`;
      return [...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "(() => { document.getElementById('hud').style.display = 'none'; starwake.day.set(12); return starwake.attackBase('full', 'bloom', 'assault', null, 'ground', true) || 'FAIL: no attack'; })()" },
        run(`for (let t = 0; t < 150; t += 0.25) { step(0.25); const it = fight.packs.flatMap((k) => k.bells).find((k) => k.skyguard && k.ship.alive && !(k.climbs > 0)); if (!it) continue;
          // Held where the scene says, whatever the sim does with it: its place and heading are read from \`stood\`.
          const p = it.ship.flight.position, far = Math.hypot(p.x, p.z), x0 = p.x + (55 * p.z) / far + (25 * p.x) / far, z0 = p.z - (55 * p.x) / far + (25 * p.z) / far, stood = { x: x0, y: sim.terrain.surfaceAt(x0, z0) + 6.95, z: z0, x0, z0, yaw: it.yaw }; // (clear of the pod)
          for (const k of fight.packs) if (k !== it.pack) k.bells.length = 0; it.pack.bells.splice(0, Infinity, it); Object.assign(starwake, { skyguard: it, stood, faced: it.yaw, start: sim.time, follows: true });
          for (const k of ['x', 'y', 'z']) Object.defineProperty(p, k, { get: () => stood[k], set() {} }); Object.defineProperty(it, 'yaw', { get: () => stood.yaw, set() {} });
          it.ship.skyguard = { phase: 'goes', t: 0, aim: { yaw: it.yaw, pitch: 0 }, fires: null, fired: null, stunned: false }; return 'ok'; } return 'FAIL: none came';`),
        ...(frames ? [
          run(`starwake.start = sim.time + 1; return 'ok';`), run(`${steps(1)} return 'ok';`),
          ...Array.from({ length: frames }, (_, i) => [run(`${i ? steps(gap) : ''} see(${JSON.stringify(off)}, ${fov}, ${up}); return \`\${b.ship.skyguard.phase} \${b.ship.skyguard.t.toFixed(2)}\`;`), { shot: String(i).padStart(2, '0') }]).flat(),
        ] : ['stands', 'goes'].flatMap((phase) => [[225, 'near'], [235, 'far']].flatMap(([far, which]) => [[8, 'glass'], [60, 'seat']].flatMap(([wide, how]) => [
          run(`starwake.goes = ${phase === 'goes'}; ${steps(0.4)} see([${[0.62, 0.35, 0.7].map((k) => k * far)}], ${wide}, 5); return 'ok';`, [0.62, 0.35, 0.7].map((k, i) => k * (which === 'near' ? 150 : 300) - (i ? 0 : 60))), { shot: `${phase}-${how}-${which}` }])))),
      ];
    },
  }])),
  'bloom-both': {
    describe: "the Bloom's assault above and below at once (Tab+Delete, four times): its ship up there as you come down; a pod let go above seen falling below; up again to it wounded, seats empty and a winch gone; broken, and what is seen of that from the ground, near its fall and some seconds on; the sky clear after",
    steps: ({ side, sector }) => {
      const run = (code) => ({ call: `(() => { let { sim } = starwake, f = sim.player.flight, fight = sim.baseFight; const V = f.position.constructor, up = () => sim.baseFight.inSpace, now = () => { sim = starwake.sim; f = sim.player.flight; fight = sim.baseFight; },
        still = () => { for (const e of sim.enemies) if (!e.mount && !e.seatedOn && !['shellpod', 'bell'].includes(e.role)) { if (e.friendly) e.stun = 1e9; else e.alive = false; } const [tower] = sim.standing; if (tower) tower.dmg.hull = tower.dmg.hullMax; },
        away = () => { if (up()) f.position.set(0, 0, 0).copy(new V(...sim.plan.planets[sim.plan.descent].pos)).normalize().multiplyScalar(-750); else f.position.set(0, 800, 0); f.velocity.set(0, 0, 0); },
        go = (what, most = 90, by = 0.1) => { for (let t = 0; t < most; t += by) { if (what()) return true; away(); still(); starwake.advance(by); } return false; },
        cross = () => { const was = up(); for (let i = 0; i < 400 && up() === was; i++) {
          if (was) { const { pos, radius } = sim.plan.planets[sim.plan.descent], c = new V(...pos), n = c.clone().normalize(); f.position.copy(c).addScaledVector(n, -(radius + 110)); f.velocity.copy(n).multiplyScalar(80); } else { f.position.set(0, 1500, 0); f.velocity.set(0, 80, 0); }
          starwake.advance(1 / 60); now(); } return up() !== was; }; ${code} })()` });
      const look = (name, place, { fov = 60, from = '[260, 330, 300]' } = {}) => [run(`away(); starwake.day.set(12); starwake.advance(1 / 60); const to = (${place}).clone(), cam = starwake.gfx.camera, e = new V(...${from}); if (up()) { const n = to.clone().normalize(); e.copy(to).addScaledVector(n, -330).add(new V(60, 90, 40)); }
        f.position.copy(e).add(e.clone().sub(to).normalize().multiplyScalar(80)); starwake.advance(1 / 60); cam.position.copy(e); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(to); cam.updateMatrixWorld(); starwake.view.redraw(); starwake.gfx.render(); return 'ok';`), { shot: name }];
      const ship = 'fight.overhead.place', off = "fight.landings.filter((k) => k.seat !== undefined && k.ship?.alive && k.phase === (up() ? 'crosses' : 'far'))";
      return [
        ...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: "(() => { document.getElementById('hud').style.display = 'none'; return starwake.attackBase('fight', 'bloom', 'assault', null, 'both') || 'FAIL: no attack'; })()" },
        run("return cross() && up() || 'FAIL: not above';"),
        run(`return go(() => ${off}.length > 0 && ${off}.at(-1).gone > 0.12 * ${off}.at(-1).long, 160, 0.05) || 'FAIL: none let go';`), ...look('1-above', 'sim.crescent.flight.position'),
        run("return cross() && !up() || 'FAIL: not below';"), run("still(); starwake.advance(0.05); return fight.overhead.here && fight.landings.some((k) => k.seat !== undefined && k.phase === 'far') || 'FAIL: its pod is not seen';"),
        ...look('2-below-ship', ship), ...look('3-its-pod', `${off}[0].ship.flight.position.clone().lerp(${ship}, 0.25)`, { fov: 42 }),
        run("return cross() && up() || 'FAIL: not above';"), run("still(); starwake.advance(0.1); const c = sim.crescent; c.dmg.hull *= 0.55; for (const p of [c.vital[1], c.parts.find((q) => q.role === 'hornpeak')]) { p.dmg.hull = 0; p.alive = false; } return 'ok';"),
        run("return cross() && !up() || 'FAIL: not below';"), run("return cross() && up() || 'FAIL: not above';"), run("still(); starwake.advance(0.2); return sim.crescent.parts.some((p) => !p.alive) || 'FAIL: it is whole';"), ...look('4-above-wounded', 'sim.crescent.flight.position'),
        run("sim.invincible = true; const c = sim.crescent; sim.projectiles.spawn({ pos: c.flight.position.clone().add(new V(0, 90, 0)), vel: new V(0, -400, 0), damage: 1e7, owner: 'player', life: 1, radius: 4, source: sim.player.id }); for (let i = 0; i < 40 && c.alive; i++) starwake.advance(0.05); if (c.alive) return 'FAIL: it stands'; for (let i = 0; i < 10; i++) { away(); still(); starwake.advance(0.1); } return 'ok';"),
        run("return cross() && !up() || 'FAIL: not below';"), run("still(); starwake.advance(0.05); return fight.overhead.broken !== null || 'FAIL: it is not broken here';"), ...look('5-broken-below', ship), ...look('5b-near', ship, { fov: 20 }),
        run("go(() => false, 9); return 'ok';"), ...look('6-falls', ship), run("go(() => false, 14); return 'ok';"), ...look('7-lower', ship), run("go(() => fight.overhead.gone, 60); return fight.overhead.gone || 'FAIL';"), ...look('8-clear', ship),
      ];
    },
  },
  'bloom-pods': {
    describe: "the Bloom's raid on your base (Tab+Delete): a pod falling, from the wall and near; landed, open, its soldiers climbing out; the pack near and from a fighter's height; one lost; a pod shot apart; the same soldiers whole and in a few faces",
    steps: ({ side, sector }) => {
      const until = (what, most = 90) => ({ call: `(() => {
        const { sim } = starwake, f = sim.player.flight, fight = sim.baseFight;
        let k;
        for (let t = 0; t < ${most}; t += 0.2) { k = starwake.pod ??= fight.landings[0]; if (k) k.ship.hidden = true; for (const b of fight.packs[0]?.bells ?? []) b.ship.hidden = true; if (${what}) return 'at ' + sim.time.toFixed(1); f.position.set(-60, 420, 380); f.velocity.set(0, 0, 0); starwake.advance(0.2); }
        return 'FAIL: never ' + ${JSON.stringify(what)};
      })()` });
      // From there to there, off the pod or what is `on`; your ship hangs `back` behind the eye, which says what is near.
      const see = (away, at = [0, 0, 0], { back = 40, fov = 60 } = {}) => ({ call: `(() => {
        const { gfx, view, pod, sim } = starwake, f = sim.player.flight, cam = gfx.camera, out = Math.atan2(pod.spot.x, pod.spot.z), turned = ([x, y, z]) => [x * Math.cos(out) + z * Math.sin(out), y, z * Math.cos(out) - x * Math.sin(out)];
        const at = starwake.on ? starwake.on() : pod.ship.alive ? pod.ship.flight.position : pod.at, [ax, ay, az] = turned(${JSON.stringify(away)}), [bx, by, bz] = turned(${JSON.stringify(at)});
        const eye = f.position.clone().set(at.x + ax, at.y + ay, at.z + az), off = eye.clone().sub(at).normalize();
        f.position.copy(eye).addScaledVector(off, ${back}).y += ${back < 0 ? 30 : 0}; f.velocity.set(0, 0, 0); starwake.advance(1 / 60);
        cam.position.copy(eye); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.set(0, 1, 0); cam.lookAt(at.x + bx, at.y + by, at.z + bz); cam.updateMatrixWorld();
        view.redraw(); gfx.render();
        return 'ok';
      })()` });
      const bells = 'fight.packs[0]?.bells.filter((b) => b.ship.alive)';
      return [
        ...launchRun(side, Math.max(sector, 8)), ...invincible,
        { call: `(() => { document.getElementById('hud').style.display = 'none'; starwake.pod = starwake.on = undefined; return starwake.attackBase('fight', 'bloom', 'raid') || 'FAIL: no attack'; })()` },
        until("k && k.phase === 'far' && k.t > 4"), see([60, -1100, -900]), { shot: '1-far' },
        until("k.phase === 'falls' && k.t > 3.9"), see([40, -70, -190]), { shot: '2-falls' },
        until("k.phase === 'drills' && k.t > 0.35"), see([14, 16, -58], [0, 2, 0]), { shot: '3-lands' },
        until("k.phase === 'stands' && k.t > 0.6"), see([10, 12, -46]), { shot: '4-stands' },
        until("k.phase === 'opens' && k.t > 1.5"), see([14, 22, -46]), { shot: '5-opens' },
        until("k.phase === 'shell' && k.t > 0.4"), see([14, 14, -62], [0, 0, -8]), { shot: '6-out' },
        until("k.phase === 'shell' && k.t > 5"), { call: "(() => { const p = starwake.sim.baseFight.packs[0]; starwake.on = () => p.bells.find((b) => b.ship.alive).ship.flight.position; return 'ok'; })()" }, see([9, 6, -17]), { shot: '7-near' }, see([100, 60, -150], [0, 0, 0], { back: -60, fov: 5 }), { shot: '12-whole' }, see([100, 60, -150], [0, 0, 0], { back: 60, fov: 5 }), { shot: '13-few-faces' }, see([0, 60, -110]), { shot: '8-over' },
        until(`${bells}.some((b) => b.wait < 0.1 && b.on?.job)`), { call: "(() => { const { sim } = starwake; for (let i = 0; i < 90; i++) { starwake.advance(1 / 60); const b = sim.baseFight.packs[0].bells.find((o) => o.ship.alive && o.kick > 0.7); if (b) { starwake.on = () => b.ship.flight.position; return 'fired'; } } return 'FAIL: none fired'; })()" }, see([16, 5, 9], [0, 1, 0], { back: 60 }), { shot: '9-fires' },
        { call: `(() => { const { sim } = starwake, b = sim.baseFight.packs[0].bells.find((o) => o.ship.alive), at = b.ship.flight.position.clone(); starwake.on = () => at; b.ship.alive = false; starwake.advance(0.05); for (let i = 0; i < 14; i++) starwake.advance(1 / 30); return 'ok'; })()` }, see([9, 7, -17]), { shot: '10-falls' },
        { call: "(() => { for (let i = 0; i < 40; i++) starwake.advance(1 / 30); return 'ok'; })()" }, see([9, 7, -17]), { shot: '11-lies' },
        until("fight.fliers.some((e) => e.alive && ['striker', 'gunner', 'shutter'].includes(e.role))"),
        { call: "(() => { const { fliers } = starwake.sim.baseFight, e = fliers.find((o) => o.alive && ['striker', 'gunner', 'shutter'].includes(o.role)); e.dmg.hull = e.dmg.hullMax = 1e6; starwake.on = () => e.flight.position; return 'ok'; })()" }, see([12, 5, -26]), { shot: '14-flyer' }, see([30, 22, -80]), { shot: '15-over' },
      ];
    },
  },
  baseground: {
    describe: 'the ground your base is fought on (--gpu): all of its top from straight above in clear air, the way in from the pilot\'s seat, a squad on its way from a landing ground, and that seen from the wall',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 10)), ...invincible,
      { call: `starwake.attackBase() || 'FAIL: no attack'` },
      { settle: 2 }, { shot: 'way-in' },
      { call: PASS_OVER_BASE(48) },
      { call: SEE_BASE([-318, 262, 150], [-520, 196, 0]) }, { shot: 'squad' },
      { call: SEE_BASE([262, 236, 20], [560, 205, -60]) }, { shot: 'from-the-wall' },
      { call: `(() => { // straight down in clear air: nothing nearer than the tower's top is drawn, nor the haze
        const { gfx, view } = starwake, cam = gfx.camera, { near, fov } = cam;
        view.redraw();
        cam.position.set(0, 2200, -139); cam.lookAt(0, 0, -140); Object.assign(cam, { near: 1680, fov: 34 }); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        const { fog } = gfx.scene, was = [fog.near, fog.far];
        [fog.near, fog.far] = [1e6, 2e6];
        gfx.render();
        [fog.near, fog.far] = was;
        Object.assign(cam, { near, fov }); cam.updateProjectionMatrix();
        return 'ok';
      })()` }, { shot: 'above' },
    ],
  },
  basemarks: {
    describe: "the attack on your base: a dropship and vehicles your guns lay on, ringed, with the comms' line; then a tank left alone at the tower, its place on the radar and what the comms say",
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 10)), ...invincible,
      { call: `starwake.attackBase() || 'FAIL: no attack'` },
      { call: PASS_OVER_BASE(33) },
      { call: `(() => {
        const { sim } = starwake, k = sim.baseFight.landings.find((l) => l.ship.alive), at = k.ship.flight.position, f = sim.player.flight;
        for (let t = 0; t < 1.5; t += 0.05) {
          for (const e of [k.ship, ...sim.baseFight.vehicles.map((v) => v.ship)]) e.spottedAt = sim.time;
          ${HANG('[at.x * 0.6, at.y + 50, at.z * 0.6 + 60]', 'at')}
        }
        return k.phase + ', ' + sim.baseFight.vehicles.length + ' vehicles';
      })()` }, { shot: 'spotted' },
      { call: `(() => {
        const { sim } = starwake, { driven } = sim.baseFight, [tank] = driven.setDown('west', { x: -556, z: 12 }), f = sim.player.flight;
        tank.ship.flight.position.set(-150, tank.ship.flight.position.y, 4);
        tank.lane.points.length = tank.next = 1;
        for (const e of sim.enemies) if (e !== tank.ship && !e.friendly) e.alive = false;
        tank.ship.atTower = sim.time - 9;
        for (let t = 0; t < 2.5; t += 0.05) {
          tank.ship.dmg.hull = tank.ship.dmg.hullMax;
          ${HANG('[-300, 300, 150]', 'tank.ship.flight.position')}
        }
        return 'at the tower ' + (sim.time - tank.ship.atTower).toFixed(0) + ' s';
      })()` }, { shot: 'left' },
    ],
  },
  basefall: {
    describe: 'your base falling: the wall and guns lost, its tower coming down, and the run-over screen after it',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, 10)), ...invincible,
      { call: `starwake.attackBase() || 'FAIL: no attack'` },
      { call: PASS_OVER_BASE(55) },
      { call: `(() => { const f = starwake.sim.baseFight; for (const s of starwake.sim.standing.slice()) if (['wall1', 'wall2', 'wall3'].includes(s.stand.at)) { s.alive = false; s.dmg.hull = 0; } f.stands.tower.dmg.hull *= 0.4; for (let i = 0; i < 90; i++) starwake.advance(1 / 60); return f.broken.join(' '); })()` },
      { call: SEE_BASE([330, 290, 330], [40, 215, 0]) }, { shot: 'broken' },
      { call: `(() => { const { tower } = starwake.sim.baseFight.stands; tower.dmg.hull = 0; tower.dmg.dead = true; tower.alive = false; for (let i = 0; i < 32; i++) { starwake.sim.player.flight.position.set(0, 330, 420); starwake.advance(0.06); } return starwake.sim.baseFight.over; })()` },
      { shot: 'falling' },
      { call: `(() => { starwake.advance(2); return document.querySelector('.ro-score')?.textContent ?? 'FAIL: no run-over screen'; })()` },
      { call: `(() => { const ro = document.querySelector('.ro-capital button'); if (ro?.textContent !== 'See Cairn') return 'FAIL: no way to Cairn'; const at = (type) => document.querySelector('.ro-score').dispatchEvent(new PointerEvent(type, { bubbles: true })); at('pointerdown'); at('click'); return 'ok'; })()` },
      { settle: 1 }, { shot: 'over' },
      { call: `(() => { document.querySelector('.ro-capital button').click(); return 'ok'; })()` },
      { settle: 1 }, { shot: 'cairn' },
    ],
  },
  starfall: {
    describe: "the Starwake's own ability: its shell filling with the main gun's shots, full, and all of them falling on a dart ahead, with the pulse blasters, the scatter gun, the needle gun and the arc caster",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, { key: 'Tab+KeyW' }, { settle: 2 },
      ...['pulse', 'scatter', 'needlegun', 'arccaster'].flatMap((gun) => [
        { call: `(() => {
          const { run } = starwake, armed = run.loadouts[run.ship];
          starwake.progress.items['${gun}'] = 3;
          run.loadouts = { ...run.loadouts, [run.ship]: { ...armed, primary: { id: '${gun}', level: 3 } } };
          if (!starwake.jumpToSector(${Math.max(sector, 9)}, { planet: false, twist: null, battle: null, capital: null })) return 'FAIL: jumpToSector refused';
          starwake.advance(0.5);
          const { sim } = starwake, p = sim.player;
          if (p.primary.id !== '${gun}') return 'FAIL: armed with ' + p.primary.id;
          for (const e of sim.enemies) e.alive = false;
          p.ability.cooldown = 0;
          const V = p.flight.position.constructor, ahead = new V(0, 0, -1).applyQuaternion(p.flight.quaternion);
          const mark = window.__mark = sim.spawnEnemy('gunboat', ahead.multiplyScalar(170).add(p.flight.position));
          mark.stun = 60; mark.dmg.hull = mark.dmg.hullMax = 1e5;
          window.__hold = (s, on) => { for (let t = 0; t < s; t += 1 / 60) { mark.flight.position.copy(new V(0, 2, -170).applyQuaternion(p.flight.quaternion).add(p.flight.position)); mark.flight.velocity.copy(p.flight.velocity); starwake.input.press = on; starwake.advance(1 / 60); } return p.ability.active.toFixed(2) + ' s left, ' + p.ability.shell.count + ' hang'; };
          return p.ability.id;
        })()` },
        { call: `(() => { const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyX' })); key('keydown'); __hold(1 / 60); key('keyup'); return __hold(1); })()` }, { shot: `${gun}-filling` }, { call: '__hold(1.8)' }, { shot: `${gun}-full` }, { call: '__hold(0.3)' }, { shot: `${gun}-falling` },
      ]),
    ],
  },
  'starfall-many': {
    describe: "a Starfall shared out, from your seat: nobody, one, three and six foes before you at level 1 and six at level 5, the shell full, on its way, and what is left of them",
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible, { key: 'Tab+KeyW' }, { settle: 2 },
      ...[[0, 1], [1, 1], [3, 1], [6, 1], [6, 5]].flatMap(([many, level]) => [
        { call: `(() => {
          const { run } = starwake, armed = run.loadouts[run.ship], seats = Object.fromEntries(Object.keys(armed.abilities).map((k) => [k, { id: 'starfall', level: ${level} }]));
          starwake.progress.items.starfall = ${level};
          run.loadouts = { ...run.loadouts, [run.ship]: { ...armed, abilities: seats } };
          if (!starwake.jumpToSector(${Math.max(sector, 9)}, { planet: false, twist: null, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor('ringed', 4242)} })) return 'FAIL: jumpToSector refused';
          starwake.advance(0.5);
          const { sim } = starwake, p = sim.player, V = p.flight.position.constructor;
          if (p.ability.id !== 'starfall' || p.ability.level !== ${level}) return 'FAIL: ' + p.ability.id + ' ' + p.ability.level;
          for (const e of [...sim.enemies, ...sim.wing]) e.alive = false;
          p.ability.cooldown = 0;
          const place = ([, off, up, d]) => new V(Math.sin(off * Math.PI / 180) * d, up, -Math.cos(off * Math.PI / 180) * d).applyQuaternion(p.flight.quaternion).add(p.flight.position);
          // Each: what it is, its degrees off your nose, how high, how far.
          const foes = [['dart', 2, 6, 140], ['dart', -17, 14, 150], ['frigate', 15, -12, 240], ['dart', 23, 10, 150], ['dart', -31, 4, 160], ['dart', 38, 8, 160]].slice(0, ${many}).map((at) => { const e = sim.spawnEnemy(at[0], place(at)); e.stun = 60; return { e, at }; });
          window.__hold = (s) => { for (let t = 0; t < s; t += 1 / 60) { for (const e of sim.enemies) if (!foes.some((f) => f.e === e)) e.alive = false; for (const { e, at } of foes) if (e.alive) { e.flight.position.copy(place(at)); e.flight.quaternion.copy(p.flight.quaternion); e.flight.velocity.copy(p.flight.velocity); } starwake.advance(1 / 60); } return p.ability.active.toFixed(2) + ' s left; ' + (foes.map(({ e, at }) => e.role + ' at ' + at[1] + (e.alive ? ' has ' + Math.round(e.dmg.shield + e.dmg.hull) : ' down')).join(', ') || 'nobody'); };
          return __hold(0.1);
        })()` },
        { call: `(() => { const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyX' })); key('keydown'); __hold(1 / 60); key('keyup'); return __hold(starwake.sim.player.ability.active - 0.1); })()` },
        ...[[0, 'full', 'full'], [0.3, 'falls', 'on its way'], [0.7, 'after', 'after']].flatMap(([s, shot, say]) => [{ call: `__hold(${s})` }, { shot: `${many}-level-${level}-${shot}`, say: `Level ${level}, ${many || 'no'} foe${many === 1 ? '' : 's'}: ${say}` }]),
      ]),
    ],
  },
  'mystery-ship': {
    describe: 'the ship nobody knows in the Shop with 0 to 5 chapters done and in the Loadout, the black coming off it once it is won, and its row, sheet and ability after',
    steps: ({ side }) => {
      const at = (voyage) => ({ call: `(() => { starwake.progress.voyage = ${JSON.stringify(voyage)}; return 'ok'; })()` });
      const shop = [{ click: '#dock-tab-loadout' }, { click: '#dock-tab-shop' }, { click: '.shop-cat[data-cat="ships"]' }, { click: '.shop-pick[data-pick="ship:unknown"]' }];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 },
        ...[0, 1, 2, 3, 4, 5].flatMap((done) => [at({ heard: 4 * done, done }), ...shop, { wait: 2600 }, { shot: `chapters-${done}`, say: `${done} chapters done` }]),
        { click: '#dock-tab-loadout' }, { click: '.sheet-pick' }, { wait: 500 }, { shot: 'loadout', say: 'The Loadout' },
        { call: `(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'W', shiftKey: true })); return starwake.progress.voyage.ship ? 'won' : 'FAIL: not won'; })()` },
        ...[500, 700, 500].flatMap((ms, k) => [{ wait: ms }, { shot: `unveiling-${k + 1}`, say: `The black coming off, ${k + 1}` }]),
        { wait: 2600 }, { shot: 'won', say: 'Won' },
        { click: '#dock-tab-loadout' }, { wait: 900 }, { shot: 'won-loadout', say: 'Won, in the Loadout' },
        { click: '.dock-pin[data-group="ability"]' }, { wait: 500 }, { shot: 'won-ability', say: 'Its own ability' },
      ];
    },
  },
  'starfall-card': {
    describe: "Starfall's card in the Shop (the Starwake's upgrades) and its choice in the Loadout at levels 1, 3 and 5",
    steps: ({ side }) => [
      { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 400 },
      { call: `(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'W', shiftKey: true })); return starwake.progress.voyage.ship ? 'won' : 'FAIL: not won'; })()` },
      { wait: 4500 }, // the black comes off it
      ...[1, 3, 5].flatMap((level) => [
        { call: `(() => { starwake.progress.credits = 20000; starwake.progress.items.starfall = ${level}; return 'ok'; })()` },
        { click: '#dock-tab-loadout' }, { click: '#dock-tab-shop' }, { click: '.shop-cat[data-cat="upgrades"]' }, { click: '.shop-pick[data-pick="item:starfall"]' }, { wait: 900 }, { shot: `shop-${level}`, say: `Shop, level ${level}` },
        { click: '#dock-tab-loadout' }, { click: '.dock-pin[data-group="ability"]' }, { wait: 600 }, { shot: `loadout-${level}`, say: `Loadout, level ${level}` },
      ]),
    ],
  },

  city: {
    describe: 'a city surface (L until the biome is a city; the city biome needs sector 5 or later, so this starts there)',
    steps: ({ side, sector }) => [
      ...launchRun(side, Math.max(sector, CITY_FROM)), ...invincible,
      { key: 'KeyL' },
      { key: 'KeyL', until: `starwake.sim.terrain?.plan.biome === 'city'`, max: 12 },
      { settle: 3 },
      { shot: 'city' },
    ],
  },
  'fused-raiders': {
    describe: "each navy's raiders, plain (left) and fused by the Bloom (right), close and from 250; then fused ones among the Bloom's own flyers in its raid over your base",
    steps: ({ side }) => {
      // Stand ships before the eye, the sim held: `list` of [role, how (spawnEnemy's opts: no group, so no Reaver's escorts), look, x, y] at `far` from a camera looking a little down.
      const pose = (list, far, fov = 60) => ({ call: `(() => { const { sim } = starwake, f = sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor;
        starwake.loop.setPaused(true); for (const e of sim.enemies) e.alive = false; for (const w of sim.wing) w.alive = false; starwake.advance(1 / 60);
        const eye = new V(0, 60, 0).add(starwake.posedAt ??= f.position.clone()), ahead = new V(0, 0.8, -0.6).normalize(), right = new V(1, 0, 0), up = right.clone().cross(ahead); const made = [];
        f.position.copy(eye).addScaledVector(ahead, -60); f.velocity.set(0, 0, 0);
        // seen from over them (the eye looks up, off the planet), so each is rolled to show its back, where the growth is
        const quat = new Q().setFromAxisAngle(new V(1, 0, 0), 1.9).multiply(new Q().setFromAxisAngle(new V(0, 1, 0), -1.9));
        for (const [role, how, look, x, y] of ${JSON.stringify(list)}) { const e = sim.spawnEnemy(role, eye.clone().addScaledVector(ahead, 300), quat, look, how); if (!e) return 'FAIL ' + role; const k = ${far} ? 1 : e.radius, at = eye.clone().addScaledVector(ahead, ${far} || 3.1 * k).addScaledVector(right, x * k).addScaledVector(up, y * k); made.push([e, at]); }
        const hold = () => { for (const [e, at] of made) { e.flight.position.copy(at); e.flight.quaternion.copy(quat); e.flight.velocity.set(0, 0, 0); e.arrival = 0; } }; hold(); starwake.advance(1 / 60); hold();
        const cam = starwake.gfx.camera; cam.position.copy(eye); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.copy(up); cam.lookAt(eye.clone().add(ahead)); cam.updateMatrixWorld(); for (let i = 0; i < 30; i++) { starwake.advance(1 / 120); hold(); cam.position.copy(eye); cam.fov = ${fov}; cam.updateProjectionMatrix(); cam.up.copy(up); cam.lookAt(eye.clone().add(ahead)); cam.updateMatrixWorld(); starwake.view.redraw(); } starwake.gfx.render(); return 'ok'; })()` });
      const ROLES = ['dart', 'strafer', 'gunboat'];
      return [
        ...launchRun(side, 10), ...invincible,
        { call: "starwake.attackBase('fight', 'bloom', 'raid', null, 'space') || 'FAIL: no attack'" },
        { call: "(() => { for (let i = 0; i < 40; i++) starwake.advance(1 / 20); document.getElementById('hud').style.display = 'none'; return 'ok'; })()" },
        ...[...['compact', 'hegemony'].flatMap((navy) => ROLES.map((role) => [navy, role])), ['compact', 'aegis'], ['hegemony', 'tether'], ['rogue', 'reaver']].flatMap(([navy, role]) => {
          const pair = (gap) => [[role, { side: navy }, 7, -gap, 0], [role, { host: navy }, 7, gap, 0]];
          return [pose(pair(1.15), 0), { wait: 150 }, { shot: `${navy}-${role}-near` }];
        }),
        ...['compact', 'hegemony'].flatMap((navy) => [
          pose(ROLES.flatMap((role, i) => [[role, { side: navy }, 7, -30, 34 - i * 34], [role, { host: navy }, 7, 30, 34 - i * 34]]), 250), { wait: 150 }, { shot: `${navy}-far250` },
        ]),
        pose([['dart', { host: 'hegemony' }, 7, -34, 10], ['striker', {}, 3, -14, -8], ['strafer', { host: 'hegemony' }, 8, 2, 14], ['gunner', {}, 4, 20, -4], ['gunboat', { host: 'hegemony' }, 9, 38, 8], ['shutter', {}, 5, 8, -20]], 75), { wait: 150 }, { shot: 'raid-together-75' },
        pose([['dart', { host: 'hegemony' }, 7, -80, 24], ['striker', {}, 3, -38, -16], ['strafer', { host: 'hegemony' }, 8, 4, 34], ['gunner', {}, 4, 48, -6], ['gunboat', { host: 'hegemony' }, 9, 90, 20], ['shutter', {}, 5, 16, -42]], 250), { wait: 150 }, { shot: 'raid-together-250' },
      ];
    },
  },
  'new-looks': {
    describe: 'new looks in open space: a needlefin near and its shoal at 300, each navy\'s and the rogues\' burner, a husk growing over a wreck at 0, 2, 4 and 6 s, an escape pod near and far',
    steps: ({ side, sector }) => [...launchRun(side, Math.max(sector, 10)), ...invincible, ...NEW_LOOKS_SPACE],
  },
  'new-looks-modules': {
    describe: 'new looks of your modules (--side): the wingman drone docked and flying, the decoy beacon just thrown and 2 s on',
    steps: ({ side, sector }) => NEW_LOOKS_MODULES(side, sector),
  },
  'new-looks-station': {
    describe: "the station of a defend sector in your navy's look (--side), near and far",
    steps: ({ side, sector }) => [...launchRun(side, Math.max(sector, 10)), ...invincible, ...NEW_LOOKS_STATION(side, Math.max(sector, 10))],
  },
};
