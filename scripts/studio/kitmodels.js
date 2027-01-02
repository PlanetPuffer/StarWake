// Every model the game draws with the ship kit, as the check reads one (check.js): what draws it, and how the studio
// stands it to measure how light it reads (`show`, stage.js).
import { createRng } from '../../src/core/rng.js';
import { DROPSHIP_PAINTS, VEHICLE_PAINTS, wornPalette } from '../../src/gen/palettes.js';
import { CAPTURED_PALETTE, lossesFor } from '../../src/gen/fusion.js';
import { planShip } from '../../src/gen/shipplan.js';
import { BOSS_DRAW } from '../../src/gen/shipkit/bosses.js';
import { FREIGHTER_LOOKS } from '../../src/gen/shipkit/freighters.js';
import { LOSES } from '../../src/render/freighterlook.js';
import { VEHICLES } from '../../src/gen/shipkit/convoy.js';
import { ATTACKERS } from '../../src/gen/shipkit/vehicles.js';
import { drawCaptured } from '../../src/gen/shipkit/captured.js';
import { CREATURES } from '../../src/gen/shipkit/bloomground.js';
import { ARMY, wholeBell, wholePod } from '../../src/gen/shipkit/bloomarmy.js';
import { GUARD_AXLE, GUARD_BORNE, GUARD_DRUM, SKYGUARD } from '../../src/gen/shipkit/skyguard.js';
import { BULWARK, BULWARK_OVER, HOMES, RACKS, gateAt, lidAt } from '../../src/gen/shipkit/bulwark.js';
import { BLADES, DIGGER, bladeAt } from '../../src/gen/shipkit/digger.js';
import { NESTLINGS } from '../../src/gen/shipkit/bloomshells.js';
import { DEAD_PAINTS, DEAD_SATELLITES, UNIT as DEAD_UNIT, drawDeadSatellite } from '../../src/gen/shipkit/deadsatellites.js';
import { LITTER } from '../../src/gen/shipkit/litter.js';
import { SHORE_KINDS } from '../../src/gen/shipkit/shore.js';
import { PAINTS as DEAD_SHIP_PAINTS, R as HULK_R, drawDeadWarship } from '../../src/gen/shipkit/deadwarships.js';
import { DROPSHIPS, UNIT } from '../../src/gen/shipkit/dropships.js';
import { DRAW } from '../../src/gen/shipkit/ships.js';
import { PRIMARIES, SECONDARIES, arm } from '../../src/gen/shipkit/arsenal.js';
import { DRAW_CRUISER } from '../../src/gen/shipkit/cruisers.js';
import { PAINTS as SHEATH_PAINTS, PALETTE as SHEATH_PALETTE, TRAVEL as SHEATH_TRAVEL, rogueCruiser } from '../../src/gen/shipkit/roguecruiser.js';
import { PAINTS as GATE_PAINTS, drawGateRing } from '../../src/gen/shipkit/gatering.js';
import { DRAW_MARKER, MARKER_PAINTS } from '../../src/gen/shipkit/marker.js';
import { DRAW_RIVAL_SAT } from '../../src/gen/shipkit/theirsatellites.js';
import { DRAW_BLOOM_SAT } from '../../src/gen/shipkit/bloomsatellites.js';
import { GREAT, SAT_UNIT } from '../../src/gen/satplan.js';
import { ADRIFT, SAT_PAINTS, drawSatellite } from '../../src/gen/shipkit/satellites.js';
import { FLAME, GUN_PAINT, UNIT as GUN_UNIT, drawHalf } from '../../src/gen/shipkit/twoguns.js';
import { GROUND } from '../../src/gen/shipkit/ground.js';
import { DRAW_GUARD } from '../../src/gen/shipkit/guards.js';
import { drawGun, fitGun } from '../../src/gen/shipkit/guns.js';
import { STOLEN_MODELS } from '../../src/gen/shipkit/grafter.js';
import { SMOKE_PITCH } from '../../src/gen/shipkit/smokegun.js';
import { CRADLE_MOUNT, WARDEN_MOUNT } from '../../src/gen/shipplan.js';
import { TOPS } from '../../src/gen/gasworks.js';
import { FLOATS } from '../../src/gen/shipkit/gasfloats.js';
import { drawLighter, drawWorks } from '../../src/gen/shipkit/gasworks.js';
import { RELIC_SHAPES } from '../../src/gen/shipkit/relics.js';
import { RAIDER_ROLES, buildersFor, drawRaider, layoutsOf } from '../../src/gen/shipkit/raiders.js';
import { ARSENAL } from '../../src/gen/warships/arsenal.js';
import { DIVERS } from '../../src/gen/divers/index.js';
import { DECK_PAINTS, DESTROYERS, drawDeckDrone } from '../../src/gen/shipkit/destroyers.js';
import { FORTS } from '../../src/gen/forts/index.js';
import { WALKER_DESIGNS, WALKER_ROOM } from '../../src/gen/walkers/index.js';
import { CARRIERS } from '../../src/gen/warships/carrier.js';
import { BARGE } from '../../src/gen/warships/barge.js';
import { PLATE_UNIT, cellWall, fireDrum, riotPlate, tornChip, tornSheet } from '../../src/gen/warships/bargesmall.js';
import { ORGAN } from '../../src/gen/warships/organ.js';
import { ORGAN_RACKS, ROWS } from '../../src/gen/warships/organracks.js';
import { ORGAN_SATS } from '../../src/gen/warships/organsats.js';
import { CRESCENT, LADEN } from '../../src/gen/warships/crescent.js';
import { OVARCH } from '../../src/gen/warships/ovarch.js';
import { MAELSTROM } from '../../src/gen/warships/maelstrom.js';
import { DREADNOUGHTS } from '../../src/gen/warships/dreadnought.js';
import { DEVILFISH } from '../../src/gen/warships/devilfish.js';
import { GATE } from '../../src/gen/warships/gate/gate.js';
import { GHOST } from '../../src/gen/warships/ghost.js';
import { PRISM, PRISM_SHIPS } from '../../src/gen/warships/prism.js';
import { COMMAND_UNIT, DECK_DRONE_UNIT, DRONE_UNIT, FLAG_UNIT, LAUNCH_SHIP, SWARM_PAINT, SWARM_PAINTS, drawCommand, drawDrone, drawFlag } from '../../src/gen/warships/swarm.js';
import { PIECES } from '../../src/sim/pieces.js';
import { hardware, middleOf, specOf } from '../../src/render/kitbuild.js';

/** Kit `k` with nothing drawn on its moving parts `names`. */
const less = (k, names) => ({ ...k, get fine() { return k.fine; }, move: (at, pose, draw, o) => (names.includes(o?.name) ? undefined : k.move(at, pose, draw, o)) });

/** A dead warship as gen/hulks.js plans one, lying along z, of so many `pieces`. */
const deadShip = (pieces) => ({ seed: 5, pieces: Array.from({ length: pieces }, (_, i) => ({ radius: 1, axis: [0, 0, 1], centers: Array.from({ length: pieces > 1 ? 5 : 8 }, (_, j) => [0, 0, i * 6.2 + j * 0.8]) })) });

const loadout = (primary, secondaries = []) => ({ primary: { id: primary, level: 5 }, secondaries: secondaries.map((id) => ({ id, level: 5 })) });

/** Your ship `id` as the game builds it with what a plan of it says it carries (kitbuild.js). */
function yours(id, fitted = null) {
  const spec = specOf(planShip(createRng(3), id, null, fitted));
  return {
    name: id,
    draw(k) {
      const made = DRAW[id](k, { turrets: spec.turrets, mounts: spec.mounts });
      arm(k, made, spec);
      hardware(k, made, spec, (slot, draw) => draw());
    },
    show: { kind: 'ship', role: id, fitted },
  };
}

/** A weapon on the Wayfarer, as the game hangs it: the hull itself is clean, so what is found is the weapon's. */
const weapon = (name, primary, secondaries) => ({ ...yours('wayfarer', loadout(primary, secondaries)), name });

/** How the game builds a raider, or nothing for what is only ever built as a piece of a boss (it is stood as drawn). */
function raiderShow(role, side, alt) {
  try { planShip(createRng(2), role); } catch { return undefined; }
  return { kind: 'raider', role, side, alt };
}

/** The Starwake, its breath and its wounds' plates taken through their travel as well: bare, then with every primary and every secondary there is, four at a time. */
const PLATES = { travel: { breath: [0, 2], tornR: [0, 6], tornL: [0, 6] }, base: { breath: 0, tornR: 0, tornL: 0 } };
const STARWAKES = [
  { ...yours('starwake'), ...PLATES },
  ...Object.keys(PRIMARIES).map((id, i) => {
    const all = Object.keys(SECONDARIES), four = [0, 1, 2, 3].map((n) => all[(i + n * 2) % all.length]);
    return { ...yours('starwake', { ...loadout(id, four), secondarySlots: 4, shield: { id: 'bulwark' }, moduleSlots: 3, modules: [{ id: 'drone' }, { id: 'coolant' }, { id: 'repair' }] }), ...PLATES, name: `starwake with ${id}, ${four.join(', ')}` };
  }),
];

const DESIGNS = Object.keys(DRAW).filter((id) => id !== 'starwake');
const FITTED = { ...loadout('rail', ['seeker', 'mines']), shield: { id: 'bulwark' }, moduleSlots: 2, modules: [{ id: 'drone' }, { id: 'coolant' }] };

/** A turret's barrels run back into its house as they fire and lift, and its house turns down in its ring: as the check names them, by the height of each hinge. */
const turns = (house, barrels, { ring = true, dips = false } = {}) => {
  const [h, b] = [house, barrels].map((y, i) => `moving part ${i} (hinge 0, ${y}, 0)`);
  return [
    ...(ring ? [{ kind: 'cuts', part: h, into: 'the hull', why: 'its house sits down in its ring and turns there' }] : []),
    { kind: 'cuts', part: b, into: h, why: 'its barrels are hinged inside its house and run back into it as they fire' },
    ...(dips ? [{ kind: 'cuts', part: b, into: 'the hull', why: 'laid right down its barrels dip to the collar of its ring' }] : []),
  ];
};

/** What moves on the satellite over Cairn: its dish, sails, berths and guns, and the great gun from level to straight down, all the way round. */
const SAT_TRAVEL = { dish: [0, 6], fold: [0, 1], jaw0: [0, 1], jaw1: [0, 1], jaw2: [0, 1], jaw3: [0, 1], greatTurn: [0, 6], greatAim: [-GREAT.up, Math.PI / 2], greatKick: [0, 1], turretYaw: [-3.1, 3.1], turretPitch: [-0.2, 0.9] };
/** …and on the navies': its dish, its berths and its guns. */
const RIVAL_SAT_TRAVEL = { dish: [0, 6], jaw0: [0, 1], jaw1: [0, 1], jaw2: [0, 1], turretYaw: [-3.1, 3.1], turretPitch: [-0.2, 0.9] };
const SAT_REST = Object.fromEntries(Object.keys(SAT_TRAVEL).map((d) => [d, 0]));

/** What is meant to stand free, or to pass into what it rides: by model, each part by the name the check gives it, and why. */
const MEANT = {
  // What the living hull left on, or has of, his left blades is drawn on those alone; the blade itself, and its hinge, are counted with the right one.
  'oldguard rogue': [{ kind: 'carried', part: 'moving part 16 (hinge -0.42, 0.19, -0.1)', why: 'the weld on his upper left blade' }],
  'oldguard rogue other layout': ['16 (hinge -0.42, 0.19, -0.1)', '17 (hinge -0.44, -0.11, -0.1)'].map((n) => ({ kind: 'carried', part: `moving part ${n}`, why: 'the living hull on his left blades' })),
  'turret pd compact': turns(-0.42, 1.69), 'turret pd hegemony': turns(-0.42, 1.69),
  'turret heavy compact': turns(1.37, 3.92, { ring: false, dips: true }), 'turret heavy hegemony': turns(1.37, 3.92, { dips: true }),
  // A mimic's model is only what is inside its stone: the petals' feet stand on the back of the field's own rock.
  'creature mimic': ['1 (hinge 0.68, 0.63, 0.14)', '2 (hinge 0.81, -0.46, 0.14)', '3 (hinge -0.18, -0.91, 0.14)', '4 (hinge -0.92, -0.11, 0.14)', '5 (hinge -0.39, 0.85, 0.14)']
    .map((n) => ({ part: `moving part ${n}`, why: 'open, its foot stands on the rim of the stone it burst, drawn by render/geodestone.js' })),
  'creature spitter': [
    { kind: 'carried', part: 'moving part 7 (hinge 0, 3, -0.29)', why: 'the light in its throat, shut in by its jaws' },
    { kind: 'cuts', part: 'moving part 7 (hinge 0, 3, -0.29)', why: 'the same light, down its neck as its head lifts' },
  ],
  arsenal: ['hatch-1', 'hatch-2', 'reload'].map((part) => ({ kind: 'loose', part, why: 'a missile rising out of its cell as it is launched' })),
  'defence popup': [
    { kind: 'carried', part: 'moving part 2 (hinge 0, 0.35, 0)', why: 'its column goes down out of sight under its lids' },
    { kind: 'cuts', part: 'moving part 3 (hinge 0, 4.5, 0)', into: 'the hull', why: 'its barrel comes up through the floor of its pit' },
  ],
  'defence smokegun': [
    { kind: 'cuts', part: 'moving part 1 (hinge 0, 0.35, 0)', into: 'moving part 0 (hinge 0, 0.35, 0)', why: 'its bombs roll down into the cup they are taken in by' },
    { kind: 'cuts', part: 'moving part 2 (hinge 0, 3.85, -0.2)', into: 'moving part 0 (hinge 0, 0.35, 0)', why: 'its breech sits down in its turntable, out of sight under the barrel, and runs back there as it fires' },
  ],
  'launcher alone': [
    { kind: 'carried', part: 'moving part 0 (hinge 0, 0, 0)', why: 'its pin rides out on the arm, a part of its own as it never turns' },
    { kind: 'cuts', part: 'moving part 3 (hinge 0, 0, 0)', into: 'the hull', why: 'its ram runs out through the seat fast to the hull' },
    { kind: 'cuts', part: 'moving part 3 (hinge 0, 0, 0)', into: 'moving part 1 (hinge 0, 0, 0)', why: 'its rail tips about the arm' },
    { kind: 'cuts', part: 'moving part 1 (hinge 0, 0, 0)', into: 'the hull', why: 'laid aft it is always run out clear of its seat (ironmaw.js launcherOut), a pose no dial here makes' },
  ],
  'buzzsaw hegemony other layout': [{ kind: 'cuts', part: 'moving part 0 (hinge 0, -1, 0)', into: 'the hull', why: 'its mount draws back into the hull off the saw' }],
};

/** The turret family's guns that stand alone (gen/shipkit/guns.js), each as fitted to the turret it stands for. */
const GUNS = [['pd', 'pdturret'], ['heavy', 'terracegun']].flatMap(([kind, role]) => ['compact', 'hegemony'].map((side) => {
  const fit = fitGun(planShip(createRng(3), role), kind);
  return { name: `turret ${kind} ${side}`, draw: (k) => { drawGun(k, side, fit); } };
}));

/** By defence, how far its guns are ever laid, where that is less than the check would try. */
const LAID = { grazer: { turretYaw: CRADLE_MOUNT.yaw, turretPitch: CRADLE_MOUNT.pitch }, warden: { turretPitch: WARDEN_MOUNT.pitch }, rocketcarrier: { turretPitch: [0.1, 1.31] }, smokegun: { turretPitch: [SMOKE_PITCH, SMOKE_PITCH] }, anvil: { turretPitch: [-1.4, 0.12] } };

/** How far round all of `turrets` may go (crawlers.js). */
const inAll = (turrets) => turrets.reduce(([a, b], { yaw = [-3.1, 3.1] }) => [Math.max(a, yaw[0]), Math.min(b, yaw[1])], [-3.1, 3.1]);
/** What passes into another part on purpose in an attacker's vehicle. */
const into = (part, over, why) => ({ kind: 'cuts', part: `moving part ${part}`, into: over && `moving part ${over}`, why });
const HINGED = 'the slab lies over the pin it is hinged on';
const RECOIL = 'the gun runs back into its housing as it fires';
/** The shoulders of the Compact's light hull (lances.js), by their parts' numbers: each side's front one and its blades, then the rear's; and of its heavy one. */
const SHOULDERS = [4.14, [1.57, 3.15], [-4.42, 6.12]], HEAVY_SHOULDERS = [5.77, [2.07, 4.14], [-6.97, 9.65]];
const slidIn = (parts, [x, y, z] = SHOULDERS) => parts.map((n) => ({ kind: 'cuts', part: `moving part ${n} (hinge ${n % 2 ? '-' : ''}${x}, ${y[n % 4 < 2 ? 0 : 1]}, ${z[n < 4 ? 0 : 1]})`, into: 'the hull', why: 'its shoulders slide in for the ride in a dropship' }));
/** A striker's great parts hang apart on purpose, held by the light between them: its three collars, and its bore, which runs back as it fires. */
const HANGS = { striker: [0, 1, 4].map((n) => ({ part: `moving part ${n} (hinge 0, 0, 0)`, why: 'it hangs in the light between the others, as it was drawn' })) };
const RUNS_IN = {
  'hegemony tank': [into('11 (hinge 0, 4.9, -4)', '9 (hinge 0, 3.62, 0.5)', RECOIL), into('11 (hinge 0, 4.9, -4)', '10 (hinge 0, 4.9, -2.4)', RECOIL)],
  'compact tank': slidIn([0, 1]),
  'compact siegegun': [...slidIn([4, 5, 6, 7]), into('13 (hinge 0, 5.5, 1)', '12 (hinge 0, 5.5, 3)', RECOIL)],
  'compact rack': slidIn([0, 1, 4, 5, 6, 7]),
  'compact flaktank': slidIn([0, 1, 4, 5, 6, 7]),
  'compact shield': slidIn([0, 1, 6, 7], HEAVY_SHOULDERS),
  'compact greatrockets': slidIn([0, 1, 6, 7], HEAVY_SHOULDERS),
  'compact arcgun': slidIn([1, 4], HEAVY_SHOULDERS),
  'hegemony field-rack': [into('10 (hinge 0, 6.48, 2.2)', '9 (hinge 0, 4.11, 0.86)', HINGED)],
  'compact field-rack': [into('9 (hinge 0, 6.17, 2.91)', '8 (hinge 0, 3.8, 1.57)', HINGED)],
  'compact field-flaktank': [3.28, 4.52].flatMap((x, i) => [3.94, 4.78].flatMap((y, j) => ['', '-'].map((s, k) => into(`${10 + 2 * i + 6 * j + k} (hinge ${s}${x}, ${y}, -2.28)`, '9 (hinge 0, 4.36, 0.72)', RECOIL)))).concat(['', '-'].map((s, k) => into(`${14 + k} (hinge ${s}3.9, 4.36, -2.28)`, '9 (hinge 0, 4.36, 0.72)', RECOIL))),
  'compact field-siegegun': [into('17 (hinge 0, 6.84, 4.96)', '16 (hinge 0, 6.84, 7.32)', RECOIL)],
};
const LOWS = Object.fromEntries(['hegemony', 'compact'].map((side) => { const { push, crouch, size } = ATTACKERS[`${side} stalker`].rig; return [side, [-push * size, 1.1 * crouch * size]]; }));
const STILL = { turretYaw: [0, 0], turretPitch: [0, 0] };
/** The Gate: what is left out of its swallowed ships, and what of it hangs or flies on nothing. */
const GATE_MEANT = [
  ...[0, 2, 4].flatMap((i) => [
    ...[['ship', ['hull', 'plate', 'box', 'drum', 'other', ...(i === 2 ? [] : ['rod'])]], ['bow', ['hull', 'plate', 'box', 'drum', 'rod', 'other']], ['bow light', ['rod', 'other']], ['sheath', i === 4 ? ['rod', 'other'] : ['rod']]].flatMap(([of, shapes]) => shapes.map((shape) => ({ kind: 'flat', part: `${shape} of ship${i} ${of} ${i}`, why: 'what of the warship lies in the living hull, or on the other side of its cut, is left out' }))),
  ]),
  { kind: 'carried', part: 'hood03 hood 03', why: 'the hoods run out along each other, each from under the last' },
  ...['carried', 'loose'].map((kind) => ({ kind, part: 'heart heart', why: 'hangs in the light behind the door, on nothing' })),
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ kind: 'carried', part: `arc${i} arc ${i % 2 ? 'horned' : 'held'}`, why: 'the ring breaks: its arcs fly on their own engines' })),
  { kind: 'loose', part: 'coat coat', why: 'a speck in the middle of the hole till it grows' }, { kind: 'cuts', part: 'coat coat', into: 'body throat', why: 'its coat grows out of the throat' },
  ...[0, 1, 2, 3, 4, 5].flatMap((j) => { const petal = `petal${j} petal ${j % 2 ? 'plum' : 'bone'}`; return [{ kind: 'cuts', part: 'coat coat', into: petal, why: 'a blade stands in the coat' }, { kind: 'carried', part: petal, why: 'grown into a blade, it stands in the coat' }]; }),
];
const ALL = [
  ...DESIGNS.map((id) => yours(id)),
  ...STARWAKES,
  { ...yours('wayfarer', FITTED), name: 'wayfarer with a shield and modules' },
  ...Object.keys(PRIMARIES).map((id) => weapon(`gun ${id}`, id, [])),
  ...Object.keys(SECONDARIES).map((id) => weapon(`secondary ${id}`, 'pulse', [id])),
  ...Object.entries(STOLEN_MODELS).map(([id, draw]) => ({ name: `stolen ${id}`, draw })),
  ...[...RAIDER_ROLES, ...Object.keys(BOSS_DRAW)].filter((role) => role !== 'freighter').flatMap((role) => buildersFor(role).flatMap((side) => layoutsOf(role).map((alt) => ({
    name: `${role} ${side}${alt ? ' other layout' : ''}`,
    draw: (k) => { drawRaider(k, { role, side, alt }); },
    travel: LAID[role],
    allow: HANGS[role],
    show: raiderShow(role, side, alt),
  })))),
  // The navies' and the rogues' ships the Bloom has captured, by what each lost.
  ...RAIDER_ROLES.flatMap((role) => buildersFor(role).flatMap((side) => layoutsOf(role).flatMap((alt) => (lossesFor(role, side, alt) ?? []).map((lost) => ({
    name: `captured ${role} ${side}${alt ? ' other layout' : ''} ${lost}`,
    draw: (k) => { drawCaptured(k, { role, side, alt }, lost, middleOf(role)); },
    palette: CAPTURED_PALETTE, travel: LAID[role], allow: HANGS[role],
    show: { kind: 'raider', role, side, alt, captured: lost },
  }))))),
  // The two that pieces are shot off (sim/pieces.js), with all of them gone: what is left must stand by itself.
  ...Object.entries(PIECES).flatMap(([role, { list }]) => buildersFor(role).flatMap((side) => layoutsOf(role).map((alt) => ({
    name: `stripped ${side} ${role}${alt ? ' abreast' : ''}`,
    draw: (k) => drawRaider(less(k, list.map((p) => p.name)), { role, side, alt }),
    show: raiderShow(role, side, alt),
  })))),
  // The freighter's two looks in each navy's paint, and with all they lose as their hull goes gone (render/freighterlook.js).
  ...FREIGHTER_LOOKS.flatMap((look, i) => {
    const lost = LOSES[look].map((p) => p.name), as = { role: 'freighter', side: 'ally', alt: i > 0 };
    return [...['compact', 'hegemony'].map((side) => ({ name: `freighter ${side} ${look}`, draw: (k) => drawRaider(k, as), palette: wornPalette(createRng(3), side, true), show: { kind: 'freighter', side, look } })),
      { name: `freighter shot up ${look}`, draw: (k) => drawRaider(less(k, lost), as), show: { kind: 'freighter', side: 'compact', look, lost } }];
  }),
  ...GUNS,
  ...['compact', 'hegemony'].map((side, i) => ({ name: `two guns ${side}`, draw: (k) => drawHalf(k, i), unit: GUN_UNIT, palette: GUN_PAINT[i], flame: FLAME, base: { act: 1 }, allow: [{ kind: 'carried', part: 'light', why: 'a ring of light that runs along round the coils' }], poses: { Folded: { act: 0 }, 'As it fires': { act: 1, kick: 1, recoil: 1, feed: 0.5 } } })),
  ...Object.entries(DRAW_MARKER).map(([side, draw]) => ({ name: `marker ${side}`, draw, paints: MARKER_PAINTS[side] })),
  ...[1, 2, 3, 4].flatMap((level) => [false, true].map((broken) => ({
    name: `satellite ${level}${broken ? ' broken' : ''}`, draw: (k) => drawSatellite(k, level, broken), unit: SAT_UNIT[level - 1], palette: SAT_PAINTS, paints: { glass: SAT_PAINTS.glass, heat: SAT_PAINTS.heat }, travel: SAT_TRAVEL, base: SAT_REST,
    ...(broken && { allow: ADRIFT[level - 1].map(([at]) => ({ kind: 'loose', part: 'the hull', at, why: 'a piece torn off it, adrift beside it' })) }),
  }))),
  ...Object.keys(DEAD_SATELLITES).map((kind) => ({ name: `dead ${kind}`, draw: (k) => drawDeadSatellite(k, kind), unit: DEAD_UNIT, paints: DEAD_PAINTS })),
  ...['compact', 'hegemony'].flatMap((side) => [['warship'], ['warship stripped', true], ['warship in two', false, 2]].map(([name, stripped = false, pieces = 1]) => ({ name: `dead ${side} ${name}`, draw: (k) => { for (const _ of drawDeadWarship(k, deadShip(pieces), side, stripped)); }, unit: HULK_R, paints: DEAD_SHIP_PAINTS[side], ...(pieces > 1 && { allow: [{ kind: 'loose', part: 'the hull', why: 'its two halves drift apart' }] }) }))),
  ...Object.entries(SHORE_KINDS).map(([name, { draw, unit, paints }]) => ({ name: `shore ${name}`, draw, unit, paints: { ...paints, accent: 0xc3cacf, fibre: 0xc3cacf } })),
  ...Object.entries(LITTER).map(([name, { draw, unit, paints }]) => ({ name: `litter ${name}`, draw, unit, paints: { ...paints, accent: 0xc3cacf } })),
  ...Object.entries(DRAW_CRUISER).map(([id, draw]) => ({ name: `cruiser ${id}`, draw, show: { kind: 'cruiser', id } })),
  ...[null, { escapes: 1, plated: 'energy' }, { escapes: 2, plated: 'kinetic' }, { escapes: 3, plated: 'explosive' }, { escapes: 3, plated: 'acid' }].map((back) => ({ name: back ? `rogue cruiser back ${back.escapes} ${back.plated}` : 'rogue cruiser',
    draw: (k) => rogueCruiser(k, back ?? undefined), unit: 3, palette: SHEATH_PALETTE, paints: SHEATH_PAINTS, travel: SHEATH_TRAVEL, base: { parted: 0, lean: 0 } })),
  ...Object.entries({ ...DRAW_RIVAL_SAT, ...DRAW_BLOOM_SAT }).map(([id, draw]) => ({ name: `rivalsat ${id}`, draw, show: { kind: 'cruiser', id }, travel: RIVAL_SAT_TRAVEL, base: Object.fromEntries(Object.keys(RIVAL_SAT_TRAVEL).map((d) => [d, 0])) })),
  ...Object.entries(DRAW_GUARD).flatMap(([side, kinds]) => Object.entries(kinds).map(([kind, draw]) => ({ name: `guard ${side} ${kind}`, draw, show: { kind: 'guard', side, id: kind } }))),
  ...TOPS.map((top) => ({ name: `gas ${top}`, draw: (k) => drawWorks(k, top) })),
  { name: 'gas lighter', draw: drawLighter },
  ...Object.entries(FLOATS).map(([kind, draw]) => ({ name: `gas ${kind}`, draw })),
  ...Object.entries(RELIC_SHAPES).map(([id, draw]) => ({ name: `relic ${id}`, draw, ground: 0 })),
  ...Object.entries(GROUND).filter(([id]) => !VEHICLES[id] && !ATTACKERS[id]).map(([id, { draw, field }]) => ({ name: `defence ${id}`, draw, ground: 0, travel: LAID[id] ?? (field ? (id.endsWith('falls') ? { falls: [0, 1] } : { left: [0, 20], door0: [0, 1], door1: [0, 1], door2: [0, 1], clock: [0, 6] }) : undefined) })),
  ...Object.entries(VEHICLES).map(([name, { draw }]) => ({ name: `convoy ${name}`, draw, ground: 0 })),
  ...Object.entries(ATTACKERS).map(([id, { draw, laid, kind, hovers, turrets, long }]) => ({ name: `attacker ${id}`, draw, ground: 0, allow: RUNS_IN[id], palette: VEHICLE_PAINTS[id.split(' ')[0]], look: id,
    travel: { turretYaw: kind === 'siegegun' ? [0, 0] : turrets ? inAll(turrets) : [-3.1, 3.1], turretPitch: laid, ...(kind === 'flaktank' && { jab: [0, 1] }), ...(hovers && { drives: [0, 1], ...(!long && { tuck: [0, 1] }) }) /* (a battle's own never ride in a dropship) */, ...(kind === 'stalker' && { jab: [0, 1], walk: [0, 6], stride: [0, 1], jet: [0, 1] }) } })),
  ...['hegemony', 'compact'].flatMap((side) => [
    ['folded', { tuck: [0, 1], jet: [0, 1] }], ['sunk', { low: LOWS[side], jet: [0, 1] }],
    ...['down', 'up'].map((way, i) => [`walking, its guns ${way}`, { walk: [0, 6], turretYaw: [-3.1, 3.1] }, { stride: 1, turretPitch: ATTACKERS[`${side} stalker`].laid[i] }]),
  ].map(([name, dials, base]) => ({ name: `attacker ${side} stalker ${name}`, draw: ATTACKERS[`${side} stalker`].draw, ground: 0, base, travel: { ...STILL, ...(base && { turretPitch: [base.turretPitch, base.turretPitch] }), ...dials } }))),
  ...Object.entries(CREATURES).map(([name, { draw }]) => ({ name: `creature ${name}`, draw, ...(name !== 'spore' && { ground: 0 }) })),
  ...Object.entries({ ...ARMY, soldier: wholeBell, pod: wholePod(0), 'pod open': wholePod(1) }).map(([name, draw]) => ({ name: `army ${name}`, draw, ...(!name.startsWith('pod') && { allow: [{ kind: 'loose', part: 'the hull', why: 'it floats: its heart hangs bare under its bell, and the broken ring about that touches nothing' }] }) })),
  { name: 'army bulwark', travel: { lids: [0, 1], folded: [0, 0.4] }, // (standing evenly on its walls; folded further it lies in its pod, the slabs pressed on each other)
    pieces: { body: { draw: BULWARK.body }, ...Object.fromEntries(Object.keys(BULWARK).filter((name) => /^(gate|lid|wall)/.test(name)).map((name) => [name, { draw: BULWARK[name], on: 'body' }])), ...Object.fromEntries(RACKS.map((_, i) => [`flare ${i}`, { draw: BULWARK.flare, on: 'body' }])) },
    pose({ lids = 0, folded = 0 }, parts) {
      const put = (name, m) => m.decompose(parts[name].position, parts[name].quaternion, parts[name].scale);
      for (const k of [1, -1]) put(`gate ${k}`, gateAt(k, folded));
      HOMES.forEach(({ x, z }, i) => { put(`lid ${i}`, lidAt(i, lids)); parts[`wall ${i}`].position.set(x, 0.3 - BULWARK_OVER, z); });
      RACKS.forEach((m, i) => put(`flare ${i}`, m));
    },
    allow: ['wall 0', 'wall 1'].map((part) => ({ kind: 'carried', part, why: 'its walls stand on the ground beside it and carry it by the light between them, touching nothing: so they lift and pass' })) },
  { name: 'army digger', travel: { turned: [0, 6.3] },
    pieces: { hub: { draw: DIGGER.hub }, ...Object.fromEntries(Array.from({ length: BLADES }, (_, i) => [`blade ${i}`, { draw: DIGGER.blade, on: 'hub' }])) },
    pose({ turned = 0 }, parts) { for (let i = 0; i < BLADES; i++) bladeAt(i, turned).decompose(parts[`blade ${i}`].position, parts[`blade ${i}`].quaternion, parts[`blade ${i}`].scale); } },
  { name: 'army sky guard', ground: 0, travel: { lift: [-0.12, 1.32], rolled: [0, 6.3] }, // (its gun from the ground near by to nearly overhead; its drum round once)
    pieces: { drum: { draw: SKYGUARD.drum }, ...Object.fromEntries([0, 1, 2].map((i) => [`rind ${i}`, { draw: SKYGUARD[`rind ${i}`], on: 'drum' }])), cradle: { draw: SKYGUARD.cradle }, 'half 1': { draw: SKYGUARD['half 1'], on: 'cradle' }, 'half -1': { draw: SKYGUARD['half -1'], on: 'cradle' }, gun: { draw: SKYGUARD.gun, on: 'half 1' }, light: { draw: SKYGUARD.light, on: 'cradle' } },
    pose({ lift = 0, rolled = 0 }, parts) { parts.drum.position.y = GUARD_DRUM; parts.drum.rotation.x = -rolled; parts.cradle.position.y = GUARD_AXLE; parts.gun.rotation.x = lift; parts.light.position.y = 2 * GUARD_DRUM - 0.1 - GUARD_AXLE; parts.light.scale.y = -GUARD_BORNE - parts.light.position.y; },
    allow: [{ kind: 'carried', part: 'cradle', why: 'it rides over its drum on the light between them, touching nothing, so the drum turns under it' }] },
  ...Object.entries(NESTLINGS).map(([name, draw]) => ({ name: `nest ${name}`, draw, ground: 0 })),
  ...Object.entries(DROPSHIPS).map(([side, { draw }]) => ({ name: `lander ${side}`, draw, unit: UNIT, palette: DROPSHIP_PAINTS[side], travel: { turretPitch: [-0.2, 1.2] }, poses: { Flying: { act: 0 }, 'Its engines up, its legs out': { act: 0.5 }, Landed: { act: 1 } } })),
  { name: 'warp gate', draw: (k) => drawGateRing(k), palette: { ...GATE_PAINTS, finish: 'worn', glare: 0.3 } },
  { name: 'arsenal', warship: ARSENAL, show: { kind: 'warship', id: 'arsenal' } },
  ...[1, 2, 3].map((n) => ({ name: `carrier ${n}`, warship: CARRIERS[n], show: { kind: 'warship', id: `carrier ${n}` } })),
  { name: 'barge', warship: BARGE, show: { kind: 'warship', id: 'barge' } },
  { name: 'barge riot plate', draw: riotPlate, unit: PLATE_UNIT, paints: BARGE.look.paints }, { name: 'barge fire drum', draw: fireDrum, unit: BARGE.unit, paints: BARGE.look.paints },
  ...Object.entries({ 'torn sheet': tornSheet, 'cell wall': cellWall, 'torn chip': tornChip }).map(([name, draw]) => ({ name: `barge ${name}`, draw, unit: BARGE.unit, paints: BARGE.look.paints })),
  { name: 'organ', warship: ORGAN, show: { kind: 'warship', id: 'organ' }, allow: ['other', 'box', 'rod'].map((part) => ({ kind: 'flat', part, why: 'all of it buried in the hull, and left out (organparts.js buriedIn)' })).concat({ kind: 'inside-out', part: 'the hull', why: 'open where a face nobody sees is left out, which reads as its back' }) },
  { name: 'organ satellites', warship: ORGAN_SATS, allow: [1, 2, 3, 4, 5].map((n) => ({ kind: 'loose', part: `sat-${n}`, why: 'six that fly apart, in one drawing' })) },
  { name: 'organ racks', warship: ORGAN_RACKS, allow: [...ROWS, 'ladders'].map((part) => ({ kind: 'loose', part, why: 'guards that hang apart, their diamonds free between their prongs, on ladders the fort\'s own roof holds' })) },
  { name: 'ovarch', warship: OVARCH, show: { kind: 'warship', id: 'ovarch' }, allow: [{ kind: 'cuts', part: 'bays', why: 'its sacs swell out through the dark wall they lie in' }] },
  { name: 'crescent', warship: CRESCENT },
  { name: 'crescent laden', warship: LADEN },
  { name: 'maelstrom', warship: MAELSTROM, show: { kind: 'warship', id: 'maelstrom' }, allow: [
    ...[1, 2, 3].map((n) => ({ kind: 'loose', part: `clamp-${n} (wrecked)`, why: 'torn plate flung out of its wound' })),
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ kind: 'loose', part: `turret-${n} (wrecked)`, why: 'torn plate flung out of its well' })),
    ...[2, 3].map((n) => ({ kind: 'cuts', part: `arm-${n}`, why: 'only hanging loose, as it splays in its end: its root drags into the hull' })),
  ] },
  { name: 'prism', warship: PRISM, show: { kind: 'warship', id: 'prism' }, allow: [{ kind: 'cuts', part: 'radiators', why: 'they never open while it is locked: they lie folded in the berth until the Lancer is out of it' }] },
  ...Object.entries(PRISM_SHIPS).map(([id, warship]) => ({ name: `prism ${id}`, warship, show: { kind: 'warship', id } })),
  ...['compact', 'hegemony'].flatMap((side) => [['drone', drawDrone, DRONE_UNIT], ['command drone', drawCommand, COMMAND_UNIT], ['flag drone', drawFlag, FLAG_UNIT]].map(([name, draw, unit]) => ({ name: `${name} ${side}`, draw, unit, paints: { ...SWARM_PAINT, ...SWARM_PAINTS[side] } }))),
  { name: 'launchship', warship: LAUNCH_SHIP, show: { kind: 'warship', id: 'launchship' } },
  { name: 'devilfish', warship: DEVILFISH, show: { kind: 'warship', id: 'devilfish' } },
  { ...GATE, allow: GATE_MEANT },
  { name: 'ghost', warship: GHOST, show: { kind: 'warship', id: 'ghost' }, tone: { bright: 35, dim: 27 } }, // slate, darker than most, but always seen when it is not veiled
  ...Object.entries(WALKER_DESIGNS).flatMap(([id, { body, leg }]) => [{ name: `walker ${id}`, walker: id, ground: 0, size: WALKER_ROOM[id] }, { name: `walker ${id} body`, warship: body }, { name: `walker ${id} leg`, warship: leg }]),
  ...Object.entries(FORTS).map(([side, warship]) => ({ name: `sky fortress ${side}`, warship })),
  ...Object.entries(DESTROYERS).map(([side, warship]) => ({ name: `destroyer ${side}`, warship, ...(side === 'hegemony' && { allow: ['missile', 'charge'].map((p) => ({ kind: 'loose', part: p, why: 'it has just been let go and is on its way' })) }) })),
  { name: 'deck drone', draw: drawDeckDrone, unit: DECK_DRONE_UNIT, paints: DECK_PAINTS }, // of the Compact's destroyer's racks
  ...Object.entries(DIVERS).map(([side, warship]) => ({ name: `diver ${side}`, warship })),
  ...[1, 2, 3].map((n) => ({ name: `dreadnought ${n}`, warship: DREADNOUGHTS[n], show: { kind: 'warship', id: `dreadnought ${n}` } })),
];

export const MODELS = ALL.map((model) => (MEANT[model.name] ? { ...model, allow: MEANT[model.name] } : model));
