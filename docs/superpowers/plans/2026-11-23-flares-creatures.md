# Flares Against Creatures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Flares lure leeches and spores, burn the ones that reach them, and shake latched leeches off when thrown.

**Architecture:** As a lured missile carries its flare (`ordnance.js` `lured`, `target`), a lured creature carries its
flare in `ai.lure` (and its id, so a recycled flare slot is never followed). The world sets and clears the lure each
step (`lureCreatures`, beside `lureMissiles`) and burns creatures that touch their flare; the AI flies a lured
creature at its flare instead of you. The throw sheds every latched leech.

**Tech Stack:** ES modules, `node --test`, the sim kit in `tests/simkit.js`.

**Spec:** `docs/superpowers/specs/2026-11-23-readable-enemies-design.md` (part "Flares against creatures").

## Global Constraints

- Lured: a leech that is not latched, or a spore, within a flare's lure radius (`fl.lure`), turns for the nearest
  flare. Only leeches and spores.
- Shake off: a throw sheds every latched leech (the existing `shed`: flung off, stunned, no relatch for RELATCH).
- Burn: a lured creature reaching its flare dies as a kill of yours (`destroy(e, true)`: it scores and counts as a
  defeat), and the flare goes (`flareOut(fl, true)`): one flare per creature.
- A lured creature whose flare is gone comes back for you; a later flare can lure it again.
- A lured leech never latches; a lured spore never pops on you while it chases its flare elsewhere (its pop is a touch
  of the player, which the flare's direction makes unlikely; no special case).
- Unchanged: beams, a rammer's blast, a jelly's pulse, a mimic's lunge, ramming; jellies, mimics and the leviathan
  ignore flares.
- Text: the flares' blurb (`arsenal.js`), the Encounters entries for leech and spore, CHANGELOG, README.

## Review Focus

1. **A recycled flare slot:** a creature lured to a flare that burnt out must not follow the next flare spawned into
   that pool slot. Task 1 tests the lure clears when its flare's id changes.
2. **Cloak:** while cloaked, creatures chase your last-seen point; a flare still lures them. Task 1 tests a lure while
   cloaked.
3. **A shed leech is stunned:** `shed` stuns it, so it drifts before it can chase; it must still be lured once the stun
   ends. Task 2 tests a shed leech reaches a flare and burns.
4. **The flare count:** one creature uses up one flare; a press with fewer flares than creatures leaves the rest
   chasing you. Task 1 tests two spores and one flare.
5. **A spore's life:** a lured spore still withers after SPORE_LIFE; it does not score then. Task 1 relies on the
   existing wither (no test needed beyond the burn).

---

### Task 1: Lure and burn

**Files:**
- Modify: `src/sim/world.js` (`lureCreatures`, the burn, and where `lureMissiles` runs), `src/sim/ai.js` (`seek` takes
  a point; `leech`, `spore` follow `ai.lure`), `src/sim/world.js` latch check skips lured leeches
- Test: `tests/flares.test.js`

**Interfaces:**
- Produces: `ai.lure` (a flare, or null) and `ai.lureId` on leeches and spores; `seek(ship, sim, avoidWeight, at)`.

- [ ] **Step 1: Write the failing tests** in `tests/flares.test.js` (section "creatures"):
  - "a spore inside a flare's lure radius chases it and burns on it, as a kill": spawn a spore between the player and
    a flare (`flareAt`), run ≤ 4 s; the spore is dead, a `flareOut` with `soaked` fired, the score rose by the spore's
    points, the player is unhurt.
  - "a leech outside every lure radius keeps coming for you": no lure set after a step.
  - "a creature whose flare burns out comes back for you, and a recycled slot does not lure it": lure a leech to a
    short-lived flare far off, let it burn out, spawn another flare (same slot) outside the radius; the leech's
    `ai.lure` is null and it closes on the player.
  - "two spores and one flare: one burns, the other comes on".
  - "a flare lures creatures while you are cloaked".
  - "jellies and mimics ignore flares".
- [ ] **Step 2: Run** `node --test tests/flares.test.js` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `node --test tests/flares.test.js tests/creatures*.test.js tests/world.test.js` — Expected: PASS.
- [ ] **Step 5: Commit** "Flares lure leeches and spores, and burn them".

### Task 2: Shake off latched leeches

**Files:** `src/sim/world.js` (`throwFlares`); test `tests/flares.test.js`

- [ ] **Step 1: Write the failing tests:**
  - "a throw sheds every latched leech": latch two leeches (bring them to the hull and step), press; both are
    `seek` with `leechShed` events.
  - "a shed leech, once its stun ends, chases a flare and burns": press with a latched leech; within the flares' burn
    time the leech is dead and a flare soaked.
  - "a press with no flares thrown (a full pool) sheds nothing" — the shed rides on flares actually thrown.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** in `throwFlares`: when `thrown > 0`, shed every latched leech.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** "Flares shake latched leeches off".

### Task 3: Text

**Files:** `src/sim/arsenal.js` (flares blurb), `src/sim/encounterfacts.js` (leech, spore tips), `CHANGELOG.md` (the
Flares entry, in place), `README.md` if it describes flares.

- [ ] **Step 1:** Update the text; `npm test` — Expected: all pass (fix any test pinning the old blurb).
- [ ] **Step 2: Commit** "Flares against creatures: the text".
