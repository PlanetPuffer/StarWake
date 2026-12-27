// The old guard's lamp, the Starwake's fourth relic (docs/superpowers/specs/2026-12-27-old-guard-design.md, section 3): badly hurt, Amos
// Hale may come. By himself and by chance, once a run; he stays a minute, holds the post for you, backs up what you fight and jumps away
// again. Who he is and what he carries is oldguard.js's, how he flies beside you wing.js's (guardianThink), who turns on him while he holds
// the post ai.js's (sideQuarry); here is when he comes, what he does and when, and what he says. There is none of this without the
// lamp fitted (`sim.helper` null), and its draws are from a stream of its own.
import { comingForYou } from './ai.js';
import { arriving } from './hyperspace.js';
import { GUARD_LINES, cleanSaid, drawLine } from './guardlines.js';
import { NAMES, POST, stepPost } from './oldguard.js';

/**
 * Your hull under `hurt` of itself he comes with `odds`; if not, the chance is there again once it has been back over `mended`. He is with you `after`
 * seconds later, for `stays`, coming in where you see him, `off` your nose to one side of it (across, up, ahead); he fires on nobody while you have hit nothing for `quiet`; he says something beside you by `speaks`
 * at the latest; and leaving he flies off for `goes` before he jumps.
 */
export const HELP = Object.freeze({ hurt: 0.25, mended: 0.5, odds: 0.5, after: 2, off: Object.freeze([18, 7, 40]), stays: 60, quiet: 8, speaks: 30, goes: 3 });
/** How much tougher he is than an elite wingman, hull and shield. */
export const GUARD_TOUGH = 1.5;

/** What the lamp has of the run so far, to begin a sector with: whether he has `come`, whether the chance is there (`armed`), and `said`, the lines of his told (guardlines.js). */
export const lampOf = (voyage) => ({ came: voyage.lamp?.came === true, armed: voyage.lamp?.armed !== false, said: voyage.amos ?? [] });

/**
 * The lamp in `sim`, `state` lampOf's (`sure`: he comes whenever the chance is there). `rng` is its own; `emit` an event;
 * `mayCome()` whether the world lets him; `bring()` puts him before you, jumping in, and returns him; `send(w)` jumps him away.
 */
export function createGuardHelp(sim, { came, armed, said, sure = false }, { rng, emit, mayCome, bring, send }) {
  const p = sim.player, told = new Set(cleanSaid(said)), talk = rng.fork('words');
  let w = null, wait = null, left = 0, goes = 0, spoken = false, hitAt = -Infinity;

  const say = (when) => emit({ type: 'callout', what: 'oldguard', name: NAMES.known, text: GUARD_LINES[drawLine(told, when, talk)].text, foe: false });
  /** One word while he is beside you, and no more. */
  function remark(when) {
    if (spoken || !w || w.leaving || arriving(w)) return;
    spoken = true;
    say(when);
  }
  function goesHome(when) {
    if (w.leaving) return;
    w.leaving = true;
    w.guarding.left = 0;
    goes = HELP.goes;
    say(when);
  }
  const near = (e) => e.alive && !arriving(e) && e.flight.position.distanceTo(w.flight.position) <= POST.draws;
  /** Whether somebody near is after you, or shoots at him. */
  const wanted = () => p.alive && sim.enemies.some((e) => near(e) && (e.id === w.attacker || e.id === sim.hurtYou.by || comingForYou(e, sim)));

  return {
    /** What the run takes on of it (voyage.js voyageAfter); on his way but not here yet, the chance is there again. */
    get carried() { return { lamp: { came, armed: armed || wait !== null }, amos: [...told] }; },
    /** You have hit somebody. */
    youHit() { hitAt = sim.time; },
    /** He has shot one down, by the id of who did. */
    killed(id) { if (id === w?.id) remark('kill'); },
    /** His star has taken a shot. */
    struck() { remark('star'); },
    /** He has no hull left: he is driven off, never lost. */
    drivenOff() { goesHome('driven'); },
    step(dt) {
      if (!w) {
        const share = p.dmg.hull / p.dmg.hullMax;
        if (share >= HELP.mended) armed = true;
        if (wait !== null) wait = Math.max(0, wait - dt);
        if ((wait === null ? came || !armed || share >= HELP.hurt : wait > 0) || !mayCome()) return;
        if (wait === null) {
          armed = false;
          if (!rng.chance(HELP.odds) && !sure) return;
          wait = HELP.after;
          return;
        }
        w = sim.helper = bring();
        came = true;
        wait = null;
        left = HELP.stays;
        say('arrives');
        return;
      }
      if (!w.alive) {
        w = sim.helper = null;
        return;
      }
      w.quiet = sim.time - hitAt > HELP.quiet;
      if (stepPost(w.guarding, !w.leaving && !arriving(w) && wanted(), dt)) emit({ type: 'holdPost', id: w.id, pos: w.flight.position.clone() });
      if (w.leaving) {
        if ((goes -= dt) <= 0) send(w);
        return;
      }
      left -= dt;
      if (left <= HELP.stays - HELP.speaks) remark('beside');
      if (left <= 0) goesHome('leaves');
    },
  };
}
