// The game's sound. Calm flight and ordinary fights have recorded music (calm.js, fightmusic.js), fetched once it is wanted
// (packs.js); all else is synthesized with Web Audio: the rest of the music, and theirs till a pack is there (written in score.js, played by band.js), the held
// sounds (the engine, the wind, a burner's fire, a solar flare round you, the lance's charge, the beam carbine, the warp tunnel) and every sound
// made once and let go (sounds.js), played through the mix (mix.js).
//
// createAudio owns whether any of it exists, and whether it is awake. While the sound is off there is no AudioContext at
// all (so a silent tab is no source in the system's volume mixer), and every sound is a no-op. Turning it on builds the
// context then, on that click or key; turning it off closes it. It is awake while the game is played, and in a menu from a
// sound of the menu's own until LINGER seconds after it, or till the music of a run that is over has sunk, and while the game is paused,
// if it has music; never on a hidden tab.
// Asleep, the context is suspended, after a short fade, and the music's timer stopped: nothing runs. While the settings page is open the game's
// sound is asleep wherever it was opened, to go on from there when it shuts, and the page's examples are played on a
// second context of their own, closed with it. Without an AudioContext (or if it refuses
// to start) the sound stays silent behind the same interface, so the game never has to check.

import { TUNNEL } from './arrivals.js';
import { createShelf } from './baked/shelf.js';
import { ORDER, USERS, soundOf, userOf } from './baked/users.js';
import { createVoices } from './baked/voice.js';
import { createBand } from './band.js';
import { createCalm } from './calm.js';
import { LINES } from './fight.js';
import { createFight } from './fightmusic.js';
import { REST } from './heat.js';
import { createKit } from './kit.js';
import { createMix } from './mix.js';
import { unpackSound } from './pack.js';
import { createPacks } from './packs.js';
import { createBars } from './recorded.js';
import { SECTOR, calmly, ordinary, partOf } from './score.js';
import { BEAM_CARBINE, HELD, JUMP, at, bakedLevel, levelOf } from './sheet.js';
import { SOUNDS } from './sounds.js';
import { createPlaces } from './places.js';
import { CALM, LOUD, PLACES, createCalmTurns, createFightTurns } from './turns.js';
import { KINDS, gainsOf, mergeVolume, silent } from './volume.js';
import { createWaiting } from './waiting.js';
import { createRng, randomSeed } from '../core/rng.js';

const MUSIC_LOOKAHEAD = 0.12;   // s of notes queued ahead of the clock
const MUSIC_TICK = 25;          // ms between scheduler ticks
const PACK_WAIT = 4;            // s a sector's recorded music, or the launch's, is waited for before the band plays instead
const UNDER = 1.3;              // s of a band's ending left, its last chord ringing out, when a recorded fight may come in under it
const LINGER = 2;               // s awake after a menu's last sound
const CLOSE_AFTER = 100;        // ms from the fade of an example to its context's end
const SLEEP_AFTER = 300, FALL_ASLEEP = 0.06; // ms from the sound's fade to its sleep or its end, and the fade's time constant, s
const SINK = 2500, SINKS = 0.35; // and the same where a run is left from its pause: its music sinks away, and a recorded piece, a bar (2.31 s) in going, is out before the sleep, or the rest of it would start the next run
const TRY_GAP = 0.15;           // s between two sounds of a slider being dragged
const FADED = 8;                // a fade's time constants to nothing
/** The Starwake's chord (setChord): an open A, low, each note twice, `apart` cents either way; its filter from `shut` at rest to `open` in a boost, Hz. */
const CHORD = Object.freeze({ notes: [55, 82.41, 110, 164.81], apart: 4, level: 0.022, shut: 140, open: 1500 });
const NOOP = () => {};
/** The buses a baked sound plays on: its own, and everyone else's where it is a gun another may fire. */
const BAKED_BUSES = [...new Set(Object.keys(USERS).flatMap((user) => (SOUNDS[soundOf(user)].bus === 'yours' ? ['yours', 'guns'] : SOUNDS[soundOf(user)].bus)))];
const QUIET = Object.freeze({ scene: 'sector', stage: SECTOR.calm }); // the music till it is told
/** The places out of flight: of a run that is over, and of the screens between runs. */
const RESTING = new Set(['over', 'title', 'hangar']);
/** What is told to the held sounds and the music, rather than made once. */
const IN_STEP = new Set(['shipDies', 'rogueGreat']); // long ones played in step with what is seen: as the game goes on after a pause, so do they, baked
const SETTERS = ['setEngine', 'setWind', 'setBurner', 'setFlare', 'setGuns', 'setCharge', 'setCarbine', 'setSnare', 'setTunnel', 'setChord', 'setMuffled', 'cut', 'drumFill', 'endMusic', 'sayWaiting'];

/**
 * The game's sound. `volume` is the player's setting (volume.js; off by default); `resume()` and `suspend()` say whether
 * the game is being played, `setHidden(on)` whether its tab is out of sight. `every(fn, ms)` runs the music's scheduler on
 * a timer and `later(fn, ms)` something once, each returning its cancel (tests pass their own to drive them by hand).
 * `shelf` holds the baked sounds (baked/shelf.js), made from the first time there is sound and kept through its being turned off;
 * `packs` the recorded music (packs.js), and `unpack` what makes its sounds (pack.js unpackSound); `seed` orders the calm pieces, another on each visit to the page.
 *
 * Each sound of sounds.js is a method: its own arguments, then the place it comes from (hearing.js), or
 * `{ level }`, or nothing for one of yours, here, at full.
 */
export function createAudio(Ctx = globalThis.AudioContext, { volume = mergeVolume(null, true), every = repeat, later = once, shelf = createShelf(), packs = createPacks(), unpack = unpackSound, seed: own = randomSeed() } = {}) {
  let sound = null; // the built sound, while it is on
  let inPlay = false; // between resume() and suspend()
  let paused = false; // from pause() to the next of them
  let hidden = false;
  let menu = null; // what a menu is making heard, 'dock' (its own sounds) or a run's 'ending' (that and the music), until it has lingered
  let forget = NOOP; // cancels the timer that ends it
  let awake = null; // what was heard of the sound when last settled; null, it slept
  let paged = false; // while the settings page is open
  let example = null, heardOf = null, forgetExample = NOOP; // its sound, once an example is asked for; what of it is heard now, 'music' or buses
  let yours = [], near = []; // the recipes your ship's guns play and those of this sector's own, asked for before the rest
  let music = null, scene = QUIET, hurt = false, great = false, heat = 0; // this sector's music, where it stands, your hull, whether something great is near and how hot the fight is: for a sound built mid-sector
  let place = null; // where you are round the fights: a place of turns.js PLACES, or null
  const opening = { due: true, on: false }; // whether the title's piece is still to be played, once a page, before the first run; and whether it plays
  let calms = null; // the calm pieces' turns, for as long as the page is open
  let fights = null; // and the ordinary fights' turns
  /** The packs wanted are sent for, if there is music to be heard: a sector's, or a place's before there is any. */
  const fetchPack = () => { if ((music || place) && gainsOf(audio.volume).music > 0) packs.fetch(); };
  /** A sound built as the game now stands, or null where there is none to be had. `from`: the packs its calm music may play; none, the band plays it. */
  function build(from = null) {
    if (silent(audio.volume) || typeof Ctx !== 'function') return null;
    let ctx;
    try {
      ctx = new Ctx();
    } catch {
      return null; // refused: silent
    }
    const built = buildSound(ctx, { every, later, shelf, yours, near, packs: from, unpack, opening, seed: own });
    if (music) built.setMusic(music);
    built.setScene(scene);
    if (from) built.setPlace(place); // an example on the settings page is heard wherever you are
    built.setHurt(hurt);
    built.setNear(great);
    built.setHeat(heat);
    return built;
  }
  const start = () => { fetchPack(); sound ??= build(packs); };
  /** Built if it should be, and awake or asleep as things now stand. */
  function settle() {
    if (inPlay || menu) start();
    const gains = gainsOf(audio.volume), plays = inPlay && !paged && !hidden;
    if (!plays) sound?.hold();
    const heard = paged ? null : inPlay ? 'play' : paused && gains.music > 0 && music ? 'pause' : menu;
    const wakes = Boolean(sound && heard && !hidden), leaves = awake !== null && !wakes;
    if (!leaves) sound?.hear(gains, heard, wakes && awake === null); // what was heard falls asleep as it was
    if (wakes) {
      if (heard !== 'dock' && (awake === null || awake === 'dock')) sound.setScene(scene); // forgotten where it sank, and no menu's sound brings it back
      sound.dim(heard === 'pause');
      sound.wake(gains.music > 0 && heard !== 'dock');
    } else sound?.sleep(leaves, awake === 'pause' && !hidden && !paged && gains.music > 0);
    awake = wakes ? heard : null;
    if (plays) sound?.goOn();
  }
  /** The examples' sound, awake while one is heard. */
  function settleExample(atOnce = false) {
    if (!example) return;
    const gains = gainsOf(audio.volume);
    example.hear(gains, heardOf, atOnce);
    if (heardOf && !hidden) example.wake(heardOf === 'music' && gains.music > 0);
    else example.sleep();
  }
  /** The examples done with: what is heard of them fades out, and their context goes. */
  function endExample() {
    forgetExample();
    const done = example, heard = heardOf && !hidden;
    example = heardOf = null;
    if (!heard) return done?.close();
    done.fade();
    later(() => done.close(), CLOSE_AFTER);
  }
  /** The seconds the music of a run's end goes on. */
  const endingLeft = () => (sound && gainsOf(audio.volume).music > 0 ? sound.ending() : 0);
  /** Awake in a menu for `what`, `seconds` long, and a little after. */
  function stir(what, seconds) {
    forget();
    const left = menu === 'ending' ? endingLeft() : 0; // heard out, whatever is pressed over it
    menu = left > 0 ? 'ending' : what;
    settle();
    forget = left === Infinity ? NOOP : later(rest, Math.max(seconds + LINGER, left) * 1000);
  }
  /** What a menu's sound was for is over. A run that is over and the screens between runs are heard all the same, for as long as their place has music. */
  function rest() {
    forget();
    menu = null;
    if (inPlay || paused || !RESTING.has(place) || endingLeft() === 0) return settle();
    menu = 'ending';
    stir('ending', 0);
  }
  /** Seen again, from a hidden tab or the settings page: what a menu's sound had left is heard from where it was. */
  function goOn() {
    if (!menu) rest();
    else if (paged) settle();
    else stir(menu, 0);
  }
  function setPlaying(on, pause = false) {
    forget();
    menu = null;
    inPlay = on;
    if (on) opening.due = opening.on = false;
    paused = pause;
    rest();
  }
  const audio = {
    volume,
    /** What your ship now carries, by its sounds' names: made first, so its first shot is already the heavy one. */
    carry(names) {
      yours = recipesOf(names);
      sound?.carry(yours);
    },
    /** What only the sector being made can play (`sectorSounds`): made before it is heard, so its first time is the heavy one too. The last sector's own go. */
    expect(names) {
      near = recipesOf(names);
      sound?.expect(near);
    },
    /** What has come into it that it was not made with, kept beside that. */
    also(names) {
      const more = recipesOf(names).filter((recipe) => !near.includes(recipe));
      if (more.length === 0) return;
      near = [...near, ...more];
      sound?.expect(near);
    },
    /** From the first click or key in `page` that a browser lets sound start from, which not every key is (Escape): what the screen that is up plays is heard. */
    wakenBy(page) {
      const kinds = ['pointerdown', 'keydown'];
      const press = () => {
        if (sound?.running()) return kinds.forEach((kind) => page.removeEventListener(kind, press));
        start();
        rest();
      };
      for (const kind of kinds) page.addEventListener(kind, press);
    },
    resume: () => setPlaying(true),
    suspend: () => setPlaying(false),
    /** The game is paused, to go on from there: its music goes on, dark and quiet, and nothing else of it. */
    pause: () => setPlaying(false, true),
    /** The run is over, its summary up: what the music ends on is heard out, under the sounds of what the run gained. */
    finish() {
      sound?.forgetWaiting();
      sound?.forgetHeld();
      if (endingLeft() === 0) return setPlaying(false);
      inPlay = paused = false;
      menu = 'ending';
      return stir('ending', 0);
    },
    setHidden(on) {
      hidden = on;
      if (!on) goOn();
      else {
        forget(); // asleep, nothing of it is played out meanwhile
        settle();
      }
      settleExample();
    },
    /** The settings page is open, or shut again. A menu's sound it was opened over (a run's ending) goes on from where it was. */
    setPage(on) {
      paged = on;
      if (on) {
        forget();
        settle();
        return;
      }
      endExample();
      goOn();
    },
    /** This sector's music, from its seed and environment, and whether the run can be won in it, kept for a sound built later in the sector. */
    setMusic(seed, environment, winnable = false) {
      if (seed === music?.seed && environment === music.environment) return;
      calms ??= createCalmTurns(packs, createRng(own).fork('music'));
      fights ??= createFightTurns(packs, createRng(seed).fork('music:fights'));
      fights.end();
      music = { seed, environment, calms, fights };
      packs.turn(winnable);
      if (sound) fetchPack();
      sound?.setMusic(music);
      example?.setMusic(music);
      settle(); // its timer, had there been no music till now
      settleExample();
    },
    /** Where the music stands (score.js), from the next bar line or beat; null, it falls silent. */
    setScene(state) {
      scene = state;
      sound?.setScene(state);
    },
    /** Where you are round the fights, as often as wanted: 'title', 'hangar', every screen between runs, 'jump', the star map's tunnel too, 'over', 'won' (turns.js PLACES), or null. */
    setPlace(next) {
      if (next === place) return;
      place = next;
      if (place === 'launch') packs.takeOff();
      else if (!sound) packs.landed();
      packs.between(RESTING.has(place) ? [...((opening.due || opening.on) && place !== 'over' ? [PLACES.title] : []), PLACES.hangar, PLACES.launch] : null);
      if (sound) fetchPack();
      sound?.setPlace(place);
      if (menu === 'ending') stir('ending', 0);
      else if (!menu) rest();
    },
    /** Your hull is nearly gone, or is not. */
    setHurt(on) {
      hurt = on;
      sound?.setHurt(on);
    },
    /** How hot the fight is, 0 to 4 (heat.js). */
    setHeat(level) {
      heat = level;
      sound?.setHeat(level);
    },
    /** Something great (a planet, the dead ship, a capital) is near in calm flight, or is not. */
    setNear(on) {
      great = on;
      sound?.setNear(on);
    },
    setVolume(next) {
      audio.volume = next;
      if (silent(next)) {
        forget();
        menu = null;
        const gone = sound;
        if (awake) {
          gone.fade(FALL_ASLEEP);
          later(() => gone.close(), SLEEP_AFTER);
        } else gone?.close();
        sound = null;
        awake = null;
        endExample();
        return;
      }
      start(); // on the click that turned it on, as a browser wants
      if (menu !== 'ending') rest();
      else settle();
      settleExample();
    },
    /** On the settings page, what kind `id` (volume.js KINDS, or `overall`) sounds like: some of the music, or one sound. */
    sample(id) {
      const kind = KINDS[id === 'overall' ? 'menus' : id];
      if (!paged || hidden || !(gainsOf(audio.volume)[kind.buses[0]] > 0)) return;
      if (!example) {
        example = build(); // the band's: it is heard at once, where a recorded piece rises over seconds
        example?.setScene(scene ?? QUIET); // a run over has no scene of its own left
      }
      if (!example) return;
      const [name, a, b] = kind.example ?? [], recipe = SOUNDS[name], atOnce = !heardOf;
      forgetExample();
      heardOf = recipe ? kind.buses : 'music';
      forgetExample = later(() => { heardOf = null; settleExample(); }, ((recipe ? lasts(recipe, a, b) : 0) + LINGER) * 1000);
      settleExample(atOnce);
      if (recipe) example.play(name, recipe, a, b, undefined, TRY_GAP);
    },
  };
  /** Sounds playing now on bus `bus` (mix.js), or on all of them: for the tests and the tools. */
  audio.playing = (bus) => (paged ? example : sound)?.playing(bus) ?? 0;
  /** Whether anything `of` that id (`cut`) is still heard. */
  audio.sounding = (of) => sound?.sounding(of) ?? false;
  /** What music plays now, in words (`heard` below): for the tests and the tools. */
  audio.music = () => (paged ? example : sound)?.heard() ?? '';
  /** The level the recorded fight music plays at, 0 to 4; -1 as it leads in, null with no fight: for the tests and the tools. */
  audio.fightLevel = () => sound?.fightLevel() ?? null;
  /** Baked sounds still being made (baked/shelf.js), 0 when all are there: for what records the game. */
  audio.baking = () => shelf.waiting;
  for (const name of SETTERS) audio[name] = (a, b, c) => sound?.[name](a, b, c);
  // Three arguments at most, passed as they are: no array a call, as the warnings are called every frame.
  for (const [name, recipe] of Object.entries(SOUNDS)) {
    audio[name] = (a, b, c) => {
      if (hidden || paged) return; // asleep under the page, it would all be heard at once when that shut
      if (!inPlay) {
        if (recipe.bus !== 'dock' || !gainsOf(audio.volume).dock) return; // the fight is not heard in a menu
        stir('dock', lasts(recipe, a, b));
      }
      sound?.play(name, recipe, a, b, c, inPlay ? 0 : TRY_GAP);
    };
  }
  return audio;
}

const lasts = ({ dur }, a, b) => (typeof dur === 'function' ? dur(a, b) : dur);
const once = (fn, ms) => {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
};
function repeat(fn, ms) {
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
}

/** The recipes that entries `names` of `USERS` play, each once; one that has none gives none. */
const recipesOf = (names) => [...new Set(names.flatMap((name) => USERS[name]?.recipe ?? []))];

/** Every sound, built on `ctx`; `close()` lets go of the context and the music's timer. */
function buildSound(ctx, { every, later, shelf, yours, near, packs, unpack, opening, seed }) {
  const kit = createKit(ctx), mix = createMix(ctx, ctx.destination), voices = createVoices(ctx, mix, shelf);
  let carried = yours, expected = near, effects = false; // your guns' recipes, the sector's own, and whether a bus a baked sound plays on is turned up: nothing is baked before
  shelf.want([], (ears, rate) => {
    const b = ctx.createBuffer(ears.length, ears[0].length, rate);
    ears.forEach((x, i) => b.copyToChannel(x, i));
    return b;
  });

  const band = createBand(kit, mix.bus('music'));
  const recorded = (level) => { const g = ctx.createGain(); g.gain.value = level; g.connect(mix.bus('recorded')); return g; };
  const bars = createBars(), fight = createFight(ctx, recorded(LOUD.fight), bars, unpack), calm = createCalm(ctx, recorded(LOUD.calm), createRng(seed).fork('music:phrases'), unpack, bars), places = createPlaces(ctx, recorded(LOUD.calm), bars, unpack);
  let place = null; // where you are round the fights (setPlace)
  let music = null, asked = null; // whose music it is, and where it stands
  let stretch = null;             // what plays this stretch of calm flight, 'pack' or 'band'; null, not settled yet
  let battle = null, won = false; // and this ordinary fight, with its breathers, until it is over; and whether it is won
  let since = null, rested = Infinity; // from when a pack has been waited for, where you are; the seconds flown since the last fight was heard
  let paused = false, taken = 0;       // whether the game stands still; when this was last settled
  let heat = 0, hurt = false;          // how hot the fight is (heat.js), and whether your hull is nearly gone
  const isQuiet = () => calmly(asked);
  const settleBattle = (to) => { [battle, won] = [to, false]; return to; };
  /** Who plays the fight that starts: recorded music, if any style's pack is there, or the band. */
  const startBattle = () => settleBattle(packs && music?.fights.begin() ? 'pack' : 'band');
  /** Whether the recorded fight has what is asked for: an ordinary fight, and the breaths between its waves. Won, or after longer, it ends on its chord. */
  function fightHasIt(clock) {
    if (ordinary(asked)) {
      if (battle === null) startBattle();
      if (packs) music?.fights.met();
    } else if (!isQuiet() || (battle === 'band' && rested >= REST)) settleBattle(null);
    if (battle === 'pack' && fight.broken()) {
      packs.drop(music.fights.now());
      startBattle();
    }
    if (battle !== 'pack') return false;
    const over = isQuiet() && (won || asked.stage === SECTOR.gate || rested >= REST);
    if (over && fight.level() === null) { // its last chord is laid
      settleBattle(null);
      rested = Infinity;
      return false;
    }
    if (fight.level() !== null || band.ending(clock) <= UNDER) fight.tell(packs.of(music.fights.now()), fight.level() === null && places.arriving() ? Math.max(heat, 1) : heat, hurt, paused, over); // just after a jump there is no time for its lead-in
    band.set(null, 0, true);
    return true;
  }
  const packOf = (name) => (packs && PLACES[name] ? packs.of(PLACES[name]) : null);
  /** What is played where you are: a run won goes on into hyperspace, and the page's first hangar waits for the title's piece. */
  function playedAt(clock) {
    if (place === 'won') return places.done(clock) || places.now() === 'jump' ? 'jump' : place;
    if (place !== 'title' && place !== 'hangar') return place;
    if (places.now() === 'title' ? !places.done(clock) || (packs.coming(PLACES.hangar) && !packOf('hangar')) : opening.due && places.now() === null && (packOf('title') || packs?.coming(PLACES.title))) return 'title';
    return 'hangar';
  }
  /** Whether `piece`, whose pack is not there, is still waited for: it may come, and nothing has been waited for too long since you came here. */
  function waits(piece, clock) {
    since ??= clock;
    return packs.coming(piece) && clock - since < PACK_WAIT;
  }
  /** Whether a place round the fights is all that is heard. Hyperspace plays on till what it leads to can start. */
  function placeHasIt(clock) {
    places.ready(packOf('over'));
    const at = playedAt(clock), pack = packOf(at);
    if (pack) {
      if (at === 'hangar' && opening.on) { // played, and done with
        opening.on = false;
        packs.between([PLACES.hangar, PLACES.launch]);
      }
      places.tell(at, pack, clock, null, at === 'launch' ? packOf('hangar') : null);
      if (at === 'title') [opening.due, opening.on] = [false, true];
    } else if (place === 'launch') return places.now() !== null || waits(PLACES.launch, clock); // late, or lost: what plays, plays on till you are there, and no calm music begins; with nothing playing it is calm flight
    else if (RESTING.has(place)) {
      if (places.now() !== 'over' || !packs.coming(PLACES[at])) places.tell(null, null, clock); // what sounds there goes on till it is there
      return true;
    } else if (!['jump', 'launch'].includes(places.now()) || !asked) places.tell(null, null, clock, places.now() === 'hangar' && asked && isQuiet() ? 'under' : null);
    else if (ordinary(asked) && (battle ?? startBattle()) === 'pack') { // its own lead comes over the run
      if (fight.holds(clock)) places.tell(null, null, clock);
      return false;
    } else if (!isQuiet()) places.tell(null, null, clock, packOf('jump') && 'up', packOf('jump'));
    else {
      const piece = packs.of(music.calms.now());
      if (piece ? calm.ready(piece) : !waits(music.calms.now(), clock)) places.tell(null, null, clock, places.now() === 'launch' ? 'out' : 'go');
    }
    if (places.strikes(clock + MUSIC_LOOKAHEAD)) return true;
    return places.now() !== null;
  }
  /** Who plays what is asked for: recorded music in calm flight and in an ordinary fight, the band all else, each once the other is out of the way. */
  function take(clock) {
    const quiet = isQuiet();
    if (!paused) {
      rested += clock - taken;
      if (packs) music?.fights.fly(clock - taken);
    }
    taken = clock;
    if (packs) music?.calms.run(calm.heard(), calm.over());
    if (!quiet) {
      rested = asked ? 0 : Infinity; // you fell, or left: what comes is no breather
      stretch = since = null;
    }
    if (placeHasIt(clock)) {
      settleBattle(null);
      stretch = null;
      rested = Infinity;
      const now = places.now() === null || (RESTING.has(place) && places.now() !== 'hangar'); // the blow, or nothing to come: what played goes at once; else not before what comes
      fight.tell(null, 0, false, paused, !now, now ? 0 : bars.timeOf(places.begins())); // under what comes it goes more slowly than under the blow
      band.set(null, 0, true);
      if (now) calm.leave(clock);
      else calm.sink(places.begins());
      return;
    }
    if (!quiet && (battle === 'pack' ? fight.holds(clock) : battle === 'band' || !ordinary(asked))) places.yield(clock);
    if (fightHasIt(clock)) return;
    fight.tell(null, 0, false, paused, quiet);
    if (quiet && stretch !== 'pack') { // the band gives way to a pack that comes late, once it can sound
      const piece = packs && music?.calms.now(), pack = piece && packs.of(piece);
      if (pack && asked.stage === SECTOR.calm && rested < REST) return band.set(asked); // only a breath between two waves
      if (pack && (stretch === null || calm.ready(pack))) stretch = 'pack';
      else if (!piece || !waits(piece, clock)) stretch = 'band';
      else return band.set(band.resting(clock) ? null : asked); // what plays, plays on
    }
    if (stretch === 'pack' && calm.broken(packs.of(music.calms.now()))) {
      music.calms.fail();
      stretch = null; // another, from the next step on
      return;
    }
    if (stretch === 'pack') band.set(null);
    else band.set(asked, Math.max(fight.left(clock), calm.leave(clock, asked && !quiet ? 240 / partOf(asked).bpm : 0)));
  }
  const queue = () => {
    const clock = ctx.currentTime;
    take(clock);
    band.run(clock + MUSIC_LOOKAHEAD, clock);
    fight.run(clock);
    if (fight.holds(clock)) calm.leave(clock, bars.bar);
    else if (stretch === 'pack' && band.resting(clock)) calm.play(packs.of(music.calms.now()), places.lands());
    calm.run(clock);
    places.run(clock);
    if (packs && place !== 'launch' && !places.holds(packOf('launch')) && packs.landed()) packs.fetch();
  };
  let faded = false; // whether all of it was faded out, and not woken since
  let stopTicking = null, falling = null, sinking = null; // cancels the music's timer; the sleep that follows a fade, till it sleeps or wakes; and the end of music left to sink, whatever wakes the rest

  // What is held leads through here to your bus, as loud as the level it `follows` (volume.js: the bus of that kind).
  const helds = new Map();
  const heldTo = (follows = 'yours') => {
    let held = helds.get(follows);
    if (!held) {
      held = ctx.createGain();
      held.gain.value = HELD;
      held.connect(mix.bus('yours', follows));
      helds.set(follows, held);
    }
    return held;
  };
  /** `param` as it is asked for every frame, moved only when the answer has changed: each move is an event for the audio thread to keep. */
  const follow = (param) => {
    let at = param.value;
    return (to, over) => {
      if (Math.abs(to - at) <= 0.005 * Math.max(Math.abs(to), Math.abs(at))) return;
      at = to;
      param.setTargetAtTime(to, ctx.currentTime, over);
    };
  };

  /** The loudness of a held sound ending in `gain`, which leads on only while it is heard: what leads nowhere costs the audio thread nothing. */
  const heldBy = (gain, follows) => {
    const held = heldTo(follows);
    gain.gain.value = 0;
    const to = follow(gain.gain);
    let on = false, gone = 0; // `gone`: when its last fade is over
    return (level, over) => {
      const t = ctx.currentTime;
      if (level > 0) {
        if (!on) gain.connect(held);
        [on, gone] = [true, Infinity];
      } else if (gone === Infinity) gone = t + FADED * over;
      else if (on && t > gone) {
        gain.disconnect();
        on = false;
      }
      to(level, over);
    };
  };

  // Engine: brown noise and a low saw through a lowpass that opens with speed.
  const engFilter = ctx.createBiquadFilter();
  engFilter.type = 'lowpass';
  engFilter.frequency.value = 300;
  const engGain = ctx.createGain();
  engGain.gain.value = 0;
  engFilter.connect(engGain).connect(heldTo('ships'));
  const engNoise = ctx.createBufferSource();
  engNoise.buffer = kit.brown;
  engNoise.loop = true;
  engNoise.connect(engFilter);
  engNoise.start();
  const engTone = ctx.createOscillator();
  engTone.type = 'sawtooth';
  engTone.frequency.value = 46;
  const engToneGain = ctx.createGain();
  engToneGain.gain.value = 0.25;
  engTone.connect(engToneGain).connect(engFilter);
  engTone.start();

  // Wind, in a planet's atmosphere: white noise through a bandpass that rises and opens with speed.
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 400;
  windFilter.Q.value = 0.7;
  const windGain = ctx.createGain();
  windFilter.connect(windGain);
  const windNoise = ctx.createBufferSource();
  windNoise.buffer = kit.white;
  windNoise.loop = true;
  windNoise.connect(windFilter);
  windNoise.start();

  // A burner's fire near you on a Bloom pilot's own ground (see sim/landingforce.js): a low roar that gutters.
  const fireFilter = ctx.createBiquadFilter();
  fireFilter.type = 'bandpass';
  fireFilter.frequency.value = 340;
  fireFilter.Q.value = 0.6;
  const gutter = ctx.createGain();
  const flutter = ctx.createOscillator();
  flutter.frequency.value = 7.5;
  const flutterDepth = ctx.createGain();
  flutterDepth.gain.value = 0.35;
  flutter.connect(flutterDepth).connect(gutter.gain);
  flutter.start();
  const fireGain = ctx.createGain();
  fireFilter.connect(gutter).connect(fireGain);
  const fireNoise = ctx.createBufferSource();
  fireNoise.buffer = kit.white;
  fireNoise.loop = true;
  fireNoise.connect(fireFilter);
  fireNoise.start();

  // The guns of a battle on the ground (see groundwar.js): the whole front rolling far off, uneven, and the nearer you are to where it runs, the thud and rattle of it over that.
  const gunsFar = ctx.createGain(), gunsNear = ctx.createGain(), gunsNoise = ctx.createBufferSource();
  gunsNoise.buffer = kit.brown;
  gunsNoise.loop = true;
  for (const [type, freq, q, rolls, to] of [['lowpass', 85, 0.7, [[0.31, 0.3], [0.83, 0.25]], gunsFar], ['bandpass', 170, 0.9, [[2.7, 0.35], [4.3, 0.3]], gunsNear]]) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    gunsNoise.connect(f).connect(g).connect(to);
    for (const [beat, depth] of rolls) {
      const osc = ctx.createOscillator(), d = ctx.createGain();
      osc.frequency.value = beat;
      d.gain.value = depth;
      osc.connect(d).connect(g.gain);
      osc.start();
    }
  }
  gunsNoise.start();

  // A solar flare round you: the same noise hissing over your hull, spitting unevenly, over a little of its roar.
  const flareGain = ctx.createGain(), spit = ctx.createGain();
  for (const [type, freq, peak] of [['highpass', 3400, 0.5], ['bandpass', 210, 1.1]]) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = type;
    f.frequency.value = freq;
    g.gain.value = peak;
    fireNoise.connect(f).connect(g).connect(type === 'highpass' ? spit : flareGain);
  }
  spit.connect(flareGain);
  for (const [freq, depth] of [[5.3, 0.22], [13.7, 0.2]]) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.frequency.value = freq;
    g.gain.value = depth;
    osc.connect(g).connect(spit.gain);
    osc.start();
  }

  // The lance's charge: it gathers, two saws climbing a fifth apart over a narrow band of air, till the lance speaks
  // (sounds.js `beam`) and they are cut; held on past the charge they climb a little further.
  const chargeGain = ctx.createGain();
  const chargeAir = ctx.createBiquadFilter();
  chargeAir.type = 'bandpass';
  chargeAir.frequency.value = 600;
  chargeAir.Q.value = 3;
  const chargeSaws = [1, 1.5].map((ratio) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 70 * ratio;
    g.gain.value = 0.028;
    osc.connect(g).connect(chargeGain);
    osc.start();
    return { osc, ratio };
  });
  const chargeNoise = ctx.createBufferSource(), chargeHiss = ctx.createGain();
  chargeNoise.buffer = kit.white;
  chargeNoise.loop = true;
  chargeHiss.gain.value = 0.09; // what the narrow band leaves of it is a third
  chargeNoise.connect(chargeAir).connect(chargeHiss).connect(chargeGain);
  chargeNoise.start();

  // The beam carbine: two notes beating against each other while its beam is up, opening as it warms (see setCarbine),
  // and more under them as it is levelled.
  const beamGain = ctx.createGain();
  const beamTones = [['triangle', 1, 0.1], ['triangle', 1.503, 0.06], ['triangle', 2.006, 0.035]].map(([type, ratio, peak]) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = 160 * ratio;
    g.gain.value = peak;
    osc.connect(g).connect(beamGain);
    osc.start();
    return { osc, ratio };
  });
  const beamAir = ctx.createBiquadFilter(), beamHiss = ctx.createGain(), beamNoise = ctx.createBufferSource();
  beamAir.type = 'bandpass';
  beamAir.frequency.value = 1800;
  beamAir.Q.value = 1.5;
  beamHiss.gain.value = 0.06;
  beamNoise.buffer = kit.white;
  beamNoise.loop = true;
  beamNoise.connect(beamAir).connect(beamHiss).connect(beamGain);
  beamNoise.start();
  const beamLow = ctx.createOscillator(), beamLowGain = ctx.createGain();
  beamLow.setPeriodicWave(kit.thump);
  beamLow.frequency.value = 80;
  beamLowGain.gain.value = 0;
  beamLow.connect(beamLowGain).connect(beamGain);
  beamLow.start();
  let lit = false; // whether the carbine's beam is up

  // The Snare's lines on you: a taut note each (see setSnare).
  const lines = LINES.map((freq) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start();
    return heldBy(gain);
  });

  // The tunnel of your own jump: its notes over a low air (see setTunnel).
  const tunnelGain = ctx.createGain(), tunnelAir = ctx.createBiquadFilter(), tunnelNoise = ctx.createBufferSource(), tunnelWind = ctx.createGain();
  for (const freq of TUNNEL.notes) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = TUNNEL.note;
    osc.connect(gain).connect(tunnelGain);
    osc.start();
  }
  tunnelAir.type = 'lowpass';
  tunnelAir.frequency.value = TUNNEL.dull;
  tunnelNoise.buffer = kit.brown;
  tunnelNoise.loop = true;
  tunnelWind.gain.value = TUNNEL.air;
  tunnelNoise.connect(tunnelAir).connect(tunnelWind).connect(tunnelGain);
  tunnelNoise.start();
  const tunnel = heldBy(tunnelGain, 'ships');

  // The Starwake's chord, under its engine: made the first time it is heard, since few fly it (see setChord).
  let chord = null;
  function makeChord() {
    const gain = ctx.createGain(), open = ctx.createBiquadFilter();
    open.type = 'lowpass';
    open.frequency.value = CHORD.shut;
    for (const freq of CHORD.notes) for (const cents of [-CHORD.apart, CHORD.apart]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = cents;
      osc.connect(open);
      osc.start();
    }
    open.connect(gain);
    return { gain: heldBy(gain, 'ships'), bright: follow(open.frequency) };
  }

  const engine = { gain: follow(engGain.gain), dull: follow(engFilter.frequency), note: follow(engTone.frequency) };
  const wind = { gain: heldBy(windGain, 'ships'), pitch: follow(windFilter.frequency) };
  const fire = heldBy(fireGain, 'ships'), flare = heldBy(flareGain), guns = { far: heldBy(gunsFar, 'guns'), near: heldBy(gunsNear, 'guns') };
  const charging = { gain: heldBy(chargeGain), bright: follow(chargeAir.frequency), notes: chargeSaws.map(({ osc, ratio }) => ({ to: follow(osc.frequency), ratio })) };
  const carbine = { gain: heldBy(beamGain), bright: follow(beamAir.frequency), low: follow(beamLow.frequency), depth: follow(beamLowGain.gain), notes: beamTones.map(({ osc, ratio }) => ({ to: follow(osc.frequency), ratio })) };

  let going = [], held = []; // of `IN_STEP`: what plays now, `{ asked, since, ends }`, and what waits for the game to go on, `{ asked, begun }`
  const last = {}, own = {}; // when each sound last began, and when yours did
  const waiting = createWaiting(play);
  /** Sound `name`, `recipe` its entry in sounds.js, with its own arguments and then its place; `gap` seconds at least after the last. */
  function play(name, recipe, a, b, c, gap) {
    const t = ctx.currentTime, place = recipe.takes === 0 ? a : recipe.takes === 1 ? b : c;
    const apart = Math.max(gap, typeof recipe.gap === 'function' ? recipe.gap(a) : recipe.gap ?? 0);
    if (t - last[name] < apart) return;
    const bus = recipe.bus === 'yours' && place?.theirs ? 'guns' : recipe.bus, long = lasts(recipe, a, b);
    const user = userOf(name, a, b), voice = mix.hears(bus, place?.near) ? voices.of(user, t - (own[user ?? name] ?? -Infinity)) : null, rate = voice ? voices.rate(voice, a) : 1;
    const level = (voice ? bakedLevel(user, a, b) : levelOf(name, a, b)) * (place?.level ?? 1);
    const duck = typeof recipe.duck === 'function' ? recipe.duck(a, b) : recipe.duck ? { kind: recipe.duck, wait: 0, hold: recipe.hold ?? long } : null;
    const kept = IN_STEP.has(name) && Boolean(place?.of); // kept past this call, so copied: a hearing fills its one place anew each time
    if (!begin({ name, recipe, a, b, place: kept ? { ...place } : place ?? {}, bus, user, voice: voice && kept ? voices.one(voice) : voice, rate, level, long, duck, kept }, t)) return;
    last[name] = t;
    if (!place?.theirs) own[user ?? name] = t;
    if (name === 'missileWarn') waiting.warned(t + long);
  }
  /** What `play` made of a sound heard from `t`, or, `begun` seconds of it heard before the game stood still, the rest of it: whether there was room for it. */
  function begin(asked, t, begun = 0) {
    const { name, recipe, a, b, place, bus, user, voice, rate, level, long, duck } = asked, rings = (voice ? Math.max(voices.long(voice, rate, a), recipe.over ? long : 0) : long) - begun;
    const out = mix.open(bus, t, Math.max(0, long - begun), { rings, near: place.near, side: place.side, level, sure: duck !== null || (typeof recipe.sure === 'function' ? recipe.sure(a) : Boolean(recipe.sure)), of: place.of ?? null });
    if (!out) return false;
    if (asked.kept) going = [...going.filter((g) => g.ends > t), { asked, since: t - begun, ends: t + rings }];
    if (duck) {
      const gone = Math.max(0, begun - duck.wait); // of its hold
      if (gone < duck.hold) mix.duck(duck.kind, t + duck.wait - begun + gone, duck.hold - gone, place.of ?? null, duck.at);
    }
    if (!voice) { recipe.play(kit, t, out, a, b); return true; }
    voices.play(voice, t, rate, a, out, bus, level, place, begun);
    if (!recipe.over) return true;
    const beside = ctx.createGain(); // as loud as in the plain one
    beside.gain.value = levelOf(name, a, b) / bakedLevel(user, a, b);
    beside.connect(out);
    recipe.over(kit, t - begun, beside, a, b, begun);
    return true;
  }
  return {
    /** What is heard (mix.js `hear`): `atOnce`, waking, if it slept and was not still on its way there. */
    hear(gains, what, atOnce) {
      const on = BAKED_BUSES.some((bus) => gains[bus] > 0);
      if (on && !effects) shelf.want([...new Set([...carried, ...expected, ...ORDER])]);
      effects = on;
      mix.hear(gains, what, atOnce && !falling);
    },
    carry(recipes) {
      carried = recipes;
      if (effects) shelf.want(recipes, undefined, true);
    },
    expect(recipes) {
      expected = recipes;
      shelf.keep([...carried, ...recipes]);
      if (effects) shelf.want(recipes, undefined, true);
    },
    playing: (bus) => mix.playing(ctx.currentTime, bus),
    sounding: (of) => mix.sounding(of, ctx.currentTime) || held.some(({ asked }) => asked.place.of === of),
    /** The game stands still: what plays in step with it ends here, and a baked one waits. */
    hold() {
      const t = ctx.currentTime, were = going.filter((g) => g.ends > t);
      going = [];
      for (const { asked, since } of were) {
        mix.cut(asked.place.of, t);
        if (asked.voice) held.push({ asked, begun: t - since });
      }
    },
    /** And goes on: so does what waited, from where it was. */
    goOn() {
      const were = held;
      held = [];
      for (const { asked, begun } of were) begin(asked, ctx.currentTime, begun);
    },
    /** The run is over: none of it goes on. */
    forgetHeld() { going = []; held = []; },
    /** All of it down to nothing, the room's echo too, without a click. */
    fade(over) {
      this.still();
      mix.fade(ctx.currentTime, over);
      faded = true;
    },
    /** Whether the browser lets it play, and it is not asleep. */
    running: () => ctx.state === 'running',
    /** The game is paused, or is not: its music dark and quiet. */
    dim(on) {
      paused = on;
      mix.dim(on, ctx.currentTime);
    },
    /** Running; the music's timer too, if it `plays`. A timer rather than the game loop, so a slow frame never starves the queue. */
    wake(plays) {
      if (faded) mix.rise(ctx.currentTime); // on its way down, or asleep since
      faded = false;
      falling?.();
      falling = null;
      ctx.resume().catch(NOOP);
      if (plays && (music || place)) {
        sinking?.();
        sinking = null;
        stopTicking ??= every(queue, MUSIC_TICK);
      } else if (!sinking) this.still();
    },
    /** Suspended, `heard` till now once it has faded. Asked whatever the context says it is: one just made is not yet running, but will be. */
    sleep(heard = false, sinks = false) {
      const suspend = () => { falling = null; this.still(); ctx.suspend().catch(NOOP); };
      if (heard && sinks) { // the music goes as where nothing is asked for, under a slow fade
        asked = null;
        mix.sink(SINKS);
        sinking = later(() => { sinking = null; this.still(); }, SINK);
        falling = later(suspend, SINK);
      } else if (heard) {
        this.fade(FALL_ASLEEP);
        mix.sink(FALL_ASLEEP); // and its buses, so that what wakes it on its way finds them falling
        falling = later(suspend, SLEEP_AFTER);
      } else if (!falling) suspend();
    },
    still() {
      stopTicking?.();
      stopTicking = null;
    },
    /** One asked for now; a message waits while a missile's warning sounds. */
    play(name, recipe, a, b, c, gap) {
      if (!recipe.message || !waiting.keep(ctx.currentTime, name, recipe, a, b, c, gap)) play(name, recipe, a, b, c, gap);
    },
    /** What plays of `id`, who is gone, ends (see hearing.js `of`). */
    cut(id, fade) {
      going = going.filter(({ asked }) => asked.place.of !== id);
      held = held.filter(({ asked }) => asked.place.of !== id);
      mix.cut(id, ctx.currentTime, fade);
    },
    /** Your engine, `speed` 0 (it idles) to 1; `open`, how much of it reaches you, 0 in the tunnel of your jump. */
    setEngine(speed, boosting, open = 1) {
      const b = boosting ? 1 : 0;
      engine.gain((0.05 + speed * 0.08 + b * 0.08) * open, 0.15);
      engine.dull(220 + speed * 500 + b * 900, 0.2);
      engine.note(42 + speed * 20 + b * 25, 0.2);
    },
    /** Your own guns and engines are heard as from behind a wall. */
    setMuffled(on) { mix.muffle('yours', on, ctx.currentTime); },
    /** The Starwake's one low chord, held: it opens as the ship speeds up, `speed` 0 to 1, wider still on a boost; null: no Starwake. */
    setChord(speed, boosting) {
      if (speed === null && !chord) return;
      chord ??= makeChord();
      chord.gain(speed === null ? 0 : CHORD.level * (0.55 + 0.45 * speed), 0.35);
      chord.bright(CHORD.shut * (CHORD.open / CHORD.shut) ** (speed === null ? 0 : 0.75 * speed + (boosting ? 0.25 : 0)), 0.5);
    },
    /** The wind's strength, 0 (none) to 1 (full boost in atmosphere); see ambient.js windOn. */
    setWind(level) {
      wind.gain(level * 0.14, 0.25);
      wind.pitch(300 + level * 1400, 0.3);
    },
    /** How loud a burner's fire is near you, 0 (none) to 1 (on top of it). */
    setBurner(level) { fire(level * 0.5, 0.2); },
    /** The guns of a battle on the ground you are over: how loud the whole of it is, 0 (none) to 1, and how near you are to where the two armies meet, 0 to 1. */
    setGuns(level, near = 0) { guns.far(level * 0.3, 0.3); guns.near(level * near * 0.32, 0.3); },
    /** Whether a solar flare burns you: its hiss. */
    setFlare(inside) { flare(inside ? 0.2 : 0, 0.08); },
    /** The lance's charge, 0 (silent) to 1 (charged), then on to 2 at full overcharge, `x` its level, 0 (1) to 1 (5). */
    setCharge(level, x = 0) {
      const full = Math.min(1, level), over = Math.max(0, level - 1);
      charging.gain(level > 0 ? levelOf('beam', x) / HELD * (0.15 + 0.85 * full + 0.2 * over) : 0, 0.04);
      for (const { to, ratio } of charging.notes) to(70 * (1 + 5 * full + over) * ratio, 0.04);
      charging.bright(600 * (5200 / 600) ** full, 0.04);
    },
    /** The Snare's lines held on you, a taut hum for each of `whole` not yet cut (0: none). */
    setSnare(whole) { lines.forEach((line, i) => line(i < whole ? 0.012 : 0, 0.08)); },
    /** The hum of your own jump's tunnel, 0 (none) to 1 (whole): up at once, down in some 2 s to lie under the map's music, and gone behind the light. */
    setTunnel(level) { tunnel(level * JUMP / HELD, level === 0 ? 0.05 : level < 1 ? 0.65 : 0.2); },
    /** The beam carbine's hum: `warmth` 0 (just opened) to 1 (warm) while its beam is up, `x` its level; null lets it fall away. */
    setCarbine(warmth, x = 0) {
      const on = warmth !== null;
      carbine.gain(on ? at(BEAM_CARBINE, x) / HELD : 0, on ? 0.03 : 0.1); // gone by the time the gun is cold
      if (on && !lit) { // it strikes: through the mix, which unplugs it when it is over
        const out = mix.open('yours', ctx.currentTime, 0.03, { level: at(BEAM_CARBINE, x) });
        if (out) kit.burst(ctx.currentTime, 0.03, 0.09, 'highpass', 3800, 2600, out);
      }
      lit = on;
      if (!on) return;
      const f = (174 - 28 * x) * (0.82 + 0.18 * warmth);
      for (const { to, ratio } of carbine.notes) to(f * ratio, 0.05);
      carbine.bright(1800 + 2400 * warmth, 0.1);
      carbine.low(f / 2, 0.05);
      carbine.depth(0.12 * x, 0.05);
    },
    /** This sector's music, from its first bar: the band's from a seed and environment, and the turns of the recorded pieces. Heard once it is awake (`wake`). */
    setMusic(next) {
      waiting.forget();
      music = next;
      if (battle === 'pack') rested = Infinity; // no fight of the band's to come back to
      settleBattle(null);
      stretch = since = null;
      band.start(music.seed, music.environment, ctx.currentTime);
    },
    /** Every frame: the messages a missile's warning held back are said when it pauses. */
    sayWaiting: () => waiting.run(ctx.currentTime),
    forgetWaiting: waiting.forget,
    setScene(state) { asked = state; },
    setPlace(next) { [place, since] = [next, null]; },
    setHurt(on) {
      hurt = on;
      band.hurt(on);
    },
    /** How hot the fight is, 0 to 4 (heat.js). */
    setHeat(level) { heat = level; },
    setNear: calm.near,
    /** Neither is made unheard, nor kept for later. */
    drumFill() { if (stopTicking) band.fill(); },
    endMusic(isWon, side) {
      if (!stopTicking) return;
      if (battle === 'pack' && isWon) { // its own chord ends it
        won = true;
        return;
      }
      if (stretch === 'pack') calm.leave(ctx.currentTime); // and comes back once the ending is out
      band.end(isWon, side, stretch === 'pack' || battle === 'pack');
      if (battle !== 'pack') return;
      settleBattle(null);
      fight.tell(null);
      rested = Infinity;
    },
    /** What music is heard: the recorded pieces by name, `band`, both while one gives way to the other, or nothing. */
    heard: () => [...(places.now() ? [places.now()] : []), ...(fight.level() !== null || fight.left(ctx.currentTime) > 0 ? [music.fights.now().name] : []), ...CALM.filter((piece) => packs && calm.heard().includes(packs.of(piece))).map(({ name }) => name), ...(band.resting(ctx.currentTime) ? [] : ['band'])].join(', '),
    fightLevel: () => fight.level(),
    /** Seconds the music's ending has yet to run. */
    ending() {
      const at = RESTING.has(place) ? playedAt(ctx.currentTime) : null;
      if (at && packOf(at)) return Infinity;
      const due = at && packs?.coming(PLACES[at]);
      return Math.max(band.ending(ctx.currentTime), places.left(ctx.currentTime), due ? 1 : 0); // and then it is asked again
    },
    close() {
      falling?.();
      this.still();
      ctx.close().catch(NOOP);
    },
  };
}
