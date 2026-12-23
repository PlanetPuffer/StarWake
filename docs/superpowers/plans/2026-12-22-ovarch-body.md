# Boss offence PR 3: the ovarch's body

Spec: `docs/superpowers/specs/2026-12-08-boss-offence-design.md` §3. Built; its Built section has the result.

1. Tests for the size dial, the station and egg reach growing with it, the hit shape, and the drawn look hooks.
2. The plan (`gen/shipplan.js`): a new body, plate and gland, sized by `OVARCH_SIZE`; tube and shell shapes.
3. Drawing (`render/ships.js`, `render/actors.js`): membrane, vein feeds, jaw, tendrils.
4. Measure kill time and fight bands at three sizes, GPU and step cost; shots and a size sheet for the owner.
