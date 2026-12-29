// What a navy's capital puts out round itself once it is improved, yours or the one you left, which fights you with it (oldship.js) (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// §4), working by itself: two shield plates off the flank that faces the enemy's capital, in the way of its shells and its
// bombers' fire; two gun platforms that fire on the enemies near them; and decoys, thrown as its bombers close in, that they
// go for (missiles are not drawn). Plates and platforms are solid as a hull is, so nothing passes them, your own shots too,
// which do them no harm; each breaks, for the rest of the battle. `cap.guards` lists them for the view
// (render/capitalguards.js, which draws them) and the world's solid hulls. It draws from no stream.
import { Quaternion, Vector3 } from 'three';
import { hullOf, hullPoint, shipHit, toLocal } from './boss.js';
import { lanePoint, shellAt, stopShell } from './broadside.js';
import { segmentSphereHit } from './collision.js';
import { arriving } from './hyperspace.js';
import { hostile } from './sides.js';

/** Its plates stand this far out from its keel line toward its foe, one over the other just ahead of its bays' ways: the enemy's capital lies ahead of it, so its shells cross there. Its own guns' cross there too, and are let by. */
export const PLATE_POSTS = Object.freeze([55, -55].map((y) => Object.freeze([285, y, -305])));
/** With no capital to face, one off each flank, by its bow and by its stern: far enough along to leave its cover guns their view. */
const FLANK_POSTS = Object.freeze([[285, 0, -450], [-285, 0, 450]].map(Object.freeze));
/** A plate takes this much before it breaks: a broadside is 100, all its shells together. More wins too many battles (see the design's Built, PR 3). */
export const PLATE_HULL = 50;
/** Your own fire and your wing's on what an old ship of yours has out does this much of its damage (as on a capital's other parts in a battle: battle.js YOUR_FIRE), less the sector's growth of hulls. */
const YOUR_SHOTS = 0.4;
/** They turn about its keel line as the foe does, at this most (radians a second), and slide on ahead of their posts, the further ahead it lies the further, by this most, at this rate. */
const TURN = 0.2, SLIDE = 120, SLIDE_RATE = 20;

/** Its platforms, one off each flank, amidships and over its bays' ways. */
export const PLATFORM_POSTS = Object.freeze([1, -1].map((s) => Object.freeze([s * 245, 118, 0])));
/** What one takes before it breaks. */
export const PLATFORM_HULL = 40;
/** What a bolt of its guns does; the ship's own cover guns' do 6, four times as often. It is that they hit at all that helps: a ship hit goes on mending no shield. */
export const PLATFORM_DAMAGE = 1;
/** Its two guns, over its deck and under it, each a turret of the ship's (see the world's stepCover)… */
export const PLATFORM_GUNS = Object.freeze({ reach: 350, every: 3.6, damage: PLATFORM_DAMAGE });
const GUN_UP = 16;         // …its bolts leaving this far over the deck
const KICK = 0.15;         // seconds a barrel runs back as it fires

/** They come out of the hull over this long, solid once there. */
export const OUT_TIME = 5;
const FROM = 0.15;         // from this share of the way out

/** Where its launchers of decoys stand on each design, a pair at each of `zs` on the roof `y` high (drawn by render/capitallook.js). */
export const LAUNCHERS = Object.freeze({ meridian: { x: 40, ys: [77, 115], zs: [-222, 68] }, bastion: { x: 26, ys: [97, 113.5], zs: [-74, 77] } });
/** It throws decoys this many times a battle, so many at once… */
export const DECOY_THROWS = 2;
export const DECOYS = 3;
/** …when a bomber comes this near the part it goes for, and not again for so long. */
export const DECOY_NEAR = 450;
export const DECOY_GAP = 45;
/** One burns this long, or until something hits it… */
export const DECOY_TIME = 9;
/** …the enemy's bombers this near it going for it. */
export const DECOY_REACH = 700;
const DECOY_SIZE = 6, DECOY_SPEED = 75, DECOY_DRAG = 0.8; // it slows to this share of its speed a second
const FUSE = 2;            // a missile goes off this near it (the world's MISSILE_FUSE)
const FAN = 0.5;           // they spread this far (radians) from one another

const UP = new Vector3(0, 1, 0), KEEL = new Vector3(0, 0, 1), AHEAD = new Vector3(0, 0, -1);
/** `v`, no further than `most` from 0. */
const clamp = (v, most) => Math.max(-most, Math.min(most, v));
/** A plate's half height and half length, drawn so (gen/shipkit/guards.js). */
export const PLATE = Object.freeze({ high: 48, long: 80 });
const PLATE_BOX = Object.freeze([0, 0, 0, 10, PLATE.high, PLATE.long]), PLATFORM_BOX = Object.freeze([0, 0, 0, 28, 9, 28]);
const PIECES = 4;          // a shell's way in a step is tested in this many straight pieces
const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion();

const pose = () => ({ position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() });

/**
 * What `cap` puts out, by `has` (`{ plates, platforms, decoys }`: capitalstate.js capitalPerks), against `foe`, the enemy's
 * capital, or you in a raid on it (null: none here, and it is out already). `world`: `{ sim, emit, newId(), cover(cap, turrets, guns, dt) (the
 * world's stepCover) }`. `step(dt)` each step, after the capitals'.
 */
export function createGuards(cap, has, foe, { sim, emit, newId, cover }) {
  const guards = cap.guards, said = new Set(), theirs = cap.side !== sim.ship.side;
  let out = foe ? 0 : 1, turn = null, slide = 0; // `turn`: about its keel, 0 starboard; `slide`: ahead, less than 0
  let throws = has.decoys ? DECOY_THROWS : 0, wait = 0;

  /** `line` once in a battle: whether this is that once. */
  const first = (line) => !said.has(line) && Boolean(said.add(line));

  function solid(kind, hp, box) {
    const hull = hullOf({ boxes: [box] });
    const g = { id: newId(), kind, alive: true, solid: false, hp, hull, radius: hull.reach, arrival: 0, flight: pose(), struck: (shot) => shotAt(g, shot) };
    return g;
  }
  const plates = (has.plates ? (foe ? PLATE_POSTS : FLANK_POSTS) : []).map((post) => ({ g: solid('plate', PLATE_HULL, PLATE_BOX), post }));
  const platforms = (has.platforms ? PLATFORM_POSTS : []).map((post) => {
    const g = solid('platform', PLATFORM_HULL, PLATFORM_BOX);
    g.guns = [1, -1].map(() => ({ yaw: 0, pitch: 0.12, kick: 0 }));
    return { g, post, turrets: [1, -1].map((s, i) => ({ pos: new Vector3(post[0], post[1] + s * GUN_UP, post[2]), up: new Vector3(0, s, 0), wait: i * PLATFORM_GUNS.every / 2, foe: null, fired: -Infinity })) };
  });

  const kept = [...plates, ...platforms].map(({ g }) => g); // in its hull until it has arrived

  function broken(g, falling = false) {
    g.alive = g.solid = false;
    emit({ type: 'explode', pos: g.flight.position.clone(), size: g.kind === 'plate' ? 14 : 8, id: g.id, role: g.kind === 'plate' ? 'shieldplate' : 'gunplatform', first: !falling && first(g.kind) });
  }
  function hurt(g, amount) {
    if (g.alive && (g.hp -= amount) <= 0) broken(g);
  }
  /** Whether `shot` was fired by an enemy of the ship's. */
  const against = (shot) => (shot.owner === 'enemy' ? (shot.side ? hostile(shot.side, cap.side) : !theirs) : theirs);
  /** `shot` (a bolt, a missile or a beam) stops on `g`: the enemy's hurts it, by what it is before the sector grows it, so a plate is worth the same everywhere. */
  function shotAt(g, shot) {
    if (against(shot)) hurt(g, shot.owner === 'enemy' ? shot.damage / sim.difficulty.damage : (shot.damage * YOUR_SHOTS) / sim.difficulty.hull);
  }

  /** Each where it stands now: `g` at `(x, y, z)` in the ship's frame, turned `a` about its keel line. */
  function stand(g, x, y, z, a) {
    hullPoint(cap, _a.set(x, y, z), g.flight.position);
    g.flight.quaternion.copy(cap.flight.quaternion).multiply(_q.setFromAxisAngle(KEEL, a));
    g.flight.velocity.copy(cap.flight.velocity);
    g.solid = g.alive && out >= 1;
  }
  function place(dt) {
    out = Math.min(1, out + dt / OUT_TIME);
    if (foe?.alive) {
      const { x, y, z } = toLocal(cap, foe.flight.position, _a), to = Math.atan2(y, x), off = turn === null ? 0 : to - turn;
      turn = turn === null ? to : turn + clamp(Math.atan2(Math.sin(off), Math.cos(off)), TURN * dt);
      slide += clamp(Math.max(-SLIDE, Math.min(0, (PLATE_POSTS[0][0] * z) / Math.max(1, Math.hypot(x, y)))) - slide, SLIDE_RATE * dt);
    }
    const a = turn ?? 0, k = FROM + (1 - FROM) * out * (2 - out);
    for (const { g, post: [x, y, z] } of plates) stand(g, (Math.cos(a) * x - Math.sin(a) * y) * k, (Math.sin(a) * x + Math.cos(a) * y) * k, z + slide, x < 0 ? a + Math.PI : a);
    for (const { g, post: [x, y, z] } of platforms) stand(g, x * k, y * (0.4 + 0.6 * k), z, 0);
  }

  /** The shells of the enemy's capital on their way that meet a plate or a platform this step stop there. (Its cruiser's great shot goes by over them.) */
  function stopShells() {
    const v = foe?.volley;
    if (!v) return;
    for (const s of v.shells) {
      if (s.state !== 'away') continue;
      const from = shellAt(v, s, v.step), to = shellAt(v, s);
      lanePoint(s, from, _a);
      for (let i = 1; i <= PIECES && s.state === 'away'; i++) {
        const k = from + ((to - from) * i) / PIECES;
        lanePoint(s, k, _b);
        for (const g of guards) {
          const t = g.solid ? shipHit(g, _a, _b, 0, 1) : null;
          if (t === null) continue;
          stopShell(s, k - ((to - from) * (1 - t)) / PIECES);
          emit({ type: 'broadsideHit', id: g.id, from: foe.id, pos: s.to.clone(), damage: s.damage });
          hurt(g, s.damage);
          break;
        }
        _a.copy(_b);
      }
    }
  }

  function firePlatforms(dt) {
    for (const { g, turrets } of platforms) {
      if (!g.solid) continue;
      cover(cap, turrets, PLATFORM_GUNS, dt);
      turrets.forEach((t, i) => {
        if (t.wait === PLATFORM_GUNS.every) t.fired = sim.time;
        const gun = g.guns[i], up = t.up.y;
        gun.kick = Math.max(0, 1 - (sim.time - t.fired) / KICK);
        if (!t.foe?.alive) return;
        toLocal(cap, t.foe.flight.position, _a).sub(t.pos).normalize();
        gun.yaw = up * Math.atan2(-_a.x, -_a.z);
        gun.pitch = up * Math.asin(_a.y);
      });
    }
  }

  /** A throw at `raider`: out from the flank it comes at, fanned, burning. */
  function throwDecoys(raider) {
    toLocal(cap, raider.flight.position, _a);
    const s = Math.sign(_a.x) || 1, way = new Vector3(s, 0.25, Math.max(-0.7, Math.min(0.7, _a.z / Math.max(1, Math.abs(_a.x))))).normalize();
    const { x, ys, zs } = LAUNCHERS[cap.design], mouth = (i, into) => hullPoint(cap, _a.set(s * (x + 24), ys[i % zs.length] + 14, zs[i % zs.length]), into);
    for (let i = 0; i < DECOYS; i++) {
      const g = { id: newId(), kind: 'decoy', alive: true, left: DECOY_TIME, radius: DECOY_SIZE, hit() { g.alive = false; }, flight: pose() }, turned = (i - (DECOYS - 1) / 2) * FAN;
      const dir = way.clone().applyAxisAngle(UP, turned).applyQuaternion(cap.flight.quaternion);
      mouth(i, g.flight.position);
      g.flight.velocity.copy(dir).multiplyScalar(DECOY_SPEED).add(cap.flight.velocity);
      g.flight.quaternion.setFromUnitVectors(AHEAD, dir);
      guards.push(g);
    }
    throws--;
    wait = DECOY_GAP;
    emit({ type: 'decoysOut', id: cap.id, pos: mouth(0, new Vector3()), first: first('decoys') });
  }

  /** The burning decoy nearest `pos`, if one is within DECOY_REACH, or null. */
  function nearestDecoy(pos) {
    let best = null, d = DECOY_REACH;
    for (const g of guards) {
      if (g.kind !== 'decoy') continue;
      const far = g.flight.position.distanceTo(pos);
      if (far < d) [best, d] = [g, far];
    }
    return best;
  }
  /** Whether `e` is after the ship itself: a breaker or a raider goes for its cruiser first (see fleetjobs.js), which has no decoys. */
  const afterIt = (e) => e.alive && e.bomber === cap && (!e.task.mark || cap.parts.includes(e.task.mark));

  function stepDecoys(dt) {
    wait -= dt;
    if (throws > 0 && wait <= 0) {
      const raider = sim.enemies.find((e) => afterIt(e) && !arriving(e) && e.flight.position.distanceTo(e.task.mark?.flight.position ?? cap.flight.position) < DECOY_NEAR);
      if (raider) throwDecoys(raider);
    }
    if (!guards.some((g) => g.kind === 'decoy')) return;
    for (const g of guards) {
      if (g.kind !== 'decoy') continue;
      g.left -= dt;
      if (g.left <= 0) g.alive = false;
      g.flight.velocity.sub(cap.flight.velocity).multiplyScalar(DECOY_DRAG ** dt).add(cap.flight.velocity);
      g.flight.position.addScaledVector(g.flight.velocity, dt);
    }
    clear();
    for (const e of sim.enemies) if (afterIt(e) && !e.task.lure?.alive) e.task.lure = nearestDecoy(e.flight.position);
    const met = (from, to, pad) => guards.find((g) => g.kind === 'decoy' && g.alive && segmentSphereHit(from, to, g.flight.position, g.radius + pad) !== null);
    const comes = (shot) => (shot.side || theirs) && against(shot);
    sim.ordnance.forEachActive((o) => {
      if (o.kind !== 'missile' || !comes(o)) return;
      const g = met(o.prev, o.pos, FUSE);
      if (!g) return;
      g.alive = false;
      emit({ type: 'ordnanceHit', targetId: null, pos: g.flight.position.clone() });
      sim.ordnance.kill(o);
    });
    sim.projectiles.forEachActive((b) => {
      const g = comes(b) ? met(b.prev, b.pos, b.radius) : null;
      if (!g) return;
      g.alive = false;
      emit({ type: 'ordnanceHit', targetId: null, pos: g.flight.position.clone() });
      sim.projectiles.kill(b, g.flight.position);
    });
    clear();
  }
  /** What is gone is listed no longer. */
  function clear() {
    for (let i = guards.length - 1; i >= 0; i--) if (!guards[i].alive) guards.splice(i, 1);
  }

  return {
    step(dt) {
      if (arriving(cap)) return;
      if (!cap.alive || cap.core || (cap.crippled && !cap.battle)) { // it falls (a raid's, dead in space), and all it has out with it
        for (const g of guards) if (g.kind !== 'decoy') broken(g, true);
        guards.length = 0;
        return;
      }
      guards.push(...kept.splice(0));
      place(dt);
      stopShells();
      firePlatforms(dt);
      stepDecoys(dt);
      clear();
    },
  };
}
