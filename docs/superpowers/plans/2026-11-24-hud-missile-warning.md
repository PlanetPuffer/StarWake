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
  its target (the player destroyed or hidden) or ran out its life no longer counts. A cloak does not shake a missile
  (`targetable` checks `hidden`, not `unseen`), so the warning rightly stays on while cloaked.

## Rulings

1. "Homing on the player" is the missile's own state: a live `missile` slot whose `target` is the player and whose
   `targetId` is the player's id (as `home` checks). A lured missile targets its flare; a lost one has no target; a
   missile homing on anyone else (a wingman, once allies land) is not counted. Whose missile it is does not matter.
2. Time to impact is the distance over the closing speed (the relative velocity along the line between them),
   Infinity when not closing. A pure function in `src/sim/ordnance.js`. The HUD shows no time for a missile that would
   burn out first (time to impact past its life), and never marks it urgent.
3. The INCOMING MISSILE banner at launch is deleted: the in-flight warning supersedes it.
4. Sound: a missile-in-flight tone follows the lock tone. It is distinct from the lock's low two-note beep and the
   player's own square lock tick (a high falling sine chirp), repeats while a missile homes on the player, and quickens inside MISSILE_URGENT.
5. At most MISSILE_MARKS (8) missiles get a marker or arrow, the soonest first.
6. LOCK and MISSILE stack in one block under the reticle; the steer hint sits below them.

## Sources of enemy missiles (all covered by rule 1)

- A kit seeker or penetrator (`launchMissiles`, one target), and a kit swarm (`launchMissiles`, the painted targets:
  the player alone for an enemy).
- A frigate's act and a missile battery's salvo (`act: 'launch'`, `launchEnemyMissiles`): a kit item through
  `fireSecondary`, or one missile from each of its plan's launchers.

## Tasks (tests first)

1. `timeToImpact` and the pool's `homingOn(ship, out)`: tests, then code.
2. `incomingMissiles(sim)` in `hud.js` (the missiles soonest first, each with its time and urgency) and
   `missileWarning(incoming)`, the line: tests from a staged elite seeker in a sim (on from launch to impact; ends when flared, shot
   down, expired; several at once; one homing on another ship does not warn), then code.
3. The HUD line, markers and arrows; `audio.missileWarn`; `main.js` drops the banner and plays the tone.
4. Backlog (Owner requests: the mine redraw), CHANGELOG under Fixed, full suite, a browser check.
