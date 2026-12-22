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
//   { shot: 'name' }               save a PNG, `<out>/<scenario>-<name>.png`
// `fail` in a `call`'s result string (a thrown error, or a returned string starting "FAIL") stops the run.

import { CITY_FROM, seedFor } from '../src/gen/scene.js'; // the first sector with a city biome
import { fillTerritory } from '../src/sim/territory.js';

const SIDE_CHOICE = (side) => `#sides button[data-side="${side}"]`;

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
  { call: `(() => { window.__shotReseed(window.__shotSeed); document.querySelector('.dock-launch').click(); starwake.loop.setPaused(true); return 'launched'; })()` },
  ...(sector > 1 ? [{ call: `starwake.jumpToSector(${sector}) || 'FAIL: jumpToSector refused'` }] : []),
  { settle: 1 },
];

const invincible = [
  { key: 'KeyI' },
  { call: `starwake.sim.invincible ? 'ok' : 'FAIL: not invincible'` },
];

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

/** Focus the route destination whose card has a line of `kind`, so its card shows. */
const FOCUS_CARD = (kind) => `(() => {
  for (const b of document.querySelectorAll('.route-dest')) {
    b.focus();
    if (document.querySelector('.route-detail .route-line[data-kind="${kind}"]')) return 'showing a ${kind} card';
  }
  return 'FAIL: no ${kind} card';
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

/** From sector n up, open the route cards until one is a bounty, and focus it. */
const BOUNTY_CARD = (from) => `(() => {
  for (let n = ${from}; n < ${from} + 60; n++) {
    starwake.jumpToSector(n);
    starwake.warpToRoute();
    for (const b of document.querySelectorAll('.route-dest')) {
      b.focus();
      if (/CREDIT BOUNTY/.test(document.querySelector('.route-detail')?.textContent ?? '')) return 'a bounty card from sector ' + n;
    }
  }
  return 'FAIL: no bounty card in 60 sectors';
})()`;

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
    for (let s = 0; s < 8; s++) { hold(you, away); sw.advance(1); }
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
 * its biome, or any but `not`): the same seed finds the same one.
 */
const FIND_CONVOY = (from, { biome = null, not = null } = {}) => `(() => {
  const L = () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyL' })); };
  const fits = () => starwake.sim.convoy && ${biome ? `starwake.sim.terrain.plan.biome === '${biome}'` : 'true'} && ${not ? `starwake.sim.convoy.plan.kind !== '${not}'` : 'true'};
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

/** L until the surface's biome is `biome` and (if `test`, a page expression over `sim`) it holds. */
const SURFACE = (biome, test = 'true') => [
  { key: 'KeyL', until: `starwake.sim.terrain?.plan.biome === '${biome}' && ((sim) => ${test})(starwake.sim)`, max: 14 },
];
const OPEN_BIOMES = ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien'];

// The preview's show runs slowly headless (two steps a frame), so a capital ship takes this long to finish jumping in.
const SETTLE_CAPITAL = 30000;

/** Each capital's shots: from attack range, 300, 450 and 600 off its starboard flank, 300 off its port one (one is usually in shadow) and 300 off its engines. */
const capitalShots = (design) => [[300, 1], [450, 1], [600, 1], [300, -1], [300, 1, true]]
  .flatMap(([off, flank, stern = false]) => [{ call: CAPITAL_AT(design, off, flank, stern) }, { shot: `${stern ? 'stern' : flank > 0 ? 'starboard' : 'port'}-${off}` }]);

/**
 * `seconds` of a duel with the sector's boss, held still, you a few of its radii off its flank and looking at it, its
 * guards gone and its shield down, `dps` of your bolts striking it all the while; with `to`, its hull put there first.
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
    for (const p of boss.parts) { p.stun = 1; if (['hangar', 'vent', 'gland', 'node', 'pylon', 'clamp'].includes(p.role)) p.alive = false; }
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
    if (left === null && (${until})) left = ${more};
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
const SIDE_ON = 'Math.abs(new V(0, 0, -1).applyQuaternion(boss.flight.quaternion).dot(f.position.clone().sub(boss.flight.position).normalize())) < 0.35';
const MID_LEG = `ai.course.run && boss.flight.velocity.length() > 38 && ${SIDE_ON}`;

/** A boss as built, hardened under heavy fire, sealing at its phase mark (as it flares, and a second on), then let go. */
const BRACED = (n, boss) => [
  { call: JUMP(n, JSON.stringify({ boss, planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === '${boss}'`) },
  { call: BOSS_IN },
  { call: DUEL(1, 10) }, { shot: `${boss}-soft` },
  { call: DUEL(2.5, 1200, 1) }, { shot: `${boss}-hardened` },
  { call: DUEL(0.35, 1200, 0.602) }, { shot: `${boss}-sealing` },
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

export const SCENARIOS = {
  title: {
    describe: 'the title screen',
    steps: () => [{ wait: 600 }, { shot: 'title' }],
  },
  dock: {
    describe: 'the dock (the Shop) for the chosen side',
    steps: ({ side }) => [{ click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 900 }, { shot: 'dock' }],
  },
  encounters: {
    describe: "the dock's Encounters tab on the Meridian's and the Bastion's previews, and each navy's pilots page (its roster, or for your own navy a note; --side bloom shows both rosters)",
    steps: ({ side }) => {
      const open = (id, page) => [
        { call: `(() => { const b = document.querySelector('.enc-page-tab[data-page="${page}"]'); if (!b) return 'FAIL: no page ${page}'; b.click(); const t = document.querySelector('.enc-tile[data-id="${id}"]'); if (!t) return 'FAIL: no tile ${id}'; t.click(); return 'ok'; })()` },
        { settle: 6 }, { wait: 4000 },
      ];
      return [
        { click: '#screen' }, { click: SIDE_CHOICE(side) }, { wait: 600 },
        { call: `(() => { for (const id of ['meridian', 'bastion', 'carrier', 'dreadnought']) starwake.progress.defeated[id] = 1; return 'ok'; })()` },
        { click: '.dock-tab[data-tab="encounters"]' }, { wait: 600 },
        ...open('meridian', 'capital-ships'), { wait: SETTLE_CAPITAL }, { shot: 'meridian' },
        ...open('bastion', 'capital-ships'), { wait: SETTLE_CAPITAL }, { shot: 'bastion' },
        ...['compact', 'hegemony'].flatMap((navy) => [
          { call: `(() => { const b = document.querySelector('.enc-page-tab[data-page="${navy}-pilots"]'); if (!b) return 'FAIL: no pilots page'; b.click(); return document.querySelector('.enc-page :is(.enc-tile, .dock-note)') ? 'ok' : 'FAIL: an empty pilots page'; })()` },
          { wait: 400 }, { shot: `${navy}-pilots` },
        ]),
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
    describe: 'the carrier on its course: on a leg, the same leg 4 s on from where you were looking, turning, its guns and its hatches close up, launching, its flak ring ahead of you and its burst, its side flares, and its last stand',
    steps: ({ side, sector }) => [
      ...launchRun(side, sector), ...invincible,
      { call: JUMP(sector, JSON.stringify({ boss: 'carrier', planet: false, twist: null, capital: null, battle: null }), `starwake.run.boss === 'carrier'`) },
      { call: BOSS_IN }, { settle: 3 },
      { call: PARADE({ until: MID_LEG }) }, { shot: 'leg' },
      { call: PARADE({ how: 'stare', more: 4 }) }, { shot: 'leg-4s-on' },
      { call: PARADE({ until: '!ai.course.run && ai.course.age > 3 && ai.course.age < 4' }) }, { shot: 'turn' },
      { call: PARADE({ until: SIDE_ON, more: 0.5, off: 130, high: 0.7 }) }, { shot: 'guns' },
      { call: PARADE({ until: SIDE_ON, more: 0.5, off: 130, high: -0.8 }) }, { shot: 'hatches' },
      { call: PARADE({ until: 'boss.fighters >= 2', more: 1.1, off: 260, fighters: true }) }, { shot: 'launch' },
      { call: PARADE({ until: 'ai.flak > (ai.was ?? 9) || (ai.was = ai.flak, false)', more: 0.4, off: 300, how: 'fly', flak: true }) }, { shot: 'flak-ring' },
      { call: PARADE({ more: 0.55, off: 300, how: 'fly', flak: true }) }, { shot: 'flak-burst' },
      { call: PARADE({ until: `(() => { let n = 0; sim.flares.forEachAlive((x) => { if (x.from === boss) n++; }); return n > 0; })()`, more: 0.6, off: 200 }) }, { shot: 'side-flares' },
      { call: PARADE({ first: `for (const p of boss.parts) if (p.role === 'hangar') p.alive = false`, until: 'ai.stood', more: 1.3, off: 300, fighters: true }) }, { shot: 'last-stand' },
    ],
  },
  braced: {
    describe: 'a carrier and an ovarch (sector 8 up): as built, hardened under heavy fire, sealing at a phase mark, sealed, and cooled',
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...['carrier', 'ovarch'].flatMap((boss) => BRACED(Math.max(8, sector), boss))],
  },
  meridian: {
    describe: "an enemy Meridian with its parts, seen from attack range (300, 450 and 600 off its starboard flank, 300 off its port and its stern)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...capitalShots('meridian')],
  },
  bastion: {
    describe: "an enemy Bastion with its parts, seen from attack range (300, 450 and 600 off its starboard flank, 300 off its port and its stern)",
    steps: ({ side, sector }) => [...launchRun(side, sector), ...invincible, ...capitalShots('bastion')],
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
      ...[['open', `starwake.sim.terrain?.plan.biome !== 'city'`], ['city', `starwake.sim.terrain?.plan.biome === 'city'`]].flatMap(([where, test]) => [
        { key: 'KeyL', until: `${test} && starwake.sim.enemies.some((e) => e.alive && e.caller)`, max: 21 },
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
};
