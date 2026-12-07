# Squad voices: your squadron talks, and the guardian habit

Builds on `2026-11-26-war-campaign-design.md` (§2 named pilots, §3 your squadron, and its "PR 3: your squadron" Built
section) and `2026-11-23-allies-design.md` (the wing, the HUD's roster).

## Intent (the owner's, 2026-12-07)

Your squadron mates get voices, so their personality reads in play: short radio lines from your named mates, shown on
the HUD. The owner's examples: "Vex: breaking off, hull's gone", "Kestrel: got the one on your six", "Moth is down!".
And the dead habit is replaced: the "opener" habit changes nothing on the wing (war PR 3's Built section says so); a
new habit, "guardian", goes after whoever is shooting at you.

## Decisions (the owner's)

- Callouts are short lines from **named squadron mates**, on the HUD, in **their own small comms feed** that never
  hides a gameplay message (the HUD's one message slot stays the game's: see docs/backlog.md), readable at narrow
  windows.
- Moments: a mate launching or arriving, a kill (especially one on an enemy that was hurting you), breaking off on low
  nerve and coming back, a grudge taken, a mate downed (said by another mate), a mate hit hard, the wing's last enemy
  dead. The builder may add or trim.
- Lines vary by the pilot's habit and traits, drawn from small pools, deterministic on a forked stream that shifts none
  of the sim's draws (`createRng(seed).fork(label)`).
- Rate-limited: a global gap and a per-pilot gap, and priority, so a downing beats chatter.
- **Pure presentation:** no effect on the sim or balance.
- **Guardian** replaces opener: goes after whoever is shooting at you (the enemy that most recently hurt you, else the
  one closing on you), above other quarry; its own dossier line and callout flavour. Saved pilots with the old habit
  migrate cleanly (opener → guardian). What guardian means for a rival ace is the builder's ruling, recorded.
- The squadron bands hold, never loosened; re-measure if the guardian changes a mate's fire.

## Rulings (the builder's, made before building)

- **Where the voice lives.** A pure module (`src/sim/radio.js`) holds the lines, the gaps and the draws; the world
  tells it what happened and emits a `callout` event with the line. The radio reads the fight; nothing in the sim
  reads the radio. Its stream is its own fork (`'radio'`), drawn only when a line is about to be spoken.
- **Anonymous wingmen say nothing**, so the named pilots stand out (the HUD already says when one is down).
- **No radio blip.** Every short tone the game has already means something in a fight (a lock, a paint, a missile
  warning); a callout's sound would be a new sound, left for later.
- **Guardian keeps the opener's roles**, in the opener's place, so a seed's roster draws the very same pilots: only
  the habit's name changes, and the migration is one to one.
- **A guardian rival comes to a wingmate's aid** (the mate's guardian guards you, their lead; a rival's guards the
  ships of their side): the roles that take a quarry go for whoever last hurt a ship of their side (not them) within
  a few seconds; a guardian shield drone shelters the wingmate last hurt; a guardian minelayer lays its line across
  that attacker's path. The opener's free first secondary goes with it.

## Built

One PR (`squad-voices`). Rulings are the builder's unless marked as the owner's.

### The guardian (`src/sim/pilots.js`, `squadron.js`, `wing.js`, `ai.js`, the world)

- `HABITS.guardian` takes the opener's place (first) and its roles (dart, strafer, gunboat, minelayer, rammer,
  shielder), so a seed draws the very same roster, the old openers now guardians (pinned in tests/pilots.test.js with
  campaign seed 11's rosters as `main` drew them). Words: "Goes for whoever is hurting a wingmate"; on your wing
  (`MATE_HABITS`): "Goes after whoever is shooting at you, above anyone else".
- **Migration:** `mergePilot` reads a saved `opener` as `guardian` (so `mergeWar` and `mergeRoster` do), the pilot
  otherwise untouched. A run is never saved mid-flight, so no in-flight mate carries the old name.
- **The world remembers who is shooting:** `sim.hurtYou` (`{ by, at }`: the ship that last shot you, set for every
  enemy shot that reaches you, through a shield, an invincible pilot's or a blink's too: it is who is shooting at you,
  not what it took; a beam, a tower's, the ovarch's acid, a leviathan's jaws and a contact's touch now name the ship
  that dealt them, as every other hit on you did) and `sim.hurtSide[side]` (`{ by, of, at }`: the ship that last hurt
  one of a side's ships, and which; never your capital's turrets, as a grudge is never held against them). Neither
  draws anything.
- **On your wing** (`wing.js think`, `guardOf`): every re-pick a guardian mate's foe is the enemy that shot you within
  `GUARD_TIME` (4 s) while within the mate's roam of you (as a hunt is: one sniping from far off is left, so the leash
  never tugs it back and forth), else the enemy nearest you within `GUARD_REACH` (400) flying at you (its velocity toward you),
  above their own attacker and their hunt (`mind.doing` `'guard'`). It respects the wing's rules: never a ship it may
  not take (`huntable`: an ace or a courier only as your target or its own attacker), and the leash still brings it
  home. Tried and dropped: keeping the one it guards you from while it stays near you (a sticky guardian) cost an
  all-guardian veteran squadron 8% of its fire against 5% for the plain rule. In an escort or a defend a mate guards
  the charge as before (wing.js `guardThink`): there the guardian is any mate.
- **A guardian rival** (`ai.js`): comes to a wingmate's aid. The roles that take a quarry go for whoever last hurt a
  ship of their side other than them within `GUARD_TIME` (`pickQuarry`, as the grudge does, before anything else; an
  escort on watch only within its reach of its charge, as for any quarry); a
  guardian shield drone shelters that wingmate (`shelterOf`) over the crowd it would pick; a guardian minelayer lays
  its line across that attacker's path (`layLine`), else yours. One hurt themselves is the grudge's business, not the
  guardian's.
- **The opener's free first secondary is gone** (the world's `kitFree`, and the pilot's `opened`): a guardian rival
  waits on the elites' shared gap as any pilot does.

### Callouts (`src/sim/radio.js`, the world's `callout`, the HUD's comms feed)

- **The radio** (`createRadio`, pure, on `createRng(seed).fork('radio')`, drawn only when a line is about to be
  spoken): `say({ what, by, who, foe }, time)` gives `{ what, id, name, text }` or null. `name` is the speaker's
  callsign as a name (KITE → Kite).
- **The moments** (`CALLS`, priority 1 to 3): `arrive` (a mate warps in or launches from your capital), `relaunch`
  (out of the bay again), `kill` (at odds 0.4: most kills go unsaid), `save` (2: a kill of the enemy that shot you
  within `GUARD_TIME`), `rival` (2: a kill of a named rival pilot, by name), `guard` (a guardian turning on the one
  that shot you; one only closing on you is guarded against unsaid), `grudge` (a grudge-holder hit by an enemy that is not already their grudge), `hurt` (a hit taking
  their hull under `HURT_SHARE`, half; not when that hit breaks their nerve: the break says it), `break` (2: breaking
  off on their nerve), `back` (coming back), `down` (3: a mate shot down, said by another live mate, drawn), `clear`
  (2: the sector's last enemy down, by a live mate, drawn; not an objective's end, nor a capital's or a battle's that
  leaves free enemies flying).
- **The pools** (`LINES`): two to four short lines (40 characters at most) per moment and pool (tested): `base`, a habit's
  own where it has one, `bold` (aggression 0.65 or more) and `shaky` (nerve 0.35 or less, shaky first). A mate speaks
  their habit's pool where it has one, else their temper's, else the base, and never the same line twice running.
  The owner's three lines are there word for word.
- **The gaps:** `RADIO_GAP` 3.5 s between any two lines, `PILOT_GAP` 10 s between one pilot's; each gap is waived
  separately, after `CUT_GAP` 1 s, for a line weightier (higher priority) than the one it follows; coming back answers
  breaking off, so the pilot's gap does not hold it; a downing is always heard. A line that cannot be said now is
  dropped, never queued: a stale callout is worse than none. In a 150 s squadron sector of four mates, about one line
  every ten seconds.
- **Who speaks:** named squadron mates only, alive and flying for you as themselves (none turned by a rider, nor one
  the Bloom has fused, who flies as their pilot no more; a mate with a rider on them never speaks for the wing). **Anonymous wingmen say nothing** (the HUD's message already says one is down).
- **Pure presentation:** the world tells the radio what happened (seatMate, hurt, the wing's step after `think`,
  destroy, payClear) and emits its line; nothing in the fight reads it. Tested: a sector flown with the radio and with
  it silenced ends identically, and the same seed says the same lines.
- **The HUD's comms feed** (`hud.callout`, `hearCallout`, `ageComms`): its own element atop the left column, over the
  roster (CSS `order: -2`), `COMMS_LINES` 3 lines at most, newest last, each `COMMS_TIME` 6 s, fading over its last
  `COMMS_FADE` 1 s; each line joins and leaves the feed as itself (`showComms`, keyed), so its fade runs on and a
  screen reader hears it once; "Kite: got the one on your six", the name in the ally blue, the line in mono 11 px; the column's
  width (`min(300px, 40vw)`, so 300 px at 800 wide), wrapping; on a window under 560 tall, two lines. Shown only in
  flight. `main.js` routes `callout` to it and never to the message slot. `aria-live="polite"`.
- **No radio blip** (the owner's option, declined): every short tone the game has already means something in a fight
  (a lock, a paint, a missile warning); a new sound is left for later (backlog).

### The review (a fresh reviewer's, all taken)

- A mate the Bloom fused (their pilot gone, their place on the wing kept) crashed the world's callout hooks: a fusion
  now neither speaks nor is heard (tested in tests/squadmates.test.js).
- "That's the last of them" was said as a capital raid was won with its escorts still flying: now only when no free
  enemy flies on (tested). A guardian's "on the one shooting at you" was said for one only closing: now only for the
  shooter (tested).
- Your capital's turrets wrote over a guardian rival's charge (tested); the hits on you that named no ship (beams, the
  acid, jaws, contact) now do (tested). A hit by a ship of the hurt ship's own side was left: a bolt never hits its own
  side.
- A guardian mate chased a shooter from past its roam; an escort on watch left its charge for a guardian's: both kept
  to their reach now (tested). The four one-line pools have two lines (tested), the gap rule's words say what it does,
  and the HUD's feed adds and drops lines as themselves.

### The squadron's sizing

- Measured in the sim as `MATE_FIRE` was (a squadron attack of three, both playable sides, sectors 4, 8 and 12, the
  wave phase of 90 s, the pilot invincible and holding still), 20 seeds, the damage the enemies take a second, paired
  seed by seed:
  - **as the fresh rosters draw them** (each mate their own habit, the guardians as the opener before: the mix
    `MATE_FIRE` was measured on): rookie +3.2% ± 1.2%, regular +0.8% ± 1.4%, veteran +1.3% ± 1.4% (one standard
    error; after the review's fixes, which keep a guardian to its roam: before them +3.0%, +0.2%, +1.0%). `MATE_FIRE` stands: only a guardian changed, and about one mate in ten is one.
  - the bands (tests/curvesquad-*.test.js and warsquad.test.js), run once with a rookie mate's fire 3% up (0.948):
    every one holds, the closest unchanged (the Compact's gunned 0.904 against 0.9); again after the review's fixes
    with every tier at its measured mix (0.95, 1.059, 1.378): all 307 hold. Run as committed, untouched.
  - **a squadron all of guardians**: rookie +0.9% ± 2.2%, regular +3.1% ± 2.2%, veteran −5.8% ± 2.3% (before the review's fixes +1.8%, +3.0%, −5.4%; a guardian keeps near
    you, off the fight's thick). The model has no habits, as before (a wingmate's narrower roam is no more in it):
    an all-wingmate veteran squadron, measured the same way, lands 20.2% ± 2.4% less. With every veteran mate's fire 5.4% down (1.287), one squadron band would cross: the Compact's sector 12
    kill time with the beam carbine as a Sergeant, two places, a veteran and a rookie (2.001 against 2.0; it already
    sat at 1.999). Recorded for the owner (docs/backlog.md); no band was loosened and no number changed.
