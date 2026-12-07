# Squad voices: callouts from your squadron, and the guardian habit

Spec: `docs/superpowers/specs/2026-12-07-squad-voices-design.md`. Branch `squad-voices`, PR not merged (the owner
merges).

1. **The guardian habit (test first).**
   - `pilots.js`: `opener` becomes `guardian` in `HABITS`, in its place and with its roles, so a seed's roster draws
     the same pilots (only the habit's name changes); `mergePilot` maps a saved `opener` to `guardian`.
   - `squadron.js` `MATE_HABITS.guardian`; the dossier lines.
   - The world: `sim.hurtYou` (the enemy that last shot you, and when) and `sim.hurtSide[side]` (the ship that last
     hurt one of a side's ships, which, and when), set in `hurt`; the opener's kit-gap bypass and `pilot.opened`
     removed.
   - `wing.js`: a guardian mate's quarry is the enemy that shot you within `GUARD_TIME`, else the nearest one closing
     on you within `GUARD_REACH` of you, above their own attacker and their hunt (`doing: 'guard'`).
   - `ai.js`: a guardian rival comes to a wingmate's aid: the quarry roles take whoever last hurt a ship of their side
     (not them) within `GUARD_TIME`; a guardian shield drone shelters that wingmate; a guardian minelayer lays across
     that attacker's path.
   - Tests: the migration, the dossier words, the mate's pick (your attacker over theirs and over a nearer enemy; the
     closer on you), the rival's pick per role, the opener tests rewritten.
2. **Callouts (test first).** `src/sim/radio.js`, pure: the facts, the line pools (base, by habit, by temper), the
   rate limits (a global gap a higher priority may cut, a per-pilot gap, a downing always heard) and the draws, on its
   own fork `createRng(seed).fork('radio')`. The world tells it what happens and emits `callout` events: a mate
   arriving or relaunched, a kill (plain, of the one shooting you, of a rival pilot), breaking off and back, a grudge
   taken, a guardian turning on your attacker, a mate hit hard, a mate down (said by another), the sector clear.
   Anonymous wingmen say nothing. Tests: each fact's line by habit and temper, the gaps and priority, determinism, a
   sector's callouts deterministic and the sim unchanged by them.
3. **The HUD's comms feed.** A small feed atop the left column (over the roster), three lines at most, each fading
   after a few seconds; never the message slot. `main.js` routes `callout`. Tests: the feed's model (lines kept,
   expired, capped) and that a callout never touches the message.
4. **The harness.** Measure a guardian mate's landed fire against the same pilot with no wing habit (the opener's on
   the wing) in squadron attacks, both sides, sectors 4/8/12, five seeds; re-measure `MATE_FIRE` only if it moves;
   run `tests/curvesquad-*.test.js` and the bands.
5. Full suite in the background, a fresh opus review of the diff with the spec, fixes test-first, CHANGELOG,
   verify-checklist lines, backlog section, the spec's Built section, push and PR.
