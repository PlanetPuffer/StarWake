# The prison barge in the rogues' space: plan

Spec: `docs/superpowers/specs/2026-12-29-prison-barge-design.md` (8, 9.5), `docs/superpowers/specs/2026-12-29-rogue-sector-design.md` (1, 8.5). Branch `barge-boss`, on `rogue-card`.

1. **The deal.** `roguecard.js ROGUE_BOSS`; `run.js offerRogues` puts her on the card, always; no draw of a usual boss there. Not in `bossPool` or `BOSS_DRAW`. She counts as a boss downed.
   Her page says where she is met; the debug key's rogue space brings her. Tests: `roguecard`, `encounters`, `bosspay`; `rogueruns.mjs --base`: only that card's boss differs.
2. **Her way among the wrecks.** 9 in 100 places at the wrecks' own level hold her whole; 50 to 70 at 350 to 700 over or under. So a leg is asked for room of the great pieces, the
   hauler and the ring under tow, and laid at the level nearest yours that has it. She arrives where she and her first leg have room, in view. She turns in only with that room.
   No hull goes through a wreck; loose scrap breaks on her. Without great pieces: every number as it was (`simtrace`).
3. **Her waves there.** The wall goes round a great piece, not through; the elites are led as any rogue is. The gangs left in peace work on; the most ships in a fight stays.
   Tugs wait for her as for any great hull.
4. **Not stuck, not sheltered for good.** Tests over many layouts: her hull clear of pieces, on the move, attacks of each kind come; one who hides among the wrecks is still fought.
5. **How hard.** `bossfights.mjs --sky rogue`; scripted hands beside the usual bosses of that number. Tuned by hull, knee, and the rest between rounds alone.
6. **What it costs.** `gpuframe` in her fight there at its busiest; loading as she is warned of; perf tests; `simtrace` and the deal against 5834ab061; bands.
7. Pictures, spec's Built, changelog, checklist, roadmap, one review before the long measurements.
