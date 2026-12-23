# Plan: the call for help, trust and the warning (radio PR 5)

Spec: `docs/superpowers/specs/2026-12-21-radio-voices-design.md` §4 (opening rule), §4.4, §4.5, §4.6, §5 to §8. Tier: full.

`src/sim/story.js` holds the numbers and pure rules; a new `src/sim/aid.js` flies them (as `duelfight.js` flies `duel.js`);
the world tells it what happened and the radio only reports.

1. **The call.** A named mate with no shield, hit in the hull twice within 3 s by one free flier within 600 (half hull, the spec's,
   was measured to come in one squadron sector of 40): one open at a time, one a mate a
   sector, 12 s. `sim.aid.call` is what the HUD marks. Your hit on that flier answers it.
2. **Trust.** `trust` 1 to 3 on the pilot (absent: 0); the sector's `pilotLog[id].trust` is what it is now, `foldMet`
   carries it over the run (so an answer counts two sectors on), `settlePilots` writes it, `mergePilot` repairs it.
3. **The rescue.** Your hull crossing a third, once a sector: whoever trusts you most, from 2, takes the duty `guard` for
   5 s (8 measured past the error) (`wing.js dutyOf`): the guardian's own rule, before an oath, then as before.
4. **The warning.** Four looks a second for a flier whose quarry is you, coming inside 400 over 110 degrees off your
   nose, with a mate within 600; said after 0 to 1.5 s by their reflexes if it still holds, one in 90 s.
5. **Words** in `voices/lines.js` (`help`, `answered`, `alone`, `rescue`, `warn`, and facts under `down`), how many by how
   often they are measured to come. **Marks**: `ON KITE` over the attacker, `GUARDING YOU` by the rescuer's name, the edge
   arrow and radar mark in amber, trust in the dossier.
6. **Measure.** How often each happens a sector and a run; the seconds from a warning to the first shot; a squadron at full
   trust against one at none, paired seed by seed, then the squad bands with what that adds; duels, flights and battles.
7. **Docs.** Spec Built section, lines appendix, `changes/radio-trust.md`, verify checklist, roadmap, tools.
