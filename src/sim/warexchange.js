// Who fires in a battle on the ground, and when (the ground war design, §10): not everyone at once, but in exchanges, one squad and whoever it
// shoots at for some seconds, at two or three places along the front, with a lull after each; the rest of the line is quiet. Of each army one great shell at a time is on its way, one pair of great rockets, and one rack fires, in its squad's exchange.
// What flies is another matter: whoever has you in reach fires as anywhere (groundwar.js, vehicles.js).
import { SELDOM } from './smallforce.js';
import { VEHICLES } from './vehicles.js';

/** A light gun that `rakes` the ground too, and one that fires half as often for twice as much. */
const raking = (light) => ({ ...light, rakes: { ...light, arm: 'light', damage: 0.7, shots: 4, apart: 0.1, gap: [1, 2.2] } }), sparing = (light) => ({ ...light, every: 1.6, damage: 4 });

/**
 * What each fires in a battle, where that differs from Cairn's (VEHICLES): a tank's gun slower and heavier, its light gun on the ground `rakes`: `shots` at a time, `apart` (s), then so long a `gap`; `arm`: what its shot is
 * drawn as (render/warshots.js; without one, as what goes at whoever flies). A new weapon needs nothing here: it fights by its own numbers.
 */
export const ARMS = Object.freeze({
  ...VEHICLES,
  tank: { ...VEHICLES.tank, every: 3, damage: 15, arm: 'cannon', light: raking(VEHICLES.tank.light) },
});
/** …and yours, whose guns for what flies have theirs for a mark, not you: a flak tank fires fewer shells, each doing two and a half times as much, a tank's light gun one for two (no slower along the ground), so that the sky over a battle is no carpet of them. Theirs fire at you as at Cairn. */
export const YOUR_ARMS = Object.freeze({
  ...ARMS,
  tank: { ...ARMS.tank, light: sparing(ARMS.tank.light) },
  ...Object.fromEntries(['shield', 'greatrockets', 'arcgun'].map((kind) => [kind, { ...VEHICLES[kind], light: sparing(VEHICLES[kind].light) }])),
  flaktank: { ...ARMS.flaktank, burst: 3, rest: [4.6, 6], damage: 2.5 * ARMS.flaktank.damage },
});
/** Exchanges at once, for how long that many (s); how long one lasts and a squad is quiet after it; how far apart two are; and how late whoever is shot at answers. */
const AT_ONCE = [3, 3, 2, 3, 2, 1], TILL = [10, 18], LASTS = [6, 10], RESTS = [3, 7], APART = 95, ANSWERS = [0.6, 1.8], OPENS = 1.3;
const FREE = new Set(['flaktank', 'siegegun', 'arcgun']); // these are not held back as one opens
const SPOTTED = 8;               // s: a squad that aims at what you have hit goes first
const OVERDUE = 15;              // s: one that has had someone to shoot at for longer than this and opened no exchange goes first, the longest waiting before the others
const DOWN = Object.freeze({ siegegun: 1.6, rack: 2.4, greatrockets: 3 }); // s a great shell's burst takes, the last of a salvo to come down, and a great rocket's column to thin
const HOLDS = OVERDUE - LASTS[0];  // s: from then on an exchange beside one still waiting could make it overdue

/** The exchanges between `armies` (their `squads`: warsquads.js), `now()` the time. */
export function createExchanges({ armies, rng, now }) {
  const list = [], able = [], held = [], busy = new Map(armies.map((a) => [a, {}]));
  let most = 2, till = 0, wait = 1.5;

  /** Whom `squad` would open an exchange with: whoever one of it aims at, or its great rockets, loaded, would come down on; null with none. */
  const aimOf = ({ all }) => {
    for (const v of all) if (v.ship.alive && v.kind !== 'siegegun' && v.aim?.e.alive) return v.aim.e;
    for (const v of all) if (v.ship.alive && v.crowd?.alive) return v.crowd;
    return null;
  };
  /** `squad` fires from `after` seconds on, each at its own moment. */
  function opens(squad, x, after) {
    squad.exchange = x;
    squad.since = null;
    for (const v of squad.all) if (!FREE.has(v.kind)) { v.wait = Math.max(v.wait, after + rng.range(0, OPENS)); v.gap = Math.max(v.gap, after + rng.range(0, OPENS)); } // (what goes at whoever flies waits for nobody, nor what has a rest of its own)
  }
  const quiet = (squad) => { if (squad) { squad.exchange = null; squad.rests = rng.range(...RESTS); } };
  function begin() {
    able.length = 0;
    held.length = 0;
    let first = false;
    for (const a of armies) for (const s of a.squads) {
      const aim = s.exchange || s.rests > 0 ? null : aimOf(s);
      if (!aim) continue;
      if (now() - s.since > HOLDS) held.push(s);
      if (list.some((x) => Math.abs(x.across - s.across) < APART)) continue;
      const hit = a === armies[0] && now() - (aim.spottedAt ?? -Infinity) < SPOTTED;
      if (hit && !first) { first = true; able.length = 0; }
      if (hit === first) able.push(s);
    }
    // One that has waited long holds its place, or those near it would keep it out by turns: nobody that has waited less opens beside it.
    if (!first) for (let i = able.length - 1; i >= 0; i--) if (held.some((w) => w.since < able[i].since && Math.abs(w.across - able[i].across) < APART)) able.splice(i, 1);
    if (!able.length) return;
    let due = null;
    for (const s of able) if (now() - s.since > OVERDUE && !(due?.since <= s.since)) due = s;
    const drawn = rng.pick(able), a = due ?? drawn, e = aimOf(a), b = e.ai.war?.squad ?? null, x = { a, b: b && !b.exchange ? b : null, stand: b ? null : e, across: a.across, left: rng.range(...LASTS) };
    list.push(x);
    opens(a, x, 0);
    if (x.b) opens(x.b, x, rng.range(...ANSWERS));
  }

  return {
    /** The exchanges now: `[{ a, b (whom it shoots at, or null), stand (…a gun or bunker), across, left }]`. */
    list,
    /** Whether `v` fires at what is on the ground now. */
    fires: (v) => v.war.squad.exchange !== null, // (nor does an army that is shaken: vehicles.js `mute`)
    /** Whether a bunker fires at `foe` on the ground: one that is in an exchange. */
    answers: (foe) => Boolean(foe.ai.war?.squad.exchange),
    /** Whether `v`, a siege gun, a rack or great rockets, may start now on what will be over in `takes` seconds, its shell or its salvo down: none of its army's of its kind is at it but the other of its own squad, each once. */
    begins(v, takes) {
      const { squad } = v.war, turns = busy.get(squad.a), turn = turns[v.kind], on = turn?.till > now();
      if (on && (turn.squad !== squad || turn.went.includes(v))) return false;
      const till = now() + (takes + DOWN[v.kind]) * (v.st.every ? SELDOM : 1); // (a siege gun's shell is the harder for coming as seldom: two in a turn of the old length would do half as much again)
      turns[v.kind] = on ? { squad, till: Math.max(till, turn.till), went: [...turn.went, v] } : { squad, till, went: [v] };
      return true;
    },
    step(dt) {
      if (now() > till) { till = now() + rng.range(...TILL); most = rng.pick(AT_ONCE); }
      for (const a of armies) for (const s of a.squads) {
        if (s.exchange) continue;
        s.rests -= dt;
        if (s.rests > 0 || !aimOf(s)) s.since = null; // how long it has had someone to shoot at, whether or not another exchange may open now
        else s.since ??= now();
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const x = list[i];
        x.left -= dt;
        if (x.left > 0 && x.a.all.length && (x.stand ? x.stand.alive : true)) continue;
        list.splice(i, 1);
        quiet(x.a);
        quiet(x.b);
      }
      wait -= dt;
      if (wait > 0 || list.length >= most) return;
      wait = rng.range(0.4, 2);
      begin();
    },
  };
}
