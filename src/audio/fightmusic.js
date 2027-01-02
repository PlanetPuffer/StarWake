// The player of a fight's recorded music (docs/superpowers/specs/2027-01-01-music-design.md, sections 6 and 7): a pack (pack.js) whose layers are named, loudness and all, by five
// levels in its head. It is told how hot the fight is and lays that on the clock of bars it shares with the calm pieces (recorded.js, calm.js). What comes, comes whole on a bar; what goes,
// falls and is never stopped while it is heard. Up a level a bar, down one every two; into the upper two with a run on the drums, and into the top one, where the tune is, only as its phrase
// starts, to play one whole at least. A change is settled just before its bar, from what is asked for then, so a change of mind before it leaves nothing behind.
import { unpackSound } from './pack.js';
import { SEAM, createRecorded, wayOf } from './recorded.js';

const NOTICE = 0.14;  // s from now to the earliest sound: one played once draws breath 0.1 before its bar
const LEAST = 0.13;   // s before a bar at which what starts there can still be settled,
const NEAR = 0.25;    // and how long before it that is done, or as much earlier as frames are far apart
const SURE = 1;       // what is known by then, a fight's first bar and a step its fill runs to, is laid this long before, so that no hitch of a frame is heard in it
const RISE = 0.035;   // s a layer comes in over, whole on the bar
const FALL = 2;       // bars it goes over,
const SHAPE = [[0.25, 0.888], [0.5, 0.595], [0.75, 0.237], [0.9, 0.062], [1, 0]]; // slowly at first: what is left of it by that share of the time
const PHRASE = 4;     // bars, and the next of the tune's phrases starts
const STRUCK = 3;     // the first level whose drums are struck full: a fill runs into it and those above
const SHUT = 900, OPEN = 5700; // Hz a fight is darkened down to when you are hurt, and the cents above it where nothing is cut
const DIMS = { run: 0.5, brass: 0.5 }; // and how loud these are then; the soft drums are out while the full ones play
const SUDDEN = 0.35;  // how loud the heart starts, of what it comes to in a bar
const RESTS = ['soft', 'drums', 'tune', 'heart', 'lead', 'fill', 'big']; // silent in a pause,
const RESTS_IN = 0.4, LONG = 60; // within so many s; and after so many only the bed is left
const ENDS = { soft: 0.5, drums: 0.5, brass: 0.5, tune: 0.5, strings: 1.5, heart: 1.5, choir: 1.5, run: 2, bed: 4 }; // bars each player leaves in when the fight is over,
const THREAD = 1.6, THREAD_HOLDS = 1, THREAD_FALLS = 3.5; // while the pulse carries over: how loud, and for how many bars
const OUT = 5;        // bars till all of it is out
const DROPPED = [[0.5, 0.5], [1, 0.25], [1.5, 0]]; // called off altogether: s, and what is left
const PARTED = [[0.5, 0.7], [1, 0.4], [1.5, 0.15], [2, 0]]; // and with calm to follow: bars, so that it is heard till that comes
const PUSHED = [[0.4, 0.25], [1, 0]];   // the last of a fight under the start of another: bars
const SLIPPED = [[0.3, 0]]; // and what played when the clock jumped
const gainOf = (dB) => 10 ** (dB / 20);

/** The player on `ctx`, out to `out`, on the clock `bars` (recorded.js). `unpack(bytes, rate)` gives a promise of a piece's sound. */
export function createFight(ctx, out, bars, unpack = unpackSound) {
  const { lane, soundOf, take, feed, forgo, letGo, held, count } = createRecorded(ctx, bars, unpack, () => true, true);
  const told = { pack: null, level: 0, hurt: false, paused: false, over: false };
  let now = null;           // the fight playing
  let cold = true;          // nothing was playing that it could follow
  let asked = null;         // the pack asked for last
  let ranAt = -Infinity, holdsTill = -Infinity;
  const leaving = [];       // fights falling, until they are out: `{ fight, end }`
  const timeOf = (b) => bars.timeOf(b);

  function create(pack, land, since) {
    const all = lane(out, cold ? 0 : 1), filter = ctx.createBiquadFilter(), parts = {};
    filter.type = 'lowpass';
    filter.frequency.value = SHUT;
    filter.Q.value = -3; // dB: flat to where it cuts
    filter.connect(all.node);
    for (const name of Object.keys(pack.layers)) { // the heart and its choir, and the end, are not darkened
      const aside = lane(name in pack.hurt || name === 'end' || name === 'hold' ? all.node : filter);
      parts[name] = { name, aside, aim: 1, loud: lane(aside.node, name in pack.hurt || pack.layers[name].loop ? 0 : 1), take: null };
    }
    return { pack, all, filter, dark: wayOf(filter.detune, OPEN), parts, takes: [], land, since, level: -1, stepped: land, decided: land - 1, next: null, hurt: false, paused: false, long: false, pausedAt: 0 };
  }
  /** From bar `b` on `way` goes to `to` over `n` bars. */
  const ease = (way, b, n, to = 0) => {
    const from = way.value(timeOf(b));
    way.go(timeOf(b), SHAPE.map(([x, left]) => [timeOf(b + n * x), to + (from - to) * left]));
  };
  /** Loop `name` is there from bar `b`, where it would be had it played since the fight's bar 1. */
  function enter(fight, name, b) {
    const { pack, land, parts } = fight, part = parts[name], { every } = pack.layers[name], t = timeOf(b) - RISE;
    if (part.take && part.take.out >= b) { // still falling: the same one stays
      part.take.out = Infinity;
      part.take.to.go(t, [[t + SEAM, 1]]);
      return;
    }
    const start = land + Math.floor((b - land) / every) * every, one = take(pack, name, start, part.loud.node, 1, true);
    one.next = Math.floor((b - start) / pack.piece);
    one.from = t;
    fight.takes.push(part.take = one);
  }
  /** What of `one` would start after bar `b` stays away, and it is silent from there. */
  function close(one, b) {
    one.out = b;
    one.to.go(timeOf(b), [[timeOf(b) + SEAM, 0]]);
  }
  /** Loop `name` goes from bar `b` over `n` bars, if it has not begun to. */
  function depart({ parts }, name, b, n) {
    const { take: one, loud } = parts[name];
    if (one?.out !== Infinity) return;
    ease(loud, b, n);
    close(one, b + n);
  }
  function once(fight, name, b) {
    const one = take(fight.pack, name, b, fight.parts[name].loud.node);
    fight.takes.push(one);
    return one;
  }
  /** `fight` is at `level` from bar `b`. */
  function setLevel(fight, b, level) {
    const { levels } = fight.pack, was = levels[fight.level] ?? {}, is = levels[level], up = level > fight.level;
    for (const name of Object.keys(was)) if (!(name in is)) depart(fight, name, b, FALL);
    for (const [name, dB] of Object.entries(is)) {
      const { loud } = fight.parts[name], to = gainOf(dB);
      if (!(name in was)) enter(fight, name, b);
      if (up && !(was[name] >= dB)) loud.go(timeOf(b) - RISE, [[timeOf(b), to]]);
      else ease(loud, b, FALL, to);
    }
    fight.level = level;
    fight.stepped = b;
    if (fight.hurt) setAside(fight, timeOf(b), bars.bar);
  }

  const pieceAt = ({ pack, land }, name, b) => Math.floor(Math.max(0, b - land) % pack.layers[name].every / pack.piece);
  /** The first bar after `b` that the tune may come in on: a phrase of the fight's, counted from the bar it landed on. */
  const phraseAfter = ({ land }, b) => land + (Math.floor((b - land) / PHRASE) + 1) * PHRASE;
  const isReady = ({ buffer, failed }) => buffer || failed;
  /** Whether what `level` has more than the fight has now is there to come in on bar `b`. */
  const ready = (fight, level, b) => Object.keys(fight.pack.levels[level]).every((name) => name in (fight.pack.levels[fight.level] ?? {}) || isReady(soundOf(fight.pack, name, pieceAt(fight, name, b))));
  /** The pieces that what `fight` has laid still has to start, one of each. */
  const nextOf = ({ pack, takes }) => takes.filter((x) => x.start + x.next * pack.piece < x.out).map(({ layer: { pieces }, next }) => pieces[next % pieces.length]);
  const isLeft = (pack) => leaving.some((x) => x.fight.pack === pack);
  /** What may come in on bar `b + 1`, or be settled there, is unpacked now; and of all that is kept only that stays, and the next piece of what plays. */
  function keep(fight, b) {
    const { pack, next } = fight, { levels, hurt, layers, before } = pack, level = Math.max(0, fight.level), top = levels.length - 1, needed = new Set([fight, ...leaving.map((x) => x.fight)].flatMap(nextOf));
    const need = (name, at) => {
      const n = layers[name].loop ? pieceAt(fight, name, at) : 0;
      soundOf(pack, name, n);
      needed.add(layers[name].pieces[n]);
    };
    const enters = (to, at) => { for (const name of Object.keys(levels[to])) if (!(name in (levels[fight.level] ?? {}))) need(name, at); };
    if (fight.level < 0) enters(0, b);
    if (level < STRUCK - 1) enters(level + 1, b + 1);
    if (next) enters(next.level, next.bar);
    else if (level === STRUCK - 1 || level === STRUCK - 2) enters(STRUCK, b + 1); // the fill into it may run as the one below it starts; where a piece ends under the fill, it comes a bar later
    if (level > 0 && level < STRUCK) need('fill');
    if (level === top - 1 && !next) { // the run into the tune, and the tune, if it can be settled on the next bar
      const phrase = phraseAfter(fight, b + 1), name = ['big', 'fill'].find((x) => before[x] === phrase - b - 1);
      if (name) {
        need(name);
        enters(top, phrase);
      }
    }
    for (const at of [b - 1, b, b + 1]) for (const name of Object.keys(hurt)) need(name, at); // a wound may come on any beat, of the bar that plays as well
    if (!('pulse' in (levels[fight.level] ?? {}))) need('pulse', b + 1); // the end may come on any bar
    need('end');
    need('hold');
    letGo((x) => x === pack || isLeft(x), (bytes) => needed.has(bytes));
  }
  /** With no fight playing, only what one asked for starts with and what those still falling have to start stay. */
  function tidy() {
    const { pack } = told, needed = new Set(leaving.flatMap((x) => nextOf(x.fight)));
    if (pack && !told.over) for (const name of firstOf()) needed.add(pack.layers[name].pieces[0]);
    letGo((x) => x === pack || isLeft(x), (bytes) => needed.has(bytes));
  }

  /** The layers a fight starts with. */
  const firstOf = () => [...(cold ? ['pulse'] : told.level > 0 ? ['fill', 'run'] : ['lead', 'pulse']), 'bed'];
  const firstSounds = () => firstOf().map((name) => soundOf(told.pack, name, 0));
  /** With warning, the lead-in from the next bar; with none, the end of a fill from the next beat, and the layers on the bar after; after silence, the bed and the pulse, rising. */
  function begin(clock) {
    const { pack } = told;
    if (!firstSounds().every((s) => s.buffer)) return;
    if (bars.origin === null) bars.start(clock + NOTICE, pack.bar);
    const soon = bars.at(clock + NOTICE), warned = told.level === 0, b = cold || warned ? Math.ceil(soon) : Math.ceil(soon * 4) / 4;
    const land = cold || !warned ? Math.ceil(b) : b + pack.before.lead;
    now = create(pack, land, timeOf(b));
    if (cold) now.all.go(timeOf(b), [[timeOf(b + 1), 1]]);
    else if (warned) once(now, 'lead', b);
    else once(now, 'fill', land - pack.before.fill).from = timeOf(b);
    for (const x of leaving) {
      if (x.end <= timeOf(b + 1)) continue; // it is out by itself
      x.fight.all.sink(now.since, PUSHED.map(([n, left]) => [timeOf(b + n), left]));
      x.end = timeOf(b + 1);
    }
    keep(now, land);
  }
  /** The next step towards what is asked for, if bar `b` is where it starts. */
  function plan(fight, b) {
    const { pack, level } = fight, top = pack.levels.length - 1, to = level + Math.sign(Math.min(told.level, top) - level);
    if (to === level) return;
    if (to < level) {
      if (b - fight.stepped >= (level === top ? PHRASE : FALL)) setLevel(fight, b, to);
      return;
    }
    if (to === top && fight.stepped === b) return; // the level below it is heard for a bar first
    if (to < STRUCK) {
      if (fight.stepped === b || !ready(fight, to, b)) return;
      setLevel(fight, b, to);
      if (to === STRUCK - 1) plan(fight, b); // the fill into the next may run at once
      return;
    }
    const at = to === top ? phraseAfter(fight, b) : b + pack.before.fill;
    const name = at - b === pack.before.big ? 'big' : 'fill';
    if (at - b !== pack.before[name] || !ready(fight, to, at) || !isReady(soundOf(pack, name, 0))) return;
    once(fight, name, b);
    fight.next = { bar: at, level: to };
  }
  /** What happens on bar `b` of `fight`. */
  function settle(fight, b) {
    fight.decided = b;
    if (b < fight.land) return;
    if (told.over || told.pack !== fight.pack) {
      finish(fight, b);
      return;
    }
    if (fight.level < 0) {
      fight.land = b;
      const level = cold ? 0 : Math.min(told.level, 1);
      setLevel(fight, b, ready(fight, level, b) ? level : 0);
      cold = false;
    }
    const { next } = fight;
    if (next && next.bar <= b) {
      fight.next = null;
      if (next.bar === b || next.level === STRUCK) setLevel(fight, b, next.level); // the tune's bar missed: it waits for its next
    }
    if (!fight.next && !told.paused) plan(fight, b);
    keep(fight, b);
  }
  /** `fight` is over on bar `b`: its last chord, a cello that holds, and the players go one after another. */
  function finish(fight, b) {
    const { pack, parts, dark } = fight, { loud } = parts.pulse, at = Math.max(THREAD, loud.value(timeOf(b)));
    enter(fight, 'pulse', b);
    loud.go(timeOf(b) - RISE, [[timeOf(b), at], [timeOf(b + THREAD_HOLDS), at], ...SHAPE.map(([x, left]) => [timeOf(b + THREAD_HOLDS + THREAD_FALLS * x), at * left])]);
    close(parts.pulse.take, b + THREAD_HOLDS + THREAD_FALLS);
    for (const [name, n] of Object.entries(ENDS)) depart(fight, name, b, n);
    for (const one of fight.takes) { // a fill that runs to a later bar
      if (one.round || one.start + pack.before[one.name] <= b) continue;
      one.to.sink(timeOf(b), [[timeOf(b + 0.5), 0]]);
      one.out = b + 0.5;
    }
    if (fight.hurt) dark.go(timeOf(b), [[timeOf(b + 1), OPEN]]);
    once(fight, 'end', b);
    once(fight, 'hold', b);
    holdsTill = timeOf(b) + 2 * pack.spare; // a calm piece asked for then starts a bar after the chord, and is unpacked as the pieces that end under it are let go
    leave(fight, timeOf(b + OUT));
  }
  function leave(fight, end) {
    leaving.push({ fight, end });
    for (const one of fight.takes) one.out = Math.min(one.out, bars.at(end));
    forgo(fight.takes);
    now = null;
    tidy();
  }
  /** How a fight called off goes out: s, and what is left. */
  const wayOut = () => (told.over ? PARTED.map(([n, left]) => [n * bars.bar, left]) : DROPPED);
  /** The fight playing falls from `t` by `way`. */
  function drop(t, way) {
    now.all.sink(t, way.map(([s, left]) => [t + s, left]));
    leave(now, t + way.at(-1)[0]);
  }
  /** What has left is silent: nothing of it stays. */
  function clear(i) {
    const [{ fight }] = leaving.splice(i, 1);
    for (const one of fight.takes) for (const s of one.sources.keys()) s.stop();
    fight.all.node.disconnect();
    if (!now) tidy();
  }

  /** What is aside in `fight` for a wound or a pause goes there from `t`, in `secs`, and what is not comes back. */
  function setAside(fight, t, secs) {
    const { hurt, paused, long, parts, level } = fight;
    for (const part of Object.values(parts)) {
      const { name } = part, aim = (long && name !== 'bed') || (paused && RESTS.includes(name)) ? 0 : !hurt ? 1 : name === 'soft' && level >= STRUCK ? 0 : DIMS[name] ?? 1;
      if (aim === part.aim) continue;
      part.aim = aim;
      part.aside.go(t, [[t + secs, aim]]);
    }
  }
  /** You are hurt, or no longer, from the next beat. */
  function setHurt(fight, clock) {
    const b = Math.max(fight.land, Math.ceil(bars.at(clock + NOTICE) * 4) / 4), t = timeOf(b), n = told.hurt ? 1 : FALL;
    fight.hurt = told.hurt;
    fight.dark.go(t, [[timeOf(b + n), told.hurt ? 0 : OPEN]]);
    setAside(fight, t, n * bars.bar);
    for (const [name, dB] of Object.entries(fight.pack.hurt)) {
      if (!told.hurt) {
        depart(fight, name, b, FALL);
        continue;
      }
      const { loud } = fight.parts[name], to = gainOf(dB);
      enter(fight, name, b);
      loud.go(t - RISE, [[t, Math.max(SUDDEN * to, loud.value(t))], [timeOf(b + 1), to]]);
    }
  }
  function setPaused(fight, clock) {
    if (fight.paused !== told.paused) {
      fight.paused = told.paused;
      fight.long = false;
      fight.pausedAt = clock;
      setAside(fight, clock + SEAM, told.paused ? RESTS_IN : bars.bar);
    } else if (fight.paused && !fight.long && clock - fight.pausedAt > LONG) {
      fight.long = true;
      setAside(fight, clock + SEAM, FALL * bars.bar);
    }
  }

  return {
    /** What the fight is, any time and as often as wanted: its `pack`, or null for none (what plays is out within 1.5 s, or two bars with `over`, from `from` s on); its level, 0 to 4; whether you are `hurt`; whether the game is
     *  paused (mix.js turns all music down then); whether the fight is `over`, which ends it on the next bar. */
    tell(pack, level = 0, hurt = false, paused = false, over = false, from = 0) {
      told.pack = pack;
      told.level = level;
      told.hurt = hurt;
      told.paused = paused;
      told.over = over;
      told.from = from;
    },
    /** Whether what plays in calm space is to be gone at `clock`: from a fight's first note till its last chord has begun. What is asked for after that comes a bar after the chord. */
    holds: (clock) => (now ? clock >= now.since : clock < holdsTill),
    /** The seconds from `clock` till every fight left is silent, or called off. */
    left: (clock) => leaving.reduce((most, { end }) => Math.max(most, end - clock), now && !told.pack ? SEAM + wayOut().at(-1)[0] : 0),
    /** Whether a fight's music cannot start: a sound it starts with would not be unpacked. */
    broken: () => Boolean(told.pack && !told.over && !now && firstSounds().some((s) => s.failed)),
    /** Lays out and starts all that is due; asked every few ms, whatever plays, `clock` the context's time. */
    run(clock) {
      const frame = clock - ranAt, slept = bars.origin === null || frame > 2 * bars.bar, wanted = told.pack !== null && !told.over;
      ranAt = clock;
      if (slept) cold = true;
      else if (!wanted && !now) cold = false;
      if (now && (slept || !told.pack)) drop(slept ? clock + SEAM : Math.max(clock + SEAM, told.from), slept ? SLIPPED : wayOut());
      if (told.pack !== asked) {
        asked = told.pack;
        if (!now) tidy();
      }
      if (!now && wanted) begin(clock);
      if (now) {
        if (now.level >= 0 && now.hurt !== told.hurt) setHurt(now, clock);
        setPaused(now, clock);
        const b = Math.floor(bars.at(clock)) + 1, left = timeOf(b) - clock, laid = b === now.decided, soon = laid || now.level < 0 || now.next?.bar === b ? SURE : NEAR;
        if ((!laid || told.over || told.pack !== now.pack) && left >= LEAST && (left <= soon || left - 1.5 * frame < LEAST)) settle(now, b);
      }
      if (now) feed(now.takes, now.pack, clock);
      for (let i = leaving.length - 1; i >= 0; i--) {
        const { fight, end } = leaving[i];
        if (clock <= end) feed(fight.takes, fight.pack, clock);
        else clear(i);
      }
    },
    /** For the tests and the tools: the level playing (-1, its lead-in; null, no fight), the bar it landed on, `[layer, out]` of what is laid, and the packs and the number of sounds kept. */
    level: () => now?.level ?? null,
    land: () => now?.land ?? null,
    laid: () => now?.takes.map((x) => [x.name, x.out]) ?? [],
    held, count,
  };
}
