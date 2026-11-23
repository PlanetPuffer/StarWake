# The dock: the hangar rework

Project 3 of 3 from the user's request (after weapon matchups and flares). Brainstormed 2026-11-23, with mockups in
the visual companion.

## Intent

The user's words:
- "Hanger should include a preview of the current ship on the side, with the changes based on whats equipped."
- The hangar and the loadout screen "just looks bland and doesnt visually differentiate from each other."
- "Another tab, to show what we've so far encountered (only when defeated), such as structures, ships, bosses, with
  a brief description of what they each are, weaknesses, etc."

The why: what you buy and fit should be visible on your ship, the screens between runs should feel like distinct
places with their own jobs, and the enemies you've beaten should become knowledge you can read back. That includes
what beats them, now that the weapon matchups make that matter.

## Goals

1. **Visible hardware.** Every equipped item puts its own part on your ship, both in the dock preview and in flight.
2. **One dock with three tabs: Shop, Loadout and Encounters.** The tabs look and lay out differently, and your ship
   turns in a preview pane on the side.
3. **An Encounters tab.** It has an entry for every enemy and breakable structure. An entry stays a locked "???"
   tile until you've destroyed one, and then shows the model, a description, its weaknesses, where it's found and a
   tip.

## Non-goals

- Hardware that grows with item level, or parts that move in flight. Two exceptions: the drone leaves its cradle,
  and the overdrive fins glow while it runs.
- Hardware with gameplay effect. It is cosmetic: shots pass through it and it changes no hit area.
- New items, new prices, or rebalancing.
- Encounters for walls, bunkers and spires, which can't be destroyed.

## Anti-goals

These would make the work a failure even if it ran:
- Your hull changing size, shape or hit area with what you equip.
- The dock preview and the ship in flight disagreeing about what's on the ship.
- An encounter entry that gives anything away before you've destroyed one: a name, a silhouette or a hint.
- Weaknesses that disagree with the game's real matchup table.
- Losing encounters on Reset progress (the user chose to keep them).

## Constraints

- Three.js 0.170, plain ES modules, one esbuild file, `node --test`. No new dependencies.
- Saved progress comes from older builds. `mergeProgress` repairs it field by field, and the new field must be
  repaired the same way.
- The player's look comes from `createRng(ship.seed).fork('ship')`. The hull must stay identical to today's for the
  same seed: the same rng draws in the same order.
- The enemies' plans must not change at all.
- The game is single-theme dark (`:root` tokens in `src/index.template.html`). The accent colours already exist:
  `--hull` amber, `--hud` cyan and `--boost` violet.

## Approaches

**A. Hardware as a separate render layer on mount points.** The hull plan stays untouched, and a separate module
plans parts for a loadout, which the renderer attaches. This is the safest for gameplay, but it adds a second path
next to the ship plan.

**B. Hardware folded into the ship plan (chosen by the user).** `planShip` takes the loadout and returns one plan
whose parts include the hardware. The renderer builds one model, and the sim sees one plan. The risk is that
`planShip` scales a whole design so its bounding radius lands in the role's range. If hardware were measured, your
hull would shrink when bigger hardware is fitted. The design below avoids that from the root: see "How B is built".

**Ruled out: hardware only in the dock.** The user wants it in flight too.

## The design

### How B is built (builder's call, within the user's choice)

- Each player design (`wayfarerDesign`, `interceptorDesign`, `gunshipDesign`) stops building its guns. It returns
  **hardpoints** in design units with the hull. The name avoids a clash with the bosses' existing `plan.mounts`.
  - **The gun hardpoints:** where `cannon()` is called today, with its length and radius as the gun's scale.
  - **The secondary hardpoints:**
    - slot 1 under the wings, as a mirrored pair;
    - slot 2 on the spine;
    - slot 3 on the belly toward the tail.
  - **The shield hardpoints:** on the wingtips and flanks.
  - **The module hardpoints:** slot 1 (key E) beside the engines on the left, slot 2 (key F) on the right.
- `cannon()` uses no rng, so taking it out of the designs leaves every other draw, and so the hull, unchanged.
  - This needs a test: a hull's parts, minus its guns, are byte-identical before and after for a sweep of seeds.
- `planShip(rng, role, radius = null, loadout = null)`:
  1. The design builds the hull.
  2. A new pure function, `hardwareParts(design, hardpoints, loadout)` in a new `src/gen/hardware.js`, appends the
     parts for what's equipped, using the existing kit (`part`, `cannon` and the shapes). It draws no rng.
  3. The **natural radius is measured over the hull plus today's pulse-blaster cannons at the gun hardpoints,
     whatever is equipped.** It is never measured over the equipped hardware.
     - The wayfarer's wingtip cannon sets the bounding radius for about 5% of seeds, so leaving the guns out would
       change those hulls' size. Measuring with the stock cannons keeps every hull exactly as it renders today.
     - The test compares the scaled hull parts, guns excluded, before and after, for a sweep of seeds and all three
       ships.
  4. Everything, hardware included, is scaled by the same factor.
- The hull's size and `plan.radius`, which sets the hit area, never depend on the loadout.
- **The guns.** `plan.guns`, the muzzle points the sim fires from, now comes from the primary's gun part, so a
  scatter gun's muzzle sits a little further back than a rail driver's.
  - This is the one gameplay-visible change: bolts start from the barrel you see.
  - With no loadout, as for an enemy or a call without one, a player design gets the pulse blasters' guns, so its
    muzzles match today's.
- **Enemies.** They pass no loadout, and their plans are unchanged.
- **The sim.** `createSim` already receives the armed loadout. `world.js` passes it to `planShip` for the player.
  A loadout change mid-run already applies at the next sector, where the plan is rebuilt.
- **The two live pieces.**
  - The drone's cradle draws the drone as its own material or group, which the view hides while the drone is out.
  - The overdrive fins use a material whose glow the view raises while overdrive runs.
  - `buildShipMesh` already merges one geometry per material, so each needs one more material and a per-frame
    toggle in the view.
- **An open slot with nothing in it** shows a bare mount: a small dark plate.
  - **A slot you haven't bought** shows nothing, and the hull looks as it does today. A new player's ship (1 of 3
    secondary slots, 1 of 2 module slots) carries no plates. *(Builder's call.)*

### The hardware per item (approved from the mockup)

| Item | Part |
|---|---|
| Pulse blasters | Today's ringed barrels, unchanged |
| Scatter gun | Short, stubby triple barrels with a flared muzzle |
| Rail driver | One long thin barrel between two glowing rails |
| Seeker | Two rounded missiles on a rail, with light noses |
| Penetration missile | One long missile with a dark, hardened spike nose |
| Swarm pod | A box pod faced with a honeycomb of tubes |
| Lance | A long emitter spar with a glowing focus at the tip |
| Flak cannon | A small turret with twin short barrels |
| Mine dropper | A squat dispenser box with a hatch facing back |
| EMP burst | A coil ring with a glowing core |
| Standard shield | Two small domes on the wingtips |
| Rapid shield | A row of small nodes along each wing edge |
| Bulwark shield | Thick armour plates on the flanks, with emitters set into them |
| Nova shield | A thin glowing ring around the hull |
| Cloak | Angled vanes with dark shimmer panels |
| Repair | A folded welding arm on a small housing |
| Overdrive | Radiator fins that glow red while it runs |
| Wingman drone | The drone docked in a cradle. The cradle shows empty while the drone is out |
| Flares | A rack of flare tubes facing back |

- Each of the three ships places its hardpoints to fit its shape: tighter on the interceptor, wider on the gunship.
- Every part must read from the chase camera and stay clear of the engines' flames and the guns' line of fire.
- A part that would cross the hull is a bug: the test sweeps the ships, the loadouts and the seeds.

### The dock

- **The frame.** One modal screen replaces the separate `#hangar` and `#loadout` panels. It has a tab bar (Shop,
  Loadout, Encounters), a body, and a foot with Credits, Reset progress and Launch.
  - The Shop and Encounters tabs have the preview pane on the right.
  - The Loadout tab has no side pane: its blueprint is the ship view, full width, as in the approved mockup.
- **Its accents.** Each tab carries its own accent on the tab, its headings and its card borders: Shop amber, Loadout
  cyan, Encounters violet.
- **The Shop tab.** Today's `hangarSections` (Ships, Upgrades, Primaries, Secondaries, Shields, Modules, Slots) as
  cards with the price up front. The buying logic is unchanged.
- **The Loadout tab.** Your ship drawn large from above, full width, on a cyan blueprint grid, with a label pinned to
  each open slot's real hardpoint (projected from 3D, the way the HUD pins its marks).
  - **The blueprint render** is the same 3D ship drawn from above. The hull is drawn as cyan edges over a faint
    translucent fill, and the hardware is drawn solid, in front of the hull. Parts under the wings or on the belly
    therefore show through instead of being hidden. *(Builder's call; it keeps the label for every slot pointing at
    something visible.)*
  - **Slots you haven't bought** get no label.
  - Clicking a slot opens its choices: the same cards and numbers `loadoutRows` gives today.
  - The draft-and-re-arm behaviour is unchanged.
- **The Encounters tab.** See below. Its preview pane shows the selected entry instead of your ship.
- **The preview pane.** Your ship as it would launch: the ship you fly, with its seed, palette and armed loadout.
  - It turns slowly, and redraws when anything changes: a purchase, a ship choice or a slot change.
  - It's drawn by a small renderer of its own inside the dock, separate from the game canvas, using
    `planShip` + `buildShipMesh`. That is the builder's call, for isolation: the dock opens between runs and over a
    paused game.
- **Mid-run.** Opening the loadout from the pause screen opens the dock on the Loadout tab.
  - The Shop is greyed out and can't be bought from, as today: buying happens between runs.
  - Launch reads Resume.
  - Changes still apply at the next sector.
- **Keyboard and focus.** Tabs are reachable by keyboard, and Esc closes as it does today. Focus and scroll are
  kept across redraws, as `createHangar` does now.

### Encounters

- **The entries: 22**, in four sections:
  - **Ships (8):** dart, strafer, rammer, sniper, minelayer, frigate, shielder, gunboat.
  - **Creatures (4):** leech, jelly, spore, mimic.
  - **Ground (7):** generator, flak, hive, tank, pod, mast, silo.
  - **Bosses (3):** carrier, dreadnought, leviathan. Each lists its parts inside its entry: the carrier's turrets and
    hangars, the dreadnought's vents, the leviathan's coil and nodes. The parts have no entries of their own.
- **A defeat** is a player kill: the sim's `kill` event, which fires only for the player's kills, or a
  `structureDown`, which only the player causes, chain blasts included. A boss counts when the boss itself dies.
- **Saving.**
  - Progress gains `defeated: { [id]: count }`.
  - `mergeProgress` keeps only known ids with a whole, non-negative count, so an older save starts empty.
  - Defeats are banked with the run, the way its credits are.
  - **Reset progress keeps `defeated`.** The reset prompt says "Encounters are kept."
- **The header** shows "N / 22 defeated".
- **A locked tile** shows only "???": no name, shape or hint. The tiles are in their sections, so you can see what's
  left in each.
- **An entry** shows:
  - the model, turning in the preview pane, built by the game's own `planShip` + `buildShipMesh` (or the structure
    builder). *(Builder's calls:)*
    - **A role with several designs** (dart has 3, for example) shows each design in turn, a few seconds each. The
      entry is for the role, and the save stays `{ [id]: count }`.
    - **A boss shows whole:** the host with its turrets, hangars, vents, coil and nodes. The code that places a
      boss's parts moves out of `world.js` into a shared function that both the sim and the preview call.
      - The sim's result must not change. A test compares the assembled parts' kinds, positions and plans before
        and after.
      - This is a refactor of where the placing happens, not of any plan.
  - **For bosses, each listed part** (turret, hangar, vent, coil, node) gets its own weaknesses line, derived the
    same way.
  - its class and traits (armoured, light, creature or structure; shielded; big);
  - the times you've destroyed it;
  - a two-line description, written by hand: what it is and how it fights;
  - its weaknesses, derived from `matchups.js` and never hand-written. The shield layer is listed when it has one,
    then the hull's class, with each kind's multiplier, green for strong and red for weak;
  - where it's found: its environments and the sector it first appears in, derived from the spawn tables where they
    say so;
  - one tip, written by hand.

## Delivery

Three PRs, each merged when done (the standing instruction):

1. **Hardware.** Hardpoints, `hardwareParts`, `planShip`'s loadout, guns from the primary, and the live pieces. Seen
   in flight.
2. **The dock.** The frame, the tabs, the Shop and Loadout tabs, and the preview pane.
3. **Encounters.** The save field, recording defeats, the tab and its 22 entries' text.

Each PR adds its CHANGELOG `[Unreleased]` entry. The release this lands in is a **minor** bump: new, compatible
behaviour, and the save gains an optional field.

## Left to the builder

- The exact hardpoint positions per design, the part sizes and the materials, within the table above.
- How the Loadout tab's slot choices open: a popover by the label, or a list under the blueprint.
- The preview's lighting, its camera framing, its turn speed and how it handles a lost context.
- The entries' text: their tone, matching the item blurbs.
- How the structure models (tank, pod, mast, silo) are built for the preview: from `render/sites.js`'s builders.
