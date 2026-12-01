# War PR 5: switching sides in a campaign (plan)

Spec: `docs/superpowers/specs/2026-11-26-war-campaign-design.md` §5 and PR 1's "Switching sides" note. What PR 1
already gives: the line is kept and read from whichever side you fly for, a run banks from its own side's view, and a
run for a side not at war moves nothing. Each side's squadron pick is already saved per side (PR 3), so your new side's
roster and pick are your cast as soon as you switch. What is missing is the pilots remembering you across a switch,
and the pause said in words.

1. **Flying with you is a history** (`src/sim/pilots.js`, `tests/warswitch.test.js`, test first):
   - a pilot's record gains `you.wing`, the runs they launched with you as a squadron mate (counted in
     `settlePilots`); `mergePilot` repairs it, an old save's pilots at 0 (a migration test on an old roster);
   - one rule for "a history with you" (`hasHistory`: they downed you, you downed them, or they flew on your wing),
     used by `castFor`'s `rival`, the notable dead, and pilotsmodel.js (the backlog's "decided in two places").
   - So after a switch, your old squadron are rivals of yours: they seek you out as any rival does (seating.js, a
     seat paying for its toughness, so no band moves), starred on the HUD, the map and the War tab.
2. **The dossier remembers** (`src/ui/pilotsmodel.js`): "With you" says the runs they flew on your wing.
3. **Switching, said before you do it** (`src/ui/hangar.js` side card, drawn by dock.js): the side card of the
   other side at war says the war goes on from its end of the line (where it stands for them) and who of your
   pilots who flew with you would fly against you.
4. **The pause** (`campaign.js` tests; `frontmapmodel.js` words): a run for a side not at war (or none) leaves the
   whole campaign as it stands, rosters and recovery included, and the next run for one of its sides takes it up
   there. The War tab, the warp screen's caption and the map's sentence say the campaign is paused.
5. Docs: spec "Built: PR 5", CHANGELOG, roadmap row, backlog, verify checklist.
