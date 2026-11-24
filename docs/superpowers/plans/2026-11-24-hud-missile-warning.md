# HUD: the missile warning lasts through the flight

**Owner's report:** "the incoming missiles warns too early, I assumed I was safe then a few s later the missile comes."

**Root cause:** the only lasting warning, LOCK with the red chevron and arrow, reads `sim.lockingPlayer`: the enemies
whose kit seeker or swarm is *locking* the player. Once the missile leaves the rail the lock ends, LOCK goes, and the
only other cue is a 1.5 s INCOMING MISSILE banner at launch. Nothing warns while the missile flies, which is when it
is most dangerous. The warning does not start too early; it ends too early.

**Fix:** the warning follows the danger to impact.

- While an enemy locks or paints the player: LOCK and the chevron, as now.
- While any missile homes on the player: a second line under LOCK, `MISSILE 2.4s`, or `MISSILE ×3 1.2s` with several
  (the soonest one's time to impact; no time while none is closing). A diamond marks each such missile in view and an
  edge arrow points to each one out of it, in the danger colour. Inside MISSILE_URGENT (1 s) to impact the line and
  that missile's marker turn urgent (bigger, faster blink).
- It ends only when no missile homes on the player: one that hit, was shot down (bolts, an EMP), took a flare, lost
  its target (cloak, hiding, the player's death) or ran out its life no longer counts.

## Rulings

1. "Homing on the player" is the missile's own state: a live `missile` slot whose `target` is the player and whose
   `targetId` is the player's id (as `home` checks). A lured missile targets its flare; a lost one has no target; a
   missile homing on anyone else (a wingman, once allies land) is not counted. Whose missile it is does not matter.
2. Time to impact is the distance over the closing speed (the relative velocity along the line between them),
   Infinity when not closing. A pure function in `src/sim/ordnance.js`.
3. The INCOMING MISSILE banner at launch is deleted: the in-flight warning supersedes it.
4. Sound: a missile-in-flight tone follows the lock tone. It is distinct from the lock's low two-note beep (higher,
   a falling chirp), repeats while a missile homes on the player, and quickens inside MISSILE_URGENT.
5. At most MISSILE_MARKS (8) missiles get a marker or arrow, the soonest first.

## Sources of enemy missiles (all covered by rule 1)

- A kit seeker or penetrator (`launchMissiles`, one target), and a kit swarm (`launchMissiles`, the painted targets:
  the player alone for an enemy).
- A frigate's act (`launchEnemyMissiles`): its kit item through `fireSecondary`, or its plan's launcher pair.

## Tasks (tests first)

1. `timeToImpact` and the pool's `homingOn(ship, out)`: tests, then code.
2. `missileWarning(sim)` in `hud.js` (count, soonest time, urgent, the missiles soonest first) and
   `missileWarnText`: tests from a staged elite seeker in a sim (on from launch to impact; ends when flared, shot
   down, expired; several at once; one homing on another ship does not warn), then code.
3. The HUD line, markers and arrows; `audio.missileWarn`; `main.js` drops the banner and plays the tone.
4. Backlog (Owner requests: the mine redraw), CHANGELOG under Fixed, full suite, a browser check.
