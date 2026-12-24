# The flight HUD, redrawn

The owner, 2026-12-23: "Can we also redesign the overall HUD during flight? The right hand corner feels confusing to see and use."

**Status: the owner picked C, 2026-12-23:** "For the HUD, let's try Option C. Keep the other design screenshots on the design doc, in case we revisit it." A and B are kept, with their pictures, under "Not chosen" at the end. Part 1 holds for any of the three; only part 2 is C's own, so going back to A or B replaces part 2 and the first build step. All three steps are built (see "Built").
Pictures: `docs/mockups/flight-hud/pictures/` (`sheet-today`, `sheet-a`, `sheet-b`, `sheet-c`, and C at other sizes and sides).

## What is wrong today

Seen in captures of the running game (`npm run shot -- flight-hud --gpu --fonts`):

- **The corner runs off the screen.** With three modules and a side ability (the Tender can carry both) the row of modules is wider than its 250 px box. The side ability and every count of what is left are pushed past the right edge.
- **Nothing stands on a backing.** Over a sun the corner and the score disappear.
- **It never says how to fire.** 1 to 4 only *select* a secondary; the right mouse button fires it. The screen shows the keys and not the button.
- **The states look alike.** Ready, empty and cooling differ mostly by tint, and a number like `3.2` can mean "running" or "wait".
- **What you need together is far apart.** Hull is bottom left, weapons bottom right, the fight in the middle.
- **Arrows are drawn over the panels.**

## The three layouts

| | Idea | For | Against |
|---|---|---|---|
| A, solid corners | Everything stays put, but grouped, bigger and backed | Nothing to relearn; the clearest list of weapons | Two looks: hull and weapons are in opposite corners |
| B, round the sight | Health on an arc left of the sight, weapons right of it | Least eye movement | Covers what you shoot at; icons only, no room for names; the owner has asked to keep the centre clear |
| **C, one deck** | Health and all you can use in one strip under your ship | One look answers "am I dying" and "what can I fire"; the centre and the bottom right are clear | The widest single panel |

**The reading test.** Three fresh readers (Sonnet), not told which layout was new, saw two busy screens of each and were asked five things a screen: the missile's key, how many are left, which abilities are ready or running, how much hull, what threatens you.

| | Right, of 30 | Extra question: what the right button fires, of 6 |
|---|---|---|
| Today | 18 | 0 |
| A | 30 | 6 |
| B | 30 | 5 |
| C | 30 | 6 |

Today's misses were the count and the abilities, on every reading. So the test rules out today's HUD and **does not separate A, B and C**. Asked which was fastest, two readers said C and one said A.

Its limits: the readers looked at stills with no time limit; today's two screens shared one kit while the others changed on every screen; two readers saw it before the first small fixes (mouse mark moved, `ON` added, new flak icon); nobody was shown the last ones (`×0` on an empty weapon, a low shield no longer red).

# Part 1: what holds for any layout

## One look for everything you can use

A tile (A and C) or a chip (B) holds the key, an icon, and how many are left. Tiles add one short word. Counts always carry `×` and times always carry `s`, so they cannot be confused.

| State | Key | Middle | Ground |
|---|---|---|---|
| Ready | solid light cap | the icon | plain dark, thin outline |
| Not ready | hollow cap | seconds, `4s` | hatched, a level rising along the foot; weapons say `×0` |
| Running | solid cap | seconds left | filled light blue, draining, and the word `ON` |
| Used up (consumable) | none | `×0` | hatched |

- **The mouse mark.** The weapon the right button fires has a white frame and a small mouse with its right button filled, ready or not.
- **Keys** come from the player's own bindings. A long name shortens to four letters in its cap. `F` stands on the chosen consumable; `R ›` shows when there is more than one kind.
- **Secondaries get icons**; today they have none. The mock-up draws seven (`docs/mockups/flight-hud/hud.js`): seeker, penetrator, swarm, lance, flak, mines, EMP. The siege mortar and the spore pod still need one.
- **Shield and hull** are thick bars with large numbers and a notch at a third, where they turn low (today a quarter). Low is a `!` and an outline as well as a colour. Red is kept for the hull and for what is flying at you; a low shield is common and stays blue.
- **Backing:** every group stands on `rgba(5, 10, 18, 0.86)`. **Colour:** no new ones; white and grey carry the states.
- **Edge arrows** step inward off any panel they would cross; labels move over or under it.

## Sizes

Everything is in `em` from one size on the HUD's root: `clamp(12.5px, 1.4325vh, 20px)`.

| Window | 1 em | Tile | Count | Key | Word on a tile | Kit on a roster card |
|---|---|---|---|---|---|---|
| 2560×1440 | 20 px | 98 × 114 | 22 px | 18 px | 15 px | 14 px |
| 1728×1117 | 16 px | 78 × 91 | 18 px | 15 px | 12 px | 11.5 px |
| 1280×720 | 12.5 px | 61 × 71 | 14 px | 11.5 px | 9.4 px | 9 px |

At 720 high the words on tiles and cards are small. The icon, key, count and seconds carry a tile without its word.

## Everything that is not your kit or your health

| Element | What happens | Why |
|---|---|---|
| `LOCK`, `MISSILE`, `MINE`, tractor lock, leeches, launch, a refusal | Kept under the sight; `LOCK` outlined, what is in flight filled red | The one thing that may stand near the centre |
| `BROADSIDE` (coming) | Same row, same style | |
| Cloak tint, damage flashes, scan ring, static | Kept | |
| Goal, sector and raid steps | Kept top left, on a backing, larger; the current step is marked `›` as well as coloured | |
| Twist, enemy calls, docking bay lines | Kept under the goal, shown only when they say something | |
| Sector's seed | Moved to the pause screen | Never needed in flight |
| Both capitals' bars; a boss's bar with its tags, notes, marks and fuse; a duel's pilots | Kept top centre, on a backing, one of the three at a time as now | |
| Battle repairs' line (coming) | Under the bar, in place of `BROADSIDE` while repairs run | |
| Score and combo | Merged into one line, smaller | Nice to know, not needed to live |
| Low flight | Kept, beside the score, only while it counts | |
| FPS | Shown only with the frame probe (P) | Settled below |
| Enemy roster | Kept top right, moved up under the score; kit, name and health all stay | The owner asked for all three |
| Wing's roster, Bloom's brood | Kept bottom left over the radar, same card | |
| Radar and its key | Kept, on a backing | |
| News and radio | Kept bottom left over the rosters, each line on a backing | |
| Centre card | Kept as the messages spec sets it, on a backing | |
| Brackets, names, lead, target line | Kept; the smallest words go from 9 to 11 px, outlined | |

## Keeping it cheap

The HUD's redraws have cost heat before.

- Keep today's rule: text, attributes and hidden flags are written only when they change (`write.js`), and rows are rebuilt only when the kit changes.
- Seconds are whole, so a cooling tile writes once a second, not ten times. Tenths only under one second.
- Levels and drains move by `transform: scaleX`, never by width or gradient. Hatching is a fixed background.
- No `backdrop-filter`, no blur, no shadow that animates.
- The panels' boxes are measured when the layout or window changes, never per frame.
- **Gate:** `npm run heat` for a quiet flight and a fleet battle, before and after: no higher than today beyond the difference between two runs of the same build.

## Reading it with any eyes

- Contrast, worked out over pure white behind the backing (the worst case): light text 11.9:1, grey words 6.6:1, hull 7.8:1, shield 6.2:1, the low hull's red 5.6:1; grey on a hatched tile 5.1:1.
- Every state differs by shape: solid or hollow key, icon or seconds, plain or hatched, `ON`, `!`.
- With reduced motion nothing pulses; levels still move.
- The one line read out to a screen reader stays as it is.

# Part 2: C, one deck

## Where things stand

Centred, 1.5 em from the bottom, and only as wide as the kit (36 em at least).

- **Top row:** shield, then hull, side by side. Boost is a thin bar under both.
- **Bottom row,** in keyboard order: `1 2 3 4`, a gap, `Q E C X`, a gap, the consumables in two small rows.
- **Beside the aim ring** a short stack of ticks shows the selected weapon's shots, so you need not look down to count. It stands outside the lance's charge ring.

| Your kit and health | On the deck |
|---|---|
| Secondaries (up to four), modules (up to three), side ability | Tiles |
| Consumables, up to four kinds | Small tiles at the right end |
| Shield, hull, boost | The top row |
| Acid on the hull | `ACID` in place of the word `HULL` while it eats |
| Nightjar's dark gauge; the beam carbine's warmth | A thin bar under boost, only with that ship or gun |
| Shepherd's pack, Ironclad's flanks | A row of pips on the deck's top edge, that ship only |
| Grafter's three gun marks (coming) | Top right of the `X` tile |
| Notes about your kit | One line over the deck, left |

## What else wants the bottom centre

| What | Today | With C |
|---|---|---|
| Boss bar, capitals' bars | Top centre | No clash: they stay at the top |
| Centre card (wave, arrival) | 15% down from the top | No clash |
| News and radio | Bottom left, over the radar | Would clash at 1280×720 with no wing out: the log then sits lower and a long line reaches the deck. So its lines wrap at 21 em, which ends left of the fullest deck at all three sizes (the pictures show them unwrapped) |
| Notes about your kit | Over the consumables, bottom right | Move to the line over the deck; two at most, the newest lowest. They may cover the tail of the ship at 720 high |
| The mouse lock notice (`CLICK TO LOCK THE MOUSE`) | Bottom centre, 96 px up: it would land **on** the deck | Moves to the same line over the deck, centred. While it shows, kit notes wait |
| The cursor hint (`BRING THE CURSOR INTO THE RING TO STEER`) | Just under the sight | No clash: it stays there |
| A brake hint | The game has none today | If one is added it uses the line over the deck, after the lock notice and before kit notes |
| Edge arrows | The bottom edge | Stop above the deck |

So the bottom centre has one shared line, and only one kind of thing on it at a time: lock notice, then any control hint, then kit notes.

## At each window size

| Window | Deck with the fullest kit | Room at its left and right |
|---|---|---|
| 2560×1440 | 1142 × 196 | 709 px |
| 1728×1117 | 911 × 157 | 409 px |
| 1280×720 | 712 × 123 | 284 px |

- **At 1280×720 with the fullest kit it fits.** The deck runs from x 284 to 996 and starts at y 578. The radar and its key end at x 219. Your ship's hull ends about 35 px above the deck, and the shared line sits in that gap.
- The fullest kit in the pictures (four secondaries, three modules, an ability, four consumables) is more than any ship carries today.
- Under 1500 px wide, the goal stands below a battle's bars, as today.
- Under 1100 px wide, tiles drop their words and the radar drops its key. Not drawn yet; to be checked in the build.

## What is deleted

In `src/ui/hud.js` and `src/index.template.html`, with their CSS: the `bay` with its secondaries rows, charge diamonds, module dials and supply dials; the gauges block at bottom left; the score's own combo row; the fixed panel estimates in `markKeepOuts`, replaced by the measured boxes.

## Tests

- **Fits,** in a real browser as `tests/capitalraidlayout.test.js` does, at the three sizes with the fullest kit: every tile inside the window, no two panels overlap, with a wing out and without, with the longest radio line; the shared line clear of the deck.
- **States:** each tile state from a kit in that state; seconds end in `s`, counts start with `×`; the mouse is on the selected weapon only, and moves with it.
- **Every secondary, module, ability and consumable has an icon and a short word** (fails when a new one is added without).
- **The shared line** shows one kind at a time, in the order above.
- **Cheap:** a cooling tile writes at most once a second; a still kit writes nothing.
- **Marks:** no arrow or label lands on a measured panel.
- To change: `hud`, `battlehud`, `consumablehud`, `bloomgroundhud`, `baylayout`, `capitalraidlayout`, `capitalraidmarks`, `warrosters`.

## Build plan

1. **The deck.** Tiles, icons, health, the mouse mark, ticks at the sight, ship-only gauges and pips, the shared line. Deletes the bay and the gauges. This alone answers the owner's complaint.
2. **Arrows, labels and warnings.** Measured panel boxes in place of the estimates; warnings under the sight; the smallest words.
3. **Top and left.** Backings and sizes for the goal, bars, score, rosters, radar, log and card; FPS and the seed move.

Each is its own reviewed PR with a heat run and a `flight-hud` sheet before and after. Steps 2 and 3 are the same for A and B. Together they are a minor version: players will notice.

## Settled with the owner

1. **The layout:** C.
2. **The FPS counter** is hidden unless the frame probe (P) is on. Told to the owner with the pick; no objection.
3. **Controls stay:** 1 to 4 select, the right mouse button fires; the mouse mark now says so. Told in the same way.

## Not chosen, kept in case we revisit it

A, solid corners: everything stays where it is, grouped, bigger and on a dark backing.

![Layout A, solid corners](../../mockups/flight-hud/pictures/sheet-a.jpg)

B, round the sight: health left of the sight, weapons right of it.

![Layout B, round the sight](../../mockups/flight-hud/pictures/sheet-b.jpg)

For comparison, the HUD before the redesign:

![The HUD before the redesign](../../mockups/flight-hud/pictures/sheet-today.jpg)

## Built

### Step 1, the deck (`hud-deck`)

The deck as drawn: `src/ui/deck.js` (DOM) over `src/ui/deckmodel.js` (pure), `tests/deck.test.js` and
`tests/decklayout.test.js` (Chrome, three sizes, fullest kit). The bay and the gauges are gone. Rulings made in the build:

- The frame counter is hidden unless the probe is on, though the plan had it in step 3.
- The score's combo row, the top-centre battle lines (the repair line among them) and the warnings are left for steps
  2 and 3.
- Only the deck's box is measured so far: it replaces the bay's estimate and edge arrows stop above it. The other
  estimates are step 2's.
- The radar, roster cards and comms moved into one column at the bottom left, so nothing shares the deck's corner.
- At most two kit notes show over the deck (three before), and their clocks wait while the lock notice has the line.
- A cooling tile's level steps with the seconds it shows, so it is written once a second.
- Words on the tiles are in `TILE_WORDS`; the siege mortar and spore pod got icons of their own.
- Consumables' small tiles carry no word, as in the chosen picture: the icon, key and count.
- Aboard, the deck keeps to your health and stands between the comms and the bay panel, which covered the hull's
  number; one bar under another in a window under 1150 px wide.
- A number pad key shows as N and what it says (`N1`), so four of them stay apart.
- The lock notice no longer fades out: your kit's notes take its line at once.
- Not measured: heat (the machine was busy); `npm run gpuframe` was run in its place.

### Step 2, arrows, labels and warnings (`hud-warnings`)

`src/ui/panels.js` holds the panels' boxes and the rules for keeping off them; `tests/hudpanels.test.js` (pure) and
`tests/hudpanelslayout.test.js` (Chrome: the real HUD over a real fleet battle, 36 ways to look, seven window sizes, and no
measuring over forty steady frames). `npm run shot -- hud-warnings` for pictures. Rulings made in the build:

- **Measuring.** One `ResizeObserver` watches the window and every panel. The browser calls it after its own layout, so
  a box is read without making it lay anything out, and the next frame's arrows go by it. A line that a counting number
  widens by up to 4 px is not measured again. The deck's own measuring moved here; `markKeepOuts` and its estimates are gone.
- **An arrow** comes in along its own line from the centre to 20 px off the panel, so it still points the right way. Where
  that would bring it within 90 px of the centre (a short window, with the warnings, the kit notes and the deck one over
  another), it stands on the nearest line to its own that has room. The raid's arrows use the same rule, then stand
  apart as before.
- **A label** goes over or under a panel, whichever is nearer, up to 48 px. Farther than that its mark is behind the panel
  too, and the label is left off. An edge arrow's label always shows. The warnings count as a panel. The lines
  under one ship keep off one another as well, and your target's own line may move up to 90 px, since the warnings stand
  where your target is. The steer hint goes under the warnings while they are up; it is no panel itself.
- **Warnings** are one row in the order `LOCK`, missile or mine, `BROADSIDE`; what holds you (a tractor, a leech) takes a
  line of its own, the timed notes the one under. `BROADSIDE` is filled, as in flight at you. They no longer blink, but for a
  missile's last second, which has a white edge as well; that blink is half as fast as it was.
- **Words** over the scene are 11 px at least, bold and outlined, by one rule. The blue and red ones wear the lifted
  shades of the chosen picture (the comms' names had that blue already). A docking or bombing ship's word now hides where
  a nearer ship's name covers it; its mark stays.
- **With reduced motion** no mark, blip or warning blinks. The bars at the top still do, until step 3.
- **The comms and the deck:** where the fullest deck (57 em) would reach under the left column, which is any window under
  102 em wide, everything over the radar stands above the deck's line, whatever kit you carry. The radar's key goes where
  that deck would cover it, in place of the fixed 1100 px.
- The smallest words in the panels themselves (the cards' chips, the radar's key) are step 3's, with their panels.
- Not measured: heat (the machine was busy).

### Step 3, top and left (`hud-top`)

One grid across the top of the screen (`.top` in `src/index.template.html`): the goal, the bars, the score with the enemy's
cards under it. `tests/hudtoplayout.test.js` (Chrome: the real HUD with the longest words, four kinds of fight, seven window
sizes). `npm run shot -- hud-top` for pictures. Rulings made in the build:

- **The goal** is one panel: the sector, what to do, a raid's steps with `›` at the current one. An empty line takes no room.
- **The cards** are one card for both rosters, no longer mirrored: name and rank, the bars the card's width, then the kit as
  short words and icons without boxes. A name too long for its rank beside it has it on the next line; none is cut. While a ship says what it is doing, that stands in its rank's place.
- **The score** is one line, the combo before it over the bar that drains; no combo shows at ×1.
- **`LOW FLIGHT` stands beside the score,** not under it: there it would push the enemy's cards down as it comes and goes.
- **The score is not shown** where the sound button has its corner: aboard your capital, in a jump, on the other screens.
- **Bars:** a capital's state is one short thing: its hull's percent, `CRIPPLED`, `CORE 12s` or `BREAKING UP` (it was
  `CRIPPLED · 45%`, `CORE EXPOSED · 12s`), so a carrier's name fits beside it. The repair's line takes `BROADSIDE`'s place.
- **The centre card's** heading is 19 to 30 px by the window (it was 30 in all), and the card stands between the two columns, so the comms stand beside it in every window but
  the narrowest.
  It is a row of the grid: 15% down, or lower where a tall goal or a battle's bars need the room.
- **The distress call** is in the comms alone (`DISTRESS CALL · PROTECT THE FREIGHTER`): it was said there and at the centre.
- **The seed** is on the pause screen, under its first line.
- **A window too narrow for the fullest deck beside the radar** (under 78.5 em wide: 1200×1600, or less than 980 px at any
  height) has the whole left column over the deck. At 960×600 three wing cards then reach the goal; see the backlog.
- **With reduced motion** the bars at the top and the ion storm hold still too: nothing in the HUD moves by itself.
- Not measured: heat (the machine was shared), the gate above for all three steps.
