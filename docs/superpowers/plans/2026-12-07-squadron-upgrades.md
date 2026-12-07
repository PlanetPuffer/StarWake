# Squadron upgrades: invest in your mates

The owner's brief (2026-12-07): "maybe a squadron tab in war? To allow us to upgrade? We need a place to better
enhance them, but obviously make it a bit more expensive than our own ship upgrades since we need to balance the
game." Spec: `docs/superpowers/specs/2026-12-07-squadron-upgrades-design.md` (rulings and a Built section).

1. **Spec first**: intent in the owner's words, the upgrade set, prices, stakes, tiers and the Grand Marshal perk,
   the balance method.
2. **The data** (test first, `tests/squadupgrades.test.js`): a pilot's `upgrades` (`{ kit, armour }`, levels 1 to 5,
   absent for none) on the pilot record, repaired by `pilots.js mergePilot` (an old save has none); carried by a
   veteran to the next front; gone with a pilot killed (they leave the roster); kept while recovering.
3. **The rules** (`squadron.js`): the kit level a mate flies (the higher of their tier's and the level bought, at most
   5), their armour (hull and shield per level), `MATE_PRICE` × the same step on your own ship, `mateQuote` and
   `buyMate` (between runs, a pilot of your side at war, credits), and `squadronFor` flying them so.
4. **The sim** (`world.js addWingman`): a mate's hull and shield times their armour.
5. **Measure** in the sim, as `MATE_FIRE` was (a squadron attack of three, both sides, sectors 4, 8 and 12, the wave
   phase of 90 s, the pilot invincible and still, seeds paired), each tier's fire fully upgraded against none, and kit
   and armour apart. Scratch-only instrumentation (a copy of src with the wing's damage summed); nothing committed.
6. **The harness** (`tests/curvekit.js`, `tests/squadbands.js`): a fully upgraded mate (`'veteran+'`) at its measured
   fire; every squadron band (squadron sectors of 2 to 4 places, escorts, intercepts, defends, both sides, with and
   without your capital) run with fully upgraded squadrons too. Tune the sizing (a wave share per upgrade step,
   sectormix.js, through the `veterans` weight the plans already take), never a band. Stop and report if one cannot hold.
7. **The page** (`squadmodel.js`, `dock.js`): the War tab gets a rail (Front, Squadron). Squadron: your roster as rows
   (pick toggle, state), the chosen pilot's detail beside them (dossier, ship and kit as flown, the two upgrades with
   pips, price and Buy, the stakes in words). Mid-run the upgrades are shown, not sold. The Bloom: no squadron, said
   as the picker says it. Narrow windows stack; focus stays on the button pressed.
8. Roadmap refresh, CHANGELOG, verify-checklist lines, full suite, a fresh opus review, fixes test-first, backlog
   section, Built section, PR (not merged).

## Round 2 (after the stop)

The review found mixed squadrons breaking three bands; the owner decided: "Can we add more options to upgrades? Add
training, keep wing kit (just retweak the numbers?)".

9. **An exhaustive check** (scratch): every multiset of the mates a player can field, every band the band files run,
   both sides, with and without your capital, the objectives too. A probe that sets the wave weight directly, to see
   what weight each fire needs.
10. **Retune the Wing kit** until the check shows 0 failures: what a kit bought lifts lands no more fire (its shield;
    a rookie's module), measured in the sim as before; the waves sized by tier again. Model it in `MATE_FIRE` and keep
    the closest mixes as band tests (`squadbands.js EDGES`).
11. **Training** (test first): experience to the next tier, priced per point lacked, dearer than the promotion on your
    own ship, never past a veteran.
12. **Two more tracks that add no fire** (test first): the ejection seat (odds of living when downed) and the field
    medic (runs out), in `settlePilots`, for the flown side's pilots only, with no new draw.
13. **The review's findings**: reset progress takes the squadron's upgrades (and says so); the world.js comment; the
    CHANGELOG's kit wording; focus kept on a buy button that becomes unpressable (`aria-disabled`); the chooser's
    spoken label said once.
14. Docs, a fresh opus review of the whole branch, the full suite, the PR (not merged).
