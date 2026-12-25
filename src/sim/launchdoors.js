// The Arsenal's launch doors (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md, §2 to §5 and "Decided"): which
// frame of doors opens and when, its missiles out one after another, what a frame blown up tears off the ship, and when
// the deck guns speak. Six frames of eight doors, three down each side. One frame opens at a time (two in the second
// phase), fires in a ripple and shuts, and the next opens as it has; in the third every one left jams open and they fire
// one missile at a time, for good. With all six gone the reload hatch in the stern takes over. No more than CAP of its
// missiles fly at once: at the cap a door holds its missile back. The deck guns fill what the doors leave: one at a time
// while there are missiles to come, all together once the last is away. So it is never quiet, and never both at once.
// Pure: a state and its steps, no ship, no world and nothing drawn by lot. A frame's place is its number: the right
// side's 0 to 2 from the bow, then the left's (gen/warships/arsenal.js).

export const FRAMES = 6;       // frames of doors…
export const DOORS = 8;        // …of so many doors, a missile behind each…
const A_SIDE = FRAMES / 2;     // …so many frames a side
export const CAP = 24;         // the most of its missiles that fly at once

export const FIRST = 2;        // s after it arrives that the first klaxon sounds…
export const EVERY = Object.freeze({ 1: 5.1, 2: 6 }); // …and from one to the next, by phase
export const OPENS = 1.6;      // a frame's lids swing up this long, and it can be hurt from the first instant…
export const RIPPLE = 0.14;    // …then its missiles go, one this long after another…
export const DONE = 2.8;       // …none later than this, whatever the cap held back…
export const SHUT = 4.2;       // …and its lids are down again by here, new missiles behind them…
const SHUTS = 0.8;             // …having taken this long to come down
export const JAM_EVERY = 0.55; // the jammed doors fire one missile this often between them
export const RELOAD = Object.freeze({ every: 4, rounds: 4, shut: 3.4 }); // the reload hatch: a klaxon this often, so many missiles, and shut again by then
const RELOAD_FIRST = 1;        // …the first this long after the last frame is gone

/** Its missiles: their speed, how fast they turn (radians a second; `bent`, out of a jammed door), how long they burn, what each hurts, and how near one shot down sets off the next. */
export const MISSILE = Object.freeze({ speed: 95, turn: 1.6, bent: 0.7 * 1.6, life: 8, damage: 9, blast: 9 });

const LOADED = DOORS / 2;      // with this many still inside, a frame that blows takes them with it…
export const TEAR = Object.freeze({ full: 0.075, empty: 0.0375 }); // …and tears this share of the ship's whole hull off it; an emptier one, that

export const GLOW = 0.5;       // the deck guns' muzzles glow this long…
export const BURST = 2;        // …before those that bear fire together for this long
const TURN = 0.5;              // else one fires at a time, each this long in its turn

const bank = (full, shut) => ({ full, shut, rounds: full, age: null, wait: 0, sent: 0, gone: false });

/**
 * Its doors as it arrives, all shut. A frame: its missiles when loaded (`full`) and still inside (`rounds`), when its
 * lids are down again (`shut`), seconds since its lids began to open (`age`; null: shut), until its next missile may go
 * (`wait`), how many it has sent jammed (`sent`), and whether
 * it is `gone`; the `reload` hatch the same. `next`: until the next klaxon; `lull`: since the doors had last a missile
 * to send (null while they have one); `jam`: until the jammed doors' next; `turn`: the frame that sent their last;
 * `last`: the frame opened last on each side; `room`: how many more may fly, this step; `did`: what this step did;
 * `clock` runs from the start.
 */
export function createDoors() {
  return { phase: 1, waves: 0, clock: 0, next: FIRST, lull: GLOW + BURST, jam: 0, turn: -1, last: [A_SIDE - 1, A_SIDE - 1], room: CAP, did: [], frames: Array.from({ length: FRAMES }, () => bank(DOORS, SHUT)), reload: bank(RELOAD.rounds, RELOAD.shut) };
}

/** The side frame `i` is on: 1 its right, -1 its left. */
export const sideOf = (i) => (i < A_SIDE ? 1 : -1);
/** How many frames stand, on `side` or (0) in all. */
const standing = (doors) => doors.frames.filter((f) => !f.gone).length;
/** Whether its hull is armoured: while a frame stands. */
export const doorsStand = (doors) => doors.frames.some((f) => !f.gone);
/** Whether its doors are jammed open: in its third phase, while any stand. */
export const jammed = (doors) => doors.phase === 3 && doorsStand(doors);

/** Whether frame `i` can be hit: while it is open. Shut, it is hull. */
export const frameOpen = (doors, i) => !doors.frames[i].gone && doors.frames[i].age !== null;

/**
 * The next frames to open with side `facing` to you. Its missiles home, so either side serves: in its first phase the side
 * to you but every third time the far one, in its second one of each. Each side's frames take their turns; a side with
 * none left leaves it all to the other.
 */
function nextFrames(doors, facing) {
  const picked = [], far = doors.phase === 1 && doors.waves++ % 3 === 2;
  for (const side of far ? [-facing, facing] : [facing, -facing]) {
    const at = side > 0 ? 0 : 1, last = doors.last[at];
    for (let k = 1; k <= A_SIDE && picked.length < doors.phase; k++) {
      const n = (last + k) % A_SIDE, i = at * A_SIDE + n;
      if (doors.frames[i].gone) continue;
      picked.push(i);
      doors.last[at] = n;
      break; // one a side; the second time round takes what the other side could not give
    }
  }
  if (picked.length > 0 && picked.length < doors.phase) {
    const side = sideOf(picked[0]), at = side > 0 ? 0 : 1;
    for (let k = 1; k <= A_SIDE && picked.length < doors.phase; k++) {
      const n = (doors.last[at] + k) % A_SIDE, i = at * A_SIDE + n;
      if (!doors.frames[i].gone && !picked.includes(i)) picked.push(i);
      if (picked.length === doors.phase) doors.last[at] = n;
    }
  }
  return picked;
}

/** How far open bank `f`'s lids are, 0 to 1. */
function lids({ age, shut }, stuck) {
  if (age === null) return 0;
  return age < OPENS ? age / OPENS : stuck ? 1 : Math.min(1, Math.max(0, (shut - age) / SHUTS));
}

/** Bank `f` begins to open. */
const open = (f) => Object.assign(f, { age: 0, wait: OPENS });

/** Whether bank `f` has a missile yet to send. */
const sending = (f) => !f.gone && f.age !== null && f.age < DONE && f.rounds > 0;

/** Whether a wave is under way: doors open with a missile yet to send. */
export const waving = (doors) => doors.frames.some(sending) || sending(doors.reload);

/** Missile `cell` of bank `f`, frame `i` (null: the reload hatch), goes, if the cap has room; whether it did. */
function launch(doors, i, cell) {
  if (doors.room <= 0) return false;
  doors.room--;
  doors.did.push({ type: 'launch', frame: i, cell, turn: jammed(doors) ? MISSILE.bent : MISSILE.turn });
  return true;
}

/** Open bank `f`, frame `i`, a step on: its next out if it is due and has room, and shut again at its time with new ones inside. */
function cycle(doors, f, i, dt) {
  f.age += dt;
  f.wait -= dt;
  if (f.wait <= 0 && sending(f)) {
    if (launch(doors, i, f.full - f.rounds)) {
      f.rounds--;
      f.wait += RIPPLE;
    } else f.wait = 0; // held at the cap: those that wait still go one by one
  }
  if (f.age >= f.shut) Object.assign(f, { age: null, rounds: f.full });
}

/**
 * Its doors `dt` on, in `phase`, its side `facing` you (1 its right, -1 its left), `flying` of its missiles in flight.
 * What happens, in order: `{ type: 'klaxon', frames }` (the frames that begin to open; none: the reload hatch),
 * `{ type: 'launch', frame, cell, turn }` (a missile out of door `cell` of a frame, or with `frame` null of the
 * hatch, that turns at `turn`), `{ type: 'jam', frames }` (what stands is open for good). The list is the doors' own:
 * the next step empties it.
 */
export function stepDoors(doors, dt, { phase, facing, flying }) {
  const { did, frames, reload } = doors;
  did.length = 0;
  doors.room = CAP - flying;
  doors.clock += dt;
  if (phase !== doors.phase) {
    doors.phase = phase;
    if (jammed(doors)) did.push({ type: 'jam', frames: jamOpen(doors) });
  }
  if (jammed(doors)) {
    stepJammed(doors, dt);
    doors.lull = null;
    return did;
  }
  doors.next -= dt;
  if (doors.next <= 0 && reload.age === null && frames.every((f) => f.age === null)) { // no wave over the last: it waits for every lid to be down
    const stands = doorsStand(doors), next = stands ? nextFrames(doors, facing) : [];
    for (const i of next) open(frames[i]);
    if (!stands) open(reload);
    doors.next += stands ? EVERY[phase] : RELOAD.every;
    did.push({ type: 'klaxon', frames: next });
  }
  for (let i = 0; i < FRAMES; i++) if (frameOpen(doors, i)) cycle(doors, frames[i], i, dt);
  if (reload.age !== null) cycle(doors, reload, null, dt);
  doors.lull = waving(doors) ? null : doors.lull === null ? 0 : doors.lull + dt;
  return did;
}

/** Every frame that stands swings open, from as far as it is, and stays so, loaded for good; which they are. */
function jamOpen(doors) {
  const left = doors.frames.flatMap((f, i) => (f.gone ? [] : [i]));
  for (const i of left) Object.assign(doors.frames[i], { age: OPENS * lids(doors.frames[i], false), rounds: DOORS });
  doors.jam = OPENS;
  return left;
}

/** The jammed doors a step on: one missile every JAM_EVERY between them, each frame in its turn; one the cap holds goes as soon as there is room. */
function stepJammed(doors, dt) {
  for (const f of doors.frames) if (!f.gone) f.age += dt;
  doors.jam -= dt;
  if (doors.jam > 0) return;
  let i = doors.turn;
  do i = (i + 1) % FRAMES; while (doors.frames[i].gone);
  const f = doors.frames[i];
  if (!launch(doors, i, f.sent % DOORS)) {
    doors.jam = 0;
    return;
  }
  f.sent++;
  doors.turn = i;
  doors.jam += JAM_EVERY;
}

/** Frame `i` is blown up: whether with its missiles still in it (`full`), and the share of the ship's whole hull that `tears` off. The last of them gone, the reload hatch opens soon. */
export function loseFrame(doors, i) {
  const f = doors.frames[i], full = jammed(doors) || f.rounds >= LOADED;
  f.gone = true;
  f.age = null;
  if (!doorsStand(doors)) doors.next = RELOAD_FIRST;
  return { full, tears: full ? TEAR.full : TEAR.empty };
}

/** How frame `i` (null: the reload hatch) is drawn, into `out`: how far `open`, how hot its lamps (`heat`), the share of its missiles gone (`spent`). */
export function doorPose(doors, i, out = {}) {
  const f = i === null ? doors.reload : doors.frames[i];
  out.open = lids(f, i !== null && doors.phase === 3);
  out.heat = Math.min(1, 2 * out.open);
  out.spent = 1 - f.rounds / f.full;
  return out;
}

/** Whether the deck guns that bear fire together now. */
export const gunsTogether = (doors) => doors.lull !== null && doors.lull >= GLOW && doors.lull < GLOW + BURST;
/** How hot their muzzles glow: rising to 1 before they fire together, and 1 while they do. */
export const gunsGlow = (doors) => (gunsTogether(doors) ? 1 : doors.lull !== null && doors.lull < GLOW ? doors.lull / GLOW : 0);
/** Whether the gun that is `place`th of the `bearing` ones that bear on you may fire now: all of them together, else each in its turn. */
export const gunSpeaks = (doors, place, bearing) => gunsTogether(doors) || place === Math.floor(doors.clock / TURN) % bearing;
