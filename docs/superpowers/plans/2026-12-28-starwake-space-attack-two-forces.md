# The attack in space, a fight of two forces: plan

The owner, on the film of #658: they saw no ships of theirs but the cruiser and the dropships, and all of the base's ships followed them. Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md` §4 and §13.

1. **Count first.** `tests/tools/basefight.mjs` says how many raiders are up, for how much of a fight none is, how often a heavy one is, whom they go for, and the score. Before figures from the head of `main`.
2. **Raiders** (`src/sim/baseraiders.js`): a group is sent as soon as fewer than `least` are up, never more than `most`; a heavy ship when none is; two fly beside a dropship as it sets out, two by the cruiser, the rest go
   for whoever is nearest. Each hits less hard and rests between bursts. The force and the pay stay: a raider's kill pays its share of what they paid before.
3. **Duties** (`createDuties`, `src/sim/baseships.js`): two with you, the rest within reach of the way down, on the side the attack comes from; two in three of those go out to a cruiser that fires on the base. The ground fight does not use it.
4. **Balance** by `basefight --kind space`, 8 and 12, assault and siege. Then the bands as a test (`tests/basebandsspace.test.js`).
5. Step cost (`tests/baseperf.test.js`), frame (`gpuframe`), film, spec, changelog, review, PR.
