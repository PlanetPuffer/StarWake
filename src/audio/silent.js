// What the game did in silence and should not (see the sound design, §7): entries of sounds.js for the capitals' great
// guns, a capital breaking, one of yours lost, a planet's weather about to turn on you, the Arsenal's doors, torpedoes
// and end, and, for every event the sim sends that has no sound of its own, why
// (tests/soundevents.test.js reads it: an event is heard in main.js or has its reason here).
import { blast } from './fight.js';

/** A great hull giving, over `seconds`. */
function groan(k, t, seconds, out) {
  k.buzz('sawtooth', 98, 58, 1.41, 0.9, t + 0.05, seconds, 0.08, out, { a: seconds / 6 });
  k.clang(131, t, (seconds * 2) / 3, 0.06, out);
}
/** A section of a capital goes: the blast, and the hull groaning round the hole. */
export function section(k, t, out) {
  blast(k, t, out, 22);
  groan(k, t + 0.3, 1.8, out);
}

export const SILENT_SOUNDS = Object.freeze({
  /** A capital's broadside: gun after gun down its side, felt first. */
  broadside: { bus: 'blasts', takes: 0, dur: 1.82, play(k, t, out) {
    for (let i = 0; i < 6; i++) {
      const at = t + i * 0.11 * k.about(0.12);
      k.tone('thump', 92 * k.about(0.05), 34, at, 0.5, 0.36, out, { slide: 0.18 });
      k.burst(at, 0.32, 0.2, 'lowpass', 1500, 140, out);
    }
    k.burst(t + 0.2, 1.6, 0.16, 'lowpass', 380, 70, out, { deep: true, a: 0.3 }); } },
  /** Its shells landing on a hull: iron taking it. One volley's shells land one after another: one sound for them. */
  broadsideHit: { bus: 'blasts', takes: 0, dur: 0.93, gap: 0.5, play(k, t, out) {
    for (const [d, f] of [[0, 150], [0.13, 128], [0.31, 164]]) {
      k.burst(t + d, 0.4, 0.24, 'lowpass', 1900, 150, out);
      k.tone('thump', 104, 38, t + d, 0.4, 0.34, out);
      k.clang(f, t + d, 0.6, 0.06, out);
    } } },
  section: { bus: 'blasts', takes: 0, dur: 2.2, play: section },
  /** A capital breaking up: the blast, then the rest of her, groaning. Everything else gives way. */
  capitalBreaks: { bus: 'blasts', takes: 0, dur: 3, duck: 'big', hold: 2, play(k, t, out) {
    blast(k, t, out, 60);
    section(k, t + 0.55, out);
  } },
  /** A squadmate, or a ship you guard: the two notes a friend arrives on, falling. */
  lost: { bus: 'warn', takes: 0, dur: 1.2, gap: 1, play(k, t, out) {
    for (const [d, f, len] of [[0, 523, 0.3], [0.2, 392, 0.3], [0.42, 311, 0.7]]) k.tone('triangle', f, f, t + d, len, 0.1, out, { a: 0.02 });
    k.tone('thump', 88, 44, t + 0.42, 0.5, 0.22, out); } },
  /** A gust coming, `seconds` ahead of it: air climbing. */
  gustTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.26, 'bandpass', 260, 1500, out, { q: 2.2, a: seconds * 0.9 });
    k.burst(t, seconds, 0.1, 'bandpass', 520, 2900, out, { q: 5, a: seconds * 0.85 }); } },
  /** A bolt gathering in a gas giant's cloud, `seconds` ahead of it: a hum that climbs, spitting quicker and quicker. */
  boltTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.buzz('sawtooth', 62, 124, 1.5, 0.9, t, seconds, 0.12, out, { a: seconds * 0.85 });
    k.burst(t, seconds, 0.2, 'bandpass', 900, 3400, out, { q: 1.6, a: seconds * 0.95 });
    for (let i = 0; i < 10; i++) k.burst(t + seconds * (0.1 + 0.88 * (i / 10) ** 0.6), 0.02, 0.1 + 0.02 * i, 'highpass', 2600 + 1800 * k.rnd(), 2600, out, { q: 2 }); } },
  /** …and it strikes: the crack, then its thunder rolling off. */
  boltStrike: { bus: 'blasts', takes: 0, dur: 2.4, play(k, t, out) {
    k.burst(t, 0.09, 0.6, 'highpass', 5200, 1400, out, { q: 0.8 });
    k.burst(t + 0.02, 0.3, 0.42, 'bandpass', 1500, 240, out, { q: 0.9 });
    k.tone('thump', 96, 30, t, 0.9, 0.42, out);
    for (const [at, len, g] of [[0.16, 0.8, 0.3], [0.6, 0.9, 0.2], [1.15, 1.2, 0.13]]) k.burst(t + at, len, g, 'lowpass', 240, 70, out, { deep: true, a: len * 0.25 }); } },
  /** Too deep in a gas giant's cloud, once a second while you are: two flat calls, the hull groaning under them. */
  tooDeep: { bus: 'warn', takes: 0, dur: 0.75, gap: 0.5, play(k, t, out) {
    for (const at of [0, 0.24]) k.buzz('square', 392, 370, 1.5, 0.6, t + at, 0.17, 0.13, out, { a: 0.008 });
    k.tone('triangle', 74, 58, t + 0.1, 0.6, 0.16, out, { a: 0.12 }); } },
  /** The ground about to open, `seconds` ahead of it: a rumble with stones in it. */
  groundTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.5, 'lowpass', 180, 420, out, { deep: true, a: seconds * 0.9 });
    k.tone('thump', 41, 62, t, seconds, 0.2, out, { a: seconds * 0.9 });
    for (let i = 0; i < 7; i++) k.burst(t + seconds * (0.2 + 0.75 * (i / 7) ** 0.8), 0.03, 0.05 + 0.02 * i, 'bandpass', 700 + 900 * k.rnd(), 500, out, { q: 3 }); } },
  /** An Arsenal's frame opening, on the side it is: two notes of a ship's klaxon, then eight latches, quick. */
  doorsOpen: { bus: 'warn', takes: 0, dur: 1.08, gap: 0.5, play(k, t, out) {
    for (const [d, f] of [[0, 370], [0.24, 294]]) k.buzz('square', f, f, 1.01, 0.5, t + d, 0.22, 0.06, out, { a: 0.02 });
    for (let i = 0; i < 8; i++) {
      const at = t + 0.52 + i * 0.07;
      k.burst(at, 0.03, 0.14, 'bandpass', 1900 * k.about(0.1), 900, out, { q: 2 });
      k.tone('triangle', 180 * k.about(0.08), 90, at, 0.05, 0.08, out);
    } } },
  /** A frame of doors blown up: with rounds still in it, deep bangs running together and a long groan; empty, one flat one. */
  frameBlows: { bus: 'blasts', takes: 1, dur: (full) => (full ? 2.47 : 0.5), play(k, t, out, full) {
    for (let i = 0; i < (full ? 6 : 1); i++) {
      const at = t + i * 0.12 * k.about(0.2);
      k.tone('thump', 84 * k.about(0.1), 32, at, 0.45, full ? 0.34 : 0.3, out, { slide: 0.2 });
      k.burst(at, 0.3, full ? 0.2 : 0.16, 'lowpass', full ? 1300 : 700, 120, out);
    }
    if (full) groan(k, t + 0.6, 1.8, out); } },
  /** A torpedo out: a slow, low screw of a throb, swelling as it comes. */
  torpedoRun: { bus: 'warn', takes: 0, dur: 2.84, gap: 1, play(k, t, out) {
    for (let i = 0; i < 9; i++) {
      const at = t + i * 0.32, peak = 0.08 + 0.022 * i;
      k.tone('thump', 74, 46, at, 0.26, peak, out, { a: 0.07 });
      k.burst(at, 0.22, peak * 0.4, 'bandpass', 210, 130, out, { q: 2, a: 0.08 });
    } } },
  /** Its doors jamming: hydraulics whining, straining, and stuck. */
  doorsJam: { bus: 'warn', takes: 0, dur: 2, play(k, t, out) {
    k.buzz('sawtooth', 240, 410, 1.7, 0.5, t, 0.9, 0.05, out, { a: 0.2 });
    k.buzz('sawtooth', 390, 300, 2.3, 1.4, t + 0.8, 0.8, 0.06, out, { a: 0.1 });
    k.tone('thump', 120, 50, t + 1.6, 0.3, 0.28, out);
    k.clang(190, t + 1.6, 0.35, 0.07, out); } },
  /** An Arsenal's end, under its magazines' blasts: the crack of its back as the last goes, then only the air getting out. */
  arsenalEnds: { bus: 'blasts', takes: 0, dur: 4.52, duck: 'big', hold: 2, play(k, t, out) {
    k.burst(t + 2.3, 0.08, 0.34, 'highpass', 2600, 900, out);
    k.tone('square', 190, 40, t + 2.3, 0.2, 0.16, out);
    k.burst(t + 2.5, 2, 0.07, 'highpass', 3200, 1800, out, { a: 0.4 }); } },
  /** A dead ship's hull giving as you pass: a section's groan, slower and with no blast. */
  hullGroan: { bus: 'ships', takes: 0, dur: 2.7, play(k, t, out) { groan(k, t, 2.6, out); } },
});

const MUSIC = 'the music takes its step or ends on it (conductor.js)', FILL = 'the drums fill to the bar line (conductor.js)';
const WAKE = "seen: the Starwake's wake sounds as one held chord, whatever it does (audio.js setChord)";
const ASKED = 'what asked for it is heard (its ability, sounded as it starts)';
const SPOKEN = 'the radio and the HUD say it';
const SHOWN = 'seen, and said on the HUD';
const BOOKKEEPING = 'bookkeeping: nothing happens in the world to hear';
const NONE = 'the sound design gives it none';
const HEARD = 'what it does is heard: the shots, hits and blasts of it';
const CRUISERS = "the cruisers' sounds are build 3 of their design";

/** Event type to why it makes no sound. */
export const QUIET = Object.freeze({
  destroyerIn: 'said in the comms; its jump in has its own sound',
  destroyerBare: 'said in the comms; the plate’s blow has been heard',
  destroyerDisarmed: 'said in the comms; the piece coming off is heard',
  destroyerDrones: 'three drones leave a rack: destroyerRack has just told of them',
  digger: 'only the debug key brings one yet; its sound comes with its look (docs/superpowers/plans/2026-12-31-bloom-digger-sim.md)',
  satMends: 'the comms say it; the jaws shut far off',
  starwakeNext: 'its model is made ahead, nothing seen', starwakeHome: 'nobody sees or feels it: the light hides the sky it brings back', starwakeAboard: 'you are in its seat, in the dark, and hear its engine next', starwakeOver: 'the dark has fallen already, and the sector begins again', starwakeBare: 'half a second before its guns snap on, which is heard', starwakeSears: 'sparks, and your shield and hull say it',
  shutterFed: 'each step it is fuller is heard (shutterFills), and the shot as it is fired',
  airfieldLaunch: 'the fighter rolls out at a walk; its run down the strip is heard (airfieldRun)',
  shellLands: 'a tank\'s gun is heard as it fires, and a hit on a hull as any hit; the earth its shell throws is there to be seen',
  despawn: BOOKKEEPING, asteroidSpawn: BOOKKEEPING, boundary: SHOWN,
  waveStart: 'its ships are heard as they come (arrivals.js)', warp: 'your jump is heard part by part, as it is seen (arrivals.js createJumpEar)',
  waveClear: FILL, sectorClear: MUSIC, bossPhase: MUSIC,
  battleOpen: MUSIC, battleOver: MUSIC, duelOver: MUSIC, formUp: MUSIC,
  playerHit: 'the screen flashes; a shot that did it is heard as a hit on you; a scrape, heat or a blast has no hit sound of its own',
  bladeHit: 'the hurt it does is heard as a hit on you', playerDestroyed: 'its explosion is heard', contact: HEARD, boostRefill: 'the kill that refills it is heard; the HUD shows the bar',
  drop: 'heard when it is picked up', bounty: 'the kill that paid it is heard',
  trailMend: WAKE, trailShake: WAKE,
  foundryIdle: SPOKEN, oldShipUses: SPOKEN, raiderPlateOff: SHOWN,
  bothCrossed: 'your way through the clouds is heard (atmosphere)', squadAlone: SPOKEN, baseSpared: SPOKEN,
  arcBurst: ASKED, blink: ASKED, clamp: ASKED, aegis: ASKED, siegeLock: ASKED, riderLaunch: ASKED, wreckRaised: ASKED, shoalCall: ASKED, regrow: ASKED, acidGout: ASKED, shedSkin: ASKED,
  calledGone: 'what your ability brought scatters or lets go: it jumps nowhere', shoalRun: "a shoal turning in on its prey, seen; it jumps nowhere",
  wingLeaving: 'the HUD says it; its jump away is heard (wingOut)', allyRetreat: 'the radio says it; its docking is heard (allyDocked)', vehicleEscaped: SHOWN,
  groupAway: "a fleet's bays send ships all battle long: only your wing's are heard", fighterRetreat: "one of a fleet's, all battle long",
  arrived: 'its jump in is heard (warpIn)', capitalArrived: 'its jump in is heard (capitalIn)', bossArrive: 'its jump in is heard (warpIn), its tune before (bossWarning)',
  eliteArrive: 'its jump in is heard (warpIn)', aceArrive: 'its jump in is heard (warpIn)', pilotArrive: 'its jump in is heard (warpIn)',
  reaverArrive: 'its jump in is heard (warpIn)', standoffStrike: 'their jumps in are heard (warpIn)', guardBeaten: 'he falls silent, and the voices say it', rogueRaid: 'their jumps in are heard (warpIn)', courierArrive: 'its jump in is heard (warpIn)', convoyArrive: 'its jump in is heard (warpIn)', tenderArrive: 'its jump in is heard (warpIn)', tenderDocked: SHOWN, crewMend: SHOWN, droneMend: 'seen, and spoken of on the radio',
  refit: "a refit is heard as you pick it (fit), a change of ship as you make it (shipBought); another ship's is its fusing", orderAway: 'the order was heard as you gave it, and the HUD says it', podAboard: SPOKEN,
  fighterDocked: "one of the fleet's, all battle long: only your wing's docking is heard", fightersLost: 'the bay they were in is heard blowing up; the HUD says how many', repairLost: SHOWN, repairStopped: SHOWN,
  landing: NONE, landed: NONE, launch: NONE, bayClear: SHOWN, orderRefunded: SHOWN, reservesOut: FILL, extraWave: FILL, enemyAnswers: SPOKEN, rivalHeals: SPOKEN,
  podFetched: SPOKEN, pilotDown: 'its explosion is heard; the radio says who', pilotPulls: SPOKEN, flightBreaks: SPOKEN, oath: SPOKEN,
  helped: SPOKEN, helpCall: SPOKEN, rescue: SPOKEN, tailWarned: SPOKEN, distress: SPOKEN,
  quarterAsked: SPOKEN, quarterGiven: SPOKEN, quarterRefused: SPOKEN, calledOut: SPOKEN, challengeTaken: SPOKEN, challengePassed: SPOKEN, challengeOff: SPOKEN, challengeWon: SPOKEN, rivalHolds: SPOKEN,
  gangStir: SPOKEN, haulerStopped: 'its explosion is heard; the comms say what it pays',
  weld: "a repair rig's torches, seen: its patient's bar rises",
  convoyThrough: "its freighters' jumps are heard (convoySafe)", courierCharge: SHOWN, courierDown: 'its explosion is heard',
  shellFlash: SHOWN, relight: SHOWN, shellAway: "its broadside is heard as it opens (broadside)", sectionShield: SHOWN, sectionDark: SHOWN, alarm: SHOWN,
  sectionGone: "a wreck's last fade, long after the break was heard",
  bossUnseal: SHOWN, covering: SHOWN, debrisStrike: HEARD, acidMark: 'the glob is heard leaving (acidVolley)',
  chew: NONE, tractorMiss: NONE, tendrilSlip: NONE, riderTurn: NONE, riderFree: SHOWN, riderFuse: SHOWN, ward: SHOWN, burning: 'seen fuming; the spit that set it was heard', brood: SHOWN,
  glint: "a rail elite's flash of 0.4 s, seen as sparks; it has no sound", lockWarn: 'the lock warning is sounded every frame while it is on you (main.js)', empWind: SHOWN,
  gust: 'the wind is heard rising with it', spout: 'the hurt it does is heard as a hit',
  structureDown: 'its explosion is heard', beachhead: HEARD, lowFlight: NONE, descent: SHOWN,
  droneDown: "one of your pack, which builds it again; the HUD's count says it", wakeStop: 'its husk blowing up is heard',
  stationWarn: SPOKEN, beaconStall: SPOKEN, woundTorn: SPOKEN, huntersBehind: SPOKEN, stationHeld: SPOKEN, towerWarn: SPOKEN, towerLeft: SPOKEN, lastFliers: SPOKEN, gunsLay: SPOKEN, garage: 'its vehicles, lift and gate are heard as they move (main.js), one that is lost as it blows up; the comms say the rest', armourRaid: SPOKEN, warOver: SPOKEN, bombRun: SPOKEN, waveNext: SPOKEN, dropEscort: SPOKEN, landingSoon: SPOKEN, raidSoon: SPOKEN, postRaid: SPOKEN, postHeld: SPOKEN, stalkerBail: SPOKEN, dropshipPast: SPOKEN, baseShipHome: 'its engines are heard as it goes by', baseShips: SPOKEN, baseBroken: 'its explosion is heard', baseFell: 'the run-over screen comes with its own sound',
});
