# The dock redesign: a Shop for your side, a Loadout that answers, Encounters by who you fight

The owner's report (2026-12-06): the dock is crowded, the Shop worst of all; flying for the Compact you should see the
Compact's things, not every side's. The Loadout's blueprint works and stays, but needs easier use. Mock-up, approved
by the owner: `docs/mockups/dock-redesign.html` (open it in a browser; its tabs, rail, rows, pins and tiles click).

## What was wrong (measured at 1280×800 on main c2f8e61)

- **Shop:** one scroll 5,488 px tall in a 641 px pane (about eight and a half screens). It opens on three tall side
  cards, each with its whole ten-rank ladder, then every side's gear and abilities (the Hegemony's while you fly for the
  Compact), then ships, upgrades, every item kind, consumables and slots, all as cards of one weight: name and price
  button crowded on one line, a full blurb, effect and matchup lines, three across.
- **Loadout:** a slot picked on the blueprint lists its choices under the consumables, below the fold: a click seems to
  do nothing until you scroll.
- **Encounters:** ten page buttons in a wrapped cloud, of one weight, your own side's page first though you never fight it.

## The design

### The header: your side

The dock's head carries your side on every tab: its swatches, its name, your title and standing toward the next rank.
Between runs a **Switch side** button opens a dialog over the dock with the side cards (how each fights, its refit,
your standing, what a switch does to the war, Fly for). Unaligned, the head says to choose a side and the button opens
the same dialog. Mid-run the badge shows and the button does not (you switch between runs).

### Shop (PR 1)

- **A rail of categories, one shown at a time:** Your side (its gear and abilities, under a compact rank track:
  every rank a dot, the ones earned filled, the next named with what it unlocks), Ships, Upgrades (the viewed ship's
  tracks and slots), Weapons (primaries, secondaries), Shields and modules, Consumables. Each with how many it lists.
  Unaligned, Your side is absent (the head offers the choice).
- **Only your side's gear.** Other sides' gear and abilities are not listed; switching side is the way to them.
- **Rows, not cards:** a row an item, its name and a one-line summary, its level as pips, its price or state on its
  button. Choosing a row shows it in the pane.
- **The pane:** the ship turning as now, then the chosen row's detail: name, level, what it does, its effect and
  matchup, the button that buys it. On Ships and Upgrades the ship's sheet and mastery stay under it, and an upgrade
  row lights the sheet as a track card does now.

### Loadout (PR 2)

The blueprint and its pins stay. A pin chosen shows that slot's choices in a column beside the blueprint, not under
it: each owned item that fits, the fitted one marked, with what fitting it would change; the sheet's bars over the
blueprint preview a choice under the pointer or focus. A link to the Shop's category for the slot. The consumables row
stays under the blueprint.

### Encounters (PR 3)

The page bar becomes the same rail, grouped: **You fight** (the sides you meet, rivals first), **Pilots** (the
rival's), **Big game** (bosses, capital ships, satellites, ground), **Your side** (last). The tiles and the pane are
as they are.

## Not changed

The War tab; what anything costs, unlocks or does; the bay's panel aboard your capital.
