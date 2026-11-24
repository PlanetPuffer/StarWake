# Encounters 1: variants and the card beside the model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Encounters tab, previous and next arrows step through every variant of the chosen entry, in place of the 4 s auto-step. A variant is each design; for a Ship also each design as an elite, once you have met that role as an elite; for a boss every combination of its hull's and its part kinds' designs. The entry's card moves out of the scrolling tile list into the side pane, under the model and the variant bar, so clicking a tile updates it in place and the page never jumps. The preview stays today's still, turning model.

**Architecture:** A new pure module, `src/sim/encountervariants.js`, owns the variant list: `encounterVariants(id, elites)` → `[{ key, look, elite, design, label }]`. `designLooks` moves into it from `render/encountermodel.js`. A boss's combinations come from scanning looks (host plan plus `bossParts`) until every combination of the designs seen has a look, ordered as a reflected (Gray) code so each step changes one thing. `encounterModel(id, variant)` builds the model from the variant's look (or a derelict's design), with an elite variant's strobes driven by an optional per-frame `userData.animate(t)` that the preview calls. In `ui/dock.js` the pane gains three boxes: the model's box (the canvas's host on every pane tab), the variant bar and the card's scroller; the stepper goes. CSS lays the pane out as a column on the Encounters tab, and on a narrow window lays model, bar, card and tiles as four rows.

**Spec:** `docs/superpowers/specs/2026-11-24-encounters-show-design.md`, "Variants", "The layout: the card beside the model", Delivery PR 1, and calls 1, 2, 15 and 19.

## Global Constraints

- No enemy plan, palette or rng draw changes; the sim is untouched. The variant scan only reads `planShip` and `bossParts`.
- Variant order: a Ship's designs in `designLooks` order, then the same designs as elites (only while `elites[id] > 0`); a boss's in reflected order over [host design, then each part kind in `bossParts` order], the host the slowest digit.
- A boss's variant count is the product of its kinds' design counts (carrier, dreadnought, leviathan 8; ringfort 16). Scan at most `BOSS_SCAN` = 512 looks, stopping once every combination of the designs seen (after at least `SCAN` = 32 looks) has one.
- Labels: designs capitalised ("Needle", "Needle · elite"); a boss "Bulwark hull · twin turrets · clam bays" (the leviathan's host is its head, the ringfort's its hub).
- The bar: `‹ Name · Label · 2 of 6 ›`, wrapping; ArrowLeft and ArrowRight step while focus is in the bar. One variant: the name alone, no arrows, the bar's height kept.
- A new entry starts at variant 0 and its card scrolls to its top; a variant step or a refresh keeps the card's scroll. The body's scroll is never moved by a tile click; `scrollIntoView` is deleted.
- `DESIGN_STEP_MS`, `syncStepper`, `stopStepper` and the stepper interval are deleted; nothing else is left over.
- Wide: Encounters columns `minmax(0, 1fr) minmax(360px, 44%)`; pane rows `minmax(200px, 46%) auto minmax(0, 1fr)`; a short window (≤ 560 px tall) shares the height between the model (at least 72 px) and the card (at least 120 px). The spec's "model down to 140 px" leaves a landscape phone's card 45 px tall (checked at 844 × 390), so the card's 120 px wins. Narrow (≤ 820 px): rows model `clamp(140px, 28vh, 220px)`, bar, card and tiles sharing the rest equally. The Shop pane is unchanged.
- A CHANGELOG `[Unreleased]` entry under Changed. Semver: minor.

## Review Focus

1. The variant lists: every encounter has at least one; a boss's count is its product and no combination is missing or repeated; consecutive boss variants differ in exactly one design; elites appear only once met and only for Ships.
2. Each variant's model really is that variant: the design (and, for a boss, every part's design) matches the label.
3. No scroll jump: a tile click never moves the body's scroll; the card's box scrolls to its top only on a new entry.
4. Nothing of the stepper is left; the Shop and Loadout tabs look and behave as before.
5. The layout at 1180 × 860, 1024 × 700, 820 × 600 and 390 × 844: the model, bar and card all on screen, the card scrolling on its own.

### Task 1: The variant list
- [ ] Tests first, `tests/encountervariants.test.js`: every id has variants with unique keys; a ship's designs, then its elites only once met (and never for a non-Ship); each boss's count is its kinds' product, every combination once, neighbours differing in one design; the derelict's are `SATELLITE_DESIGNS`; a structure has one; labels.
- [ ] `src/sim/encountervariants.js`: `designLooks` (moved), the boss scan and its Gray order, `encounterVariants`.

### Task 2: The model shows the variant
- [ ] Tests first (`tests/preview.test.js`): `encounterModel(id, variant)` for every variant of a sample (dart, jelly, carrier, ringfort, derelict) builds that design, a boss's parts their designs; an elite variant carries strobes and an `animate` hook that lights them; every entry's first variant stays centred inside its radius.
- [ ] `render/encountermodel.js` takes a variant; `designLooks` and `encounterDesigns` leave it. `render/preview.js` calls `userData.animate?.(t)` on a turning model each frame.

### Task 3: The dock
- [ ] Tests first (`tests/dock.test.js`): `variantBar(name, variants, index)` in `ui/dockmodel.js` (the text, one variant, wrapping steps via `stepVariant`).
- [ ] `ui/dock.js`: the pane's model box, bar and card scroller; the arrows and their keys; the card drawn into the pane; the stepper and `scrollIntoView` deleted; the card's scroll rule.
- [ ] `index.template.html` CSS: the Encounters pane column, the short window, the narrow four rows.
- [ ] Checked in the browser at the four sizes; CHANGELOG.
