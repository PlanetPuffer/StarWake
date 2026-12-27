// The standoff, a proposal for the story's third chapter (docs/superpowers/specs/2026-12-27-standoff-design.md): the two navies'
// own capital ships nose to nose, their guns trained and heating as rogues strike at both, you in the gap; lost, and won. Nothing
// of it is in the game: the heat in the guns, how the ships lie and the rogues' runs are all put on here.
import { AdditiveBlending, CanvasTexture, Quaternion, Sprite, SpriteMaterial } from 'three';
import { clearAir, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';
import { layBroadside } from '../../../src/sim/broadside.js';

const GAP = 420, HALF = 450; // between the two noses; half a ship's length
const ease = (u) => { const k = Math.min(1, Math.max(0, u)); return k * k * (3 - 2 * k); };
const UP = { x: 0, y: 1, z: 0 }, _turn = new Quaternion();
let mid, along, out, ships, firing, aim, rogues = [];

// ---------- the two ships ----------
/** A place by the gap's middle: `a` along the ships' line (the Meridian's side is less than 0), `u` up, `o` out on the lit side. */
const at = (a, u, o) => mid.clone().addScaledVector(along, a).add(v(0, u, 0)).addScaledVector(out, o);

/** Nose to nose in an empty sector, its ringed world behind the gap as seen from `out`; you fly for nobody. */
function stage() {
  inShip('wayfarer', { primary: 'pulse', secondaries: ['seeker'], shield: 'standard' });
  sector(9, { sectorSeed: 4357, boss: null, mix: { kind: 'solo', wing: 0 }, territory: { kind: 'open', sides: ['rogue'] } });
  run(0.2);
  for (const a of [...sim.asteroids, ...sim.hulks]) a.alive = false;
  clear();
  const [world] = sim.plan.planets;
  out = v(-world.pos[0], 0, -world.pos[2]).normalize();
  along = v(0, 1, 0).cross(out).normalize();
  mid = v(0, 0, 0);
  aim = v(0, 0, 0);
  firing = false;
  f.position.copy(at(0, 60, 420)); f.velocity.set(0, 0, 0); point(at(0, 0, 0));
  ships = [['meridian', 'compact', -1], ['bastion', 'hegemony', 1]].map(([design, side, sign]) => {
    const home = at(sign * (GAP / 2 + HALF), design === 'bastion' ? -20 : 10, 0);
    const level = new Quaternion().setFromAxisAngle(UP, Math.atan2(sign * along.x, sign * along.z)); // its nose (-z) at the other
    const cap = sim.warpCapital(home.clone(), f.quaternion.clone().copy(level), design, { side, hull: 1, arrived: true });
    if (!cap) throw new Error(`no ${design}`);
    return { cap, sign, home, level, yaw: 0, ahead: 0, heat: { value: 0 }, down: { value: 0 } };
  });
  clearAir();
  hold();
  sw.advance(1 / 60);
  sw.view.redraw();
  for (const ship of ships) heatable(ship);
  for (let t = 0; t < 14; t += 0.1) { hold(); clear(); sw.advance(0.1); } // their guns swing on to each other
}
/** No enemy here, nor what one left. */
const clear = () => { for (const e of sim.enemies) if (!e.mount) e.alive = false; for (const p of sim.pickups) p.alive = false; };
/** Each ship where the scene has it, holding its fire but as the scene says. */
function hold() {
  for (const { cap, home, level, yaw, ahead } of ships) {
    cap.flight.quaternion.copy(level).multiply(_turn.setFromAxisAngle(UP, yaw));
    cap.flight.position.copy(home).add(v(0, 0, -ahead).applyQuaternion(cap.flight.quaternion));
    cap.guns.reload = 1e6;
    cap.hullBar.hp = cap.hullBar.max;
    if (firing && !cap.volley) cap.volley = layBroadside(cap, ships.find((s) => s.cap !== cap).cap);
  }
}

// ---------- the heat in their guns ----------
let glow = null;
function spot() {
  if (glow) return glow;
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [k, a] of [[0, 1], [0.25, 0.45], [0.55, 0.12], [1, 0]]) r.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (glow = new CanvasTexture(c));
}
/** `ship`'s barrels can glow by its `heat` (0 to 1), hottest at the muzzle, and sag by its `down`. */
function heatable(ship) {
  let group = null;
  sw.view.scene.traverse((o) => { if (o.userData.uniforms?.uGunPose && o.position.distanceTo(ship.cap.flight.position) < 60) group = o; });
  if (!group) throw new Error('no hull drawn');
  ship.group = group;
  const { uGunPose, uGunPivot, uGunUp, uGunFwd } = group.userData.uniforms;
  for (const p of uGunPose.value) { const set = p.set; p.set = function (yaw, elev, back, dead) { const k = ship.down.value; return set.call(this, yaw * (1 - k), elev * (1 - k) - 0.075 * k, back, dead); }; }
  group.traverse((o) => {
    const m = o.material;
    if (!o.geometry?.attributes?.aGun || !m?.isMeshStandardMaterial || m.userData.hot) return;
    m.userData.hot = true;
    const paint = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.customProgramCacheKey = () => `${key} hot`;
    m.onBeforeCompile = function (shader, renderer) {
      paint.call(this, shader, renderer);
      shader.uniforms.uHeat = ship.heat;
      shader.vertexShader = `varying float vHeat;\n${shader.vertexShader}`.replace('vGunDead = 0.0;', `vGunDead = 0.0; vHeat = 0.0;
        if ( aGun > 0.5 ) { int hi = int( aGun - 0.5 ) / 2; float far = dot( transformed - uGunPivot[ hi ], uGunFwd[ hi ] ) / 70.0; vHeat = mod( aGun, 2.0 ) < 0.5 ? clamp( 0.25 + 0.85 * far, 0.0, 1.0 ) : clamp( 0.1 + 0.4 * far, 0.0, 0.3 ); }`);
      shader.fragmentShader = `varying float vHeat;\nuniform float uHeat;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float h = vHeat * uHeat; totalEmissiveRadiance += vec3( 2.6, 0.42, 0.05 ) * smoothstep( 0.02, 0.6, h ) + vec3( 1.6, 1.5, 0.7 ) * smoothstep( 0.55, 1.0, h ); }`);
    };
    m.needsUpdate = true;
  });
  ship.halos = ship.cap.plan.mounts.filter((m) => m.kind === 'main').map((_, i) => {
    const s = new Sprite(new SpriteMaterial({ map: spot(), color: 0xff6a1e, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    sw.view.scene.add(s);
    return Object.assign(s, { i });
  });
  ship.lie = (s) => { // over the muzzles, as the hull's shader lays them
    const up = uGunUp.value[s.i], fwd = uGunFwd.value[s.i], pose = uGunPose.value[s.i], side = fwd.clone().cross(up);
    const p = fwd.clone().multiplyScalar(62).applyAxisAngle(side, pose.y).applyAxisAngle(up, -pose.x).add(uGunPivot.value[s.i]);
    s.position.copy(p.applyQuaternion(ship.cap.flight.quaternion).add(ship.cap.flight.position));
  };
}
/** The Meridian's guns `a` hot, the Bastion's `b` (0 to 1). */
function heat(a, b = a) {
  [a, b].forEach((h, i) => {
    const ship = ships[i], beat = h * (0.92 + 0.08 * Math.sin(sim.time * (3 + 5 * h) + i));
    ship.heat.value = beat;
    for (const s of ship.halos) { ship.lie(s); s.visible = h > 0.05; s.material.opacity = 0.75 * beat ** 1.5; s.scale.setScalar(50 + 90 * beat); }
  });
}
/** Both ships held, their guns so hot: what every scene does each frame. */
const tense = (a, b) => { hold(); heat(a, b); const { dmg } = sim.player; dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax; };

// ---------- the rogues ----------
/** `list` of [role, from, to]: each flies from one place to the other (each [along, up, out]) over the scene. */
function gang(list) {
  clear();
  return list.map(([role, from, to, late = 0]) => {
    const e = sim.spawnEnemy(role, at(...from), undefined, 7, { side: 'rogue' });
    e.arrival = 0;
    return { e, from, to, late, shot: Math.random() };
  });
}
/** The gang `u` of the way along its runs, each firing at the hull before it when `fire`. */
function flyBy(u, fire = true) {
  for (const e of sim.enemies) if (!e.mount && !rogues.some((r) => r.e === e)) e.alive = false;
  for (const r of rogues) {
    if (!r.e.alive) continue;
    const spotAt = (w) => at(...r.from.map((x, i) => x + (r.to[i] - x) * w)).add(v(0, 5 * Math.sin(5 * w + r.late * 200), 0)), w = u - r.late, way = spotAt(w + 0.01).sub(spotAt(w)).normalize();
    r.e.flight.position.copy(spotAt(w));
    r.e.flight.velocity.copy(way).multiplyScalar(60);
    r.e.flight.quaternion.setFromUnitVectors(v(0, 0, -1), way);
    r.e.stun = 0;
    if (!r.falls) { r.e.dmg.hull = r.e.dmg.hullMax; r.e.dmg.shield = r.e.dmg.shieldMax; } // (the ships' own small guns shoot at them)
    r.shot += 1 / 60;
    if (fire && r.shot > 0.22 && u > 0.05) {
      r.shot = 0;
      sim.projectiles.spawn({ pos: spotAt(w).addScaledVector(way, 14), vel: way.clone().multiplyScalar(420), damage: 1, owner: 'enemy', side: 'rogue', ttl: 1.4 });
    }
  }
}
const sit = (a, u, o, to) => { f.position.copy(at(a, u, o)); f.velocity.set(0, 0, 0); f.throttle = 0; point(at(...to)); };

/** The pilot's own view without what the sector and its waves say, which there would be none of here. */
const bare = () => { for (const p of document.querySelectorAll('#hud *')) if (/^(SECTOR 9|WAVE|ELITE)/.test(p.textContent.trim())) p.style.visibility = 'hidden'; };
/** Rogue `r`, a place `back` behind it, `up` over it and `off` to its side. */
const behind = (r, back, up, off = 0) => { const way = r.e.flight.velocity.clone().normalize(); return r.e.flight.position.clone().addScaledVector(way, -back).add(way.clone().cross(v(0, 1, 0)).multiplyScalar(off)).add(v(0, up, 0)); };
/** A gang abreast on one run from `from` to `to`: its gunboat, and its darts each so far [along, up, out] off it. */
const raid = (from, to, darts) => [['gunboat', from, to], ...darts.map((d, i) => ['dart', from.map((x, k) => x + d[k]), to.map((x, k) => x + d[k] * 2.5), 0.004 * i])];
const RAID = raid([-300, 235, 430], [330, 95, 90], [[8, 7, -20], [20, -6, 18], [26, 13, 6], [-2, 16, 22]]);

export const SCENES = {
  afar: {
    words: 'Two navies, nose to nose, about to make peace', seconds: 6,
    set: () => stage(), fly: () => { sit(0, 300, 2000, [0, 0, 0]); tense(0); clear(); },
    eye: (u) => at(-300 + 180 * u, -150 + 30 * u, 1430 - 80 * u), at: () => at(0, 20, 0), fov: 56, rigid: true,
  },
  gap: {
    words: 'Nobody has fired. You alone are free to move', seconds: 5, seat: true, top: 60,
    set: () => { stage(); bare(); sit(0, 40, 520, [0, 20, 0]); }, fly: (u) => { bare(); clear(); sit(-30 + 60 * u, 50, 540 - 190 * u, [0, 30, 0]); tense(0); },
  },
  rogues: {
    words: 'Rogues want the war to go on. They strike at both', seconds: 6,
    set: () => { stage(); rogues = gang(RAID); flyBy(0, false); },
    fly: (u) => { sit(-900, 500, 900, [0, 0, 0]); flyBy(0.1 + 0.62 * u); tense(0.2, 0.2 + 0.35 * u); },
    eye: (u) => behind(rogues[0], 24 + 6 * u, 10, 22 - 4 * u), at: () => behind(rogues[0], -48, -3), rigid: true,
  },
  hunt: {
    words: 'You hunt them down, in the gap between the ships', seconds: 5, seat: true, top: 60,
    set: () => { stage(); bare(); rogues = gang(raid([-60, 40, 440], [50, 170, -420], [[34, 16, -10], [-30, -8, -16]])); flyBy(0.05, false); },
    fly: (u) => {
      const [r] = rogues; bare(); flyBy(0.05 + 0.5 * u, false); tense(0.45, 0.6);
      if (r.e.alive) f.position.copy(behind(r, 62, 2, -5)); f.velocity.set(0, 0, 0);
      if (r.e.alive) aim.copy(r.e.flight.position).addScaledVector(r.e.flight.velocity, 0.25); else aim.lerp(rogues[1].e.flight.position, 0.08);
      point(aim); sw.input.fire = u > 0.15 && u < 0.7;
      if (u > 0.5) { r.falls = true; r.e.dmg.hull = Math.min(r.e.dmg.hull, 1); r.e.dmg.shield = 0; }
    },
  },
  hot: {
    words: 'Each hit makes a ship angrier. Watch its guns', seconds: 6,
    set: () => stage(), fly: (u) => { clear(); sit(0, 300, 1200, [0, 0, 0]); tense(0.1, ease(u * 1.15)); },
    eye: (u) => at(50 - 30 * u, 230, 360 - 30 * u), at: () => at(430, 25, 0), rigid: true,
  },
  lost: {
    words: 'If one loses its temper, both open fire. You have lost', seconds: 6,
    set: () => { stage(); firing = true; }, fly: () => { clear(); sit(0, 14, 545, [0, 30, 0]); tense(1); },
    eye: (u) => at(-30 + 40 * u, 40, 640 - 30 * u), at: () => at(0, 40, 0), fov: 66, rigid: true,
  },
  won: {
    words: 'Hold on, and both lower their guns and turn away', seconds: 6,
    set: () => stage(), fly: (u) => { clear(); sit(0, 40, 620, [0, 0, 0]); for (const s of ships) { s.down.value = ease(u * 2.2); s.yaw = -s.sign * 1.05 * ease((u - 0.12) * 1.2); s.ahead = 150 * ease(u - 0.1); } tense(0.35 * (1 - ease(u * 2))); },
    eye: (u) => at(-60 + 60 * u, 150 + 110 * u, 1000 + 330 * u), at: () => at(0, 0, 0), fov: 58, rigid: true,
  },
};
