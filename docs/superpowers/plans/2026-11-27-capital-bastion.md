# Capital ships PR 3: the Bastion, with its armoured bay doors

Spec: `docs/superpowers/specs/2026-11-26-capital-ships-design.md` (§1, §2, "Built" PR 1, the rework, PR 2), the fleet
battles design's "Built: PR 2" and the landing design's "Built". Built test-first, in this order.

1. **The plan** (`src/gen/capitalplan.js` `BASTION`, beside `MERIDIAN`, same field names): about 900 long, a terraced
   fortress (a base keep, a keel stepping down, two terraces stepping up, a citadel), a forge core in a canyon across
   its back, two forward prongs with a slot between, an engine block of four nozzles; two armoured sponsons a flank,
   each two hangar bays (the Meridian's bay size) with a door solid at each mouth (`doors`). Main batteries (solid
   housing and barrels), point-defence mounts, terrace battery mounts on the sponson roofs, one above each bay
   (`kind: 'terrace'`, naming its `door`). `guns`, `core`, `cripple` (turrets down to cripple, now per plan), colours in
   the Hegemony's kit. Tests: size, solidity, gaps clear to fly through, bays and doors, mounts on the hull.
2. **Doors** (`src/sim/capitaldoors.js`, pure): a capital whose plan has doors gets `cap.doors`; a shut door's solid is
   in its hull, an open one's is not. `openDoor` (held a few seconds), `jamDoor` (open for good), `stepDoors`,
   `doorShut`. Tests: collision through a shut and an open mouth, the hold, the jam.
3. **Parts**: `terracegun` (a heavy turret, explosive for the Hegemony) on each terrace mount; `crippled` by the plan's
   `cripple` over every turret role; a bay behind a shut door takes no harm (a weak spark); a terrace battery down jams
   its door. World: a bay opens its door to launch (the first ship waits for it) and keeps it open while launching and
   a few seconds after; a docking fighter's door opens as it turns in; your side's Bastion opens the door of the bay
   your approach names, and keeps it open while you glide, sit aboard and launch. Tests for each.
4. **Wiring**: `CAPITALS.hegemony = 'bastion'`; the raid card, Shift+Z, Shift+X (a Meridian against a Bastion), Shift+H
   (your side's capital), the Encounters "Capital ships" section, the HUD's names, the readout; delete
   `CAPITAL_PAINTS`/`capitalPaint` and every "Meridian in Hegemony paint" stand-in.
5. **The view**: `src/render/capital.js` split into the shared builders and each design's detail (markings,
   structure, lights, lamps, window rows); the Bastion's doors one instanced mesh, sliding into their decks; the forge's
   glow. Tests: draw calls, nothing drawn more than 6 off a solid, detail by quality, doors posed by the sim.
6. **The harness**: `capitalParts` from the plan (its batteries all in the work, its `cripple`), turret fire by role;
   the bands for a Compact pilot (and any pilot whose rival is the Hegemony) against the Bastion; tune the Bastion's own
   numbers only.
7. **Performance**: the capital and fleet benches with a Bastion raid and a Meridian–Bastion exchange.
8. Spec "Built", CHANGELOG, backlog, roadmap; review; rebase; merge.
