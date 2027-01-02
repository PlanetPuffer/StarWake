// The built game opened and put into a scene for the tools that measure it (gpuframe.mjs, heat.mjs): the same sector, seed
// and steps every time, the page served to the browser from this process, so no port is used and no save is touched.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import { holdHour, isStale, seededRandomSource } from '../../scripts/shot-lib.mjs';
import { CALM, FIGHTS } from '../../src/audio/turns.js';
import { STAR_HEAT_RANGE, seedFor } from '../../src/gen/scene.js';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const SEED = 7, SECTOR = 9;

/** Page code: sector `n` again with `changes` (no planet, twist or battle; `changes`: more to say of it), then `seconds` of play. */
const SPACE = (environment, seconds, then = '', changes = '') => `
  if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: null, sectorSeed: ${seedFor(environment, 4242)}${changes} })) throw new Error('no sector');
  sw.sim.invincible = true; sw.advance(${seconds}); ${then}`;
/** Page code: from `eye` to `to`, `ball` the middle ball of the field's first dead warship. */
const HULKS = (eye, to) => `{ const s = sw.sim, V = s.player.flight.position.constructor, [d] = s.derelictHulks, ball = d.spheres[d.spheres.length >> 1]; ${FACE(eye, to)} }`;
/** Page code: the rogues' space (gen/roguespace.js) from `eye` to `to` (code; `way`: through its thick place, from the open end), a full wave, your squadron and their shots about you. */
const ROGUES = (eye, to) => `sw.rogueSpace(3, { planet: false, boss: null, mix: { kind: 'squadron', role: 'defence', wing: 4 } }); sw.sim.invincible = true; sw.advance(1); {
    const s = sw.sim, f = s.player.flight, V = f.position.constructor, thick = s.plan.litter.ships.find((x) => x.kind === 'thick'), way = thick.through.map((p) => new V(...p));
    if (/bow|engines/.test(thick.pieces[0].name)) way.reverse();
    const at = (x, y, z) => new V(x, y, z).applyQuaternion(f.quaternion).add(f.position);
    const eye = ${eye}, to = ${to}, stand = () => { f.position.copy(eye); f.velocity.set(0, 0, 0); const d = to.clone().sub(eye).normalize(), q = f.quaternion; q.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-d.x, -d.z)).multiply(q.clone().setFromAxisAngle(new V(1, 0, 0), Math.asin(d.y))); sw.aim.reset(q); };
    stand();
    for (const [role, n, ...p] of [['gunboat', 3, -60, 30, -260], ['reaver', 1, 60, 30, -300], ['strafer', 5, 40, -20, -220], ['dart', 8, 0, 20, -160]]) s.spawnGroup(role, at(...p), n, undefined, undefined, { side: 'rogue' });
    for (let i = 0; i < 50; i++) { stand(); sw.advance(0.05); }
    if (s.enemies.length < 8 || !s.wing.length) throw new Error('no fight: ' + s.enemies.length + ' of them, ' + s.wing.length + ' of yours');
  }`;
/** Page code: after a scene of the rogues' space, their cruiser `far` ahead of you, turned `round` from prow on (radians), with all of it lit: open, a fin's jet at full and another's half, its point parted and sparking, every bore alight. It is drawn only, and has no part in the fight yet. */
const SHEATH = (far, round, state = '') => `{
    const f = sw.sim.player.flight, V = f.position.constructor, q = f.quaternion.clone();
    const ship = sw.view.cruisers.add('sheath', { position: new V(0, 0, -${far}).applyQuaternion(q).add(f.position), quaternion: q.multiply(q.clone().setFromAxisAngle(new V(0, 1, 0), Math.PI + ${round})) });
    Object.assign(ship.state, { act: 1, parted: 1, spark: 1, engine: 0.4, heat: [1, 0.6, 0.2], jets: [1, 0.5, 0], bores: ship.state.bores.map(() => 1) }${state && `, ${state}`});
    sw.advance(0.05);
  }`;
/** Page code: the rogues' cruiser as the sim flies it, gliding on its jets, you `far` before it; with `then` done to it (`c` the sim's, `ship` the picture's), and come back with the memory `back` (roguecruiserback.js). */
const SHEATHFLIES = (far, then = '', back) => `{
    const s = sw.sim, f = s.player.flight, c = s.callRogueCruiser(11, ${JSON.stringify({ back })}), stood = f.position.clone(), on = (n) => { for (let i = 0; i < n * 60; i++) { f.position.copy(stood); sw.advance(1 / 60); } };
    let t = 0;
    for (; t < 60 && !(c.fly.state === 'glide' && c.fly.act === 1 && c.fly.fins.some((o) => o.fire > 0.3)); t += 0.1) on(0.1);
    if (t >= 60) throw new Error('it never glides');
    const V = f.position.constructor, ship = sw.view.cruisers.ships.find((o) => o.design === 'sheath'), d = new V(-0.5, 0.15, -1).setLength(${far}).applyQuaternion(c.flight.quaternion); // off its point and to a side: its open face
    stood.copy(c.flight.position).add(d);
    f.quaternion.setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(stood, c.flight.position, new V(0, 1, 0))); sw.aim.reset(f.quaternion);
    ${then}
    on(0.1);
  }`;
/** Page code, for SHEATHFLIES' `then`: the attacks `these` (each `[name, seconds it waits first]`; none, and it holds its fire) begun at you, on till `till` (code; `t` the seconds since) holds, you facing it throughout. */
const SHEATHFIRES = (these, till) => `{
    const { arms, fly } = c, faces = new sw.gfx.camera.matrix.constructor(), up = new V(0, 1, 0), begins = () => ${JSON.stringify(these)}.map(([name, wait]) => ({ name, wait, mark: s.player, begun: false, struck: false, lines: [], gun: -1, t: 0 }));
    let t = 0, tried = 0;
    for (; tried < 3600 && !(t > 0 && (${till})); tried++) {
      arms.rest = 9; arms.under = null;
      if (arms.now.length) t += 1 / 60;
      else if (fly.state === 'glide' && fly.act === 1 && fly.stay - fly.since > 5) { t = ${these.length ? 0 : 't + 1 / 60'}; arms.yours = true; arms.now = begins(); }
      f.quaternion.setFromRotationMatrix(faces.lookAt(stood, c.flight.position, up)); sw.aim.reset(f.quaternion);
      on(1 / 60);
    }
    if (tried === 3600) throw new Error('it never did that');
  }`;
/** Page code: the prison barge in the rogues' space at her fullest: her last stage, the storm turning, a round of hers out and her rockets in the air, you off her at (x, y, z) in her own frame. */
const ROGUEBARGE = (x, y, z) => `sw.rogueSpace(3, { leg: 'orbit' }); sw.sim.invincible = true; {
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    for (let i = 0; i < 300 && !(s.boss && s.time > 8); i++) sw.advance(0.05);
    const b = s.boss, stand = () => { f.position.set(${x}, ${y}, ${z}).applyQuaternion(b.flight.quaternion).add(b.flight.position); f.velocity.set(0, 0, 0); const d = b.flight.position.clone().sub(f.position).normalize(), q = f.quaternion; q.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-d.x, -d.z)).multiply(q.clone().setFromAxisAngle(new V(1, 0, 0), Math.asin(d.y))); sw.aim.reset(q); };
    const out = () => s.enemies.filter((e) => e.alive && e.carrier === b.id && !e.mount).length;
    for (let i = 0; i < 1800; i++) { b.dmg.hull = 0.2 * b.dmg.hullMax; b.phase = 4; stand(); sw.advance(0.05); if (b.ai.storm.mode === 'turns' && out() >= 2 && b.ai.rockets.out?.length !== 0) break; }
    if (b.ai.storm.mode !== 'turns' || out() < 2) throw new Error('no fight: ' + b.ai.storm.mode + ', ' + out() + ' of hers');
  }`;
/** Page code: the Breaking Shore (gen/shore.js) from `eye` to `to` (code; `on(x, z, y)`: off its open hull, x out to the sea, z along it in its lengths), a full wave, your squadron and their shots about you. */
const SHORE = (eye, to) => `sw.rogueSpace(3, { leg: 'surface', territory: { kind: 'yours', sides: ['compact'] } }); sw.sim.invincible = true; sw.advance(1); {
    const s = sw.sim, f = s.player.flight, V = f.position.constructor, { shore } = s.terrain.plan, [a, b] = shore.through.map((p) => new V(...p)), mid = a.clone().lerp(b, 0.5), on = (x, z, y) => new V(mid.x + x, y, mid.z + z * Math.abs(b.z - a.z));
    const at = (x, y, z) => new V(x, y, z).applyQuaternion(f.quaternion).add(f.position);
    const eye = ${eye}, to = ${to}, stand = () => { f.position.copy(eye); f.velocity.set(0, 0, 0); const d = to.clone().sub(eye).normalize(), q = f.quaternion; q.setFromAxisAngle(new V(0, 1, 0), Math.atan2(-d.x, -d.z)).multiply(q.clone().setFromAxisAngle(new V(1, 0, 0), Math.asin(d.y))); sw.aim.reset(q); };
    stand();
    for (const [role, n, ...p] of [['gunboat', 3, -20, 30, -260], ['reaver', 1, 20, 40, -300], ['strafer', 5, 20, 10, -220], ['dart', 8, 0, 20, -160]]) s.spawnGroup(role, at(...p), n, undefined, undefined, { side: 'rogue' });
    chord('KeyB'); // your squadron: a beacon wing
    for (let i = 0; i < 50; i++) { stand(); sw.advance(0.05); }
    if (s.enemies.length < 8 || !s.wing.length) throw new Error('no fight: ' + s.enemies.length + ' of them, ' + s.wing.length + ' of yours');
  }`;
/** Page code: navy's cruiser `design` here for `till` (seconds, and what may end them), the ships of a last wave called about it. */
const NAVY_WAVE = (design, side, till) => `${SPACE('belt', 1)} {
    const s = sw.sim, V = s.player.flight.position.constructor, c = s.callCruiser('${design}', new V(0, 0, -1)), at = (x, y, z) => new V(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
    const on = (seconds, ended = () => false) => { for (let i = 0; i < seconds * 10 && !ended(); i++) sw.advance(0.1); };
    on(${till});
    for (const [role, n, ...p] of [['gunboat', 3, -120, 60, -40], ['frigate', 2, -140, 20, 80], ['strafer', 4, -160, -40, 60], ['dart', 6, -200, 40, 0]]) s.spawnGroup(role, at(...p), n, undefined, undefined, { side: '${side}' });
    sw.advance(0.5);
    ${FACE('at(-420, 60, -60)', 'at(0, 0, 0)')} }`;
/** Page code: inside a solar flare as it burns, looking along it from off its middle, the dearest place to see it from; or the same view of the same moment without it. */
const FLARE = (there) => {
  const look = FACE('mid.clone().add(new V(0, 60, 0))', 'mid.clone().addScaledVector(e.dir, 300).add(new V(60, 60, 40))');
  return SPACE('corona', 3, `{
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    if (!s.callSpaceEvent()) throw new Error('no flare');
    const e = s.space, mid = e.from.clone().addScaledVector(e.dir, f.position.clone().sub(e.from).dot(e.dir));
    ${look} sw.advance(14); ${there ? '' : "e.phase = 'over';"} ${look}
    if (e.phase !== '${there ? 'on' : 'over'}') throw new Error('the flare is ' + e.phase);
  }`);
};
/** Page code: in a comet's trail just behind its lump, looking down it, the dearest place to see it from; or the same view of the same moment without it. */
const COMET = (there) => {
  const look = FACE('e.from.clone().addScaledVector(e.dir, 130).add(new V(0, 50, 0))', 'e.from.clone().addScaledVector(e.dir, 700)');
  return SPACE('belt', 3, `{
    const s = sw.sim, V = s.player.flight.position.constructor;
    if (!s.callSpaceEvent() || s.space.kind !== 'comet') throw new Error('no comet');
    const e = s.space;
    ${look} sw.advance(12); ${there ? '' : "e.phase = 'over';"} ${look}
    if (e.phase !== '${there ? 'on' : 'over'}') throw new Error('the comet is ' + e.phase);
  }`);
};
/** Page code: a jump trap, your ship \`far\` from the tear looking at it. */
const SNARED = (far) => `
  if (!sw.jumpToSector(${SECTOR}, { leg: 'trap', snared: true, planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: { kind: 'rival', sides: ['hegemony'] }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
  sw.sim.invincible = true; sw.advance(3);
  ${FACE(`(() => { const s = sw.sim.snare.flight; return s.position.clone().add(s.position.clone().set(0, 0, -232 - ${far}).applyQuaternion(s.quaternion)); })()`, `(() => { const s = sw.sim.snare.flight; return s.position.clone().add(s.position.clone().set(0, 0, -100).applyQuaternion(s.quaternion)); })()`)}`;
/** Page code: your ship held at \`at\` (a page expression for { x, y, z }) facing \`to\`, for half a second. */
const FACE = (at, to) => `{
  const f = sw.sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor;
  for (let step = 0; step < 40; step++) {
    const a = ${at}, b = ${to};
    f.position.set(a.x, a.y, a.z); f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(f.position, new V(b.x, b.y, b.z), new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
}`;
/** Page code: over a city's towers, the sky fortress `side` filling the view with `then` done to it (`w`), your ship `off` from its middle; or, `there` false, the same view without it. */
const FORTRESS = (then, off, there = true) => SURFACE('city', 0, `{
  chord('Backquote');
  const w = sw.sim.fort, at = w.body.flight.position.clone();
  w.going = 0; ${then}; sw.advance(3);
  at.y = w.body.flight.position.y;
  if (!${there}) { w.beat.y -= 9000; sw.advance(0.1); } // (out of sight under the ground)
  ${FACE(`{ x: at.x + ${off[0]}, y: at.y + ${off[1]}, z: at.z + ${off[2]} }`, 'at')}
}`);
/** Page code: a smoke gun's cloud at its thickest (sent for you by one near by), your ship `off` from its middle, looking through it; or, `there` false, the same view without it. */
const SMOKED = (off, there = true) => SURFACE('ice', 0, `{
  const s = sw.sim, f = s.player.flight, V = f.position.constructor;
  for (const e of s.enemies) e.alive = false;
  if (${there}) s.spawnGround('smokegun', 0, -200, 7, { objective: false });
  const y = s.terrain.surfaceAt(0, 0) + 90, at = new V(0, y, -60);
  for (let k = 0; ${there} && k < 1200 && !s.smoke.clouds.length; k++) { f.position.set(0, y, 60); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
  if (${there} && !s.smoke.clouds.length) throw new Error('no smoke');
  ${there ? 'Object.assign(s.smoke.clouds[0], { left: 60 }).pos.copy(at);' : ''}
  ${FACE(`{ x: 0, y, z: at.z + ${off} }`, '{ x: 0, y, z: -600 }')} sw.advance(1);
  ${FACE(`{ x: 0, y, z: at.z + ${off} }`, '{ x: 0, y, z: -600 }')}
}`);
/** Page code: a dead ship adrift, your ship held at `eye` facing `to`, each an expression for a point in the wreck's own frame, of its `plan`, `V` a vector. */
const WRECK = (eye, to) => `
  if (!sw.jumpToSector(${SECTOR}, { deadShip: true, planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: { kind: 'rival', sides: ['hegemony'] }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
  sw.sim.invincible = true; sw.advance(3);
  {
    const { plan, flight: w } = sw.sim.deadShip, V = w.position.constructor, at = (p) => p.clone().applyQuaternion(w.quaternion).add(w.position);
    ${FACE(`at(${eye})`, `at(${to})`)}
  }`;
/** Page code: down to a surface of `biome` in a sector of seed `seed`. */
const DOWN = (biome, seed) => `
  if (!sw.jumpToSector(${SECTOR}, { twist: null, battle: null, capital: null, sectorSeed: ${seed} })) throw new Error('no sector');
  for (let i = 0; i < 12 && sw.sim.terrain?.plan.biome !== '${biome}'; i++) key('KeyL');
  if (sw.sim.terrain?.plan.biome !== '${biome}') throw new Error('no ${biome} surface');
  sw.sim.invincible = true; sw.advance(2);`;
/** Page code: over the gas giant (Tab+Enter), your ship at `at` looking to `to` ([x, over the cloud's level, z]), your guns going if `firing`. */
const GAS = (at, to, firing = false) => `
  if (!sw.jumpToSector(${SECTOR}, { twist: null, battle: null, capital: null, sectorSeed: 7 })) throw new Error('no sector');
  for (const [type, code] of [['keydown', 'Tab'], ['keydown', 'Enter'], ['keyup', 'Enter'], ['keyup', 'Tab']]) window.dispatchEvent(new KeyboardEvent(type, { code }));
  if (sw.sim.terrain?.plan.biome !== 'gas') throw new Error('no gas giant');
  sw.sim.invincible = true; sw.input.fire = ${firing}; sw.advance(2);
  ${FACE(`{ x: ${at[0]}, y: ${at[1]}, z: ${at[2]} }`, `{ x: ${to[0]}, y: ${to[1]}, z: ${to[2]} }`)}`;
/** Page code: near by the landmark of `seed`'s `biome` surface, `far` off it and `up` over the ground, facing `high` up it. It must be a `kind`, or the biome's first (a build from before there were more). */
const LANDMARK = (biome, kind, seed, far, up, high) => `${DOWN(biome, seed)} {
  const l = sw.sim.landmark, g = sw.sim.terrain.surfaceAt(l.x, l.z);
  if (!['${kind}', 'obelisks', 'platform', 'wreck', 'ribcage', 'rig', 'arcology', 'swallowed'].includes(l.kind)) throw new Error('its landmark is a ' + l.kind);
  ${FACE(`{ x: l.x + ${far * 0.8}, y: g + ${up}, z: l.z + ${far * 0.6} }`, `{ x: l.x, y: g + ${high}, z: l.z }`)}
}`;
/** Page code: down to a surface of `biome`, your ship held `up` over its ground looking out across it, or as `then` has it. */
const SURFACE = (biome, up, then = FACE(`{ x: 0, y: sw.sim.terrain.surfaceAt(0, 0) + ${up}, z: 0 }`, `{ x: 400, y: sw.sim.terrain.surfaceAt(0, 0) + ${up - 30}, z: 60 }`)) => `${DOWN(biome, seedFor('belt', 4242))} ${then}`;
/** Page code: on the lava planet's land by seed (`starwake.country`), your ship held over its great place `off` away and `up` over the ground there, looking at it. */
const COUNTRY = (seed, off, up) => `${DOWN('lava', seedFor('belt', 4242))} sw.country(${seed}); sw.advance(2); sw.sim.invincible = true; {
  const land = sw.sim.terrain, to = land.plan.country.views[0], g = land.surfaceAt(to.x, to.z), near = Math.hypot(to.x, to.z) || 1, x = to.x - to.x / near * ${off}, z = to.z - to.z / near * ${off}, y = Math.max(g, land.surfaceAt(x, z)) + ${up};
  ${FACE('{ x, y, z }', '{ x: to.x, y: g + 20, z: to.z }')}
}`;
/** Page code: the nebula of its layout (gen/places/nebula.js) at `seed`, five foes before you: from the start of its lane, or `off` from the side of its nearest pillar, which then fills the view; `fight`: seventeen foes, and all of them and you shooting. Time it with `--passes`: its gas is walked in the view's update, which a plain run leaves out. */
const IN_GAS = (seed, off = 0, fight = false) => `${SPACE('nebula', 1)} sw.nebula(${seed}); sw.advance(2); sw.sim.invincible = true; {
  const { lane, pillars } = sw.sim.plan.place, V = sw.sim.player.flight.position.constructor, c = pillars.map((p) => p.spine[1]).sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]))[0];
  const to = ${off} ? new V(c[0], c[1] + 120, c[2]) : new V(...lane.points[2]), at = ${off} ? new V(-c[0], 0, -c[2]).normalize().multiplyScalar(c[3] + ${off}).add(to) : new V(...lane.points[0]);
  ['reaver', 'mimic', 'dart', 'burner', 'gunboat'].forEach((kind, i) => sw.sim.spawnEnemy(kind, at.clone().lerp(to, 0.2 + 0.06 * i).add(new V(0, 12 * i - 20, 0)), undefined, 5));
  ${FACE('at', 'to')}
  if (${fight}) {
    const s = sw.sim; for (let i = 0; i < 12; i++) s.spawnEnemy(['skimmer', 'striker', 'leech', 'gunner', 'dart', 'strafer'][i % 6], at.clone().lerp(to, 0.12 + 0.03 * i).add(new V(70 * Math.sin(i * 2.4), 50 * Math.cos(i * 2.4), 0)), undefined, 8);
    sw.input.fire = true; for (let i = 0; i < 180; i++) { s.player.flight.position.copy(at); s.player.flight.velocity.set(0, 0, 0); sw.advance(1 / 60); } sw.input.fire = false; ${FACE('at', 'to')}
  }
}`;
/** Page code: by a surface's fullest site from 170 off, as you come in on it: its guns, generators and buildings */
const AT_SITE = `{
  const s = sw.sim, pts = (x) => [...x.targets, ...x.pieces, ...x.guards];
  const site = [...s.sites].sort((a, b) => pts(b).length - pts(a).length)[0], all = pts(site);
  const x = all.reduce((n, p) => n + p.x, 0) / all.length, z = all.reduce((n, p) => n + p.z, 0) / all.length, y = s.terrain.surfaceAt(x, z), way = site.approach ?? 0;
  ${FACE('{ x: x + Math.cos(way) * 170, y: y + 90, z: z + Math.sin(way) * 170 }', '{ x, y, z }')}
}`;
/** …the same on `biome`, its guns at you and yours at it for a few seconds. */
const SITE_FIGHT = (biome) => SURFACE(biome, 0, `${AT_SITE} sw.input.fire = true; sw.advance(2.5); ${AT_SITE} sw.input.fire = false;`);
/** Page code: by the first of a desert's `kind` ('storms', its walls of dust; 'spouts', its tornadoes), `s` in the expressions `at` and `to`. */
const STORM = (kind, at, to) => SURFACE('desert', 0, `{
  const s = sw.sim.hazards.${kind}[0], { mean } = sw.sim.terrain, c = Math.cos(s.heading), n = Math.sin(s.heading), out = s.radius * 0.625 + 60;
  ${FACE(at, to)}
}`);
/** Page code: a desert's airfield, seen over its strip with a fighter on it; or, `down`, burning, `down` seconds after it went. */
const FIELD = (down = 0) => SURFACE('desert', 0, `{
  for (let k = 0; k < 6 && !sw.sim.airfield; k++) {
    for (const [type, code] of [['keydown', 'Tab'], ['keydown', 'ArrowLeft'], ['keyup', 'ArrowLeft'], ['keyup', 'Tab']]) window.dispatchEvent(new KeyboardEvent(type, { code }));
    sw.advance(0.05);
  }
  const s = sw.sim, d = s.airfield, f = s.player.flight, V = f.position.constructor, { x, z, level, yaw } = d.site.at, c = Math.cos(yaw), n = Math.sin(yaw), at = (px, py, pz) => new V(x + px * c + pz * n, level + 5 + py, z - px * n + pz * c);
  if (${down}) s.projectiles.spawn({ pos: d.e.flight.position.clone().add(new V(0, 30, 0)), vel: new V(0, -420, 0), damage: 1e7, owner: 'player', life: 1, radius: 0.6 });
  for (let k = 0; k < 900 && !(${down} ? d.down > ${down} : s.enemies.some((e) => e.onStrip && e.flight.velocity.length() > 45)); k++) {
    const eye = at(70, 26, 40), to = at(-12, 6, 16);
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(eye, to, new V(0, 1, 0)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
}`);
/** Page code: great walker `id` in its fight on a desert, `knees` of its knees out, your ship `far` from its middle looking at it, `up` over that, till `sees` of its attacks `a` is so. */
const WALKER = (id, knees, far, sees = 'true', up = 25) => SURFACE('desert', 0, `{
  for (let k = 0; k < 4 && sw.sim.walker?.id !== '${id}'; k++) {
    for (const [type, code] of [['keydown', 'Tab'], ['keydown', 'Backquote'], ['keyup', 'Backquote'], ['keyup', 'Tab']]) window.dispatchEvent(new KeyboardEvent(type, { code }));
    sw.advance(0.05);
  }
  const w = sw.sim.walker, V = sw.sim.player.flight.position.constructor;
  if (w?.id !== '${id}') throw new Error('no ${id}');
  sw.sim.invincible = true;
  for (const e of sw.sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  w.takes(w.core, 'player');
  for (const k of ${JSON.stringify(knees)}) { w.knees[k].alive = false; w.down(w.knees[k], 'player'); }
  const held = () => { const [wx, wy, wz] = w.gait.pos, turn = w.gait.yaw + 0.9; ${FACE(`{ x: wx - Math.sin(turn) * ${far}, y: wy + ${up}, z: wz - Math.cos(turn) * ${far} }`, '{ x: wx, y: wy, z: wz }')} };
  for (let t = 0; t < 6; t += 0.1) { held(); sw.advance(0.1); }
  const seen = (a) => ${sees};
  for (let t = 0; !seen(w.attacks); t += 0.05) { if (t > 60) throw new Error('never seen'); held(); sw.advance(0.05); }
  held();
}`);
/** Page code: the diving warship in its fight on an ocean, stepped until `there` (page code of `w`, it, and `a`, its attacks) holds, `sunk` first if so, your ship `far` off its side looking at it. */
const DIVER = (there, far, sunk = false) => SURFACE('ocean', 0, `{
  for (let k = 0; k < 4 && !sw.sim.diver; k++) {
    for (const [type, code] of [['keydown', 'Tab'], ['keydown', 'Backquote'], ['keyup', 'Backquote'], ['keyup', 'Tab']]) window.dispatchEvent(new KeyboardEvent(type, { code }));
    sw.advance(0.05);
  }
  const w = sw.sim.diver, a = w?.attacks;
  if (!w) throw new Error('no diving warship');
  sw.sim.invincible = true;
  for (const e of sw.sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  w.takes(w.core, 'player');
  const held = () => { const { x, z } = w.body.flight.position, turn = w.place.yaw + 1.1; ${FACE(`{ x: x - Math.sin(turn) * ${far}, y: w.water + 70, z: z - Math.cos(turn) * ${far} }`, '{ x, y: w.water + 15, z }')} };
  let t = 0;
  for (; t < 90 && !(${there}); t += 0.05) {
    if (${sunk} && w.open && w.core.alive) { w.core.alive = false; w.down(w.core, 'player'); }
    held(); sw.advance(0.05);
  }
  if (t >= 90) throw new Error('it never came to that');
  held();
}`);
const XYZ = ([x, y, z]) => ({ x, y, z });
const AT = (arr) => `(${XYZ})(${arr})`;
/** Page code: your ship \`far\` off the middle of the first capital ship that \`pick\` holds for, looking at its side. */
const BY_CAPITAL = (pick, far) => FACE(
  `(() => { const c = sw.sim.capitals.find(${pick}) ?? sw.sim.capitals[0]; return c.flight.position.clone().add(c.flight.position.clone().set(${far}, ${far * 0.3}, ${far * 0.35}).applyQuaternion(c.flight.quaternion)); })()`,
  `(sw.sim.capitals.find(${pick}) ?? sw.sim.capitals[0]).flight.position`);

/** Page code: a raid on `capital`, whoever the page's pilot flies for, held by `holder`. */
const RAIDED = (capital, holder) => `if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: '${capital}', mix: { kind: 'solo', wing: 0 }, territory: { kind: 'rival', sides: ['${holder}'] }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
  sw.sim.invincible = true; sw.advance(6);`;

/** Page code: a raid on `capital` broken up, four seconds after it split, looked at from `eye` in its own frame. */
const WRECKED = (capital, holder, eye) => `${RAIDED(capital, holder)} sw.sim.skipWave(); sw.advance(0.3);
    const dead = sw.sim.finisher.cap; sw.sim.finisher.finish(); for (let i = 0; i < 90; i++) sw.advance(0.1);
    if (!sw.sim.capitalWrecks.length) throw new Error('it did not break');
    ${FACE(`dead.flight.position.clone().set(${eye}).applyQuaternion(dead.flight.quaternion).add(dead.flight.position)`, 'dead.flight.position')}`;

/** Page code: the raided capital's fore section broken, every step of it. */
const FELL_FORE = `{ const s = sw.sim, cap = s.capitals[0];
      const due = () => cap.parts.filter((p) => p.alive && (p.mount.section ?? p.mount.shields) === 0 && ['emitter', 'terracegun', 'coolant', 'firenode', 'bay'].includes(p.role));
      for (let k = 0; k < 40 && due().length; k++) {
        for (const p of due()) {
          const up = p.mount.up.clone().applyQuaternion(cap.flight.quaternion);
          s.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
        }
        sw.advance(0.2);
      }
      if (due().length || !cap.fallen.has(0)) throw new Error('section 0 did not fall'); }`;

/** Page code: boss `role` arrived and faced from `far` off its flank, its escort as it comes. */
const BOSS = (role, far) => SPACE('belt', 6, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    const boss = s.spawnBoss(f.position.clone().add(new V(0, 0, -600)), '${role}');
    sw.advance(6);
    ${FACE(`boss.flight.position.clone().add(new V(${far}, ${far} * 0.15, 0).applyQuaternion(boss.flight.quaternion))`, 'boss.flight.position')} }`);

/** Page code: the Gate held still in stage `stage`, its fire `fire` lit and `t` seconds on (or several, each its own), seen from `eye` in its frame (its face is to -Z) toward `look`. */
const LASTBOSS = (stage, eye, { fire = null, t = 0, look = [0, 0, 0] } = {}) => SPACE('belt', 6, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    const boss = s.spawnBoss(f.position.clone().add(new V(0, 0, -1500)), 'greatgate'), at = (p) => new V(...p).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
    boss.ai.rest = 1e9; s.wearGate(${stage}, true); sw.advance(4); // (it attacks nobody)
    boss.ai.fly.hold = { way: new V(0, 0, 1), face: new V(0, 0, 1), pace: 0, spin: 0 }; boss.flight.velocity.set(0, 0, 0); boss.flight.quaternion.set(0, 1, 0, 0);
    ${FACE(`at(${JSON.stringify(eye)})`, `at(${JSON.stringify(look)})`)}
    ${[].concat(fire ?? []).map((kind, i) => `s.lightGate('${kind}', ${[].concat(t)[i]});`).join(' ')} ${fire ? 'sw.advance(1 / 60);' : ''} }`);

/** Page code: the Swarm at its most, 270 drones, in `shape`, faced from where you stood as it began it, then `then` (`s` the sim, `w` the swarm, `hold(seconds)` with you still). */
const SWARM = (shape, look, then, way = 'surprise') => SPACE('belt', 6, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor, from = f.position.clone();
    s.swarmWay = '${way}';
    s.spawnBoss(from.clone().add(new V(0, 0, -340)), 'droneswarm');
    const w = s.swarm, hold = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) { f.position.copy(from); f.velocity.set(0, 0, 0); sw.advance(1 / 60); } };
    s.invincible = true;
    if ('${shape}') { do hold(0.1); while (w.launch); w.begin('${shape}'); while (w.act === 'form') hold(0.05); }
    ${then}
    ${FACE('from', look)} }`);

/** Page code: your own capital's squadron sector with \`design\`, its waves shot down so it rests with its traffic out, from \`far\` off it. */
const YOURS = (design, far) => `
  if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: null, territory: { kind: 'yours', sides: ['${design === 'meridian' ? 'hegemony' : 'compact'}'] }, mix: { kind: 'squadron', role: 'defence', wing: 4, capital: '${design}' }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
  sw.sim.invincible = true;
  for (let i = 0; i < 90; i++) { sw.sim.killAllEnemies(); sw.advance(1); }
  sw.sim.killAllEnemies(); sw.advance(12);
  if (!sw.sim.home) throw new Error('no capital of yours');
  ${BY_CAPITAL('(c) => c === sw.sim.home.cap', far)}`;

/** Page code: a Bloom pilot's home sector, its attackers held off, the Hive-ark improved to `levels` lying `far` off. */
const YOUR_ARK = (levels, far) => `sw.progress.side = 'bloom'; for (const r of [sw.run, sw.run.entry ?? {}]) { r.side = 'bloom'; r.home = { broken: [], hit: [], lost: false, levels: ${JSON.stringify(levels)}, own: [] }; }
  if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: null, territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
  if (sw.sim.home?.cap.design !== 'hiveark') throw new Error('not the ark');
  sw.sim.invincible = true; sw.sim.phaseTimer = 1e9; sw.advance(4);
  ${BY_CAPITAL('(c) => c === sw.sim.home.cap', far)}`;

/** You and eight player ships ahead of you, as many as a fight holds (a squadron's wing and a rival flight): those pilots of `seeds` fly (squadron.js mateShip), every ship with `hull` of its hull left, `far` times as far off. */
const PILOTS = (seeds, { hull = 1, far = 1 } = {}) => SPACE('belt', 1, `{
  const s = sw.sim, f = s.player.flight, V = f.position.constructor, pilot = sw.run.war.pilots[0];
  if (!pilot) throw new Error('no pilot to fly them');
  s.killAllEnemies();
  const pose = ${JSON.stringify(seeds)}.map((seed, i) => {
    const at = new V((i % 4) * 12 - 18, i < 4 ? 4 : 11, -34 - (i % 4) * 4 - (i < 4 ? 0 : 14)).multiplyScalar(${far}).applyQuaternion(f.quaternion).add(f.position);
    const e = s.spawnRival({ ...pilot, id: 'ship' + i, seed }, at.clone(), f.quaternion.clone());
    return [e, at];
  });
  for (let step = 0; step < 90; step++) { for (const { dmg } of [s.player, ...pose.map(([e]) => e)]) { dmg.hull = dmg.hullMax * ${hull}; if (${hull} < 1) dmg.shield = 0; } for (const [e, at] of pose) { e.arrival = 0; e.stun = 100; e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.flight.quaternion.copy(f.quaternion); } f.velocity.set(0, 0, 0); sw.advance(1 / 60); } }`);

const COMMON = ['dart', 'strafer', 'rammer', 'sniper', 'minelayer', 'frigate', 'gunboat'];
const ODD = ['shielder', 'pulsedrone', 'scavenger', 'buzzsaw', 'courier', 'aegis', 'tether', 'reaver'];
/** A Ghost `far` ahead of you as it has just come out of the dark, with its two false ghosts beside it (src/sim/ghostfalse.js). */
const THREE_GHOSTS = (far) => SPACE('belt', 8, `{
  const s = sw.sim, f = s.player.flight, V = f.position.constructor;
  s.invincible = true;
  s.killAllEnemies();
  const g = s.spawnBoss(new V(0, 0, -${far}).applyQuaternion(f.quaternion).add(f.position), 'ghost'), place = () => { g.flight.position.set(0, 0, -${far}).applyQuaternion(f.quaternion).add(f.position); g.flight.velocity.set(0, 0, 0); f.velocity.set(0, 0, 0); };
  for (const e of [g, ...g.parts]) e.arrival = 0;
  sw.advance(1 / 60);
  Object.assign(g.ai, { mode: 'dark', t: 99, veil: 60 });
  Object.assign(g.ai.dark, { turnsIn: true, cold: 9 });
  for (let k = 0; k < 60; k++) { place(); sw.advance(1 / 60); }
  if (g.ai.falses.out.length !== 2) throw new Error('false ghosts: ' + g.ai.falses.out.length);
}`);

/** You and a full field of raiders ahead of you, the kinds of `roles` that fly in space, by the sides that build them in turn: the nearest 45 off, times `far`. */
const RAIDERS = (far, roles = COMMON) => SPACE('belt', 4, `{
  const s = sw.sim, f = s.player.flight, V = f.position.constructor;
  s.killAllEnemies();
  const roles = ${JSON.stringify(roles)}, own = { aegis: 'compact', tether: 'hegemony', reaver: 'rogue' }, pose = [];
  for (let i = 0; ; i++) {
    const at = new V((i % 4) * 18 - 27, Math.floor(i / 4) * 18 - 9, -(45 + ((i * 3) % 4) * 10)).multiplyScalar(${far}).applyQuaternion(f.quaternion).add(f.position);
    const e = s.spawnEnemy(roles[i % roles.length], at.clone(), f.quaternion.clone(), 100 + i, { side: own[roles[i % roles.length]] ?? ['compact', 'hegemony', 'rogue'][i % 3] });
    if (!e) break; // the field is full
    pose.push([e, at]);
  }
  if (pose.length < 8) throw new Error('only ' + pose.length + ' raiders');
  for (let step = 0; step < 30; step++) { for (const [e, at] of pose) { e.arrival = 0; e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); e.flight.quaternion.copy(f.quaternion); } f.velocity.set(0, 0, 0); sw.advance(1 / 60); } }`);

/** `then` (a scene) flown in the Starwake (setScene puts you back in the Wayfarer before the next). */
const STARWAKE = (then) => `chord('KeyW'); if (sw.run.ship !== 'starwake') throw new Error('not in the Starwake'); ${then}`;
/** You for the Hegemony, wearing all of the Bastion's armour, in the scene `then` sets up. */
const ARMOUR = (then) => `for (const r of [sw.run, sw.run.entry ?? {}]) r.plates = [1, 1, 1, 1, 1, 1]; sw.progress.side = sw.run.side = 'hegemony'; ${then}`;
/** You turned about after a boost, looking back down your wake at its longest from between its bands. */
const LOOK_BACK = `{ const f = sw.sim.player.flight;
  f.throttle = 1;
  for (let k = 0; k < 14; k++) { sw.sim.killAllEnemies(); if (k === 8) send('keydown', 'Space'); sw.advance(0.5); }
  send('keyup', 'Space');
  f.quaternion.multiply(f.quaternion.clone().setFromAxisAngle({ x: 0, y: 1, z: 0 }, Math.PI));
  sw.aim.reset(f.quaternion);
  for (let k = 0; k < 45; k++) { f.throttle = 0; f.velocity.set(0, 0, 0); sw.advance(1 / 60); } // the camera comes round
  if (!sw.sim.trail?.count) throw new Error('no wake'); }`;

/** An Arsenal ahead of you with `n` of its missiles out on their way, their ribbons behind them: its cap is 24. */
const ARSENAL = (n) => SPACE('belt', 12, `{
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    s.killAllEnemies();
    const boss = s.spawnBoss(f.position.clone().add(new V(60, 10, -300).applyQuaternion(f.quaternion)), 'arsenal');
    boss.arrival = 0;
    for (const p of boss.parts) p.arrival = 0;
    for (let k = 0; k < 60 + ${n}; k++) {
      for (const e of [boss, ...boss.parts]) e.stun = 1;
      f.velocity.set(0, 0, 0);
      if (k < ${n}) { const { did } = boss.ai.doors; did.length = 0; did.push({ type: 'launch', frame: k % 3, cell: Math.floor(k / 3), over: false, turn: 1 }); s.act(boss, 'doors'); did.length = 0; }
      sw.advance(1 / 60);
    }
  }`);

/** Page code: the last duel (src/sim/starwakefight.js), one with `boss` (page code) in its windows if that is given, 24 s in, both your noses on each other, its wake all round you. */
const DUEL_WITH = (boss) => `for (let sectorSeed = 5; ; sectorSeed++) {
    if (!sw.jumpToSector(9, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0, dark: true }, sectorSeed })) throw new Error('no duel');
    if (!${boss} || sw.sim.starwake.road.windows.includes(${boss})) break;
  }
  sw.settleJump();
  sw.sim.invincible = true;
  for (let i = 0; i < 24 * 30; i++) { const f = sw.sim.player.flight; f.throttle = 0.5; f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), sw.sim.starwake.foe.flight.position.clone().sub(f.position).normalize()); sw.aim.reset(f.quaternion); sw.advance(1 / 30); }`;
const DUEL = DUEL_WITH(null);
/** The duel's first place (src/sim/starwakewreck.js) as it sews: every piece of the dead Gate about you, you in a gap, its thread white. */
const WRECK_SEWS = `${DUEL.replace(', dark: true', '')}
  const { wreck, foe } = sw.sim.starwake, f = sw.sim.player.flight, p = wreck.pieces.find((o) => o.corner === 0), q = wreck.pieces.find((o) => o.corner === 5), mid = p.home.clone().add(q.home).multiplyScalar(0.5);
  mid.y = 0;
  const way = mid.clone().set(-1, 0, 0).applyQuaternion(wreck.turn), up = mid.clone().set(0, 0, 1).applyQuaternion(wreck.turn), at = mid.applyQuaternion(wreck.turn).add(wreck.at);
  const stay = () => { f.position.copy(at).addScaledVector(way, -170); f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(sw.gfx.camera.matrix.clone().lookAt(at.clone().set(0, 0, 0), way, up)); sw.aim.reset(f.quaternion); };
  stay();
  wreck.needle.nextAt = 0;
  foe.dmg.hull = foe.dmg.hullMax;
  for (let i = 0; i < 400 && !(wreck.needle.mode === 'tight' && wreck.needle.t > 1); i++) { if (wreck.needle.mode === 'none') foe.flight.position.copy(at).addScaledVector(up, 25); stay(); sw.advance(1 / 60); }
  if (wreck.needle.mode !== 'tight') throw new Error('it does not sew');`;
/** The duel's second place (src/sim/starwakejump.js), `t` s in, your nose on the Starwake, its guns going. */
const JUMPS = (t) => `${DUEL.replace(', dark: true', ', jump: true').replace('24 * 30', `${t} * 30`)}
  if (!sw.sim.starwake.jump) throw new Error('not in the jump');`;
/** …and as it does `kind` with the road (src/sim/starwakejumpgreat.js), `t` s into that, you looking on down it. */
const JUMP_DOES = (kind, t) => `${JUMPS(4)}
  { const { sim } = sw, { ways, jump } = sim.starwake, f = sim.player.flight, q = f.quaternion.clone().setFromUnitVectors(f.position.clone().set(0, 0, -1), jump.way);
    for (let i = 0; i < 900 && (ways.busy || sim.starwake.great.busy); i++) sw.advance(1 / 60);
    sim.starwake.wayBegins('${kind}');
    for (let i = 0; i < ${t} * 60; i++) { f.throttle = 0.5; f.quaternion.copy(q); sw.aim.reset(q); sw.advance(1 / 60); } if (!ways.busy) throw new Error('over'); }`;
/** The end of the road (src/sim/starwakerounds.js) with all of it at once: the trail of a whole round, your violet self beside it, and `what` begun and `t` s on, before you; `boss` in the window it opens. */
const ROUND = (what, k, t, boss = null) => `${DUEL_WITH(boss && `'${boss}'`)}
  if ('${boss}' !== 'null') sw.sim.starwake.road.windows.sort((a) => (a === '${boss}' ? -1 : 1));
  { const { sim } = sw, star = sim.starwake, { road, foe } = star, f = sim.player.flight; foe.dmg.hull = 0.45 * foe.dmg.hullMax; sim.invincible = true;
    const on = (s) => { for (let i = 0; i < s * 60; i++) { f.throttle = 0.5; f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), foe.flight.position.clone().sub(f.position).normalize()); sw.advance(1 / 60); } };
    on(1); const { step } = road; road.step = () => null; on(50); Object.assign(road.again, { mode: 'gathers', t: 0, chase: 2 }); on(2.2); if (!road.twin) throw new Error('no violet ship');
    road.round = ${k}; road.breath.end(); road.stars.end(); const n = f.position.clone().set(0, 0, -1).applyQuaternion(f.quaternion), q = f.quaternion.clone(); foe.flight.position.copy(f.position).addScaledVector(n, 130); road.begin('${what}', f);
    for (let i = 0; i < ${t} * 60; i++) { f.throttle = 0.5; f.quaternion.copy(q); if ('${boss}' !== 'null') sw.aim.reset(q); road.twin.flight.position.copy(f.position).addScaledVector(n, 60); sw.advance(1 / 60); } if (!(road.breath.busy || road.stars.busy || road.warm.on)) throw new Error('over'); road.step = step; }`;
/** Communion (src/sim/starwakecommunion.js), `t` s in, you looking at its great eye, `turned` from it (radians); struck at each of `hits` s. */
const COMMUNES = (t, hits = [], turned = 0) => `${DUEL}
  { const { sim } = sw, { road, foe } = sim.starwake, f = sim.player.flight, c = road.communion; foe.dmg.hull = 0.28 * foe.dmg.hullMax; road.step = () => null; road.end(); road.now = 'communion'; road.round = 2; c.begin(); foe.hidden = true;
    const eye = f.position.clone().set(0.05, 0.13, -1).normalize().applyAxisAngle({ x: 0, y: 1, z: 0 }, ${turned}), hits = ${JSON.stringify(hits)};
    for (let i = 0; i < ${t} * 60; i++) { f.throttle = 0.3; f.quaternion.setFromUnitVectors(f.position.clone().set(0, 0, -1), eye); sw.aim.reset(f.quaternion); if (c.v > hits[0]) { hits.shift(); sim.starwake.struck(10); } sw.advance(1 / 60); } if (!c.on) throw new Error('over'); }`;
/** Page code: the same at the last pass's third dash, a light on each side of it, close; and on the road out in it, the beacons lit. */
const LAST_PASS = `${DUEL}
  { const { great, foe, road } = sw.sim.starwake; foe.dmg.hull = 0.04 * foe.dmg.hullMax; road.communion.done = true; // (it comes before the last pass)
    for (let i = 0; i < 60 * 30 && !(great.pass === 2 && great.mode === 'sign' && great.lifts > 0.8); i++) sw.advance(1 / 60);
    if (great.pass !== 2) throw new Error('no last pass'); }`;
const ROAD = `${DUEL}
  sw.sim.starwake.beaten(); for (let i = 0; i < 60 * 26; i++) { sw.sim.player.flight.throttle = 0.4; sw.advance(1 / 60); }
  if (!sw.sim.starwake.aboard) throw new Error('not aboard');`;

/** Page code: the story's last sector (src/sim/voyageend.js), flown to the road out: the Gate broken open, the duel stopped at once, you aboard, the dead Gate about you, the beacons and the warp gate ahead. */
const LAST_ROAD = `sw.progress.voyage = { heard: 20, done: 4 };
  if (!sw.jumpToSector(6, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'starwake', wing: 0, gate: true, story: true }, sectorSeed: 4421 })) throw new Error('no last sector');
  { const s = () => sw.sim; s().invincible = true; sw.advance(1); s().wearGate(5, true);
    for (let i = 0; i < 4000 && s().starwake.waits; i++) { const b = s().boss; if (b) { b.dmg.hull = 0; b.dmg.staying.heat = 0; s().projectiles.spawn({ pos: (b.parts.find((p) => p.alive)?.flight.position ?? b.flight.position).clone(), vel: s().player.flight.velocity.clone(), damage: 1e6, owner: 'player', life: 0.1, radius: 2 }); } sw.advance(1 / 60); }
    if (s().starwake.waits) throw new Error('the Gate never opened');
    sw.advance(5); s().starwake.beaten();
    for (let i = 0; i < 60 * 24 && s().starwake.ending.lit < 4; i++) { s().player.flight.throttle = 0.4; sw.advance(1 / 60); }
    if (s().ship.id !== 'starwake') throw new Error('not aboard'); }`;

/** Page code: your base with everything built, in a siege, at the most the ground fight has in the air and on it, eight fliers, three dropships, eight ships of the base's own and the Beacon's three, seen from `eye` to `at`; of `kind` 'both' with their cruiser over it (`c` where it stands), its marker (`m`) lit and its gun full of light. */
const ATTACKED = (eye, at, how = 'full', kind = 'ground') => `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('${how}', null, 'siege', null, '${kind}')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, fight = s.baseFight, mend = (e) => { e.dmg.hull = e.dmg.hullMax * (fight.garage && !e.friendly ? 40 : 1); e.dmg.shield = e.dmg.shieldMax; };
      const low = () => fight.above || fight.landings.some((k) => k.ship.alive && k.phase !== 'landed'); // (with a cruiser over it two of them fewer come, the stalker's perhaps)
      const walks = () => fight.above || fight.vehicles.some((v) => v.walker && v.next > 2);
      for (let t = 0; t < 800 && !(fight.fliers.length >= 5 && low() && walks()); t++) { // (a stalker on its way among them; theirs last with the Garage's vehicles about, or it never fills)
        f.position.set(-60, 460, 500); f.velocity.set(0, 0, 0); sw.advance(0.25);
        for (const e of [...fight.fliers, ...fight.landings.map((k) => k.ship), ...fight.vehicles.map((v) => v.ship), ...fight.guns.guns.map((g) => g.ship), ...(fight.garage?.cars ?? []).map((c) => c.ship)]) if (e.alive) mend(e);
      }
      const w = fight.vehicles.find((v) => v.walker)?.ship.flight.position;
      if (fight.fliers.length < 5 || !low() || !(w || fight.above)) throw new Error('the attack never filled: ' + fight.fliers.length + ' fliers, ' + fight.landings.map((k) => k.phase) + ', ' + fight.vehicles.length + ' vehicles');
      fight.stands.tower.dmg.hull = 0.45 * fight.stands.tower.dmg.hullMax; sw.advance(0.25); mend(fight.stands.tower);
      for (let t = 0; t < 8; t++) sw.advance(0.25);
      if (fight.ships.ships.length < 9) throw new Error('only ' + fight.ships.ships.length + ' ships of the base up');
      const { above } = fight, c = above?.place, m = () => above.mark.pos;
      for (let t = 0; above && !(above.marker && above.due < 4 && above.due > 2.5); t++) { if (t > 1500) throw new Error('no marker'); f.position.set(-60, 460, 500); f.velocity.set(0, 0, 0); if (above.marker?.alive) above.marker.dmg.hull = 1e7; mend(fight.stands.tower); sw.advance(0.25); }
      const [k] = fight.landings.filter((k) => k.ship.alive && k.phase !== 'landed'), p = (k?.ship.flight.position ?? s.enemies[0].flight.position).clone();
      for (let n = fight.fliers.length; n < 8; n++) s.spawnEnemy('dart', p.clone().add({ x: 40, y: 60, z: 0 }), undefined, 5, { side: fight.by });
      for (const x of [-60, 60]) s.spawnEnemy('dropship', p.clone().add({ x, y: 20, z: 0 }), undefined, 5, { side: fight.by });
      ${FACE(eye, at)} }`;
/** Page code: the Bloom's raid on a full base, 25 of its soldiers or more on the ground and at work, eight flyers over it, seen from `eye` to `at`, code on `p`, where the first pack stands. */
const SWARMED = (eye, at) => `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('full', 'bloom', 'raid')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, fight = s.baseFight;
      for (let t = 0; t < 600 && !(fight.vehicles.length >= 25 && fight.packs[0].bells.some((b) => b.on?.job)); t++) {
        f.position.set(-60, 460, 500); f.velocity.set(0, 0, 0); sw.advance(0.25);
        for (const e of s.enemies) if (e.alive && !e.friendly) { e.dmg.hull = e.dmg.hullMax = 1e6; }
      }
      if (fight.vehicles.length < 25) throw new Error('only ' + fight.vehicles.length + ' soldiers');
      for (let n = fight.fliers.length; n < 8; n++) s.spawnEnemy(['striker', 'gunner', 'shutter', 'veilwing', 'leech', 'striker', 'gunner', 'skimmer'][n], f.position.clone(), undefined, 5, { side: 'bloom' }); // (never so many of its heavy ones at once in play)
      const p = fight.packs[0].bells[0].ship.flight.position.clone();
      ${FACE(eye, at)} }`;
/** Page code: the Bloom's siege on a full base, two of its bulwarks and their packs out on the ground, from just over one as its flares go up. */
const BULWARK_NEAR = `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('full', 'bloom', 'siege')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, fight = s.baseFight, out = () => fight.packs.flatMap((k) => k.bells).filter((b) => b.bulwark && b.ship.alive && b.climbs === 0);
      for (let t = 0; t < 1600 && out().length < 2; t++) {
        f.position.set(0, 700, 0); f.velocity.set(0, 0, 0); fight.stands.tower.dmg.hull = fight.stands.tower.dmg.hullMax; sw.advance(0.25); for (const k of fight.packs) if (!k.bells.some((b) => b.bulwark)) for (const b of k.bells) b.ship.alive = false;
        for (const e of s.enemies) if (e.alive && !e.friendly) { e.dmg.hull = e.dmg.hullMax = 1e6; }
      }
      const [b, other] = out(); if (!other) throw new Error('no two bulwarks');
      Object.assign(b, { full: 1, lids: 0, lifting: true, shuts: 1.1 }); for (let i = 0; i < 24; i++) sw.advance(1 / 60);
      const p = b.ship.flight.position.clone();
      ${FACE('{ x: p.x + 24, y: p.y + 15, z: p.z + 27 }', 'p')} }`;
/** Page code: the Bloom's assault on a full base, two of its diggers drilling into it, from near the first; `drawn` false: with nothing of them drawn, the same moment, for what they cost. */
const DIGGERS = (drawn) => `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('full', 'bloom', 'assault')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, fight = s.baseFight, out = () => fight.packs.flatMap((k) => k.bells).filter((b) => b.digger && b.ship.alive), drill = () => out().filter((b) => b.phase === 'drills' && b.t > 2);
      for (let t = 0; t < 1600 && drill().length < 2; t++) {
        f.position.set(0, 700, 0); f.velocity.set(0, 0, 0); for (const k of [...Object.values(fight.stands), ...out().map((b) => b.on)]) if (k?.dmg) k.dmg.hull = k.dmg.hullMax;
        for (const e of s.enemies) if (e.alive) { if (e.friendly) e.stun = 1e9; else e.dmg.hull = e.dmg.hullMax = 1e6; }
        sw.advance(out().length ? 0.1 : 0.25);
      }
      const [b, other] = drill(); if (!other) throw new Error('not two drilling: ' + out().map((d) => d.phase));
      for (let i = 0; i < 30; i++) sw.advance(1 / 60);
      ${drawn ? '' : "sw.gfx.scene.traverse((o) => { if (/digger/.test(o.name)) o.layers.mask = 0; });"}
      const p = b.ship.flight.position.clone(), n = Math.sin(b.yaw), c = Math.cos(b.yaw);
      ${FACE('{ x: p.x + 14 * n + 10 * c, y: p.y + 7, z: p.z + 14 * c - 10 * n }', 'p')} }`;
/** Page code: the Bloom's siege on a full base, all it ever has out at once (36, a bulwark for four of them): two bulwarks and 28 soldiers set out on flat ground before you. */
const BLOOM_CROWD = `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('full', 'bloom', 'siege')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, fight = s.baseFight, out = () => fight.packs.flatMap((k) => k.bells).filter((b) => b.ship.alive && !b.climbs);
      const walls = () => out().filter((b) => b.bulwark).length, full = () => out().length + 3 * walls() >= 36 && walls() !== 1; // (a bulwark comes for four soldiers)
      for (let t = 0; t < 2400 && !full(); t++) {
        f.position.set(0, 700, 0); f.velocity.set(0, 0, 0); for (const k of Object.values(fight.stands)) if (k?.dmg) k.dmg.hull = k.dmg.hullMax; sw.advance(0.25);
        if (walls() === 1 && t % 400 === 399) for (const b of fight.packs.find((k) => k.bells.some((b) => b.ship.alive) && !k.bells.some((b) => b.bulwark)).bells) b.ship.alive = false; // a pack falls: the next with a bulwark comes
        for (const e of s.enemies) if (e.alive && !e.friendly) { e.dmg.hull = e.dmg.hullMax = 1e6; }
      }
      const all = out(), big = walls(); if (!full()) throw new Error('only ' + all.length + ' soldiers, ' + big + ' bulwarks');
      const high = (x, z) => s.terrain.surfaceAt(x, z), flat = [];
      for (let i = 0; i < 96; i++) { const a = (i * Math.PI) / 48, r = 430, x = r * Math.sin(a), z = r * Math.cos(a), hs = [-40, -20, 0, 20, 40].flatMap((u) => [-40, -20, 0, 20, 40].map((w) => high(x + u, z + w))); flat.push({ x, z, off: Math.max(...hs) - Math.min(...hs) }); }
      const { x, z } = flat.sort((m, n) => m.off - n.off)[0], p = f.position.clone().set(x, high(x, z), z);
      all.sort((m, n) => !!n.bulwark - !!m.bulwark).forEach((b, i) => { const col = i < big ? (i ? 22 : -22) : ((i % 7) - 3) * 12, row = i < big ? 10 : -20 - 11 * Math.floor(i / 7) + 45, at = b.ship.flight.position; at.set(x + col, high(x + col, z + row), z + row); });
      ${FACE('{ x: p.x + 20, y: p.y + 60, z: p.z + 110 }', 'p')} }`;
/** Page code: the first dropship of an attack on a full base from near by, just before it sets down. */
const COMES_DOWN = `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('full')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, [k] = [0].map(() => { for (let t = 0; t < 300 && !(s.baseFight.landings[0]?.phase === 'glide' && s.baseFight.landings[0].t > 18); t++) { f.position.set(0, 700, 0); f.velocity.set(0, 0, 0); sw.advance(0.25); } return s.baseFight.landings[0]; });
      if (!k?.ship.alive) throw new Error('no dropship');
      const p = k.ship.flight.position;
      ${FACE('{ x: p.x + 80, y: p.y + 25, z: p.z + 80 }', '{ x: p.x, y: p.y, z: p.z }')} }`;
/** Page code: the story's first beacon and its dead gate ahead, `fired` with its column filling the picture and the far ones answering, or dark. */
const BEACON = (fired) => `if (!sw.jumpToSector(5, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 4421, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'beacon', wing: 0 } })) throw new Error('no sector');
    { const s = sw.sim, m = s.mission, p = m.place.foot, d = m.route.dir, t = s.freighters[0], quiet = () => { for (const e of s.enemies) if (!e.mount) e.alive = false; t.dmg.hull = t.dmg.hullMax; };
      s.invincible = true; sw.advance(2);
      t.flight.position.addScaledVector(d, 0.999 * m.route.length - t.flight.position.clone().sub(m.route.start).dot(d));
      if (${fired}) { for (let i = 0; i < 400 && (m.fired ?? -1) < 2; i++) { sw.advance(0.1); quiet(); if (m.lit > 1 && m.lit < 29) m.lit = 29; } if (m.fired === null) throw new Error('the beacon never fired'); sw.advance(4); }
      quiet();
      ${FACE('{ x: p.x - d.x * 200, y: p.y, z: p.z - d.z * 200 }', '{ x: p.x, y: p.y + 40, z: p.z }')} }`;
/** Page code: the living hull's torn side across the view, its drones at work: the wound half shut; or whole, the light running out. */
const WOUND = (whole) => `if (!sw.jumpToSector(6, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 4421, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'wound', wing: 0 } })) throw new Error('no sector');
    { const s = sw.sim, m = s.mission, h = s.station.flight, V = h.position.constructor, out = new V(0, 0, -1).applyQuaternion(h.quaternion);
      s.invincible = true; sw.advance(1); m.left = ${whole} ? 0.5 : 75; m.elapsed = 150 - m.left; sw.advance(${whole ? 3 : 1});
      if (${whole} && !m.won) throw new Error('the wound is not shut');
      for (const e of s.enemies) if (!e.mount) e.alive = false;
      ${FACE('h.position.clone().addScaledVector(out, 170).add(new V(0, 40, 0))', 'h.position')} }`;
/** Page code: the old guard before the last beacon, 20 off and filling the view, his star full up and the living hull on him alight. */
const LASTWATCH = `if (!sw.jumpToSector(7, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 4421, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'lastwatch', wing: 0 } })) throw new Error('no sector');
      { const e = sw.sim.enemies.find((x) => x.guarding), f = sw.sim.player.flight, V = f.position.constructor; sw.sim.invincible = true; e.holdUntil = Infinity;
        for (let i = 0; i < 90; i++) { Object.assign(e.guarding, { left: 6, glows: 1 }); f.position.copy(new V(4, 3, -20).applyQuaternion(e.flight.quaternion).add(e.flight.position)); f.velocity.set(0, 0, 0); f.throttle = 0; sw.aim.reset(f.quaternion.clone().setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(f.position, e.flight.position, new V(0, 1, 0)))); sw.advance(1 / 60); } }`;
/** Page code: `RAIDERS` with the old guard come to help you beside you (`here`), or the same without him. */
const HELPED = (here) => `sw.run.voyage = { heard: 16, done: 4, rank: 8, opened: 0, openedIn: 0, waiting: [], relic: ${here ? "'lamp'" : 'null'} };
      if (!sw.jumpToSector(8, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 77, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'solo', wing: 0 }, voyage: sw.run.voyage })) throw new Error('no sector');
      { const s = sw.sim, d = s.player.dmg; s.invincible = true; for (let i = 0; i < 900; i++) { d.hull = d.hullMax * (i % 2 ? 0.2 : 0.6); sw.advance(1 / 60); } if (Boolean(s.helper) !== ${here}) throw new Error('the old guard: ' + Boolean(s.helper)); }`;
/** Page code: the standoff from its gap, both ships close to firing and a strike in (`fires`: both firing). */
const STANDOFF = (fires) => `if (!sw.jumpToSector(6, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: 4421, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'standoff', wing: 0 } })) throw new Error('no sector');
    { const s = sw.sim, [a, b] = s.capitals, V = a.flight.position.constructor, mid = a.flight.position.clone().add(b.flight.position).multiplyScalar(0.5), out = b.flight.position.clone().sub(a.flight.position).setY(0).normalize().cross(new V(0, 1, 0));
      s.invincible = true; sw.advance(20); a.anger = b.anger = 0.95;
      if (${fires}) { b.struck({ owner: 'enemy', side: 'rogue', damage: 1e6 }); ${FACE('mid.clone().addScaledVector(out, 480).add(new V(0, 40, 0))', 'mid')}; sw.advance(2.6); if (!b.volley) throw new Error('nothing fired'); }
      ${FACE('mid.clone().addScaledVector(out, 480).add(new V(0, 40, 0))', 'mid')} }`;
/** Page code: a wreck field, the wreck drones fitted, beside a wreck with its crew at your hull. */
const MENDERS = `if (!sw.jumpToSector(5, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: ${seedFor('wrecks', 4242)}, mix: { kind: 'solo', wing: 0 }, voyage: { ...sw.run.voyage, heard: 8, done: 2, relic: 'wreckdrones' } })) throw new Error('no sector');
    { const s = sw.sim, f = s.player.flight, [ball] = s.derelictHulks[0].spheres, at = ball.pos.clone().add({ x: 0, y: ball.radius + 45, z: 30 });
      s.player.dmg.hull = 0.4 * s.player.dmg.hullMax;
      for (let i = 0; i < 70; i++) { for (const e of s.enemies) e.alive = false; f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(0.1); }
      if (s.wreckCrews.out[s.wreckCrews.at] !== 1) throw new Error('no drones came');
      ${FACE('at', 'ball.pos')} }`;
/** Page code: a fleet battle past its turning point, both fleets at their fullest, from between the capitals. */
const FULL_BATTLE = `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(60);
    if (sw.sim.capitals.length < 2 || sw.sim.capitals.some((c) => !c.hullBar)) throw new Error('no fleet battle: ' + sw.sim.phase + ', capitals ' + sw.sim.capitals.map((c) => c.design));
    for (const c of sw.sim.capitals) c.hullBar.hp = Math.min(c.hullBar.hp, c.hullBar.max / 2);
    sw.advance(60);
    ${FACE('sw.sim.capitals[0].flight.position.clone().lerp(sw.sim.capitals[1].flight.position, 0.25).add({ x: 0, y: 140, z: 0 })', 'sw.sim.capitals[1].flight.position')}`;
/** Page code: an ordinary sector cleared, the story's first chapter done, its gate from close by with the light run round it. */
const GATE = () => `if (!sw.jumpToSector(5, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: ${seedFor('belt', 4248)}, mix: { kind: 'solo', wing: 0 }, voyage: { ...sw.run.voyage, heard: 4, done: 1 } })) throw new Error('no sector');
    { const s = sw.sim; s.invincible = true; for (let i = 0; i < 150 && !s.gate; i++) { s.killAllEnemies(); sw.advance(2); } if (!s.gate) throw new Error('no gate'); for (let i = 0; i < 150; i++) sw.advance(1 / 60);
      const g = s.gate, n = g.normal;
      ${FACE('{ x: g.pos.x + n.x * 95, y: g.pos.y + n.y * 95, z: g.pos.z + n.z * 95 }', 'g.pos')} }`;
/** Page code: an escort's convoy of three, both kinds of freighter in it, from close beside its lead. */
const FREIGHTERS = () => `if (!sw.jumpToSector(5, { planet: false, twist: null, battle: null, capital: null, boss: null, sectorSeed: ${seedFor('belt', 4248)}, mix: { kind: 'escort', wing: 0 } })) throw new Error('no sector');
    { const s = sw.sim; s.invincible = true; for (let i = 0; i < 240; i++) sw.advance(1 / 60); const [a] = s.freighters, V = a.flight.position.constructor, by = (x, y, z) => new V(x, y, z).applyQuaternion(a.flight.quaternion).add(a.flight.position);
      ${FACE('by(-34, 12, -24)', 'by(6, 0, 22)')} }`;
/** Page code: the air over two armies filled, all of it round the front, and five more shot down. */
const FULL_AIR = `{ const { sim } = sw, { air, theirs, field: { at } } = sim.groundFight, up = () => [...air.theirs, ...air.ours].filter((e) => e.alive);
    for (let t = 0; t < 200 && (air.theirs.length < 7 || air.ours.length < 4); t++) { for (const e of up()) e.dmg.hull = e.dmg.hullMax = 1e5; sw.advance(1); }
    if (air.theirs.length < 7) throw new Error('the air never filled: ' + air.theirs.length);
    const V = sim.player.flight.position.constructor, spot = (i) => { const u = 520 + (i * 53) % 210, v = -150 + (i * 97) % 300, x = at.x(u, v), z = at.z(u, v); return new V(x, sim.terrain.surfaceAt(x, z) + 60 + (i * 41) % 130, z); };
    up().forEach((e, i) => e.flight.position.copy(spot(i)));
    for (let i = 0; i < 5; i++) { const [e] = sim.spawnGroup('strafer', spot(20 + i), 1, undefined, i, { side: theirs, radius: 7 }); e.falls = true; sw.advance(1 / 60); sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new V(0, 0, 1), damage: 1e7, owner: 'player', life: 0.1, radius: 5 }); sw.advance(0.1); } }`;
/** Page code: the Compact's destroyer 230 ahead of you, for the Hegemony, in the sim, nothing else of it at work, its drones hung or all six `out` at their places; then you `back` from it. */
const COMPACT = (out, back = 0) => `sw.progress.side = sw.run.side = 'hegemony'; ${SPACE('belt', 12, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor, at = f.position.clone(), turn = f.quaternion.clone();
    s.killAllEnemies(); const place = new V(0, -30, -230).applyQuaternion(turn).add(at), q = turn.clone().multiply(turn.clone().setFromAxisAngle(new V(0, 1, 0), 2.3));
    const e = s.spawnEnemy('destroyercompact', place, q.clone(), undefined, { side: 'compact' }), { racks } = e.attacks; e.small.left.fill(Infinity); s.invincible = true;
    const six = () => racks.list.flatMap((r) => r.out).filter((d) => d.deck.there).length === 6;
    for (let i = 0; i < 2400 && (${out} ? !six() : i < 120); i++) {
      f.position.copy(at); f.quaternion.copy(turn); f.velocity.set(0, 0, 0); e.flight.position.copy(place); e.flight.quaternion.copy(q); e.flight.velocity.set(0, 0, 0);
      if (e.attacks.now !== 'drones') { e.attacks.rest = 0; e.attacks.salvo.phase = e.attacks.breach.phase = null; } if (!${out}) racks.near = 0;
      sw.advance(1 / 60); }
    if (${out} && !six()) throw new Error('they never came out');
    if (${back}) { at.add(new V(0, 0, ${back}).applyQuaternion(turn)); for (let i = 0; i < 60; i++) { f.position.copy(at); f.quaternion.copy(turn); f.velocity.set(0, 0, 0); e.flight.position.copy(place); e.flight.quaternion.copy(q); e.flight.velocity.set(0, 0, 0); sw.advance(1 / 60); } }
    sw.view.redraw(); }`)}`;
/** Page code: the navies' destroyers stood ahead of you, each `[side, its place in your ship's frame]`, a quarter turned to you. */
const DESTROYERS = (ships) => SPACE('belt', 12, `{ const f = sw.sim.player.flight, V = f.position.constructor, Q = f.quaternion.constructor; sw.view.destroyers.clear();
    for (const [side, at] of ${JSON.stringify(ships)}) sw.view.destroyers.add(side, { position: new V(...at).applyQuaternion(f.quaternion).add(f.position), quaternion: f.quaternion.clone().multiply(new Q().setFromAxisAngle(new V(0, 1, 0), 2.3)) });
    sw.sim.invincible = true; sw.view.redraw(); }`);
/** Each scene: page code over `sw` (window.starwake) `key(code)`, a key pressed, and `chord(code)`, one pressed with Tab held (a debug key); every one starts from its own sector. */
export const SCENES = {
  space: SPACE('belt', 12),
  // The same in the Bloom's space, without and with the broken Gate in the sky (the story won), looking at where it hangs.
  ...Object.fromEntries([['bloomspace', 0], ['skygate', 5]].map(([name, done]) => [name, SPACE('belt', 12, `const at = sw.sim.skyGate; if (at) { const f = sw.sim.player.flight, V = f.position.constructor; f.quaternion.setFromUnitVectors(new V(0, 0, -1), new V(...at)); sw.aim.reset(f.quaternion); sw.advance(2); }`,
    `, territory: { kind: 'rival', sides: ['bloom'] }, voyage: { heard: ${4 * done}, done: ${done} }`)])),
  twoguns: SPACE('belt', 12, 'sw.input.fire = true; sw.advance(1);', ", voyage: { heard: 12, done: 3, rank: 6, opened: 0, openedIn: 0, waiting: [], relic: 'twoguns' }"), // the same with the story's two guns at your side, firing
  planet: SPACE('ringed', 6, FACE('{ x: 0, y: 0, z: 0 }', AT('sw.sim.plan.planets.reduce((a, b) => (a.radius / Math.hypot(...a.pos) > b.radius / Math.hypot(...b.pos) ? a : b)).pos'))),
  star: SPACE('corona', 6, `{ const s = sw.sim.plan.star, k = 1 - s.radius * ${STAR_HEAT_RANGE} / Math.hypot(...s.pos); ${FACE('{ x: s.pos[0] * k, y: s.pos[1] * k, z: s.pos[2] * k }', AT('s.pos'))} }`), // close by, at the edge of its heat
  flare: FLARE(true),
  noflare: FLARE(false),
  comet: COMET(true),
  nocomet: COMET(false),
  // A Bloom incursion's sky with both navies' ships the Bloom has captured close ahead, held: three kinds of each, as many as the field takes.
  captured: SPACE('belt', 12, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    for (const e of s.enemies) e.alive = false;
    for (const w of s.wing) w.alive = false;
    sw.advance(1 / 60);
    const kinds = ['compact', 'hegemony'].flatMap((host) => ['dart', 'strafer', 'gunboat'].map((role) => [role, host]));
    const held = [];
    for (let n = 0; n < 24; n++) {
      const [role, host] = kinds[n % kinds.length], [e] = s.spawnGroup(role, f.position.clone(), 1, f.quaternion.clone(), 7, { host });
      if (!e) break;
      held.push([e, new V((n % 5 - 2) * 10, (Math.floor(n / 5) - 0.5) * 9 + 3, -34 - (n % 2) * 8).applyQuaternion(f.quaternion).add(f.position)]);
    }
    if (held.length < 8) throw new Error('room for only ' + held.length);
    const hold = () => { for (const [e, at] of held) { e.arrival = 0; e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); } };
    for (let k = 0; k < 8; k++) { hold(); sw.advance(1 / 60); }
    hold();
    for (let k = 0; k < 600; k++) { hold(); sw.advance(1 / 2000); } // their meshes are built a slice a frame
    const gone = held.filter(([e]) => !e.alive).length;
    if (gone) throw new Error(gone + ' of ' + held.length + ' gone'); }`, ", territory: { kind: 'rival', sides: ['bloom'] }, mix: { kind: 'solo', wing: 0 }"),
  orbit: `
    if (!sw.jumpToSector(${SECTOR}, { planet: true, spaceWaves: 0, twist: null, battle: null, capital: null, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
    sw.sim.invincible = true; sw.advance(1);
    { const p = sw.sim.plan.planets[sw.sim.plan.descent], at = sw.sim.player.flight.position.clone(); ${FACE('at', '{ x: p.pos[0], y: p.pos[1], z: p.pos[2] }')} }`,
  nebula: SPACE('nebula', 8),
  destroyers: DESTROYERS([-1, 0, 1].flatMap((i) => [['hegemony', [i * 130, 45, -330]], ['compact', [i * 130, -45, -330]]])), // three of each navy's ahead of you, all near enough to be drawn whole (a run never has as many)
  destroyersnone: DESTROYERS([]), // the same without
  destroyersfar: DESTROYERS([['hegemony', [-60, 0, -640]], ['compact', [60, 0, -640]]]), // one of each just past where its cheap drawing takes over, for --nearing
  destroyerrail: SPACE('belt', 12, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor; // the Hegemony's, a tenth of a second after its slug left at you: its flash, its first embers
    s.killAllEnemies(); sw.advance(1); const e = s.spawnEnemy('destroyerhegemony', new V(-60, 30, -260).applyQuaternion(f.quaternion).add(f.position), f.quaternion.clone(), undefined, { side: 'hegemony' });
    e.flight.quaternion.setFromUnitVectors(new V(0, 0, -1), f.position.clone().sub(e.flight.position).normalize()); e.attacks.rest = 0;
    for (let i = 0; i < 900 && e.attacks.lane.phase !== 'wait'; i++) sw.advance(1 / 60);
    if (e.attacks.lane.phase !== 'wait') throw new Error('it never fired'); sw.advance(0.1); sw.view.redraw(); }`),
  destroyerring: SPACE('belt', 12, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor; // the Hegemony's going from you, its seismic ring 130 wide either way, seen from 50 over its plane
    s.killAllEnemies(); sw.advance(1); const e = s.spawnEnemy('destroyerhegemony', new V(0, -50, -200).applyQuaternion(f.quaternion).add(f.position), f.quaternion.clone(), undefined, { side: 'hegemony' });
    e.attacks.rest = 0; const c = e.attacks.charge;
    for (let i = 0; i < 900 && !(c.phase === 'ring' && c.r >= 130); i++) sw.advance(1 / 60);
    if (c.phase !== 'ring') throw new Error('it let no ring go'); sw.view.redraw(); }`),
  compactracks: COMPACT(false), // the Compact's, 230 off, its six drones hung in their racks
  compactdrones: COMPACT(true), // the same with the six out at their places
  compactdronesfar: COMPACT(true, 330), // the same from 560, the drones past where their cheap drawing takes over, for --nearing
  destroyersix: SPACE('belt', 12, `{ const s = sw.sim, f = s.player.flight, V = f.position.constructor; // the Hegemony's abeam of you, 500 off, its great missile just opened into six, each with its trail
    s.killAllEnemies(); sw.advance(1); const e = s.spawnEnemy('destroyerhegemony', new V(-60, 60, -500).applyQuaternion(f.quaternion).add(f.position), f.quaternion.clone().multiply(f.quaternion.clone().setFromAxisAngle(new V(0, 1, 0), Math.PI / 2)), undefined, { side: 'hegemony' });
    e.attacks.rest = 0; e.attacks.last = 'railgun'; let six = 0;
    for (let i = 0; i < 1200 && six < 6; i++) { f.velocity.set(0, 0, 0); sw.advance(1 / 60); six = 0; s.ordnance.forEachActive((o) => { six += o.petal ? 1 : 0; }); }
    if (six < 6) throw new Error('it never opened'); sw.advance(0.9); sw.view.redraw(); }`),
  arsenal: ARSENAL(24),
  arsenalquiet: ARSENAL(0), // the same without its missiles
  beacon: BEACON(true),
  beacondark: BEACON(false), // the same before it is lit
  wound: WOUND(false), // the living hull with its wound half shut and its drones at it
  woundwhole: WOUND(true),
  starwakewreck: WRECK_SEWS, // the last duel among the dead Gate's pieces, its thread drawn tight
  starwakejump: JUMPS(12), // …inside the jump: the tunnel over all the screen, it ahead of you, its wake running back past you
  jumpround: JUMP_DOES('round', 2.4), // …and the long way round, twelve threads
  jumpstair: JUMP_DOES('stair', 3), // …the winding stair
  jumpremembers: JUMP_DOES('remembers', 3.4), // …the road remembers: both its rents, a boss in each
  starwakeduel: DUEL, // the Starwake against you alone, close, its wake burning round you
  starwakebreath: ROUND('breath', 4, 3.1), // the end of its road: the trail of a whole round, your violet self, its last breath hanging inside a constellation, its lines burning
  starwakewarm: ROUND('warm', 1, 5), // …and the cold closed in, you in the warmth about it
  windoworgan: ROUND('opens', 4, 4.2, 'organ'), // …and the window (src/render/starwakewindow.js), each of its bosses in it as it fires
  windowmaelstrom: ROUND('opens', 4, 4.2, 'maelstrom'),
  windowdreadnought: ROUND('opens', 4, 4.8, 'dreadnought'),
  windowshut: `${ROUND('opens', 4, 4.2, 'organ')} sw.sim.starwake.road.stars.end(); sw.advance(1 / 60);`, // …and the same without it, for what it adds
  communionsky: COMMUNES(12.9), // Communion's sky (src/render/starwakesky.js) all open, filling the screen, the great eye before you
  communionside: COMMUNES(12.9, [], 1.2), // …and from aside, its largest eyes
  communionplates: COMMUNES(17, [], 0.9), // …and the many, with your display's words and the plates over your wings
  communionlight: COMMUNES(23.4, [14, 16, 18]), // …and its light at its height, from every eye through your ship
  starwakelast: LAST_PASS, // its last pass, a light on each side of it
  starwakeroad: ROAD, // you in it, the road's beacons lit
  lastsectorroad: LAST_ROAD, // the story's last sector: you in it on the way out, past the dead Gate to its warp gate
  standoff: STANDOFF(false), // the story's two warships, both close to firing, from the gap between them
  standofffires: STANDOFF(true),
  lastwatch: LASTWATCH, // the story's old guard close to, his star up
  helped: HELPED(true), // he beside you in a fight; `unhelped`: the same without him
  unhelped: HELPED(false),
  freighters: FREIGHTERS(), // an escort's three freighters, from beside the lead
  gate: GATE(), // an ordinary sector's gate open and lit, filling the picture
  menders: MENDERS, // a wreck close by, its drones at your hull
  mimics: SPACE('belt', 6, `{ // six wild mimics burst out of their stones close before you, the most drawn calls their look can cost
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    s.killAllEnemies(); sw.advance(3); s.killAllEnemies(); sw.advance(0.1);
    for (let i = 0; i < 6; i++) { const e = s.spawnEnemy('mimic', new V((i % 3 - 1) * 26, (i < 3 ? 1 : -1) * 13, -90).applyQuaternion(f.quaternion).add(f.position)); if (!e) throw new Error("room for only " + i + " mimics"); e.hidden = false; e.ai.mode = 'circle'; e.ai.timer = 5; }
    for (let i = 0; i < 90; i++) { f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
  }`),
  brood: SPACE('belt', 6, `{ // an elder brood close round you and a dozen wild creatures ahead: their hides at their largest on screen
    const brood = () => ({ slots: 4, members: ['mimic', 'jelly', 'skimmer', 'veilwing'].map((kind, i) => ({ id: 'brood' + (i + 1), kind, name: 'Vael', temperament: 'clinging', look: 7 + i, xp: 12, kills: 0, sectors: 0, fallen: 0, regrow: 0, fell: false, picked: true })) });
    sw.run.brood = brood();
    if (sw.run.entry) sw.run.entry.brood = brood();
    if (!sw.jumpToSector(sw.run.sector, {})) throw new Error('jumpToSector refused');
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    sw.advance(3); // the brood arrived
    s.killAllEnemies();
    const at = (x, y, z) => f.position.clone().add(new V(x, y, -z).applyQuaternion(f.quaternion));
    const pose = s.wing.filter((w) => w.brood).map((w, i) => [w, at(...[[-9, 1, 6], [9, 1, 6], [-4, 5, 12], [4, 5, 12]][i])]);
    for (let i = 0; i < 12; i++) { const p = at((i % 4) * 16 - 24, Math.floor(i / 4) * 10 - 6, 40 + (i % 3) * 12), e = s.spawnEnemy(i % 2 ? 'veilwing' : 'skimmer', p); if (e) { e.arrival = 0; pose.push([e, p]); } }
    for (let k = 0; k < 30; k++) { for (const [ship, p] of pose) { ship.flight.position.copy(p); ship.flight.velocity.set(0, 0, 0); } sw.advance(1 / 60); }
  }`),
  wrecks: SPACE('wrecks', 8),
  rogueseat: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)'), // the rogues' space with a full fight on: as you come in, in the mouth of a thick place, and from afar
  roguethick: ROGUES('way[0].clone().lerp(way[1], 0.25)', 'way.at(-1).clone()'),
  rogueship: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATH(330, 0.7), // …with their cruiser before you, open and all of it lit; and it far off and alone, to be neared (--nearing 1800: no step may change it)
  roguecruiserglides: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330), // …and flown by the sim in the same fight: on its jets, with two parts off and its stumps burning, and come apart in three
  roguecruiserback: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330, '', { escapes: 3, plated: 'explosive' }), // …come back a third time: its stripes, cages and plates
  roguecruiserparts: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330, "for (const i of [0, 3]) ship.hurt(c.parts[i].of, c.flight.velocity); on(0.6);"),
  roguecruiserbreaks: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330, 'c.alive = false; ship.breakUp(); on(3.6);'),
  roguecruiserfires: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330, SHEATHFIRES([['rockets', 0], ['lightning', 0], ['lamps', 0.6], ['volley', 1.6], ['thorns', 2]], "arms.row.fill > 0 && arms.lines.some((l) => l.ship.of === 'prow' && l.phase === 'burn')")), // …and firing all it can at once: rockets out, lamps and lightning burning, a volley's lanes, a row of thorns; its charge's beams as they come at you; and, to set them against, holding its fire
  roguecruisercharges: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330, SHEATHFIRES([['charge', 0]], "arms.lines.filter((l) => l.phase === 'burn').length > 1 && c.flight.position.distanceTo(stood) < 250")),
  roguecruiserholds: ROGUES('new V(0, 0, 0)', 'new V(0, 0, -100)') + SHEATHFLIES(330, SHEATHFIRES([], 't > 3')),
  rogueshipnears: `${SPACE('belt', 1)} sw.sim.invincible = true; sw.advance(3); sw.sim.killAllEnemies(); sw.advance(2); ${SHEATH(2700, 0.7, '{ spark: 0, jets: [0, 0, 0] }')}`,
  shoreabove: SHORE('on(508, 1.7, 330)', 'on(23, 0.5, 40)'), // the rogues' shore the same: coming in over the row, low along the hulls, and inside the open one
  shorelow: SHORE('on(320, 0.7, 60)', 'on(60, -1.2, 60)'),
  shorehull: SHORE('on(0, 0.42, 92)', 'on(0, -0.5, 92)'),
  roguebarge: ROGUEBARGE(520, 240, -420), // the prison barge there, all of her fight on
  rogueafar: ROGUES('new V(760, 430, 1050)', 'new V(0, -40, -560)'),
  hulks: SPACE('wrecks', 1, HULKS('ball.pos.clone().multiplyScalar(-1).setLength(760).add(ball.pos)', 'ball.pos')), // the field's dead warships, most of them in view
  hulknear: SPACE('wrecks', 1, HULKS('ball.pos.clone().add(new V(0.4, 0.5, 1).setLength(2.3 * ball.radius))', 'ball.pos')), // one across the whole view
  snare: SNARED(450), // a jump trap: the Snare where you drop in, its tear, lines and first wave
  snarenear: SNARED(130), // by one of its joints: the machine filling the view
  wreck: WRECK('new V(330, 300, -520)', 'new V(0, 0, 0)'), // the dead ship, the whole of it in view
  wrecknear: WRECK('new V(150, 120, -150)', 'new V(0, 0, 60)'), // close by, its hull across the view
  wreckin: WRECK('plan.pieces[3].middles[0]', 'plan.pieces[6].middles[0]'), // in it, down its length
  incursion: `if (!sw.jumpToSector(12, { planet: false, twist: null, battle: null, capital: null, territory: { kind: 'rival', sides: ['bloom'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
    { // a full field of a Bloom incursion's last wave close ahead of you (those clamped to a rock stay on theirs)
      const s = sw.sim, f = s.player.flight, V = f.position.constructor;
      s.invincible = true;
      for (let i = 0; i < 40 && s.waveIndex < s.waveTotal - 1; i++) { s.killAllEnemies(); s.skipWave(); sw.advance(1); }
      sw.advance(12); // the field filled
      if (s.waveIndex !== s.waveTotal - 1) throw new Error('not the last wave: ' + s.waveIndex);
      const all = s.enemies.filter((e) => e.alive && !e.friendly && e.role !== 'barbshell');
      if (all.length < 8) throw new Error('only ' + all.length + ' creatures');
      const pose = all.map((e, i) => [e, f.position.clone().add(new V((i % 6) * 14 - 35, Math.floor(i / 6) * 9 - 12, -(45 + (i % 4) * 14)).applyQuaternion(f.quaternion))]);
      for (let k = 0; k < 30; k++) { for (const [e, p] of pose) { e.arrival = 0; e.flight.position.copy(p); e.flight.velocity.set(0, 0, 0); } sw.advance(1 / 60); }
    }`,
  raiders: RAIDERS(1),
  raidersfar: RAIDERS(4), // the same four times as far off, at fighting distance
  ghosts: THREE_GHOSTS(130), // a Ghost and its two false ghosts, close by
  starwake: STARWAKE(SPACE('belt', 1, LOOK_BACK)), // the Starwake, its wake at its longest across the view
  starwakefight: STARWAKE(RAIDERS(1)), // …and in a full fight, to set beside `raiders`
  starfall: STARWAKE(`sw.progress.items.scatter = 5; sw.progress.items.starfall = 5; sw.run.loadouts.starwake = { ...sw.run.loadouts.starwake, primary: { id: 'scatter', level: 5 } }; ${RAIDERS(1)} // …and with a full shell of its own ability's shots hanging about it
    if (!sw.sim.player.ability) throw new Error('no ability');
    { const p = sw.sim.player; p.ability.cooldown = 0; send('keydown', 'KeyX'); sw.advance(1 / 60); send('keyup', 'KeyX'); sw.advance(4.7); // (held 5 s at level 5)
      if (p.ability.shell.count < 40) throw new Error('hanging: ' + p.ability.shell.count); }`),
  armour: ARMOUR(SPACE('belt', 6)), // you in the Bastion's Bolt-on armour
  beasts: RAIDERS(1, ['leech', 'jelly', 'barbshell', 'rider']), // the wild animals
  flyers: RAIDERS(1, ['striker', 'gunner', 'shutter']), // the Bloom's middle-sized flyers
  odd: RAIDERS(1, ODD), // the odd ones, the parts they carry on them
  oddfar: RAIDERS(4, ODD),
  pack: SPACE('belt', 4, `{ // the Shepherd with its drone pack out after a ship ahead, their bolts in the air
    sw.progress.fleet.shepherd = { tracks: { hull: 5, engines: 5, boost: 5, tractor: 1, rate: 5, range: 5, damage: 5, hangar: 5 }, secondarySlots: 1, moduleSlots: 1 };
    sw.run.ship = 'shepherd';
    if (!sw.jumpToSector(sw.run.sector)) throw new Error('jumpToSector refused');
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    const e = s.spawnEnemy('dart', f.position.clone().add(new V(0, 0, -150).applyQuaternion(f.quaternion)));
    e.stun = 100;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    sw.input.fire = true;
    sw.advance(1.2);
    sw.input.fire = false;
  }`),
  grafter: SPACE('belt', 4, `{ // the Grafter with four stolen guns firing and its tendril on a ship ahead
    sw.progress.fleet.grafter = { tracks: { hull: 5, engines: 5, boost: 5, tractor: 1, rate: 5, range: 5, damage: 5, sap: 5 }, secondarySlots: 1, moduleSlots: 1 };
    sw.progress.mastery.grafter = { points: 100, perks: ['a', 'a', 'a'] };
    sw.run.ship = 'grafter';
    if (!sw.jumpToSector(sw.run.sector)) throw new Error('jumpToSector refused');
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    const at = f.position.clone(), off = [[0, 0, -60], [40, 10, -180], [-50, 5, -200]].map((o) => at.clone().add(new V(...o).applyQuaternion(f.quaternion)));
    const held = off.map((p) => { const e = s.spawnEnemy('dart', p); e.stun = 100; e.dmg.hull = e.dmg.hullMax = 1e6; return [e, p]; });
    s.rack.guns = ['repeater', 'cannon', 'lance', 'cannon'].map((kind) => ({ kind, paint: held[0][0].palette }));
    const hold = (n) => { for (let k = 0; k < n; k++) { f.position.copy(at); f.velocity.set(0, 0, 0); for (const [e, p] of held) { e.flight.position.copy(p); e.flight.velocity.set(0, 0, 0); } sw.advance(1 / 60); } };
    hold(150);
    held[0][0].dmg.shield = 0; held[0][0].dmg.hull = 4e5;
    hold(20);
    if (!s.rack.prey) throw new Error('the tendril holds nothing');
  }`),
  turrets: SPACE('belt', 4, `{ // the Ironclad with four turrets firing and both broadsides in the air
    sw.progress.fleet.ironclad = { tracks: { hull: 5, engines: 5, boost: 5, tractor: 1, rate: 5, range: 5, damage: 5, mounts: 5 }, secondarySlots: 1, moduleSlots: 1 };
    sw.progress.mastery.ironclad = { points: 100, perks: ['a', 'a', 'a'] };
    sw.progress.side = 'hegemony';
    sw.run.side = 'hegemony';
    sw.run.ship = 'ironclad';
    if (!sw.jumpToSector(sw.run.sector)) throw new Error('jumpToSector refused');
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    for (const x of [-200, 200]) {
      const e = s.spawnEnemy('dart', f.position.clone().add(new V(x, 0, -90).applyQuaternion(f.quaternion)));
      e.stun = 100;
      e.dmg.hull = e.dmg.hullMax = 1e6;
    }
    for (const flank of s.batteries.flanks) flank.load = 1;
    sw.advance(0.5);
  }`),
  arc: SPACE('belt', 6, `{ // every arc of the Arc caster's pools drawn at once, through a pack of up to 10 darts 170 ahead
    const s = sw.sim, f = s.player.flight, V = f.position.constructor, fwd = new V(0, 0, -1).applyQuaternion(f.quaternion);
    for (const e of s.enemies) e.alive = false;
    sw.advance(1 / 60);
    const darts = [];
    for (let i = 0; i < 10; i++) {
      const e = s.spawnEnemy('dart', f.position.clone().addScaledVector(fwd, 170).add(new V((i % 5) * 35 - 70, Math.floor(i / 5) * 40 - 20, 0).applyQuaternion(f.quaternion)));
      if (!e) continue; // the field is full
      e.stun = 100; e.arrivedAt = -100; e.dmg.hull = e.dmg.hullMax = 1e6;
      darts.push(e);
    }
    if (darts.length < 5) throw new Error('no pack: ' + darts.length);
    for (let i = 0; i < 8; i++) {
      const at = darts[i % darts.length].flight.position, dir = at.clone().sub(f.position).normalize();
      s.projectiles.spawn({ pos: at.clone().addScaledVector(dir, -20), vel: dir.multiplyScalar(4000), damage: 13.5, owner: 'player', life: 0.1, radius: 0.6, kind: 'arc', damageKind: 'energy', leaps: 4, leap: 160, falloff: 0.75 });
    }
    for (let i = 0; i < 24; i++) { // and the strikes' pool: bolts that run out on nothing
      const dir = fwd.clone().add(new V((i % 6) * 0.08 - 0.2, Math.floor(i / 6) * 0.08 - 0.16, 0).applyQuaternion(f.quaternion)).normalize();
      s.projectiles.spawn({ pos: f.position.clone().addScaledVector(dir, 8), vel: dir.multiplyScalar(4000), damage: 8, owner: 'player', life: 0.01, radius: 0.6, kind: 'arc' });
    }
    sw.advance(1 / 60);
    for (const name of ['leapArcs', 'strikeArcs']) if (!sw.gfx.scene.getObjectByName(name)?.visible) throw new Error('no ' + name);
  }`),
  carbine: SPACE('belt', 4, `{ // the Beam carbine warm, its beam on a ship 120 ahead
    sw.progress.items.beamcarbine = 5;
    sw.progress.standing = { ...sw.progress.standing, compact: { points: 100 } };
    sw.run.loadouts[sw.run.ship].primary = { id: 'beamcarbine', level: 5 };
    if (!sw.jumpToSector(sw.run.sector)) throw new Error('jumpToSector refused');
    const s = sw.sim, f = s.player.flight, V = f.position.constructor;
    s.invincible = true;
    if (s.player.primary.id !== 'beamcarbine') throw new Error('primary ' + s.player.primary.id);
    for (const e of s.enemies) e.alive = false;
    sw.advance(1 / 60);
    const e = s.spawnEnemy('dart', f.position.clone().add(new V(0, -3, -120).applyQuaternion(f.quaternion)));
    e.stun = 100;
    e.arrivedAt = -100;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    sw.input.fire = true;
    for (let i = 0; i < 60; i++) sw.advance(1 / 60);
    sw.input.fire = false;
  }`),
  blasts: SPACE('belt', 4, `{ // a dozen ships blown up in your face
    const f = sw.sim.player.flight, V = f.position.constructor;
    for (let i = 0; i < 12; i++) sw.view.effects.explosion(new V((i % 4) * 12 - 18, Math.floor(i / 4) * 10 - 10, -40 - i * 4).applyQuaternion(f.quaternion).add(f.position), 2.5);
    sw.advance(0.25);
  }`),
  flak: SPACE('belt', 1, `{ // a carrier 300 off in its last stand, a flak ring just drawn round you
    const s = sw.sim, at = s.player.flight.position.clone(), out = at.clone().set(0, 40, -300).add(at);
    const boss = s.spawnBoss(out, 'carrier');
    for (const p of boss.parts) if (p.role === 'hangar') p.alive = false;
    for (let t = 0, was = 0; t < 20; t += 0.1) {
      if (boss.ai.flak > was && t > 6) break;
      was = boss.ai.flak;
      sw.advance(0.1);
    }
    sw.advance(0.2);
  }`),
  acid: SPACE('belt', 6, `{ // an Ovarch ahead, and two walls' worth of its acid between you and round you
    const s = sw.sim, f = s.player.flight, V = f.position.constructor, fwd = new V(0, 0, -1).applyQuaternion(f.quaternion);
    s.invincible = true;
    s.spawnBoss(f.position.clone().addScaledVector(fwd, 360), 'ovarch');
    sw.advance(4);
    const ahead = new V(0, 0, -1).applyQuaternion(f.quaternion);
    for (let k = 0; k < 24; k++) s.cloud.lay(f.position.clone().addScaledVector(ahead, 14 + 6 * k).add(new V(12 * Math.sin(k * 2), 8 * Math.cos(k * 3), 0)), 18);
    sw.advance(0.1);
  }`),
  ships: PILOTS([2, 20, 25, 37, 48, 50, 51, 52]), // Wayfarers
  shipsmix: PILOTS([1, 3, 6, 9, 7, 14, 0, 4]), // two Gunships, two Tenders, two Mattocks, a Nightjar, an Interceptor
  shipshurt: PILOTS([1, 3, 6, 9, 7, 14, 0, 4], { hull: 0.08 }), // the same, all nearly gone: torn, burning and smoking
  shipsfar: PILOTS([1, 3, 6, 9, 7, 14, 0, 4], { far: 2.6 }), // the same, about as far off as they take their far version (playership.js FAR_UNDER)
  boost: SPACE('belt', 1, `{ const s = sw.sim, f = s.player.flight; f.throttle = 1; for (let k = 0; k < 60; k++) { f.boost = s.playerParams.boostMax; dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); sw.advance(1 / 60); } if (!f.boosting) throw new Error('not boosting'); }`), // the Wayfarer's flame at its longest, the widest of any
  ovarch: BOSS('ovarch', 290),
  ironmaw: BOSS('ironmaw', 260),
  devilfish: BOSS('devilfish', 330),
  gate1: LASTBOSS(1, [150, 90, -640]), // the Gate in each of its five stages, filling the screen…
  gate2: LASTBOSS(2, [-150, 110, -640]),
  gate3: LASTBOSS(3, [200, 150, -950]),
  gate4: LASTBOSS(4, [250, 200, -950]),
  gate5: LASTBOSS(5, [120, 90, -560]),
  gateoff: LASTBOSS(3, [420, 400, -2300]), // …as it comes on from across its sector…
  gatenear: LASTBOSS(2, [330, 60, -260], { look: [360, 200, 0] }), // …from close by its rim…
  gatewall: LASTBOSS(3, [190, 120, -900], { fire: 'wall', t: 2.35 }), // …and its great fires from a pilot's seat: the wall about to go over you, the slot, both barrels
  gateslot: LASTBOSS(2, [0, 0, -1300], { fire: 'slot', t: 3.2 }),
  gatehollow: LASTBOSS(2, [20, -20, -1250], { fire: 'hollow', t: 2.6 }),
  gatetwo: LASTBOSS(2, [0, 0, -1300], { fire: ['slot', 'wall'], t: [3.2, 3.6] }), // …and two of them at once
  gatewar: LASTBOSS(2, [180, 90, -700], { fire: ['war', 'hollow'], t: [2.6, 3.2] }),
  gatelid: LASTBOSS(1, [0, 0, -760], { fire: 'lid', t: 5.2, look: [200, 0, -1400] }),
  gatearms: LASTBOSS(1, [500, 1150, -300], { fire: 'arms', t: 3.6 }),
  gatewheel: LASTBOSS(3, [500, 300, -900], { fire: 'wheel', t: 2.4 }), // …stage 3's own: the cartwheel about to go by, the rope from within, and its three cuts over the screen
  gaterope: LASTBOSS(3, [100, 60, -1100], { fire: 'rope', t: 4 }),
  gatecuts: LASTBOSS(3, [60, 420, 500], { fire: ['cut', 'cut', 'cut'], t: [2.5, 2.8, 3.1], look: [0, 100, -400] }),
  gategeysers: LASTBOSS(4, [430, -330, -330], { fire: 'geysers', t: 3.4, look: [400, 300, -230] }), // …stages 4 and 5's: low among its pillars, between its millstones, under its petals, and as its ring bursts before you
  gatemills: LASTBOSS(4, [350, 200, -560], { fire: 'mill', t: 3.6, look: [0, 0, -100] }),
  gateflower: LASTBOSS(5, [380, -300, -560], { fire: 'petals', t: 3.6 }),
  gatewhole: LASTBOSS(5, [330, -120, -1000], { fire: 'whole', t: 7.9 }),
  gatefilled: LASTBOSS(2, [380, 90, -900], { fire: 'filled', t: 3.4, look: [0, 40, -200] }),
  devilfishguns: `${BOSS('devilfish', 330)} { // all fourteen of its guns lit, their glows between you and it
    const { ai } = sw.sim.boss; ai.rest = Infinity; ai.act = { what: 'cross', who: sw.sim.player, mode: 'tell', t: 0.7, side: 1, ghost: null, goes: 1 }; sw.advance(0.05); if (ai.lit.ports.some((k) => k < 0.5)) throw new Error('its guns are not lit'); }`,
  devilfishweb: `${BOSS('devilfish', 230)} { // its horns shut close before you, the web of light between them whole
    const { ai } = sw.sim.boss; ai.rest = Infinity; ai.act = { what: 'horns', who: sw.sim.player, mode: 'do', t: 0.35, side: 1, ghost: null, goes: 1 }; sw.advance(0.05); if (ai.act?.what !== 'horns') throw new Error('no web'); }`,
  maelstrom: BOSS('maelstrom', 420),
  maelstromnear: BOSS('maelstrom', 170), // close by: its hull and ball at their largest on screen
  maelstrombeams: `${BOSS('maelstrom', 420)} { // a volley of its last stage's burning, twelve beams or more
    const s = sw.sim, boss = s.boss;
    s.invincible = true;
    Object.assign(boss, { stun: 0, phase: 3 });
    boss.dmg.hull = 0.2 * boss.dmg.hullMax;
    for (let i = 0; i < 1800 && !s.lines.some((l) => l.phase === 'burn'); i++) sw.advance(1 / 60);
    if (!s.lines.some((l) => l.phase === 'burn')) throw new Error('no beams');
    sw.advance(0.1);
  }`,
  ovarchnear: BOSS('ovarch', 130), // close by: its hull at its largest on screen
  ovarchburst: `${BOSS('ovarch', 290)} { // its burst's wall about to reach you: a see-through shell over the whole screen
    const boss = sw.sim.boss;
    boss.stun = 100;
    boss.ai.wave = { r: 225, center: boss.flight.position.clone(), frame: boss.flight.quaternion.clone(), done: true, struck: false, met: new Set() };
    sw.advance(0.15);
  }`,
  ovarchacid: `${BOSS('ovarch', 290)} { // its acid at its fullest: three curtains on their way, their rings and the first one's clouds
    const boss = sw.sim.boss;
    sw.sim.invincible = true;
    boss.phase = 3;
    for (let i = 0; i < 3; i++) {
      Object.assign(boss.ai, { brood: 9, burst: Infinity, volley: null, pick: 'curtain', next: 0 });
      boss.stun = 0;
      sw.advance(0.55);
    }
  }`,
  swarmracks: SWARM('', 'w.bound', 'hold(3.6);'), // the Swarm's launch ship with its racks half empty
  swarmwall: SWARM('wall', 'w.at', 'hold(3);'), // its wall, its bolts in the air
  swarmcage: SWARM('cage', 'w.at.clone().addScaledVector(w.gap, -50)', `hold(5.1); // its cage about to shut on you, every gun of it lit, and some twenty just shot
    for (let i = 0, n = 0; i < w.N && n < 20; i += 5) if (w.state[i] === 1) { w.beam(new V(w.px[i], w.py[i], w.pz[i]), new V(w.px[i], w.py[i], w.pz[i] + 0.1), 1e4, s.player.id); n++; }
    hold(0.12);`),
  swarmthree: SWARM('', 'w.at', `do hold(0.1); while (w.launch); for (const k of [0, 1]) { w.commands[k].ship.alive = false; hold(0.1); } hold(5); w.commands[2].ship.phase = 2; hold(4); w.begin('guns'); while (w.act === 'form') hold(0.05); hold(1);`, 'three'), // the last of three with all that came in to it, near 340 drones in one shape
  swarmship: SWARM('', 'w.at', `s.stageBoss(4); hold(0.1); // the warship round its fourth command drone, all 270 of them in it, its side lit and its small guns firing, from where you fight it
    const until = (done) => { for (let t = 0; t < 40 && !done(); t += 0.1) hold(0.1); };
    until(() => w.fourth && w.wakes === null && w.woke < Infinity);
    const { ship } = w.fourth; ship.dmg.staying.seal = 0; ship.dmg.hull = ship.dmg.hullMax / 2; ship.phase = 2;
    until(() => w.ship && w.act === 'hold');
    from.copy(w.at).addScaledVector(w.right, 170); Object.assign(w.ship, { act: null, reload: 0, waits: 9, last: null });
    hold(1.7);`),
  prism: BOSS('prism', 420), // the three warships locked in one, all of them in view…
  prismnear: BOSS('prism', 190), // …from close by, a mirror's side of it filling the screen…
  prismapart: `${BOSS('prism', 420)} { // …and come apart, the three out of their berths and unfolded
    const boss = sw.sim.boss;
    boss.dmg.hull = boss.dmg.hullMax * 0.29; sw.sim.updateBossPhase();
    sw.advance(6);
    if (!boss.split) throw new Error('still locked');
    ${FACE('boss.split.bodies[0].flight.position.clone().add(new (boss.flight.position.constructor)(260, 60, 0))', 'boss.split.bodies[0].flight.position')}
  }`,
  battle: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(14);`,
  fullbattle: FULL_BATTLE,
  cruisers: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(20); // a battle's two cruisers whole and in their places, both and both capitals in view, from the middle and above
    { const [a, b] = sw.sim.capitals.map((c) => c.flight.position), mid = a.clone().lerp(b, 0.5), off = b.clone().sub(a).normalize().cross({ x: 0, y: 1, z: 0 }).multiplyScalar(1150);
      ${FACE('mid.clone().add(off).add({ x: 0, y: 330, z: 0 })', 'mid.clone().add({ x: 0, y: 160, z: 0 })')} }`,
  crescent: `${SPACE('belt', 1)} { // the Bloom's cruiser at work, wrecks on its lines and a raider out, side on from 420 with a full field about it
    const s = sw.sim, V = s.player.flight.position.constructor, c = s.callCrescent(new V(0, 0, -1)), at = (x, y, z) => new V(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
    sw.advance(14); s.spawnGroup('gunboat', at(-120, 60, -40), 3, undefined, undefined, { side: 'hegemony' }); s.spawnGroup('strafer', at(-160, -40, 60), 4, undefined, undefined, { side: 'hegemony' });
    ${FACE('at(-420, 60, -60)', 'at(0, 0, 0)')} }`,
  vigilwave: NAVY_WAVE('vigil', 'compact', '14'), // a navy's cruiser with a full last wave about it, side on from 420: the Vigil's six lamps lit on its ships…
  bombardwave: NAVY_WAVE('bombard', 'hegemony', '30, () => c.volley && c.volley.t > 5'), // …and the Bombard, its breech open and its lane lying still past you
  crescentbeam: `${SPACE('belt', 1)} { // …and firing its beam, from abeam of it (a build without the beam draws it going round)
    const s = sw.sim, V = s.player.flight.position.constructor, c = s.callCrescent(new V(0, 0, -1)), at = (x, y, z) => new V(x, y, z).applyQuaternion(c.flight.quaternion).add(c.flight.position);
    s.invincible = true; sw.advance(8); const ahead = at(-600, 30, -60); if (c.beam) { c.thorns.next = c.pack.next = Infinity; c.beam.next = 0; }
    for (let i = 0; i < 300 && c.beam && !(c.beam.phase === 'fire' && c.beam.t > 0.5); i++) { s.player.flight.position.copy(ahead); sw.advance(0.1); }
    ${FACE('at(-420, 60, -260)', 'at(0, 0, -200)')} }`,
  spectacle: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(60); // a full battle's last twelve big wrecks burning between the capitals, and both broadsides' lanes about to fire, from among them
    { const s = sw.sim, [a, b] = s.capitals, V = a.flight.position.constructor;
      for (let i = 0; i < 12; i++) {
        const e = s.spawnEnemy(i % 2 ? 'gunboat' : 'frigate', a.flight.position.clone().lerp(b.flight.position, 0.3 + 0.04 * i).add(new V(0, 40 + 25 * (i % 3), 70 * ((i % 4) - 1.5))));
        if (!e) throw new Error('no room for a wreck');
        sw.advance(1 / 60);
        for (let k = 0; k < 30 && e.alive; k++) { s.projectiles.spawn({ pos: e.flight.position.clone(), vel: new V(0, 0, 1), damage: 1e7, owner: 'player', life: 1, radius: 5 }); sw.advance(1 / 60); }
      }
      sw.advance(4);
      for (const c of s.capitals) { c.volley = null; c.guns.reload = 2; }
      sw.advance(1.8);
      if (s.capitals.some((c) => !c.volley)) throw new Error('no lanes');
    }
    ${FACE('sw.sim.capitals[0].flight.position.clone().lerp(sw.sim.capitals[1].flight.position, 0.2).add({ x: 0, y: 90, z: 0 })', 'sw.sim.capitals[1].flight.position')}`,
  capital: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(12); ${BY_CAPITAL('(c) => c.side === sw.sim.player.side', 420)}`,
  bastion: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(12); ${BY_CAPITAL('(c) => c.side !== sw.sim.player.side', 420)}`,
  flank: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(12); ${BY_CAPITAL('(c) => c.side === sw.sim.player.side', 130)}`,
  yours: YOURS('meridian', 220), // your own capital at rest, its traffic out
  yoursbastion: YOURS('bastion', 420),
  yoursark: YOUR_ARK({}, 420), // the Bloom's, as it is and grown in every part (the capital tab)
  yoursarkgrown: YOUR_ARK({ sacs: 2, bladders: 1, gut: 2 }, 420),
  raid: `${SPACE('belt', 1)} chord('KeyZ'); sw.sim.invincible = true; sw.advance(6); ${BY_CAPITAL('(c) => !c.battle', 260)}
    { // the first alarm rung, its bay flaring and the first fighters out with their trails
      const cap = sw.sim.capitals[0], p = cap.parts.find((q) => q.alive && ['emitter', 'terracegun'].includes(q.role));
      const up = p.mount.normal.clone().applyQuaternion(cap.flight.quaternion);
      sw.sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1, owner: 'player', life: 1, radius: 0.6 });
      sw.advance(4);
    }`,
  arkhome: `if (!sw.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, capital: null, territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('no sector');
    sw.sim.invincible = true; sw.advance(8); ${BY_CAPITAL("(c) => c.design === 'hiveark'", 420)}`, // the Hive-ark as your capital, its growth and skimmers
  raidlook: `${RAIDED('meridian', 'compact')} // a raided Meridian from 500 off: a section fallen, one opened, one shielded
    { const s = sw.sim, cap = s.capitals[0];
      const due = () => cap.parts.filter((p) => p.alive && ((p.mount.section ?? p.mount.shields) === 0 ? ['emitter', 'terracegun', 'coolant', 'firenode', 'bay'].includes(p.role) : p.mount.shields === 1 && p.role === 'emitter'));
      for (let k = 0; k < 40 && due().length; k++) {
        for (const p of due()) {
          const up = p.mount.up.clone().applyQuaternion(cap.flight.quaternion);
          s.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
        }
        sw.advance(0.2);
      }
      if (due().length || !cap.fallen.has(0)) throw new Error('section 0 did not fall');
      sw.advance(4); }
    ${BY_CAPITAL('(c) => !c.battle', 500)}`,
  wrecked: WRECKED('meridian', 'compact', [330, 190, -350]), // a raided Meridian broken up, four seconds after it split, from 520 off
  wreckedbastion: WRECKED('bastion', 'hegemony', [520, 300, -550]), // …and a raided Bastion, from 810 off
  raidnear: `${RAIDED('meridian', 'compact')} ${BY_CAPITAL('(c) => !c.battle', 170)}`, // a raided Meridian from close by, its plate filling the screen
  raidnearbastion: `${RAIDED('bastion', 'hegemony')} ${BY_CAPITAL('(c) => !c.battle', 270)}`, // …and a raided Bastion
  raidold: `sw.run.foes = { ships: { hegemony: { levels: { bays: 3, defences: 3, engines: 3, decks: 3 }, own: ['foundry', 'armour'] } }, scars: null }; ${RAIDED('bastion', 'hegemony')} ${BY_CAPITAL('(c) => !c.battle', 270)}`, // …the same, once yours and all of it improved
  oldbattle: `sw.run.home.levels = { bays: 3, defences: 3, engines: 3, decks: 3 }; sw.run.foes = { ships: { hegemony: { levels: sw.run.home.levels, own: ['foundry', 'armour'] } }, scars: null }; ${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(35);
    ${BY_CAPITAL('(c) => c.battle && c.side !== sw.sim.ship.side', 420)}`, // a fleet battle between two improved ships, yours and the one you left, everything out on both sides
  raidscarred: `sw.run.foes = { ships: {}, scars: { side: 'hegemony', broken: ['bays', 'defences', 'engines', 'decks'] } }; ${RAIDED('bastion', 'hegemony')} ${BY_CAPITAL('(c) => !c.battle', 270)}`, // …and one burnt all over in the battle before
  burning: `${RAIDED('bastion', 'hegemony')} ${FELL_FORE} sw.advance(12); // a raided Bastion's dead section burning, from 130 off its two bays' breaches, crews and smoke and all
    ${FACE(`(() => { const c = sw.sim.capitals[0]; return c.flight.position.clone().set(320, 30, -170).applyQuaternion(c.flight.quaternion).add(c.flight.position); })()`, `(() => { const c = sw.sim.capitals[0]; return c.flight.position.clone().set(190, -20, -170).applyQuaternion(c.flight.quaternion).add(c.flight.position); })()`)}`,
  falling: `${SPACE('belt', 1)} chord('KeyX'); sw.sim.invincible = true; sw.advance(60); // a battle at its fullest, both capitals burning, the rival's core exposed and its pods streaming
    for (const c of sw.sim.capitals) c.hullBar.hp = Math.min(c.hullBar.hp, c.hullBar.max / 2);
    sw.advance(50);
    for (const c of sw.sim.capitals) for (const [i, p] of c.parts.entries()) if (i % 5 === 0) p.alive = false;
    sw.sim.capitals[1].core = { hp: 400, left: 20, foe: sw.sim.capitals[0].id };
    for (let i = 0; i < 100; i++) sw.advance(0.1);
    ${BY_CAPITAL('(c) => c.core', 420)}`,
  hivelook: `${RAIDED('hiveark', 'bloom')} sw.advance(4); // a raided Hive-ark from 500 off, its membrane up
    ${BY_CAPITAL('(c) => !c.battle', 500)}`,
  hivenear: `${RAIDED('hiveark', 'bloom')} sw.advance(4); // and close along its flank, the membrane filling the view
    ${BY_CAPITAL('(c) => !c.battle', 240)}`,
  hivemaw: `${RAIDED('hiveark', 'bloom')} sw.sim.skipWave(); sw.advance(3); // its finisher: out ahead of the maw
    { const cap = sw.sim.finisher.cap, at = (x, y, z) => cap.flight.position.clone().add(cap.flight.position.clone().set(x, y, z).applyQuaternion(cap.flight.quaternion));
      ${FACE('at(90, 30, -540)', 'at(0, -30, -300)')} }`,
  ringrun: `${RAIDED('meridian', 'compact')} sw.sim.skipWave(); sw.advance(2); // a raid's finisher: on the lane, its arcs and couplings ahead
    { const cap = sw.sim.finisher.cap, at = (x, y, z) => cap.flight.position.clone().add(cap.flight.position.clone().set(x, y, z).applyQuaternion(cap.flight.quaternion));
      ${FACE('at(-19, 111, -440)', 'at(20, 130, -270)')} }`,
  forge: `${RAIDED('bastion', 'hegemony')} sw.sim.skipWave(); sw.advance(3); // the other finisher: in the canyon, its columns up
    { const cap = sw.sim.finisher.cap, at = (x, y, z) => cap.flight.position.clone().add(cap.flight.position.clone().set(x, y, z).applyQuaternion(cap.flight.quaternion));
      ${FACE('at(120, 70, -24)', 'at(0, 45, 0)')} }`,
  rocky: SURFACE('rocky', 220),
  // …and the forest beside it, each from three heights and by a site with its guns at you.
  forest: SURFACE('forest', 220),
  ...Object.fromEntries(['rocky', 'forest'].flatMap((biome) => [[`${biome}low`, SURFACE(biome, 40)], [`${biome}high`, SURFACE(biome, 480)], [`${biome}fight`, SITE_FIGHT(biome)]])),
  ice: SURFACE('ice', 60),
  desert: SURFACE('desert', 60),
  sandstorm: STORM('storms', '{ x: s.x, y: mean + 60, z: s.z }', '{ x: s.x + 100, y: mean + 50, z: s.z }'), // deep in a wall of dust
  stormwall: STORM('storms', '{ x: s.x + c * out, y: mean + 90, z: s.z + n * out }', '{ x: s.x, y: mean + 100, z: s.z }'), // it filling the view
  tornado: STORM('spouts', '{ x: s.x + 150, y: s.y + 60, z: s.z }', '{ x: s.x, y: s.y + 110, z: s.z }'),
  lava: SURFACE('lava', 60),
  // the lava planet's land by seed: a caldera with its falls, and the stairs of basalt with the most columns
  lavacaldera: COUNTRY(1, 900, 200),
  nebulacanyon: IN_GAS(30),
  nebulacanyonfight: IN_GAS(30, 0, true),
  nebulaarch: IN_GAS(0),
  nebulapillar: IN_GAS(30, 340),
  lavabasalt: COUNTRY(2, 800, 120),
  // …and the caldera in a fight: sixteen of theirs in the air about its foundry and your wing at them
  lavafight: `${COUNTRY(1, 900, 200)} {
    const s = sw.sim, w = s.countryWorks[0].plan, g = s.terrain.surfaceAt(w.x, w.z), on = (x, up, z) => s.player.flight.position.clone().set(w.x + x, g + up, w.z + z), k = Math.hypot(w.x, w.z), at = on(-w.x / k * 520, 150, -w.z / k * 520);
    const more = (role, p, n) => { for (let k = 0; k < n; k++) s.spawnEnemy(role, p.clone().add({ x: 25 * Math.sin(k * 2.4), y: 12 * (k % 3), z: 25 * Math.cos(k * 2.4) })).called = true; }; // (past the eight a sector has in the air at once)
    s.callWing(); s.beacon.left = 60;
    more('dart', on(120, 200, 0), 6); more('strafer', on(-120, 220, 60), 6); more('gunboat', on(0, 240, 120), 2); more('frigate', on(60, 230, -140), 2);
    ${FACE('at', '{ x: w.x, y: g + 90, z: w.z }')} sw.advance(3); const up = [...s.enemies, ...s.wing].filter((e) => e.alive && !e.grounded).length; if (up < 14) throw new Error(\`no fight: \${up}\`);
    ${FACE('at', '{ x: w.x, y: g + 90, z: w.z }')} }`,
  ocean: SURFACE('ocean', 60),
  gashigh: GAS([0, 420, 300], [-200, 60, -900]), // the gas giant: down on its sea of cloud…
  gaslow: GAS([200, 95, 500], [-300, 70, -900], true), // …low over the billows, your guns going…
  gasskim: GAS([0, 25, 0], [-600, 30, -500]), // …half in them…
  gasinside: GAS([300, -90, 0], [-600, -80, -500]), // …down inside…
  gasfight: `${GAS([0, 230, 0], [-300, 150, -700], true)} { // …and in a fight before one of its works, a bolt about to stand
    const s = sw.sim, p = s.works[0].flight.position, l = Math.hypot(p.x, p.z), at = { x: p.x * (1 - 380 / l), y: 230, z: p.z * (1 - 380 / l) };
    const on = (k, up) => s.player.flight.position.clone().set(p.x * (1 - k / l), up, p.z * (1 - k / l));
    s.spawnGroup('dart', on(150, 260), 6); s.spawnGroup('gunboat', on(120, 300), 1); s.spawnGroup('frigate', on(200, 130), 2);
    Object.assign(s.hazards.bolt, { phase: 'tell', timer: 1.8, x: on(190, 0).x + 60, z: on(190, 0).z });
    ${FACE('at', '{ x: p.x, y: 200, z: p.z }')} }`,
  shallows: SURFACE('ocean', 0, FACE('{ x: 375, y: 42, z: -120 }', '{ x: 492, y: 5, z: -181 }').repeat(8)), // low by a village on stilts, once all that lives by the sea is there: the sea's dearest
  // low by a village of each dry land that has them, a fall, a geyser or a dust devil in sight too, once they are found
  rockyfolk: SURFACE('rocky', 0, FACE('{ x: -650, y: 82, z: 1250 }', '{ x: -550, y: 45, z: 1260 }').repeat(12)),
  icefolk: SURFACE('ice', 0, FACE('{ x: -690, y: 74, z: 990 }', '{ x: -640, y: 45, z: 1120 }').repeat(12)),
  desertfolk: SURFACE('desert', 0, FACE('{ x: -840, y: 52, z: -390 }', '{ x: -770, y: 22, z: -280 }').repeat(12)),
  // …of the other three: in a stand of the alien cups, by a fountain in a lake of lava as it goes, among a city's liners and banners
  cups: SURFACE('alien', 0, FACE('{ x: -165, y: 62, z: 20 }', '{ x: -262, y: 30, z: 79 }').repeat(8)),
  lavalake: SURFACE('lava', 0, FACE('{ x: -520, y: 42, z: 100 }', '{ x: -607, y: 18, z: 145 }').repeat(6)),
  liners: SURFACE('city', 0, FACE('{ x: -250, y: 165, z: 330 }', '{ x: -320, y: 140, z: 560 }').repeat(12)),
  clouds: SURFACE('ocean', 0, FACE('{ x: 0, y: sw.sim.terrain.mean + 430, z: 0 }', '{ x: 400, y: sw.sim.terrain.mean + 430, z: 60 }')), // level with the clouds, their dearest
  smoke: SURFACE('lava', 0, FACE('{ x: 0, y: sw.sim.terrain.mean + 820, z: 0 }', '{ x: 400, y: sw.sim.terrain.mean + 420, z: 60 }')), // over a planet's most clouds, looking down through them
  ring: LANDMARK('desert', 'ring', 31676, 200, 110, 110), // by each landmark drawn with the ship kit, filling the view
  walker: LANDMARK('desert', 'walker', 23757, 120, 50, 20),
  siegegun: WALKER('siege', [], 190),            // a live one fighting you, filling the view
  siegedown: WALKER('siege', [0, 2, 4], 150),    // …and on its knees, burning, its core open
  keep: WALKER('keep', [], 210),       // the Keep the same, every gun of it
  keepdown: WALKER('keep', [0, 2, 3], 170), // …and on its knees
  diver: DIVER("w.stage === 'open' && w.lids >= 1", 190),                     // the diving warship up, its lids open
  diverrises: DIVER("w.stage === 'under' && w.depth < 0.45", 190), // …coming up out of the boil
  diverspout: DIVER('a.spouts.some((s) => s.t > 0.1)', 190),                    // …under the sea, a spout going up by you
  diversinks: DIVER("w.mode === 'dead' && sw.sim.time - w.sunkAt > 4", 190, true), // …its back broken, burning
  gantrybeam: WALKER('gantry', [], 230, 'a.sweep?.t > 0.4'),           // the gantry the same, its beam going across
  gantrypours: WALKER('gantry', [], 55, 'a.curtain?.t > 0.4', -60), // …its curtain coming down before you
  gantrydown: WALKER('gantry', [0, 1, 2], 170), // …and on its knees
  warship: LANDMARK('ocean', 'warship', 31676, 150, 55, 45),
  needles: LANDMARK('ocean', 'needles', 23757, 170, 120, 130),
  dish: LANDMARK('rocky', 'dish', 31676, 190, 190, 60),
  digger: LANDMARK('rocky', 'digger', 23757, 230, 100, 80),
  icebound: LANDMARK('ice', 'icebound', 31676, 190, 80, 35),
  drill: LANDMARK('ice', 'drill', 23757, 170, 100, 110),
  foundry: LANDMARK('lava', 'foundry', 31676, 200, 110, 90),
  dam: LANDMARK('lava', 'dam', 23757, 230, 130, 80),
  bowl: LANDMARK('city', 'bowl', 31676, 230, 150, 50),
  split: LANDMARK('city', 'split', 23757, 200, 110, 140),
  shell: LANDMARK('alien', 'shell', 31676, 210, 110, 90),
  stalk: LANDMARK('alien', 'stalk', 23757, 200, 80, 130),
  arcology: LANDMARK('city', 'arcology', 1234, 330, 190, 180),
  swallowed: LANDMARK('alien', 'swallowed', 1234, 280, 110, 90),
  city: SURFACE('city', 60),
  fort: FORTRESS('', [-150, 60, -210]), // the sky fortress over a city, filling the view…
  fortnone: FORTRESS('', [-150, 60, -210], false), // …the same view without it…
  fortships: FORTRESS(`{ // …with the most it may have in the air before your nose…
    const p = sw.sim.player.flight, UP = 6; sw.sim.invincible = true; w.loads.splice(0, Infinity, ['dart', 'rammer', 'pulsedrone', 'buzzsaw', 'sniper', 'strafer']);
    for (let k = 0; k < 3000 && w.attacks.ships.length < UP; k++) { p.position.set(at.x - 250, at.y + 60, at.z - 350); p.velocity.set(0, 0, 0); w.takes(w.core, 'player'); sw.advance(1 / 60); }
    if (w.attacks.ships.length < UP) throw new Error('its ships are not up');
    w.attacks.ships.forEach((s, i) => { s.idle = true; s.flight.velocity.set(0, 0, 0); const k = (i % 4) - 1.5; s.flight.position.set(at.x - 104 + 19 * k, at.y + 58 + 18 * (i >> 2), at.z - 146 - 14 * k); }); // (held before your nose)
  }`, [-150, 60, -210]),
  forthurt: FORTRESS("w.lose(2); w.lose(3); w.core.dmg.hull = 0.2 * w.core.dmg.hullMax; w.place.sunk = 90", [-150, 20, -120]), // …from close in, two of its fans out, its hull open and burning…
  forthurtnone: FORTRESS('', [-150, 20, -120], false), // …and that view without it
  cityhigh: SURFACE('city', 0, FACE('{ x: -450, y: sw.sim.terrain.surfaceAt(-450, 300) + 320, z: 300 }', '{ x: 40, y: sw.sim.terrain.surfaceAt(40, -140) + 40, z: -140 }')), // over downtown
  cityport: SURFACE('city', 0, FACE('{ x: -330, y: sw.sim.terrain.surfaceAt(-330, 1330) + 120, z: 1330 }', '{ x: -534, y: sw.sim.terrain.surfaceAt(-534, 1532) + 20, z: 1532 }')), // at its spaceport
  cityday: `${SURFACE('city', 60)} chord('KeyL'); sw.advance(1 / 60);`, // the next palette: by day (the city scenes' own is a night one)
  dome: SURFACE('city', 0, `{ const d = sw.sim.domes[0]; ${FACE('{ x: d.center.x, y: d.center.y + d.radius * 0.2, z: d.center.z }', '{ x: d.center.x + 400, y: d.center.y + d.radius * 0.2, z: d.center.z }')} }`), // a shield dome round the view
  alien: SURFACE('alien', 60),
  nest: SURFACE('alien', 0, `{ // the Bloom's rooted creatures, more than stand about any one nest, all in view
    const s = sw.sim, f = s.player.flight, h = (x, z) => s.terrain.surfaceAt(x, z);
    for (const e of s.enemies) e.alive = false;
    s.invincible = true;
    for (let i = 0; i < 4; i++) { s.spawnGround('spitter', i * 34 - 51, -90, 5 + i, { objective: false }); s.spawnGround('hive', i * 50 - 75, -210, 977 * (i + 1), { objective: false }); }
    for (let i = 0; i < 3; i++) s.spawnGround('eggsac', i * 50 - 50, -145, 5 + i, { objective: false });
    sw.advance(1 / 60);
    for (let i = 0; i < 90; i++) { f.position.set(0, h(0, -150) + 75, -20); f.velocity.set(0, 0, -1); f.quaternion.setFromAxisAngle(new f.position.constructor(1, 0, 0), -0.4); sw.aim.reset(f.quaternion); sw.advance(1 / 60); }
  }`),
  wall: SURFACE('ice', 0, `{ // four flak batteries and four pop-up guns at their dearest, two walls' rings before you (flak guns where a build has neither)
    const s = sw.sim, f = s.player.flight, V = f.position.constructor, put = (role, x, z) => { try { return s.spawnGround(role, x, z, 7, { objective: false }); } catch { return s.spawnGround('flak', x, z, 7, { objective: false }); } };
    for (const e of s.enemies) e.alive = false;
    for (let i = 0; i < 4; i++) { put('flakbattery', i * 50 - 75, -200); put('popup', i * 50 - 75, -140); }
    for (let k = 0; k < 600 && !(s.enemies.filter((e) => e.alive && e.ai.charge > 0.5 && e.ai.laid).length > 1); k++) { f.position.set(0, s.terrain.surfaceAt(0, 0) + 70, 0); f.velocity.set(0, 0, -40); sw.advance(1 / 60); }
    f.quaternion.identity();
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }`),
  crew: SURFACE('ice', 0, `{ // four rocket carriers in the midst of a volley and four repair rigs before you (missile batteries and radars where a build has neither)
    const s = sw.sim, f = s.player.flight, put = (role, kin, x, z) => { try { return s.spawnGround(role, x, z, 7, { objective: false }); } catch { return s.spawnGround(kin, x, z, 7, { objective: false }); } };
    for (const e of s.enemies) e.alive = false;
    for (let i = 0; i < 4; i++) { put('rocketcarrier', 'battery', i * 50 - 75, -200); put('repairrig', 'radar', i * 50 - 75, -140); }
    let shots = 0;
    for (let k = 0; k < 900 && shots < 16; k++) { shots = 0; s.ordnance.forEachActive(() => shots++); f.position.set(0, s.terrain.surfaceAt(0, 0) + 70, 0); f.velocity.set(0, 0, -40); sw.advance(1 / 60); }
    f.quaternion.identity();
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }`),
  grazers: SURFACE('ice', 0, `{ // two pairs of grazers low before you, you close in their dust (four strafers where a build has none)
    const s = sw.sim, f = s.player.flight, four = [], put = (role) => { try { return s.spawnGroup(role); } catch { return []; } };
    for (const e of s.enemies) e.alive = false;
    for (const role of ['grazer', 'strafer']) for (let i = 0; i < 40 && four.length < 4; i++) four.push(...put(role));
    let way = null;
    for (let k = 0; k < 200; k++) {
      const a = four[0].flight;
      way = a.velocity.clone().setY(0).normalize();
      if (k === 160) four.forEach((e, i) => { e.flight.position.set(a.position.x - way.z * 14 * i, 0, a.position.z + way.x * 14 * i); e.flight.position.y = s.terrain.surfaceAt(e.flight.position.x, e.flight.position.z) + 18; e.flight.velocity.copy(a.velocity); e.flight.quaternion.copy(a.quaternion); });
      for (const e of four) e.ai.timer = Math.max(e.ai.timer, 2);
      f.position.copy(a.position).addScaledVector(way, -45);
      f.position.y = Math.max(a.position.y + 12, s.terrain.surfaceAt(f.position.x, f.position.z) + 14);
      f.velocity.copy(a.velocity);
      f.quaternion.setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(f.position, a.position, f.position.clone().set(0, 1, 0)));
      sw.aim.reset(f.quaternion);
      sw.advance(1 / 60);
    }
  }`),
  warden: SURFACE('ice', 0, `{ // a warden up before you, you in its dust, its lamps lit (a gunboat where a build has none)
    const s = sw.sim, f = s.player.flight, at = f.position.clone().set(120, 0, 60);
    for (const e of s.enemies) e.alive = false;
    at.y = s.terrain.surfaceAt(at.x, at.z) + 24;
    let e = null;
    for (const role of ['warden', 'gunboat']) if (!e) try { e = s.spawnEnemy(role, at.clone()); } catch { e = null; }
    for (let k = 0; k < 400 && !(k > 240 && !(e.ai.mode === 'rest')); k++) {
      f.position.copy(e.flight.position).add(at.clone().set(-38, 9, 12));
      f.position.y = Math.max(f.position.y, s.terrain.surfaceAt(f.position.x, f.position.z) + 12);
      f.velocity.set(0, 0, 0);
      f.quaternion.setFromRotationMatrix(new sw.gfx.camera.matrix.constructor().lookAt(f.position, e.flight.position, at.clone().set(0, 1, 0)));
      sw.aim.reset(f.quaternion);
      sw.advance(1 / 60);
    }
  }`),
  airfield: FIELD(), // a planet's airfield close to, its lamps and sheds lit, one running down its strip…
  airfieldgoes: FIELD(1.5), // …its blasts one over another…
  airfieldburns: FIELD(8), // …and what is left of it burning
  cloudout: SMOKED(24), // a smoke gun's cloud filling the view from outside it…
  cloudin: SMOKED(0), // …from its middle…
  cloudless: SMOKED(24, false), // …and the first view without it
  site: SURFACE('rocky', 0, AT_SITE),
  convoy: `
    for (let n = 1; !(sw.sim.convoy && sw.sim.terrain.plan.biome === 'ice'); n++) { // the first of ice's convoys, from over the end of its column
      if (n > 40 || !sw.jumpToSector(9, { twist: null, battle: null, capital: null, sectorSeed: n * 7919 })) throw new Error('no convoy');
      for (let i = 0; i < 8 && !(sw.sim.convoy && sw.sim.terrain.plan.biome === 'ice'); i++) key('KeyL');
    }
    sw.sim.invincible = true; sw.advance(3);
    {
      const e = sw.sim.convoy.ships.at(-1), p = e.flight.position.clone(), v = e.flight.velocity.clone().setY(0).normalize();
      ${FACE('{ x: p.x - v.x * 90, y: p.y + 60, z: p.z - v.z * 90 }', '{ x: p.x + v.x * 30, y: p.y, z: p.z + v.z * 30 }')}
    }`,
  homeground: `sw.progress.side = 'bloom'; sw.run.side = 'bloom';
    if (!sw.jumpToSector(9, { planet: true, twist: null, battle: null, capital: null, territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 0 }, sectorSeed: ${seedFor('belt', 4242)} })) throw new Error('jumpToSector refused');
    for (let i = 0; i < 2 && !sw.sim.landing; i++) key('KeyL');
    if (!sw.sim.landing) throw new Error('no landing force');
    sw.sim.invincible = true;
    { // a Bloom pilot's own ground with every landing down and unanswered: its burners' fires over most of the view
      const s = sw.sim, f = s.player.flight;
      for (let t = 0; t < 110; t++) { f.position.set(0, s.terrain.surfaceAt(0, 0) + 600, 900); f.velocity.set(0, 0, 0); for (const e of s.enemies) if (e.nest) e.dmg.hull = e.dmg.hullMax; sw.advance(1); }
      const b = s.enemies.find((e) => e.alive && e.role === 'burner');
      if (!b) throw new Error('no burner stands');
      const p = b.flight.position;
      ${FACE('{ x: p.x + 190, y: s.terrain.surfaceAt(p.x + 190, p.z + 190) + 130, z: p.z + 190 }', '{ x: p.x, y: p.y, z: p.z }')}
    }`,
  base: `sw.showBase('full', 'strip');`, // your base with everything built, from its strip…
  basewall: `sw.showBase('full', 'wall');`, // …and from over its wall…
  basecity: `sw.showBase('full', 'cityfar');`, // …and as far out as View city goes…
  basespace: `sw.showBase('full', 'strip'); document.querySelector('.dock-launch').click(); sw.loop.setPaused(true); // the space over the base as a take-off comes out of the clouds, its planet below
    for (let i = 0; i < 240 && sw.takeoff?.phase !== 'space'; i++) sw.advance(0.5);
    if (sw.takeoff?.phase !== 'space') throw new Error('never came to space');
    sw.advance(4);`,
  basebloom: SWARMED('{ x: 1.25 * p.x, y: p.y + 30, z: 1.25 * p.z }', '{ x: 0.9 * p.x, y: p.y, z: 0.9 * p.z }'), // the Bloom's raid, a pack close before you
  // The attack fought over your base (sim/basespace.js), its cruiser about to fire and nine things broken: from where a pilot is, all of them before you; and low over the island, its land, cloud and smoke filling the view.
  ...Object.fromEntries([['overcairn', '{ x: 0, y: 60, z: 0 }', 0.55], ['overcairnlow', '{ x: -62, y: -110, z: -68 }', 1]].map(([name, at, down]) => [name, `if (!sw.attackBase('full', 'compact', 'assault', null, 'space')) throw new Error('no attack');
    { const { sim } = sw, f = sim.player.flight, fight = sim.baseFight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor; sim.invincible = true;
      for (let i = 0; i < 9000 && !(fight.cruiser?.volley && fight.cruiser.wait < 2); i++) { const c = fight.cruiser; for (const p of c ? [c, ...c.parts] : []) p.dmg.hull = p.dmg.hullMax; f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      if (!fight.cruiser?.volley) throw new Error('no shot');
      while (fight.broken.length < 9) fight.broken.push(fight.broken[0] ?? 'wall1');
      const at = new V().copy(${at}), to = fight.town.flight.position.clone(); to.lerp(fight.cruiser.flight.position, ${1 - down});
      f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`])),
  // A great satellite of the Hegemony's over the planet you attack (sim/rivalsat.js), filling the view, its wave about it.
  rivalsat: `if (!sw.jumpToSector(12, { territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, planet: true, spaceWaves: 2, boss: null, capital: null, battle: null, sectorSeed: 4245 })) throw new Error('no sector');
    { const { sim } = sw, c = sim.rivalSat, f = sim.player.flight, M = sw.gfx.camera.matrix.constructor, V = f.position.constructor; if (!c) throw new Error('no satellite'); sim.invincible = true; sw.advance(16);
      f.position.copy(new V(-130, 90, -300).applyQuaternion(c.flight.quaternion).add(c.flight.position)); f.velocity.set(0, 0, 0); f.throttle = 0; sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, c.flight.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  // The Bloom's great one filling the view; then a planet's ground with a satellite over it (sim/satbelow.js), looking up at that and its marker down, and the same place without; and so in a battle on the ground.
  bloomsat: `if (!sw.jumpToSector(12, { territory: { kind: 'rival', sides: ['bloom'] }, mix: { kind: 'solo', wing: 0 }, planet: true, spaceWaves: 2, boss: null, capital: null, battle: null, sectorSeed: 4245 })) throw new Error('no sector');
    { const { sim } = sw, c = sim.rivalSat, f = sim.player.flight, M = sw.gfx.camera.matrix.constructor, V = f.position.constructor; if (!c) throw new Error('no satellite'); sim.invincible = true; sw.advance(16);
      f.position.copy(new V(-130, 90, -300).applyQuaternion(c.flight.quaternion).add(c.flight.position)); f.velocity.set(0, 0, 0); f.throttle = 0; sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, c.flight.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  ...Object.fromEntries([['satbelow', true, false], ['satbelownone', false, false], ['warbelow', true, true], ['warbelownone', false, true]].map(([name, there, war]) => [name, `{ const carry = { shield: 60, boost: 100, combo: 1, comboTimer: 0, flawless: true, novaArmed: false, overcharge: null, scan: null, secondaries: [], modules: []${there ? ", satellite: { design: 'ironstar3', state: 'whole' }" : ''} };
    if (!sw.jumpToSector(12, { territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, planet: true, leg: 'surface', spaceWaves: 2, boss: null, twist: null, capital: null, battle: null, sectorSeed: 9, carry${war ? ", front: { theirs: 'hegemony', role: 'push' }" : ''} })) throw new Error('no sector');
    const { sim } = sw, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = ${war ? '(() => { const { at } = sim.groundFight.field, x = at.x(330, -30), z = at.z(330, -30); return new V(x, sim.terrain.surfaceAt(x, z) + 60, z); })()' : 'f.position.clone()'}; if (Boolean(sim.satBelow) !== ${there}) throw new Error('satellite'); sim.invincible = true;
    for (let i = 0; i < 37 * 60; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
    const back = at.clone().add(new V(90, 10, 90)), look = at.clone(); f.position.copy(back); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(back, look, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) { f.position.copy(back); f.velocity.set(0, 0, 0); sw.advance(1 / 60); } }`])),
  // …and a siege of it as the most of them are up: raiders, two dropships, the cruiser and your base's ships, all before you.
  overcairnfull: `if (!sw.attackBase('full', 'hegemony', 'siege', null, 'space')) throw new Error('no attack');
    { const { sim } = sw, f = sim.player.flight, fight = sim.baseFight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = fight.way.clone().multiplyScalar(-420).add(new V(0, 120, 0)); sim.invincible = true;
      const full = () => fight.cruiser?.alive && fight.fliers.length >= 6 && fight.landings.filter((k) => k.ship.alive && k.gone > 500).length >= 2;
      for (let i = 0; i < 6000 && !full(); i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, fight.way.clone().multiplyScalar(500), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  // …and the Bloom's siege there: its Crescent near and before you, pods in its seats and on their way, its raiders, your base's ships and a satellite at IV.
  overcairnbloom: `sw.satellite(4); if (!sw.attackBase('full', 'bloom', 'siege', null, 'space')) throw new Error('no attack');
    { const { sim } = sw, f = sim.player.flight, fight = sim.baseFight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = new V(); sim.invincible = true;
      const full = () => fight.cruiser?.alive && !(fight.cruiser.arrival > 0) && fight.fliers.length >= 4 && fight.landings.filter((k) => k.ship.alive).length >= 8 && fight.landings.some((k) => k.phase === 'crosses' && k.ship.alive);
      for (let i = 0; i < 8000 && !full(); i++) { const c = fight.cruiser?.flight; f.position.copy(c ? at.set(-120, 90, -430).applyQuaternion(c.quaternion).add(c.position) : at.set(0, 900, 0)); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      if (!full()) throw new Error('it never fills');
      f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, fight.cruiser.flight.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  // …and the Bloom's siege on Cairn's ground: its Crescent far in the sky, pods coming down from it, its soldiers and raiders over the town; the same look with neither, but for the soldiers; and the ship broken above, 8 s ago, its pieces falling.
  bulwark: BULWARK_NEAR,
  diggers: DIGGERS(true), diggersundrawn: DIGGERS(false), // two diggers drilling and the ground they broke, and the same moment without what is drawn of them
  bloomcrowd: BLOOM_CROWD, // …and all the siege has out at once
  ...Object.fromEntries([['undercrescent', true], ['undercrescentnone', false], ['undercrescentfalls', true, 8]].map(([name, there, broken]) => [name, `if (!sw.attackBase('full', 'bloom', 'siege', null, 'ground')) throw new Error('no attack');
    { const { sim } = sw, f = sim.player.flight, fight = sim.baseFight, ship = fight.overhead, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = new V(), away = () => { f.position.set(0, 900, 0); f.velocity.set(0, 0, 0); }; sim.invincible = true;
      const full = () => ship.here && fight.vehicles.length >= 6 && fight.landings.some((k) => k.seat !== undefined && k.phase === 'far' && k.t > 3);
      for (let i = 0; i < 9000 && !full(); i++) { away(); for (const e of sim.enemies) if (!e.friendly) e.dmg.hull = e.dmg.hullMax = 1e9; sw.advance(1 / 60); }
      if (!full()) throw new Error('it never fills: ' + [fight.vehicles.length, ship.here, sim.time, fight.landings.map((k) => k.phase)].join(' '));
      at.copy(ship.place).setY(0).normalize().multiplyScalar(-420).setY(230); f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, ship.place.clone().setY(ship.place.y * 0.5), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion);
      ${there ? '' : 'sw.gfx.scene.getObjectByName("crescent above").removeFromParent();'}${broken ? `Object.defineProperty(ship, 'broken', { get: () => ${broken} });` : ''}
      for (let i = 0; i < 6; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); } }`])),
  // …and that siege with your satellite at IV there: it near and before you, its guns firing, its shield just struck (sim/satellite.js).
  satfightspace: `sw.satellite(4); if (!sw.attackBase('full', 'hegemony', 'siege', null, 'space')) throw new Error('no attack');
    { const { sim } = sw, f = sim.player.flight, fight = sim.baseFight, { sat } = fight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, c = sat.body.flight, at = new V(-210, 90, -330).applyQuaternion(c.quaternion).add(c.position); sim.invincible = true;
      const full = () => fight.cruiser?.alive && fight.fliers.length >= 6 && sat.guns.some((g) => g.kick > 0.5);
      for (let i = 0; i < 6000 && !full(); i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, c.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sat.strike('bombard'); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  // …and the siege that is fought on the ground as well, once you have climbed to it out of the clouds: what is above of it, as the most of them are up.
  overcairnboth: `if (!sw.attackBase('full', 'hegemony', 'siege', null, 'both')) throw new Error('no attack'); sw.sim.invincible = true;
    for (let i = 0; i < 3600 && sw.sim.time < 60; i++) { sw.sim.player.flight.position.set(0, 840, 0); sw.sim.player.flight.velocity.set(0, 0, 0); sw.advance(1 / 60); }
    for (let i = 0; i < 1200 && !sw.sim.baseFight.inSpace; i++) { const f = sw.sim.player.flight; f.position.y = Math.max(f.position.y, sw.sim.terrain.ceiling - 60); f.velocity.set(0, 150, 0); sw.advance(1 / 60); }
    if (!sw.sim.baseFight.inSpace) throw new Error('never above');
    { const { sim } = sw, f = sim.player.flight, fight = sim.baseFight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = fight.way.clone().multiplyScalar(-420).add(new V(0, 120, 0)); sim.invincible = true;
      const full = () => fight.cruiser?.alive && fight.fliers.length >= 4 && fight.landings.some((k) => k.ship.alive && k.gone > 500);
      for (let i = 0; i < 6000 && !full(); i++) { const c = fight.cruiser; for (const p of c ? [c, ...c.parts] : []) p.dmg.hull = p.dmg.hullMax; f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      if (!full()) throw new Error('never so many');
      f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, fight.way.clone().multiplyScalar(500), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  // …its satellite: from the strip, up past the tower, without one and at IV; the whole attack with it at IV, on the ground and in space, there straight before you.
  basesky: `sw.showBase('full', 'sky');`, basesat: `sw.satellite(4); sw.showBase('full', 'sky'); sw.satellite(0);`,
  satfight: `sw.satellite(4); ${ATTACKED('{ x: -120, y: 240, z: 372 }', '{ x: 110, y: 430, z: -300 }')} sw.satellite(0);`,
  // …and it breaking there, seen from the ground: the flash gone, its five pieces coming down.
  satfalls: `sw.satellite(4); ${ATTACKED('{ x: -120, y: 240, z: 372 }', '{ x: 110, y: 430, z: -300 }')}
    { const { sat } = sw.sim.baseFight; for (let i = 0; i < 9 && sat.whole; i++) sat.strike('bombard'); if (sat.whole) throw new Error('it never broke'); for (let i = 0; i < 90; i++) sw.advance(1 / 60); } sw.satellite(0);`,
  skyfight: ATTACKED('{ x: -120, y: 240, z: 372 }', '{ x: 110, y: 430, z: -300 }'),
  ...Object.fromEntries([['satspace', true], ['nosatspace', false]].map(([name, seen]) => [name, `sw.satellite(4); if (!sw.attackBase('full', 'hegemony', 'siege', null, 'space')) throw new Error('no attack'); sw.satellite(0);
    { const { sim } = sw, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = sim.baseFight.way.clone().multiplyScalar(-420).add(new V(0, 60, 0)), { object } = sw.view.satellite; sim.invincible = true;
      for (let i = 0; i < 1800; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      object.visible = ${seen}; sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, object.position, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`])),
  basestreet: `sw.showBase('full', 'low');`, // …low among its buildings…
  basedrop: `sw.showBase('full', 'drop');`, // …and from out over the drop, as it is flown over
  basemending: `sw.showBase('mending', 'wall');`, // …and hurt, what its yard is on in scaffolding
  ...Object.fromEntries([['basefight', '{ x: 330, y: 300, z: 420 }', '{ x: 90, y: 225, z: 20 }'], ['basefightover', '{ x: -40, y: 420, z: 360 }', '{ x: 120, y: 200, z: -80 }'], ['basefightabove', '{ x: m().x - 0.12 * c.x, y: m().y + 40, z: m().z - 0.12 * c.z }', '{ x: 0.2 * c.x, y: 330, z: 0.2 * c.z }', 'both'], ['basestalker', '{ x: w.x + 45, y: w.y + 25, z: w.z + 45 }', 'w']].map(([name, eye, at, kind]) => [name, ATTACKED(eye, at, 'full', kind)])), // attacked with everything built, all of it firing; their cruiser over it, its gun full of light and its marker lit; and a stalker from near by
  basedropship: COMES_DOWN,
  // Two armies over a strip of desert half a minute on (sim/groundwar.js), from 150 and from 60 up, and at ground's height among them; and `groundair`, with every ship that may fly over it up and before you (sim/warair.js) and five going down burning; that again on the other grounds, `groundlava`, `groundice` and `groundrocky`.
  ...Object.fromEntries([['groundwar', 330, -30, 150, 640], ['groundwarlow', 440, 40, 60, 640], ['groundwarin', 520, -40, 22, 680], ['groundair', 330, -30, 150, 640, true], ['groundairlow', 440, 40, 60, 640, true], ...['lava', 'ice', 'rocky'].flatMap((biome) => [[`ground${biome}`, 330, -30, 150, 640, true, biome], [`ground${biome}low`, 440, 40, 60, 640, true, biome]])].map(([name, u, v, up, to, full, biome = 'desert']) => [name, `${SPACE('belt', 5)} sw.groundWar('push', 8, true, '${biome}'); sw.sim.invincible = true; sw.advance(22); for (let i = 0; i < 360; i++) sw.advance(1 / 60); // (the last seconds drawn as they go: the war round the armies, its shells and its dust, is there only once it has been drawn that long)
    { const { sim } = sw, { at } = sim.groundFight.field, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, on = (u, v, up) => new V(at.x(u, v), sim.terrain.surfaceAt(at.x(u, v), at.z(u, v)) + up, at.z(u, v));
      f.position.copy(on(${u}, ${v}, ${up})); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, on(${to}, 0, 0), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); }`])),
  // A wall of light from before it, so near that it fills the view (render/walls.js), the fight seen through it.
  groundwall: `${SPACE('belt', 5)} sw.groundWar('push', 8); sw.sim.invincible = true; sw.advance(12);
    { const { sim } = sw, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor; let w = null;
      for (let i = 0; i < 6000 && !(w = sim.walls.find((o) => o.up && o.strain < 60)); i++) sw.advance(1 / 60);
      w.strain = 0; for (let i = 0; i < 60; i++) sw.advance(1 / 60); // (it opens in half a second)
      const s = w.sheet, at = new V(s.x, s.y + 14, s.z); f.position.set(s.x + 62 * s.nx, s.y + 24, s.z + 62 * s.nz); f.velocity.set(0, 0, 0);
      sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, at, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); }`,
  // The wall of light of an attack on your base, its fight going on: from before it, so near that it fills the view, and the same with the wall taken away.
  ...Object.fromEntries([['baseshield', ''], ['baseshieldbare', 'v.wall.up = false; v.wall.down = 1e9; sw.advance(0.5);']].map(([name, then]) => [name, `if (!sw.jumpToSector(16, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('full', null, 'siege')) throw new Error('no attack'); sw.sim.invincible = true;
    { const s = sw.sim, f = s.player.flight, fight = s.baseFight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, on = () => fight.vehicles.find((v) => v.wall?.up && v.next > 14); let v = null;
      for (let t = 0; t < 1600 && !((v = on()) && fight.fliers.length >= 5); t++) { f.position.set(-60, 460, 500); f.velocity.set(0, 0, 0); sw.advance(0.25);
        for (const e of [...fight.fliers, ...fight.vehicles.filter((o) => on() || o.lead || o.wall || o.next < 40).map((o) => o.ship), ...fight.guns.guns.map((g) => g.ship), fight.stands.tower]) if (e.alive) { e.dmg.hull = e.dmg.hullMax; e.dmg.shield = e.dmg.shieldMax; }
        for (const o of fight.vehicles) if (o.wall) o.wall.strain = 0; else if (!o.lead && o.next > 40 && !on()) o.ship.alive = false; }
      if (!v) throw new Error('no wall of light came: ' + fight.vehicles.map((o) => o.kind));
      sw.advance(0.5); ${then}
      const { sheet } = v.wall, at = new V(sheet.x, sheet.y + 14, sheet.z); f.position.set(sheet.x + 62 * sheet.nx, sheet.y + 24, sheet.z + 62 * sheet.nz); f.velocity.set(0, 0, 0);
      sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, at, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); }`])),
  // A great rocket leaving in its steam, near by, as an arc gun strikes beyond it (render/heavyfire.js).
  groundheavy: `${SPACE('belt', 8)} sw.groundWar('push', 8); sw.sim.invincible = true; sw.advance(12);
    { const { sim } = sw, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, all = () => sim.groundFight.armies.flatMap((a) => a.driven.list).filter((v) => v.ship.alive); let g = null, a = null;
      for (let i = 0; i < 18000 && !(g && a); i++) { sw.advance(1 / 60); g = all().find((v) => v.kind === 'greatrockets' && (v.salvo.mode === 'fire' || (v.salvo.mode === 'stow' && v.salvo.up > 0.6))); a = all().find((v) => v.kind === 'arcgun' && v.lit > 0 && v.lit < 0.03); }
      if (!g || !a) throw new Error('no launch and stroke at once');
      const p = g.ship.flight.position, q = a.ship.flight.position, off = p.clone().sub(q).setY(0).normalize(); f.position.copy(p).addScaledVector(off, 60).add(new V(0, 26, 0)); f.velocity.set(0, 0, 0);
      sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(f.position, p.clone().lerp(q, 0.3).add(new V(0, 14, 0)), new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); for (let i = 0; i < 6; i++) sw.advance(1 / 60); }`,
  // A great walker behind their tanks, its mark on your army (sim/warwalker.js), from over your own front, and the same battle without one; and from its knees.
  ...Object.fromEntries([['groundwalker', "'siege'", -300, 0.35, 120, 0], ['groundwalkerless', 'false', -300, 0.35, 120, 0], ['groundwalkergantry', "'gantry'", -300, 0.35, 120, 0], ['groundwalkerknees', "'siege'", 330, 1.12, 48, 1]].map(([name, shape, back, over, up, knees]) => [name, `${SPACE('belt', 8)} sw.groundWar('push', 8, ${shape}); sw.sim.invincible = true; sw.advance(101);
    { const { sim } = sw, g = sim.groundFight, w = sim.walker, { at, side } = g.field, front = () => (g.armies[0].fore + 1200 - g.armies[1].fore) / 2, F = front();
      if (w) { const k = w.beat.places.findIndex((q) => at.u(q.x, q.z) < F + 240), { x, z } = w.beat.places[k]; w.along = k * 30; w.gait.pos[0] = x; w.gait.pos[2] = z; }
      const f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, on = (u, v, h) => { const x = at.x(u, v), z = at.z(u, v); return new V(x, sim.terrain.surfaceAt(x, z) + h, z); }, to = on(F + (${knees} ? 0 : 240), 400 * side * (${knees} ? 0.4 : 0.6), 60), here = on(F + ${back}, 400 * side * ${over}, ${up});
      for (let i = 0; i < 900 && (i < 360 || (w && !${knees} && !(w.army.shot?.phase === 'lays' && w.army.shot.t > 1))); i++) { f.position.copy(here); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(here, to, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } }`])),
  // Their command crawler and its guard from as near as one flies, its wall up, and the same in its smoke, two clouds that fill the view (sim/warcrawler.js).
  ...Object.fromEntries([['groundcrawler', 1, 95], ['groundcrawlersmoke', 0.49, 80]].map(([name, left, far]) => [name, `${SPACE('belt', 8)} sw.groundWar('push', 8); sw.sim.invincible = true; sw.advance(16);
    { const { sim } = sw, c = sim.groundFight.crawlers[1], p = c.ship.flight.position, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, at = new V(-${far} * 0.8 * Math.sign(c.site.v), 0, -${far} * 0.6).applyQuaternion(c.ship.flight.quaternion).add(p); at.y = Math.max(p.y, sim.terrain.surfaceAt(at.x, at.z)) + 34;
      const stay = (s) => { for (let i = 0; i < s * 60; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.aim.quaternion.setFromRotationMatrix(new M().lookAt(at, p, new V(0, 1, 0))); f.quaternion.copy(sw.aim.quaternion); sw.advance(1 / 60); } };
      stay(4); if (!sim.walls.some((w) => w.up)) throw new Error('no wall up'); c.ship.dmg.hull = ${left} * c.ship.dmg.hullMax; stay(2); }`])),
  // The same with the trade port at V, its cranes, carts and ships: beside `basecity`, `basedrop` and `basefight`, what it costs.
  garage: `sw.showBase('fullgarage', 'garage');`, garagelift: `sw.showBase('fullgarage', 'garagelift');`, garagecity: `sw.showBase('fullgarage', 'cityfar');`, garagebare: `sw.showBase('full', 'garage');`, // the Garage, six vehicles in it (garagebare: the same view of a base without)
  // …and all six driving out, over the city and from over the gate: with --passes, as play goes on while each frame is drawn (their shadows drawn anew).
  ...Object.fromEntries([['garagedrive', 'cityfar'], ['garagedrivenear', 'garagegate']].map(([name, from]) => [name, `sw.showBase('fullgarage', '${from}'); { const { view, sim } = sw, on = (s) => view.frame(s, 1, sim.player.flight.quaternion); on(1 / 60); sw.garageOut('north-west'); for (let i = 0; i < 120; i++) on(0.1); view.redraw = () => on(1 / 60); }`])),
  portcity: `sw.showBase('fullport', 'cityfar');`, portdrop: `sw.showBase('fullport', 'drop');`, portview: `sw.showBase('fullport', 'port');`, portbare: `sw.showBase('full', 'port');`,
  // …and with the Garage and its six vehicles out there fighting: over all of it as portfight and postfight are, and from close behind one at its post.
  garagefight: ATTACKED('{ x: 330, y: 300, z: 420 }', '{ x: 90, y: 225, z: 20 }', 'fullgarage'),
  garagepost: `${ATTACKED('{ x: 330, y: 300, z: 420 }', '{ x: 90, y: 225, z: 20 }', 'fullgarage')} { const { cars } = sw.sim.baseFight.garage, { pose: p } = cars.find((c) => c.at === 'post') ?? cars[0], n = Math.hypot(p.x, p.z); ${FACE('{ x: p.x * (1 - 60 / n), y: p.y + 34, z: p.z * (1 - 60 / n) }', '{ x: p.x, y: p.y + 6, z: p.z }')} }`,
  portfight: ATTACKED('{ x: 330, y: 300, z: 420 }', '{ x: 90, y: 225, z: 20 }', 'fullport'),
  // The same with four outposts at IV on their hills: beside `portcity` and `portfight`, what they cost; and from over the north one, the town behind it, at peace and in the fight.
  postcity: `sw.showBase('fullposts', 'cityfar');`, postfight: ATTACKED('{ x: 330, y: 300, z: 420 }', '{ x: 90, y: 225, z: 20 }', 'fullposts'),
  ...Object.fromEntries([['postnear', 'fullposts'], ['postbare', 'fullport']].map(([name, how]) => [name, ATTACKED('{ x: 150, y: 235, z: -1275 }', '{ x: 60, y: 180, z: -1000 }', how)])),
  // The city as it reacts (render/base/mood.js): the same two fights with the sirens' beams going round, and View city over a feast at its height.
  ...Object.fromEntries([['basealarm', 'full'], ['portalarm', 'fullport']].map(([name, how]) => [name, `${ATTACKED('{ x: 330, y: 300, z: 420 }', '{ x: 90, y: 225, z: 20 }', how)} { const { dmg } = sw.sim.baseFight.stands.tower; dmg.hull = 0.45 * dmg.hullMax; for (let i = 0; i < 60; i++) sw.advance(1 / 60); }`])),
  portfeast: `sw.showBase('feastport', 'cityfar'); for (let i = 0; i < 120; i++) sw.advance(1 / 60);`,
  warp: `${SPACE('belt', 2)} sw.warpToRoute(); sw.advance(2);`, // last: its keys are the route screen's
};

/** Page code: an empty sector under the sky of `seed`, the stage of warshipstage.js stood in it with the star `bearing` round from its bow. */
export const STAGE = (seed, bearing) => `
  if (!starwake.jumpToSector(${SECTOR}, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seed} })) throw new Error('no sector');
  starwake.sim.invincible = true; warships.stand(${bearing});`;
export const SKIES = { rose: 5290, blue: 6562, dark: seedFor('belt', 4248) };
/** Page code: `put` stood on the stage, its broadside filling much of the view. */
const BROADSIDE = (put) => `${STAGE(SKIES.blue, 1.0)} ${put} warships.hold([230, 40, -60], [0, 0, 0], 20); warships.view({ eye: [250, 60, -110], look: [0, 4, 0], fov: 50 });`;
/** Page code: from near enough that the ship fills the screen. */
const NEAR = `warships.view({ eye: [90, 34, -40], look: [10, 6, -10], fov: 60 });`;
/** Page code: a Dreadnought at its worst, its armour and its bow gone and every wound burning. */
const BARED = "{ const s = warships.put('dreadnought'); for (const f of [...s.design.fittings, ...s.design.scars]) { if (f.kind === 'slab' || f.kind === 'prow') warships.set(f.name, { gone: 1 }); if (f.wound && f.kind !== 'break') s.hurt(f.name); } s.update(9); }";
/** Page code: the Storm Fort on the stage, filling much of the view, `then` done to it (`s`). */
const FORT = (then) => `${STAGE(SKIES.blue, 1.0)} { const s = warships.put('stormfort'); ${then} } warships.hold([330, 150, -430], [0, 0, 0], 20); warships.view({ eye: [280, 120, -370], look: [0, 0, 0], fov: 50 });`;
/** Page code: the Storm Fort as a run would meet it, its round begun at the `what` of phase `phase` with you flying at it, `n` frames ago; seen from `eye`. */
/** The Storm Fort's Thunderhead `seconds` in, you in its cloud. */
const CLOUDED = (seconds) => `${STAGE(SKIES.blue, 1.0)} { warships.boss('stormfort'); const { sim } = starwake, b = sim.boss, f = sim.player.flight, look = [0, 0, 0]; sim.invincible = true; b.ai.wait = Infinity; warships.hold([200, 60, -480], look, 20);
    const at = f.position.clone(); b.phase = 3; for (let i = 0; i < ${seconds} * 60; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); starwake.advance(1 / 60); } warships.view({ eye: [214, 70, -512], look, fov: 62 }); }`;
/** Its chain `seconds` in, on its way from you over five small rocks. */
const CHAINED = (seconds) => `${STAGE(SKIES.blue, 1.0)} { warships.boss('stormfort'); const { sim } = starwake, b = sim.boss, f = sim.player.flight, look = [0, 0, 0]; sim.invincible = true; b.ai.wait = Infinity; warships.hold([150, 40, -420], look, 20);
    const at = f.position.clone(), rocks = [1, 2, 3, 4, 5].map((k) => ({ alive: true, radius: 6, pos: at.clone().add(new warships.THREE.Vector3(-70 * k, 18 * (k % 2), -12 * k)) }));
    b.phase = 2; Object.assign(b.ai, { phase: 2, round: 1, next: 0, wait: 0 });
    for (let i = 0; i < ${seconds} * 60; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sim.obstacleGrid.clear(); for (const r of rocks) sim.obstacleGrid.insert(r, r.pos, r.radius); starwake.advance(1 / 60); if (i === 2) b.ai.wait = Infinity; }
    warships.view({ eye: [60, 130, -690], look: [0, 30, -400], fov: 62 }); }`;
const STORMED = (what, phase, n, eye) => `${STAGE(SKIES.blue, 1.0)} { warships.boss('stormfort'); const { sim } = starwake, b = sim.boss, f = sim.player.flight, look = [0, 0, 0]; sim.invincible = true; b.ai.wait = Infinity; warships.hold([150, 40, -420], look, 20);
    const at = f.position.clone(), way = b.flight.position.clone().sub(at).setLength(20), fly = (k) => { for (let i = 0; i < k; i++) { f.position.copy(at); f.velocity.copy(way); starwake.advance(1 / 60); } };
    b.phase = ${phase}; Object.assign(b.ai, { phase: ${phase}, round: ${phase - 1}, next: ${what}, wait: 0 }); fly(1); b.ai.wait = Infinity; fly(${n}); warships.view({ eye: ${eye}, look, fov: 62 }); }`;
/** Page code: the Organ met on the stage, `then` done to it (`b`). */
const BARGE = (then, eye) => `${STAGE(SKIES.blue, 1.0)} { warships.boss('barge'); const b = starwake.sim.boss, me = [120, 90, -640], look = [0, 0, 0]; starwake.sim.invincible = true; b.ai.grip.wait = 1e9; ${then} warships.hold(me, look, 5); warships.view({ eye: ${eye}, look, fov: 50 }); }`;
const ORGAN = (then) => `${STAGE(SKIES.blue, 1.0)} { warships.boss('organ'); const b = starwake.sim.boss; starwake.sim.invincible = true; ${then} } warships.hold([200, 120, -560], [0, 0, 0], 40); warships.view({ eye: [380, 170, -500], look: [0, 0, 0], fov: 50 });`;
/** Page code: the Ghost met on the stage flying past in `mind`, filling the view from `eye`. */
const GHOST = (mind, eye) => `${STAGE(SKIES.blue, 1.0)} warships.ghost(() => (${mind}), (t) => ({ at: [0, 0, -60 * t], turn: [0.1, 0.3, 0.5] }), 1.6, [44, 20, 40], [0, 0, 0]); warships.view({ eye: ${eye}, look: [0, 0, 0], fov: 62 });`;
/** The scenes of stagePage: a warship no run meets yet, whole, open and hurt, beside the Dreadnought a run does, whole and at its worst, and the same view of nothing. */
export const STAGED = {
  nothing: BROADSIDE(''),
  dreadnought: BROADSIDE("warships.boss('dreadnought');"),
  dreadnoughtnear: `${BROADSIDE("warships.boss('dreadnought');")} ${NEAR}`,
  dreadnoughthurt: BROADSIDE(BARED),
  dreadnoughthurtnear: `${BROADSIDE(BARED)} ${NEAR}`,
  carrier: BROADSIDE("warships.boss('carrier');"),
  carriernear: `${BROADSIDE("warships.boss('carrier');")} ${NEAR}`,
  carrierhurtnear: `${BROADSIDE("{ const s = warships.put('carrier'); for (const f of [...s.design.fittings, ...s.design.scars]) if (f.wound && f.kind !== 'break') s.hurt(f.name); warships.set('foredeck', { gone: 1 }); s.update(9); }")} ${NEAR}`,
  ironmaw: BROADSIDE("warships.boss('ironmaw');"), // the Ironmaw, a great ship of the kit's, worn (render/worn.js)…
  ironmawnear: `${BROADSIDE("warships.boss('ironmaw');")} ${NEAR}`, // …and filling the view
  ovarchnear: `${BROADSIDE("warships.boss('ovarch');")} ${NEAR}`, // the Ovarch as a run meets it, filling the screen
  prismnear: `${BROADSIDE("warships.boss('prism');")} ${NEAR}`, // and the Prism, locked
  arsenal: BROADSIDE("warships.put('arsenal');"),
  arsenalopen: BROADSIDE("warships.put('arsenal'); warships.set(['frame-1', 'frame-2', 'frame-3', 'hatch-1', 'hatch-2', 'reload'], { open: 1, heat: 1 });"),
  arsenalhurt: BROADSIDE("{ const s = warships.put('arsenal'); for (const f of [...s.design.fittings, ...s.design.scars]) if (f.wound) s.hurt(f.name); s.update(9); }"),
  arsenalnear: `${BROADSIDE("{ const s = warships.put('arsenal'); for (const n of ['frame-1', 'frame-2', 'hatch-2', 'belt', 'stern', 'turret-3']) s.hurt(n); s.update(9); }")} ${NEAR}`, // it fills the screen, burning
  cruisernear: `${STAGE(SKIES.blue, 1.0)} warships.cruiser('bombard'); warships.hold([900, 900, 900], [0, 900, 1900], 30); warships.view({ eye: [120, 45, -90], look: [15, 0, -20], fov: 46 });`, // a cruiser filling the view
  stormfort: FORT(''), // the Storm Fort, twice as wide, from far enough to see it whole…
  stormforthurt: FORT("for (const f of [...s.design.fittings, ...s.design.scars]) if (f.wound && f.kind !== 'break') s.hurt(f.name); s.update(9);"),
  stormfortfight: `${STAGE(SKIES.blue, 1.0)} { // …and as a run would meet it, with two bolts striking, two on their way, two darts in you and its balls in the air
    warships.boss('stormfort'); const { sim } = starwake, b = sim.boss, me = [150, 40, -420], look = [0, 0, 0], V = warships.THREE.Vector3; sim.invincible = true; b.ai.wait = Infinity; warships.hold(me, look, 20);
    const at = sim.player.flight.position, coils = b.parts.filter((p) => p.role === 'stormcoil'), guns = b.parts.filter((p) => p.role === 'speargun');
    coils.slice(0, 4).forEach((part, i) => b.ai.bolts.push({ of: { grow: 0.95, fades: 0.6, width: 9, jet: 4, damage: 17 }, part, who: sim.player, t: i < 2 ? -0.02 : -0.2, hold: 0.7, from: new V(), mark: at.clone().add(new V(30 * i, 10, 60)), to: null, serial: i + 1 }));
    guns.slice(0, 2).forEach((part) => b.ai.spears.push({ part, who: sim.player, mode: 'in', t: 0, on: 1, tell: 0.7, speed: 300, beat: 0.5, pos: at.clone(), vel: new V() }));
    for (let i = 0; i < 4; i++) sim.ordnance.spawn({ kind: 'missile', ball: true, size: 3, pos: at.clone().lerp(b.flight.position, 0.2 + 0.1 * i), vel: new V(0, 0, 78), speed: 78, life: 9, owner: 'enemy', source: b.id });
    warships.hold(me, look, 5); warships.view({ eye: [161, 48, -446], look, fov: 62 }); }`,
  stormfortwall: STORMED(2, 2, 330, '[161, 48, -446]'), // …a wall of its live across your way…
  stormfortsurge: STORMED(1, 2, 280, '[161, 48, -446]'), // …its surge on its way to you…
  stormfortchain: CHAINED(2.4), // …its chain about to run through five small rocks by you…
  stormfortchained: CHAINED(2.6), // …and as it does…
  stormfortcloud: CLOUDED(23.1), // …in its Thunderhead, its wall, bolts and darts going on between the strikes…
  stormfortgreat: CLOUDED(26.1), // …its great strike just before it comes…
  stormfortunder: CLOUDED(33.4), // …and its surge and balls under the cloud…
  stormfortin: `${STAGE(SKIES.blue, 1.0)} { // …you in the lane inside it, under its bubble, an arc on its way and its pulse just gone…
    warships.boss('stormfort'); const { sim } = starwake, b = sim.boss, f = sim.player.flight, at = b.flight.position.clone(); sim.invincible = true; b.ai.wait = Infinity; at.x -= 60; at.y += 30; at.z += 97; b.ai.brews = 8.2;
    for (let i = 0; i < 146; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); if (i === 90) b.ai.arcT = 0; starwake.advance(1 / 60); }
    warships.view({ eye: [-60, 130, -215], look: [20, 20, -60], fov: 65 }); }`,
  stormfortnear: `${FORT('')} warships.view({ eye: [-96, 26, -84], look: [0, 6, 30], fov: 62 });`, // …and from the lane inside it
  barge: BARGE('', '[620, 260, -720]'), // the prison barge, the whole of her…
  bargefight: BARGE('b.ai.grip.wait = 0; for (let n = 0; n < 900 && !b.ai.grip.held; n++) warships.hold(me, look, 1); if (!b.ai.grip.held) throw new Error("not held"); b.ai.scrap.tell = 0.01; warships.hold(me, look, 24);', '[132, 96, -664]'), // …and you in her beam, two banks of scrap on their way, from your seat
  bargerockets: BARGE('me.splice(0, 3, 480, 260, -480); const r = b.ai.rockets; b.phase = 3; b.ai.scrap.wait = b.ai.turnIn.wait = 1e9; r.wait = r.winds = 0; for (let n = 0; n < 1200 && r.screw.mode !== "flies"; n++) warships.hold(me, look, 1); if (r.screw.mode !== "flies") throw new Error("no corkscrew"); warships.hold(me, look, 60);', '[505, 276, -505]'), // …and her corkscrew coming at you
  bargeline: BARGE('me.splice(0, 3, 460, 60, 0); b.phase = 3; const { rockets: r, scrap, turnIn, line, waves, broadside, fuel } = b.ai; scrap.wait = turnIn.wait = r.wait = r.winds = broadside.wait = fuel.wait = 1e9; Object.assign(waves, { kind: "line", wait: 0 }); starwake.sim.obstacleGrid.clear(); const till = (what, done) => { for (let n = 0; n < 1500 && !done(); n++) warships.hold(me, look, 1); if (!done()) throw new Error(what); }; till("no line", () => line.mode === "stands"); broadside.wait = 0; till("no broadside", () => broadside.next > 60);', '[760, 380, -260]'), // …her riot line out and her broadside in the air…
  bargestorm: BARGE('const { rockets: r, scrap, turnIn, waves, broadside, fuel, storm } = b.ai; scrap.wait = turnIn.wait = r.wait = r.winds = broadside.wait = waves.wait = fuel.wait = 1e9; b.phase = 4; b.dmg.hull = 0.2 * b.dmg.hullMax; for (let n = 0; n < 1500 && storm.mode !== "turns"; n++) warships.hold(me, look, 1); if (storm.mode !== "turns") throw new Error("no storm");', '[620, 260, -720]'), // …a block gone and the storm of it round her, seen whole; and from in the middle of it
  bargestormin: BARGE('me.splice(0, 3, 0, 470, -60); const { rockets: r, scrap, turnIn, waves, broadside, fuel, storm } = b.ai; scrap.wait = turnIn.wait = r.wait = r.winds = broadside.wait = waves.wait = fuel.wait = 1e9; b.phase = 4; b.dmg.hull = 0.2 * b.dmg.hullMax; for (let n = 0; n < 1500 && storm.mode !== "turns"; n++) warships.hold(me, look, 1); if (storm.mode !== "turns") throw new Error("no storm");', '[0, 480, -80]'),
  bargefires: BARGE('me.splice(0, 3, 60, 60, 760); b.phase = 3; const { rockets: r, scrap, turnIn, waves, broadside, fuel } = b.ai; scrap.wait = turnIn.wait = r.wait = r.winds = broadside.wait = waves.wait = 1e9; fuel.wait = 0; const burn = () => fuel.out.length === 6 && fuel.out[5].wide >= 39; for (let n = 0; n < 1500 && !burn(); n++) warships.hold(me, look, 1); if (!burn()) throw new Error("no fires");', '[62, 66, 800]'), // …and her fire drums burning all about you
  organ: ORGAN(''), // the Organ as a run would meet it, about as wide on the screen as the Storm Fort above, a jet of its banks firing…
  organhurt: ORGAN('b.dmg.hull = 0.1 * b.dmg.hullMax;'), // …near its end…
  organnear: `${ORGAN('')} warships.view({ eye: [-60, 130, -330], look: [10, 20, 0], fov: 62 });`, // …filling the view…
  organsound: `${ORGAN('')} for (let n = 0; n < 900 && starwake.sim.boss.ai.fronts.length < 14; n++) warships.hold([0, 0, -620], [0, 0, 0], 1); warships.hold([0, 0, -620], [0, 0, 0], 24); warships.view({ eye: [0, 6, -640], look: [0, 0, 0], fov: 70 });`, // …and two chords on their way to you, seen from your seat
  organloud: `${ORGAN('')} for (let n = 0; n < 2400 && starwake.sim.boss.ai.fronts.length < 45; n++) { starwake.sim.boss.ai.wait = Math.min(starwake.sim.boss.ai.wait, 0.1); warships.hold([0, 0, -620], [0, 0, 0], 1); } if (starwake.sim.boss.ai.fronts.length < 45) throw new Error('too few fronts'); warships.view({ eye: [0, 6, -640], look: [0, 0, 0], fov: 70 });`, // …and as many of its fronts in the air as with a wing of four
  organout: `${ORGAN('')} { const { ai } = starwake.sim.boss, on = (n) => warships.hold([0, 0, -620], [0, 0, 0], n); for (let n = 0; n < 1200 && ai.fronts.length < 23; n++) { ai.wait = Math.min(ai.wait, 0.1); on(1); } starwake.sim.boss.phase = 2; on(192); for (let n = 0; n < 200 && !ai.solo?.spot; n++) on(1); if (ai.fronts.length < 21 || !ai.solo) throw new Error('not in the air: ' + ai.fronts.length); } warships.view({ eye: [0, 6, -640], look: [0, 0, 0], fov: 70 });`, // …and its six satellites out, one taking aim, with three chords still in the air…
  organkeel: `${ORGAN('')} { const b = starwake.sim.boss, { ai } = b, { guards } = ai.bay, on = (n) => warships.hold([0, 0, -620], [0, 0, 0], n), until = (most, done) => { for (let n = 0; n < most && !done(); n++) on(1); }; b.phase = 3; b.dmg.hull = 0.45 * b.dmg.hullMax; ai.wait = Infinity; until(600, () => guards.length === 5); guards[0].alive = guards[1].alive = false; until(900, () => guards.length === 8); on(240); for (let n = 0; n < 1200 && ai.fronts.length < 8; n++) { ai.wait = Math.min(ai.wait, 0.1); on(1); } guards.forEach((g, i) => g.flight.position.set((i % 4 - 1.5) * 60, -105 - 45 * (i >> 2), -290 - 25 * (i % 3))); on(2); const up = guards.filter((g) => g.alive && !g.mount).length, sats = b.parts.filter((p) => p.role === 'organsat' && p.alive).length; if (up !== 8 || sats !== 6 || ai.fronts.length < 8) throw new Error('not in the air: ' + [up, sats, ai.fronts.length]); } warships.view({ eye: [170, -150, -540], look: [0, -45, 0], fov: 60 });`, // …its keel open, eight guards flying, six satellites out and eight fronts in the air, seen from under its bow…
  ghost: GHOST("{ mode: 'hunt', t: 3 }", '[34, 16, 26]'), // the Ghost close enough to fill the view, its lines behind it…
  ghostfading: GHOST("{ mode: 'fade', t: 0.55 }", '[34, 16, 26]'), // …its veil halfway down it…
  ghostdark: GHOST("{ mode: 'dark', t: 2, kick: 0.2 }", '[34, 16, 26]'), // …and seen through in the dark
};

/** This checkout's dist/warships.html: the game with the stage of warshipstage.js in it, built afresh. */
export async function stagePage() {
  const { outputFiles: [{ text }] } = await build({ entryPoints: [join(root, 'tests/tools/warshipstage.js')], bundle: true, format: 'esm', minify: true, write: false, target: 'es2022', external: ['three', 'three/addons/*'], logLevel: 'error' });
  const file = join(root, 'dist', 'warships.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => text.replace(/<\/script/gi, '<\\/script')));
  return file;
}

/** This checkout's dist/starwake.html, built afresh if the source is newer. */
export function builtPage() {
  const dist = join(root, 'dist', 'starwake.html');
  if (isStale(dist, [join(root, 'src'), join(root, 'build.mjs'), join(root, 'package.json')])
    && spawnSync(process.execPath, [join(root, 'build.mjs')], { cwd: root, stdio: 'inherit' }).status !== 0) throw new Error('the build failed: nothing measured');
  return dist;
}

/** The game built again into `shots/<name>.html`, its functions with their own names unless `minify`, with esbuild `plugins`; its path. */
export async function otherPage(name, { minify, plugins = [] }) {
  const { build } = await import('esbuild'), { baker } = await import('../../scripts/baker.mjs');
  const { outputFiles: [bundle] } = await build({
    entryPoints: [join(root, 'src', 'main.js')], bundle: true, format: 'esm', minify, write: false, target: 'es2022', external: ['three', 'three/addons/*'], plugins, define: await baker(),
  });
  const file = join(root, 'shots', `${name}.html`);
  mkdirSync(join(root, 'shots'), { recursive: true });
  writeFileSync(file, readFileSync(join(root, 'src', 'index.template.html'), 'utf8').replace('/*BUNDLE*/', () => bundle.text.replace(/<\/script/gi, '<\\/script')));
  return file;
}

/** The build again with every function under its own name, for a profile that can be read; its path. */
export const namedPage = () => otherPage('named', { minify: false });

/** The build again with a dead ship adrift in every space sector picked from a card but a raid's and a battle's; its path. */
export const wreckedPage = () => otherPage('wrecked', {
  minify: true,
  plugins: [{ name: 'wrecks', setup(b) {
    b.onLoad({ filter: /src.sim.run\.js$/ }, ({ path }) => {
      const was = readFileSync(path, 'utf8'), contents = was.replace(/(export function deadShipAt\(run, card[^{]*\{)/, '$1 return !(card.planet || card.capital || card.battle || card.mix?.duel);');
      if (contents === was) throw new Error('no deadShipAt in run.js');
      return { contents };
    });
  } }],
});

/** The build again with every plain space sector picked from a card the rogues' space, which no card deals yet; its path. */
export const roguePage = () => otherPage('rogues', {
  minify: true,
  plugins: [{ name: 'rogues', setup(b) {
    b.onLoad({ filter: /src.sim.world\.js$/ }, ({ path }) => {
      const was = readFileSync(path, 'utf8'), contents = was.replace('STARWAKE_SEED : seed, environment, {', "STARWAKE_SEED : seed, environment ?? (sector?.number > 1 && !sector.planet && !sector.battle && !sector.mix?.story && !sector.mix?.duel ? 'rogue' : null), {").replace('ROLE_STATS[sector?.boss]?.course?.among', 'ROLE_STATS.barge.course.among');
      if (contents === was) throw new Error('no planSector in world.js');
      return { contents };
    });
  } }],
});

/**
 * Page code: three draws its objects' ids from Math.random too, so a build that makes one object more would scatter its
 * dust and sparks elsewhere and its picture could not be compared. The ids get numbers of their own (slowly: not for
 * timing what the page's own code takes).
 */
export const IDS_APART = `(() => {
  const random = Math.random;
  let id = 0;
  Error.stackTraceLimit = 3;
  Math.random = () => (new Error().stack.includes('generateUUID') ? (++id * 0.6180339887) % 1 : random());
})()`;

/** Page code: whichever piece of its kind, calm or fight, is drawn, `name` of src/audio/turns.js comes. */
export function onlyPiece(name) {
  const piece = [...CALM, ...FIGHTS].find((p) => p.name === name);
  if (!piece) throw new Error(`no piece ${name}: ${[...CALM, ...FIGHTS].map((p) => p.name).join(', ')}`);
  return `{ const { fetch } = window; window.fetch = (url, ...o) => fetch(/-${name.split('-').pop()}\\.[^/]*pack/.test(url) ? new URL('music/${piece.file}', document.baseURI) : url, ...o); }`;
}

/** A page of the build in `file` at its title: `o` its `size` and `ratio`, `scripts` run before the page's own, and the `hour` at your base (noon), which stands still unless the day `passes`. */
export async function openPage(browser, file, o) {
  const context = await browser.newContext({ viewport: { width: o.size[0], height: o.size[1] }, deviceScaleFactor: o.ratio, serviceWorkers: 'block' });
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>${readFileSync(file, 'utf8')}</body></html>`;
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'localhost' && url.pathname === '/') return route.fulfill({ body: page, contentType: 'text/html' });
    if (url.hostname === 'localhost' && url.pathname.startsWith('/music/')) return route.fulfill({ path: join(root, url.pathname) }); // the recorded music
    const lib = join(root, 'node_modules', 'three', url.pathname.replace('/npm/three@0.170.0/', ''));
    return url.hostname === 'cdn.jsdelivr.net' && existsSync(lib) ? route.fulfill({ path: lib, contentType: 'text/javascript' }) : route.abort();
  });
  await context.addInitScript(seededRandomSource(SEED));
  await context.addInitScript(holdHour(o.hour ?? 12, o.passes));
  for (const script of o.scripts ?? []) await context.addInitScript(script);
  const tab = await context.newPage();
  tab.on('pageerror', (e) => console.log(`page error: ${e.message}`));
  tab.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) console.log(`console: ${m.text()}`); });
  await tab.goto('http://localhost/');
  await tab.waitForFunction(() => window.starwake?.sim);
  return tab;
}

/** From the title into the dock, flying for the Compact (unless the save has its side). */
export async function toDock(tab) {
  await tab.click('#screen');
  if (await tab.evaluate(() => !document.getElementById('sides').hidden)) await tab.click('#sides button[data-side="compact"]');
  await tab.waitForTimeout(400);
}

/** From the dock into a run, paused as it launches. */
export const launch = (tab) => tab.evaluate(() => {
  document.querySelector('.dock-launch').click();
  starwake.loop.setPaused(true);
  starwake.settleJump?.(); // a build from before the jump had steps (--html before=…) is there already
});

/** A page playing the build in `file`, in a run, paused. */
export async function openGame(browser, file, o) {
  const tab = await openPage(browser, file, o);
  await toDock(tab);
  await launch(tab);
  return tab;
}

/** The tab's run in the scene `code` sets up (one of SCENES), paused. */
export const setScene = (tab, code) => tab.evaluate(`(() => {
  const sw = starwake;
  __shotReseed(${SEED});
  const send = (type, code, more) => window.dispatchEvent(new KeyboardEvent(type, { code, ...more }));
  const key = (code, more) => { for (const type of ['keydown', 'keyup']) send(type, code, more); };
  const chord = (code) => { // marked Shift too, the debug layer of the builds before Tab (--html before=…)
    send('keydown', 'Tab');
    key(code, { shiftKey: true });
    send('keyup', 'Tab');
  };
  if (sw.gfx.quality !== 'high') sw.gfx.setQuality('high');
  if (sw.run.ship === 'starwake') chord('KeyW'); // the last scene's (see STARWAKE)
  ${code}
  sw.loop.setPaused(true);
})()`);
