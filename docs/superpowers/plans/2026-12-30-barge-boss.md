# The prison barge in the rogues' space: plan

Spec: `docs/superpowers/specs/2026-12-29-prison-barge-design.md` (8, 9.5), `docs/superpowers/specs/2026-12-29-rogue-sector-design.md` (1, 8.5). Branch `barge-boss`, on `rogue-card`.

1. **The deal.** `roguecard.js ROGUE_BOSS`; `run.js offerRogues` puts her on the card, always; no draw of a usual boss there. Not in `bossPool` or `BOSS_DRAW`. She counts as a boss downed.
   Her page says where she is met; the debug key's rogue space brings her. Tests: `roguecard`, `encounters`, `bosspay`; `rogueruns.mjs --base`: only that card's boss differs.
2. **Her way among the wrecks.** 9 in 100 places at the wrecks' own level hold her whole; 50 to 70 at 350 to 700 over or under. So she goes from
   berth to berth (`wreckcourse.js`): places, over the wrecks, under them and between, where the whole of her can come round, each reached by a straight way clear all along, all of them hanging together (some past the edge). She
   arrives at one, in view if one is; under their shore's sky you level off with one ahead. One who sits before her bow she waits for, then comes on slowly.

3. **Her waves there.** The wall goes round a great piece, not through; the elites are led as any rogue is. The gangs left in peace work on; the most ships in a fight stays.
   Tugs wait for her as for any great hull.
4. **Not stuck, not sheltered for good.** Tests over many layouts: her hull clear of pieces, on the move, attacks of each kind come; one who hides among the wrecks is still fought.
5. **How hard.** `rogueboss.mjs`: scripted hands in her space beside the usual bosses of that number. Tuned by hull, knee, and the rest between rounds alone.
6. **What it costs.** `gpuframe` in her fight there at its busiest; loading as she is warned of; perf tests; `simtrace` and the deal against 5834ab061; bands.
7. Pictures, spec's Built, changelog, checklist, roadmap, one review before the long measurements.
