// How long each tell the sim sends lasts, so its growl (fight.js), or the weather's (silent.js), is as long: read from the numbers the ship flies by.
import { BUZZ_TELL, RAIL, ROLE_STATS, TOWER_AIM } from '../sim/ai.js';
import { BEAMS } from '../sim/boss.js';
import { WARN } from '../sim/dreadnought.js';
import { ROCKETS } from '../sim/groundcrew.js';
import { FLAK_WALL, POPUP } from '../sim/groundguns.js';
import { GEYSER_TELL, GUST_TELL, ROCK_TELL } from '../sim/hazards.js';
import { RAM } from '../sim/prismfight.js';

const CHARGE = 1.2; // s; a leviathan's charge has no tell of its own: the growl that opens it

/** Seconds from tell event `ev` to what it warns of; `ship` the one that sent it, if it still flies. */
export function tellSeconds(ev, ship) {
  switch (ev.type) {
    case 'snipe': return ship?.role === 'beamtower' ? TOWER_AIM : ship?.role === 'popup' ? POPUP.aim : ship?.role === 'rocketcarrier' ? ROCKETS.set : ROLE_STATS[ship?.role]?.lance?.aim ?? ROLE_STATS.sniper.lance.aim;
    case 'beamCharge': return BEAMS[ev.role]?.charge ?? ROLE_STATS[ev.role]?.lance?.aim ?? BEAMS.dreadnought.charge;
    case 'gunsLaid': return WARN;
    case 'flakWall': return FLAK_WALL.light + FLAK_WALL.fly;
    case 'smokeMark': return ev.life; // the farther off its gun, the longer its bomb flies
    case 'railCharge': return RAIL.time;
    case 'railLock': return RAIL.lock;
    case 'wellSurge': return ship?.well?.spec.pulse?.rise ?? ROLE_STATS.maelstrom.well.pulse.rise;
    case 'jawsOpen': return ROLE_STATS.ironmaw.jaws.tell;
    case 'sawRev': return BUZZ_TELL;
    case 'ramTell': return RAM.tell;
    case 'tractorCue': return ROLE_STATS.tether.tractor.aim;
    case 'gustTell': return GUST_TELL;
    case 'geyserTell': return GEYSER_TELL;
    case 'rockTell': return ROCK_TELL;
    default: return CHARGE;
  }
}
