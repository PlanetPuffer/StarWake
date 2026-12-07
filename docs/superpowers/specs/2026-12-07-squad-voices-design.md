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

(Filled in as built.)
