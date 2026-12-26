# The war map: flat, calm, read in two seconds

Designed 2026-12-25. It redraws the front map of `2026-11-26-war-campaign-design.md` §4 on the warp screen and in the hangar's War tab.
Pictures: `docs/mockups/war-map/` (`sheet.jpg` everything, `sizes.jpg` the screens, both line
ends and the other sides, `hegemony.jpg` a Hegemony pilot's map, `sketches.jpg` the earlier sketches). *(Owner)* said by the owner; *(Ruling)* settled here.

*(Owner)* Of the first drawing: "way too detailed", "Too realistic maybe". Of this one: "I like A1". Of its first ruling, that
yours is always on the left and blue: "I don't want my side to always be left and blue on the map. If we go for the other side, it
should be the other way around. It should still be the color of the side. And yes trail show last 3 sector."

## 1. What must not change

The choices, the odds, the war's rules, the keys (1 to 4), the strip's facts (`cardLines`) and what is in colour, the caption,
the shop, the screen-reader sentence (`mapSummary`), one click to choose, a touch's first tap reading and its second choosing.
No new button. Nothing new is saved, so old saves load as before. The map is drawn when shown and when its size changes; nothing
on it moves.

## 2. The ground

- **The map is a place, the same for every pilot** *(Owner)*. The Compact's ground is on the left and blue, the Hegemony's on the
  right and bronze, their homes where they are: the Compact's a banded world, the Hegemony's a ringed one. A Hegemony pilot's
  home, ground and ship are on the right, and they look and attack to the left. A Bloom pilot and one of no side see the same two
  grounds in the same two colours. The grounds are flat, a shade lighter along the line; the line is one white curve. Only the
  map is so: the HUD's own friend and foe colours in flight stay.
- **The line stands where it stands in the galaxy** (`lineOn`): a gain for the Hegemony moves it left. The figure in the words by
  the map (the warp screen's caption, the War tab's "line +18 of 100") stays from the pilot's own point of view, as it reads
  today, a plus being your gain; for a Bloom pilot and one of no side, the Compact's.
- **Open space** is a dark strip along the top, **the Bloom** green ground along the foot. A Bloom pilot's ground is deeper,
  with YOUR HIVE on it. A choice on either makes its edge swell softly under it, never a box.
- The line moves 0.18 of the width either way of the middle on a map 900 wide and more, down to 0.08 at 340 (`middle`), so that
  the smaller ground still holds its choices at either end.
- **Room for the home planet.** The owner wants a home planet later, on neither side, that can be picked between any two
  sectors. The open-space strip can hold that one fixed, named place beside the route's choices, five things to pick in all.
  Build nothing for it.

## 3. The symbols

`symbolOf(card, side)` gives a kind, a second line and a picture. The first of these that holds decides the kind:

| Kind | When | Picture | Second line |
|---|---|---|---|
| Fleet battle | `battle` | both capitals, bow to bow | the rival's capital |
| Raid (Incursion for the Hive-ark) | `capital` | the capital | its name |
| Duel | `mix.duel` | the two wings, as many as fly | 3 against 3 |
| Escort, Defend, Intercept | the objective | three freighters, your station, the courier | Three freighters, Your station, Courier |
| Attack | squadron, attack | your wing breaking over a piece of the front line | as a sector's |
| Defence | squadron, defence | your wing abreast before a world of your side's | as a sector's |
| Incursion | the Bloom's space | as a sector's | as a sector's |
| Landing | a planet | as a sector's | as a sector's |
| Boss | a boss | as a sector's | as a sector's |
| Border | border space | both sides' raiders, facing | the environment |
| Raiders | what is left | the holder's raiders | the environment |

A sector's picture is its world (seven flat discs, one mark each) with its boss before it, or its holder's raiders (the Bloom's
are creatures). Its second line is the world, the boss, both ("Desert · Dreadnought"), or the environment. So no kind hides a
boss. **A ship has its own side's two tones, whoever looks at it** *(Owner)*: the Compact's blue, the Hegemony's bronze, the
Bloom's green, the rogues' yellow; the Leviathan, the Ovarch and the Hive-ark are always green, and "You" is white. So a
Hegemony pilot's wing, freighters, station and capital are bronze and their enemies blue. The Compact's ships fly to the right
and the Hegemony's to the left, as their grounds lie: a Hegemony pilot's pictures are the Compact pilot's turned about.

**Ships are traced, never drawn by hand.** `scripts/mapshapes.mjs` (its page: `scripts/mapshapes-page.js`) stands the game's own models in headless Chrome and writes
`src/ui/mapshapes.js`: a body and a light tone, 1 to 4 KB each, 72 KB in all. Every boss of `BOSS_DRAW` and capital of `RAIDED`
is taken by itself. Its table `BEST` says how each is best told:

| Ship | Seen from | Its light tone |
|---|---|---|
| Carrier | above | the deck, with four of its ships on it (added by `symbolOf`) |
| Dreadnought | above | its rows of great guns, trained abeam |
| Arsenal | the side, launch frames raised | the frames |
| Maelstrom | the front, arms open | the ball, the arms' ends |
| Ironmaw | above, jaw open | the jaw, the railgun |
| Prism | above | the lance, the mirrors |
| Hive-ark | above | its three old hulls |
| Storm Fort, Ghost, Leviathan (flown 11 s, so that it bends) | above | where the light falls |
| any other, a new one too | the side | where the light falls |

The Swarm is composed of its drone, 22 times. A new or redrawn capital (the Talon, the Axe, the Organ) needs the script run
again, and a line in `BEST` only if its side does not tell it.

## 4. Where things stand

`k` is the map's scale: 1 at 960 wide, 0.68 at the least. Lengths below are times `k`.

- **Six named places a front**, from the campaign's seed (`placesOf`): the front's own near the middle, the rest from `PLACES`.
  They stay put for the campaign and take the colour of the ground they are on, so they change hands as the line moves. A place
  gives way to a choice.
- **A choice stands on its own ground**: a battle or a border of the two sides on the line, a raid deep in its holder's, an
  incursion on the Bloom's, a border with the Bloom astride its edge. `spotsFor` tries every order on a 12 px grid and takes the
  cheapest: a step of a fifth of the width on from you, at first towards the rival's ground (to the left for a Hegemony pilot),
  bearing always to one hand (the run's seed says which), no sharp turn, not over your way or a home.
- **The zones** are named for the ground: `yours` (today's `behind`), `line` (`battle`), and `attack`, `rival`, `raid`, `open`,
  `bloom`, `border` as now. Three things differ from today's `zoneOf`, which PR 2 replaces with the mockup's (`map.js`): a Bloom
  pilot's own space is `bloom`; a border of the two navies is `line`; a raid on the near navy (a Bloom or unaligned pilot's) is
  `yours`. It needs the pilot's `side`, which `routeMapView` hands on. `whereWords` follows: such a border is "on the line", a
  Bloom pilot's own space "in your own ground"; all else says what it says today (it speaks of your line and across it, never of
  left and right). `zoneOf` stays in the pilot's own terms; which hand a zone lies on is a second fact (`leftOf` in `map.js`).
  The sentence, `mapSummary`, says "on the left" and "on the right" as the grounds now lie.
- **Least distances**, names included: 26 px between two choices, 13 px between a choice and you. Where that cannot be had,
  `choose` relaxes in this order: half of it; pictures at 0.8; closer still, and names a third over the line; pictures at 0.6;
  names further over; pictures at 0.4. If even that fails, two by two over the map: every choice can always be picked.
- **You stand in the middle half of the height.** From a sector outside it, your ship stands a tenth of the width on, at that
  half's edge.
- **Your way** *(Owner: "trail show last 3 sector")*: the last three dots before you, one a sector, and a line on to you; in a run's first warps, from your home (of
  no side: from open space). A dot in open space or the Bloom lies in the middle of its strip. The line stops 10 px short of a
  choice. A leg mostly under choices is left out, and the way always begins at a dot or a home, never from nowhere.
- **Rivals met**: a red diamond with their callsigns, over your ship for the sector you have just left, at its dot for an
  earlier one while that dot is shown, and not under a choice. `sightings` holds the sector's number on the way. The star of a
  sworn rival leaves the map (the hangar's tiles have it); one downed is in the screen-reader sentence, as now. Recovering
  pilots leave the map too: the War tab's tiles say it, and the sentence still does. The shift pending is no longer drawn; the
  caption has it.
- `main.js` keeps the way in memory beside `sightings`, as shares of the map (`markOf`: 0 or 1 down for the two strips), so it
  holds at any size.

Measured on 60 runs of 12 real route draws (by the mockup, before PR 2; `tests/tools/mapfit.mjs` now), for the four kinds of pilot, the
line at 0 and at 95 either way, no two choices over each other in any:

| Map | Full-size pictures, of 100 warps | A Compact pilot (line 0, +95, −95) | A Hegemony pilot | Smallest | Worst warp |
|---|---|---|---|---|---|
| 960 by 540 | 82 to 100 | 100, 87, 94 | 99, 82, 96 | 0.4 | 15 ms |
| 560 by 360 | 78 to 97 | 97, 78, 92 | 96, 78, 91 | 0.4 | 18 ms |
| 343 by 457 | 58 to 91 | 87, 63, 73 | 84, 58, 73 | 0.4 | 17 ms |

One warp in 25,920 fell to two by two (a Bloom pilot, 560 by 360, the line at −95). With a fifth thing in open space every case still fits, at 44 to 99 in 100, the worst
taking 88 ms here (118 ms in an earlier measure). A warp takes 1 to 2 ms on average. **PR 2 gives the search a cap, so that no
warp takes more than about 15 ms** *(the coordinating session)*. All three dots of the way do not always show: 1.9 to 2.8 of them on average, since
one under a choice is left out. PR 2 should raise that: the owner wants the last three.

## 5. The screens

- **Warp screen.** The map is 16:9, `min(960px, 100vw − 32px − 266px for the shop, (100vh − 232px) × 16 / 9)` wide, at least
  `min(560px, 100vw − 32px)`, 868 by 488 at 1280×720. One under 640 wide in a window over 600 px keeps 360 px of height, taller
  than 16:9 (the screen scrolls, as now). The shop goes below at 1100 px and under, as now, and its 266 px come back. At 600 px
  and under the map is upright, 3:4: 343 by 457 at 375 wide, the narrowest window looked at. The strip under it has the same
  lines in two columns (one at 600 and under), without their icons; the four kinds whose icon alone was in colour (`boss`,
  `attacker`, `wing`, `finale`) have it in their words. The map is opaque, so its `backdrop-filter` goes.
- **A choice is a real button** over its picture and name, in card order. It shows its key, kind and second line; pointed at or
  focused, its name has a cyan edge. Its accessible name begins with those words and goes on as now: `1 Fleet battle, Bastion:
  `, the card's lines, where it is.
- **War tab.** The same map without choices or way, `min(100%, 960px, 58vh × 960 / 430)` wide and 960:430, or 4:3 in a window of
  600 px and under: You beside your home, and where the line stood before the last run as a faint dashed line, in place of the
  line that slides.

## 6. The PRs, in order

**PR 1: the map, on the War tab.** Full tier; nothing of the sim.
- New: `scripts/mapshapes.mjs` and the page it runs (the mockup's `trace.mjs`, `trace.js`, moved); `src/ui/mapshapes.js`, written by
  it; `src/ui/mapplaces.js`, pure (`place.js`: `land`, `placesOf`, homes); `src/ui/warmap.js`, the drawing (`map.js`).
  `campaign.js` exports `PLACES`.
- `dock.js` draws the War tab with it and loses `warSlid`; `frontmap.js` loses its sliding line and `.front-was`, with their CSS
  and the "slides from where it stood" test of `tests/dockdom.test.js`. `warTabView` keeps `marks`: the sentence reads them (a
  test holds that a recovering pilot is in it). The warp screen keeps the old map until PR 2.
- `tests/warmap.test.js`: the same seed gives the same places, on the map, the front's own among them; every boss in
  `BOSS_DRAW`, capital in `RAIDED`, ship in `SHIP_IDS`, and the raiders, couriers and stations of each side have a shape (the
  message says to run the script). A shot scenario of the War tab, if there is none, for all three sides and at 375 wide.
- `docs/drawing.md`: whoever redraws a boss, a capital or a player ship runs the script. `CLAUDE.md`: the script under Commands.

**PR 2: the warp screen.** Full tier; nothing of the sim.
- New: `src/ui/mapsymbols.js` (`symbols.js`); `spotsFor`, `wayOver`, `markOf`, `shoreOf` into `mapplaces.js`; `choose` and the
  way into `warmap.js`. Text widths come in as a function, so that `node --test` places without a page.
- `route.js` builds its buttons from it, drops `ICONS`, and `onChoose` hands over the choice's mark with its card, by click or
  key. The `.route-icon` rules go, and the test of a squadron's lines in `tests/route.test.js` looks at the words' colour.
  `main.js` keeps the way (cleared in `launch()`; the first sector's mark from placing it alone). `sightings` holds the number
  of the sector instead of a spot.
- Deleted with their tests: `frontmap.js`, `mapSummary`'s `left` (always the Compact then), and `placeCards`, `spotOf`, `basis`,
  `sectorSpot`, `lineX`, `pendingLine`, `destinationTag` and the map's constants of `frontmapmodel.js`. That file keeps `zoneOf`
  (§4), `mapSides`, `whereWords`, `destinationLabel`, `routeKey`, `mapSummary`, `sightingsAfter`, `pilotMarks` (who, not where),
  `routeMapView`, `warTabView`.
- Kept, for `scripts/shot-scenarios.mjs` and `tests/tools/jumpframes.mjs`: `.route-dest`, `.route-detail`,
  `.route-line[data-kind]`, `data-incursion`.
- Tests: whatever `routeCards` deals over many seeds has a symbol whose words name its boss, world or capital; over 20 seeds,
  four sides (none too), the line at −100, 0 and 100, and 343 by 457, 560 by 360, 868 by 488 and 960 by 540, no two choices
  overlap, all are on the map, a land choice at full size is on its own side, and you stand in the middle half; the accessible
  name begins with the shown words. Keys, touch and focus stay as `tests/route.test.js` has them.
- Look: `route`, `incursion`, `ark-route`, `duel`, `nemesis` at 1280×720 and 375×812. `jumpframes.mjs`, and `npm run heat` on
  the warp screen, before and after.

Each writes `changes/<branch>.md` and `docs/verify/<slug>.md`. Together they make a minor version.

## 7. What could go wrong

- **A hitch as the map comes up.** Placing can pass 100 ms where the choices barely fit. PR 2 caps the search at about 15 ms by
  looking at fewer spots, never at fewer choices, and checks it with `jumpframes.mjs`.
- **Shapes fall behind the models.** The test knows that a shape is there, not that it is current.
- **The fonts are not in yet** when names are measured: draw again once, on `document.fonts.ready`.
- **The phone** is the tightest: some warps there go down to 0.6, a rare one to 0.4. Names stay at full size and never cover
  each other.
- **Colour alone** must not say whose ground it is: the homes' names and the accessible names say it too.

## Built

**PR 1, the War tab (branch `war-map-tab`).** `src/ui/warmap.js` draws it, `src/ui/mapplaces.js` says where things stand,
`src/ui/mapshapes.js` holds the traced ships, written by `scripts/mapshapes.mjs`. Look: `npm run shot -- warmap`, all four kinds of pilot.
Rulings made while building:

- The owner's change to §2 to §4 (above) went into the spec and the mockup first. The mockup draws from the game's own
  `mapplaces.js` and `mapshapes.js`; its copies are gone.
- "You" is the ship you fly, beside your home on the side of the rival's ground, its bow to it. A pilot of no side has no home,
  so is not on the War tab's map.
- A front's place whose name would touch the line, or the dashed one, steps aside on its own ground, and one
  that would meet a shore steps off it. One that would then lie over a home, you or another place is left out, the front's own
  last of all: at 960 by 430 four or more of the six show, at 343 by 257 three or more. On a very low map (a phone on its side) fewer do.
- The hive stands a little higher on a low map, so that its name is on it.
- `mapSummary` takes the side on the left as a word of its own (`left`), since the warp screen's old map still has yours there. PR 2 drops it.
- `mapTitle` moved to `warmap.js` now, not in PR 2: only the War tab has it. `lights` and `cracks`, marks of landings alone, wait for PR 2.
- The map no longer writes `LINE +18` beside the line: the words under it have the figure.

**PR 2, the warp screen (branch `war-map-warp`).** `mapsymbols.js` says what a choice looks like, `mapplaces.js` where it stands
and how your way runs (`spotsFor`, `dotsOf`, `legsOf`), `warmap.js` draws both, `route.js` lays its buttons over them. The old map
(`frontmap.js`, half of `frontmapmodel.js`, the icons) is gone, and so is the mockup's own code: its pictures stay, its measure is
`tests/tools/mapfit.mjs`. Look: `npm run shot -- route-map` (`route-map-none`), with 3, 4 and 5 choices. Rulings made while building:

- **The last three sectors always show.** A choice still keeps off them where it can; where it cannot, the dot steps aside to the
  nearest clear spot, on its own ground or strip if one is within a quarter of the width. A leg of the way bows gently out from under a choice
  or a home where that helps, and passes behind it where it does not (4 in 100 of its length is hidden).
  So no leg is ever left out (§4), and the way never starts from nowhere. Measured on 25,920 warps: all three in every one that has three (before: 1.9 to 2.8 of
  them on average); a dot is moved in one warp in ten at 960 wide with the line at the middle, in up to seven in ten on a phone. With a fifth choice: the same, every one.
- **The search is capped by a count of tries** (`TRIES`), never by the clock, and looks at a coarser grid once names go over the line. The same warp gives the
  same map on any machine. The worst of 25,920 warps takes 5 ms (17 before, 118 once), with a fifth choice 6.4 (`tests/mapplaceperf.test.js` holds 15); as many warps have their pictures at full size as before: 95, 92 and 77 in 100 on the three sizes.
- The strip along the top holds choices in open space alone, as §2 has it, and a fifth place there fits beside them all.
- A home's name goes over it where a choice stands under it; a home a choice covers is left out for that warp.
- The Swarm's picture has its true height, so its name no longer touches it.
- A duel of five to a side draws five. The sentence for a screen reader names both hands to a Bloom pilot and one of no side too.
- `onChoose` hands over the whole way, the choice's own place at its end, so that `main.js` keeps one list. As the first sector is left, the map places that one itself.
- A sector flown again by a jump trap or by a debug key is one dot, as the way holds one place a choice.
- `warpToRoute(more)` takes cards to add, for the five-choice shots alone.
- The map in the strip's place has no key number: the name whose card is read keeps its cyan edge, on a touch too.
