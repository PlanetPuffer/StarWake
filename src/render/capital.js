// How a capital ship is drawn (see sim/capital.js and gen/capitalplan.js), in its own colours, over the very solids it collides
// as, so every gap drawn is a gap to fly through. What a design draws of its own is its DETAIL: a navy's hull by the ship kit
// (platedship.js, for talonship.js and bastionship.js), its plate worn as the bosses' (ironhull.js), a Hive-ark's by hiveark.js.
// Its guns stand on it (main batteries drawn over their own solids, point-defence mounts and terrace batteries at their mount
// points). All of it is merged into one geometry painted by vertex colour; its lights (engine mouths, bay lamps and glow,
// running lights, strip lights, the Bastion's forge) into a second; and a Bastion's bay doors, each two halves that
// slide apart into the decks over and under its bay as the sim opens it. Its windows, the insides of its bays, its
// lamps and what it does as a fight comes to it are capitallife.js's: a draw each (what moves round it, capitaltraffic.js's,
// rides in the bays' and the lamps'). At low quality it is drawn plainer,
// its windows nobody behind them. It arrives from hyperspace as
// other ships do, at its size: drawn sliding in along its heading from three lengths behind its spot, braking hard into
// it, streaks of light laid along the way its stern and widest flanks came, and flashes along its length as it arrives.
// One carrying its parts (see sim/capitalraid.js) has its point-defence and terrace mounts bare, its live turrets drawn
// apart (see turrets.js and actors.js), and no parked craft in its bays; crippled, its marker lamps go dark. A section
// fallen goes dead: its paint dull and dark, its lights and windows out (see capitallife.js). A section still
// shielded wears a sleeve (see shield.js), a draw of its own. Where its last parts broke it burns (see breach.js), in the
// draws it has.
import * as THREE from 'three';
import { inOneGo } from '../core/steps.js';
import { BASTION_DETAIL } from './bastionship.js';
import { MERIDIAN_DETAIL } from './talonship.js';
import { asIron, asPlate, ironMaterial } from './ironhull.js';
import { HIVE_DETAIL, createBreath, createIris, growthMaterial, hulkPieces } from './hiveark.js';
import { addFill, FILL_FACING } from './fill.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED } from '../sim/capital.js';
import { hullOf, hullPoint } from '../sim/boss.js';
import { APPROACH_RANGE } from '../sim/landing.js';
import { slideShare } from './arrival.js';
import { lookOf } from './capitallook.js';
import { growthOf } from './hivegrowth.js';
import { inScar, layScars, scarsOf } from './capitalscars.js';
import { BREACH, EMBER, FIRE_LIGHT, firePoints } from './breach.js';
import { FLAME, FLAME_WIDTH, easeFlame, flameLength, flameStretch } from './flames.js';
import { flameGeometry, flameMaterial } from './ships.js';
import { createShield, ripplePoint, shieldMaterial, OWN_SHARE } from './shield.js';
import { shielded, works } from '../sim/capitalraid.js';
import { BAY_FAR, DEAD, LAYER, bayMaterial, boxBatch, buildBays, buildLamps, buildWindows, createLife, drawnBack, lampList, lifeUniforms, scatter as hash, sectionLit, windowMaterial, LAMP } from './capitallife.js';
import { craftLamps, layTraffic } from './capitaltraffic.js';
import { HEAT_GLOW, HEAT_POSITION, createGunHeat, heatOf } from './gunheat.js';
import { MOUNT_HEAD, MOUNT_NORMAL, MOUNT_PAINT, MOUNT_POSITION, barrelCode, createBatteries, houseCode, poseSolid } from './batteries.js';
import { mainGuns } from '../sim/mainguns.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { createBeacons, createPointGuns, pointMounts } from './pointguns.js';
import { mainPieces, mountPieces, sectionGun } from './capitalguns.js';

const GLOW_BOOST = 2.2;
const SIDES = { high: 64, low: 24 }; // a round part's sides
const STREAK_RADIUS = 50;            // its streaks are laid as a ship of this radius lays one
const FLASH_RADIUS = 80;             // and it arrives with flashes this size, at its nose, middle and stern
const SECTION_SCORCH = 0.4;          // a broken capital's sections are its colours darkened by fire this much
/** Seconds between its marker lamps' flashes. */
export const CAPITAL_LAMP_PERIOD = 1.6;
const LAMP_FLASH = 0.25;             // seconds a flash takes to fade
/** How far short of its height a door's halves are drawn sliding open (see setDoors). */
export const DOOR_LIP = 2 * LAYER;
/** What a capital's flames are read against: its own slow cruise, with no boost and no surge (see flames.js). */
const CRUISE = Object.freeze({ minSpeed: 0, maxSpeed: CAPITAL_SPEED, boostSpeed: CAPITAL_SPEED, accel: 0 });
const _m = new THREE.Matrix4();
const _size = new THREE.Vector3();
const _unturned = new THREE.Quaternion();
const _back = new THREE.Vector3();
const _p = new THREE.Vector3();
/** How far behind its spot a capital ship of `length` is drawn with `left` seconds of its arrival to go. */
export const capitalSlide = (left, length) => 3 * length * slideShare(left, CAPITAL_ARRIVAL);

/** How bright its marker lamps are (0.15 to 1) `time` seconds on: a flash at the start of each period, fading fast. */
export function lampPulse(time) {
  const into = time - Math.floor(time / CAPITAL_LAMP_PERIOD) * CAPITAL_LAMP_PERIOD;
  return 0.15 + 0.85 * Math.max(0, 1 - into / LAMP_FLASH) ** 2;
}

/** Paint every vertex of `g` `color`. */
function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

/** `g` with nothing on it that only a worn plate's shader reads (see ironhull.js). */
function plain(g) {
  for (const name of Object.keys(g.attributes)) if (!PLAIN.has(name)) g.deleteAttribute(name);
  return g;
}
const PLAIN = new Set(['position', 'normal', 'color', 'aGun', 'aGlow']);

/** Say of every vertex of `g` what `code` says (see batteries.js houseCode and barrelCode; 0: the hull). */
function aGun(g, code) {
  g.setAttribute('aGun', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(code), 1));
  return g;
}

const block = (hx, hy, hz) => new THREE.BoxGeometry(2 * hx, 2 * hy, 2 * hz);

/**
 * `material` with a fill (a plan's `fill`): a share of its own paint given off as light, most from what faces the view.
 * Space lights a shaded flank with next to nothing, so a dark hull's would show as black; this tells its faces, seams
 * and bronze apart there, and hardly shows where the star lights it.
 */
function filled(material, fill) {
  material.userData.fill = { value: fill };
  material.onBeforeCompile = fillPatch;
  return material;
}
function fillPatch(shader) { // one function for every fill, so they share one program (as ships.js rimPatch)
  addFill(shader, this.userData.fill, `0.4 + 0.6 * ${FILL_FACING}`);
  // Its main batteries are part of the one mesh, posed here (see batteries.js); what is painted on them goes with them.
  // A fallen section's paint goes dull and dark, its colours all but gone, its shape still read by the fill.
  Object.assign(shader.uniforms, this.userData.uniforms);
  shader.uniforms.uDeadPaint = this.userData.dead;
  shader.uniforms.uDeadGrey = this.userData.deadGrey;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vShipAt;\nattribute float aGlow;\nvarying float vGlow, vHeat;\nuniform float uHeat;${MOUNT_HEAD}`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOUNT_NORMAL}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vShipAt = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;
#else
  vShipAt = position;
#endif
  vGlow = aGlow; // a gun's lamps; 0 on all else, which has no such thing
  ${MOUNT_POSITION}
  ${HEAT_POSITION}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vShipAt;\nvarying float vGunDead, vGlow, vHeat;\nuniform float uDeadPaint, uDeadGrey, uTime;${DEAD}${BREACH}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
  vec4 breach = breachAt( vShipAt, uTime ); // where it is broken and burning (see breach.js)
  ${MOUNT_PAINT} // a battery knocked out
  vec3 firelit = diffuseColor.rgb;
  {
    float dead = sectionDead( vShipAt.z );
    vec3 grey = vec3( dot( diffuseColor.rgb, vec3( 0.25, 0.6, 0.15 ) ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, grey, uDeadGrey ) * uDeadPaint, dead );
    diffuseColor.rgb *= ( 1.0 - 0.88 * breach.x ) * ( 1.0 - 0.8 * breach.y );
  }`)
    // The fire lights the plate round it, shaded side and dead section alike, and the torn edges glow.
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * vGlow * ${LAMP_GLOW.toFixed(1)};
  ${HEAT_GLOW}
  totalEmissiveRadiance += ( 0.25 + firelit ) * ( 1.0 - 0.75 * breach.x ) * ${FIRE_LIGHT} * 0.9 * breach.w + ${EMBER} * breach.z;`);
}
/** How bright a gun's lamps burn over its paint, as a kit ship's gun's do (raiderlook.js gunLook). */
const LAMP_GLOW = 2;
/** How much of its paint a fallen section keeps. */
const DEAD_PAINT = Object.freeze({ meridian: 0.3, bastion: 0.3, hiveark: 0.5 });
/** …and how far its colour goes grey: a dead body keeps more of its own than a dead hull. */
const DEAD_GREY = Object.freeze({ meridian: 0.85, bastion: 0.85, hiveark: 0.45 });
function painted(material, fill, design, uniforms) {
  const { uCut, uDead, uTime, uBurning, uBreach, uBreachUp, uScars, uScar, uGunPivot, uGunUp, uGunFwd, uGunPose, uHeat } = uniforms;
  material.userData.uniforms = { uCut, uDead, uTime, uBurning, uBreach, uBreachUp, uScars, uScar, uGunPivot, uGunUp, uGunFwd, uGunPose, uHeat };
  material.userData.dead = { value: DEAD_PAINT[design] };
  material.userData.deadGrey = { value: DEAD_GREY[design] };
  return filled(material, fill);
}
const hullMaterial = (fill, design, uniforms) => painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }), fill, design, uniforms);
const doorMaterial = (color, fill, design, uniforms) => painted(new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.35 }), fill, design, uniforms);

/** Hidden meshes in every material a capital is drawn in, for the view to compile as it is built: one arriving mid-fight then compiles nothing. */
export function capitalSwatches() {
  const object = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), uniforms = lifeUniforms({ doors: [] }, { min: { z: 0 }, max: { z: 1 } });
  object.visible = false;
  box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(box.attributes.position.count * 3).fill(1), 3));
  const hull = new THREE.Mesh(box, hullMaterial(0, 'meridian', uniforms)), doors = new THREE.InstancedMesh(box, doorMaterial(0xffffff, 0, 'bastion', uniforms), 1);
  const sleeve = new THREE.Mesh(box, shieldMaterial());
  const lights = new THREE.Mesh(box, sectionLit(lightsMaterial(), uniforms));
  const windows = new THREE.Mesh(box, windowMaterial('meridian', { window: 0xffffff }, 0, uniforms)), bays = new THREE.Mesh(box, bayMaterial(uniforms));
  const lamps = buildLamps([{ pos: [0, 0, 0], color: 0xffffff, size: 1, kind: 0, phase: 0, bay: -1 }], uniforms, 0);
  const flames = new THREE.InstancedMesh(flameGeometry(), flameMaterial(new THREE.Color(1, 1, 1)), 1);
  const grown = ['high', 'low'].map((quality) => new THREE.Mesh(box, growthMaterial(hullMaterial(0, 'hiveark', uniforms), quality)));
  const iron = new THREE.Mesh(asIron(box.clone()), ironMaterial(hullMaterial(0, 'bastion', uniforms), []));
  const ironDoors = new THREE.InstancedMesh(iron.geometry, ironMaterial(doorMaterial(0xffffff, 0, 'bastion', uniforms), []), 1);
  object.add(iron, ironDoors, hull, doors, lights, windows, bays, lamps, flames, sleeve, ...grown);
  return {
    object,
    dispose() {
      doors.dispose();
      flames.dispose();
      flames.geometry.dispose();
      lamps.geometry.dispose();
      box.dispose();
      iron.geometry.dispose();
      for (const mesh of object.children) mesh.material.dispose();
    },
  };
}

/** The material of its lights, before their power (see capitallife.js sectionLit). */
function lightsMaterial() {
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  glow.color.setScalar(GLOW_BOOST);
  return glow;
}

/** A flame at each engine mouth, as wide as the mouth, all in one draw (lengths: see setFlames). */
function flameMesh(plan) {
  const mesh = new THREE.InstancedMesh(flameGeometry(), flameMaterial(new THREE.Color(plan.colors.engine)), plan.engines.length);
  mesh.name = 'flames';
  mesh.frustumCulled = false; // its instances reach well past the mouths
  return mesh;
}

/**
 * A capital mesh's flames at flame `length` (see flames.js), on a ship of `radius`; a mouth whose engine part (in
 * `engines`, in the plan's order; none: it carries no parts) is broken, or under repair, burns nothing.
 */
export function setFlames(group, length, radius, engines = null) {
  const mesh = group.userData.flames, stretch = flameStretch(radius);
  mesh.userData.specs.forEach((e, i) => {
    const on = !engines?.[i] || works(engines[i]), wide = on ? 2 * e.radius : 0;
    _size.set(wide, wide, (wide / FLAME_WIDTH) * length * stretch);
    mesh.setMatrixAt(i, _m.compose(_p.set(e.pos[0], e.pos[1], e.pos[2] + LAYER), _unturned, _size));
  });
  mesh.instanceMatrix.needsUpdate = true;
}

/** What each design draws of its own: its markings, structure, lights and marker lamps. */
const DETAIL = { meridian: MERIDIAN_DETAIL, bastion: BASTION_DETAIL, hiveark: HIVE_DETAIL };

/**
 * A capital ship's mesh from its plan at `quality` ('high' or 'low'), in its plan's colours: its `hull`, its `lights`,
 * its `windows`, its `bays`' insides (not drawn from far off) and its `lamps`, a draw each (see capitallife.js), its
 * `flames` (see setFlames), and one more, `doors`, for a plan with bay doors (posed shut, see setDoors), or `shutters` (see setShutters); `userData`
 * counts its `windows` and gun `mounts` drawn and holds the `uniforms` its life is drawn with. Without `pd`,
 * it carries its parts (see sim/capitalraid.js): its point-defence and terrace mounts are left bare, live turrets drawn
 * apart there, and its bays hold no craft. `improved` says what of it is (`{ levels, dark }`, and of a ship met
 * as an enemy `{ own, laidUp, scars }`: see capitallook.js, capitalscars.js; of a living one, hivegrowth.js), in the same draws, or null.
 */
export const buildCapitalMesh = (plan, quality, pd, improved) => inOneGo(capitalMeshSteps(plan, quality, pd, improved));

/** An improvement's piece (see capitallook.js), painted. */
function lookPiece({ color, at, half, on }, colors) {
  const g = paint(block(...half), colors[color] ?? color).translate(...at);
  g.userData.at = new THREE.Vector3(...on);
  return g;
}

/** Put out what of the lights `g` lies in one of `scars`. */
function unlit(g, scars) {
  const { position, color } = g.attributes;
  for (let i = 0; i < position.count; i++) if (inScar(scars, position.getX(i), position.getY(i), position.getZ(i))) for (let k = 0; k < 3; k++) color.array[3 * i + k] *= UNLIT;
}

/** An unlit light keeps this share of its colour. */
const UNLIT = 0.05;
/** Put out the lights of the improvements of capital mesh `group` whose parts are among `dark`, and light the others'. */
export function setDark(group, dark) {
  const { added, lit } = group.userData, { color } = lit.geometry.attributes;
  for (const { of, start, own } of added) {
    const k = dark.includes(of) ? UNLIT : 1;
    for (let i = 0; i < own.length; i++) color.array[start + i] = own[i] * k;
  }
  color.needsUpdate = true;
}

/** buildCapitalMesh in steps (see core/steps.js): it takes too long for one frame. */
function* capitalMeshSteps(plan, quality = 'high', pd = true, improved = null) {
  const sides = SIDES[quality] ?? SIDES.high, high = quality === 'high', colors = plan.colors, detail = DETAIL[plan.design];
  const ship = { hull: hullOf(plan), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }; // its own frame
  const uniforms = lifeUniforms(plan, ship.hull), pieces = lookOf(plan.design, improved?.levels ?? {}, improved ?? {}), grew = plan.living ? yield* growthOf(improved?.levels ?? {}, high) : null;
  const worn = Boolean(plan.paints) && high; // its plate worn as the bosses' (see ironhull.js)
  if (detail.prepare) yield* detail.prepare(quality);
  // A living one is not a navy's plating: its whole hull is its own to draw (see hiveship.js), none of it from its solids.
  const mains = plan.living ? [] : mainGuns(plan);
  // A living one without its parts wears them all the same, its spitters' heads posed as a navy's mounts are.
  const bare = pd && plan.living ? detail.grown(plan, (i) => barrelCode(mains.length + i)) : null;
  yield;
  // A main battery is its gun's to draw, not its solids' (see gunsMesh).
  const hullPieces = [...(bare?.hull ?? [])];
  yield;
  // Its guns ride in the hull's mesh (see hullMesh): the far ones before the hull, the near ones after it.
  const gunsAt = (fine) => (plan.living ? [] : [...mainPieces(plan, mains, fine, houseCode, barrelCode), ...mountPieces(plan, pd ? pointMounts(plan) : [], mains.length, fine, houseCode, barrelCode)]);
  const farGuns = gunsAt(false);
  yield;
  const nearGuns = high ? gunsAt(true) : [];
  yield;
  hullPieces.push(
    ...detail.structure(plan, quality, sides, colors),
    ...pieces.hull.map((p) => (worn ? asPlate(lookPiece(p, colors)) : lookPiece(p, colors))),
  );
  yield;
  for (const g of [...hullPieces, ...nearGuns, ...farGuns]) if (worn) asIron(g); else plain(g);
  for (const g of hullPieces) if (!g.attributes.aGun) aGun(g, 0); // every piece alike, to merge
  const lids = detail.lids?.(quality) ?? null;
  if (lids) aGun((worn ? asIron : plain)(lids.plate) ?? lids.plate, 0);
  for (const g of lids ? [...hullPieces, lids.plate] : hullPieces) g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const group = new THREE.Group();
  group.name = 'capital';
  const paintwork = hullMaterial(plan.fill, plan.design, uniforms);
  const hull = hullMesh(farGuns, hullPieces, nearGuns, worn ? ironMaterial(paintwork, detail.soot()) : paintwork);
  const shutters = lids ? shutterMesh(lids, hull.material) : null;
  const tears = plan.shells ? (mesh, geometries) => { mesh.userData.pieces = piecesOf(geometries, detail); } : () => {}; // which of its pieces each triangle is of (see stripPiece)
  tears(hull, [...farGuns, ...hullPieces, ...nearGuns]);
  yield;
  const glow = lightsMaterial();
  const glows = [...detail.lights(plan, sides, colors), ...(bare?.lights ?? [])], added = [];
  let at = glows.reduce((n, g) => n + g.attributes.color.array.length, 0); // where each of what is added lies in the merged colours
  for (const { of, piece: g } of [...pieces.lit.map((p) => ({ of: p.of, piece: lookPiece(p, colors) })), ...(grew?.lights ?? [])]) {
    glows.push(g);
    added.push({ of, start: at, own: g.attributes.color.array });
    at += g.attributes.color.array.length;
  }
  const scars = scarsOf(plan, improved?.scars ?? []);
  layScars(uniforms, scars);
  if (scars.length > 0) for (const g of glows) unlit(g, scars);
  for (const g of glows) g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(g.userData.keep ? 1 : 0), 1));
  const lights = new THREE.Mesh(mergeGeometries(glows), sectionLit(glow, uniforms));
  lights.name = 'lights';
  tears(lights, glows);
  yield;
  const panes = buildWindows(plan, ship);
  const windows = new THREE.Mesh(panes.geometry, windowMaterial(plan.design, colors, plan.fill, uniforms));
  windows.name = 'windows';
  if (plan.shells) windows.userData.pieces = panesOf(panes.geometry, detail);
  windows.renderOrder = -2; // after all that is solid, before any smoke (-1, see effects.js) or glow, which lie over it
  yield;
  // Without parts, what moves round it rides in the same mesh (see capitaltraffic.js), posed far from where it is built.
  // A living one has no bays' insides, craft, crews or running lights (see gen/hiveplan.js).
  const marks = detail.lamps(plan);
  const running = plan.living ? marks.map((pos) => ({ pos, kind: LAMP.marker, color: colors.marker, size: 2.4, phase: 0, bay: -1 })) : lampList(plan, ship.hull, marks, quality);
  const lamps = buildLamps([...(!pd ? firePoints(quality, hash) : plan.living ? [] : craftLamps(plan, high, hash)), ...running], uniforms, ship.hull.reach);
  yield;
  group.add(hull, lights, windows, ...(plan.living ? [] : [bayInsides(plan, pd, high, uniforms, ship.hull.reach)]), lamps);
  yield;
  if (plan.living) {
    const growth = new THREE.Mesh(mergeGeometries([...detail.growth(plan, quality), ...grew.grown.map((p) => p.piece)]), growthMaterial(hullMaterial(plan.fill, plan.design, uniforms), quality));
    growth.name = 'growth';
    group.add(growth);
    yield;
  }
  const doors = plan.doors.length ? doorMesh(plan, uniforms, worn) : null;
  if (doors) group.add(doors);
  if (shutters) group.add(shutters);
  const flames = flameMesh(plan);
  flames.userData.specs = plan.engines;
  group.add(flames);
  group.userData = { windows: panes.windows, mounts: plan.mounts.length, uniforms, lights: glow, doors, shutters, flames, lit: lights, added };
  setDark(group, improved?.dark ?? []);
  if (doors) setDoors(group, plan.doors.map(() => 0));
  setFlames(group, FLAME.top, ship.hull.reach); // at its cruise until the view reads its speed
  return group;
}

/**
 * The hull's mesh, its guns in it: `far` then `hull` then `near` in one geometry, of which each frame draws the hull with
 * its near guns up close, or its far ones from GUNS_FAR off (with no near ones, always): a gun costs no draw.
 */
function hullMesh(far, hull, near, material) {
  const corners = (pieces) => pieces.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count), 0);
  const geometry = mergeGeometries([...far, ...hull, ...near]), ahead = corners(far), body = corners(hull), after = corners(near);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'hull';
  const draw = (close) => geometry.setDrawRange(close ? ahead : 0, body + (close ? after : ahead));
  mesh.userData.gunCorners = [[0, ahead], [ahead + body, ahead + body + after]]; // which of its corners are its guns'
  draw(after > 0);
  if (after > 0) {
    const at = new THREE.Vector3();
    mesh.onBeforeRender = (renderer, scene, camera) => draw(at.setFromMatrixPosition(mesh.matrixWorld).distanceToSquared(camera.position) < GUNS_FAR ** 2);
  }
  return mesh;
}
const GUNS_FAR = 900; // how far off its middle the camera takes its guns' far versions: past anything of its hull

/** Its bays' insides, a few pixels from far off; without parts, what moves round it rides in the same mesh (see capitaltraffic.js). */
function bayInsides(plan, pd, high, uniforms, reach) {
  const bays = buildBays(plan, pd, high, !pd), traffic = boxBatch();
  if (pd) layTraffic(traffic, plan, high);
  const inside = new THREE.Mesh(pd ? mergeGeometries([bays, ...traffic.out]) : bays, bayMaterial(uniforms));
  inside.name = 'bays';
  inside.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach + 100); // its breaches' crews and its traffic may be anywhere round it
  const near = new THREE.LOD();
  near.addLevel(inside, 0);
  near.addLevel(new THREE.Object3D(), BAY_FAR);
  return near;
}

/**
 * Its bay doors: each door two halves, upper and lower, one instanced mesh. Each is drawn a layer short of its mouth's
 * plane (see setDoors), so sliding open it passes a layer behind its decks' flanks, not in their plane.
 */
function doorMesh(plan, uniforms, worn) {
  const [hx, hy, hz] = plan.doors[0].half;
  const leaf = block(hx - LAYER / 2, hy / 2, hz), paintwork = doorMaterial(plan.colors.door, plan.fill, plan.design, uniforms);
  const mesh = new THREE.InstancedMesh(worn ? asPlate(leaf) : leaf, worn ? ironMaterial(paintwork, []) : paintwork, plan.doors.length * 2);
  mesh.name = 'doors';
  mesh.frustumCulled = false;
  mesh.userData.specs = plan.doors;
  return mesh;
}

const _m4 = new THREE.Matrix4();

/**
 * Pose a capital mesh's bay doors by how far each is open (`shares`, one a door, 0 shut to 1 open): its halves slide
 * apart from the middle of its mouth, the upper up and the lower down, into the decks over and under its bay. Each is
 * set a layer back from the mouth's plane and stops two layers short of sliding all the way (its outer end then clear
 * of the decks' outer faces, its inner end a layer over the plates of the bay's ceiling or floor, a lip at the mouth's
 * edges): in any of those planes it would flicker into them.
 */
export function setDoors(group, shares) {
  const mesh = group.userData.doors;
  if (!mesh) return;
  mesh.userData.specs.forEach((d, i) => {
    const hy = d.half[1], slide = (hy - DOOR_LIP) * Math.min(1, Math.max(0, shares[i])), x = d.center[0] - Math.sign(d.center[0]) * LAYER / 2;
    for (const [k, side] of [[0, 1], [1, -1]]) mesh.setMatrixAt(2 * i + k, _m4.makeTranslation(x, d.center[1] + side * (hy / 2 + slide), d.center[2]));
  });
  mesh.instanceMatrix.needsUpdate = true;
}

/** What draws back over a hull for a fight (`lids`: platedship.js), a draw of its own in the hull's `material`, shut (see setShutters). */
function shutterMesh({ plate, raised, open }, material) {
  const mesh = new THREE.Mesh(plate, material), shut = plate.attributes.position.array.slice();
  mesh.name = 'shutters';
  mesh.userData = { pieces: plate.userData.pieces, shut, raised, open, share: 0 };
  plate.setAttribute('position', new THREE.BufferAttribute(open, 3));
  plate.computeBoundingSphere(); // wherever it is drawn: it runs along its hull, and that is in sight or not with it
  plate.boundingSphere.radius *= 1.1;
  plate.setAttribute('position', new THREE.BufferAttribute(shut.slice(), 3).setUsage(THREE.DynamicDrawUsage));
  return mesh;
}
/** A shutter is this long opening, or shutting (seconds). */
export const SHUTTER_TIME = 2.5;
/** This share of a shutter's opening it spends rising off its well, before it runs. */
const RISES = 0.25;
/** Pose a capital mesh's shutters `share` open (0 shut to 1): up on their rams, then forward along the hull. Nothing is written while they stand. */
export function setShutters(group, share) {
  const mesh = group.userData.shutters;
  if (!mesh || mesh.userData.share === share) return;
  const { shut, raised, open } = mesh.userData, { position } = mesh.geometry.attributes, up = THREE.MathUtils.smoothstep(share, 0, RISES), on = THREE.MathUtils.smoothstep(share, RISES, 1);
  mesh.userData.share = share;
  for (let i = 0; i < shut.length; i++) position.array[i] = shut[i] + (raised[i] - shut[i]) * up + (open[i] - raised[i]) * on;
  position.needsUpdate = true;
}

/** The hull a broken ship's section of `spec` (one of its solids) is of, scorched, its middle `mid` (in the whole ship's frame) at the mesh's own. */
function scorchedHulk({ piece, design }, quality, mid) {
  const burnt = DETAIL[design]?.hulk; // a navy's is its own to char, end by end
  return (burnt ?? hulkPieces)(piece, quality).map((g) => {
    const color = g.attributes.color;
    if (!burnt) for (let i = 0; i < color.array.length; i++) color.array[i] *= SECTION_SCORCH;
    return g.translate(-mid[0], -mid[1], -mid[2]);
  });
}

/**
 * A broken capital's section (see sim/capitalbreak.js) from its `solids` (about its own middle) at `quality`: those
 * solids drawn as on the whole ship, in `colors` darkened by fire, its fittings and lights gone, in `material` (a
 * vertex-coloured one). Its batteries stay as they lay when it broke (`lay`: see createCapitals' layOf). A section
 * that is a whole hull of the Hive-ark (its solids name it) is drawn as that hull was, `mid` where it sat on the ship.
 * One mesh, made in one go, or by sectionMeshSteps in steps (see core/steps.js).
 */
export const buildSectionMesh = (...of) => inOneGo(sectionMeshSteps(...of));
export function* sectionMeshSteps(solids, colors, material, quality = 'high', lay = null, mid = [0, 0, 0]) {
  const gunCorners = [], ofGuns = new Set();
  /** The batteries of `list` (their drums and their barrels), as they lay. */
  const gunsOf = (list) => list.flatMap((s) => {
    const plan = CAPITAL_PLANS[s.design], gun = mainGuns(plan).find((m) => m.name === s.mount);
    return sectionGun(s, plan, gun, quality === 'high', SECTION_SCORCH).map(({ name, geometry }) => {
      ofGuns.add(plain(geometry));
      return lay ? poseSolid(geometry, s, lay.plan, lay.pose, name) : geometry;
    });
  });
  const pieces = scorchedHulk(solids[0], quality, mid);
  yield;
  pieces.push(...gunsOf(solids.filter((s) => s.mount)));
  yield;
  const mesh = new THREE.Mesh(mergeGeometries(pieces), material);
  mesh.name = 'section';
  pieces.reduce((at, g) => {
    const end = at + (g.index ? g.index.count : g.attributes.position.count);
    if (ofGuns.has(g)) gunCorners.push([at, end]);
    return end;
  }, 0);
  mesh.userData.gunCorners = gunCorners;
  return mesh;
}

/** The piece (its place in `detail.pieces`) each triangle of `geometries` comes away with, in the order they are merged: as its drawing told, or whole by where it stands (`userData.at`, or its middle). */
function piecesOf(geometries, { pieces, pieceAt }) {
  return Uint8Array.from(geometries.flatMap((g) => {
    if (g.userData.pieces) return [...g.userData.pieces];
    if (!g.userData.at) g.computeBoundingBox();
    const at = g.userData.at ?? g.boundingBox.getCenter(new THREE.Vector3());
    return new Array((g.index ? g.index.count : g.attributes.position.count) / 3).fill(pieces.indexOf(pieceAt(at.toArray())));
  }));
}
/** The same of windows' strips `g`, two triangles to each: whole, by a strip's middle. */
function panesOf(g, { pieces, pieceAt }) {
  const { position } = g.attributes, out = new Uint8Array(g.index.count / 3);
  for (let t = 0; t < out.length; t += 2) out.fill(pieces.indexOf(pieceAt([0, 1, 2].map((c) => [0, 1, 2, 3, 4, 5].reduce((sum, k) => sum + position.getComponent(g.index.getX(3 * t + k), c) / 6, 0)))), t, t + 2);
  return out;
}

/**
 * Take piece `piece` out of the capital mesh `group` of `plan` (it has torn loose: see sim/finisher.js, and its section is drawn
 * in its place, see capitalfight.js): every triangle of its own drawn to nothing, and its lamps put out.
 */
export function stripPiece(group, plan, piece) {
  const { pieces, pieceAt } = DETAIL[plan.design], own = pieces.indexOf(piece);
  group.traverse((mesh) => {
    if (mesh.name === 'lamps') {
      const { position, aSize } = mesh.geometry.attributes;
      for (let v = 0; v < position.count; v++) if (pieceAt([position.getX(v), position.getY(v), position.getZ(v)]) === piece) aSize.setX(v, 0);
      aSize.needsUpdate = true;
    }
    const of = mesh.userData.pieces; // none: its flames, its shield, its bays' insides are no piece's
    if (!of) return;
    const { index } = mesh.geometry;
    of.forEach((p, t) => { if (p === own) for (let k = 1; k < 3; k++) index.setX(3 * t + k, index.getX(3 * t)); });
    index.needsUpdate = true;
  });
}

const _maw = new THREE.Vector3();
/**
 * Whether the Hive-ark's iris stands open: its heart laid bare for its finisher, or a friend of it within landing range
 * of its maw: you, when it is your side's, or a ship of its own on its way in.
 */
function irisOpen(sim, cap) {
  if (sim.finisher?.cap === cap) return true;
  hullPoint(cap, _maw.fromArray(cap.plan.maw.center), _maw);
  if (cap.side === sim.ship?.side && sim.player.flight.position.distanceTo(_maw) < APPROACH_RANGE) return true;
  return comesIn(sim.wing, cap) || comesIn(sim.enemies, cap);
}

/** Whether one of `ships` is on its way into the maw of `cap`, within landing range of it (at `_maw`). */
function comesIn(ships, cap) {
  for (const ship of ships) if (ship.alive && ship.dock?.cap === cap && ship.flight.position.distanceTo(_maw) < APPROACH_RANGE) return true;
  return false;
}

/** A capital jumping away takes this long to go (seconds), its whole length and more ahead. */
export const LEAVE_TIME = 1.4;

/**
 * The sector's capital ships under `root`, interpolated between steps as the actors are. `effects` lays their
 * arrivals' streaks and flashes. `beforeStep()` before each sim step; `sync(alpha, quality, time)` each frame (`time`
 * the view's clock, for its lamps and what goes on behind its windows); `handle(ev)` for the sim's events; `dispose()`.
 * A capital is a lot to make: `build(quality)` makes those the sector starts with in steps, a generator that yields
 * between them; `sync` makes whatever is not made yet at once.
 * With `atRest` every ship is shown at rest (the Encounters preview).
 */
export function createCapitals(sim, root, effects, { atRest = false } = {}) {
  const drawn = new Map(), lays = new Map(); // by id: a capital's plan and pose, kept after its mesh is gone
  const _hit = new THREE.Vector3(), _eye = new THREE.Vector3(), _back2 = new THREE.Quaternion();
  let seenAt = null; // the view's time last frame
  function* add(cap, quality) {
    const mesh = yield* capitalMeshSteps(cap.plan, quality, !cap.parts, cap.improved);
    root.add(mesh);
    yield;
    const shield = !atRest && cap.parts && cap.plan.shield ? createShield(cap) : null;
    const breath = !atRest && cap.plan.maw ? createBreath(cap.plan.colors.breath) : null;
    if (breath) mesh.add(breath.mesh);
    const iris = cap.plan.living ? createIris(mesh.getObjectByName('growth').material) : null;
    if (iris) mesh.add(iris.mesh);
    if (shield) mesh.add(shield.mesh);
    yield;
    const life = createLife(cap, mesh.userData.uniforms, { atRest });
    yield;
    const guns = atRest ? null : createBatteries(cap, mesh.userData.uniforms), heat = guns && cap.anger !== undefined ? createGunHeat(guns) : null;
    if (heat) mesh.add(heat.mesh);
    yield;
    lays.set(cap.id, { plan: cap.plan, pose: mesh.userData.uniforms.uGunPose.value });
    drawn.set(cap.id, {
      shield, breath, iris, open: false, posed: false,
      cap, mesh, life, guns, heat,
      small: atRest || cap.parts ? null : createPointGuns(cap, mesh.userData.uniforms, mainGuns(cap.plan).length),
      beacons: atRest || !cap.parts || cap.plan.living ? null : createBeacons(cap, mesh.getObjectByName('lamps'), LAMP.beacon), flame: flameLength(cap.flight.velocity.length(), 0, CRUISE), seen: null, engines: null, prevPos: cap.flight.position.clone(), prevQuat: cap.flight.quaternion.clone(), prevArrival: cap.arrival,
      streaks: null, carry: [0, 0, 0], left: null, // the view's time it jumped away (see sim/finisher.js)
    });
  }
  function remove(d) {
    root.remove(d.mesh);
    d.mesh.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose(); // its doors' instance buffer
    });
    drawn.delete(d.cap.id);
  }
  /** Where its streaks are laid: its stern, and its widest flanks port and starboard. */
  const tails = (cap) => [[0, 0, cap.hull.max.z], [cap.hull.max.x, 0, 0], [cap.hull.min.x, 0, 0]];
  return {
    *build(quality) {
      for (const cap of sim.capitals) {
        if (drawn.has(cap.id)) continue;
        yield* add(cap, quality);
        yield;
      }
    },
    /** The main batteries of capital `id` and the mesh they stand on (see batteries.js), or null. */
    batteriesOf(id) {
      const d = drawn.get(id);
      return d?.guns ? { guns: d.guns, mesh: d.mesh } : null;
    },
    /** The improvements of capital `id` whose parts are among `dark` go dark, the others are lit (see setDark). */
    setDark: (id, dark) => setDark(drawn.get(id).mesh, dark),
    /** How capital `id`'s guns lie, or lay as its mesh went: its `plan` and `pose` (see batteries.js poseSolid), or null. */
    layOf: (id) => lays.get(id) ?? null,
    beforeStep() {
      for (const d of drawn.values()) {
        d.prevPos.copy(d.cap.flight.position);
        d.prevQuat.copy(d.cap.flight.quaternion);
        d.prevArrival = d.cap.arrival;
      }
    },
    sync(alpha, quality, time) {
      for (const cap of sim.capitals) if (!drawn.has(cap.id)) inOneGo(add(cap, quality));
      for (const d of drawn.values()) {
        if (d.cap.alive) continue;
        if (sim.finisher?.cap !== d.cap || sim.finisher.over !== 'jumped') remove(d); // broken up: its sections are drawn in its place (see capitalfight.js)
        else if (time - (d.left ??= time) >= LEAVE_TIME) remove(d);
        else {
          const k = (time - d.left) / LEAVE_TIME;
          d.mesh.position.copy(d.cap.flight.position).addScaledVector(_back.set(0, 0, -1).applyQuaternion(d.cap.flight.quaternion), 4 * d.cap.plan.length * k ** 3);
          d.mesh.scale.set(1 - k, 1 - k, 1 + 2 * k); // drawn out along its way, and gone
        }
      }
      const pulse = lampPulse(time);
      const dt = seenAt === null ? 0 : Math.max(0, time - seenAt);
      seenAt = time;
      for (const d of drawn.values()) {
        const { cap, mesh } = d;
        if (!cap.alive) continue;
        d.life.step(sim, time, quality, pulse);
        const { shutters } = mesh.userData;
        if (shutters) {
          d.open = !atRest && drawnBack(cap, sim, d.life.state, d.open);
          const run = d.posed ? dt / SHUTTER_TIME : 1; // first seen, they lie where they should already
          setShutters(mesh, THREE.MathUtils.clamp(shutters.userData.share + (d.open ? run : -run), 0, 1));
          d.posed = true;
        }
        d.guns?.step(sim, dt);
        if (d.heat) {
          const heat = mesh.userData.uniforms.uHeat.value = heatOf(cap, time);
          d.heat.step(heat);
        }
        d.small?.step(sim, dt);
        d.beacons?.step();
        d.shield?.step(dt, time, cap.side === sim.ship?.side ? OWN_SHARE : 1);
        if (cap.plan.living) {
          mesh.userData.lights.color.setScalar(GLOW_BOOST * (cap.crippled ? 0.35 : 0.85 + 0.25 * Math.sin(time * 1.3))); // its seams' light swells slowly, and dims
          d.breath?.set(sim.finisher?.cap === cap && sim.finisher.flown && !sim.finisher.over ? sim.finisher.time : null);
          d.iris.step(irisOpen(sim, cap), dt);
        }
        mesh.position.lerpVectors(d.prevPos, cap.flight.position, alpha);
        mesh.quaternion.slerpQuaternions(d.prevQuat, cap.flight.quaternion, alpha);
        if (cap.doors.length) setDoors(mesh, cap.doors.map((door) => door.swing)); // each door as far open as the sim has it
        mesh.userData.flames.visible = !cap.crippled; // crippled: its drives are cold
        d.flame = easeFlame(d.flame, flameLength(cap.flight.velocity.length(), 0, CRUISE), d.seen === null ? 0 : Math.max(0, time - d.seen));
        d.seen = time;
        if (!d.engines && cap.parts?.length) d.engines = cap.parts.filter((part) => part.role === 'engine');
        setFlames(mesh, d.flame, cap.radius, d.engines);
        const left = d.prevArrival + (cap.arrival - d.prevArrival) * alpha, back = capitalSlide(left, cap.plan.length);
        if (back <= 0) {
          d.streaks = null;
          continue;
        }
        _back.set(0, 0, 1).applyQuaternion(mesh.quaternion);
        mesh.position.addScaledVector(_back, back);
        const points = tails(cap).map((t) => _p.fromArray(t).applyQuaternion(mesh.quaternion).add(mesh.position).clone());
        if (d.streaks) points.forEach((p, i) => { d.carry[i] = effects.arrivalStreak(d.streaks[i], p, STREAK_RADIUS, d.carry[i], left / CAPITAL_ARRIVAL); });
        d.streaks = points;
      }
    },
    handle(ev) {
      for (const d of drawn.values()) {
        d.life.hear(ev, sim.time);
        d.small?.hear(ev);
      }
      if (ev.type === 'hit' && ev.shield && ev.targetId !== null) {
        for (const d of drawn.values()) {
          const part = d.shield && d.cap.parts.find((p) => p.id === ev.targetId);
          if (!part || !shielded(part)) continue;
          _back2.copy(d.cap.flight.quaternion).invert();
          _hit.copy(ev.pos).sub(d.cap.flight.position).applyQuaternion(_back2);
          _eye.copy(sim.player.flight.position).sub(d.cap.flight.position).applyQuaternion(_back2);
          d.shield.hit(ripplePoint(_hit, _eye, part.mount.section, _hit, d.cap.plan.shield));
        }
      }
      if (ev.type === 'shellTorn' && drawn.has(ev.id)) {
        const { mesh, life, cap: { plan } } = drawn.get(ev.id);
        stripPiece(mesh, plan, ev.piece);
        life.tear((p) => DETAIL[plan.design].pieceAt(p) === ev.piece);
      }
      if (ev.type !== 'capitalArrived') return;
      const d = drawn.get(ev.id);
      if (!d) return;
      for (const z of [-0.5, 0, 0.5]) {
        _p.set(0, 0, z * d.cap.plan.length).applyQuaternion(d.cap.flight.quaternion).add(ev.pos);
        effects.arrivalFlash(_p, FLASH_RADIUS);
      }
    },
    dispose() {
      for (const d of drawn.values()) remove(d);
    },
  };
}
