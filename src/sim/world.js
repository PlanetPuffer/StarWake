// The sandbox simulation: player, enemies, bolts, asteroids and big bodies.
// Pure logic — no DOM, WebGL or audio. The view reads state and drains events.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { planSandbox } from '../gen/scene.js';
import { planShip } from '../gen/shipplan.js';
import { pickPalette } from '../gen/palettes.js';
import { createFlightState, stepFlight, steerTo, forwardOf, rightOf, upOf } from './flight.js';
import { createDamageable, applyDamage, stepDamageable } from './damage.js';
import { createProjectiles } from './projectiles.js';
import { createSpatialGrid, segmentSphereHit } from './collision.js';
import { aiControls, createAiState, leadTarget, ROLE_STATS } from './ai.js';
import { TUNING_DEFAULTS } from './tuning.js';

export const EVENT_TYPES = [
  'shot', 'hit', 'explode', 'spawn', 'despawn', 'asteroidBreak', 'asteroidSpawn',
  'playerHit', 'shieldDown', 'playerDestroyed', 'playerRespawn', 'boundary',
];
export const BOUNDARY_RADIUS = 1600;
export const MAX_ENEMIES = 8;
/** Rock hit points per radius^1.5: the smallest rock breaks in one pulse shot, the largest in about fifty. */
export const ROCK_TOUGHNESS = 1.6;

export const rockHp = (radius) => ROCK_TOUGHNESS * radius ** 1.5;

const MAX_PROJECTILES = 400;
const EXTRA_ASTEROIDS = 200; // the rock list holds at most this many more than the field starts with
const BOLT_RADIUS = 0.6;
const ENEMY_BOLT_LIFE = 2;
const HIT_SCALE = 0.9;      // bolts hit inside 90% of a ship's bounding radius
const COLLIDE_SCALE = 0.8;  // ships bump terrain at 80% of it
const RESTITUTION = 0.4;
const RAMMER_TRIGGER = 6;
const RAMMER_BLAST_RADIUS = 14;
const RAMMER_BLAST_DAMAGE = 40;
const BODY_CONTACT_DPS = 30;
const STAR_HEAT_DPS = 8;
const STAR_HEAT_RANGE = 1.6;
const BOUNDARY_TURN_RATE = 2.5;
const RESPAWN_DELAY = 2;
const SPAWN_MIN = 400, SPAWN_MAX = 600;
const FIRST_CONTACT_RANGE = 350; // a fight's first group spawns this far ahead of the player…
const FIRST_CONTACT_SIDE = 120;  // …and this far off to one side, flying across their path
const ROLE_WEIGHTS = [['dart', 0.5], ['strafer', 0.3], ['rammer', 0.2]];
const DEG = Math.PI / 180;
const TARGET_CONE = 20 * DEG;  // the player's target is the enemy nearest the aim inside this cone
const TARGET_RANGE = 800;
const TARGET_KEEP = 1.5;       // a current target is kept until it leaves 1.5× the cone…
const TARGET_SWITCH = 0.5;     // …or a rival sits at less than half its angle from the aim
export const CONVERGE_RANGE = 250; // where the player's guns meet with nothing targeted

const UP = new Vector3(0, 1, 0);
const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _w = new Vector3();
const _n = new Vector3();
const _near = [];
const _home = new Vector3();
const _homeUp = new Vector3();
const _rel = new Vector3();
const _gunLead = new Vector3();

const lookRotation = (from, to, out) => out.setFromRotationMatrix(_m.lookAt(from, to, UP));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function randomUnit(rng, out) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  return out.set(s * Math.cos(a), s * Math.sin(a), z);
}

const AXIS_X = new Vector3(1, 0, 0);
const _u = new Vector3();
const _t = new Vector3();

/** A unit direction drawn uniformly from the cone of `degrees` half-angle around `dir`. `out` may be `dir`. */
export function spreadDirection(dir, degrees, rng, out) {
  const cosT = 1 - rng.next() * (1 - Math.cos((degrees * Math.PI) / 180));
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const phi = rng.next() * Math.PI * 2;
  _u.crossVectors(dir, Math.abs(dir.y) < 0.99 ? UP : AXIS_X).normalize();
  _t.crossVectors(dir, _u);
  return out.copy(dir).multiplyScalar(cosT)
    .addScaledVector(_u, sinT * Math.cos(phi))
    .addScaledVector(_t, sinT * Math.sin(phi))
    .normalize();
}

export function createSim({ seed, tuning = TUNING_DEFAULTS }) {
  const plan = planSandbox(seed);
  const rng = createRng(seed).fork('sim');
  let events = [];
  let nextId = 0;
  const emit = (ev) => events.push(ev);

  const asteroids = plan.asteroids.map((a, index) => ({
    index, pos: new Vector3(...a.pos), radius: a.radius, axis: a.axis, spin: a.spin, variant: a.variant,
    hp: rockHp(a.radius), hpMax: rockHp(a.radius), alive: true,
  }));
  const maxAsteroids = asteroids.length + EXTRA_ASTEROIDS;
  const deadRocks = []; // indices of broken rocks, reused by later fragments (each keeps the slot's variant)
  const asteroidGrid = createSpatialGrid(90);
  const rebuildAsteroidGrid = () => {
    asteroidGrid.clear();
    for (const a of asteroids) if (a.alive) asteroidGrid.insert(a, a.pos, a.radius);
  };
  rebuildAsteroidGrid();

  const bodies = [
    { kind: 'planet', pos: new Vector3(...plan.planet.pos), radius: plan.planet.radius },
    { kind: 'star', pos: new Vector3(...plan.star.pos), radius: plan.star.radius },
  ];
  const star = bodies[1];

  function makeShip(role, faction, flightParams, hull, shield, position, quaternion) {
    const shipPlan = planShip(rng, role);
    return {
      id: nextId++, role, plan: shipPlan, palette: pickPalette(rng, faction), radius: shipPlan.radius,
      flight: createFlightState({ position, quaternion, params: flightParams }),
      dmg: createDamageable({ hull, shield }),
      ai: role === 'player' ? null : createAiState(role, rng),
      fireCooldown: 0, gunIndex: 0, alive: true, outside: false,
    };
  }

  const respawnPoint = new Vector3();
  const sim = {
    seed, plan, tuning, rng, time: 0, kills: 0, invincible: false,
    asteroids, asteroidGrid, bodies, respawnPoint, zero: new Vector3(),
    projectiles: createProjectiles(MAX_PROJECTILES),
    enemies: [],
    player: makeShip('player', 'player', tuning, tuning.playerHull, tuning.playerShield, respawnPoint, new Quaternion()),
    respawnTimer: 0,
    spawnTimer: 2,
    firstContact: true, // the next group the spawner sends comes from ahead, crossing
    drainEvents() {
      const out = events;
      events = [];
      return out;
    },
    /** Spawn one enemy at `position` (or a free point around the player), facing `quaternion` (or the player). */
    spawnEnemy(role, position, quaternion) {
      if (sim.enemies.length >= MAX_ENEMIES) return null;
      const pos = position ?? findSpawnPoint();
      if (!pos) return null;
      const stats = ROLE_STATS[role];
      const aim = sim.player.alive ? sim.player.flight.position : respawnPoint;
      const heading = quaternion ?? lookRotation(pos, aim, new Quaternion());
      const ship = makeShip(role, 'raider', stats.flight, stats.hull, stats.shield, pos, heading);
      sim.enemies.push(ship);
      emit({ type: 'spawn', ship });
      return ship;
    },
    /**
     * Spawn a role's usual group: darts fly in packs of three sharing a livery, others alone.
     * `limit` caps the group size (the spawner passes what is left of the sandbox count); `quaternion` is the
     * lead's heading, which the wingmen share. Returns what spawned.
     */
    spawnGroup(role, position, limit = Infinity, quaternion) {
      if (limit < 1) return [];
      const lead = sim.spawnEnemy(role, position, quaternion);
      if (!lead) return [];
      const group = [lead];
      if (role !== 'dart') return group;
      for (let i = 0; i < 2 && group.length < limit; i++) {
        const wing = lead.flight.position.clone().add(_v.set(i === 0 ? 12 : -12, rng.range(-4, 4), 10).applyQuaternion(lead.flight.quaternion));
        const mate = sim.spawnEnemy('dart', wing, lead.flight.quaternion);
        if (!mate) break;
        mate.palette = { ...lead.palette };
        group.push(mate);
      }
      return group;
    },
    killAllEnemies() {
      for (const e of sim.enemies) if (e.alive) destroy(e, false);
      compactEnemies();
    },
    step,
  };
  const player = sim.player;
  player.target = null;         // the enemy the HUD brackets and the guns converge on
  player.lead = new Vector3();  // where to aim so a bolt meets the target (valid while hasLead)
  player.hasLead = false;
  player.leadAngle = Infinity;  // nose to lead point, radians
  player.onTarget = false;      // a shot fired now would be helped onto (or already meet) the target

  /** Inside the arena, clear of rocks, and away from the planet and the star's heat. */
  function isClearSpawn(p) {
    if (p.length() > BOUNDARY_RADIUS - 100) return false;
    _near.length = 0;
    asteroidGrid.query(p, 20, _near);
    if (_near.some((a) => a.alive && a.pos.distanceTo(p) < a.radius + 20)) return false;
    return !bodies.some((b) => b.pos.distanceTo(p) < b.radius * STAR_HEAT_RANGE + 50);
  }

  function findSpawnPoint() {
    const center = player.alive ? player.flight.position : respawnPoint;
    for (let attempt = 0; attempt < 12; attempt++) {
      const p = randomUnit(rng, new Vector3()).multiplyScalar(rng.range(SPAWN_MIN, SPAWN_MAX)).add(center);
      if (isClearSpawn(p)) return p;
    }
    return null;
  }

  /** First contact: a clear point ahead of the player and off to one side, heading across their path. */
  function findSpawnAhead() {
    const f = player.flight;
    const fwd = forwardOf(f.quaternion, new Vector3()), right = rightOf(f.quaternion, new Vector3());
    const side = rng.next() < 0.5 ? -1 : 1;
    for (let attempt = 0; attempt < 12; attempt++) {
      const s = attempt % 2 ? -side : side;
      const position = f.position.clone().addScaledVector(fwd, FIRST_CONTACT_RANGE + attempt * 20).addScaledVector(right, FIRST_CONTACT_SIDE * s);
      if (!isClearSpawn(position)) continue;
      return { position, quaternion: lookRotation(position, _v.copy(position).addScaledVector(right, -s), new Quaternion()) };
    }
    return null;
  }

  function compactEnemies() {
    let j = 0;
    for (const e of sim.enemies) if (e.alive) sim.enemies[j++] = e;
    sim.enemies.length = j;
  }

  function destroy(ship, byPlayer) {
    if (!ship.alive) return;
    ship.alive = false;
    emit({ type: 'explode', pos: ship.flight.position.clone(), size: ship.radius, id: ship.id, role: ship.role });
    if (ship === player) {
      emit({ type: 'playerDestroyed' });
      sim.respawnTimer = RESPAWN_DELAY;
      return;
    }
    if (byPlayer) sim.kills++;
    emit({ type: 'despawn', id: ship.id });
  }

  /** Damage a ship. `fromDir` points from the ship toward the source (used for the player's hit flash). */
  function hurt(ship, amount, hitPos, fromDir, byPlayer) {
    if (!ship.alive) return;
    if (ship === player && sim.invincible) return;
    const r = applyDamage(ship.dmg, amount);
    if (hitPos) emit({ type: 'hit', targetId: ship.id, pos: hitPos.clone(), shield: r.shieldDamage > 0 });
    if (ship === player) {
      emit({ type: 'playerHit', fromDir: fromDir.clone() });
      if (r.shieldBroken) emit({ type: 'shieldDown' });
    }
    if (r.destroyed) destroy(ship, byPlayer);
  }

  /**
   * Gun cooldown. While the trigger is held, the time left over past each shot
   * carries into the next, so the average rate is exactly 1/period rather than
   * rounded down to whole steps. Released, no credit builds up.
   */
  function trigger(ship, held, period, dt) {
    ship.fireCooldown -= dt;
    if (held && ship.fireCooldown <= 0) {
      ship.fireCooldown += period;
      return true;
    }
    if (ship.fireCooldown < 0) ship.fireCooldown = 0;
    return false;
  }

  function fire(ship, speed, damage, life, owner) {
    const guns = ship.plan.guns;
    const g = guns[ship.gunIndex++ % guns.length];
    const f = ship.flight;
    _v.set(g[0], g[1], g[2]).applyQuaternion(f.quaternion).add(f.position);
    forwardOf(f.quaternion, _n);
    if (owner === 'enemy') spreadDirection(_n, tuning.enemySpread, rng, _n);
    else aimPlayerBolt(_v, _n);
    _w.copy(_n).multiplyScalar(speed).add(f.velocity);
    if (sim.projectiles.spawn({ pos: _v, vel: _w, damage, owner, life, radius: BOLT_RADIUS })) {
      emit({ type: 'shot', owner, id: ship.id, pos: _v.clone(), dir: _n.clone() });
    }
  }

  /**
   * Choose the player's target (nearest the aim, inside the cone and range, sticky against near-ties)
   * and work out its lead point and whether a shot fired now would be on target.
   */
  function aimAtTarget(aimDir) {
    player.onTarget = false;
    player.hasLead = false;
    player.leadAngle = Infinity;
    if (!player.alive) {
      player.target = null;
      return;
    }
    const pos = player.flight.position;
    const angleOf = (e) => {
      _v.copy(e.flight.position).sub(pos);
      const d = _v.length();
      return d > TARGET_RANGE || d < 1e-6 ? Infinity : aimDir.angleTo(_v);
    };
    let current = player.target?.alive ? player.target : null;
    let currentAngle = current ? angleOf(current) : Infinity;
    if (currentAngle > TARGET_CONE * TARGET_KEEP) { current = null; currentAngle = Infinity; }
    let best = null, bestAngle = TARGET_CONE;
    for (const e of sim.enemies) {
      if (!e.alive || e === current) continue;
      const a = angleOf(e);
      if (a < bestAngle) { best = e; bestAngle = a; }
    }
    if (best && (!current || bestAngle < currentAngle * TARGET_SWITCH)) current = best;
    player.target = current;
    if (!current) return;
    _rel.copy(current.flight.velocity).sub(player.flight.velocity);
    if (!leadTarget(pos, current.flight.position, _rel, tuning.boltSpeed, player.lead)) return;
    player.hasLead = true;
    _v.copy(player.lead).sub(pos);
    player.leadAngle = forwardOf(player.flight.quaternion, _n).angleTo(_v);
    const hitAngle = Math.atan2(current.radius * HIT_SCALE + BOLT_RADIUS, _v.length());
    player.onTarget = player.leadAngle <= Math.max(tuning.aimAssist * DEG, hitAngle);
  }

  /**
   * The direction for a player bolt leaving `gun`: straight onto the target's lead point when the nose is
   * inside the aim-assist cone, otherwise along a line that meets the boresight at the target's range
   * (or CONVERGE_RANGE), so the two wing guns converge where the player is aiming.
   */
  function aimPlayerBolt(gun, out) {
    const f = player.flight;
    if (player.hasLead && tuning.aimAssist > 0 && player.leadAngle <= tuning.aimAssist * DEG) {
      _rel.copy(player.target.flight.velocity).sub(f.velocity);
      if (leadTarget(gun, player.target.flight.position, _rel, tuning.boltSpeed, _gunLead)) {
        out.copy(_gunLead).sub(gun).normalize();
        return;
      }
    }
    const range = player.hasLead ? player.lead.distanceTo(f.position) : CONVERGE_RANGE;
    forwardOf(f.quaternion, out).multiplyScalar(range).add(f.position).sub(gun).normalize();
  }

  function keepInside(ship, dt) {
    const f = ship.flight;
    const outside = f.position.length() > BOUNDARY_RADIUS;
    // The player's autopilot is steered home instead (see step), so its own flight model does the turning.
    if (outside && ship !== player) f.quaternion.rotateTowards(lookRotation(f.position, respawnPoint, _q), BOUNDARY_TURN_RATE * dt);
    if (ship === player && outside !== ship.outside) emit({ type: 'boundary', inside: !outside });
    ship.outside = outside;
  }

  /** Push a ship out of a sphere; returns the closing speed it hit at (0 if it wasn't closing). */
  function pushOut(ship, center, radius) {
    const f = ship.flight;
    _n.copy(f.position).sub(center);
    const d = _n.length();
    const minD = radius + ship.radius * COLLIDE_SCALE;
    if (d >= minD) return -1;
    if (d < 1e-6) forwardOf(f.quaternion, _n).negate();
    else _n.divideScalar(d);
    f.position.copy(center).addScaledVector(_n, minD);
    const vn = f.velocity.dot(_n);
    if (vn >= 0) return 0;
    f.velocity.addScaledVector(_n, -(1 + RESTITUTION) * vn);
    return -vn;
  }

  function collideTerrain(ship, dt) {
    _near.length = 0;
    asteroidGrid.query(ship.flight.position, ship.radius, _near);
    for (const a of _near) {
      if (!a.alive) continue;
      const impact = pushOut(ship, a.pos, a.radius);
      if (impact > 2) hurt(ship, clamp(impact * 0.6, 5, 60), null, _w.copy(_n).negate(), false);
    }
    for (const b of bodies) {
      const impact = pushOut(ship, b.pos, b.radius);
      if (impact < 0) continue;
      const dmg = (impact > 2 ? clamp(impact * 0.6, 5, 60) : 0) + BODY_CONTACT_DPS * dt;
      hurt(ship, dmg, null, _w.copy(_n).negate(), false);
    }
    if (ship.alive && ship.flight.position.distanceTo(star.pos) < star.radius * STAR_HEAT_RANGE) {
      hurt(ship, STAR_HEAT_DPS * dt, null, _w.copy(star.pos).sub(ship.flight.position).normalize(), false);
    }
  }

  /** A rock over radius 5 splits into 2–3 half-size pieces; smaller ones crumble. Pieces fill broken rocks' slots first. */
  function shatter(a) {
    a.alive = false;
    emit({ type: 'asteroidBreak', index: a.index, pos: a.pos.clone(), radius: a.radius });
    const r = a.radius * 0.5;
    const pieces = a.radius > 5 ? rng.int(2, 3) : 0;
    deadRocks.push(a.index);
    for (let i = 0; i < pieces; i++) {
      const reuse = deadRocks.length > 0;
      if (!reuse && asteroids.length >= maxAsteroids) break;
      const index = reuse ? deadRocks.shift() : asteroids.length;
      const body = {
        index,
        pos: randomUnit(rng, new Vector3()).multiplyScalar(r).add(a.pos), // `a` stays the broken rock even when a piece takes its slot
        radius: r, axis: randomUnit(rng, new Vector3()).toArray(), spin: rng.range(0.3, 1.2),
        variant: reuse ? asteroids[index].variant : rng.int(0, 5), hp: rockHp(r), hpMax: rockHp(r), alive: true,
      };
      asteroids[index] = body;
      emit({ type: 'asteroidSpawn', body });
    }
    rebuildAsteroidGrid();
  }

  function collideBolts() {
    sim.projectiles.forEachActive((b) => {
      const targets = b.owner === 'player' ? sim.enemies : (player.alive ? [player] : []);
      for (const ship of targets) {
        if (!ship.alive) continue;
        const t = segmentSphereHit(b.prev, b.pos, ship.flight.position, ship.radius * HIT_SCALE + b.radius);
        if (t === null) continue;
        _v.copy(b.prev).lerp(b.pos, t);
        _w.copy(b.prev).sub(ship.flight.position).normalize();
        sim.projectiles.kill(b);
        hurt(ship, b.damage, _v, _w, b.owner === 'player');
        return;
      }
      _v.copy(b.prev).add(b.pos).multiplyScalar(0.5);
      _near.length = 0;
      asteroidGrid.query(_v, b.prev.distanceTo(b.pos) * 0.5 + b.radius, _near);
      for (const a of _near) {
        if (!a.alive) continue;
        const t = segmentSphereHit(b.prev, b.pos, a.pos, a.radius + b.radius);
        if (t === null) continue;
        sim.projectiles.kill(b);
        emit({ type: 'hit', targetId: null, pos: b.prev.clone().lerp(b.pos, t), shield: false });
        a.hp -= b.damage;
        if (a.hp <= 0) shatter(a);
        return;
      }
      for (const body of bodies) {
        if (b.pos.distanceToSquared(body.pos) < body.radius * body.radius) {
          sim.projectiles.kill(b);
          return;
        }
      }
    });
  }

  function detonateRammers() {
    if (!player.alive) return;
    for (const r of sim.enemies) {
      if (r.role !== 'rammer' || !r.alive) continue;
      if (r.flight.position.distanceTo(player.flight.position) >= RAMMER_TRIGGER) continue;
      const center = r.flight.position.clone();
      destroy(r, false);
      for (const ship of [player, ...sim.enemies]) {
        if (!ship.alive) continue;
        const d = ship.flight.position.distanceTo(center);
        if (d < RAMMER_BLAST_RADIUS) hurt(ship, RAMMER_BLAST_DAMAGE, null, _w.copy(center).sub(ship.flight.position).normalize(), false);
      }
    }
  }

  function spawner(dt) {
    sim.spawnTimer -= dt;
    const room = Math.min(tuning.sandboxEnemies, MAX_ENEMIES) - sim.enemies.length;
    if (sim.spawnTimer > 0 || room < 1) return;
    sim.spawnTimer = rng.range(1, 2);
    let roll = rng.next(), role = 'dart';
    for (const [r, w] of ROLE_WEIGHTS) {
      if (roll < w) { role = r; break; }
      roll -= w;
    }
    const ahead = sim.firstContact && player.alive ? findSpawnAhead() : null;
    sim.firstContact = false;
    sim.spawnGroup(role, ahead?.position, room, ahead?.quaternion);
  }

  function respawnPlayer() {
    const f = player.flight;
    const fresh = createFlightState({ position: respawnPoint, params: tuning });
    Object.assign(f, { throttle: fresh.throttle, boost: fresh.boost, boosting: false, boostLatch: false, refillTimer: 0 });
    f.position.copy(fresh.position);
    f.quaternion.copy(fresh.quaternion);
    f.velocity.copy(fresh.velocity);
    player.dmg = createDamageable({ hull: tuning.playerHull, shield: tuning.playerShield });
    player.alive = true;
    player.outside = false;
    player.fireCooldown = 0;
    emit({ type: 'playerRespawn' });
  }

  function step(dt, controls) {
    sim.time += dt;

    const enemyControls = sim.enemies.map((e) => aiControls(e, sim, dt));

    if (player.alive) {
      // The player steers by aim direction; past the boundary the autopilot is pointed home.
      const f = player.flight;
      const aimDir = player.outside ? _home.copy(respawnPoint).sub(f.position).normalize() : controls.aimDir;
      const aimUp = player.outside ? upOf(f.quaternion, _homeUp) : controls.aimUp;
      stepFlight(f, { ...steerTo(f, aimDir, aimUp), throttle: controls.throttle, boost: controls.boost }, tuning, dt);
      keepInside(player, dt);
    }
    sim.enemies.forEach((e, i) => {
      stepFlight(e.flight, enemyControls[i], ROLE_STATS[e.role].flight, dt);
      keepInside(e, dt);
    });

    aimAtTarget(controls.aimDir);
    if (trigger(player, player.alive && controls.fire, 1 / tuning.fireRate, dt)) {
      fire(player, tuning.boltSpeed, tuning.boltDamage, tuning.boltLife, 'player');
    }
    sim.enemies.forEach((e, i) => {
      if (trigger(e, enemyControls[i].fire && e.plan.guns.length > 0, ROLE_STATS[e.role].fireInterval, dt)) {
        fire(e, tuning.enemyBoltSpeed, tuning.enemyBoltDamage, ENEMY_BOLT_LIFE, 'enemy');
      }
    });

    sim.projectiles.step(dt);
    collideBolts();
    detonateRammers();
    if (player.alive) collideTerrain(player, dt);
    for (const e of sim.enemies) if (e.alive) collideTerrain(e, dt);
    compactEnemies();

    if (player.alive) stepDamageable(player.dmg, dt);
    for (const e of sim.enemies) stepDamageable(e.dmg, dt);

    if (!player.alive) {
      sim.respawnTimer -= dt;
      if (sim.respawnTimer <= 0) respawnPlayer();
    }
    spawner(dt);
  }

  return sim;
}
