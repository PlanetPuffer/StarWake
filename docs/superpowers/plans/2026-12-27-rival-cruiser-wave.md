# A navy's cruiser in a rival's sector: plan

Spec: `docs/superpowers/specs/2026-12-24-cruisers-design.md`, build 7. No new model or look.

1. **Shared, with nothing changed** (`simtrace` proves it): the Crescent's ways in and round the middle into `src/sim/ring.js`; a cruiser's making, its
   parts and its end out of `createCruisers` so that both kinds use them.
2. **`src/sim/cruiserwave.js`**: `sim.waveCruiser`, also in `sim.cruisers`, so it is drawn, lit and collided with as a battle's. The Bombard's swinging
   lane and shot; the Vigil's cover and burn. Whom each is for: `bossquarry.js`.
3. **`world.js`, small**: which sector has one, the call as its last wave starts, the ward, the shell, the harm noted.
4. **`run.js`**: `planWaves` takes `cruiser`, a design, in place of `crescent`; each has its share of the wave's size.
5. **Seen and said**: map mark, edge arrow, comms lines, sounds from the library, the debug key, the field guide.
6. **Balance**: `crescentfight` flies any cruiser's wave (`cruiserwave.mjs`); before and after; the share set. `curvekit` gets a row for each.
7. Tests, pictures, film, review.
