# The leviathan and clinging acid: plan

Spec: `docs/superpowers/specs/2026-12-08-boss-offence-design.md` §2, §5's clinging acid, §6. One PR, test-first.

1. **Before**: kill seconds (`bossfights.mjs leviathan`), the fight test's table, a shot sheet, from a copy of main.
2. **Clinging acid** (`CLING` in `src/sim/cloud.js`; the world's `stepCloud`): touching a boss's cloud or its stream sets it for
   3 s, burning on at a third of the cloud's rate through the player's drain, which holds the refill. You alone.
3. **The spit**: four globs, twice the damage, 130 fast, each an acid burst where it lands or is shot.
4. **The lunge**: `ai.js` holds the mind (`charge` → `poise`, the tell → `lunge`), `src/sim/lunge.js` its numbers, its
   line and its flight, a move of its own in place of the steered step. The world bites on contact.
5. **The nodes**: a tenth off both cooldowns each; all four down, two lunges in a row.
6. **The harness**: `fightkit.js` counts each attack's tries and hits; the ace reads the poise; §6's floors.
7. **The look and sound**: the wake thicker and soft-edged, the jaws' light, a rising tone, the acid on your hull and
   on the shield's gauge. No new centre card. Shots before and after, `npm run gpuframe`.
8. Facts, changelog, checklist, Built section, review, the full suite, the PR.
