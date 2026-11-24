# Elites, PR 2: one primary, one secondary, one module; flares and answers to your missiles — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native inline, the owner's standing
> instruction). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every elite and ace carries at most one primary, one secondary and one module, and an ace also carries a
shield. Elites answer your missiles: flares thrown as a missile closes, a kit EMP pulsing them away, repair once hurt.

**Architecture:**
- `planKit` returns `{ primary, secondaries: [id], module, shield, level }`.
  - The world's `kit.support` splits into `kit.module`, stepped by `stepKitModule`, and the ace's shield, set at
    arming.
- Flares gain an owner.
  - `throwFlares(shooter, st, count)` serves both sides.
  - Lures and soaks pick by owner: an enemy flare lures only the player's missiles.
  - The player's EMP douses enemy flares.
- A reserve keeps room in `MAX_FLARES` for the player's own throw.

**Tech Stack:** Three.js 0.170, ES modules, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-23-elites-design.md`: "Flares on elites and aces", and the amendment at its
end, which wins where the two differ.

## Rulings

- **R1. Throws:** an elite holds 2 and an ace 3.
  - A throw is `FLARE_THROW_COUNT` (3) flares, with the burn and lure of the flares item at the kit's level.
  - Throws are at least `FLARE_GAP` (8 s) apart, with no recharge in the sector, as the spec says.
- **R2. When a throw comes:** a player homing missile targeting the elite (not lured) comes within `FLARE_WARN`
  (1.2 s) of it, at the missile's speed. The elite throws once that threat has held for `FLARE_REACT` (0.3 s).
  - A stunned elite cannot throw, and its reaction starts over.
- **R3. Flare reserve:** an enemy throw spawns only while `FLARE_RESERVE` (12) slots stay free after it, so the
  player's largest throw (12, level 5) always fits.
- **R4. Enemy flares** lure only the player's missiles. They never soak bolts or ordnance and never lure creatures.
  - The player's flares are unchanged.
  - The player's EMP douses enemy flares inside its radius; the missiles they lured pop with them, as when any flare
    goes out.
- **R5. The answering EMP:** a kit EMP with a charge pulses at once when a player missile targeting its elite is
  within its radius and the player is outside it.
  - It still takes its turn (`kitFree`) and opens the gap.
- **R6. The ace's shield** is drawn from `ACE_SHIELDS` = bulwark or nova. Every ace carries one; it took the place of
  the second secondary.
- **R7. Draw order on the kits fork:** primary, secondary, module, then the ace's shield.

## Review Focus

1. A missile lured by an enemy flare whose flare is doused by the player's EMP: it pops, it does not come back.
2. The player's flares in a fight with an elite's: an enemy flare never soaks an enemy bolt, and a player flare never
   lures a player missile.
3. A flare elite killed mid-reaction: no throw from the wreck.
4. A full flare pool: an elite's throw is refused, never the player's.
5. The answering EMP with the player inside its radius: it waits for its wind-up as before.

---

### Task 1: The kit's shape

- Modify `src/sim/kits.js`:
  - `KIT_MODULES = ['flares', 'repair', 'overdrive']` and `ACE_SHIELDS = ['bulwark', 'nova']`; delete `ACE_SUPPORT`.
  - Delete the ace's second secondary.
- Modify `src/sim/world.js`:
  - `armKit` builds `kit.module = { id, stats, active, cooldown, throws, react, gap }` and sets the shield.
  - `stepSupport` becomes `stepKitModule`; the nova reads `kit.shieldStats`.
- Modify `src/ui/hud.js`: `kitLine` lists the module and the shield, with `●` pips for the flare throws left.
- Modify `src/render/view.js`: `eliteLook` reads the module and the shield.
- Tests:
  - kits: the shape for each role, overdrive only with a primary, the draw order, and the waves unchanged.
  - elites: 1b's support tests on module and shield.
  - hud: `kitLine` with pips.

### Task 2: Flares with owners, and an elite's throw

- Modify `src/sim/flares.js`: `spawn({ ..., owner })`, with `owner` on the slot.
- Modify `src/sim/world.js`:
  - `throwFlares(shooter, st, count)`;
  - `nearestLure(pos, owner)` and `flareOn(p0, p1, reach, owner)`;
  - `lureMissiles` lures each missile to the nearest flare of the other side;
  - the soaks and creature lures use the player's flares only;
  - the EMP douses;
  - the flare rule lives in `stepKitModule`.
- Tests:
  - an elite throws at an inbound missile and the missile chases its flare and pops;
  - no throw without a missile, while stunned, or inside the gap;
  - the throws run out;
  - an enemy flare does not soak an enemy bolt;
  - the player's EMP douses enemy flares;
  - a full pool refuses the elite.

### Task 3: The answering EMP

- Modify `src/sim/world.js` (`stepEnemyKits`, EMP branch).
- Tests:
  - an EMP elite wipes a missile closing on it while you are far;
  - with you inside its radius, only the wind-up fires it.

### Task 4: Docs

- CHANGELOG `[Unreleased]`, README, and the flares item's blurb or tips where they say what flares lure.
