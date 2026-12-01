# War PR 3: your squadron

Spec: `docs/superpowers/specs/2026-11-26-war-campaign-design.md` §3, with the rank perks design's squadron perks.

## Pieces, each test-first

1. **The pick** (`src/sim/squadron.js`, `campaign.squadron`). `{ [side]: [id] }`, saved with the campaign. A new
   campaign (and a save from before) picks each side's two most experienced active pilots. `mergeWar` keeps ids still
   on that side's roster, at most `SQUAD_MAX` = 4, no repeats. `toggleMate` adds (not recovering, not past the rank's
   `squadSlots`) or removes. `bankWar` drops the dead from the pick (their rookie is not picked for you).
2. **Rank perks.** `SYSTEMS.squadron.built = true`: `squadSlots` 2 / 3 at Lieutenant / 4 at Marshal, and Grand
   Marshal's `mates: 'veteran'` (unset `'rookie'`): a mate flies at the higher of their own tier and it, for the
   sectors they fly with you; their record and experience are untouched.
3. **Launch** (`squadronFor(campaign, side, perks)` → `createRun(…, squadron)` → `run.war.squadron`). The first
   `squadSlots` picked pilots not recovering, each a mate spec: id, names, callsign, habit, traits now, `tier` (the
   flown one), their player ship and look from their seed, their wingman kit at that tier from their seed.
   `sectorOptions` passes those not downed this run (`sector.squadron`).
4. **Flying** (`world.js squadronArrival(count)`, exposed as `sim.launchSquadron` for a fleet battle). The sector's
   count unchanged: mates first (`flyingMates`), anonymous wingmen (planWing) for the rest. A mate is a wingman with
   `pilot` (traits through `pilotFlying`, habit), their tier's hull (`MATE_HULL`) and kit, side paint with their
   marking. Traits and habits on the wing (`wing.js`). Carried across a planet sector's legs. Logged in `pilotLog`
   (kills of enemies, downed: how).
5. **Fate** (`settlePilots(…, squadron)`). A mate: kills to record and xp, survival xp, downed → the survival roll;
   no reckoning for those who flew with you.
6. **Seeing them.** HUD roster row with the name, chevron callsign; `wingDown` for a mate names them and how;
   squadron note names them; the summary's Squadron row (`line.squadron`, repaired by `mergeWarLine`); the War card's
   picker (`src/ui/squadpicker.js` + `squadmodel.js`, self-contained for PR 4's War tab) with dossiers.
7. **Harness.** Measure each tier's landed fire in the sim (a test that holds the budget), model mates in
   `squadronWing`, re-measure the squadron bands at every rank's slots with rookie, regular and veteran squadrons;
   re-size the squadron sectors by what the squadron brings if a band breaks; stop and report if one cannot hold.
8. Spec Built section, CHANGELOG, backlog, verify checklist, roadmap row.
