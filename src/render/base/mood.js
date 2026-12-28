// How Cairn takes what happens to it (docs/superpowers/specs/2026-12-26-cairn-port-outposts-life-design.md, §5, The city reacts): calm, in alarm while
// an attack is on, hurt while anything of it is broken, and in feast for the sectors after an attack flown and won. What each looks like is in life.js and lights.js.
import { FEAST } from '../../sim/base.js';
import { broken } from './mending.js';

const { min, max } = Math;
/** s: the alarm's beams go round for so long as it begins and once as the tower falls under half, and for STIR as each next wave does; the windows go out from the tower to the wall between these; the first rockets of a fight won come for so long. */
export const BEAMS = 8, STIR = 4, SHUT = [1.5, 6.5], FIRST_NIGHT = 20;
const WALL = 640, LAST = 1250; // units: past the last window from the tower, the port's at level V; and past the outposts', to which it goes on
/** The share of the windows out while the tower is down or burnt; with one thing broken, and for each more. */
const DARK = { tower: 0.72, one: 0.2, more: 0.05, most: 0.6 };

const CALM = Object.freeze({ name: 'calm', hurt: 0, feast: 0 });
/**
 * The mood of the base as `state` has it, `fight` the attack on it (sim/basefight.js) or null: { name, hurt, feast }. `name`: 'calm', 'alarm', 'hurt' or 'won'; `hurt`: the share of its
 * windows out, by what is broken in the town (mending.js: the port and the ships show their own); `feast`: 0 to 1, how much of a feast is left. A city may feast and be hurt at once: it is 'won' then.
 */
export function moodOf(state, fight = null) {
  const over = fight?.over ?? null, n = broken(state).length, hurt = over === 'fell' ? 1 : state.tower.hurt ? DARK.tower : n ? min(DARK.most, DARK.one + DARK.more * (n - 1)) : 0;
  if (fight && over !== 'won') return { name: over === 'fell' ? 'hurt' : 'alarm', hurt, feast: 0 };
  const feast = fight ? 1 : min(1, (state.feast ?? 0) / (FEAST - 1));
  return { name: feast ? 'won' : hurt ? 'hurt' : 'calm', hurt, feast };
}

/**
 * The mood of the base as time goes: `stand(state)` as it is shown anew, `step(time, fight)` each frame drawn, `fight` the attack on it or null. `windows` (a Vector4, see skin.js) is kept as
 * they are: the dark goes out from the tower as an attack begins, and the light the same way as it is won.
 */
export function createMood(windows) {
  let state = null, fight = null, over = null, now = CALM, began = 0, until = 0, wave = 0, halved = false, won = 0;
  const reach = (t) => min(LAST, WALL * max(0, (t - SHUT[0]) / (SHUT[1] - SHUT[0]))), think = () => { now = state.fight && !fight ? CALM : moodOf(state, fight); };
  return {
    get now() { return now; },
    /** s since the attack began, and since it was won. */
    since: (time) => time - began, sinceWon: (time) => time - won,
    /** Whether the beams go round: a while as an attack begins, as each next wave of it does, and once as the tower falls under half; between, only the lamps blink. */
    beams: (time) => now.name === 'alarm' && time < until,
    /** How many of the rockets go up, 0 to 1: as a fight is won all of them for FIRST_NIGHT, then so many for whoever still flies there. */
    get rockets() { return (fight ? 0.4 : 1) * now.feast; },
    stand(next) { state = next; if (!next.fight) fight = over = null; think(); },
    step(time, given) {
      if (given !== fight && state.fight) { fight = given; over = null; began = time; until = time + BEAMS; wave = 0; halved = false; think(); }
      if (fight && fight.over !== over) { over = fight.over; won = time; think(); }
      if (now.name === 'alarm' && fight.wave !== wave && !fight.breath) { wave = fight.wave; until = max(until, time + STIR); }
      if (now.name === 'alarm' && !halved && fight.towerShare() < 0.5) { halved = true; until = max(until, time + BEAMS); }
      windows.set(fight && over !== 'fell' ? reach(time - began) : 0, over === 'won' ? reach(time - won) : 0, now.hurt, now.feast);
    },
  };
}
