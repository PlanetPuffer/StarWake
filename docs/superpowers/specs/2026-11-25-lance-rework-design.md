# The Lance rework: a real heavy hitter

## Why

The player's Lance was badly underpowered. At level 1 a full shot (120 damage, 1.2 s charge, 10 s recharge) was worth
about 1.5 s of holding the pulse primary (8 bolts/s × 10 = 80 dps); at level 5 (220, 0.7 s, 6 s) about 1.2 s of
pulse (12 × 16 = 192 dps). Enemy hull grows up to 2.5× in the later sectors, so it fell further behind.

The owner's decision: triple the damage, shorten the recharge, and let the player hold longer to charge for more.
The hangar's Damage gun track does **not** boost the lance (not picked; left out).

## The numbers

| | chargeTime | damage (minimum shot) | overchargeTime | full shot | recharge |
|---|---|---|---|---|---|
| level 1 (was) | 1.2 s | 120 | — | — | 10 s |
| level 1 | 1.2 s | **360** | **1.5 s** | **720** | **8 s** |
| level 3 | 0.95 s | 510 | 1.25 s | 1020 | 6.5 s |
| level 5 (was) | 0.7 s | 220 | — | — | 6 s |
| level 5 | 0.7 s | **660** | **1.0 s** | **1320** | **5 s** |

Levels between interpolate linearly, as every catalogue number does. `overcharge: 2` (base) is the full shot over the
minimum one.

## How the trigger works

- Hold to charge. Releasing before `chargeTime` fires nothing and spends nothing, as before.
- Reaching `chargeTime` is the minimum shot: exactly the old full charge, at the new damage.
- Holding past it keeps building, linearly, up to `overcharge` (2×) the minimum shot over a further
  `overchargeTime`. Linear because the charge ring fills at a steady rate and the player reads the shot's worth
  off it; nothing argues for a curve.
- Held past full overcharge the shot stays at full: it never fizzles and never fires on its own.

## Rulings

1. **Overcharge share.** `over = clamp((chargeT − chargeTime) / overchargeTime, 0, 1)`; damage is
   `damage × (1 + (overcharge − 1) × over)`. The release result carries `over`; the world turns it into damage, so
   every multiplier already on `damage` (the ship's secondary damage, Hair trigger's −15 %) scales the minimum and
   the full shot alike.
2. **Hair trigger** (`lance.charge`) scales `overchargeTime` as well as `chargeTime`: the whole charge runs 20 %
   faster. Its `lance.damage` scales both shots.
3. **The beam's hit width is unchanged** (beamRadius 2.5). Only the look thickens and brightens with `over`; a wider
   hit line would be a second buff the owner didn't ask for.
4. **Overcharge reaches rocks and structures too**: the lance's damage to them is the same shot's damage.
5. **Non-player lances are unchanged** in damage, recharge and charge time, and never overcharge:
   - Every non-player lance is armed through `kitSecondaryStats` (a sniper's kit, an ace's, an elite wingman's).
   - `KIT_SCALE.lance` 0.375 → 0.125, so 360 × 0.125 = 45 at level 1 and 660 × 0.125 = 82.5 at level 5: the old
     120 × 0.375 and 220 × 0.375, at every level since both scale linearly.
   - The recharge can't follow by a share (10/8 at level 1 is not 6/5 at level 5), so a kit keeps its own lance
     recharge, `KIT_RECHARGE.lance`: the old 10 s at level 1 to 6 s at level 5.
   - A kit's `overchargeTime` is 0, so its shot is always the minimum one. A wingman lets go the moment it is charged,
     and a sniper's lance fires on its snipe act without the charge path at all.
6. **The full-overcharge cue** is a sim event, `overcharged`, emitted once per hold the step the player's lance
   reaches full. The game plays a tick on it; the HUD flashes its readout while the charge stays full.
7. **The HUD readout.** The inner charge ring fills to `chargeTime` as before. A second, outer band fills over
   `overchargeTime`, and flashes once it is full. `chargeState(secondary)` is the pure state behind both.
8. **The charge whine** rises to its old top as the lance charges, then keeps climbing through the overcharge band
   (`setCharge` takes 0 to 2), so the sound says the shot is still growing.
9. **The Loadout tab** shows the overcharged (full) damage and the overcharge time beside the minimum shot.

## Other lance consumers (checked, unchanged)

- `world.js` `fireSnipe`: a sniper fires its kit lance's stats on its act (still 45 / 63.75 / 82.5 × difficulty).
- `world.js` `stepWingKits`: an elite wingman's lance charges via `stepSecondary` and lets go when charged.
- `world.js` `stepEnemyKits`: act items (the sniper's lance) only recharge there.
- `ai.js` `act: 'lance'` is a beam tower's burn, not the item.
- `progress.js` Long reach (`reach.lance`) and Hair trigger; `guns.js` NO_GUN's `reach.lance`.
- `gen/hardware.js`, `gen/shipplan.js`: the lance's look on a hull, untouched.
- `encounterfacts.js` tips that mention the lance: still true.
- Render `BEAM_LOOKS`: the enemy and wing beams take no overcharge.

## Built

- `arsenal.js`: the new numbers, `overcharge: 2`, `overchargeTime`, blurb and the `use` comment.
- `weapons.js`: the charge runs on past `chargeTime` to `chargeTime + overchargeTime`; the release carries `over`;
  `overcharge(s)` and `lanceDamage(st, over)`; Hair trigger scales `overchargeTime`.
- `kits.js`: `KIT_SCALE.lance` 0.125, `KIT_RECHARGE` (through `arsenal.js` `atLevel`, the one level rule `statsFor`
  uses too), a kit's `overchargeTime` 0.
- Full overcharge is decided by the charge reaching its cap, not by the division: `(c + o) − c` need not come back to
  exactly `o` (1.2 s and 1.6 s give 0.9999999999999999), which would lose the tick, the flash and the full shot.
- `world.js`: the player's lance deals `lanceDamage`, its beam event carries `over`, and `overcharged` is emitted.
- `hud.js` `chargeState` and the outer overcharge band with its flash; `audio.js` `overcharged()` tick and the
  whine over the whole hold; `ordnance.js` the beam's glow and core thicken and brighten with `over`;
  `loadout.js` shows the full shot and the overcharge time.
