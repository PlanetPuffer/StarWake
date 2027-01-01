// What is so at the moment a pilot speaks (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2.2): a line that
// says something of the fight, the place or the pilot is offered only while its fact holds (lines.js). Each fact is a
// question of `{ sim, air, w, ...call }`: the sim, what the run brought into it for the radio (`air`, see run.js
// airOf), the wingman who would speak, and what the call is about (the world's callout). Asked only as a line is about
// to be chosen, a few times a minute; pure, and nothing here writes to the sim.
import { Quaternion, Vector3 } from 'three';
import { LINE_END } from '../campaign.js';
import { forwardOf } from '../flight.js';
import { isDestroyer } from '../destroyer.js';
import { deedWith, remembers } from '../memory.js';
import { STARWAKE_WORDS } from './starwake.js';

/** A ship this near another is right beside it. */
const BESIDE = 400;
/** An enemy this near behind you is on your six. */
const SIX = 600;
/** The front is far forward, or far back, with the line this share of the way to its end. */
const FAR = 0.6;
/** Your hull is sound at this share of it or more… */
const SOUND = 0.8;
/** …and low under this. */
const LOW = 0.25;
/** One within this (a sniper's reach and more), heading this near straight at you (the cosine), is after you. */
const AFTER_YOU = 1500, AT_YOU = 0.9;
/** A wave of this many ships or more is a lot of them, and of this many or fewer only a few. */
const MANY = 11, FEW = 3;
/** A kill this near you was right by you, and one this far was a long way out. */
const CLOSE = 300, DISTANT = 900;
/** A kill is above, below, to a side of or ahead of you with this much of its way from you in that direction. */
const BEARING = 0.7;
/** A mate's hull, or yours, under this share of it is hurt. */
const HURT = 0.5;
/** This many enemies still here or more are plenty; two to COUPLE are a couple. */
const PLENTY = 8, COUPLE = 3;
/** A run at this sector or past it has been a long one. */
const LONG_RUN = 8;

/** What a radio with no run behind it knows (a debug sector, a test). */
export const NO_AIR = Object.freeze({ heard: '', said: '', turns: Object.freeze({}), line: null, met: Object.freeze({}), squadron: Object.freeze([]), lost: 0, fallen: null, knew: Object.freeze([]), changedSides: false });

const _to = new Vector3();
const _nose = new Vector3();
const _turn = new Quaternion();
const near = (a, b, within) => a.flight.position.distanceTo(b.flight.position) <= within;
/** Whether ship `e` is behind ship `s`: more than square off its nose. */
const behind = (s, e) => forwardOf(s.flight.quaternion, _nose).dot(_to.copy(e.flight.position).sub(s.flight.position)) < 0;
const hullShare = (s) => s.dmg.hull / s.dmg.hullMax;
const inWave = (test) => ({ groups }) => groups.some(test);
/** Of a wave's first group, which is here as it is called; the rest come after it. */
const firstIn = (test) => ({ groups }) => groups.length > 0 && test(groups[0]);
const leads = (g) => Boolean(g.elite || g.lead || g.ace);
/** The enemies within `reach` of you that are free to turn on you: no part of a ship. */
const foesWithin = (sim, reach) => sim.enemies.filter((e) => e.alive && !e.friendly && !e.mount && e.side !== sim.player.side && near(sim.player, e, reach));
const headsFor = (e, s) => forwardOf(e.flight.quaternion, _nose).dot(_to.copy(s.flight.position).sub(e.flight.position).normalize()) >= AT_YOU;
/** The ships a wave's `groups` bring, a rival flight that comes with one among them (see seating.js). */
const ships = (groups) => groups.reduce((n, g) => n + g.count + (g.flight?.length ?? 0), 0);
/** Your mates shot down in this sector (this leg of it). */
const down = (sim, air) => air.squadron.filter((id) => sim.pilotLog[id]?.downed).length;
/** The navy you fight holds this space (`rival`), or yours does (`yours`), or it is fought over (`border`), and not the Bloom's. */
const space = (sim, ...kinds) => kinds.includes(sim.territory?.kind) && !sim.territory.sides.includes('bloom');
/** The enemies still here against you: no part of a ship, none on your side. */
const foesLeft = (sim) => sim.enemies.reduce((n, e) => n + (e.alive && !e.friendly && !e.mount && e.side !== sim.player.side ? 1 : 0), 0);
/** Where `enemy` is from you, as a unit vector in your ship's own frame: x right, y up, z behind. */
const bearing = (sim, enemy) => _to.copy(enemy.flight.position).sub(sim.player.flight.position).normalize().applyQuaternion(_turn.copy(sim.player.flight.quaternion).invert());
const roleIs = (...roles) => ({ enemy }) => roles.includes(enemy.role);
const atFront = (air) => (air.line ?? 0) / LINE_END;

/** The kills mate `w` has: those on their record at launch, the run's since, and this sector's. */
export const killsOf = (sim, air, w) => (w.mate.kills ?? 0) + (air.met[w.mate.id]?.kills ?? 0) + sim.pilotLog[w.mate.id].kills;

/** Your ship, the Starwake, is spoken of this many times in a run at most, and once in a sector (the story design, Part 5). */
export const NOTICES = 2;
/** Whether it may be spoken of now: you fly it, and enough has not been said of it. */
export function mayNotice(sim) {
  const said = sim.radio.notes?.noticedIn ?? [];
  return Boolean(sim.trail) && said.length < NOTICES && !said.includes(sim.sector ?? 0);
}
/** What was said, `line` (its words, or null), counted if it spoke of the Starwake. */
export function noticed(sim, line) {
  if (line && STARWAKE_WORDS.has(line.text)) (sim.radio.notes.noticedIn ??= []).push(sim.sector ?? 0);
  return line;
}

/** Whether your rank is one rivals speak of (ranks.js: Grand Marshal of the side you fly for), for onair.js. */
export const rankKnown = (sim) => sim.ship.perks?.known === true;

/**
 * What a call about rival `pilot` carries: their callsign, their id, for the line to name, the friend of the speaker
 * they killed and the title of your nemesis, and whom they are sworn to here (`after`, story.js; 'you' for you).
 */
export const aboutRival = (pilot) => ({
  foe: pilot.callsign, rival: pilot.id, who: (w) => deedWith(w.mate, 'lost', pilot.id)?.name ?? null,
  names: pilot.nemesis ? { title: pilot.nemesis.title } : {}, after: pilot.sworn?.to ?? null,
});

export const FACTS = Object.freeze({
  starwake: ({ sim }) => mayNotice(sim), // you fly the Starwake, and it may be spoken of
  dronesTame: ({ sim }) => sim.tame && sim.derelictHulks.length > 0, // the repair drones at the wrecks stay by you: the living hull's wound is shut
  peaceKept: ({ sim }) => sim.kept, // you kept the standoff's two warships from firing
  roadLit: ({ sim }) => sim.lit, // you lit the first beacon, and every gate since has its light
  // The sector
  ion: ({ sim }) => sim.twist === 'ion',
  ambush: ({ sim }) => sim.twist === 'ambush',
  salvage: ({ sim }) => sim.twist === 'salvage',
  bounty: ({ sim }) => sim.twist === 'bounty',
  corona: ({ sim }) => sim.plan.environment === 'corona',
  nebula: ({ sim }) => sim.plan.environment === 'nebula',
  wrecks: ({ sim }) => sim.plan.environment === 'wrecks',
  ringed: ({ sim }) => sim.plan.environment === 'ringed',
  theirSpace: ({ sim }) => space(sim, 'rival'),
  ourSpace: ({ sim }) => space(sim, 'yours'),
  frontForward: ({ sim, air }) => atFront(air) >= FAR && space(sim, 'rival', 'border'),
  frontBack: ({ sim, air }) => atFront(air) <= -FAR && space(sim, 'yours', 'border'),
  ourCapital: ({ sim }) => sim.home !== null && sim.home.cap.alive,
  /** In a duel, only falling back a few seconds to come in again (see duelfight.js): they are not leaving. */
  fallsBack: ({ w }) => Boolean(w.rally),
  /** No fight yet: the sector's quiet arrival, nobody here but you. */
  quiet: ({ sim }) => sim.phase === 'arrive' && !sim.enemies.some((e) => e.alive && !e.friendly),
  longRun: ({ sim, air }) => sim.sector - (air.skipped ?? 0) >= LONG_RUN,
  // You
  youHurt: ({ sim }) => hullShare(sim.player) < HURT,
  yourHullSound: ({ sim }) => hullShare(sim.player) >= SOUND,
  yourHullLow: ({ sim }) => hullShare(sim.player) < LOW,
  /** Untouched here, and nothing left on you from the sectors before. */
  flawless: ({ sim }) => sim.flawless && hullShare(sim.player) >= 1,
  // The one speaking, and the runs behind you both (squadron.js squadronFor)
  firstRun: ({ w }) => w.mate.wing === 0,
  tenthRun: ({ w }) => w.mate.wing === 9,
  fromTheWard: ({ air, w }) => firstTime(air, w) && w.mate.last?.fate === 'downed',
  promoted: ({ air, w }) => firstTime(air, w) && w.mate.last?.up === true,
  sawYouFall: ({ air, w }) => firstTime(air, w) && w.mate.last?.saw === true,
  unhurt: ({ w }) => hullShare(w) >= SOUND,
  hurtBad: ({ w }) => hullShare(w) < HURT,
  beside: ({ sim, w }) => near(w, sim.player, BESIDE),
  // What is remembered (memory.js): a squadmate lost, your changing sides, and between the speaker and rival `rival`
  slotEmpty: ({ air, w }) => air.fallen !== null && air.knew.includes(w.mate.id),
  changedSides: ({ air }) => air.changedSides,
  remembers: ({ w, rival }) => remembers(w.mate, rival),
  putMeDown: ({ w, rival }) => deedWith(w.mate, 'fell', rival) !== undefined,
  iPutThemDown: ({ w, rival }) => deedWith(w.mate, 'got', rival) !== undefined,
  killedFriend: ({ w, rival }) => deedWith(w.mate, 'lost', rival) !== undefined,
  avenged: ({ w, rival }) => deedWith(w.mate, 'lost', rival) !== undefined,
  nemesis: ({ names }) => Boolean(names?.title),
  afterYou: ({ after }) => after === 'you',
  afterMe: ({ w, after }) => after === w.mate.id,
  // The squadron
  /** All your squadron who launched, flying here: none lost, none without a place in this sector. */
  allHere: ({ sim, air }) => air.squadron.every((id) => sim.wing.some((s) => s.alive && s.mate?.id === id)),
  /** Nobody of yours lost, named or not. A planet sector's later legs do not know who fell in the first. */
  everyoneHome: ({ sim, air }) => sim.stage === null && sim.wingLost === 0 && air.lost === 0 && down(sim, air) === 0,
  oneDown: ({ sim, air }) => down(sim, air) === 1,
  twoDown: ({ sim, air }) => down(sim, air) >= 2,
  /** No other wingman of yours is flying, named or not. */
  justUs: ({ sim, w }) => sim.wing.every((s) => s === w || !s.alive),
  // The wave coming (`groups`, `index`)
  few: ({ groups }) => ships(groups) <= FEW && !groups.some((g) => isDestroyer(g.role)), // (one of those is no small thing)
  second: ({ index }) => index === 1,
  /** The last of them: no planet's fight after it, and nothing calling more. */
  last: ({ sim, index }) => index === sim.waveTotal - 1 && sim.stage === null && !sim.calls,
  many: ({ groups }) => ships(groups) >= MANY,
  eliteLeads: inWave(leads),
  leadsIn: firstIn(leads),
  sniperIn: firstIn((g) => g.role === 'sniper'),
  minelayerIn: firstIn((g) => g.role === 'minelayer'),
  gunboats: inWave((g) => g.role === 'gunboat'),
  mostlyDarts: ({ groups }) => groups.reduce((n, g) => n + (g.role === 'dart' ? g.count : 0), 0) > ships(groups) / 2, // a flight's ships are no darts
  rogues: ({ groups }) => groups.some((g) => g.side === 'rogue' && !g.ace) && groups.some((g) => g.side !== 'rogue'),
  // How many are still here (more waves may come)
  noneLeft: ({ sim }) => foesLeft(sim) === 0,
  oneLeft: ({ sim }) => foesLeft(sim) === 1,
  fewLeft: ({ sim }) => foesLeft(sim) > 1 && foesLeft(sim) <= COUPLE,
  manyLeft: ({ sim }) => foesLeft(sim) >= PLENTY,
  // The enemy it is about (`enemy`: killed, or a boss)
  close: ({ sim, enemy }) => near(sim.player, enemy, CLOSE),
  far: ({ sim, enemy }) => !near(sim.player, enemy, DISTANT),
  above: ({ sim, enemy }) => bearing(sim, enemy).y >= BEARING,
  below: ({ sim, enemy }) => bearing(sim, enemy).y <= -BEARING,
  left: ({ sim, enemy }) => bearing(sim, enemy).x <= -BEARING,
  right: ({ sim, enemy }) => bearing(sim, enemy).x >= BEARING,
  ahead: ({ sim, enemy }) => bearing(sim, enemy).z <= -BEARING,
  fighter: roleIs('dart', 'strafer', 'grazer'),
  gunboatKill: roleIs('gunboat'),
  sniperKill: roleIs('sniper'),
  mineKill: roleIs('minelayer'),
  rammerKill: roleIs('rammer'),
  eliteKill: ({ enemy }) => Boolean(enemy.kit),
  leechKind: roleIs('leech'),
  creature: ({ enemy }) => enemy.class === 'creature',
  /** A Swarm, which is no one big ship. */
  swarm: ({ enemy }) => enemy.role === 'droneswarm',
  /** A named rival, whom the call names (`foe`). */
  pilot: ({ enemy }) => Boolean(enemy.pilot),
  gone: ({ enemy }) => !enemy.alive,
  /** You are on another: your target is not this one. */
  onOther: ({ sim, enemy }) => sim.player.target !== null && sim.player.target !== enemy && !sim.player.target.friendly,
  carrier: ({ enemy }) => enemy.role === 'carrier',
  behindYou: ({ sim, enemy }) => behind(sim.player, enemy),
  sixClear: ({ sim, enemy }) => behind(sim.player, enemy) && !foesWithin(sim, SIX).some((e) => behind(sim.player, e)),
  youClear: ({ sim }) => !foesWithin(sim, AFTER_YOU).some((e) => headsFor(e, sim.player)),
  behindThem: ({ w, enemy }) => behind(w, enemy),
  theirFoe: ({ w, enemy }) => w.mind.foe === enemy,
  // The mate shot down (`lost`), whether a shot did it (`shot`), and whether they had called and nobody came (`unanswered`)
  shot: ({ shot }) => shot,
  calledFor: ({ unanswered }) => unanswered,
  besideThem: ({ w, lost }) => near(w, lost, BESIDE),
  burned: ({ sim, lost }) => sim.pilotLog[lost.mate.id].downed?.how === 'burned',
  brokeUp: ({ sim, lost }) => sim.pilotLog[lost.mate.id].downed?.how === 'brokeUp',
});

/** Whether pilot `w` has yet to fly a sector of this run before this one. */
const firstTime = (air, w) => !air.met[w.mate.id];

/** Asks a fact by name, or that it does not hold (`!` before it), of the wingman who would speak: see FACTS for `about`. */
export const asking = (about) => (fact, w) => (fact[0] === '!' ? !FACTS[fact.slice(1)]({ ...about, w }) : FACTS[fact]({ ...about, w }));
