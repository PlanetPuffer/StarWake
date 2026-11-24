# Consumables 2: the warp shop and one wallet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shop in the warp. At each warp the route screen shows a strip beside the route cards offering 3 consumables (4 once the list has six kinds) at 1.25× their price, paid from one wallet: the bank plus what this run has earned so far. What you buy goes into the run's carry at once; the bank pays only when the run banks, and it can never fall below 0. The run summary gains a "Warp shop" line.

**Architecture:** What a run has earned so far moves out of `endRun` into one pure function, `runCredits(run, sim)` in `run.js`: score ÷ 10, 100 per sector cleared, the chips and what twists paid (the sector in `sim` counted as `endRun` counts it), minus `run.spent`. `endRun` banks `progress.credits + runCredits(run, sim)`, so the wallet and the banking can never disagree; the run's own total may be negative. A new pure module, `src/sim/warpshop.js`, holds the shop: `warpPrice(id)`, `warpOffers(run)` (drawn from `createRng(hashSeed(run.seed, 'warp shop', k, route))`, so no existing draw shifts), the wallet (`walletOf`), why an offer can't be bought now (`offerRefusal`: the price above the wallet, the kind at its cap, or no free kind slot), `warpShop` (the strip's model) and `buyOffer`, which returns the run with the price added to `run.spent` and the carry with one more. On the route screen the run is not yet advanced and the sim is frozen, so `main.js` puts the bought carry on `sim.player.consumables`, where `advanceRun` and `endRun` (a `pagehide` on the route screen) both read it, as the debug fill does. Saved progress is never touched mid-run. The words live in `routemodel.js` beside the cards' (`walletText`, `offerText`), and `createRouteState` gates a purchase as it gates a card: nothing until the screen has faded in, nothing once a card is chosen.

**Spec:** `docs/superpowers/specs/2026-11-24-consumables-design.md`, Delivery item 2: "The warp shop" and "One wallet: the accounting", and the calls for the owner (7 and 8).

## Global Constraints

- Offers: 3 while `CONSUMABLE_IDS` has fewer than six kinds; from six, 4 with odds of 1 in 2, else 3. No kind twice. Drawn from their own fork, `hashSeed(run.seed, 'warp shop', run.sector + 1, run.route.join('.'))`; the route cards, waves and drops draw exactly as before.
- Price: `PRICES.consumable[id]` × 1.25, rounded up to a multiple of 5 (repair kit and overcharge 190, shield cell 125, scanner 150).
- A click buys one; an offer can be bought again while you can carry it: under its kind's cap if carried, or into a free kind slot if not (the caps from `shipStats(progress).carry`). What you buy joins the carry at once.
- The wallet is `progress.credits + runCredits(run, sim)`; a price above it is refused. A purchase adds its price to `run.spent` and leaves saved progress alone; banking sets the bank to `progress.credits + runCredits(run, sim)`, never below 0.
- No number keys for the shop: the route cards keep 1–3; the shop is clicked or reached with Tab and Enter.
- The summary: `spent` beside `fromScore` and the rest, `credits` the net (it may be negative), a "Warp shop −N" row when anything was spent; `mergeSummary` repairs both.
- No import cycles, no new dependencies. CHANGELOG `[Unreleased]` and README (the route screen).

## Review Focus

1. One sum: `endRun` and the wallet both go through `runCredits`, and the sector just flown is counted through its `sim` in both. The wallet is continuous across a warp (`runCredits` before `advanceRun` equals it after, on the next sector's fresh sim).
2. The bank never falls below 0: the shop refuses a price above the wallet, and banking after any run of purchases leaves it at least 0.
3. The offers are reproducible from the run, vary between warps, and never shift the route cards or any other stream; a purchase does not change the next cards.
4. The carry: a purchase respects the kind cap and the kinds cap, a bought kind joins the carry where `advanceRun` and `endRun` read it, and what is bought but not used goes to the stock when the run banks (also when the page closes on the route screen).
5. The summary: a negative net survives `mergeSummary`; "Warp shop" shows only when something was spent.

### Task 1: One sum, `runCredits`
- `run.js` `runCredits(run, sim)`; `endRun` banks through it and its summary gains `spent`; `createRun` starts `spent` at 0; `mergeSummary` repairs `spent` and keeps a negative `credits`.
- Tests: `runCredits` matches `endRun`'s credits; `spent` subtracts and survives warps and legs; banking with spending above the run's earnings takes it from the bank; the wallet is continuous across a warp; the summary repair.

### Task 2: The warp shop
- `warpshop.js` `warpPrice`, `warpOffers`, `walletOf`, `offerRefusal`, `warpShop`, `buyOffer`.
- Tests: the prices; offers reproducible, 3 of the four kinds, no kind twice, varying between warps; the cards unchanged by a purchase; refusals for credits, a full kind and no free slot; a purchase's run and carry; random runs with purchases never leave the bank below 0.

### Task 3: The strip and the summary line
- `routemodel.js` `walletText`, `offerText`, and `createRouteState`'s `open`; `route.js` the strip and its refresh; `main.js` the shop on the route screen and its purchases; `screens.js` the "Warp shop" row and a signed net; the page's styles; CHANGELOG, README, the spec's "Built: PR 2".
- Tests: the wallet and offer words; no purchase before the fade or after a card; the summary rows.
