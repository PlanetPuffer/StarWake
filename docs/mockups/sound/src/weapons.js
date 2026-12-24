// The listening page's rows for your weapons, modules and abilities: the game's own sounds (src/audio/weapons.js), with
// their names and how the page fires them, and the two takes of the pulse blasters the game does not use.
// `rate` and `gap`: shots a second, or seconds between.
import { POWER_SOUNDS, WEAPON_SOUNDS } from '../../../../src/audio/weapons.js';

const mid = (a, b, x) => a + (b - a) * x;

/** The three takes of the gun heard most: A is the game's. */
export const PULSE_TAKES = Object.freeze({
  bolt: WEAPON_SOUNDS.blaster.play,
  /** B: a crack. Shorter, drier, more snap than note. */
  crack(k, t, out, x) {
    const f = mid(1500, 1250, x) * k.about(0.05);
    k.burst(t, 0.022, 0.15, 'bandpass', 3400, 1500, out, { q: 0.8 });
    k.tone('triangle', f, f * 0.16, t, mid(0.055, 0.075, x), 0.15, out);
    k.tone('thump', mid(240, 190, x), 75, t, mid(0.05, 0.1, x), mid(0.1, 0.22, x), out);
  },
  /** C: a low thrum, the ship itself kicking. */
  thrum(k, t, out, x) {
    const f = mid(430, 340, x) * k.about(0.03);
    k.buzz('triangle', f, f * 0.42, 1.5, 1.6, t, mid(0.11, 0.15, x), 0.17, out);
    k.burst(t, 0.012, 0.06, 'highpass', 3000, 2400, out);
    k.tone('thump', mid(150, 120, x), 52, t, mid(0.09, 0.15, x), mid(0.13, 0.24, x), out);
  },
});

/** How long a sound of the game's is, at its longest. */
const long = ({ dur }) => (typeof dur === 'function' ? dur(1) : dur);

const fired = (sound, more) => ({ dur: long(WEAPON_SOUNDS[sound]), play: WEAPON_SOUNDS[sound].play, ...more });

/** Your guns and secondaries. */
export const WEAPONS = Object.freeze({
  pulse: fired('blaster', { name: 'Pulse blasters', kind: 'energy', rate: [8, 12] }),
  scatter: fired('scatter', { name: 'Scatter gun', kind: 'kinetic', rate: [2.2, 3] }),
  rail: fired('rail', { name: 'Rail driver', kind: 'kinetic', rate: [1.4, 2] }),
  needlegun: fired('needle', { name: 'Needle gun', kind: 'kinetic', rate: [12, 16] }),
  arccaster: fired('arc', { name: 'Arc caster', kind: 'energy', rate: [6, 8] }),
  ricochet: fired('ricochetFire', { name: 'Ricochet gun', kind: 'kinetic', rate: [2.4, 3] }),
  beamcarbine: { name: 'Beam carbine', kind: 'energy', hold: 1.6, dur: 1.8 },
  massdriver: fired('massdriver', { name: 'Mass driver', kind: 'kinetic', rate: [6, 8] }),
  acidsprayer: fired('spray', { name: 'Acid sprayer', kind: 'acid', rate: [9, 12] }),
  seeker: fired('seeker', { name: 'Seeker missile', kind: 'explosive', gap: 1.6 }),
  penetrator: fired('penetrator', { name: 'Penetration missile', kind: 'kinetic', gap: 1.6 }),
  swarm: fired('swarm', { name: 'Swarm pod', kind: 'explosive', gap: 1.8 }),
  lance: fired('beam', { name: 'Lance', kind: 'energy', gap: 2.6 }),
  flak: fired('flak', { name: 'Flak cannon', kind: 'explosive', gap: 1.1 }),
  mines: fired('mineDrop', { name: 'Mine dropper', kind: 'explosive', gap: 1.4 }),
  emp: fired('emp', { name: 'EMP burst', kind: 'none', gap: 2.2 }),
  siegemortar: fired('mortar', { name: 'Siege mortar', kind: 'explosive', gap: 1.8 }),
  sporepod: fired('pod', { name: 'Spore pod', kind: 'acid', gap: 1.5 }),
  turret: fired('turretShot', { name: "An Ironclad's turret", kind: 'energy', rate: [2, 2] }),
});

const on = (sound, name, side) => ({ name, side, dur: long(POWER_SOUNDS[sound]), play: POWER_SOUNDS[sound].play });

/** The modules, shields and side abilities as they start. */
export const POWERS = Object.freeze({
  cloak: on('cloak', 'Cloak', 'any'), uncloak: on('uncloak', 'Cloak off', 'any'), repair: on('repair', 'Repair', 'any'),
  overdrive: on('overdrive', 'Overdrive', 'any'), drone: on('droneLaunch', 'Wingman drone', 'any'), flares: on('flares', 'Flares', 'any'),
  nova: on('nova', 'Nova shield breaks', 'any'), refract: on('refract', 'Refractor turns a bolt', 'any'),
  arcburst: on('arcburst', 'Arc burst', 'compact'), phaseblink: on('phaseblink', 'Phase blink', 'compact'),
  beamsurge: on('beamsurge', 'Beam surge', 'compact'), aegisbubble: on('aegisbubble', 'Aegis bubble', 'compact'),
  needles: on('needles', 'Call Needles', 'compact'), barrier: on('barrier', 'Barrier', 'compact'),
  tractorclamp: on('tractorclamp', 'Tractor clamp', 'hegemony'), armoursurge: on('armoursurge', 'Armour surge', 'hegemony'),
  mortarstrike: on('mortarstrike', 'Mortar strike', 'hegemony'), ramprow: on('ramprow', 'Ram prow', 'hegemony'),
  talons: on('talons', 'Call Talons', 'hegemony'), siegelock: on('siegelock', 'Siege lock', 'hegemony'),
  launchrider: on('launchrider', 'Rider', 'bloom'), wakewreck: on('wakewreck', 'Wake', 'bloom'),
  callshoal: on('callshoal', 'Shoal', 'bloom'), regrow: on('regrow', 'Regrow', 'bloom'),
  acidspit: on('acidspit', 'Acid spit', 'bloom'), shed: on('shed', 'Shed', 'bloom'),
});
