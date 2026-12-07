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

## Built

All three in one PR (they share the dock's drawing and styles), each its own commit.

- **The side moved to the foot, not the head (my ruling).** The game's sound button floats at the window's top right,
  over the dock's head, and covered Switch side there. In the foot it takes the place of the Rank readout, which said
  the same title: swatches, side, title, standing toward the next rank, and Switch side between runs. The dialog closes
  on Esc without closing the dock.
- **Shop:** `hangar.js shopCategories`, `sideBadge`, `rankTrack`, `switchCards` over the existing card builders
  (`hangarSections` kept: it is what each category draws from). Your side's category is absent unaligned and for a side
  with no gear yet (the Bloom, until its gear PR). Rows: the chooser (name and the card's effect or blurb), the level as
  pips only for an owned item (a locked one's button says why), the buy button. The pane tells the row chosen; the ship
  sheet and mastery show only on Ships and Upgrades. Choosing a ship row views it, as its name did.
- **The rank track (my ruling):** the side cards' ladder showed every rank's perks; the track keeps that, a dot a
  button whose rank (perks, a waiting one said to be coming, unlocks) the pane tells.
- **Loadout:** two columns; the side column is sticky. Each choice shows its numbers from `loadout.js row` (now
  exported), as its description (`aria-describedby`), its name short. No better or worse colouring: for many numbers
  lower is better (cooldowns, lock times), and a colour that guessed wrong would mislead. "Get more in the Shop" opens
  the Shop on the category for the slot (between runs only, and only where the category exists).
- **Dropped (my ruling): the sheet previewing a choice.** The sheet's bars are the ship's (its tracks and refit), not
  an item's: no choice moves them but a module's perks, so a preview would show nothing for nearly every pick. The
  choices' own numbers, side by side, are the comparison.
- **Encounters:** `dockmodel.js encounterRail`; the page buttons keep their class, data and focus behaviour.
- **Narrow window (820 and under):** the rails become horizontal strips; the Shop's pane keeps the ship alone and the
  detail hides (the rows carry their buttons); the Loadout's columns stack.
- **Removed:** the side cards' ladder in the Shop, `dockmodel.js titleLine`, the ship name's own view button, the old
  page bar's styles.
- **The review's fixes:** the Ships row told is always the ship viewed (it drifted after a reopen, a purchase or Fly
  this); a row's chooser carries `pick`, not `key`, and the pane's buy button `at: 'detail'`, so focus stays on the
  button pressed after a purchase; Encounters opens on the first page you have met in the rail's order (it opened on
  your own side's); choosing a side puts the focus on Switch side, and the Shop link on the category it opened; the
  dialog makes the dock behind it inert and keeps Tab inside it; a rank dot's hover keeps its look; on a narrow window
  the pane keeps the ship and the row told (a rank's perks were out of reach); the flown ship's Flying reads as a state;
  pips only for an owned item; the dialog's side names undimmed; `shopCategories` once a redraw; dead styles removed.

