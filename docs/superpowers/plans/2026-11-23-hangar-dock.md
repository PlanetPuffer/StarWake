# The Dock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One dock screen with Shop and Loadout tabs replaces the separate hangar and loadout panels, with your ship
turning in a preview pane, and the Loadout tab drawing your ship as a blueprint with a label on each open slot.

**Architecture:** The pure parts (the tabs, the slot anchors, splitting a plan into hull and hardware, the shared
player look, the preview camera) are tested in node. A small preview renderer of its own (`src/render/preview.js`)
draws one ship, turning or as a blueprint, on its own canvas, which the dock moves into whichever tab shows it. The
dock (`src/ui/dock.js`) owns the frame, the tabs and the foot, and reuses `hangarSections`, `loadoutRows` and
`editLoadout` unchanged.

**Tech Stack:** Three.js 0.170, plain ES modules, esbuild single file, `node --test`.

**Spec:** docs/superpowers/specs/2026-11-23-hangar-dock-design.md (PR 2 of 3: "The dock").

## Global Constraints

- No new dependencies. Single dark theme; accents from the existing tokens: Shop `--hull` amber, Loadout `--hud`
  cyan, Encounters `--boost` violet (the Encounters tab itself comes in PR 3).
- The preview and the ship in flight must never disagree: both come from one function, `playerLook`.
- The buying logic, `hangarSections`, `loadoutRows`, `editLoadout` and the draft-and-re-arm behaviour are unchanged.
- Mid-run: the dock opens on Loadout, the Shop can't be used, Launch reads Resume, changes apply at the next sector.
- Tabs reachable by keyboard; Esc behaves as today; focus and scroll kept across redraws.
- CHANGELOG `[Unreleased]` entry in this PR. The release is a **minor** bump (recommend; don't edit versions).

## Review Focus

1. **No WebGL, or a lost context:** the dock still opens and works; the preview pane says the preview is unavailable,
   and comes back on a restored context. Task 2 tests that `createPreview` reports `ok: false` without throwing when
   the renderer can't be made.
2. **Redrawing many times** (buying ten things in a row, flicking through slots): no GPU memory left behind. Task 2
   tests `disposeTree`, and `show` calls it on the old model.
3. **Mid-run:** Esc goes back to the pause screen, Resume flies on, a slot change is saved but the sim's loadout is
   not touched until the next sector. Task 3 checks it in the browser; the existing `world.test.js` sector tests
   cover the next-sector rebuild.
4. **A new player** (1 secondary slot, 1 module slot): the blueprint has labels for the primary, slot 1, the shield
   and module E only. Task 1 tests `blueprintSlots` for it.
5. **A narrow or short window:** the preview pane stacks above the body and the dock scrolls rather than clipping
   its foot. Task 3 checks it at 375×812 in the browser.

---

### Task 1: The shared look and the dock's pure helpers

**Files:**
- Create: `src/gen/playerlook.js`
- Modify: `src/sim/world.js` (the player's `planShip`/`pickPalette` call)
- Modify: `src/gen/hardware.js` (add `splitHardware`)
- Create: `src/ui/dockmodel.js`
- Test: `tests/dock.test.js`

**Interfaces:**
- Produces: `playerLook(ship, loadout) → { plan, palette }` where `ship` is `shipStats(progress)` (`{ id, seed }` are
  read) and `loadout` is armed. It draws from `createRng(ship.seed).fork('ship')`: `planShip` first, then
  `pickPalette(rng, 'player')`, exactly as `world.js` does today.
- Produces: `isHardware(part) → boolean` (the primary's guns, kind `gun` or `hw-gun`, and every slot-tagged part:
  kinds `hw-*`) and `splitHardware(plan) → { hull, hardware }`, two plans with the same fields as `plan`;
  `hull.parts` are the parts that are not hardware, `hardware.parts` those that are, and `hardware.engines` is `[]`.
- Produces: `DOCK_TABS` and `dockTabs({ midRun }) → [{ id, label, disabled }]`: `shop` ("Shop", disabled mid-run) and
  `loadout` ("Loadout").
- Produces: `slotAnchors(plan) → { [slot]: [x, y, z] }`: for each slot tag on the plan's parts, the mean `pos` of its
  parts (a mirrored part counts once, as placed), plus `primary`: the mean of `plan.guns`.
- Produces: `blueprintSlots(loadout, plan, tuning, ship) → [{ slot, group, index, title, name, anchor }]`, one per
  row of `loadoutRows(loadout, tuning, ship)`, in its order. `slot` is `primary`, `secondary-<k+1>`, `shield` or
  `module-<k+1>`; `title` is the loadout panel's slot title (`Slot 1 · key 1`, `Module 1 · key E`, …); `name` the
  row's item name or `Empty`; `anchor` from `slotAnchors`.

- [ ] **Step 1: Write the failing tests** in `tests/dock.test.js`:
  - `the preview's ship is the one the sim flies`: for each ship id and seeds 0–2 with the armed default kit and a
    full kit, `playerLook(stats, kit)` deep-equals `{ plan: sim.player.plan, palette: sim.player.palette }` from
    `createSim({ seed: 1, ship: stats, loadout: kit })`.
  - `splitHardware keeps every part once`: hull + hardware parts (as JSON) equal the plan's; no hull part is
    hardware; every hardware part is, and every hardware part but the guns has a `slot`; `hardware.engines` is `[]`;
    both keep `radius`.
  - `the shop is closed mid-run`: `dockTabs({ midRun: false })` is `[{ id: 'shop', label: 'Shop', disabled: false },
    { id: 'loadout', label: 'Loadout', disabled: false }]`; mid-run the shop is disabled.
  - `every open slot has an anchor on its own hardware`: for a full kit on each ship, `slotAnchors` has `primary`,
    `secondary-1..3`, `shield`, `module-1..2`; `module-1`'s x < 0 and `module-2`'s x > 0; `secondary-2`'s y is above
    `secondary-1`'s.
  - `a new player's blueprint labels only what is open`: `blueprintSlots(armedLoadout(startingProgress(1), null), …)`
    gives slots `['primary', 'secondary-1', 'shield', 'module-1']` with titles `Primary · left mouse`,
    `Slot 1 · key 1`, `Shield`, `Module 1 · key E`, and every anchor a finite 3-vector.
- [ ] **Step 2: Run** `node --test tests/dock.test.js`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** the four exports above; `world.js` calls `playerLook(ship, armed)` for the player. The
  slot titles live in `dockmodel.js`; Task 3 deletes the loadout panel and its copy of them, with no import from
  the panel in between.
- [ ] **Step 4: Run** `node --test tests/dock.test.js tests/world.test.js tests/hardware.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** "Dock: the shared player look, the tabs and the slot anchors".

### Task 2: The preview renderer

**Files:**
- Create: `src/render/preview.js`
- Test: `tests/preview.test.js`

**Interfaces:**
- Consumes: `splitHardware` (Task 1), `buildShipMesh` (render/ships.js).
- Produces: `previewCamera(radius, aspect, view) → { position: [x,y,z], target: [x,y,z], fov }`. `turn`: a
  three-quarter view from behind and above; `blueprint`: straight down the y axis, nose up the screen. In both the
  ship's bounding sphere fits the view with a margin.
- Produces: `blueprintGroup(plan, palette) → THREE.Group`: the hull as a translucent cyan fill (`depthWrite: false`)
  plus its cyan edges (`EdgesGeometry`, 30° threshold), and the hardware built solid with `buildShipMesh` from
  `splitHardware(plan).hardware`, drawn after the hull with `depthTest: false` so it shows through the hull.
- Produces: `disposeTree(object)`: disposes every geometry and material under it once (textures shared through
  `glowTexture` are not disposed).
- Produces: `createPreview() → { ok, canvas, show(plan, palette), setView(view), project(points) → [[x, y] | null],
  resize(w, h), start(), stop() }`. `ok` is false when the WebGL renderer can't be made; every method is then a
  no-op and `project` returns nulls. It handles `webglcontextlost` (prevent default, stop) and
  `webglcontextrestored` (rebuild the model, start again). `turn` spins the ship at 0.35 rad/s while started.

- [ ] **Step 1: Write the failing tests** (stub `document` as `hardware.test.js` does):
  - `the preview frames the whole ship`: for radii 2, 5, 9 and aspects 0.6, 1, 1.8, both views put every point of
    the bounding sphere inside the frustum (project 26 points of the sphere through a `PerspectiveCamera` set from
    `previewCamera` and check |x|, |y| ≤ 0.95).
  - `the blueprint looks straight down, nose up`: the blueprint camera's position minus target is along +y; a point
    at the nose (−z) projects above the centre.
  - `the blueprint draws the hull see-through and the hardware over it`: for a full kit, the group has a fill mesh
    with `transparent && !depthWrite`, a `LineSegments` of edges, and hardware meshes whose materials have
    `depthTest === false` and a higher `renderOrder` than the hull.
  - `disposeTree frees every geometry and material once`: spy on `dispose` over a built blueprint group; each is
    called exactly once.
  - `no WebGL leaves a working, empty preview`: with `document.createElement('canvas')` returning a canvas whose
    `getContext` returns null, `createPreview().ok` is false and `show`, `setView`, `start`, `project` don't throw.
- [ ] **Step 2: Run** `node --test tests/preview.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/render/preview.js`. Lighting: one directional key light, a dim fill and an ambient,
  close to `view.js`'s; ACES tone mapping and sRGB output like `renderer.js`; no bloom (its own small canvas).
- [ ] **Step 4: Run** `node --test tests/preview.test.js`. Expected: PASS.
- [ ] **Step 5: Commit** "Dock: the preview renderer, turning and as a blueprint".

### Task 3: The dock

**Files:**
- Create: `src/ui/dock.js`
- Modify: `src/ui/hangar.js` (delete `createHangar` and its DOM helpers; keep `hangarSections`)
- Modify: `src/ui/loadout.js` (delete `createLoadoutPanel` and its DOM helpers; keep `loadoutRows`, `editLoadout`)
- Modify: `src/main.js` (one dock replaces `hangar` and `loadoutPanel`)
- Modify: `src/index.template.html` (one `<aside id="dock">`; the dock's CSS replaces the hangar and loadout CSS)
- Modify: `CHANGELOG.md`

**Interfaces:**
- Consumes: everything from Tasks 1 and 2.
- Produces: `createDock(root, { tuning, onBuy, onChooseShip, onReset, onLaunch, onResume, onBack, onLoadout })`
  returning `{ isOpen, open({ progress, loadout, midRun, tab }), refresh(progress, loadout), close() }`.
  `onLoadout(loadout)` is called after every slot pick with the re-armed draft (main.js saves it at once);
  `onBack()` is Esc mid-run (back to the pause screen); `onResume()` the Resume button.

- [ ] **Step 1: Build the frame.** The tab bar (`role="tablist"`, buttons with `role="tab"`, `aria-selected`,
  arrow keys move between tabs), the body, the preview pane and the foot (Credits and Best on the left; Reset
  progress between runs only, with today's confirm; Launch, or Resume mid-run). `data-tab` on the box sets
  `--accent` for the tab, the headings and the card borders.
- [ ] **Step 2: The Shop tab:** today's hangar sections and cards, price up front, with the preview pane on the
  right turning your ship; it redraws on every refresh.
- [ ] **Step 3: The Loadout tab:** the blueprint full width with a label button pinned to each `blueprintSlots`
  entry (projected with `preview.project`, re-pinned on resize), showing its title and item name; the selected
  slot's cards and numbers under the blueprint, as the loadout panel drew them. The primary is selected on opening.
- [ ] **Step 4: Wire main.js:** the hangar mode opens the dock on Shop; the pause screen's Loadout opens it on Loadout
  mid-run; Esc mid-run calls `onBack`, between runs it does nothing; a pick saves the loadout at once; a purchase,
  a ship choice and a reset refresh the dock and the backdrop. Delete the old panels, their CSS and `#loadout`.
- [ ] **Step 5: Run the full suite** `npm test`. Expected: all pass (`hangar.test.js` and `loadout.test.js`
  unchanged).
- [ ] **Step 6: Check it in the browser** on a bench build: both tabs at 1280×800 and 375×812, a purchase redraws
  the preview, a slot pick moves the blueprint's hardware and label, mid-run Resume and Esc, Tab and arrow keys,
  and no console errors.
- [ ] **Step 7: CHANGELOG** `[Unreleased]` / Added: the dock, its tabs and accents, the preview, the blueprint.
- [ ] **Step 8: Commit** "Dock: one screen with Shop and Loadout tabs and your ship beside them".
