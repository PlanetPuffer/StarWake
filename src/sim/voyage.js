// The story of the Starwake in ordinary runs (docs/superpowers/specs/2026-12-23-starwake-story-design.md): recordings in
// drifting satellites, four a chapter, always the next in order, and what opens a chapter. Here is what is saved of it,
// what a run carries from sector to sector (run.js), and a sector's part (world.js): the one satellite that holds a
// recording, and when what it says is heard. The words are voyagewords.js's. A sector reads it only for the comms and
// what is drawn: nothing in a fight does, and it draws from streams of its own. (story.js is the rivals' and their oaths'.)
import { createRng, hashSeed } from '../core/rng.js';
import { cleanSaid } from './guardlines.js';
import { relicFitted } from './storyrelics.js';
import { standingRank } from './sides.js';
import { CHAPTERS, NOTES, RECORDINGS } from './voyagewords.js';

/**
 * How many chapters are in the game, from the first: the one switch. One not out has no recordings, and the log says
 * nothing of it. A build that adds a chapter's sector turns it (the design's build plan).
 */
export const CHAPTERS_OUT = 5;
/** Recordings a chapter. */
export const EACH = 4;
/** The rank that opens chapter `n` (1 the first): 2, 4, 6, 8, 10. */
export const rankFor = (n) => 2 * n;

/** At most this many recordings are opened in a run… */
export const RUN_MOST = 2;
/** …none before this sector, one sector in two then holding one… */
export const HOLD_FROM = 2, HOLD_ODDS = 0.5;
/** …and from this one every sector does, until the run's first is opened. */
export const HOLD_SURE = 4;

/** An opened recording is heard once the comms have been quiet this long, or after this long whatever is said… */
export const CLEAR_AIR = 3, WAIT_MOST = 20;
/** …and has the comms this long. */
export const PLAY_TIME = 7;
/** An exchange with a line still to come holds the air this long at most. */
const TALK_MOST = 8;

/** What is saved of the story: how many recordings you have opened (they come in order) and how many chapters are done; and `ship: true` once it has given you the Starwake (giveShip), `seen: true` once the hangar has unveiled it (ui/mystery.js), `ends` the endings you have had (ENDS), `amos` the lines the old guard has said as he helped you (guardlines.js), each absent until then. */
export const newVoyage = () => ({ heard: 0, done: 0 });

/** The same from whatever was saved: whole counts within the story, no chapter done with a recording of it unheard. */
export function mergeVoyage(saved) {
  const count = (n, most) => (Number.isInteger(n) ? Math.min(most, Math.max(0, n)) : 0);
  const heard = count(saved?.heard, RECORDINGS.length);
  return { heard, done: count(saved?.done, Math.floor(heard / EACH)), ...given(saved) };
}
/** Of `voyage`, `ship` where the ship is given, `seen` where it is unveiled, `ends` where the story has ended, and `amos` where the old guard has said anything; else nothing. */
function given(voyage) {
  const owned = voyage?.ship === true, ends = owned && Array.isArray(voyage.ends) ? ENDS.filter((e) => voyage.ends.includes(e)) : [], amos = cleanSaid(voyage?.amos);
  return { ...(owned && { ship: true }), ...(owned && voyage.seen === true && { seen: true }), ...(ends.length > 0 && { ends }), ...(amos.length > 0 && { amos }) };
}

/** `voyage` with the Starwake yours, for good (progress.js ownsShip). */
export const giveShip = (voyage) => ({ ...voyage, ship: true });

/** The story's endings (voyagewords.js ENDINGS), by the side flown for in the last sector. */
export const ENDS = Object.freeze(['compact', 'hegemony', 'bloom', 'none']);
/** The ending of whoever flies for `side`. */
export const endOf = (side) => (ENDS.includes(side) ? side : 'none');
/** Whether the story is won in `voyage`: its last chapter done. From then the sky and the title show what it left. */
export const storyWon = (voyage) => (voyage?.done ?? 0) >= SECTORS.length;
/** Whether the story has ended, but not for `side`, whose ending you have not had: its last sector is offered again (storycard.js). */
export const endLeft = (voyage, side) => storyWon(voyage) && !voyage.ends?.includes(endOf(side));
/** The story's end: `voyage` with the ship yours and the ending of `side` had, once however often it is. */
export const tookHome = (voyage, side) => ({ ...giveShip(voyage), ends: [...new Set([...(voyage.ends ?? []), endOf(side)])] });

/** The rank the story goes by: your highest standing with any side, or all your ships' mastery added up on the same ladder, whichever is more. */
export function voyageRank({ standing, mastery }) {
  const flown = Object.values(mastery).reduce((n, m) => n + m.points, 0);
  return standingRank(Math.max(flown, ...Object.values(standing).map((s) => s.points)));
}

/** What a run takes of the story at launch from `progress`: what you have heard, your rank, and the relic fitted (storyrelics.js), if any. */
export function voyageFor(progress) {
  const relic = relicFitted(progress);
  return { ...progress.voyage, rank: voyageRank(progress), ...(relic && { relic }) };
}

/** Whether chapter `n` is open at `rank` with `done` chapters done: out, your rank enough and the one before it done. */
export const chapterOpen = (n, { rank, done }, out = CHAPTERS_OUT) => n <= out && rank >= rankFor(n) && done >= n - 1;

/** The chapter whose sector waits to be flown (1 the first): the one open and heard to its last recording, or null. */
export const chapterDue = (voyage, out = CHAPTERS_OUT) => (voyage && voyage.heard >= EACH * (voyage.done + 1) && chapterOpen(voyage.done + 1, voyage, out) ? voyage.done + 1 : null);

/** Whether the first beacon is lit in `voyage`: the first chapter done. */
export const roadLit = (voyage) => (voyage?.done ?? 0) >= 1;
/** Whether the repair drones know you for a friend in `voyage`: the second done, the living hull's wound shut. */
export const dronesTame = (voyage) => (voyage?.done ?? 0) >= 2;
/** Whether the two warships of the standoff parted in peace in `voyage`: the third done. */
export const peaceKept = (voyage) => (voyage?.done ?? 0) >= 3;

/** What Encounters says besides of `id`, as far as the story is known in `voyage`: a line each, in order. */
export const storyNotes = (id, voyage) => (NOTES[id] ?? []).filter((n) => (voyage?.heard ?? 0) >= n.heard && (voyage?.done ?? 0) >= n.done).map((n) => n.text);

/** The recording that comes next (its place in RECORDINGS), or null while its chapter is not open. */
export function nextRecording({ heard, done, rank }, out = CHAPTERS_OUT) {
  return heard < RECORDINGS.length && chapterOpen(Math.floor(heard / EACH) + 1, { rank, done }, out) ? heard : null;
}

/** A run's story as it launches with `carried` (voyageFor's): none opened yet, none waiting to be heard. */
export const launchVoyage = (carried) => (carried ? { ...carried, opened: 0, openedIn: 0, waiting: [] } : null);

/** The recording a satellite of the run's sector holds (its place in RECORDINGS), or null: see the odds above; never in a raid or a fleet battle, nor twice in a sector. */
export function recordingHere({ seed, sector, capital, battle, voyage }, out = CHAPTERS_OUT) {
  if (!voyage || capital || battle || sector < HOLD_FROM || voyage.opened >= RUN_MOST || voyage.openedIn === sector) return null;
  const sure = sector >= HOLD_SURE && voyage.opened === 0;
  return sure || createRng(hashSeed(seed, 'recording', sector)).chance(HOLD_ODDS) ? nextRecording(voyage, out) : null;
}

/** What the run brings its sector of the story (createVoyage's `story`), or null for nothing. */
export function voyageHere(run) {
  const holds = recordingHere(run), waiting = run.voyage?.waiting ?? [];
  return holds !== null || waiting.length > 0 ? { holds, waiting } : null;
}

/** The kind of mission that is each chapter's sector, the first at index 0. */
const SECTORS = ['beacon', 'wound', 'standoff', 'lastwatch', 'starwake'];

/** Whether `sim` is the story's last sector, and whether it is won (voyageend.js); a debug key's duel is not. */
export const lastOfStory = (sim) => sim.mix?.story === true;
export const endsStory = (sim) => lastOfStory(sim) && sim.mission?.won === true;

/** The run's story after what `sim` did with it: a chapter is done the moment its sector is won, whatever comes of you after; and its last sector won again is one more ending. */
export function voyageAfter({ voyage: had, sector, side }, sim, out = CHAPTERS_OUT) {
  const now = sim.voyage, due = chapterDue(had, out), won = due !== null && sim.mission?.won === true && sim.mission.kind === SECTORS[due - 1] && (due < SECTORS.length || endsStory(sim));
  const done = won ? { ...had, done: due } : had, voyage = endsStory(sim) && done?.done === SECTORS.length ? tookHome(done, side) : done;
  if (!voyage) return null;
  const on = { ...voyage, ...(sim.said?.length > 0 && { said: [...sim.said] }), ...sim.guardHelp?.carried };
  if (!now) return on;
  const next = { ...on, waiting: [...now.waiting] };
  return now.opened ? { ...next, heard: voyage.heard + 1, opened: voyage.opened + 1, openedIn: sector } : next;
}

/** What is saved once a run that ends with `voyage` banks: every recording opened, heard out or not. */
export function bankVoyage(saved = newVoyage(), voyage) {
  return voyage ? { heard: Math.max(saved.heard, voyage.heard), done: Math.max(saved.done, voyage.done), ...given(saved), ...given(voyage) } : saved;
}

/**
 * The story in a sector: `story` as voyageHere gives it, `satellites` the sector's derelicts, one of which (`amber`,
 * drawn by `rng`) holds the recording. The world says what is broken open (`open`) and every event (`saw`), and steps it;
 * it emits `recording` (`index`, its place in RECORDINGS) as one is heard. `waiting` are those opened and not yet heard
 * out, which the next sector takes on.
 */
export function createVoyage(sim, { story, satellites, rng, emit }) {
  const { holds } = story, waiting = [...story.waiting];
  const amber = holds !== null && satellites.length > 0 ? rng.pick(satellites) : null;
  let opened = false, spokeAt = sim.time, talk = null, since = sim.time, until = null;
  const held = () => sim.radio.holdSmall(waiting.length > 0);
  held();
  return {
    amber,
    waiting,
    get opened() { return opened; },
    /** Satellite `a` broken open by you. */
    open(a) {
      if (a !== amber) return;
      opened = true;
      if (waiting.length === 0) since = sim.time;
      waiting.push(holds);
      held();
    },
    /** An event of the sector's: a line on the radio takes the air. */
    saw(ev) {
      if (ev.type !== 'callout') return;
      spokeAt = sim.time;
      if (ev.talk?.last === false) talk = ev.talk.id;
      else if (ev.talk?.id === talk) talk = null; // another's line in the middle of it does not end it
    },
    step() {
      if (waiting.length === 0 || !sim.player.alive) return;
      if (until === null) {
        const quiet = sim.time - spokeAt >= (talk !== null ? TALK_MOST : CLEAR_AIR);
        if (!quiet && sim.time - since < WAIT_MOST) return;
        until = sim.time + PLAY_TIME;
        emit({ type: 'recording', index: waiting[0] });
      } else if (sim.time >= until) {
        waiting.shift();
        until = null;
        since = sim.time;
        held();
      }
    },
  };
}
