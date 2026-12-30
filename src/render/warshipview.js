// The warships that fly as bosses, in play (docs/superpowers/specs/2026-12-24-warship-bosses-design.md): each drawn whole
// (warship.js), its parts only places on it. What the sim's parts do shows on its fittings: a gun aims, its lamps light
// before its side fires, a rack's lids open, the beam's coils light, an Arsenal's launch doors swing as its rules have
// them (sim/launchdoors.js); a part that is lost burns, a slab and the prow fall away, its hull opens as it is worn down,
// and dying it breaks where the sim has it break (sim/breakup.js). A hull takes long to make, so it is built as any kit
// boss's is, a slice at a time from the moment it is said to be on its way (kitbuild.js); then it stands ready, on the
// graphics card too, before it is met.
import * as THREE from 'three';
import { ARSENAL } from '../gen/warships/arsenal.js';
import { CARRIERS, CARRIER_PAINTS } from '../gen/warships/carrier.js';
import { DEVILFISH } from '../gen/warships/devilfish.js';
import { GHOST } from '../gen/warships/ghost.js';
import { STORMFORT } from '../gen/warships/stormfort.js';
import { BARGE } from '../gen/warships/barge.js';
import { ORGAN, ORGAN_PAINTS } from '../gen/warships/organ.js';
import { ORGAN_RACKS } from '../gen/warships/organracks.js';
import { ORGAN_SATS } from '../gen/warships/organsats.js';
import { OVARCH } from '../gen/warships/ovarch.js';
import { MAELSTROM } from '../gen/warships/maelstrom.js';
import { PRISM, PRISM_SHIPS } from '../gen/warships/prism.js';
import { DREADNOUGHTS, DREADNOUGHT_PAINTS } from '../gen/warships/dreadnought.js';
import { FALLS, piecePose } from '../sim/breakup.js';
import { RACK_TELL, ROLL, gunWarning } from '../sim/dreadnought.js';
import { hatchOpen } from '../sim/arsenalfight.js';
import { BOSS_PHASES, bossForm, isShut, phaseOf } from '../sim/boss.js';
import { doorPose, gunsGlow } from '../sim/launchdoors.js';
import { HULK_FADE, HULK_LIFE } from '../sim/wreck.js';
import { createDevilfishView, devilfishDies, poseDevilfish } from './devilfishview.js';
import { createGhostView, falseEnds, ghostDies, poseGhost } from './ghostview.js';
import { peek, want } from './kitbuild.js';
import { HARD_GLOW, SEAL_GLOW } from './tells.js';
import { poseCarrier } from './carrierview.js';
import { createMaelstromView, maelstromDies, poseMaelstrom } from './maelstromview.js';
import { bargeSheds, poseBarge, rockBarge } from './bargeview.js';
import { createOrganMore, organDies, poseOrgan, rockOrgan } from './organview.js';
import { poseOvarch } from './ovarchview.js';
import { posePrism } from './prismview.js';
import { poseStormfort } from './stormfortview.js';
import { calm } from './playership.js';
import { createWarship } from './warship.js';

/** Where the Prism's hull opens as it is worn down, whole or apart: each of its three has only its own of these. */
const PRISM_WORN = [['shoulder', 0.8], ['wing-left', 0.65], ['flank', 0.5], ['spine', 0.42], ['wing', 0.36], ['shoulder-left', 0.32], ['flank-left', 0.22], ['root', 0.12], ['spine-left', 0.06]];
/** Where the Ghost's hull opens, and its false ghosts' with it. */
const GHOST_WORN = [['claw', 0.75], ['back', 0.5], ['flank', 0.25]];
/** Each warship boss's designs by form (1 where it has none), its holder's paints, `worn`: its hull opens at these scars as it falls to these shares, `apart`: the roles it comes apart into, whose hulls stand ready with its own, `with`: the drawings its `more` needs built with it, what else stands its fittings each frame (`pose`), what moves its hull off its place (`rock`), and what makes the rest of its picture, one for each (`more`). */
const WARSHIPS = {
  carrier: { designs: CARRIERS, paints: CARRIER_PAINTS, worn: [['belt', 0.6], ['belt-left', 0.6], ['stern', 0.45], ['stern-left', 0.45], ['island', 0.15], ['island-left', 0.15]], pose: poseCarrier },
  dreadnought: { designs: DREADNOUGHTS, paints: DREADNOUGHT_PAINTS, worn: [['citadel', 0.65], ['citadel-left', 0.65], ['stern', 0.45], ['stern-left', 0.45], ['tower', 0.15], ['tower-left', 0.15]] },
  arsenal: { designs: { 1: ARSENAL }, paints: {}, worn: [['belt', 0.6], ['belt-left', 0.6], ['stern', 0.45], ['stern-left', 0.45], ['bow', 0.15], ['bow-left', 0.15]] }, // nobody's: one paint
  ovarch: { designs: { 1: OVARCH }, paints: {}, worn: [['flank', 0.7], ['flank-left', 0.55], ['bow', 0.4], ['bow-left', 0.3], ['stern', 0.2], ['stern-left', 0.1]], pose: poseOvarch }, // the Bloom's: one paint
  maelstrom: { designs: { 1: MAELSTROM }, paints: {}, worn: [['belt', 0.75], ['belt-left', 0.6], ['shoulder', 0.45], ['shoulder-left', 0.3], ['stern', 0.2], ['stern-left', 0.1]], pose: poseMaelstrom, more: createMaelstromView, dies: maelstromDies }, // nobody's
  stormfort: { designs: { 1: STORMFORT }, paints: {}, worn: [['wall-1', 0.8], ['bastion-2', 0.66], ['wall-3', 0.52], ['keep', 0.4], ['bastion-1', 0.3], ['wall-2', 0.2], ['bastion-3', 0.1]], pose: poseStormfort },
  barge: { designs: { 1: BARGE }, paints: {}, worn: [['prow', 0.85], ['flank', 0.7], ['cells', 0.55], ['roof', 0.4], ['stern', 0.27], ['bridge', 0.14]], pose: poseBarge, rock: rockBarge, sheds: bargeSheds }, // the rogues': one paint
  organ: { designs: { 1: ORGAN }, paints: ORGAN_PAINTS, worn: [['blade', 0.88], ['stern', 0.7], ['cheek', 0.56], ['flank', 0.42], ['tower', 0.26], ['fang', 0.12]], pose: poseOrgan, rock: rockOrgan, more: createOrganMore, with: [ORGAN_SATS, ORGAN_RACKS], dies: organDies },
  prism: { designs: { 1: PRISM }, paints: {}, worn: PRISM_WORN, pose: posePrism, apart: Object.keys(PRISM_SHIPS) }, // nobody's
  ...Object.fromEntries(Object.entries(PRISM_SHIPS).map(([role, design]) => [role, { designs: { 1: design }, paints: {}, worn: PRISM_WORN, pose: posePrism }])),
  devilfish: { designs: { 1: DEVILFISH }, paints: {}, worn: [['shoulder', 0.75], ['haunch', 0.5], ['back', 0.25]], pose: poseDevilfish, more: createDevilfishView, dies: devilfishDies }, // the Bloom's: one paint
  ghost: { designs: { 1: GHOST }, paints: {}, worn: GHOST_WORN, pose: poseGhost, more: createGhostView, dies: ghostDies, apart: ['falseghost', 'falseghost'] }, // nobody's
  falseghost: { designs: { 1: GHOST }, paints: {}, worn: GHOST_WORN, pose: poseGhost, more: createGhostView, ends: falseEnds },
};
const MOST_FIRES = 260;      // tongues and trails: two of them burning from end to end
const DECK_TELL = 0.3;
const BAY_OPENS = 1.2, BAY_TELL = 2; // a carrier's bay rolls open this long, its lamps lighting this long before it launches
const OPENS = 0.3, SHUTS = 0.8; // a rack's lids open over the last this long of its tell, and shut in this long after
const FALLEN = 16, FADE = 2; // what falls off it drifts this long (s), shrinking away over its last this long…
const AWAY = [6, 9], TUMBLE = [0.12, 0.35]; // …going out from its side this fast (u/s), turning this fast (radians a second)
const SHOWN = 4;             // frames a hull made ahead is seen to before it is put by
const TINY = 1e-6;           // a hull made ahead is drawn this small for a frame, so it is on the graphics card before it is met

const range = ([lo, hi]) => lo + Math.random() * (hi - lo);
const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _way = new THREE.Vector3();

/** What a part's place on a warship answers to, as a drawn ship does: it draws nothing of its own. */
/** What is asked of anything drawn whole. */
export const PLACE = Object.freeze({ setEngines() {}, setGlow() {}, setPivot() {}, setPivotGlow() {}, setBrace() {}, setHeat() {}, setCloak() {}, dispose() {} });
/** The place of a warship's part, for a shield's flash or a gun's to sit on. */
export function warshipPart() {
  const pose = new THREE.Object3D();
  pose.userData = { ...PLACE };
  return pose;
}

/** Whether `ship` is drawn as a warship, and whether it is a part of one (a jump trap's joints are on a machine with no plan; an Organ's guard on its rail is a ship already). */
export const isWarship = (ship) => Boolean(ship.plan.warship);
export const onWarship = (ship) => (Boolean(ship.mount?.host.plan?.warship) && ship.mount.kind !== 'rail') || ship.role === 'walkerknee' || ship.role === 'walkergun' || ship.role === 'walkercore' || ship.role === 'divergun' || ship.role === 'divercore' || ship.role === 'fortfan' || ship.role === 'fortgun' || ship.role === 'fortcore'; // (a mini-boss's: walkerview.js, diverview.js and fortview.js draw it whole)

/** Whether `part` had flown off its place when it was lost, so that nothing burns there: an Organ's satellite out of its berth. */
const flownOff = (part) => part.ai.out > 0;
/** The parts that ride `ship`: its own, or those of its host that sit on it (a Prism's mirrors, on its Guard once it is apart). */
const partsOn = (ship) => (ship.falseOf ?? ship).parts ?? ship.mount?.host.parts?.filter((p) => p.mount.on === ship) ?? [];

/** Set `state`, a gun fitting's, as `pivot` of the sim's part there stands: a great gun's rest is out of its side, and one under the hull is upside down. */
export function aimed(fitting, { yaw, pitch }, state) {
  if (fitting.frame) { // drawn in the very frame the sim's part stands in (maelstromgun.js)
    state.yaw = yaw;
    state.pitch = pitch;
    return;
  }
  const over = fitting.kind === 'turret' && fitting.normal[1] < 0 ? -1 : 1;
  state.yaw = (fitting.kind === 'gun' ? fitting.yaw : 0) + over * yaw;
  state.pitch = over * pitch;
}

const ROLLS = 0.15; // a Dreadnought's jets light from this share of its fastest roll
/** How hard each of Dreadnought `ship`'s roll jets fires, 0 to 1, into `out`: those that turn it the way it is rolling, down one edge of its gun decks and up the other. */
export function rollLevels({ ai: { roll }, plan: { thrusters } }, out) {
  const level = Math.max(0, Math.abs(roll.rate) / ROLL.rate - ROLLS) / (1 - ROLLS);
  for (let i = 0; i < thrusters.length; i++) out[i] = thrusters[i].at[0] * thrusters[i].dir[1] * roll.rate < 0 ? Math.min(1, level) : 0;
  return out;
}

const TURN_BURN = 0.6;  // a ship coming about burns its engines this much longer
const SHUDDER = { time: 0.45, reach: 1.6 }; // s, and units either way

/** The warships under `group`. What of them burns (`fires`, at most `most` tongues and trails) is drawn with the fallen wrecks' fire (fallen.js). See the top of this file. */
export function createWarshipViews(group) {
  const views = new Map(), wrecks = [], loose = [], adrift = [], // (adrift: pieces broken off one that fights on, each flown by its role's `sheds`)
     fires = [], ending = []; // (ending: false ghosts torn or going out, whose hulls stand ready again after)
  const spares = []; // those that are coming, made ahead, and a hull put by while its own ship (`of`) is apart: `{ role, design, side, ship, more, shown, of }`

  const build = (role, design, side) => createWarship(design, { paints: WARSHIPS[role].paints[side] ?? {} });
  const moreOf = (role, ship, side) => WARSHIPS[role].more?.(group, ship, WARSHIPS[role].paints[side] ?? {}) ?? null;
  const designOf = (role, fit) => WARSHIPS[role].designs[fit];

  const drop = ({ ship, more }) => { ship?.dispose(); more?.dispose(); };
  const dropSpares = () => spares.splice(0).forEach(drop);
  /** View `v`'s hull: the one made ahead, if it is that one. */
  function dress(v) {
    const { role, side } = v.host;
    const at = spares.findIndex((s) => s.ship && s.design === v.design && s.side === side && (!s.of || s.of === v.host));
    if (at >= 0) {
      const [spare] = spares.splice(at, 1);
      v.ship = spare.ship;
      v.ship.object.scale.setScalar(v.design.unit);
      v.ship.object.position.set(0, 0, 0);
      v.ship.object.quaternion.identity();
      v.ship.object.visible = true;
      v.ship.veil(null);
      v.more = spare.more;
    } else {
      v.ship = build(role, v.design, side);
      v.more = moreOf(role, v.ship, side);
    }
    v.mesh.add(v.ship.object);
    v.rows = partsOn(v.host).map((part, i) => ({ part, fitting: v.design.fittings[i], state: v.ship.fittings[v.design.fittings[i].name], open: 0 }));
    v.reload = v.ship.fittings.reload ?? null; // an Arsenal's stern hatch, which is no part of the sim's
    for (const { part, fitting, state } of v.rows) {
      if (!part.alive && !state.gone && fitting.wound && !flownOff(part)) v.ship.hurt(fitting.name);
      else if (part.alive && state.gone) v.ship.mend(fitting.name); // mended while its hull was put by
    }
  }

  /** What `v` loses of fitting `name`: thrown off it, going out along `out` of its own frame. */
  function throwOff(v, name, out) {
    const { object, at, dispose } = v.ship.throwOff(name), { position, quaternion } = v.mesh;
    object.quaternion.copy(quaternion);
    object.position.copy(at).applyQuaternion(quaternion).add(position);
    group.add(object);
    const vel = _way.set(...out).setLength(range(AWAY)).applyQuaternion(quaternion).add(v.host.flight.velocity).clone();
    const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() + 0.5).normalize().applyQuaternion(quaternion);
    loose.push({ object, dispose, vel, axis, spin: range(TUMBLE) * (Math.random() < 0.5 ? -1 : 1), left: FALLEN, scale: object.scale.x });
  }

  /** What `v`'s ship has lost of its hull and fights on without (`plan.shed`) goes from what is drawn of it, once. */
  function lose(v) {
    const { host, ship } = v;
    if (host.plan.shed === undefined || v.shed) return;
    v.shed = ship.shed(host.plan.shed);
    group.add(v.shed.object);
    const goes = WARSHIPS[host.role].sheds(host);
    ship.hurt(goes.opens);
    adrift.push({ ...v.shed, ...goes, unit: ship.design.unit });
  }

  /** The state of `row`'s fitting this frame. */
  function work({ part, fitting, state }, v, time, dt, recoil) {
    const { host } = v;
    if (part.pivots.length) {
      aimed(fitting, part.pivots[0], state);
      state.kick = recoil(time - part.pivots[0].fired);
      if (host.ai.doors) state.heat = part.ai.bears && !(part.stun > 0) ? gunsGlow(host.ai.doors) : 0; // its muzzles before they fire together
    }
    if (fitting.kind === 'turret' && part.role === 'deckgun') { // a deck gun's muzzles glow before each shot
      const firing = time - part.pivots[0].fired < 1.5;
      state.heat = firing ? Math.min(1, Math.max(0, 1 - part.fireCooldown / DECK_TELL)) : 0;
    } else if (fitting.kind === 'gun') state.heat = gunWarning(part, time);
    else if (fitting.kind === 'rack') {
      const left = Number.isFinite(phaseOf(host).salvo) ? host.ai.salvo : Infinity;
      state.heat = Math.min(1, Math.max(0, 1 - left / RACK_TELL));
      state.open = left < OPENS ? Math.min(1, state.open + dt / OPENS) : Math.max(0, state.open - dt / SHUTS);
    } else if (fitting.kind === 'bay') {
      const open = isShut(part) ? 0 : 1;
      state.open = open > state.open ? Math.min(open, state.open + dt / BAY_OPENS) : open;
      state.heat = open ? Math.min(1, Math.max(0, 1 - part.ai.timer / BAY_TELL)) : 0;
    } else if (fitting.kind === 'bridge') { // its shutters drop as its stage comes, and the glass is lit
      state.open = isShut(part) ? 0 : Math.min(1, state.open + dt / BAY_OPENS);
      state.heat = state.open;
    } else if (fitting.kind === 'core') {
      const { beam } = host.ai;
      state.heat = beam.mode === 'idle' ? Math.max(0, state.heat - dt / SHUTS) : beam.mode === 'charge' ? beam.charge : 1;
    } else if (fitting.kind === 'frame') doorPose(host.ai.doors, fitting.door, state);
    else if (fitting.kind === 'hatch') state.open = state.heat = hatchOpen(host, fitting.name === 'hatch-1' ? 0 : 1);
    else if (fitting.kind === 'rockets') state.heat = host.ai.lane.tell > 0 || host.ai.lane.firing ? 1 : 0;
  }

  return {
    fires, most: MOST_FIRES,
    /** The hull boss `role` of `side` comes in at `curve` is to be built, and to stand ready; nothing for a boss that is no warship. */
    want(role, curve, side) {
      if (!WARSHIPS[role]) return;
      dropSpares();
      const after = (WARSHIPS[role].apart ?? []).map((ship) => [ship, designOf(ship, 1)]);
      for (const [its, design] of [[role, designOf(role, bossForm(role, curve)?.fit ?? 1)], ...after]) {
        want({ warship: design }, true);
        for (const beside of WARSHIPS[its].with ?? []) want({ warship: beside }, true);
        spares.push({ role: its, design, side, ship: null, more: null, shown: 0 });
      }
    },
    /** The hull that is coming, once its shape is built (kitbuild.js), stands ready. */
    ready() {
      const spare = spares.find((s) => !s.ship && [s.design, ...(WARSHIPS[s.role].with ?? [])].every((d) => peek({ warship: d }, true)));
      if (!spare) return;
      spare.ship = build(spare.role, spare.design, spare.side);
      spare.ship.object.scale.setScalar(TINY);
      for (const m of spare.ship.object.children) m.frustumCulled = false;
      spare.more = moreOf(spare.role, spare.ship, spare.side);
      group.add(spare.ship.object);
    },
    /** Warship `ship`, come into the sector: what stands for it in the scene, as a drawn ship does. */
    add(ship) {
      const mesh = new THREE.Group(), design = designOf(ship.role, ship.plan.warship), v = { host: ship, mesh, design, ship: null, rows: [], bare: false, worn: 0, scars: WARSHIPS[ship.role].worn.filter(([name]) => [...design.fittings, ...design.scars].some((f) => f.name === name)), more: null };
      mesh.name = design.id;
      mesh.userData = {
        ...PLACE,
        setEngines: (l) => v.ship.flame.userData.set(l * design.look.flame.burn * (1 + TURN_BURN * (v.host.ai.course?.turning ?? 0))),
        ...(design.flies && { setFlight: (want, dt) => v.ship.fly(want, dt) }),
        setBrace: (level, sealed = false, flash = 1) => v.ship.brace.copy(sealed ? SEAL_GLOW : HARD_GLOW).multiplyScalar(level * flash),
        dispose() {
          views.delete(ship.id);
          if (ship.alive && ship.split) { // it has come apart, and may be whole again: its hull is put by, as hurt as it is
            v.ship.object.visible = false;
            group.add(v.ship.object);
            spares.push({ role: ship.role, design, side: ship.side, ship: v.ship, more: v.more, shown: SHOWN, of: ship });
          } else if (WARSHIPS[ship.role].ends) {
            v.ship.object.position.copy(mesh.position);
            v.ship.object.quaternion.copy(mesh.quaternion);
            group.add(v.ship.object);
            ending.push(v);
          } else drop(v);
        },
      };
      views.set(ship.id, v);
      dress(v);
      return mesh;
    },
    /** Its part `part` is lost: a slab, a plate, a mirror or a storm coil's stack falls away, anything else burns where it stood. */
    lost(part) {
      for (const f of views.values()) if (f.host.falseOf === part.mount.host) f.ship.hurt(f.rows.find((r) => r.part === part).fitting.name); // its images are as hurt as it is
      const v = views.get((part.mount.on ?? part.mount.host).id), row = v?.rows.find((r) => r.part === part);
      if (!row || row.state.gone || !part.mount.host.alive || !row.fitting.wound || flownOff(part)) return;
      if (part.role === 'frame') v.shudder = SHUDDER.time;
      if (['slab', 'stormcoil', 'plate', 'mirror'].includes(row.fitting.kind)) throwOff(v, row.fitting.name, row.fitting.normal);
      else v.ship.hurt(row.fitting.name);
    },
    /** Warship `id` is down, in `fall` (sim/breakup.js): it is drawn from here as that falls. */
    fell(id, fall) {
      const v = views.get(id);
      views.delete(id);
      if (!v) return;
      lose(v); // (it may go down in the step it lost it in)
      v.ship.veil(null);
      v.ship.flame.visible = false;
      v.ship.brace.setScalar(0);
      group.add(v.ship.object);
      const { dies } = WARSHIPS[v.host.role], more = v.more?.falls ? v.more : null; // what is drawn besides its hull that goes down with it
      wrecks.push({ ship: v.ship, fall, pieces: null, dies, more });
      v.ship = null; // no more its mesh's to dispose of
      if (more) v.more = null;
      if (WARSHIPS[v.host.role].apart?.some((role) => WARSHIPS[role].ends)) for (let i = spares.length - 1; i >= 0; i--) if (WARSHIPS[spares[i].role].ends) spares.splice(i, 1).forEach(drop); // no more of its images are to come
    },
    /** A frame on, once every ship stands where it is drawn: `time` the sim's, `recoil(age)` a barrel's (actors.js), `you` where you are, `poseOf(ship)` where any stands. */
    update(dt, time, recoil, you, poseOf) {
      fires.length = 0;
      const lost = spares.findIndex((s) => s.of && !s.of.alive); // its ship went down apart
      if (lost >= 0) spares.splice(lost, 1).forEach(drop);
      for (const spare of spares) if (spare.ship && spare.shown < SHOWN) { // drawn as it will be, and under its veil if it has one, then put by
        if (spare.shown === 2 && spare.design.veil) spare.ship.veil(0);
        else if (spare.shown > 1) spare.ship.object.visible = false;
        spare.shown++;
      }
      for (const v of views.values()) {
        const { host, ship } = v, { dmg } = host.falseOf ?? host, share = dmg.hull / dmg.hullMax;
        if (v.shudder > 0) { // a rack blown: it shakes where it is, and keeps its way
          v.shudder = Math.max(0, v.shudder - dt);
          const a = SHUDDER.reach * (v.shudder / SHUDDER.time);
          ship.object.position.set(a * Math.sin(v.shudder * 61), a * Math.sin(v.shudder * 47), 0);
        }
        for (const row of v.rows) if (row.part.alive) work(row, v, time, dt, recoil);
        if (!v.bare && host.phase >= (host.plan.bareAt ?? BOSS_PHASES[host.role]?.length)) {
          v.bare = true;
          for (const f of v.design.fittings) if (f.kind === 'prow') throwOff(v, f.name, [f.normal[0], 0.15, -0.5]);
          if (ship.fittings.strike) ship.fittings.strike.gone = true; // a carrier's lamps go with its catapults
        }
        if (v.reload) doorPose(host.ai.doors, null, v.reload);
        for (; v.worn < v.scars.length && share <= v.scars[v.worn][1]; v.worn++) ship.hurt(v.scars[v.worn][0]);
        WARSHIPS[host.role].pose?.(ship.fittings, v.rows, host, time);
        WARSHIPS[host.role].rock?.(ship.object, host, time, calm());
        lose(v);
        v.more?.update(v, time, you, poseOf);
        ship.pose();
        ship.update(dt);
        if (!v.more?.dark) fires.push(...ship.fires);
      }
      for (let i = ending.length - 1; i >= 0; i--) {
        const v = ending[i];
        if (WARSHIPS[v.host.role].ends(v, dt, time)) continue;
        ending.splice(i, 1);
        v.ship.object.visible = false;
        if (v.host.falseOf.alive) spares.push({ role: v.host.role, design: v.design, side: v.host.side, ship: v.ship, more: v.more, shown: SHOWN });
        else drop(v);
      }
      for (let i = adrift.length - 1; i >= 0; i--) {
        const a = adrift[i], { object } = a, left = a.till - time;
        if (left > 0) {
          a.pose(time, object.position, object.quaternion);
          object.scale.setScalar(a.unit * Math.min(1, left / a.fades));
          continue;
        }
        a.gone();
        adrift.splice(i, 1);
      }
      for (let i = loose.length - 1; i >= 0; i--) {
        const l = loose[i];
        l.left -= dt;
        if (l.left <= 0) {
          l.dispose();
          loose.splice(i, 1);
          continue;
        }
        l.object.position.addScaledVector(l.vel, dt);
        l.object.quaternion.premultiply(_q.setFromAxisAngle(l.axis, l.spin * dt));
        l.object.scale.setScalar(l.scale * Math.min(1, l.left / FADE));
      }
      for (let i = wrecks.length - 1; i >= 0; i--) {
        const { ship, fall } = wrecks[i], left = fall.time + HULK_LIFE.big - time;
        if (left <= 0) {
          wrecks.splice(i, 1).forEach(drop);
          continue;
        }
        if (time < fall.time + fall.parts) {
          wrecks[i].dies?.(ship, time - fall.time, wrecks[i].more);
          piecePose(fall, 0, time, _p, ship.object.quaternion);
          ship.object.position.copy(fall.pieces[0].center).applyQuaternion(ship.object.quaternion).negate().add(_p);
        } else {
          if (!wrecks[i].pieces) {
            wrecks[i].pieces = ship.breakUp();
            wrecks[i].more?.dispose(); // over by now: its end is before the hull's breaking
            wrecks[i].more = null;
            for (const p of wrecks[i].pieces) group.add(p.object);
          }
          wrecks[i].pieces.forEach(({ object, at }, n) => {
            piecePose(fall, n, time, _p, object.quaternion);
            object.position.copy(at).sub(fall.pieces[n].center).applyQuaternion(object.quaternion).add(_p);
            object.scale.setScalar(ship.design.unit * Math.min(1, left / HULK_FADE));
          });
        }
        ship.update(dt);
        if (left > HULK_FADE) fires.push(...ship.fires);
      }
    },
    /** Where the stars are bent, seen from `eye`, by a ship that hides (backdrop.js `bend`): into `out`, and whether they are. */
    bends(eye, out) {
      for (const v of views.values()) if (v.more?.bends?.(v, eye, out)) return true;
      return false;
    },
    dispose() {
      for (const l of loose) l.dispose();
      wrecks.forEach(drop);
      ending.forEach(drop);
      dropSpares();
    },
  };
}
