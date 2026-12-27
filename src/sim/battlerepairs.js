// Repairs to your capital in a fleet battle (the fleet war design §9.1), bought from the bay: very little for a lot. Here
// are the menu, the jobs open now and what each is worth, the one the crews are at, and what is owed for it. A part
// under repair stands again at once, at a quarter of its hull, and does nothing (see capitalraid.js works) until they
// are done; broken before that, the job is lost. They work on after you launch. The price is the run's (see landing.js).
import { BATTERY, BAY, COOLANT, EMITTER, ENGINE, NODE, crippled, driveOf, sectionOf, sectionWord, settle, silenced, works } from './capitalraid.js';
import { DEFENCE_GAIN, gunScale, isDefence } from './battle.js';
import { BROADSIDE_DAMAGE, BROADSIDE_EVERY } from './capitalfight.js';
import { freeDoor } from './capitaldoors.js';
import { pin } from './boss.js';
import { createBreach } from './breach.js';

/** So many repairs a battle, over all your landings, one at a time; counted apart from the orders (bayorders.js). */
export const REPAIRS_MOST = 3;
/** The share of its hull a part stands at while they work on it. */
export const MENDING = 0.25;
/** The share of the price that comes back when the enemy breaks it before they are done. */
export const LOST_BACK = 0.5;
/** The share of a full bar a patch gives. */
export const PATCH = 0.02;
/** A battle's own terms (`sector.battle.repairs` over these): the `share` of its hull a part comes back with, and what the `first` repair's price is times its own. */
export const REPAIR_TERMS = Object.freeze({ share: 0.5, first: 1 });

/** The menu: each kind's `price`, before the scaling (landing.js mendPrice), the seconds it takes the crews, and the
 * `odds` that they finish: what they had in battles with both squadrons, flown by the average scripted pilot (an
 * engine's a guess: they seldom break). The rival's strikers go for a section's shield first. */
export const REPAIRS = Object.freeze({
  shield: Object.freeze({ price: 700, time: 30, odds: 0.05 }),
  batteries: Object.freeze({ price: 700, time: 30, odds: 0.05 }),
  coolant: Object.freeze({ price: 700, time: 30, odds: 0.05 }),
  control: Object.freeze({ price: 600, time: 30, odds: 0.4 }),
  bay: Object.freeze({ price: 600, time: 40, odds: 0.25 }),
  engine: Object.freeze({ price: 500, time: 25, odds: 0.4 }),
  hull: Object.freeze({ price: 700, time: 0, odds: 1 }),
});
const KINDS = Object.keys(REPAIRS);
/** What repairing a part of each role is; a small gun's is none. */
const KIND_OF = Object.freeze({ [EMITTER]: 'shield', [BATTERY]: 'batteries', [COOLANT]: 'coolant', [NODE]: 'control', [BAY]: 'bay', [ENGINE]: 'engine' });
/** What each kind mends, in the words the fight uses for it. */
const NAMES = Object.freeze({ shield: 'shield', batteries: 'batteries', coolant: 'coolant', control: 'fire control', bay: 'bays', engine: 'engine', hull: 'hull' });

/** A job's (or the work under way's) name: "fore shield", "canyon fire control", "engine". */
export const repairName = ({ kind, word, design }) => `${word ? `${word.toLowerCase()} ` : ''}${kind === 'bay' && design === 'bastion' ? 'hangars' : NAMES[kind]}`;

/**
 * What of `cap` can be repaired, bow to stern, the engines and the bar last: `{ id, kind, section, word (the section's),
 * design, parts }`. What opens a section is one job, all of it that is down; a bay's is it and its twin, one pair a
 * section at a time; an engine's is one of them.
 */
export function repairJobs(cap) {
  const jobs = new Map();
  const add = (kind, section, part = null) => {
    const id = section === null ? kind : `${kind} ${section}`, job = jobs.get(id);
    if (!job) {
      jobs.set(id, { id, kind, section, word: section === null ? '' : sectionWord(cap.plan.sections[section].name), design: cap.design, parts: part ? [part] : [] });
    } else if (kind === 'bay' ? job.parts[0].mount.twin === part.mount.twin : kind !== 'engine') job.parts.push(part);
  };
  for (const p of cap.parts) if (!p.alive && KIND_OF[p.role]) add(KIND_OF[p.role], sectionOf(p), p);
  if (cap.hullBar.hp < cap.hullBar.max) add('hull', null);
  const order = (j) => (j.section === null ? 100 : 10 * j.section) + KINDS.indexOf(j.kind);
  return [...jobs.values()].sort((a, b) => order(a) - order(b));
}

/** What stands behind a ring or its like is worth this share of what losing it would cost, once that is shut again. */
const SHELTER = 0.5;
/** A pair of bays launching again is worth this share of a full bar a minute: next to nothing, as measured. */
const BAYS_A_MINUTE = 0.002;

/** `ask`'s answer as `cap` would stand with `parts` of its back, `cap` left as it was. */
export function asIf(cap, parts, ask) {
  const { drive, crippled: was } = cap, mending = parts.map((p) => p.mending); // one whose repair was lost is still marked
  for (const p of parts) Object.assign(p, { alive: true, mending: false });
  readAgain(cap);
  const answer = ask();
  parts.forEach((p, i) => Object.assign(p, { alive: false, mending: mending[i] }));
  settle(cap);
  Object.assign(cap, { drive, crippled: was });
  return answer;
}

/** Part `p` of a capital, down, stands again in its place in `sim`, at `share` of its hull; `mending`, it does nothing yet (see capitalraid.js works). */
export function raise(sim, p, share, mending, emit) {
  Object.assign(p, { alive: true, mending, burnt: false, stun: 0, breach: createBreach(), sound: share * p.dmg.hullMax });
  Object.assign(p.dmg, { hull: share * p.dmg.hullMax, shield: 0, dead: false, regenTimer: mending ? Infinity : 0 }); // no shield while it does nothing
  pin(p);
  sim.enemies.push(p);
  emit({ type: 'spawn', ship: p });
}

/** `parts` of `cap`, standing again, at work: the doors they guard shut again, and the ship's state is read again. */
export function atWork(cap, parts) {
  for (const p of parts) for (const door of p.mount.doors ?? []) freeDoor(cap, door);
  readAgain(cap);
}

/** `cap`'s state read off its parts, now that some are back: its sections, its drive, and whether it is crippled. */
function readAgain(cap) {
  settle(cap);
  cap.drive = driveOf(cap);
  cap.crippled = crippled(cap);
}

/**
 * What repair `job` is worth to `cap` against `foe` now, in shares of a full bar by the fight's end: the broadsides it
 * spares you and adds to yours (battle.js gunScale) over the time left once it is done, what it shelters, what its bays
 * send, all by the chance it is done at all; or the patch.
 */
export function worthOf(job, cap, foe) {
  const share = (c) => c.hullBar.hp / c.hullBar.max;
  if (job.kind === 'hull') return Math.min(PATCH, 1 - share(cap));
  const second = BROADSIDE_DAMAGE / BROADSIDE_EVERY / cap.hullBar.max; // the share of a bar that guns at their base take
  const ours = gunScale(cap, foe), theirs = gunScale(foe, cap);
  const left = Math.min(share(cap) / theirs, share(foe) / ours) / second - REPAIRS[job.kind].time;
  if (left <= 0) return 0;
  let gain = asIf(cap, job.parts, () => gunScale(cap, foe) - ours + theirs - gunScale(foe, cap));
  if (OPENERS.has(job.kind)) {
    let all = 0, behind = 0;
    for (const p of cap.parts) {
      if (!isDefence(p)) continue;
      all += p.dmg.hullMax;
      if (works(p) && !silenced(p) && sectionOf(p) === job.section) behind += p.dmg.hullMax;
    }
    gain += (SHELTER * DEFENCE_GAIN * behind) / all;
  }
  return REPAIRS[job.kind].odds * left * (gain * second + (job.kind === 'bay' ? BAYS_A_MINUTE / 60 : 0));
}
/** The jobs that shut a section again. */
const OPENERS = new Set(['shield', 'batteries', 'coolant']);

/** The suggestion holds until another job is worth this many times it, so it does not flicker as you reach for the key. */
const HOLDS = 1.25;

/**
 * `sim`'s battle's repairs, on `terms` (see REPAIR_TERMS). `hooks`: `open()`, whether your capital takes ships in now,
 * and `emit`. What is under way stands in `work`: its `parts`, the seconds `left` and the `price` paid.
 */
export function createRepairs(sim, { terms, hooks: { open, emit } }) {
  const { share, first } = { ...REPAIR_TERMS, ...terms };
  let work = null, placed = 0, held = null;

  /** Whether the two capitals' fight is over, or yours has none here: either bar down, whatever the finisher has yet to do. */
  const decided = () => !sim.home?.fleet || Boolean(sim.battleOver) || !sim.home.cap.alive || sim.capitals.some((c) => c.battle && c.hullBar.hp <= 0);
  const foe = () => sim.capitals.find((c) => c.battle && c !== sim.home.cap);
  const broken = () => work.parts.some((p) => !p.alive);
  /** What of the price comes back should the work end now: half once the enemy has broken it, all once the fight is decided. */
  const back = () => (broken() && !decided() ? Math.round(work.price * LOST_BACK) : work.price);
  const said = ({ kind, section, word, design }) => ({ kind, section, word, design });

  /** The work ends, `type` said of it with the `amount` that comes back; what of it still stood is gone, unbroken. */
  function stop(type) {
    const amount = back();
    for (const p of work.parts) if (p.alive) {
      p.alive = false;
      emit({ type: 'despawn', id: p.id });
    }
    emit({ type, ...said(work), amount });
    work = null;
  }

  function finish() {
    const { cap } = sim.home;
    for (const p of work.parts) {
      Object.assign(p, { mending: false, sound: share * p.dmg.hullMax });
      Object.assign(p.dmg, { hull: p.sound, regenTimer: 0 });
    }
    atWork(cap, work.parts);
    emit({ type: 'repairDone', ...said(work) });
    work = null;
  }

  return {
    /**
     * What the bay may buy: `jobs`, each with its `price` before the scaling, its `time`, and the `best` one's id, the one
     * worth most now; `placed`, how many so far, and `first`, the first one's price in times its own; the `work` under way
     * (its `left`) or null; and the `reason` none may be bought now ('busy', 'limit') or null. Null with nothing broken,
     * no fleet battle, or one decided.
     */
    status() {
      if (decided() || !open()) return null;
      const { cap } = sim.home, all = repairJobs(cap);
      if (!work && all.every((j) => j.kind === 'hull')) return null;
      const worth = new Map(all.map((j) => [j.id, worthOf(j, cap, foe())]));
      const top = all.reduce((a, b) => (worth.get(b.id) > worth.get(a.id) ? b : a), all[0]);
      if (!worth.has(held) || worth.get(top.id) > HOLDS * worth.get(held)) held = top?.id ?? null;
      return {
        placed, first, best: held, reason: work ? 'busy' : placed >= REPAIRS_MOST ? 'limit' : null,
        jobs: all.map((j) => ({ ...j, price: REPAIRS[j.kind].price, time: REPAIRS[j.kind].time })),
        work: work && { ...said(work), left: work.left },
      };
    },

    /** The crews start on job `id` from the bay you are aboard, `price` paid: whether they did. A patch is on at once. */
    begin(id, price) {
      if (sim.player.landing?.phase !== 'aboard' || sim.opening || decided() || !open() || work || placed >= REPAIRS_MOST) return false;
      const { cap } = sim.home, job = repairJobs(cap).find((j) => j.id === id);
      if (!job) return false;
      placed++;
      if (job.kind === 'hull') {
        cap.hullBar.hp = Math.min(cap.hullBar.max, cap.hullBar.hp + PATCH * cap.hullBar.max);
        emit({ type: 'repairDone', ...said(job) });
        return true;
      }
      work = { ...said(job), parts: job.parts, left: REPAIRS[job.kind].time, price };
      for (const p of job.parts) raise(sim, p, MENDING, true, emit);
      return true;
    },

    /** A step: the crews get on with it, unless the enemy has broken it again or the fight is over. */
    step(dt) {
      if (!work) return;
      if (decided()) stop('repairStopped');
      else if (broken()) stop('repairLost');
      else if ((work.left -= dt) <= 1e-9) finish();
    },

    /** What the crews are at, for the HUD: `{ kind, section, word, design, left }`, or null. */
    under: () => work,

    /** What was paid for work not done, owed back should the run end now. */
    owed: () => (work ? back() : 0),
  };
}
