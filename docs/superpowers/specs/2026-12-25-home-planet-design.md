# The home planet: Cairn, a base of your own

Designed 2026-12-25. Docs only: nothing is built. *(Owner)* said or agreed to by the owner; *(Ruling)* settled here, open to the
owner. The look is chosen *(Owner)*: **carved into the rock**, look 2 of the `home-look` branch; §11 names what must be drawn. In
code it is the **base**; the player reads **Cairn**, kept in one constant (`BASE_NAME` in `sim/base.js`), never written out.
`run.home`, `sim.home`, `homeGround` and `homeOf` already mean your capital, a Bloom pilot's ground and what a wing guards.

The trade port, the outposts on four hills round it and the life of the city are designed beside this, with PRs of their own:
`2026-12-26-cairn-port-outposts-life-design.md`.

*(Owner)* "a home planet ... not on a side ... TONS of upgrades ... defense units (against air and ground), repair units, housing,
walls around the city, ships that defense for us ... dropper ships from the enemy, dropping off ground attack units ... sometimes
compact will attack us out of vengeance ... During a run, we can go to it anytime to spend our credits ... make sure we have
things we can reuse, or repurpose to reuse." And later: "more buildings that can prop up after purchased ... the city gradually
repairs itself overtime (and this is something that's bought and upgraded too)."

## 0. The whole of it

A settlement of white terraces carved into the rock of a high plateau in open space, yours whoever you fly for. Every run
takes off from it. You spend credits there between runs and between sectors. Hurt a navy badly and it may come for the base: go
and fight for it, or let it fight alone. If its command tower falls while you fight there, the run is over and everything must be
rebuilt.

**What it stands on:**

| Piece | Reused as it is | Made general | New |
|---|---|---|---|
| Ground | `sim/world.js` surface leg, `render/surface.js`, passage through the clouds (`leaveLeg`, `main.js` `passage`) | `gen/terrain.js` `planSurface`, `createTerrain`: a fixed plan beside the drawn biomes (never in `BIOMES`, which is drawn from) | `gen/baseplan.js` |
| Ground guns | roles, looks and warnings: `ai.js`, `groundguns.js`, `groundcrew.js`, `gen/shipkit/ground.js` | whose they are: `spawnGround` stands a gun for the sector's `raiders`, `friendly` or not (a spitter is yours only as the Bloom's), so the side is handed in, for all four kinds of pilot, a pilot of no side too. Whom they shoot: `preyOf`/`markFor` look for you and your wing, and only `flak` takes a `quarry` on your side | field gun; siege gun shells |
| Domes | `domes.js` strain, break, return | today `domeStop` stops your fire alone and every ship is pushed out: a dome of yours lets you and yours through | stopping enemy bolts, shells, beams and blasts |
| Repair rig | its drive, its five repairs | `mendable` takes only a structure standing on open ground: yours mends guns on the wall from its foot, carriers at rest, wall and buildings, and from the yard the tower (§13, PR 6) | |
| Dropships | the ship (`dropshipDesign`), `landingWaves`, the dropship's own guns | `landingforce.js` `send`, `glideAt`, `land` move to `sim/dropships.js`; what is set down is handed in | squads of vehicles |
| Vehicles | `groundcrew.js` `stepDrive` (drives, leans, turns), hulls as targets (`grounded`) | its speed, now one constant (`DRIVE`) | three vehicles and what they go for |
| What must stand | `defend.js` station: hull, shield, growth, `QUARRY_STATION`, its bar on the HUD | more than one of them, beside `sim.station`, which stays empty: `homeOf` would tie your wing to it | tower, buildings, wall |
| Docking | `landing.js` box maths (`mouthCrossing`, `straightIn`, `deckPose`, `glideAlong`), `repairAboard` | the host: `holdsAboard`, `takesIn`, `approachOf` and the world's `stepLanding` expect a capital in `sim.capitals` | the strip |
| Broken, fixed, improved | the pattern of `capitalstate.js` (pure functions on the save, merge, prices) | | `sim/base.js` |
| Paying | `warpshop.js` `walletOf`, `affords` | `pay` adds to `run.spent`: the base has its own figure (§8) | |
| Space attack | `intercept.js` (a ship running for a point behind its escort), `planWaves`, `cruiser.js`, `gen/cruiserplan.js` | several runners; a cruiser with no capital (`flagship`) | its fire on the base |
| Defending ships | `wing.js` minds, `wingShip`, retreat and repair (`dockAlly`, `stowAlly`) | a home that is no capital (`sim.home.cap`): the strip, and in space the planet; the base's ships, the Beacon's too, on a roster apart from your wing (`wingHeld` counts all it holds, `addWingman` paints for your side and fuses a Bloom pilot's, the HUD has eight marks) | whom they go for; rising from the planet and diving back: `sim/baseships.js` |
| Take-off | the surface to orbit passage, `render/jump.js`, `makeSector` | making a sector while you fly, not only in the tunnel | `sim/takeoff.js` |

## 1. The place

- **One home** *(Owner)*, one state in the save, for the Compact, the Hegemony, the Bloom and a pilot of no side. All it owns
  wears its own paint (`DEFENCE_PAINTS` gains `base`), never your side's. Its land is fixed, the same for everyone.
- **Free at the start** *(Ruling)*: the tower, the strip, a few houses, two flak guns by the strip, room for four defences (the
  two take two of the four places) and for two defending ships, which are still to buy.
- **26 marked defence spots and 9 building lots** *(Ruling: enough to choose, few enough to read on one map).*

| Zone | Spots | Where | What may stand there |
|---|---|---|---|
| Inside | 8 | in the yard, inside the wall | shield dome, flak gun, flak battery, missile battery, siege mortar, smoke gun, pop-up gun, repair rig |
| On the wall | 8, one a section | 220 to 300 out, as the wall runs | field gun, flak gun, point defence, beam tower; to be bought or moved here a gun needs its section built and whole |
| Outside | 6 | 30 to 80 past the wall | field gun, pop-up gun, rocket carrier, siege mortar, repair rig |
| By the strip | 4 | round it | flak gun, point defence, pop-up gun, smoke gun |
| Building lots | 9 | in the yard, round the town: the look's five buildings and four empty plots | any of the nine buildings, one of each; you choose which stands where |

- **The wall is eight sections**, each bought, improved, broken and fixed by itself. Before one is bought its line shows as a low
  bank that stops nothing. The look's twelve sides are shared out among the eight; its three gates are part of their section, shut
  in a fight: a way in is a section broken or not built. A wall stops vehicles and their flat shots; it never stops a ship or your
  fire.
- **Three landing grounds** outside, 260 to 300 from the wall's line (125 to 135 till `cairn-wider`, §13), each facing two or three sections, are kept bare. An enemy squad always comes from one of
  these, so where you build matters.
- Moving anything, whole or broken, to another free spot that takes it is free, at any time but in a fight.

## 2. What is bought

One rule for all but the nine buildings and the wall, which have prices of their own: **level II costs 1.5 times the first price,
level III 3 times.** II gives a quarter more hull and 15% more fire, III half more and 30%. Their hull and their
fire grow with the sector at a wingman's half rate (`wingGrowth`), so a gun keeps most of its worth from sector 5 to 14.

**The nine buildings** *(Owner; the Hangar's prices and all of the last four's numbers: Ruling)*

| Building | I, II, III | What each level gives (none, I, II, III) |
|---|---|---|
| Homes | 800, 4,000, 12,000 | defences allowed: 4, 10, 18, 26. The town grows |
| Hangar | 3,000, 12,000, 36,000 | places for defending ships *(Owner)*: 2, 4, 8, 16 |
| Power station | 1,500, 5,000, 13,000 | beam towers 0, 2, 4, 6; shield domes 0, 1, 2, 3 |
| Workshop | 1,200, 4,000, 10,000 | repair rigs 0, 1, 2, 3; fixing 0, 10, 20, 30% cheaper |
| Radar station | 800, 3,000, 8,000 | none: who. I: how many (from stage 4 also space, ground or both). II: which landing grounds. III: told a sector sooner |
| Builders' yard | 1,500, 5,000, 12,000 | what is broken mends itself for nothing: one thing every 3, 2, 1 sectors cleared |
| Gunnery school | 1,500, 5,000, 13,000 | the base's guns fire 8, 16, 25% faster |
| Beacon | 2,000, 6,000, 14,000 | once an attack, as the tower falls under half: 1, 2, 3 friendly ships, by themselves |
| Medical bay | 1,000, 3,500, 9,000 | a defending ship shot down flies again, once a fight: after 60, 45, 30 s |

- **The yard** *(Owner: the city repairs itself)* counts sectors **cleared**, over runs, saved, and only while something is broken
  (not flown, as the six quiet ones are: launching to die at once would mend a base for nothing). The cheapest first, or the one
  thing you mark to be next: guns, wall, ships and buildings alike, but nothing that could not be fixed by paying (Homes broken
  allow four). Broken itself, it stops till you pay for it. Paying still mends at once. What is next stands in scaffolding, with
  small cranes.
- **The Beacon's ships** warp in as a beacon wing does (`arrive`), but always 1, 2 or 3, over the eight, in the base's paint for
  every pilot, with no timer and no button. They fight as the defending ships do (below), but
  stay out when hurt.
- **Broken, the last four give nothing** till fixed, in the middle of a fight too.
- **The town grows by itself** *(Owner)* with what you own: a market, greenhouses, gardens, small houses. To look at only: free,
  never a target, never in a gun's way.

**Defences** (first price; all three levels cost 5.5 times it)

| Defence | Price | Shoots | What it does for you | From |
|---|---|---|---|---|
| Flak gun | 300 | both | keeps fliers and dropships busy, and with none about shells what drives in | `flak` |
| Field gun | 400 | ground | one straight shot at vehicles, the cheap answer to tanks | new; `flak`'s aiming |
| Pop-up gun | 500 | both | hides between shots: hard to break | `popup` |
| Point defence | 500 | shells, missiles | shoots down what is fired at its part of the base | `pointdef` |
| Smoke gun | 500 | neither | a cloud over what is being shelled: guns lose it | `smokegun`, laid on the base |
| Siege mortar | 600 | ground | shells squads as they gather, over the wall | `mortar`, a shell for its mine |
| Repair rig | 800 | neither | 5 repairs a fight; never raises what is broken | `repairrig` |
| Rocket carrier | 900 | ground | a lane of rockets, then moves | `rocketcarrier` |
| Missile battery | 900 | air | hits dropships far out | `battery` |
| Flak battery | 1,000 | air | a wall of bursts across a landing ground | `flakbattery` |
| Beam tower | 1,400 | both | the longest, hardest single shot | `beamtower` |
| Shield dome | 3,000 | neither | covers about a third of the town until worn down | `generator`, `domes.js` |

*(Changed by §12a, not yet built: own as many as you like, and nearly every spot takes every defence.)*

**The rest**

| | I, II, III | What it gives |
|---|---|---|
| Wall, a section | 300, 900, 2,400 | hull 600, 1,000, 1,600 |
| Tower armour | II 4,000, III 12,000 | tower hull 3,000 as it stands, then 4,000, 5,000 |
| Defending ships | Wayfarer, Interceptor 1,500; Gunship, Tendership 2,000; Nightjar, Mattock 2,500; your side's own 3,000 | one ship and pilot of the base's; levels II and III are a better pilot and armour |

A ship is offered as the hangar lists it (`listedShips`); you need not own one yourself, and may have several of a kind. None of
it earns credits *(Owner)*, but for the trade port, which the owner added on 26 December (the design named at the top).

- **At most 8 of the base's ships fly at once** *(Ruling: the frame, and §4's limits)*. The rest wait under cover, where nothing
  hits them, and go up as others fall or come home to be mended; one the Medical bay sends up again counts within the 8. One shot
  down for good is broken. They take none of your wing's four places and leave your own beacon free. On the HUD they are one count
  by the tower's bar.
- **They guard the base, not you:** each goes for the nearest enemy flier or dropship anywhere in the fight, but every third never
  further than 500 from the tower. (In space two go with you and the rest guard the way down: §13, "A fight of two forces".) That is a mind of their own (`baseThink`, asked before
  `guardThink`): as `sim.station`'s guards they would turn back at `STATION_GUARD`, 320, short of the dropships, and hold your
  wing there with them.
- **Their fire is one number for all of them**, `BASE_SHIP_FIRE`, and what an attack's dropships take of it another, `SHIP_ON_FORCE` (§13, PR 9):
  they are there for what flies. More places mean a base that lasts longer.

**What a run earns** (`tests/economykit.js`, every sector cleared, combo 1.5, a boss in every other sector after the first, as
`BOSS_ODDS` has it; twists, battles and rescues left out):

| Sectors cleared | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 10 |
|---|---|---|---|---|---|---|---|---|
| Banked | 1,300 | 2,200 | 3,700 | 5,300 | 7,200 | 9,300 | 11,500 | 16,300 |

Everything, with a full set of 26 defences (three domes, six beam towers, two rigs, a siege mortar, four field guns, ten flak
guns; the free two's first level counted at 300 too, though never paid) and sixteen of the shared ships at their mean price,
2,000:

| Buildings | Tower | Wall | Defences | Ships | **All** |
|---|---|---|---|---|---|
| 187,800 | 16,000 | 28,800 | 133,100 | 176,000 | **541,700** |

That is 75 runs that clear six sectors with every credit put in, about 150 with half: months, beside 100,000 for each navy's
capital and about 19,000 to max a ship. The first things cost what one early sector pays.

- **After a first run** (clears two, 1,300, or three, 2,200): Homes I and a field gun, or those and two sections of wall.
- **After a tenth** (ten runs clearing 2 to 7 bank about 48,000; half of it, 24,000): Homes II and its ten defences (the free
  two, a dome, three field guns, a pop-up gun, a point defence, a siege mortar, a missile battery), the wall all round, Radar,
  Workshop, Power and Builders' yard I, and two ships: 21,900.

**Broken things: one number, a quarter** *(Ruling; half of it for what broke as the tower fell, §6)*. Pay a quarter of all a
broken thing costs (less the Workshop's share) and it is whole; or salvage it for a quarter of what you paid for it, and it is
gone. A whole thing can be moved, not sold. What was only hurt is mended free once the fight is over. The first level of the
two free guns counts as 300 when they are fixed; salvaged, they give a quarter of what improving them cost, and nothing for that
first level, wherever they were moved.

- A broken building: what stands keeps working, but nothing above what it still allows can be bought or fixed *(Owner)*. Homes
  broken allow the first four.
- A section of wall takes the gun on it down with it. That gun is mended, by paying or by the yard, only once its section is, and
  a section with a gun on it cannot be salvaged: `Move its gun first`.
- **`Fix all`** pays in this order: Workshop, Homes, Power station, Hangar, Builders' yard, walls, then the rest from the
  cheapest. Its price is the price in that order (the Workshop whole, all after it cheaper); it stops where the wallet does.
- Fixing after a defended fight should cost about half its pay or less; after a skipped one, on average no more than defending
  would have paid (§5). Whoever has a yard may wait instead.

## 3. Going there

**From the hangar:** the hangar is at the base: the still scene behind it (`showBackdrop`) becomes your ship on the strip. A new
tab, **Cairn**, opens the build map with the bank's credits. Mid-run, under pause, the tab only shows.

**View city** *(Owner: "Can we have a button to click to view the city?")*: a button in the dock's foot (or V), between runs, hides the
dock, takes the camera over the base and lets you look round it; Back or Esc returns.

**Between two sectors:** on the warp screen the base stands in the open-space strip the war map keeps for it, on the number
after the route's cards (3, 4 or 5; `routeKey` takes 1 to 4 today). Picking it is a **visit**:

1. The tunnel opens 700 from the strip, in line with it, slow. Fly in as into a bay, any way within the capture cone and under
   boost speed, or touch nothing and the glide takes you after 3 s. Holding Boost skips to docked. 10 to 15 s, 3 s skipped.
2. Docked: the build map, paid from the one wallet. The hull can be mended there at the price of a second landing aboard
   (`landingFactor(sector, 2)`, half as much again). No refit, no change of ship: those stay your capital's.
3. Take off, hold Boost: back in the tunnel before the same cards, the same shop.

**A visit is not a sector** *(Ruling)*: no wave, no pay, no mastery, no step of the curve, of the six quiet sectors or of the
yard, and no draw moves. Defending is a sector. Why: spending must be free to do, and a safe sector that
counted would be a way to pass a hard one.

**Trap for the builder:** the warp still needs the sector left: `advanceRun`, `endRun`, `warpShop`, `routeMapView` and
`sightingsAfter` read its `sim`, and `enterRoute` hands `routeCards` its perks, pilot log and capital. `main.js` must hold it and
the cards already dealt apart (`visit = { left, cards }`) while the base's sim is shown, mend and pay into `left` and `run`, give
`left` to `finishRun` if the page is closed on the strip, and come back to those cards without running `enterRoute` again.

**The build map** (`ui/basemap.js`; the war map's flat manner and the dock's buttons)

- The base from above, still, drawn when something changes. Each spot shows its thing's sign, its level in pips, broken in red
  with a crack; empty ones a ring. The wall is eight arcs. To the right, one panel for what is picked; along the top the wallet,
  `Defences 7 of 10`, `Ships 1 of 2` and, with anything broken, `Fix all 1,150` and `Yard: Wall 3 in 2 sectors`.
- **Mouse:** click a spot; an empty one lists what may stand there with prices, a click buys and places it. Drag a thing to a free
  spot to move it; the spots that take it light.
- **Keys:** arrows go to the nearest spot that way, Enter opens it, up and down the list, Enter buys; M then arrows and Enter
  moves; F fixes; N marks what the yard mends next; S salvages, asked once more on the same button. Esc goes back, then leaves.
  Every spot is a real button with its words (`Wall 3, field gun, level 2, broken`).
- Words: a name, one line of what it does, a price, and only when it cannot be bought, why: `Needs Homes II`, `Short 250`.

## 4. The attack

**What brings one.** You have hurt a navy badly: whichever navy it was, it is that one that comes.

| Cause, in the sector just cleared (from sector 3) | Odds |
|---|---|
| a warship boss downed where a navy not yours holds or attacks (`territory.sides[0]`; not the Leviathan, Ovarch or Swarm) | always |
| a navy's capital crippled in a raid | always |
| a fleet battle won | always |

- It comes **a sector later** (it has to gather), offered at one warp, from sector 5 of a run, never within **6 sectors flown** of
  the last one or of the tower's fall (`quiet`, §8), never while nothing you bought is standing. At most one waits; what you do to
  a navy meanwhile brings no second. A run that ends first ends it.
- **Measured** over 600 runs a kind of pilot, real route draws, half the battles won and every boss downed (a weaker pilot sees
  fewer). Every raid counts as won. The six quiet sectors alone hold it to one in six at the very most.

| One attack every … sectors (runs that see one) | Compact | Hegemony | Bloom | No side |
|---|---|---|---|---|
| Runs that clear 2 to 7 (a newer pilot) | 15.2 (36%) | 14.8 (37%) | 11.9 (46%) | 13.3 (42%) |
| Runs that reach sector 4 to 10 (an ordinary one) | 12.4 (56%) | 11.9 (60%) | 10.5 (65%) | 10.4 (67%) |
| Runs that reach 8 to 14 | 10.2 (91%) | 9.8 (93%) | 8.7 (97%) | 9.1 (96%) |

- The aim is one in 10 and half the ordinary runs. A navy's pilot has one navy to hurt, the others two, and no run sees one before
  sector 5, so in ordinary runs theirs stays at one in 12 with every cause sure. From sector 4 it would be 10.5, but two such runs
  in three would then see one: 5 stays.
- **Who** *(Ruling)*: for a navy's pilot the other navy; for the Bloom's or one of no side, the navy they hurt. **The Bloom itself
  does not come**: it has no dropships or vehicles and would need a whole second fight. Its raids can be a later project.
- **Warning**, on the warp screen: `The Compact is coming for Cairn`, and what the Radar station adds. The base wears the
  attacker's colour and its pick reads `Defend`. Choose it and the build map opens first, with what is known of them: spend,
  place, mend, then `Go`; Esc goes back to the cards, what you bought kept. Choose any other card and it is skipped (§5).
- **Going counts as your next sector**: `advanceRun` with a card of its own (`mix: { kind: 'base' }`, `territory: { kind: 'open',
  sides: [who] }`, so `raiderSide` builds the attacker's ships and the war's line does not move), the curve a step on. It is drawn
  beside `routeCards`, on its own fork (`hashSeed(run.seed, 'base attack', k)`): no other draw shifts.
- **The whole card:** `index: 'base'`, `sectorSeed: seedFor('belt', <its fork>)` (the seed alone decides the environment;
  `environment: 'belt'` only says it), `boss`, `twist`, `capital`, `battle`, `biome`, `spaceWaves` null, `planet` true for all
  three (the legs, and the planet a space fight is over: `planSector` lays one only then), `leg` `surface` for ground alone and for
  both begun on the ground, else `space`, `battleOffered` copied from the cards dealt, `fight: { by, kind, first, drops, from }`
  (`first`: `space` or `ground`, for both alone).
- **What must be taught to read it:** `advanceRun` copies only the fields it names and sets `leg` itself (`trap` or `space`): it
  takes the card's `leg` and `fight` (null on any other card). `sectorOptions` hands `fight` on, and with it the base's fixed plan
  where it would draw the descent planet's biome. In `world.js` it is a sector of its own kind, as a fleet battle is: `basefight`
  makes every wave and says when it is won, so `planWaves`, `spaceWaves`, the drawn sites and `clearSurface` (it would clear a
  ground with no targets at once) have no part in it.
- **What must not count it:** `isOrdinary` and `bosslessAfter` (the boss-less row stays as it was), `lastPlanet` and `routeCards`'
  rule of no planet after a planet, `lastDuel`, `snared`, `deadShipAt`.

**Which kind:** ground 9 in 20, both 6 in 20, space 5 in 20; from sector 7 for both. Until stage 4 always ground. Both is begun in
space half the time and on the ground the other half *(Owner)*, drawn on the card's own fork and told with the kind (Radar I).

**How strong** goes by the sector's place on the curve and **never by what you have built** *(Ruling: else buying would buy
nothing, and a poor base would be the clever one)*. Hull and damage scale as every enemy's (`difficulty`).

| Sector (past 14 the pay goes on, the dropships stay 8) | 5 | 6 | 8 | 10 | 12 | 14 |
|---|---|---|---|---|---|---|
| Dropships, `min(8, 3 + ⌊(s − 4) / 2⌋)`; as built, `min(5, 3 + ⌊(s − 4) / 2⌋)` (§13) | 3 | 4 | 5 | 6 | 7 | 8 |
| Vehicles, three each | 9 | 12 | 15 | 18 | 21 | 24 |
| Won, `battlePay` (credits) | 750 | 950 | 1,350 | 1,750 | 2,150 | 2,550 |

**Who flies for the attacker** *(Owner: its ships come from the whole roster the game has built, not only fighters)*, on the
ground, in space and in both. Wherever this section says "fliers" or "raiders" it means **every raider that navy fields at that
sector**: `roleMix(s, null, 1, { [who]: 1 })` (`run.js`), the mix its waves are drawn from, with the shares they have there.

| From sector | Of the attacker's ships |
|---|---|
| 5 (the first attack) | darts, strafers, rammers, minelayers, snipers, missile frigates, shield drones, gunboats, pulse drones |
| 6 | scavengers and buzzsaws too |
| 8 | the navy's own frigate too: the Aegis for the Compact, the Tether for the Hegemony |

- **No creatures.** `surfaceMix`, which any other surface draws its fliers from, will not do: it is handed no side, so the Aegis and
  Tether would never come, and it brings the field's creatures (mimics, barbshells and the rest). `basefight` draws its own.
- No Reaver, ace or warship boss comes with them; the cruiser comes in the space attack alone.
- **The most of a kind at once** is `WAVE_CAP` (one gunboat, two frigates, two snipers, one Aegis or Tether). In space `planWave`
  keeps it. On the ground no code does today (`directSurface` draws group by group), so `basefight` draws each group with
  `extraGroup` over those still flying: one past its cap comes as a pack of darts.
- **Big ships low over the town.** Gunboats and frigates fly on every planet today, and nothing in their size is against it here:
  the largest is 6 across the half, a gunboat turns in about 60 (50 at 0.8 a second) and a Tether in about 70, little wider than a dart
  (55); the ceiling is 860 over the plateau; no wall is in their way, as they keep 35 over the ground and come lower only after one
  who flies lower. A gunboat stands 220 to your side, so by the tower it may have to go round it.
- **One thing must be made for them**: a raider keeps its height over `terrain.surfaceAt`, which under the base is the rock the
  plateau stands on, 26 under its grass, and knows nothing of wall, houses or tower. Left so, they would fly through the town.
  `basefight` hands them the height of what stands there (`basesolids.js` has the drawn triangles), and the tower as a thing to go
  round, broken pieces as they then are. Your wing and the base's ships need the same.

**On the ground.** The planet's air holds enemy ships too, not only dropships *(Owner)*: the attacker's fliers, of the roster above,
at most **8 at once** (`MAX_ENEMIES`), a group (up to three darts, or one of any other) every **16 to 24 s** (`FLIER_GAP`) for as
long as a dropship or vehicle is left. The 8 are fliers alone, as §9's `basefight` scene has them beside 3 dropships; today's
`freeEnemies` counts a dropship in the air among them, so `basefight` keeps its own count.

You come out of the clouds 900 off, over the town, 12 s before the first dropship. They come one, then two at a time
(`landingWaves`), 50 s apart or 5 s after the last lot is gone. Each glides 20 s to a landing ground, sets down three vehicles
and lifts off to fight over them. Shot down first, its three go with it. At most 12 vehicles drive at once; a dropship with no
room waits.

*(Built, 2 January 2027, for the three vehicles and the 12 above and the hulls and weapons below:)* vehicles are drawn and solid at
0.6 of this size, and a dropship sets down **seven** (five when one carries a shield, two stalkers for one). Together they do the harm a
second the three did; `smallforce.js` shares out their hull too, and takes a quarter off each share (`THINNER`, 0.75; not a shield
vehicle's): a smaller mark is harder to hit, so the battle comes out as hard. The base's guns and ships do not miss as a
pilot does, so each is worth that quarter less on them, and a siege mortar's shell, which reaches most of a landing at once, 0.34 of its worth
(`gunsOnMany`); one you have marked its guns hit as before. Shot down, a landing pays
what the three did: each vehicle its share of their points and of their chances of a pickup (`partOf`), and of a step of the combo; the
count of kills is of whole vehicles. Your Garage's keep all of their hull. At most 28 drive at once, four landings as before. An attack
saved with the old squads goes on as the landings they stand for. How vehicles wait, turn and back off by one another is one rule of
driving for all, so it holds in the front lines' battles on other planets too, whose vehicles are otherwise as they were.

| Vehicle | Hull | Speed | Its weapon | Whom it is for |
|---|---|---|---|---|
| Tank, two a squad | 150 | 9 | a shell of 14 every 2.5 s, to 200; a light gun at ships within 250 | the wall in its way, then guns, buildings, tower; its light gun whoever is near, you first (only you can hurt it: a wing fires at what flies) |
| Siege gun, every other squad | 110 | 7 | stops, its barrel lit 2 s, lobs a shell of 40 every 8 s, to 420; the shell can be shot down | buildings and guns behind the wall |
| Flak tank, the other squads | 110 | 9 | flak at ships within 450, in bursts with rests | you, one time in four a defending ship (`markFor`) |

- A third of the squads make straight for the tower once through; a third for the nearest guns; a third for buildings. One that is
  shot at by a gun in reach turns on it for 8 s, then goes on (`fleetjobs.js` `TURN_TIME`). They drive round broken things, and
  through a gap in the wall rather than at a whole section when one is nearer.
- **Your guns** pick the nearest foe of their kind in reach, twice a second, by one new function (`baseguns.js` `foeOf`). A gun on
  someone in its reach that you are shooting keeps on it. Your defending ships fight ships only (`wing.js` `fair` already leaves
  the ground alone), and go home to the strip at 40% hull, up again mended after 9 s (`REPAIR_TIME`).
- **You can hit everything with everything**: no cover, no order, no part that must come first. Dropships in the air are the best
  target, vehicles on the way the next; killing only fliers does not win.
- **It ends** when every dropship and vehicle is destroyed and nobody of theirs flies any more: a gate opens, the fight is won. 3 to 5 minutes.
  *(Built 1 January 2027, `src/sim/lastfliers.js`, after the owner saw the gate with enemy ships still about, in all three kinds of
  attack: with the force gone nobody new comes, a raid under way goes on, and can still fell the tower; leaving then counts the base as held. After 45 s those left fly off.)*

**In space.** Over the planet, facing where they come from. Dropships in twos, 35 s apart, behind raiders, cross 1,800 to the way
down (43 s at their speed). A cruiser of theirs comes at 60 s, holds 900 from the way down and from 90 s fires on the base every
20 s: 6 s of warning, and a quarter of that gun's hull lost in them spoils the shot. The Hegemony's Bombard has the gun for it
(`GREAT_GUN`, its lane lit); the Compact's Vigil has only lamps against missiles and gets one: a long lens under its keel that
gathers light, then burns down. Every shot that lands breaks one thing and takes an eighth of the tower's whole hull, so the
**eighth** fells it; each dropship that gets down breaks one thing. Won when the dropships are settled, the cruiser is destroyed and no raider flies any more
(shot down, or flown off after 45 s, as above). 3 to 4 minutes.

**Your defending ships fly up to space to help you** *(Owner)*, here and in the space part of "both". 5 s after you arrive up to
eight rise from the planet below in one group, engines lit, and pass you on their way to the fight; the comms say `Cairn's ships
are coming up to you.` As one falls or goes down hurt, the next that waits comes up the same way. At 40% hull one dives back to
the planet, gone once in its air, and rises again mended after the same 9 s. The way in, mending and waiting are the capital's
(`arrive`, `dockAlly`, `stowAlly`); new is a home that is a place on the planet, not a bay: the rise, the dive, and a planet that
is no wall to them.

**Replaced by §14** (28 December, settled): the cruiser is in it, both places are open at any time, and only two of the base's ships go with you. What follows is the old plan.

**Both** *(Owner: a fight may be in space, on the planet, or both, and both may go either way round: "clear the space then the
planet, or vice versa too maybe")*. Two legs, at most 7 minutes. *(Ruling)*: no cruiser in it, whichever is first, or it is two
whole fights. The two orders are as strong as each other: one dropship more than the table's, two waves of raiders in space, fliers
on the ground at the ground's pace, the same pay (the more dropships it is shared over, the less for each, as ever).

- **Space first.** Two waves of raiders and all the dropships; then down through the clouds, where only those that got past you land.
  None got past: it is won as soon as none of their ships flies any more.
- **Ground first.** You come out of the clouds as in a ground attack, and half the dropships, the odd one with them, are already on
  their way down; the others wait in orbit until you come:

| Sector | 7 | 8 | 10 | 12 | 14 |
|---|---|---|---|---|---|
| Down on the ground, in all of both | 3 of 5 | 3 of 6 | 4 of 7 | 4 of 8 | 5 of 9 |
| Left in orbit | 2 | 3 | 3 | 4 | 4 |

  - The ground is fought as any ground attack. When its dropships and vehicles are destroyed no more fliers come, the comms say
    `The rest are still in orbit. Climb.` and a marker stands over you. **Climbing into the clouds takes you up**, as at a take-off and
    as out of any planet: past the ceiling the leg ends (`leaveLeg(false)`) and the same passage brings you out over the planet. Till
    the ground is clear the ceiling holds you, as the way down does till space is clear *(Ruling: neither leg can be left half
    fought, so nothing goes on unseen in the other)*. Take your time: those in orbit start when you arrive.
  - Up there it is the space attack without its cruiser: 5 s after you arrive the first two dropships start for the way down behind the
    first wave of raiders, the rest in twos 35 s apart, the second wave 35 s after the first.
  - **One that gets past you up there breaks one thing** of the base, as in a space attack: nobody goes down again. The things are
    drawn as §5 draws them, but never the tower, so once the ground is held no dropship can take it from you. *(Ruling.)*
  - **Won** when every dropship is shot down or past and none of their ships flies any more.
- **What crosses with you**, either way: hull, shield, charges, what is recharging, and your wing (`foldLeg`, as on any planet).
- **The base's ships** still flying go with you, down or up: down, they come after you through the clouds and those below are there
  already; up, those flying and those at rest rise as in the space attack, 5 s after you, up to eight. From there the planet is their
  home, not the strip. It is one fight for the base: ships lost, waiting or being mended, and a Medical bay or Beacon already used,
  stay so in the second leg, whichever it is; so does what is broken.
- **Shot down or gone in either leg:** the rule below, with every dropship not yet settled counted, those waiting in orbit too.
- **What must be told the way up:** `main.js` folds a climb to the `orbit` leg, where a planet's boss waits. With a `fight` it folds
  to `space`, and `foldLeg` carries the base's roster and `fight` with what is left of it.

**Pay** *(Owner: like a fleet battle)*: `battlePay` of the sector, half for the win, half shared over the dropships, vehicles and
cruiser that you or your wing destroy; the rest as any sector's (score, 100 credits, 2 standing and 1 more). What the base's guns
and ships destroy, the Beacon's among them, counts for the win and pays nothing, as your capital's does.

**If you are shot down, end the run or close the page while defending** *(Ruling, or dying would be a way to save the tower)*:
with the tower under half its hull, it falls (§6). At half or more it stands, and what is left of the enemy fights on without you:
§5 with `F` shared evenly over its dropships, for each still loaded or to come, a third of that for each vehicle alive and 2 for a cruiser still standing (its gun
fires on), never more than the whole attack skipped, added to what is broken already. `F` 0, only fliers left, breaks nothing
more. The pause screen says `Leave now and the tower falls` as it does for a battle (`leavingLoses`).

**What holds it fair**, measured by a new tool before anything ships (§9):

| Limit | |
|---|---|
| Everything built, its ships too, pilot not firing, sectors 8 and 12 | wins 18 to 20 of 24 *(Owner, 26 December 2026; it was: destroys at most 55% of the force, and the tower falls)*; without its ships 10 to 14 |
| Idle pilot in the air, a base usual for the sector, 8 and 12 | loses the tower or their ship at least 9 times in 10 *(it was: with everything built)* |
| Homes I, the free guns and four more, pilot not firing | destroys at most 30% of the force |
| The two free guns only, sector 5, average pilot | wins at least 65 in 100 |
| A base usual for the sector: weak, average, good | 50, 80, 95 in 100 at least |
| Everything built, average | wins at least 90 in 100 *(it was: at most 95)*, and at least 40% of the force is the pilot's own |
| Each stock ship with each first gun, good pilot, usual base | wins at least 80 in 100 |
| An average pilot's fight breaks, on average | no more than skipping it breaks, or one thing where that is less: going has its pay on top |

The owner, 26 December 2026, told that the base won 22 of 24 fights with nobody firing and that the limit was 55% of the force: "Just FYI, if all is
bought, then we need to make it win 18-20 fights without me. There is a reason for the upgrades we are spending so much on, right?" So everything
built may hold alone; every smaller base still needs its pilot, and only what the pilot or their wing destroys is paid.

*Everything built* has sixteen ships, the Gunnery school, the Beacon and the Medical bay at III (the ships and the bay from stage
4), and what the base destroys is by guns and ships alike. A limit missed is put right there first: the ships' fire
(`BASE_SHIP_FIRE`, §2), then the school down to 5, 10, 15%, the Beacon to 1, 2, 3 ships, the bay to 90, 75, 60 s. The limits stay.

## 5. Skipped

*(Owner)* The base fights by itself; its tower cannot fall. Settled the moment another card is taken (`baseattack.js`
`settleAlone`), from the attack's own fork, so the same run always gives the same result.

- **Force** `F` (`forceAt`) is 8, 12, 16 at sectors 5, 8, 12, 16 at most: twice the dropships there were before they came shielded and fewer (the table below was reckoned with one dropship less a sector). **Guard** `G` is the sum of what stands: a small defence 1, a big one (missile and flak
  batteries, rocket carrier, beam tower, dome) 2, each 1.25 and 1.5 times at levels II and III; a wall section 0.25 a level; a
  ship 1.5, by level too, but only the eight best; Beacon and Medical bay 1 a level, tower armour 2 and 3 at II and III. The
  Gunnery school makes the defences' sum 1.08, 1.16, 1.25 times as much.
- **Broken** = `F² ÷ (F + 1.5 G)`, its fraction the chance of one more (2.4: two, or three 4 times in 10), at most half of what
  stands, rounded up; a strong base may lose nothing. A gun that goes down with its section is one of the count; with one left
  to break, the gun goes alone. What stands is every whole defence, wall section and building and those eight ships (51 at
  most); not the tower, its armour or the ships that wait. Which: drawn, those outside, by the strip, on the wall and ships
  three times as likely as what is inside, buildings among it; ships never more than half of it, rounded up.

| On average | `F` | `G` | Broken | Fixing it | Pay for defending |
|---|---|---|---|---|---|
| Homes I, the free guns and four more, sector 5 | 6 | 6 | 2.4 of 7 | 250 | 750 |
| Usual, sector 8 | 10 | 29 | 1.9 | 700 | 1,350 |
| Usual, sector 12 | 14 | 29 | 3.4 | 1,250 | 2,150 |
| Usual, sector 14 | 16 | 29 | 4.3 | 1,600 | 2,550 |
| Everything, sector 8 | 10 | 99 | 0.6 | 850 | 1,350 |
| Everything, sector 12 | 14 | 99 | 1.2 | 1,600 | 2,150 |
| Everything, sector 14 | 16 | 99 | 1.6 | 2,000 | 2,550 |

- *Usual* is Homes, Power station and Workshop II, Hangar, Radar, yard and school I, ten defences and the whole wall at II, four
  ships at I. The rule holds between the two as well (eighteen defences at II, eight ships).
- **Over ten runs, every attack skipped and paid for at once,** fixing stays well under what is earned: about 850 to 1,100 of
  47,600 with a tenth run's base (clearing 2 to 7, about four attacks), about 2,900 to 3,300 of 76,000 with everything built
  (reaching 4 to 10, about six). With a yard that stands, even at I, most of it is whole again for nothing before the next attack,
  sooner at II and III: skipping then costs the pay and some sectors with holes. A fallen tower (§6) is on top.
- No pay, nothing lost but what is broken. You are told as you arrive in the next sector, in the comms: `Cairn held off the
  Compact. 3 broken.` (or `Nothing broken.`) The next warp and the Cairn tab show what. If the run ends first, the run-over
  screen says it.
- Quitting on the warp screen with an attack offered is skipping it.

## 6. The tower falls

*(Owner)* The run is over. The tower breaks up in view, 3 s, nothing else can hurt you, then the run-over screen
(`summarymodel.js` `hero`, one more ending):

> **Cairn has fallen**
> The Compact ransacked it and brought the tower down. Everything is broken, and still yours. What it brought down is rebuilt
> at half the usual price.
> They will not be back for 6 sectors.

For the Hegemony, the same with its name; a Bloom pilot and one of no side read the same words. The button beside Continue is
`See Cairn`, as your capital's is today (`onCapital`). The run banks all it earned, as after any death.

- **Everything** bought is broken, two free guns too, and still owned at its level. The tower and the strip are raised again free:
  scaffolding while the six quiet sectors last. Its armour, which breaks only so, is fixed like the rest; till then it stands at
  3,000.
- **Rebuilding costs half of what fixing does: an eighth** *(Ruling: at a quarter a finished base took thirteen or fourteen runs
  to put back, weeks for one lost fight)*. Only what still stood and broke as the tower fell is marked so (`broken: 'fell'`),
  and keeps that price until it is whole. What was broken before, in that fight too, keeps its quarter: else falling would be
  the cheap repair. Salvage pays the same quarter as ever. With all of it standing till then, a tenth run's base costs about
  2,500 to put back, less than a run; a finished one about 48,000, seven, in the order of `Fix all` (§2).
- **The yard helps from the start:** it is broken too, so pay for it early (169; at III 1,619, the Workshop whole). In six sectors
  cleared it then mends 2, 3 or 6 things for nothing: of a finished base's 48,000, Homes whole too, about 900 if left to itself,
  12,700 if you mark the dearest.
- **No attack in the next 6 sectors flown**, counted over runs, saved; a visit is none, a sector you die in is one. With nothing
  rebuilt none comes after either.

## 7. The start of a run

*(Owner)* Strip, sky, space, then boost into hyperspace. `Launch` closes the hangar where your ship already stands.
**Changed by the owner on 25 December** ("Or just let us fly the city?", and to what follows, "Perfect"): once off the strip you fly
over and round the city for as long as you like, nothing attacks, nothing is crashed into, and climbing into the clouds is what
leaves. Hands off, the ship climbs by itself. Esc offers the way back to the hangar.

| | Seconds | What happens | Comms, the first three runs |
|---|---|---|---|
| Strip | 6 | engines light; throttle rolls you, and at the end you are flying | `Throttle up.` |
| Sky | yours; 10 to 15 hands off | fly the city; climb, and the clouds take you | `Clear. Look round as long as you like. Climb to leave.` |
| Space | 5 and on | the planet below, nobody about | `Hold Space to jump.` (the key as bound) |
| Boost held 2 s | 2 | stars stretch, the tunnel, sector 1 | |

- **Later:** from the fourth run nothing is said. **Holding Boost on the strip goes at once**, from the very first run: up, stars,
  tunnel, 3 s in all. The same key as everywhere, no option, no button.
- Once you have lifted, Boost only boosts till space: the quick way is chosen on the strip.
- *(Ruling)* **When it flies itself:** from the end of the strip until a hand moves the mouse, rolls or brakes; the throttle and
  Boost work without taking it over. Once you have steered it is yours, and only 25 s with no key and no mouse at all sends it up
  again: a glide right across the land takes 20, so nobody gliding loses the ship. Any touch takes it back at once. In space it
  boosts by itself after 7 s, or 25 once you have steered there.
- *(Ruling)* **The way it goes by itself:** low round to the tower, so the city is seen, then steeply up over it.
- *(Ruling)* **What stands there** is what is drawn: the solids are made of the drawn triangles, grown by a ship's half width, so a
  gap you see is a gap you fly, under the strip's two bridges too. With a way clear ahead nothing is turned. With something in it
  the ship takes the nearest way round, over before under, and slows if it is late; from a corner it cannot get out of within a second it
  is taken back the way it came. Under or by the tower it may go round and round for some seconds with no hand on it before it finds
  its way out (3 of 700 random starts there, 7 s at most). No knock, no damage, no sound. Domes let you through. The view comes round with the ship, and stays out of the walls.
- *(Ruling)* **The edge:** from 900 out from the tower (the land ends at 500) the ship comes round for home by itself, more firmly
  the farther out, and at 1500 whatever you hold. Its heading is turned level; its climb or dive stays yours, a steep dive eased. Nothing is shown or said.
- *(Ruling)* **The clouds** thicken round you from 505 to 560 (the tower's top is at 447): till they are whole you may dive out again.
- The run begins as sector 1 takes the screen:
  leaving the page before that banks nothing and loses nothing.
- **Loading:** on the strip what stands in the way is worked out, a few ms a frame; once off it the small space scene is made; in
  space, sector 1 (`makeSector`, 3 ms a frame where the tunnel gives it 8). Boost held on the strip makes sector 1 straight away.
  Not ready yet, the cloud and the tunnel run on, 5 s at most each. Never more than two views alive.
- **A broken base shows it:** smoke, dark windows, gaps in the wall, scaffolding on the tower, and once a run
  `Cairn is hurt. 3 broken.` What you have built is there to fly over.
- The tuning panel is a run's: it does not open over the take-off.
- With the attack pending nothing changes here: it only comes between sectors.

## 8. The save

```
progress.base = {
  spots: { w3: { id: 'fieldgun', level: 2, broken: true }, … },   // 26 fixed spot ids; `free: true` on the two guns given,
                                                                  // moved with them: the first level salvaged for nothing
  lots:  { l1: { id: 'homes', level: 1 }, … },                    // l1 to l9
  walls: { 3: { level: 1, broken: 'fell' }, … },                  // true, or 'fell': stood till the tower fell, half the price (§6)
  ships: [ { ship: 'interceptor', level: 1, broken: true }, … ],  // 16 at most, in the order bought
  tower: { level: 2, broken: 'fell' }, // its armour: broken only as the tower falls, which itself stands again free
  quiet: 0,       // sectors to fly before an attack may come: 6 after one, fought or skipped, or the tower's fall
  yard: { cleared: 0, next: null }, // sectors cleared since it last mended, and what is marked to be next
  fell: null,     // who brought the tower down, until quiet is 0
  starts: 0,      // starts flown, to 3
}
```

- `sim/base.js` `mergeBase` repairs it as `mergeCapitals` does: unknown ids, spots, levels, a mark on nothing broken or a `free`
  on anything but two flak guns are dropped; a gun on a broken section is broken; a thing where it may not stand is moved to a
  free spot that takes it, else paid back: in full if whole, its salvage if broken, a free gun nothing. `mergeProgress` calls
  it, so a loaded save file is covered (`savemerge.js`). **An old save** gets the free start and three guided starts; nothing it
  holds changes, so no version number.
- A run carries its own copy (`run.base`), pays from its wallet and banks it in `endRun`, as `run.home` is kept: a page closed
  mid-run banks both. The hangar's Cairn tab writes `progress` directly.
- What a run spends on the base less what it salvages there is a figure of its own, `run.baseSpent` (not `run.spent`), below 0
  when salvage was more. `runCredits` takes it off, so the wallet and the bank agree; the summary keeps it, `mergeSummary`
  repairs it as a whole number of either sign (`cleanWhole`), and the run-over screen gives it a line, `Cairn`, beside `Warp
  shop`.
- The run also holds `run.wrath` (`{ by, at, kind, drops, from }`, or null); `endRun`'s summary gains `base`
  (`{ by, broken, fell }`), which `mergeSummary` repairs.

## 9. Frame cost, bands, measures

**Budget:** 12 ms of GPU a frame on High on the owner's laptop (`npm run gpuframe`, 1728 by 1000, ratio 2). A full site costs 6.2
ms today, the fullest fleet battle 5.8; the rough base added about 0.6.

| Scene, new in `gpuframe` | Limit on High |
|---|---|
| `base`: everything built, from the strip and from over the wall, 8 ships standing by the strip (the rest are in the Hangar's halls) | 8 ms |
| `basefight`: that with 12 vehicles, 3 dropships, 8 fliers, 8 ships and the Beacon's 3, smoke and a dome | 10.5 ms |
| `basespace`: the planet, cruiser, 4 dropships, 8 raiders, 8 ships and the Beacon's 3 | 8 ms |

- The town is one mesh a quarter (four), all it can grow by inside them, scaffolding and cranes one draw, the wall one a section,
  a defence one draw as today; trees get a cheap far shape. Broken is a second colouring of the same mesh and one pooled smoke,
  not a second model. Low has no far trees and one smoke.
- The step: `tests/baseperf.test.js`, against the yardstick the other perf tests use, no more than the fleet battle's. Guns look
  for a foe twice a second, in turn, never all in one step. Vehicles' ways are laid out once in `baseplan.js`, not searched.

**The bands that exist** (`tests/curve*.test.js`, `groundbands`, `broodbands`, `battlemodel`) hold ordinary sectors, bought gear
and fleet battles. They say nothing of the base, and must come out the same to the last bit: nothing here moves an ordinary
sector's draw or number. Two things they cannot see: that mending on the strip lets a rich pilot start each sector whole (they do
not model a hull carried over), and that credits spent here are not spent on the ship, so a base player's ship lags the bought
ones.

**New:** `tests/tools/basefight.mjs [--kind ground,space,both] [--first space,ground] [--hands idle,weak,average,good] [--base
start,usual,full] [--ships …] [--guns …] [--sectors 5,8,12] [--seeds n]`, modelled on `fleetwar.mjs`, prints §4's limits; it
runs with `npm run remote`. Both is measured in each order by itself *(Owner: either way round)*: §4's limits hold in each, an
average pilot's wins in the two within 5 in 100 of each other and what is broken within half a thing, none past 7 minutes. If
they drift apart the split of the dropships is moved first, then the time between pairs in orbit; never their number.
`tests/basebands.test.js` holds them on few seeds. `tests/tools/basepace.mjs` plays runs of real route draws and prints how
often attacks come, what is earned, what fixing costs, skipped and fought, over 40 runs. What the owner changes in feel comes
after.

## 10. What could go wrong

| Risk | What is done about it |
|---|---|
| Losing the tower feels like losing weeks | you chose to go, 6 quiet sectors, what fell with it at half the price of any other fixing |
| The base plays the game, or is no help | the two shares in §4; one number for all base fire, as `YOUR_FIRE` is for a battle's |
| Skipping always pays best | going is paid and breaks no more (§4); `basepace.mjs` prints both, with a yard and without. If the yard makes it so, it leaves what a skipped attack broke to be paid for (slowing it is not enough: attacks are far apart) |
| Six wall guns shooting past you, sounds, smoke: a mess to read | base shots in one pale colour, fewer sparks, one voice in the comms, the tower's bar and nothing in the middle |
| A visit after every sector is dull | it never pays to go with nothing to spend; 3 s when skipped |
| Vehicles stuck on ground or wreckage | ways laid by hand over level ground; a test drives every way with every section standing and broken |
| The take-off bores by the fifth run | Boost from the strip |
| `world.js` grows again | the fight, guns, vehicles and dropships are modules handed what they need, as `createLandingForce` is |

**Cut first, in this order:** the space attack's cruiser (dropships alone settle it), "both", tower armour, the smoke gun and
rocket carrier on your side, the mending of your hull on the strip. **Never cut:** a skipped attack that cannot take the tower,
the quick start, free moving.

**Later, not here:** heavier ships of your side's navy to buy, your campaign's squadron at the base, minefields, the Bloom's
raids, siege walkers landing (planet fights' §1), paint and gardens.

## 11. What must be drawn

The plateau with **level ground (25 degrees at most) at least 290 deep past the wall on three sides** (180 till `cairn-wider`, §13) for the landing grounds:
in the chosen look (`docs/mockups/home-look/`, its pictures `states.jpg`, `buildings.jpg`, `map.jpg`, `strip.jpg`) the wall runs
217 to 306 out and the land reached 495 to 526 there (672 to 688 now). `baseplan.js` takes its numbers from that folder's `places.js`;
`land-check.mjs` prints them. To change in the build: the Medical bay's sign must be no cross (it is too near the Red Cross's,
which the law keeps for them), and the start on the strip must show the drop beyond its end. Tower: whole, burning, falling,
scaffolded, two armours. Wall section: bank, three levels, broken. Nine buildings at three levels, broken; scaffolding and small
cranes to fit any of them; the market, greenhouses, gardens and small houses the town grows by. Marked spots. Strip and its
lights. Field gun; the twelve defences in the base's paint and broken. Three vehicles in each navy's own make, 14 to
21 long with their guns, in a dropship 1.7 times today's (65 long) to hold three: a tank with a big turret that turns *(Owner: "Can't
we strap a turret on it?")*, but **nothing hung in a yoke like the Maelstrom's**; a siege gun that sets itself, its coils lighting
one by one; a flak track of many barrels (first round, `docs/mockups/vehicle-look/`, turned down as "so plain boring"; second,
D, E and F, in its `round-2/`: the owner picks before PR 5, and only the pick is finished). The planet from space. Each cruiser's gun on the planet. Signs of all of it for the
map.

## 12. The PRs, in order

Each is full tier, has its fragment and `docs/verify/` lines, a fresh review, and is safe on main alone. No thing is on sale
before it does something but in stage 2, which says so. Names of new files are in `src/` unless told.

**Stage 1: the place, the strip, the take-off**

| PR | What, and files | Tests and tools |
|---|---|---|
| 1. The place | `gen/baseplan.js` (spots, lots, wall, strip, landing grounds, ways), the fixed plan in `gen/terrain.js`, `render/base.js`; `DEFENCE_PAINTS.base`; a debug key; the hangar's backdrop (`main.js` `showBackdrop`, called on every purchase and change of ship: the land is kept and only the ship set anew) | `baseplan.test.js`: all on level ground, spots apart, zones as §1, `BIOMES` and every other surface unchanged; a purchase in the hangar makes no terrain; `gpuframe` scene `base`; shot `base` |
| 2. The take-off | `sim/takeoff.js`, `main.js` `launch`, `render/jump.js` made to start from flight, comms lines, `audio/`; `sim/base.js` with `starts` alone, `progress.js` | `takeoff.test.js`: hands off, dived and boosted all reach sector 1, with the same seed as before; `base.test.js`: old saves; `jumpframes`, `jumpbreaks` extended to the strip |

**Stage 2: buying and placing**

| PR | What, and files | Tests and tools |
|---|---|---|
| 3. The base in the hangar | `sim/base.js` whole (buy, improve, place, move, break, fall, fix, `Fix all`, salvage, limits, `mergeBase`; all nine lots; `BASE_NAME`), `ui/basemodel.js`, `ui/basemap.js`, the tab in `ui/dock.js`; what is bought stands in the scene, and the town grows. On sale: Homes, wall, the defences that need no other building. One line: `Nobody has come for it yet.` | `base.test.js`: every price, limit and refusal (`Move its gun first`, a gun before its section), `Fix all`'s order, price and stop, no way to gain credits by any order of buying, moving, breaking, falling, fixing, salvaging and reloading through `mergeBase`; `basemap.test.js`: mouse, keys; shot at 1280 by 720 |
| 4. The visit | **after the war map's PR 2.** The base on it (`ui/mapsymbols.js`, `mapplaces.js`, `route.js`), `landing.js` and `stepLanding` with a host that is no capital, `main.js` `visit`, `run.base`, `run.baseSpent`, `endRun`, `mergeSummary`, the `Cairn` line in `ui/summarymodel.js` | `visit.test.js`: a visit changes no card, offer, seed or count; pays once; page closed on the strip banks right; more salvaged than spent is kept with its sign through a reload; landing tests unchanged; `simtrace` clean on a capital landing |

**Stage 3: ground attacks**

| PR | What, and files | Tests and tools |
|---|---|---|
| 5. Both sides' ground arms | `sim/dropships.js` out of `landingforce.js`; `sim/vehicles.js`, `gen/shipkit/vehicles.js`; `sim/baseguns.js`, field gun, siege shell; domes and rigs for you; a debug fight | `simtrace` clean on a Bloom pilot's ground; `vehicles.test.js` (every way driven); `baseguns.test.js`: each defence hits what the table says and nothing of yours |
| 6. The fight | `sim/basefight.js` (waves, the attacker's fliers from `roleMix` with its side and never `surfaceMix`, the height of the town they keep over, jobs, tower, win, pay, breaking), the tower's bar in `ui/hud.js`, `messages.js`, the fall, `summarymodel.js`; `basefight.mjs` | `base.test.js`: `'fell'` on what still stood alone, an eighth for it and a quarter for the rest, gone once whole, the armour with it; `basefight.test.js`, with, over many seeds, every role of the attacking navy's mix coming at sectors 5, 8 and 12 (the Aegis or Tether at 8 and 12, its own alone), no creature, Reaver or ace, never past `WAVE_CAP` or 8 at once beside the dropships, and a gunboat, frigate and Tether flown five minutes over the whole town touching nothing; `basebands.test.js`; `baseperf.test.js`; `gpuframe` `basefight`; sounds in `soundcatalogue.js` |
| 7. When they come | `sim/baseattack.js` (cause, card, `settleAlone`), `advanceRun`, `sectorOptions`, `endRun`, warning and `Defend` on the map; Power, Workshop, Radar, tower armour, dome, beam tower and rig on sale; dying, ending the run and closing the page (`leavingLoses`); `basepace.mjs` | `baseattack.test.js`: each cause, six quiet over runs, the card's `leg` and `fight` kept, no draw of any card moves, `bossless`, `lastPlanet`, `lastBattle` as without it, the same result twice, a skipped tower never falls, a gun counted with its section, and §5's table: fixing on average within the pay; `run.test.js`; how-to-play |
| 8. Yard, school, Beacon | all three on sale: the yard in `sim/base.js`, stepped by `advanceRun` and `endRun` with `quiet`, its mark on the map, scaffolding and cranes; the school's one factor in `baseguns.js`; the Beacon in `basefight.js`; `sim/baseships.js` (the base's own roster, `baseThink`, `BASE_SHIP_FIRE`) with `world.js`, `wing.js` and `ui/hud.js` | `base.test.js`: cheapest first, the mark, a broken yard, Homes' limit, cleared sectors only, over runs, a visit counts none; the Beacon's ships all come beside a full wing, in the base's paint, for all four pilots; they reach dropships past 320, a third stay within 500 of the tower, your wing stays yours; `basebands` and `baseperf` again with both at III; `basepace` with a yard and without |

PRs 5 and 6 are reached by debug keys alone until 7, so main never holds half an attack.

**Stage 4: space, both, defending ships**

| PR | What, and files | Tests and tools |
|---|---|---|
| 9. Defending ships | Hangar, Medical bay and ships on sale, eight up at once and the rest in turn, in `sim/baseships.js`; `sim/world.js` `dockAlly` with the strip as home; broken, fixed, salvaged | `baseships.test.js`: never more than eight up, sixteen all get their turn, those waiting are not hit, one shot down comes back once; `basebands` again with sixteen and the bay at III, `baseperf` with eight and the Beacon's four; `squadmix` unmoved |
| 10. The space attack | `sim/basespace.js`, `cruiser.js` without a flagship and its gun; the base's ships up from the planet and back to it (`sim/baseships.js`, `dockAlly` with the planet as home), their line in the comms, engine sound; `gpuframe` `basespace` | `basespace.test.js`: up to eight rise 5 s after you, the next as one falls or dives, a hurt one comes back mended, none is lost on the planet; `basefight.mjs --kind space`; fleet battle `simtrace` clean |
| 11 (replaced by §14's steps). Both, either way round | the two legs in one (`foldLeg`, the base's roster and what it has used in it; its ships behind you through the clouds, down or up), the climb folded to `space` for a `fight` (`main.js`), the ceiling shut till the ground is clear, `first` drawn on the card's fork, the odds of §4, tuning over all three | `basefight.test.js`, for each order: nothing lost, used or broken in the first leg is back in the second; the dropships of the two legs add up to the table's and one; the pay the same. Ground first: the split of §4's table, no way up before the ground is clear and one after, those in orbit wait for you however long you take, one past you breaks one thing and never the tower, shot down up there counts those still waiting. `baseattack.test.js`: over many seeds half each, no other draw moved. A planet's own climb still goes to `orbit` (`simtrace` clean). `basefight.mjs --kind both --first space,ground` for §9's two orders side by side, bands for each; `basepace` over 40 runs; the owner's look |

Each stage makes a minor version. Stage 3 is the longest: plan on it being half the project.

## 12a. The store: what you own and what stands

*(Owner, 26 December: "we can buy as many as we want of each type, and put it on any slot right? Same goes for the ships, we can have say abc equipped to
fly when attacked right?"; to my outline of it: "Agreed on the inventory.")* Design only. What is marked Owner was in that outline; the rest are Rulings.
It is built after the defending ships (`base-ships`, PR 9), whose `sim/base.js` and `sim/baseships.js` it changes. It replaces, in §2, the zones of the
defences, "a whole thing can be moved, not sold" and the limits on *buying*; in §5, that the eight *best* ships count in a skipped attack; in §8, "16 at most, in the order bought". Pictures:
`docs/mockups/base-store/store.jpg` (`draw.mjs` beside it draws them again over the real game).

### The rules

| Rule | Why |
|---|---|
| **Own as many defences as you like; the Homes, the Power station and the Workshop limit how many stand.** Putting in and taking out is free, levels are kept *(Owner)* | the answer to who attacks is then a choice, not a purchase |
| **Any defence on any spot, but two** *(Owner)*: the wall's top takes flak gun, field gun, point defence and beam tower; the shield dome's generator stays inside | the wall's heads are narrow; a dome outside the wall would cover what comes |
| **Buying straight onto a spot is one click.** A price in a spot's list buys and places; a price in the store's own list buys into the store. A click on a row's name only tells of it | the simple case is shorter than today's two clicks |
| **Whatever stood there goes into the store**, whether what comes is bought, from the store or dragged from another spot | one rule for all three; no click loses anything |
| **Broken stays broken in the store**, and only whole things go from it onto a spot. What stands broken may be moved to a free spot, as now, or into the store, but not onto a taken spot | else taking down and putting back is a free mend |
| **It can be fixed there at the same price, improved, and mended by the Builders' yard.** The yard does everything else first, the store last, the cheapest first in each; a mark goes before all | a free mend should first be a stronger base |
| **`Fix all` is for all that is broken but the store**, ships too (only ships that were on duty can be broken). The store is fixed one by one | the button answers "is my base whole"; its price must not grow with spares |
| **An attack, a skipped one and the tower's fall break only what stands and who is on duty. The store and the reserve are never hit** | owning more must never cost more |
| **Taking guns down before an attack is allowed; it does not pay** | measured, below |
| **Anything in the store can be sold for a quarter of all it cost**, broken or whole, asked once more; what stands broken can be salvaged where it is, as now. No buildings, walls or armour | one number, the one salvage has; so low that trading guns is no game |
| **A section of wall that falls breaks the gun on it, as now.** That gun can be taken into the store and fixed there without its section | it cannot go back up till the section stands |
| **The two free guns are guns like any other.** A free one at level I cannot be sold; improved, it gives a quarter of what improving cost | they were never paid for |
| **Homes, Power station or Workshop broken: what stands stays and works, and can still be moved or changed one for one.** An act is refused only if it takes the number that stand, or the number that stand whole, above both what is allowed and what it was. So nothing more goes up, and a whole gun cannot take a broken one's place past the limit: fixing in the store is no way round. Fixing in place as now | the owner's rule, "what stands keeps working" |
| **Closed from `Go` till the fight is over, and in the dock while a run is on (it shows, as now). Open in the dock, on a visit, and before you go to defend** | by then the Radar has said where they land: moving a gun there is what it is for |
| **What comes, and how strong, goes by the sector and the war; never by the store.** Only *whether* one comes asks that you own something, and there the store and the reserve count (`worthTaking`) | or an empty base with a full store would never be attacked |
| **The town grows by all the defences you own**, the store too (`grownBy`) | else houses vanish as you take a gun down |

**Ships: one line, in the order they take off.** Own as many as you like, with a Hangar or without *(Owner)*. **The first whole ones in the line are on
duty, as many as the Hangar has places (2, 4, 8, 16); the rest are in reserve.** Eight at most fly at once; the next goes up as one falls. So there is no
mark to set, and none to go wrong in the save.

- A broken one is passed over and the first in reserve steps up by itself; fixed, it has its old place again.
- `Put on duty` gives a reserve ship the last place on duty, and who had it becomes the first in reserve; `To reserve` is the same the other way. With
  places to spare all are on duty and neither shows.
- **A broken ship is neither on duty nor in reserve.** With the Hangar whole, or none built, any ship can be fixed, however many you own.
- **Hangar broken:** its places count as built, so who is on duty stays, reserves and new ones step up; but no ship can be fixed while two or more are whole, as now.
- A skipped attack reckons with the first eight on duty, those who would fly first, not the best eight as now: the line decides in both.
- Reserve ships are under cover: not drawn, not hit, not in a skipped attack.
- A ship keeps its look wherever it stands in the line. Today its look goes by its place (`drawnAs(i, level)`), so moving it would repaint it: it is saved
  with a number of its own, one more than the highest in the line for a new ship.

**The Garage's vehicles** (`2026-12-26-ground-war-design.md`, 13d) are the same line: the first whole ones that fit its 2, 4 or 6 places are on duty, a heavy one takes two,
and one that does not fit is passed over for the next that does.

### Every gun in every place

Each new pair was fired in the sim from each spot, alone, at every way's stop before the wall, the landing grounds, three points at the tower's foot, and a
flier over each landing ground (`baseSim`, walls at III, 14 s each). Your guns' shots pass your walls and houses (`capitalEntry`, `own`) and stop only at the
tower and the ground. Every gun is narrower (9.2 at most) than its spot (11 to 13), so ways, wall and strip stay as clear as they are.

| New place | Of what is in its reach it hits | Must be mended |
|---|---|---|
| Inside: field gun, point defence, beam tower, rocket carrier | field gun 44 of 62, rocket carrier 77 of 105, beam tower 66 of 105 (on the wall today: 67 of 101): the tower hides nearly all the rest | **rocket carrier** |
| Outside: flak gun, point defence, smoke gun, missile battery, flak battery, beam tower | flak gun 38 of 39 on the ground (it fires steeply at fliers, everywhere), both batteries all, beam tower 55 of 68 | none |
| By the strip: field gun, siege mortar, repair rig, rocket carrier, missile battery, flak battery, beam tower | mortar and both batteries all, rocket carrier 32 of 47, beam tower 23 of 47, **field gun 1 of 12** | **field gun, rocket carrier, repair rig** |

- **Field gun by the strip.** The ground on that side lies up to 7 lower than the town, and its flat shot meets the rise. Stood 8 higher it hit all seven
  places tried. Mend: its shell goes up and comes down as the flak gun's does (`flakLow`, `fallTo`), by as much as clears the ground on its way: `riseOver`
  looks along the wall only and must look along `terrain.surfaceAt` too. Not a taller stand: every gun there would be on it.
- **Rocket carrier: it fires at what stands behind the tower**, and all twelve rockets end in the terraces: 1 to 5 such targets from each inside spot, and
  some from four of today's outside ones. Mend: `straight: true` in `GUNS.rocketcarrier`; `foeOf` then leaves such a foe to others.
- **Rocket carrier and repair rig by the strip drive over the pads** (within 3 and 0 of a pad's middle), through the ships that stand there. Mend: the pads shut
  to what drives (`gen/baseplan.js`; as built the aprons whole: `onApron`, §13).
- **A repair rig at s1, s2 or s3 comes only to the strip's own spots**: the strip's cutting shuts it off from the town. At s4 it comes to w1, w7, w8 and o6.
  No fault; the card of a rig that stands at the first three says `From here: only what stands by the strip`.
- **Not tried:** a smoke gun outside, and point defence inside or outside, against real shelling. By their reach (375 and 250) they cover the wall beside them.

### Is one gun the answer to everything?

Everything built, 26 of one gun at III (on the wall's eight: what may stand there), nobody firing, 8 fights each, on main of 26 December. The base's
strength alone is being raised elsewhere (18 to 20 of 24), so what counts is each beside the first row:

| Guns | Of the force destroyed, sector 8 and 12 | Things broken | Price of the guns |
|---|---|---|---|
| **The mixed base** (`BASES.full`) | **59% and 39%** | 2.6 and 3.3 | about 133,000 |
| Flak guns | 60% and 45% (won one of 16) | 12.5 and 15.0 | 42,900 |
| Rocket carriers, field guns on the wall | 38% and 28% | 2.4 and 2.9 | 106,700 |
| Siege mortars, field guns on the wall | 38% and 28% | 2.8 and 3.1 | 77,000 |
| Pop-up guns, beam towers on the wall (two more than allowed) | 34% and 22% | 13.1 and 13.3 | 111,100 |
| Missile batteries, flak guns on the wall | 24% and 16% | 14.4 and 14.3 | 102,300 |

- **What holds against one gun:** the attack is fliers, dropships and vehicles at once, and no gun but the flak gun does well at all three; beam towers, domes
  and rigs have limits of their own.
- **The flak gun is the doubt.** Twenty-six of the cheapest gun destroy as much as the mix, though four times as much breaks. It is hardly the store's doing (it
  may stand on 20 of 26 today), but the store makes it easy. If it still holds when this is built, its `fire`, or its worth against dropships, comes down. No
  new limit by kind: that is a rule the player would have to learn.

### What the save holds

```
progress.base = {
  …,                                                       // spots, lots, walls, tower, quiet, yard, fell, starts as they are
  store: [ { id: 'fieldgun', level: 3 }, { id: 'flakbattery', level: 1, broken: true }, … ], // `free: true` goes with a free gun
  ships: [ { ship: 'nightjar', level: 3, look: 4 }, … ],   // any number; the line itself. `look`: its own number, for good
}
```

- **Old saves lose nothing, and need no version number.** No `store`: an empty one. A ship without a `look` gets its place in the list, which is what it is drawn
  by today. Every spot a gun was allowed on still takes it.
- `mergeBase` puts into the store what it now pays back, a defence that can stand nowhere. A seventeenth ship stays in the line. `paidBack` remains for buildings
  alone. **It takes nothing down for being over a limit**, as now: Homes broken or salvaged leave more standing than they allow, by the rules. Limits bind acts, not saves.
- Keys: `store0` on, by place in the list, as ships have. Every act that takes a thing out of either list, or moves one in it, carries the yard's mark along
  (`marked` does so today for a ship salvaged only).

### The screen

The map and the one panel beside it, as they are. No new page, and no column for the store (tried: with a spot picked the store then stood on the screen
twice). The panel is 340 wide, not 300; the map loses 3% at 1600 by 900 and nothing at 1280 by 720, where its height sets its size.

- **The top line:** `Defences 9 of 18`, then two buttons: `Ships 8 of 8 on duty`, `In store 7`. The store is also what the panel shows with nothing picked.
- **Every list has the same two parts in the same order: `In store`, then `For sale`.** A row: sign, name, gold dots for the level as on the map, `×2` for two
  alike (kind, level, whole or broken), and under it what it hits, as now. One button at the right: gold `Place`, rose with the price, or `Fix 250`. Where it
  cannot be done, the reason stands in the button's place, as now (`Needs Power station II`).
- **Nothing picked:** what stands broken first, as now; then all of the store; then all twelve on sale, bought into the store. What was just bought is picked
  up at once, its places lit. With nothing in store, `Nothing in store.`
- **A spot picked:** what is in store for it, then what is sold for it. A spot of the wall says `On the wall: light guns only`, so that nobody misses the rest. A
  taken spot shows its gun as now (`Improve`, `Fix`) with `Take down`, then the same two lists; `Place` changes them.
- **Something from the store picked:** its places light up, free ones as a full ring, taken ones dashed; it hangs at the pointer. `Pick a lit spot. On a dashed
  one, the gun there goes into the store.` Lit is only what the rules above allow (`movesFor`): with no room left (18 of 18) the dashed
  ones alone. `Improve`, `Fix`, `Sell for 550`.
- **By mouse:** click, or drag: panel to spot, spot to spot, spot to panel to take it down.
- **By keys:** as now, and `T` takes down what is picked; `S` sells or salvages. Enter on a row does what its button does; on one of the store's own, with nothing
  picked, it picks it up: the arrows then go over the lit places only, Enter puts it down, Esc keeps it. `Tab` goes from the top line to the map to the panel.
- **The ships:** numbered in the line's order, then `Broken`, then `In reserve`, each with `Put on duty`, then `For sale`. The picked one opens where it is: an
  arrow up and one down, `To reserve`, `Improve`. Drag one up or down, or hold Shift and press an arrow. With sixteen on duty a thin line after the eighth says
  `Next, as those fall`.
- **Mid-run in the dock** it shows all of it, with no buttons, as now.

### What to touch

- `sim/base.js`: `ZONES` widened, all but the wall's row and the generator's. `newBase`, `placeOf`, `thingAt`, `put`, `record`, `marked` know `store0`. `keysOf` stays all
  that is owned; new `onDuty(base)`, the keys of the ships on duty in turn, and `standingOf(base)`, what an attack may reach: spots, lots, walls, armour, `onDuty`. `over` goes from `buy`
  at `store` and at `ship`; for a spot it gets what is replaced and holds the two counts of the rule above, all defences and each kind with a limit, in `buy`, `move` and `fix` alike. `ACTS`: `move` takes a store key as `at`, and `store` or a taken spot as `to`; `buy` at `store` or a taken
  spot; `salvage` a whole thing in the store; new `line` (`{ at: 'ship5', to: 2 }`). `fall` goes by `standingOf`; `fixOrder`, `brokenIn` and the yard's first round by
  `keysOf` without the store's; `fix` of a ship asks the Hangar only while it is broken. `movesFor`
  gives the taken spots as well. `mergeBase`; `sceneOf` passes `store` and who has which berth.
- `sim/baseattack.js`: `standing`, `guardOf`, `drawBroken` by `standingOf`, `flown` the first `UP_MOST` of `onDuty`; `worthTaking` by `keysOf`, as it is.
- `sim/baseships.js`: `createBaseShips` takes `onDuty` in turn: berth, `keeps` and beat by the place on duty, `broken` still by the place in the line; `drawnAs` by `look`.
- `gen/baseberths.js`, `render/base/parked.js`, `render/base/showing.js`, `berthsIn` in `render/base/build.js`: berths by the place on duty; the burnt ones on what berths are left. There are sixteen, and `berthOf`
  fails past them: it must never be given a place in the line.
- `gen/baseplan.js`: `onApron` in `drivable`; `grownBy` counts the store, and takes a state without one (`BASE_STATES`). `sim/baseguns.js`: `GUNS.rocketcarrier.straight`, `fieldgun` by `riseOver`. `sim/world.js`: a field gun's
  falling shell, beside `flakLow`.
- `ui/basemodel.js` (`panelOf`, `offers`, `shipOffers`, `lineOf`, `roomLine`, the `top` of `baseMapModel`), `ui/basemap.js` (`draw`, `drop`, `startMove`, `perform`, the pointer and key handlers), `.bm` in
  `index.template.html` (`#visit .bm` is 340 already).
- The Garage, if it is in first: `vehicles` as the ships' line; if not, its PR uses `onDuty`.

### Tests

Written first, in the files that are there:

- `base.test.js`: buying to the store past every limit; store to spot, spot to store, spot to a taken spot, each keeping level, `free` and `broken`; after 2,000 random acts
  nothing owned is lost or doubled; nothing broken goes onto a spot; no act on a base at its limit raises the count; Homes broken: whole for whole works, one more does not, nor a whole one for a broken one; seventeen ships and one broken: it can be fixed; a gun
  off a fallen section is fixed in the store; sold for a quarter, a free one at I not at all; `Fix all` leaves the store; the yard does the store last; the mark follows its
  thing through every act; `fall` spares store and reserve; who is on duty at each Hangar level, with broken ones in the line, and after `line`.
- Old saves: each of `BASES`, with ships, through `mergeBase` as today but for `store: []` and `look`, and the same again the second time; what had no home is in the store; an over-full base
  with its Homes broken, or salvaged, stays standing.
- `baseattack.test.js`: 400 skipped attacks never name a store key or a reserve ship; the attack on a base with a full store is the same, card for card; an empty base with a full
  store is still attacked; **on the full base, taking the guns down first costs more to fix than leaving them.** (Ships cannot be put away while there are places for them.)
- `baseships.test.js`: they go up in the line's order; of twenty owned, sixteen on duty, four never fly.
- `baseguns.test.js`: `spotFor` takes the first area that has a gun, which widening `ZONES` changes: name the spots. New: **every gun, from every spot it may stand on, hits what
  its table says it hits**; a field gun from s1 to s4 hits each way's stop in its reach; a carrier never picks what is behind the tower; nothing drives over a pad.
- `basemap.test.js`: one click from a price to a gun that stands; the same acts by keys; two alike are one row; the reason in the button's place; the ships' line by Shift and
  arrow; nothing to press while `readOnly`.

### What to measure

- **Taking the guns down first** *(measured on `base-ships`, 400 skipped attacks each, mean cost to fix)*: everything built with 16 ships 1,900 as it stands, 6,400 with
  the guns away; a middle base 650 and 2,600; after a tenth run 590 and 1,440; the first small one 280 and 400. Again once the attack's sizes are in.
- **"Everything bought", for the owner's 18 to 20 of 24,** means every *place* full of the best at III: 26 defences with the limits of the Power station and the Workshop used up, the
  wall, the tower and the buildings at III, sixteen ships on duty, the Garage's six places. What lies in the store counts for nothing. `BASES.full` is that mix but for one of its
  three rigs and its ships: settle once, by measuring, which gun stands where.
- `basefight.mjs --hands away --bases full --sectors 8,12 --seeds 1-24`, and beside it the same base with one gun everywhere, a row for each kind (the tool needs a new `--all <gun>`; `--plus` only
  adds). **No base of one gun may win more than the mixed one.** With ten guns and an average pilot at sector 8 *(12 fights each)* all won here: the mix with 0.8 things broken,
  the others 1.7 to 3.0.
- `basebands*.test.js` hold as they stand. `withMore` spreads over more spots now, so earlier `--plus` figures cannot be set beside new ones.
- `basepace.mjs`: what a skipped attack costs a base with nothing in store and no reserve must not change.
- Drawing: no draw more in the scene. The panel with 40 different things in store redraws in under 8 ms.

**Size:** two PRs, both full tier, each a minor version. First the rules, the save, the ships' line and the mended guns, on today's screen (about 550 lines with tests), safe alone: more is
on sale for each spot, and a gun can be put on a taken one. Then the screen (about 500).

## 13. Built

### PR 1: the place

`gen/baseplan.js` holds the land, 26 spots (`i1` to `i8`, `w1` to `w8`, `o1` to `o6`, `s1` to `s4`), nine lots (`l1` to `l9`), eight
sections (1 to 8), the strip, three landing grounds and eight vehicles' ways. `render/base.js` draws the base from a state shaped
as §8's save, plus how it is seen (`pads`, `dark`, `shields`, a lot's `mending`, `tower.hurt`): `show(state)` redraws only the
pieces that changed, `rest()` frees the GPU in a run. The approved look's code is in `render/base/`. Behind the title and the
hangar your ship stands on the strip over the free start. Shift+B in the dock steps through the free start, a middle base, the
full one and a broken one; `npm run shot -- base --gpu` takes them all (drawn by
software it works too, slowly); `gpuframe` has `base` and `basewall`.

Rulings:

- **The Medical bay's sign is a capsule**, half pink, half grey, on its roof. No cross.
- **Your ship stands near the strip's end** (70 short of it), seen by a still camera over its shoulder, so the drop and the cloud
  show. As you launch the camera swings toward behind the ship while the light takes the screen, and holds still with less
  motion chosen. Where the take-off starts is PR 2's to choose.
- **Section 1 of the wall has no way to it:** the strip's cutting lies before it. The other seven are each reached from the landing
  ground they face, section 4 from two.
- **Two things that fill the town moved a little** (the market, one group of houses): they stood in a lot's corner.
- **The ground, sky and noise are painted by the GPU** when the base is made, from the look's own rules: made by the page's code
  they took two seconds. The patches of grass and heather lie elsewhere than in the pictures, and look the same.
- **Trees stand only where nothing ever will**, so a purchase moves none; those on the terraces follow the town.
- **Every spot, lot and pad shows from the start**, as the approved picture has it.
- A gun's level shows no difference yet, nor does the tower's armour: neither has been drawn.

Measured at 1728 by 1000, ratio 2, with other builds running: the full base takes 6.2 ms a frame on High from the strip, 7.3 over
the wall and up to 8.0 from out over the drop (Low 1.5 and 2.4); broken it costs no more. The page is ready about 0.7 s later
than before; coming back from a run takes about 0.15 s more. The title still draws nothing while it waits, and a run holds
none of the base on the GPU.

### PR 2: the take-off

`sim/takeoff.js` is the flight and its parts (`strip`, `dash`, `air`, `cloud`, `space`), your ship's alone: the run's sim is not
stepped till sector 1. `sim/basesolids.js` marks the drawn triangles in a grid, in steps. `main.js` has a mode `takeoff`; space over
the base is a sim of its own with a fixed seed. `sim/base.js` holds `starts`, and grows with PR 3. The old launch out of the dock is
gone from `jump.js`. Three sounds: the engines lighting, the lift, the cloud. Rulings are in §7.

- **The page answers first:** the base is made in steps behind the title and fades in, its shaders compiled without waiting. The
  title is ready in 0.38 s (1.41 before, on the same machine), the base in sight at 1.6 (1.41).
- **The sky closes behind you:** its picture had a seam due south, never seen from the hangar.
- **Drawing it:** the nearest pieces first, and no shadow looked up where the sun cannot reach. High, 1728 by 1000 at ratio 2, best of
  six with other builds running: strip 6.5 ms, over the wall 7.4, low among the buildings 6.8, from out over the drop 7.8. Low: 2.7 at
  most. An empty picture of that size takes 5.4.
- **Late frames** (`jumpframes --launch`, each launch the first of its browser, in turn with main's; other builds running): eight
  flights low over the city, 17 ms at worst in six and 33 in two, our code taking 2 ms of those frames; eight with Boost held, 17 in
  five and 33 in three. Main's launch beside them: 17 to 150.
  What held frames up was the next scene in the making, which was given a few ms of ours a frame and nobody counted the GPU's: up
  to 11 new programs sent in one frame, some 2 to 8 ms each in its process, and what draws first with a program done all at once as
  the cloud began to close. Now at most two programs go in a frame and a sky's or a planet's noise takes one of its own
  (`warmup.js`), each program is asked for its errors and uniforms before its first draw, and what comes last is taken a part at a
  time with nothing but cloud on screen. One frame in there may still take 25 to 50 ms: a first draw cannot be split.
- **Heat:** a second of it low round the tower takes the GPU 512 ms at 60 frames, a planet's city 508.
- **The dome was burnt out on Low:** its light was turned into the screen's colours before it was added. High looks as it did.
- **What you have not built is not there:** until PR 3 that is the free start, the tower, the town and empty pads.

### View city

The owner asked for it, the dock's panels covering nearly all of the base. `render/base/orbit.js` holds the camera,
`ui/cityview.js` the screen (mode `cityview`); `base.view` is set each frame, so `view.js` is unchanged.

Rulings:

- **The camera only circles the middle of the city**: 240 to 500 off, 20 to 56 degrees up, and no more than 230 above the
  middle, as higher it is in the cloud and washed out. No flying.
- **It draws at the dock's cap** (30, or the display's if chosen) while anything moves. The slow turn lasts 60 s; then it asks
  for no frames until touched. Land not yet built is drawn until it is. With less motion it is there at once and never turns.
- **For a computer only** (owner): mouse and keys, nothing for touch.
- **The dock's foot takes two lines**: credits and side, then the buttons with Launch at the right.

Measured at 1728 by 1000, ratio 2: `gpuframe`'s `basecity` (farthest and highest) 7.7 ms on High with the strip at 6.1 and
the wall at 7.3, and 8.5 with the machine loaded, when the wall itself read 8.2. `heat`: turning 30 frames and about 280 ms of
GPU a second (the shop: 30 and 60); at rest 0.

### PR 3: the base in the hangar

`sim/base.js` holds every price, limit and act (buy, improve, move, fix, `Fix all`, salvage, break, fall) and `mergeBase`;
`ui/basemodel.js` and `ui/basemap.js` are the build map, on the dock's Cairn tab. What is bought stands in the scene behind the
hangar and in View city, and the town grows. On sale: Homes, the wall, and the nine defences that need no other building.

Rulings:

- **A row is picked, then bought** (`Buy` under its line), as the approved picture and the Shop have it; §3's "a click buys" would
  spend on a slip of the mouse. From the keys, up and down then Enter, as written.
- **The town grows with every level bought**, defences and wall too, the two free guns aside. The greenery and houses that fill
  it are a piece of the scene of their own, so a purchase redraws them and what was bought, nothing else.
- **The field gun is drawn now** (`fieldgun` in `gen/shipkit/ground.js`), as it is on sale; what it does in a fight is PR 5's.
- **The two free guns salvage for a quarter of what was paid to improve them**, their first level for nothing. Fixed, they cost by
  their levels, the first as 300.
- **The credits stand in the dock's foot alone**, not over the map as well; PR 4's map, which has no dock round it, needs them there.
- **Spots and lots are drawn as small as the approved picture has them**, so that no two run into each other.
- **Odd sums:** a price to fix is rounded up and salvage down, so no rounding ever pays.
- **`Fix all` stops at the first thing the wallet cannot pay**, passing over what may not be mended (a gun on a broken section,
  more defences than broken Homes allow). Its figure is the whole list's.
- **The tower's armour breaks only as the tower falls**; `breakAt` leaves it.
- **Not shown yet:** the count of ships (none are sold till PR 9) and `N` with the yard's mark (PR 8). The save keeps both.
- **Mid-run the tab shows the base as saved**, with nothing to press.
- Esc goes back a step at a time and then to the tab you came from.
- **A section of wall is picked by its line or the small square on its longest side**, clear of its gun's spot.
- **`Reset progress` takes what was built** with the credits; the take-offs taught stay.

Measured at 1728 by 1000, ratio 2, High: `gpuframe`'s `base` 6.6 ms (main 6.6), `basecity` 10.1 (main 9.1, in turn, the machine
busy). A purchase holds the page 40 to 80 ms, the Homes about 120, with nothing on screen moving.

### PR 4: the visit

`sim/visit.js` holds the run's own base and what a visit pays; `sim/takeoff.js` the way in beside the way off; `ui/basevisit.js` puts
the one build map over the whole screen. In `main.js` `visit = { left }` keeps the sim of the sector left, and all that reads or
ends the run goes by `behind()`; the cards dealt stay as they were. `landing.js` has one crossing, one glide and one price for the
hull, used by a capital's bay and the strip alike. The dock's Cairn tab, mid-run, shows the base as the run has it.

Rulings:

- **The `Cairn` line counts the hull mended there too**: it is what the visits cost.
- **No speed is refused at the strip.** §3 has the bay's rule, under boost speed; but Boost in line is the skip, so it brings you down.
- **The way in is from out over the drop, and the ship is turned round as it is set down**, as in a bay, to take off the way it came.
- **`run.base` is empty until something is bought**, so an old run and one with no visit bank the base as saved.
- **The quick way in is told once a run**, in the comms, and nothing else is said.
- **The same choices can be picked sooner after a visit** (0.6 s) than out of a sector.
- **The base's pictures are painted a strip at a time**: whole, the sky alone held the GPU over 100 ms in the tunnel.
- **Leaving the page during a visit ends the run**, as anywhere else in one.
- **The sound button stands at the end of the build map's top row** on a visit: the map keeps M for moving a thing.

Measured on High, the machine busy with other builds: `gpuframe`'s `base` 6.8 ms, `basewall` 7.6, `basecity` 8.3, `basedrop` 8.0.
`jumpframes --visit`, four visits: 13.8 s in with hands off, 3.6 s from the click with Boost held (2.3 s of it held); no part lost
more than 3 frames, and the ordinary jump after each no more than 1.

### Three touches after

- The cliffs' lip is drawn 1.2 under its place (`sinkRim`): the ground's triangles sag below `topAt`, and the rock showed
  through them in white flakes. What a ship keeps clear of is taken before, and is unchanged.
- View city comes to 120 (was 240); nearer than 260 it looks at the ring the defences stand on, on your side of the tower.
- What the hangar buys for the base is stood a part of a frame at a time (`base.showing`; the next one, `finish` or
  `rest` runs what is left).

### PR 5, first half: the defences fight, and dropships for any fight

`sim/baseguns.js` stands every whole defence on its spot (`standHigh`, on the wall as high as its section), says whom it shoots
(`GUNS`, `foeOf`: nearest first, but whoever you are shooting stays the mark; twice a second, one gun a step) and what its level is
worth. `sim/baseground.js` is the grass as the fight's ground, with the ways a rig may drive. `sim/dropships.js` is `landingforce.js`'s
glide, landing and lift, what is set down handed in. `sim/basefight.js` is the attack so far, on Tab+A alone; its
vehicles were stand-ins till the attackers' own came (below).

Rulings:

- **A gun of yours fires as its pilot's side does** (energy, kinetic or acid); with no side, kinetic. Its hull is the same whoever you fly for.
- **The sector makes a base gun stronger as it does a wingman**, at half the raiders' rate (`wingGrowth`), hull and damage both.
- **The field gun's first numbers**: reach 380, a shot every 3 s for 32, at 420. **The siege mortar's**: reach 700 (830 since `cairn-wider`), no nearer than 60,
  every 6 s for 45. Its blast and what it does are PR 6's, below.
- **A pop-up gun's shell and a carrier's rockets fall when their mark is on the ground**, so that they clear the wall.
- **A base's smoke gun lays one cloud at a time over what is being hit**; raiders lose what is in it, your guns see out of it.
- **Your dome** stops what is fired from outside it, theirs alone. What is fired under it goes on, both ways. It comes back though a raider was
  under it only once that one has left.
- **A rig works on a wall gun from the ground below it**, where its way comes nearest, and reaches every gun of the yard and the wall
  within its 200 but these: from `i2` those at `i3` and `w1`, from `i3` that at `i2`, since houses part the two small yards beside the
  strip. One outside the wall mends only what is outside, and the wall from there.
- **Your bolts pass your base's own missiles and shells**, where a side's bolts elsewhere shoot down any.

Left to PR 6, with the wall, houses and tower as things that are solid and break: raiders keeping their height over the town and going
round the tower (§4), the rig's mending of wall and buildings (its rule is by what stands in the fight, and they do not yet), the
raiders' orders, and winning and losing. EMP, flares and acid clouds are not held back by your dome yet.

Measured: `gpuframe` on High, everything built, eight fliers and three dropships, 7.1 ms from over the strip and 7.5 from over the town
(2.8 on Low). The step at its fullest is 1.3 times the busiest boss fight's, a full fleet battle's 1.6 to 1.8.

### PR 6: how hard the ground attack is

Where this differs from §4, this holds. Numbers are in `basefight.js`, `vehicles.js`, `baseguns.js` and `groundcrew.js`.

- **Bigger**: a dropship more at every sector, `min(8, 4 + ⌊(s − 4) / 2⌋)`: 4, 6, 8 at 5, 8, 12 (§4's split of "both" is one more too);
  3, 5, 5 since `dropship-shields`. The first comes 20 s after you, a lot every 95 s (100 before), or 60 s (48 before) after the last is gone. **Two that come together land on different grounds.**
- **Raids on the base itself** (`RAIDS`): as many raids as there are lots of dropships, a group of fliers each (two from sector 7), one after another
  from the start and ahead of the groups that come for you, go for the tower, a gun and a building in turn. So at 12 the last lots come with none.
  Each raid drops 12 shells between them of 60, as a siege gun's: a shot, yours or point defence's, brings one down,
  a dome stops it, smoke spoils its aim. Then they fight as the others do. One you hit turns on you for 4 s. They are what a fight costs whoever
  flies it: an average pilot shoots nearly every dropship down before it lands, so nothing a squad does ever reached him.
- **Numbers**: a dropship 1.75 times an ordinary one's hull; vehicles 150, 110, 110, all growing at the raiders' own rate. A tank's shell 20, a siege
  gun's 50 every 5 s (0.6 of that since `dropship-shields`). Fliers every 20 to 30 s, not 16 to 24. Smoke hides guns and buildings from vehicles too, never the tower.
- **Your guns lay on what you shoot.** They turn to a dropship or vehicle you have hit before one nearer, and for 8 s do 0.65 of their damage to it, 0.05
  to the rest (`SPOTTED_FIRE`, `BASE_FIRE`; 0.45 and 0.045 since `dropship-shields`, and see PR 9); a flier takes them whole. With one number no setting let the base do its part of a fight you fly and
  yet fall when nobody does. **Shown**: a broken ring in your side's colour round what they lay on, for as long as they do; the first time, the comms say
  `YOUR GUNS FIRE AT WHAT YOU HIT`.
- **The tower**: a hit does a quarter while you fight whoever fired it (hit in the last 25 s), 1.3 times its damage from one you have not hit, six
  times from a tank at its foot or a dropship over it left alone for 25 s. **Shown**: 15 s before that the comms say `TANK AT THE TOWER · DRIVE IT OFF`
  (or `DROPSHIP`), and it pulses in a ring on the radar till you hit it. The radar over your base wears each side's mark, your guns in your colour.
- **Your repair rig mends the tower too** *(Ruling of the coordinating session: §2 said never)*: a repair gives it 8% of its hull over 5 s, hit or not,
  once it is under four fifths (`BASE_REPAIR`), and never past whole. The rig goes to the worst hurt thing, but to the tower first when that is under
  half. It works from the foot of the terraces, so only from the yard, and not from spot `i3`, whose way out between the houses is too narrow.
- **Your siege mortar** aims where the most of a squad would be in its blast of 36, and did 0.3 of its damage to those you have not hit (any other gun
  0.05; since `dropship-shields` it is as any other gun). With the tower between it lobs high over it: its shells used to burst on the spire.
- **A hit on the tower keeps its worth when whoever fired it has been shot down meanwhile.** Once the fight is won nothing of the base breaks.
- **Defences changed**: your repair rig reaches 320, waits 1 s and mends twice as fast; your point defence fires every 1.2 s, not 0.35 (it stopped every
  shell); rocket carriers hit 1.4 times as hard.
- **Limits changed.** An average pilot in level III gear has twice a stock ship's fire, and wins whatever a stock ship can win 8 times in 10. So the
  ceilings on wins are gone, and what a won fight costs is held instead: with the usual base about 1 to 2 things broken for an average pilot and 1.5 to
  3 for a weak one, fewer than skipping it breaks, the tower ending at 50 to 85%. The weak pilot's floors are 70, 70 and 60, the average's 90, a
  good one's in stock ships 80 at sector 5 and 70 at 8, no ship and gun under 50. "At most 55%" is of the first five minutes, and the tower must fall
  inside about six.

| Measured, 40 fights a cell, seeds 5001 on (`tests/tools/basefight.mjs`) | 5 | 8 | 12 | Wanted |
|---|---|---|---|---|
| Won, usual base: weak / average, of 100 | 100 / 100 | 98 / 100 | 93 / 100 | 70, 70, 60 / 90 |
| Broken in a won fight, usual base: weak / average (skipped: 3.2, 4.4, 4.3) | 1.8 / 1.2 | 2.6 / 1.4 | 3.2 / 1.8 | 1.5 to 3 / 1 to 2 |
| The tower's hull at the end: weak / average | 96 / 96% | 77 / 84% | 80 / 86% | 50 to 85% |
| Everything built, average: broken; the tower | 0.2; 100% | 0.4; 94% | 0.8; 90% | 0.5 to 1.5 |
| The base's share of an average pilot's won fight: usual / everything | 7 / 14% | 14 / 21% | 30 / 31% | 15 to 30 / 30 to 50% |
| A won fight's middle length, average, usual base | 145 s | 213 s | 282 s | 150 / 180 to 300 s |
| Nobody fighting, everything built: destroyed in five minutes; the tower falls at | | 51%; 263 s | 33%; 259 s | 55%; 360 s |
| Sitting out, everything built with its two rigs: lost, of 100 | | 100 | 100 | 90 |

- **The stock ships**, a good pilot, each first gun, 40 fights a cell: 87 of 100 at sector 5 (the worst 63), 83 at 8 (the worst 60), a Mattock's
  scatter gun both times.
- **Not held, by little:** the average pilot's tower at 12 (86%), the weak one's things broken there (3.2), and everything built breaks 0.2 and 0.4 at 5
  and 8. **Not held:** at sector 5 the tower ends at 96%: a second group there cost the stock ships 20 wins in 100. The base's share at 5 and 8 is
  under 15%, and with everything built under 30% there.
- **What more of a kind is worth**, three more at sector 8, two at 12 (one of the last two), 40 fights a row: things broken by a weak pilot, 2.6 at 8 and
  3.7 at 12 without, the tower 79 and 68%, won 98 and 90. Chance is about 0.4 of a thing, 4 of the tower's hundred, 5 of the wins.

| | Broken at 8, 12 | Tower at 8, 12 | Won at 12 |
|---|---|---|---|
| Missile battery | 1.3, 2.0 | 82, 82% | 100 |
| Flak gun | 2.8, 2.9 | 79, 74% | 98 |
| Flak battery | 1.9, 3.1 | 78, 70% | 98 |
| Shield dome | 2.0, 2.6 | 75, 69% | 93 |
| Smoke gun | 2.1, 2.9 | 75, 70% | 98 |
| Pop-up gun | 2.4, 3.2 | 76, 71% | 98 |
| Field gun | 2.4, 3.9 | 74, 73% | 98 |
| Rocket carrier | 2.7, 3.5 | 75, 74% | 98 |
| Point defence (one at 12) | 0.7, 2.4 | 86, 77% | 95 |
| Beam tower (one at 12) | 2.0, 2.9 | 79, 71% | 93 |

  The rig and the mortar were changed after that table (above) and measured again, three more, 40 fights a row, against the same fights without:

| Weak pilot at 8, 12 | Broken | Tower | Won |
|---|---|---|---|
| Without | 2.7, 3.3 | 77, 80% | 98, 93 |
| Repair rig | 2.6, 3.0 | 85, 79% | 98, 93 |
| Siege mortar | 1.9, 3.0 | 75, 80% | 95, 93 |

  Each helps past chance at 8, the rig the tower and the mortar what breaks; neither does at 12, where the usual base has a rig and a mortar, nor for an
  average pilot. Both do less than a missile battery or point defence.
- **The scripted pilots** come round level, run down a tank at the tower first, shoot a flier that keeps by them, brake onto a
  target and, their shield down, turn off the line of whoever hits them, as this repository's other hands do. They do not know a raid from other fliers.
- **The ground's grid reaches 840 out**, not 570: ships beyond it asked the noise at every step. The fight's step is the busiest boss
  fight's own; the grid takes 40 ms longer to lay, in steps no longer than before.
- **Frames**: `gpuframe` on High, everything built and at its fullest, 7.4 ms from over the strip and 7.8 from over the town (2.8 on Low).

### PR 7: when they come

`sim/baseattack.js` holds what brings an attack, its card, and a skipped one; `sim/run.js` `atWarp` is the one place a fight is settled and an
attack offered, and `advanceRun` and `endRun` go through it, so skipping, ending the run and closing the page settle alike. The run has its own
copy of the base from launch. In the page: `starwake.anger('hegemony')` brings a navy at the next warp; shots `baseattack` and `baseskip`.

Rulings:

- **What you do to a navy in the quiet brings nothing**, where the attack would come before the six sectors are up. Kept for later instead,
  attacks came one in 8.5 sectors in long runs; so they come as §4's table has them.
- **Every attack is on the ground** until PRs 10 and 11. Where it is fought is drawn all the same, on the card's own fork (`drawKind`), so no
  later draw will move. "Both" drawn before sector 7 is ground.
- **The card says on which landing grounds they come down, in turn** (`fight.from`), and the fight keeps to it: a Radar station II tells it, and the
  build map numbers them.
- **Bought** means anything but the two guns given, as they were given.
- **A base fight won** counts as a boss downed for the ship's mastery and the side's standing, and a point of standing more.
- **The base's place on the warp map is the choice `Defend Cairn`** while one is offered, in place of a visit: its build map does what a visit does.
- **In the tunnel** the run is still in the sector left, as at any warp: closed there, on the way to defend, the attack is skipped.
- The line in the Cairn tab, `Nobody has come for it yet.`, is gone; after a fall it says how long they stay away.

Measured with `tests/tools/basepace.mjs`, 600 runs a cell:

| One attack every … sectors (runs that see one) | Compact | Hegemony | Bloom | No side |
|---|---|---|---|---|
| Runs that clear 2 to 7 | 14.9 (37%) | 14.8 (37%) | 12.1 (46%) | 12.1 (46%) |
| Runs that reach sector 4 to 10 | 12.3 (57%) | 12.9 (54%) | 10.4 (68%) | 11.0 (62%) |
| Runs that reach 8 to 14 | 10.2 (89%) | 9.8 (93%) | 8.8 (97%) | 8.9 (98%) |

§5's table with PR 6's dropship more, and no defending ships yet (they are PR 9's): fixing stays under the pay everywhere.

| On average | `F` | `G` | Broken | Fixing it | Pay for defending |
|---|---|---|---|---|---|
| Homes I, the free guns and four more, sector 5 | 8 | 6 | 3.8 of 7 | 380 | 750 |
| Usual, sector 8 | 12 | 20 | 3.4 of 25 | 1,000 | 1,350 |
| Usual, sector 12 | 16 | 20 | 5.5 | 1,670 | 2,150 |
| Usual, sector 14 | 16 | 20 | 5.6 | 1,730 | 2,550 |
| Everything, sector 8 | 12 | 81 | 1.1 of 43 | 1,190 | 1,350 |
| Everything, sector 12 | 16 | 81 | 1.9 | 2,090 | 2,150 |
| Everything, sector 14 | 16 | 81 | 1.9 | 1,990 | 2,550 |

Ten runs with every attack skipped and paid for at once: 2,750 of 55,900 earned with a usual base (clearing 2 to 7), 4,350 of 86,400 with
everything built (reaching 4 to 10): 5% each.

- **Each defence says what it hits** (the owner, 26 December: "it needs to be clear what it shoots (ground or air or both)"): beside its name in
  the list and on its panel, `HITS GROUND`, `HITS AIR`, `HITS GROUND AND AIR` with a small vehicle or ship, or `STOPS SHELLS AND MISSILES`, read from
  the guns' own table (`basemodel.js` `hitsOf`), so a gun that changes says so by itself. The dome, the smoke gun and the rig carry none.
- **Broken tower armour gives nothing** till fixed: the tower stands at its bare 3,000.
- **A skipped attack is told once**, out of a jump trap where one is on the way.
- **A button that must wait says only what for** (`Fix Wall 2 first`).

Not built: the tower's two armours are bought and count, but are not drawn.

### The attackers' vehicles, the flak gun on the ground, larger dropships

The owner, 26 December: "Can we have D for hegemony and E for Compact? And have the stalker as a fourth vehicle"; "Can we have the flak gun
also shoot ground as well?"; "The drop ships look kinda bad too. Can we enhance it?" The stalker and the dropships' own new models are builds of
their own (below).

**Built.** Six models in the ship kit: the Hegemony's `shipkit/breakers.js` (tracks, a ram, big turrets), the Compact's `shipkit/lances.js` (they
hover), their common parts in `vehicleparts.js`, all named in `vehicles.js`. Each is planned as big as it is drawn (`shipplan.js` `planVehicle`), its shots leave
the mouths it is drawn with, and its guns turn: a tank's light gun rides its turret (`pivots.js` `on`).

Rulings:

- **They drive at their own size**: a lane ends short of the tower's foot; a siege gun holds where it has room to turn round; one waits longer beside
  another that stands across; a tank that queues shoots the wall where its lane goes through. Two squads come to one landing ground at least 95 s
  apart while the first lives.
- **The flak gun** (`baseguns.js` `FLAK_GROUND`, `flakLow`): fliers and dropships first, even while you shoot a vehicle; with none in its reach, a vehicle
  within 380. A shell every 1.2 s that hurts all within 14 of its burst: about 3 each at level I, 42 on what you have hit yourself (`damage` 8, 5 since `dropship-shields`: about 2 and 18; then `GUNS.flak.fire` and `baseFire`). It is weaker against one tank than the field gun and worth something against three. It leaves
  as steeply as it must to pass over the wall, from the yard or the strip. Its barrels come down to 11 degrees under level, on a mount of its own
  (`planBaseFlak`): flak guns elsewhere, and the Bloom's spitters, are as they were. The flak battery and the missile battery stay for the air alone.
- **An attack's dropship is 45 big** (now `shipplan.js` `LANDER_RADIUS`: see "The dropships in the fight"; 21 to 23 on a Bloom pilot's ground, where `simtrace` finds nothing changed), and is hit on its hold, its
  engines, not in a ball round it. Its hull is 2.1 times
  one of those, not 1.75: twice as big, it is hit more. The three landing grounds are level for its length (`baseplan.js` `topAt`); its three
  vehicles stand under it as it sets them down.
- **Shot down, a vehicle lies where it was hit** (`fallen.js` `LIES`): the three largest pieces of its own hull, black, on the ground, burning and smoking for 26 s, so gone before
  the next squad comes by. Scenery: nothing meets it. Hurt, it smokes and burns as ships do. A tank's gun is heard as a shell, a siege gun's as a mortar, a flak tank's as flak.
- **All that comes is built in the jump** (`basefight.js` `brings`, `raidersahead.js`), so nothing is built mid-fight.
- **A vehicle shoots only at whom it sees**: cloaked, in smoke or out of reach, you are dropped at once, by a turret too.
- Vehicles destroyed are not in the Encounters record (the stand-in trucks were).
- **Balance**, 16 fights a row beside main on the same seeds; main first, then this. Every limit in `basebands*` holds as it was. Tuned: the flak's shell 11 to 8, the
  dropship's hull 1.75 to 2.1 (without it everything built, alone, destroyed 58% at sector 8, over its 55).

| Hands, base, sector | Won of 16 | Length (s) | Destroyed by the base | Tower left | Broken |
|---|---|---|---|---|---|
| Average, the two free guns, 5 | 16, 16 | 144, 149 | 5, 6% | 98, 96% | 0.9, 0.4 |
| Weak, usual, 5 | 15, 16 | 157, 174 | 18, 18% | 93, 95% | 1.6, 1.3 |
| Weak, usual, 8 | 16, 14 | 237, 266 | 29, 36% | 78, 68% | 1.9, 2.7 |
| Weak, usual, 12 | 16, 16 | 321, 337 | 36, 50% | 85, 83% | 2.4, 2.9 |
| Average, usual, 5 | 16, 16 | 144, 150 | 5, 4% | 100, 100% | 0.8, 0.8 |
| Average, usual, 8 | 16, 16 | 213, 225 | 10, 19% | 83, 83% | 1.4, 1.4 |
| Average, usual, 12 | 16, 16 | 290, 299 | 27, 23% | 86, 86% | 2.4, 2.3 |
| Good, usual, 5 | 16, 16 | 141, 140 | 5, 3% | 100, 100% | 0.4, 0.1 |
| Good, usual, 8 | 16, 16 | 199, 202 | 2, 1% | 88, 89% | 0.8, 1.2 |
| Good, usual, 12 | 16, 16 | 263, 266 | 3, 11% | 89, 88% | 1.6, 1.7 |
| Average, everything, 8 | 16, 16 | 207, 214 | 31, 34% | 93, 93% | 0.4, 0.4 |
| Average, everything, 12 | 16, 16 | 278, 286 | 29, 36% | 92, 93% | 1.1, 0.9 |
| Nobody firing, everything, 8 | 0, 0 | | 47, 50% | 0, 0% | 4.6, 4.6 |
| Nobody firing, everything, 12 | 0, 0 | | 35, 34% | 0, 0% | 4.4, 4.5 |

- **Cost**: 4,840 to 6,718 triangles near, 2,128 to 2,902 far. `gpuframe` on High at the fight's fullest: 7.3 ms from over the strip, 8.5 from over the town (main 7.4, 8.6). Seen from
  the side away from the sun on the pale landing ground: 4 to 14% near black, L* 44 to 60, 14 to 21 off the ground's own tone (a convoy's floor is 15: the Compact's tank and
  siege gun are at it).

### The dropships in the fight

**Built.** An attack's dropships are `planLander` (`gen/shipplan.js`: radius 45, foot 17), worn and lit as big ships are, solid by their own hull, flying or landed; the older dropship is the Bloom
pilot's landing force's alone. `sim/lander.js` is what one is in the fight: `ship.lander` holds how far it is open (`act`), its `cargo` and the parts shot `off` it.

- **Landing** (`sim/dropships.js`, given a `stand`): `glide`, `settle`, `unload`, `shut`, `lift`. It comes in from any side its air is clear, as every dropship does, and turns over the last 6 s of its
  glide and the first 4 of its descent to stand along the way its load will drive; opens over 1.5 s standing, and shuts when the last of them is clear, not after a set time: about 15 s on the ground for the Hegemony's (one behind another), 9.5 for the Compact's (abreast). The Bloom pilot's is as it was.
- **The load** (`sim/vehicles.js`) drives out of it down its ramp, in turn, and does not fire till it is out.
- **Parts** come off when the hits near one add up to its share of the hull (`HOLDS`: a gun 0.12, a fan 0.18, an engine 0.22, the jaw 0.3, the deck 0.4). A gun off is silent; the Hegemony's roof gun
  does not fire low ahead over its open jaw. The Compact's deck shot off before its load is out takes the load with it, paid as if destroyed (`spill`), and the dropship lifts and fights on.
  An engine or fan off slows it by a fifth (each) as it comes down, lifts and fights; coming down and lifting it hangs 0.16 rad low on that side, level on its legs (`limp`).
- **Shot down** it breaks in its own three pieces (`cuts`), falls, and lies burning on the ground (`render/fallen.js`); its landing, and any wreck's fall to the ground, are heard.
- **Why it turns**: at first each came in straight along its load's way, which is always from beyond the landing ground: out of reach of the base's guns and of whoever stays by the base (mean 505 to 1,062
  off the pilot, against 398 to 698), and half as many were shot down before they landed. A good pilot in a stock ship then won 72 of 100 at sector 5 where the old dropship gave 91 (120 fights each). From any
  side again: 90.6, shot down 4.6 (480 fights; the old one 91 and 5). How long the load is safe in the hold is worth nothing there that shows (76 with it out at once).
- **A frigate sent at the base** kept 300 to 450 off what it was after, and its shells reach 300: most were never dropped. It now keeps 150 to 250 off (`FRIGATE_BOMBS`). At sector 5, with the old dropship,
  that moved no figure (240 fights: 90 won of 100 for 89); the base with its two free guns alone at 12 is won about 4 times fewer in 100 for it (288 fights: 48 and 52).
- **The Compact's hold is solid as it flies** (`solids.room`), empty or loaded, till its deck is off: every gun is laid on a ship's middle, and that was the open air between its hulls, so about one level
  shot in eight went through it, and the load, drawn there, was never hit. That was what made the base with its two free guns alone so much harder at 12: against the Compact it was won 23 times in 100
  for the old dropship's 54, against the Hegemony as often as ever (142 fights each). Now 48 of 100 in all, 49 on main (288 fights each).
- **`DROPSHIP_FIRE` stays 0.6**: with the yard, school, Beacon and `ON_TOWER.alone` 6 the base alone, everything built, destroys 53% at sector 8 (96 fights; 49 at 0.7; the limit is 55), 35% at 12.

| Won, with the usual base | 5 | 8 | 12 |
|---|---|---|---|
| Weak; average; good (32 fights each) | 97; 100; 100% | 94; 100; 100% | 97; 100; 100% |
| Good, every stock ship with each first gun (264 fights; without the Starwake 240) | 89%; 88% | | |

- **What a step costs**: whoever leaves the base, and the raiders after you, fly past the 1,440 out the ground was kept to, where each height was worked out anew, up to 300 a step: it is now kept, as it is asked for, to
  2,400 (`baseground.js`; the arena ends at 2,000). `baseperf` holds the dearest of eight attacks to the limit it held one seed's to: how much is up as one fills is chance, and seed 3 no longer fills.
- **What a dropship's end costs**: a loaded one shot down took one frame of 50 to 57 ms in the browser, its deck shot off 26 to 30. A cut hull now costs a quarter of what it did (`cutMesh`: the corners by one matrix a
  part), for every ship; the load is cut one vehicle a frame, and falls away by itself. Now 16 to 25 and 6 to 16.

### The stalkers, the fourth vehicle: the models

The owner, 26 December: "have the stalker as a fourth vehicle (use the current one for hegemony and make one for compact)"; of three drawings for the Compact's, "Let's do H
for the stalker"; on how it passes the wall, "jet leap". It comes alone in a dropship; the guns can hit it in the air.

**Built** (in the fight: the next section): both in `shipkit/stalkers.js`, so `planVehicle(rng, 'compact', 'stalker')` plans one as it does a tank. Their legs are `shipkit/legs.js`: a foot that is
down stays on its spot of ground whatever the speed, in a straight line. The leap is numbers, `shipkit/stalkerleap.js` `leapAt(rig, t, out, rise)`: 4.9 s from standing still 27 outside the wall to standing 27
inside, in the air from 1.0 to 3.9 s, every corner of either at least 2 over an 18-high wall.

- **Dials** beside the other vehicles': `walk` (units), `stride` (0 to 1, how high feet lift), `low` (units sunk; less than 0, risen), `tuck` (folded), `jet` (jets swung down). The body is drawn
  where it stands: whoever walks it, or stands it folded, lowers it by `sunk(rig, state)` for its feet to be on the ground, and adds `dips` to `low` for the bob of its walk;
  `leapAt`'s `up` has that taken off already. The view's `walkOn` (`actors.js`) counts every unit its mesh moves as walked: a stalker's `walk` must leave out its leap and its bob.
- **The Hegemony's** is the one there was, its turret raised 0.6 and its hips 0.25 further out, so its guns go round over its knees.
- **The Compact's** is drawing H, with the light gun every tank has added on a bridge over its breech, and its two jets lying back along its flanks till it leaps.
- **Folded for the dropship**: the Hegemony's 11.8 wide, 11.4 high, 15.8 long in a hold 17.2 by 12.6 by 54; the Compact's 12.1 by 12.6 by 21.8 on a deck 38.2 by 25 with 14.8 over it.
- **Cost**: 6,546 and 7,822 triangles near, 2,856 and 3,414 far (their tanks 6,444 and 4,840 near, 2,190 and 2,128 far); one comes alone.

### The stalkers in the fight

**Built** (`sim/stalkers.js`; `vehicles.js` drives it as the others; `render/stalkerlook.js` draws its legs, jets and dust):

- **When**: one in an attack from sector 7, two from 10 (`STALKERS_FROM`), drawn on a stream of its own, never among the first two loads nor two running. It comes alone,
  folded, in a dropship that would bring three vehicles, and counts as three: in the pay, in what is left of an attack you leave, and among the twelve that drive at once.
- **Its numbers**: hull 720, 1,000 since `dropship-shields` (a tank has 150, and it comes in place of three vehicles), speed 10 (a tank 9). At 340 and 8.5, as first built, a usual base with nobody helping it broke all of twelve set down before they leapt; now 7 of 12 leap.
- **Out**: it unfolds in 1.6 s where it stands in the hold, then walks out as the others drive. It takes a way that nobody of theirs is on, when there is one, and the middle of
  it, or as near as its legs have room. Its pace comes and goes over 0.7 s.
- **At a whole section** it stands 27 out. If nobody of theirs is where it would land it crouches, and holds that, jets lit, for 2.2 s inside the leap's own 4.9: 3.2 s from the first sign of it to
  its leaving the ground *(Ruling: the leap's own crouch, 1 s, is no warning)*. The wall falling meanwhile, or a second leg lost, it does not leap. Once off, it always lands inside.
- **In the air** (2.9 s) it is no ground target (`grounded`): your batteries, your wing and the base's ships may take it, field guns, mortars and rocket carriers not. What the shop says of each defence holds.
  Its light gun fires on; its great guns wait. Domes and shields stop its shots and yours as they do for any vehicle; no vehicle is stopped by a dome.
- **Shot down there** it falls the way it was going and lies burning. It harms nothing where it lands, as no wreck over the base does *(Ruling: the best answer to it must not cost you)*.
- **Inside** it goes for the guns in its reach, then the tower, walking its way at half pace while it fires on a gun. At the tower's foot it does as a tank.
- **Legs** *(the models' section said none; the brief asked for it)*: a leg takes the hits whose line passes through it, and comes off at 28% of the hull. One off: 0.55 of its pace, and it still leaps. Two: it
  lies where it is, fires on, at the wall too, and burns out: a whole hull lasts 30 s, paid to whoever took the second leg. Without that it held up all who came behind it.
- **Feet**: drawn, a foot that is down stays on its spot of ground however the body turns over it (`stepGait`); the leap and the bob are no part of its walk.
- **Said and heard**: `THEY'RE COMING OVER THE WALL` in the comms for the first of an attack only; its jets whine up through the crouch, roar as it goes, and it lands with a thud. Shot down in its crouch,
  the whine stops (`audio.cut`).
- **Its dropship shot down, it gets out** *(coordinator's ruling: nearly all were shot down in their dropships, so none was seen)*. The ship breaks up, or the Compact's deck is shot off; the stalker unfolds as it
  falls clear, lights its jets, brakes, and comes down with dust, with 0.4 of its hull, a leg off if the last blow was 15% of the ship's hull or more. It fires nothing on the way, and is hit there by you and by
  the guns that hit ships. Vehicles go with their ship as before. Numbers: `BAIL` (`sim/stalkers.js`) and `FALL` (`stalkerleap.js`).
- **Where**: never inside the wall. Below about 70 up it cannot brake and is lost with the ship. Its ship would have flown on for 2.5 s: if that is within 260 of a wall that stands, it lands 27 out from it and
  springs over 0.75 s after it touches down; else it lands on a way in, 150 or more from the wall, and walks *(Ruling: those that landed far out were all shot before the wall, 0 leaps in 48 fights)*.
- **The spring's warning** runs from the moment it gets out: the comms line and the whine, never less than the 3.2 s a crouch gives; with less, it does not spring.
- **What is paid**: a dropship that held one pays 2.5 of its 4, and the stalker the other 1.5 when it is shot. What gets out counts as half a stalker. Said once an attack: `A STALKER GOT OUT · COMING DOWN`.

**Balance** (`basefight`, the same 32 seeds a row; 16 with nobody fighting): with no stalkers, with stalkers lost in their dropships, and now that they get out. At sector 5, where none comes, every row is the same.

| Pilot, base | Sector 8: won | Broken | Sector 12: won | Broken |
|---|---|---|---|---|
| weak, usual | 30, 30, 30 of 32 | 2.4, 2.7, 2.7 | 31, 30, 30 of 32 | 2.9, 3.0, 3.3 |
| average, usual | 32, 32, 32 | 1.4, 1.4, 1.4 | 32, 32, 32 | 1.7, 1.7, 1.9 |
| good, usual | 32, 32, 32 | 1.0, 1.0, 0.9 | 32, 32, 32 | 1.3, 1.3, 1.4 |
| weak, full | 32, 32, 32 | 0.4, 0.4, 0.4 | 31, 31, 31 | 0.9, 0.9, 1.0 |
| average, full | 31, 31, 32 | 0.4, 0.4, 0.4 | 32, 32, 32 | 0.7, 0.8, 0.5 |
| good, full | 32, 32, 32 | 0.2, 0.2, 0.2 | 32, 32, 32 | 0.8, 0.8, 0.7 |
| weak, as it starts | 3, 3, 4 | 2.8, 2.8, 2.8 | 0, 0, 0 | 2.9, 2.9, 2.9 |
| average, as it starts | 29, 28, 28 | 1.4, 1.4, 1.4 | 13, 14, 13 | 2.5, 2.5, 2.5 |
| good, as it starts | 32, 32, 32 | 1.1, 1.1, 1.1 | 31, 31, 31 | 1.7, 1.7, 1.7 |
| nobody, full: the base's share of them | 55%, 53%, 54% | 2.4, 2.9, 2.9 | 35%, 34%, 34% | 2.6, 2.4, 2.4 |
| nobody, usual: the same | 14%, 14%, 14% | 2.6, 2.6, 2.6 | 22%, 21%, 21% | 4.2, 4.1, 4.1 |

With half its hull left, not 0.4, the average pilot on a starting base at 12 won 10.

- **One load alone, nobody answering** (six fights each): a stalker breaks 0.8 things on a usual base at 8 (three vehicles 0.2), 0.7 at 12 (0.7), 0.7 on a full one at 12 (0).
- **How many are met** (`stalkerseen`, 32 fights a row, usual base; fights in which one got out of its dropship as it was shot down, and in which one leapt or sprang over):

| Pilot | Sector 8: got out | Over the wall | Sector 12: got out | Over the wall |
|---|---|---|---|---|
| weak | 14 | 11 | 27 | 14 |
| average | 24 | 10 | 29 | 14 |
| good | 23 | 4 | 31 | 5 |

  Before, none leapt in 32 fights of an average or good pilot; now one does in 33 of 128.

### The top wider: more room for the ground battle

The owner, 26 December, after a film round Cairn: "A little small on the ground battle area."

| | Before | Now |
|---|---|---|
| The top, as a circle of the same area; east to west; north to south | 953; 1,018; 922 | 1,184; 1,345; 1,086 |
| From the tower to the brink, on the three sides an enemy lands on; by the strip | 508 to 526; 374 to 400 | 672 to 688; the same |
| Ground outside the wall; of it on those three sides | 493,000; 366,000 | 881,000 (1.8 times); 745,000 (2 times) |
| A landing ground's middle from the wall: east, north, west | 125, 134, 128 | 260, 304, 260 |
| A tank's drive to the wall | 128 to 262 | 261 to 400 |

Rulings:

- **The brink stays close by the strip**, so all the new room lies where the enemy lands. The strip ends where it did (356 out), and with it the drop
  before your ship, the roll, the bay a visit glides into and the view of both. A longer strip would have been a longer roll with less to see past it.
- **Nothing that stands moved**: the town, the wall, the lots and all 26 spots. No gun spot was added outside.
- **The hills near by stand back** from the wider lower table (none within 140 of its foot). Past 1,160 the land is as it was.
- **Nothing grows within 32 of a way** outside the wall (a lane's 24 and half a vehicle): trees used to stand on them.
- **Hardly more is drawn**: as many trees as before (620, 84 of them in the yard), so thinner outside. Grass is about as thick as it was: 17,000 tufts stand, not
  11,000, but only those near you are drawn (2,300 at the most, 1,900 before). The ground's picture and the shade reach further, as fine as before; the shadow's frame is cut to
  the land as the sun sees it (5,120 by 3,072, not 4,096 square): as sharp, with fewer texels.
- **What a ship keeps clear of** (`basesolids.js`) reaches 720 out, not 570: the new cliffs are as solid as the old. It takes no longer to lay.
- **The siege mortar reaches 830**, not 700: every landing ground from anywhere in the yard, as before. The other guns reach what they did, so each of them covers
  fewer landing grounds: a squad is met on its way, not as it sets down.
- **The build map shows all of the land.** Its marks keep their size against the land, so they are a sixth smaller across the sheet and about a quarter on the screen.
- **Tanks** (`vehicles.js`): the second of a squad stops before a whole wall 24 behind the first (both much further off since: "Tanks stand off the wall"), one waits a little sooner beside another (`BESIDE` 13, not 11), and one
  that turns to a gap joins that lane past whoever has dug in beside it, and no longer turns back first. With longer lanes two came abreast more often and
  touched; they did on main too, on seeds its tests do not fly. Now none touch in 36 fights of four squads, looked at every step.
- **No speed or timing was changed**: the fight is as long as it was.

**Balance**, the same seeds on the vehicles' branch and here, 24 fights a row with the usual base, 16 with everything built; before, then now:

| Hands, base, sector | Won | Length (s) | Destroyed by the base | Tower left | Broken |
|---|---|---|---|---|---|
| Weak, usual, 5 | 24, 23 of 24 | 174, 165 | 20, 11% | 95, 93% | 1.4, 1.1 |
| Weak, usual, 8 | 22, 24 | 268, 265 | 36, 34% | 70, 75% | 2.3, 1.6 |
| Weak, usual, 12 | 24, 24 | 339, 346 | 49, 39% | 81, 83% | 2.5, 2.8 |
| Average, usual, 5 | 24, 24 | 148, 151 | 5, 4% | 99, 99% | 0.9, 0.8 |
| Average, usual, 8 | 24, 24 | 224, 221 | 18, 17% | 83, 81% | 1.4, 1.4 |
| Average, usual, 12 | 24, 24 | 293, 303 | 24, 24% | 85, 88% | 1.9, 1.8 |
| Average, everything, 8 | 16, 16 of 16 | 214, 217 | 34, 35% | 93, 95% | 0.4, 0.4 |
| Good, everything, 8 | 16, 16 | 202, 205 | 14, 11% | 96, 94% | 0.3, 0.3 |
| Nobody firing, everything, 8; the tower falls at | 0, 0 | 259, 270 | 50, 53% | 0, 0% | 4.6, 3.5 |
| Nobody firing, everything, 12; the tower falls at | 0, 0 | 254, 264 | 34, 37% | 0, 0% | 4.5, 3.7 |

The scripted pilots shoot most dropships down in the air, so they gain little by the room.

**Frames** (`gpuframe`, High, ms a frame, the best of 12 to 14 in turn, before and now): from out over the drop 7.5, 7.4; over the city 7.8, 7.7; at the wall 7.3, 7.4; in the streets
6.7, 6.7; the fight at its fullest, from over the strip 8.2, 8.3 and over the town 8.6, 8.3.
The wall, the streets and the fight were read before the review's fixes; after them, on a busy machine, each was again the same as before within the noise.

### PR 8: yard, school, Beacon, the tower's armour (base-works)

- **The yard steps at the gate**, so a visit shows what it mended; the sector you hold the base in counts as one. What a skipped attack
  breaks waits for the next. The cheapest goes first unless one is marked; a mark that cannot be mended yet waits. It mends armour too.
- **The school** hurries a gun's mind and barrel; not the repair rig or the dome generator. It added nothing against what you had not hit yourself;
  since `dropship-shields`, and the owner's word that everything built should hold by itself, it does.
- **The Beacon's ships** are the base's own (`sim/baseships.js`), in no place of the wing, and pay nothing: 1, 2, 3 by level, not 2, 3, 4. A dropship
  takes of their fire what it takes of the base's guns': most once you have hit it, less till then.
- **An enemy left alone at the tower** does it twice the harm it did (`ON_TOWER.alone` 3 to 6). At 3, with all the above, everything built destroyed 64% of
  the force alone at sector 8; the limit is 55%. Their ships' fire at 0.3 of a wingman's gave 63%; no Beacon at all 55%, no school at all 61%: what they buy the base is time,
  more than kills. At 4, 4.5 and 5 it was 60, 57 and 52%. So the works' own figures stayed.
- **The armour**: plates round the blades' feet and a shield outside each at II; a second tier, a collar and four ribs at III. Never over the heart.

| 24 fights each (seeds 5001 to 5024) | The wider top | With the four works |
|---|---|---|
| Nobody firing, everything built, sector 8: destroyed in 5 min; the tower falls at | 50%; 261 s | 44%; 235 s |
| The same, sector 12 | 33%; 256 s | 31%; 230 s |
| Hanging in it, everything built, sectors 8 and 12: lost | 24 and 24 of 24 | 24 and 24 of 24 |
| Average, everything built, sectors 5, 8, 12: won; the base's share | all; 22, 23, 29% | all; 33, 33, 44% |
| Average, usual base, sectors 5, 8, 12: won; the base's share | all; 5, 13, 27% | all; 5, 15, 27% |
| The same: things broken; the tower left | 1.4, 1.5, 1.9; 94, 83, 88% | 1.4, 1.5, 1.7; 94, 84, 88% |
| Weak, usual base, sectors 5, 8, 12: won | 24, 24, 23 | 24, 22, 24 |

(The usual bases have neither school nor Beacon: only what an enemy left at the tower does, and the way out below, can change them.)

- **What a step costs**: with the Beacon's ships and a school the fullest attack took 2.8 to 3.1 times the prism's fight, its limit twice. Half of a step went on two things that are not these
  works', and both are put right for all: past 840 from the tower every height was worked out from the land's noise, and since the wider top the raiders turn out there, so the ground is
  now kept to 1,440 out, as fine as before, what is past 840 as it is asked for (`baseground.js`); and every ship over ground flew its way out ahead, 28 steps of it, at every step (`ai.js` `pullUp`). One found now stands for three
  steps while the ship is further over the ground than it flies in 1.4 s, on every planet. At 0.6 s one wing in 200 flights touched the ground; at 1.4 none does. Now 1.8 times, and 1.3 to 2.0 over five such attacks: PR 9's eight ships have little room.

An attack defended leaves 910 to 1,050 credits more than one skipped with a yard at any level (420 to 1,280 without): `basepace.mjs`.

**Frames** (`gpuframe`, High, ms, the best of 8, the wider top and now): over the wall 7.4, 7.4; View city 7.9, 7.9; in the streets 6.6, 6.6; over the drop 7.6, 7.7. The yard's
scaffolding 7.4. The fight at its fullest with the Beacon's three ships 8.2 and 7.9 (8.3 and 8.3 on the wider top without them).

### The dropships' shields, and a base that holds by itself (dropship-shields)

The owner, 26 December 2026: "Can we have the drop ships have more shield? So it can at least have a chance at dropping lol." And, told the base won 22 of 24
fights with nobody firing: "if all is bought, then we need to make it win 18-20 fights without me. There is a reason for the upgrades we are spending so much
on, right?"

**Built.** `sim/lander.js` `shieldFails`, `basefight.js`, `render/landershield.js` over `render/shieldshell.js` (the Storm Fort's bubble, its shell now shared).

- **The shield** is 12 times an ordinary dropship's (`DROPSHIP_SHIELD`; it was 2.1). It never recharges, and fails for good when it is shot through or as the
  hold begins to open: on the ground, tanks rolling out, its hull takes your shots at once. An EMP or a penetration missile strips it whole. **Shown**: a pale shell that ripples
  where it is hit, thins, gutters where it was last hit under 45%, and tears away with a sound of its own (`shieldTears`). It costs 0.2 ms a frame on High.
- **Fewer of them**: 3, 5, 5 at sectors 5, 8, 12 (`drops`, five at most), for most now land with three to fight each. A lot every 95 s, or 60 (48 before) after the last
  of the lot before is gone.
- **Their vehicles hit 0.6 as hard**; their hulls are as they were. Raid shells 12 a raid at every sector to 12.
- **The force stays** (`forceAt`: 8, 12, 16), so what a skipped attack breaks is as it was. *(Ruling: by the dropship it would have cost a third less at 12.)*
- **The base's guns**: 0.045 of their damage on what you have not hit (0.05 before), 0.45 on what you have (0.65), one number for every gun: the siege mortar's
  own 0.3 is gone. The Gunnery school now counts in full on what you have not hit.
- **Flak is not the answer to everything**: on the ground its shell does 5, not 8. A flak gun at III on every one of the 26 spots, all else built and nobody firing, had won
  13 and 5 of 24 at 8 and 12 beside the mixed base's 14 and 11; now 4 and 0 of 32 beside 16 and 14.
- **A stalker's hull** is 1,000, not 720: it now comes out of a dropship on the ground, a whole walk from the wall, where it used to fall near it.
- **Which of two vehicles is ahead** is told along the way they share (`rank`), not by whose lane is shorter, and one that still
  drives is given a unit more room: with walls that last longer two tanks touched where their
  lanes close up, in 2 of 12 fights.
- **A siege gun stops no nearer a wall than 29**, not 24: on the way to section 8 its hull swung into it.
- **Limits changed on the owner's word**: §4's table, for everything built and no other base: alone it may now hold; with an average pilot its share of the force has no
  ceiling (it was 52%); his own floor of 40% still holds, at 42%. *(Ruling of the coordinating session: the second follows from the first.)*

**Balance** (`basefight`, 32 fights a cell, before and now; sectors 5, 8, 12):

| Pilot, base | Won, of 32: before | Now | Things broken, all fights: before | Now | Dropships landed: before | Now |
|---|---|---|---|---|---|---|
| weak, usual | 31, 30, 29 | 31, 28, 28 | 1.8, 2.7, 3.6 | 3.3, 3.2, 2.6 | 17, 36, 31% | 74, 93, 90% |
| average, usual | 32, 32, 32 | 32, 32, 32 | 0.6, 1.4, 1.8 | 0.9, 1.9, 1.5 | 5, 6, 13% | 44, 61, 67% |
| good, usual | 32, 32, 32 | 32, 32, 32 | 0.3, 0.9, 1.3 | 0.6, 1.6, 0.9 | 0, 0, 2% | 15, 24, 33% |
| weak, the two free guns | 28, 1, 0 | 29, 0, 0 | 0.5, 2.9, 2.9 | 1.3, 2.9, 2.8 | 22, 49, 62% | 76, 98, 100% |
| average, the two free guns | 31, 28, 10 | 31, 28, 8 | 0.4, 1.4, 2.7 | 0.4, 1.8, 2.2 | 4, 14, 28% | 40, 72, 93% |
| average, everything | 32, 32, 32 | 32, 32, 32 | 0.1, 0.4, 0.7 | 0.2, 0.5, 0.4 | 2, 4, 6% | 29, 41, 48% |
| nobody, usual | 0, 0, 0 | 0, 0, 0 | | | | |
| nobody, everything but the ships | 13, 0, 0 | 32, 16, 14 | | | | |
| nobody, flak at III on all 26 spots | | 31, 4, 0 | | | | |
| good, every stock ship and first gun, of 132 | 120, 119 | 112, 117 | | | 33, 47% | 97, 98% |

- **Past §13's wish, and not held by a limit**: a weak pilot's fight breaks 3.3 things at sector 5 and 3.2 at 8 (1.5 to 3 wanted), at 5 a little more than skipping it (3.2).
- **What a gun is worth**, added to the two free ones, an average pilot at 12, won of 32, before and now: none 13, 8; two missile batteries 24, 24; two rocket carriers 16, 28; two
  mortars 20, 22; two flak 13, 19; three pop-ups 15, 19; three field guns 14, 12; three beam towers 12, 8 (they reach little on their own). At 8 the free guns win 28 already, and field guns,
  mortars or flak alone beside them made it 20 to 24 (not explained). The whole usual base takes the pilot from 8 to 32 at 12.
- **What his ship takes a minute**, average, at 12: 147 with the free guns, 42 with the usual base, 30 with everything (71, 22, 18 before).
- **Stalkers over the wall** (`stalkerseen`, fights of 24 in which one leapt; sectors 8, 12): weak 8, 10 before and 15, 15 now; average 9, 11 and 6, 7; good 4, 4 and 3, 4. Leaps a fight,
  all three pilots together: 0.70 before, 0.85 now.

### PR 9: the defending ships (base-ships)

`sim/baseships.js` (the roster), `gen/baseberths.js` (where each stands, and its ways), `render/base/parked.js` (how they stand), `ui/basemodel.js`, `ui/basemap.js`.

- **Where they are.** The first eight stand on the pads by the strip, two a pad; the rest in the Hangar's halls beside it (in and before the Hangar till base-taxi, below). Each is drawn as its own kind and level, lamps for the level;
  one broken stands burnt, smoking, with scaffolding while the yard is on it. All of them are two draws.
- **In the fight** they roll off the strip one after another, eight up at most, the rest in turn as others fall or come home. One badly hurt comes round over the drop, lands on the strip, goes back to its
  place, is mended there with sparks off it, and goes up again. With a Medical bay one shot down flies again, once.
- **They are there for what flies.** *(Ruling)* A dropship or vehicle takes a hundredth of their fire (`SHIP_ON_FORCE`), and no more when you have hit it: with the guns' own share, eight ships
  swarmed whatever the pilot shot at and left him 35 to 38% of the force, under his floor of 40. A flier takes 0.15 of a wingman's (`BASE_SHIP_FIRE`; 0.75 was the plan's).
- **What they are worth to a base nobody flies for is the tower.** Without them a dropship whose squad is gone, circling over the town, took three quarters of its hull (0.74 a fight at 8 and at 12, 6 fights each);
  with them, under a quarter (0.22): it takes whatever is nearest, and eight ships about it were nearer. So one of those bought counts as 1.33 times as far off to it (`PRESS_SHY`); one the Beacon
  brings, as the tower falls, as any ship. At 2 the base held 14 times of 24 at sector 8 where at 1 it held 21 or 22 (20 fights each); at 1.45 18.8 at 8 and 18.5 at 12 (96 fights each).
  *Known:* so what they do for such a base is draw fire. They go for the nearest that flies, a dropship too, whose hull they hardly mark: some three fifths of their time with nobody firing. Sent at the other
  fliers first, the base held 10 of 24 at 8 and 12 at 12 (24 fights each), as without any ships, and six times the harm to dropships did not mend it (10.5 and 13.5, 16 fights each). So it stays.
- **Everything built, nobody firing** (the owner's 18 to 20 of 24), over 96 fights at each sector, seeds 501 to 596: 20.3 of 24 at 8 and 19.3 at 12; without its ships 10.5 and 11.8 (10 to 14; seeds 401 to 496).
  Runs of 48 fights differ by one and a half by chance, of 24 by two.
- **At most four guns turn to what you hit** (`LAY_MOST`), the rest stay on what is nearest to them, it too once it is that: without a limit you had 32% of the force at 12.
  *Open:* an average pilot over everything built does 43% of it himself at 8 and 39% at 12 (48 fights each, seeds 501 to 548; his floor: 40, held over the two together). What holds it down at 12 is the guns' own pace, which the
  owner's 18 to 20 sets. Two guns gave 47 and 41% (seeds 601 to 648), but 38% over the 20 fights of `tests/basebandsfull.test.js`, which asks 40.
- **What a gun is worth** is asked of 48 fights each in `tests/basebandsships.test.js`, not 12, the limits as they were: over 12, two beam towers left the tower at 0.28 where none did too; over 48, at 0.43 against 0.24.
- **They wear out:** 0.45 of a wingman's hull of their kind (`BASE_SHIP_HULL`), so that they come home to be mended and those that wait have their turn. At full hull none was ever lost and the base held 21 to 23 of 24.
- **The strip is shared:** with several hurt at once a landing and a take-off take turns.
- **The base held**, none of its ships is lost any more.
- **In the shop** they have one place on the build map, south of the pads: those owned, those on sale, a page each. Each says it hits air, as each defence says what it hits.
- **A skipped attack:** the first eight on duty guard (the best eight till base-store), and are at most half of what breaks.

**Why two guns were weak, and what they are worth now.** The measure had been wrong, not the guns: it stood guns on the wall of a base that had no wall, where the shop sells none and the fight stands
none, so three beam towers were no gun at all and three field guns were one. `withMore` now stands a gun only where the shop would, and `walled`, the free two behind a wall at I, is
what guns on the wall are measured beside. That one lone field gun made it worse at 8 was chance: one gave an average pilot 15.0 wins of 24 where none gave 15.5, over 48 fights each, and one lone flak gun, which had read three wins worse over seeds 1 to 48, read two and a half better over 49 to 96. Two things were wrong in the game all the same:

- **A gun that hits both ground and air spent itself on dropships' shields**, nearly all of which is lost as the shield fails on landing. A dropship in its shield now counts as six times as far off to a
  beam tower or a pop-up (`SHIELDED_FAR`); a flak gun still takes what flies first.
- **A beam tower did too little for 1,400**: two gave an average pilot at 12 three and a half fights of 24, three flak guns at a third of the price six and a half. It burns twice as hard.
- **A field gun's hit does a quarter more** (`fire` 14, 11 before) and a flak gun's at the ground too (`FLAK_GROUND.damage` 6.3, 5 before): three field guns gave a pilot one and a half fights of 24 at 12. At 17 a flak gun was
  worth a seventh of one against a tank; it is held to a fifth at least.
- **What the base does by itself keeps pace with the sector:** `BASE_FIRE` is 0.0192 times what the sector makes of the attackers' hulls (0.033 at 8, 0.038 at 12: 0.029 to 0.037 at each were flown; it was 0.045 at every one), so that everything
  built but its ships wins about half at 8 and at 12 alike. On what you have hit it is 0.345 (`SPOTTED_FIRE`, 0.45 before; 0.3 with the store, below): with the ships up his own share of the force had gone under 40%.

An average pilot behind a whole wall at I with the free two guns (the beam tower's `fire` then 4), 48 fights each, seeds 501 to 548, fights won of 24:

| more guns | none | 3 field guns | 2 beam towers | 3 pop-ups | 3 flak guns |
|---|---|---|---|---|---|
| sector 8 | 16.5 | 20.0 | 21.5 | 23.0 | 20.0 |
| sector 12 | 9.5 | 15.5 | 13.5 | 18.0 | 17.5 |

The usual base, an average pilot, sectors 5, 8 and 12: all 144 won, the base does 13, 36 and 48% of the force (48 fights each), 32% over the three (35 at most).

### The store, first half: the rules, the save, the ships' line, the mended guns (base-store)

§12a's first PR; its screen is the second. `sim/base.js` (the rules and the save), `sim/baseattack.js`, `sim/baseships.js`, `gen/baseberths.js`, `sim/baseguns.js`, `ui/basemodel.js`, `ui/basemap.js`.

- **One limit rule** (`over(base, after)`) for buying, moving and fixing: an act is refused only if it takes the number that stand, or that stand whole, above both what is allowed and what it was.
- **Who is on duty is read, not kept:** `onDuty` is the first whole ships of the line, as many as the Hangar has places; `standingOf` is what an attack may reach. *(Ruling)* In the course of one
  attack it is who was on duty as it began: the reserve steps up for the next, or a fight that shot four down would have broken four more that never flew.
- **The yard's mark** is on the thing itself and found again wherever an act has put it, not counted along the list.
- **Berths go by the place on duty** (`berthsOf`), the burnt ones on what berths are left; a ship is drawn by its own `look`.
- **A defence of an old save that fits nowhere** goes behind what is in the store. Only a second building of a kind is still paid back.
- **Field gun:** `groundRise` looks along the ground twice a second and the shot leaves up over it (`projectiles.js` has a `fall`); where the ground is clear it flies as it did. By the strip it now hits
  13 of 13 of what it takes (2 before), outside 37 of 37, inside 45 of 47, on the wall 43 of 44.
- **Rocket carrier:** `straight`; it hits all it takes, from every spot, and leaves a quarter to a third of what is in its reach to others.
- **What drives by the strip** *(Ruling)* keeps off the aprons whole, pads, slopes and the ways ships roll on, and goes round behind them (see base-taxi). As long as pads stood one behind the other that shut the only way along the strip, and each ship's own place alone was shut.
- **Misses left**, named in `tests/baseguns.test.js`: a field gun at i3 and i6 at the tower's west foot (its shot grazes the tower), at w3 at the stop right under it, a beam tower at s1 at the west ground (a
  beam is straight). A smoke gun outside and point defence in its new places against real shelling are still not tried.
- **On today's screen:** with nothing picked the panel is the store and what is sold into it; a spot lists `In store`, then `For sale`; `Take down` (T), `Sell` (S), `Place`; the ships in three parts, each
  with `Fly sooner`, `Fly later`, `To reserve` or `Put on duty` on its page. `Ships` and `Store` along the top open their lists. Take off stays in sight under a long list.
- **Left to the second PR** was built in `store-screen` (below).
- **Taking the guns down before a skipped attack** costs more to mend than leaving them (400 attacks each): everything built 6,200 against 1,900, a middle base 2,400 and 700, after a tenth run 1,300 and 550, the
  first small one 400 and 280. What skipping costs a base with nothing in store (`basepace.mjs`) is the same to the last figure.
- **Any gun on any spot, weighed** *(Ruling)*: the missile battery's `fire` is 1.5 (3 before) and the beam tower's 5 (4 before); no price moves. With 3, batteries on every spot won 24 of 24 at 8 and at 12 with
  nobody firing, more than the mixed base, which §12a does not allow: they clear the sky and the wall's eight field guns the ground. Halved alone, the mixed base loses a little too, which six beam towers at 5 give back.
  Everything built, nobody firing, won of 24 (96 fights each, seeds 501 to 596):

  | | sector 8 | sector 12 |
  |---|---|---|
  | the mixed base before this PR | 20.3 | 19.3 |
  | with the store and the mended guns, battery 3, beam tower 4 | 20.5 | 17.8 |
  | **the mixed base now** | **19.3** | **19.3** |
  | **missile batteries on every spot now** | **15.8** | **17.5** |

- **Others flown** (48 fights at each sector, seeds 501 to 548, won of 24 at 8 and 12): battery at 1, the mix 18.5 and 17, batteries 6 and 4.5; siege mortar, rocket carrier and flak battery raised as well changed nothing. Battery 1.5, beam tower 4.5, flak
  gun 9 and pop-up gun 14: 18.5 and 16.5. Battery 1.25, beam tower 6 and pop-up gun 14: 22 and 21 (96 each), too strong.
- **The other guns on every spot** (seeds 1 to 24, won of 24 at 8 and 12): flak gun 6 and 3, pop-up gun 5 and 3, beam tower 3 and 3, field gun, siege mortar, rocket carrier, flak battery and point defence 0 and 0. The flak gun is as it was: no longer a doubt.
- **A battery bought is still worth its price:** behind a whole wall at I with the free two guns an average pilot wins 9.5 of 24 at 12, with two batteries more 19.5, with two beam towers 14.5 (48 fights each, seeds 501 to 548).
- **Batteries are held to the mixed base over the same fights** in `tests/basebandsships.test.js`, which flies it already.
- **Sector 12 looked worse at first** (17.8 of 24 over seeds 501 to 596, 19.3 before this PR). No one thing in this PR explains it, and chance may be all of it but a little. At sector 12, the guns' worths as they were, won of 24: over 384 fights each (seeds 501 to 884) 20.1 before this PR and 19.0 with it (1.7 times what chance alone usually parts two such rows by). One thing put back at a time, 192 fights each (seeds 501 to 692; before 19.5, with all of it 18.5): the field gun as it was 18.5, the rocket carrier as it was 19.4; the ships' places on the pads open again, 96 fights, 17.8 as without. The order the ships take off in is no cause: a fight has always sent them in the order of the list. What was found is small: a rocket carrier that leaves what stands behind the tower fires a quarter fewer salvos and does 3% less harm, under 1% of what the base does (16 fights): some of those rockets hit whoever came out from behind it. Letting it drive to another stand instead of waiting was tried and gave no more salvos, so it is not built.
- **Alike in the store** is alike in how it broke, in given or bought, and in what the yard mends next too: their prices differ, or what may be done with them.

### The store, second half: the screen (store-screen)

§12a's screen, as drawn in `docs/mockups/base-store/store.jpg`. `ui/basemodel.js`, `ui/basemap.js`, `.bm` in `index.template.html`; nothing in `sim`.

- **As drawn:** the panel 340 wide everywhere; `Ships 8 of 8 on duty` and `In store 7` as buttons along the top; one kind of row in every list (sign, name, gold dots, `×2`, what it hits, one button); one click buys and places, or buys into the store; what was just bought is in hand; a thing of the store in hand lights its places and hangs at the pointer; drag from the store to a spot, spot to spot, spot to the panel, and a ship up or down its line.
- **By keys** as the design has it. *(Rulings)* Arrows in the panel go over the rows, and a ship opens as it is come to (so Improve and Salvage are a Tab away). Shift and an arrow carry a ship over the end of those on duty, into the reserve and back. A letter on a row is for that row. When the button that had the focus is gone, the focus goes to what is in hand or picked, never to another button that spends.
- *(Rulings, where the design or the picture does not say)*
  - A thing of the store with nothing picked has no button but `Fix` while it is broken: a click on it, or Enter, picks it up. In a spot's list a click on its name only tells of it.
  - With nothing picked the panel's heading is `In store` (with something broken, the broken come first under their count); the words `Cairn` and `Pick a place to build.` are gone.
  - Short of credits, a price gives way to `Short 300`, as the lists said before. `Fix` and the buttons of a picked thing keep their price, greyed.
  - `Sell for 550`, pressed, asks `Sell for 550?`.
  - A picked ship in reserve opens to `Improve` alone (its `Put on duty` is on its row); a broken one to `Salvage`, and the yard's mark.
  - A click on a place that does not take what is in hand keeps it in hand, as a move did before.
  - `▲` on the first ship and `▼` on the last are greyed where there is no further to go.
- **The panel's redraw**, in Chrome with 40 different things in store (`npm run shot -- cairn-store --gpu`), a press and the layout after it, 40 of each: the store 4.1 ms median and 5.8 worst, a row told 4.1 and 5.3, a thing picked up 2.1 and 3.2, a spot 3.8 and 10.6 (one press over the 8 ms asked; the rest under).

### The ships roll to the strip (base-taxi)

The owner on the film of PR 9, 27 December: "For the ships we by at the strip video, I don't like how to ships have to hop from their spot onto the strip."
`gen/baseberths.js` (the ways), `gen/baseplan.js` (`APRONS`, `HALLS`, `pavedAt`), `render/base/taxiways.js` (the paving), `sim/baseships.js` `lead`.

- **On the ground the whole way.** A ship leaves its place nose first, goes down a paved slope, turns onto the strip on a bend of 14, runs along it and lifts off where the rock ends. Home, it meets the strip as
  before, brakes from 40 to 14, turns off it, goes round behind the pads and comes onto its own from the back, so that it stands ready to go: no turn on the spot, none backwards. No bend is under 7 of radius
  (a ship is some 6 long). Its heading is where it goes, by the way it is worked out, so it cannot slide.
- **How it stands is unchanged:** a hand's breadth over its deck, as every ship in the game stands. On its gear it leans out of a bend, dips by the nose as it brakes and settles as it stops.
- **The plan is changed at the root** *(Ruling)*: two of the four pads stood behind the others, with rocks between all of them and the strip. They stand side by side now in two paved aprons, open down to the strip
  before them, a way in at the side and round behind. The ground under them is levelled, the strip's kerb is open where they cross it, the rocks are gone there. Lamps along the edges; each painted line is
  the very way a ship takes.
- **The Hangar's eight stand in halls under the wall** *(Ruling)*, eight lit mouths in the strip's north side, across from the pads; one that comes home goes in at their gate, left of them, and comes to its place through the rock. No road
  could truly go from the Hangar: it may be bought on any of nine lots, some behind the tower, and from there a ship would cross the carts' road, a gate and the enemy's own ways. A lift in it would need a hole in the ground of
  each lot and a turn on the spot in the building. The Hangar itself is the works over the halls; no ship stands in or before it any more, and with it broken nothing changes for them. The town's
  ways over the wall, the move out of a broken Hangar and its two tests are gone.
- **It takes no longer:** from its place to the strip 4.4 s from a pad (6.7 before) and 3.4 from a hall (25 before), and 3 to 5 s more to the strip's end.
- **The base is as strong as before:** everything built, nobody firing, 20.3 of 24 at sector 8 and 20.0 at 12 (20.3 and 19.3 before; 96 fights each, seeds 501 to 596; as many differ by some 0.9 by chance).
  An average pilot does 46% of it himself at 8 and 36% at 12 (43 and 39 before; 48 fights each, seeds 501 to 548; 41 over the two together, his floor 40). No number of a gun or a ship was changed for it.
- The crew's two landing plates (the traffic's `crew` and `hands`) lie behind the east apron now.

### The store and the rolling ships together (base-store, after base-taxi)

- **A ship's pad or hall goes by its place on duty**, the burnt ones on what is left: twenty bought, sixteen have one, and one that steps up from the reserve sets out from its own.
- **No place of the store lies on the strip, an apron, its slope or before the halls**, and none of the eleven things that may stand by the strip reaches into a ship's way, sixteen ships out and home.
- **No gun fires through ships as they roll.** Every gun from every spot at every place it was tried on (§12a's, on the ground and over the landing grounds): what passes over their ways passes at least
  4.4 over the paving, a ship being under 3 tall; the lowest is a field gun at s2 (`tests/baseguns.test.js` holds 3.5). *Not looked at:* a flier low over the strip itself.
- **A way round the walls and houses is looked at every unit** (`baseground.js` `straight`; every third before). The aprons shut whole, the way from s2 to s1 cut the west one's corner by less than that, which a rig is
  refused, so it never went. A rig at each of s1, s2 and s3 now mends what stands at either of the others. A way asked for costs 4.5 ms, 3.2 before; it is kept till another is asked for.
- **`simtrace`'s attacks on Cairn** are asked of a navy's three together, not each, whether a wall falls and guns follow a hit: in one fight that is chance. The three had all four at every start of the pilot's tried
  (ten, 50 to 140 s), so the fixture has its first numbers again (100 s, the walls worn to a quarter).
- **How strong the base is with both in** (the owner's 18 to 20 of 24): everything built, nobody firing, **20.0 of 24 at sector 8 and 19.0 at 12** (96 fights each, seeds 1101 to 1196); before a rig at s2 found its way to s1,
  19.3 and 20.3 (seeds 1001 to 1096). As many fights differ by some 0.9 by chance. An average pilot over it wins all, and does 47% of the force himself at 8 and 44% at 12 (48 fights each, seeds 1101 to 1148; his floor 40 over both).
  No gun's or ship's number was changed for it.
  With both in, his own share of the force over everything built read 39.75% over 192 fights (seeds 101 to 196 at 8 and at 12; the 20 and 48 fights asked before read 39 too), under his floor of 40. So `SPOTTED_FIRE`, the
  base's fire on what you have hit, went from 0.345 to 0.3: 47% at 8 and 39% at 12, 43% over both, all won. (0.25: 49 and 43%; 0.2: 55 and 49%.) It is nothing to a base alone, where nobody hits anything. The test asks all 192 now. On 192 other fights (seeds 2001 to 2096): 48 and 40%.
  The usual base's part, 15 to 30% over the three sectors, is 29% at that fire (13, 30 and 43% at 5, 8 and 12; 48 fights each, all won). `tests/basebands.test.js` asks those 144 now: over 8 a sector it had read 36.


### PR 10: the attack in space (base-space)

`sim/basespace.js` (the fight, which answers what `basefight.js` does), `sim/baseshipsup.js` (the base's ships, with the planet as home), `sim/cruiserwave.js` (its `errand`:
a cruiser that holds a place and fires on Cairn), `render/cairnground.js` and `cairnbelow.js` (Cairn from up there, and what is done to it).

- **As designed:** you come out over the planet; dropships in twos behind raiders cross to the way down; the cruiser comes at 60 s, its first shot leaves at some 92 and is spoiled at its gun; what gets past breaks one
  thing; the eighth shot fells the tower; up to eight ships rise, dive home at 40% and come up again. They set out five seconds in and come up close before you, into your view, at about 14. (Raiders, what a base ship's shot does and how hard it is have changed since: "A fight of two forces" below.)
- *(Rulings)* **The waves are the ground attack's**, as many and as large, not one every 35 s. **A raid has no cruiser.** A cruiser counts as two dropships of the attack's force, in what you are paid and in what is
  left if you leave. **The outposts' ships stay home.** One drawn "both" is flown on the ground till PR 11. **The base's guns do nothing up here** *(open: the owner)*.
- **What a base ship's shot does** is set for each kind it meets: 16 times over on a dropship, 4.4 on the cruiser, and on a raider all that a wingman's does. At their own share a raider's shield grew back
  faster than they shot it off, and a fight with one left never ended. For the same reason a raider keeps 240 over the planet (`AIR`), where somebody can get under it.
- **They go for a dropship only within 760 of the way down** (`GUARD`): farther out it is yours.
- **Fewer raiders than on the ground** (a group every 28 to 36 s, six at once), and the cruiser's small guns rest three times as long as those of one that comes for you: nothing up here helps a weak pilot with them.
- **Hard as measured** (`basefight --kind space`), fights won, own share of the force, things broken beside what skipping breaks, pilots shot down:

  | who, over what base, fights each | assault 8 | assault 12 | siege 8 | siege 12 |
  |---|---|---|---|---|
  | nobody firing, everything built, won of 24 (96) | 21.8 | 16.0 | 13.8 | 12.0 |
  | average, everything built: won, own share (48) | all, 46% | all, 44% | all, 50% | 47 of 48, 44% |
  | average, usual base: broken, skipped (48) | 0.8, 3.8 | 0.6, 3.8 | 3.4, 7.4 | 3.0, 7.6 |
  | weak, usual base: broken, skipped (48) | 3.5, 3.8 | 3.7, 3.8 | 6.0, 7.4 | 5.0, 7.6 |
  | weak, usual base: shot down (48) | 6% | 4% | 4% | 6% |

  Over 8 and 12 together the base alone wins 18.9 of 24 assaults and 12.9 sieges (18 to 20 and 10 to 14 asked). Raids: all won by everybody, 0.2 to 1.4 broken. The longest fight took six minutes.

  *Open:* a weak pilot is shot down in some of these fights and on the ground in none. The base that wins alone loses more than on the ground, for each shot of the cruiser breaks one thing.
- **How it looks:** Cairn is its island as the visit has it, drawn once, with coast, shallows and cloud, its lamps lit at night. A hit is a flash and a ring; then a column of smoke stays for each thing broken, fourteen at
  most, and from eight the place burns. One that gets past goes down as a falling light. The Vigil has a lens under its keel that gathers light before it burns down.
- **The frame** (High, 1728 by 1000 at 2, this machine under a load of 8 to 11): 5.6 to 6.0 ms from where you fly, 7.7 low over the island (`gpuframe`, `overcairn` and `overcairnlow`; 9 at most was asked). Its step is held to the base's own limit in `tests/baseperf.test.js`.

### A fight of two forces: the attack in space (space-busier)

*(Owner, on the film of PR 10)* "just to confirm, they have other ships other than cruiser and drop ships right. I didn't see them in the video." and "Also the ships shouldn't all follow me. I can be in outer space or on the
ground. They should be defending ground first. With a couple that comes with me." Counted on what landed: 1.7 to 2.0 raiders up with nobody firing and 0.3 to 0.8 with a pilot there, none at all for 23 to 81% of a fight.

- **Raiders** (`src/sim/baseraiders.js`, in place of the ground's lots): a group is sent for as soon as fewer than four are up (three in a raid; one more with five or more of the base's ships up), from the navy's whole mix at the sector; with no heavy ship
  up the next is one, a gunboat, a Missile frigate, the Compact's Aegis or the Hegemony's Tether. More, to six in all (a raid four), fly beside a dropship as it sets out, or by the cruiser: they fight whoever comes within 460 of it and go free once it is
  gone. Nobody comes once nothing of the force is left.
- **What makes room for them** *(Rulings)*: a raider has half its hull and shield and does half its harm, and those that hold a trigger down fire in bursts and rest; three at most go for you, the nearest (two with fewer than five of the base's ships up, when at most two are beside you at four, one at two or three and none at one: with three on him a weak pilot lost too much of the usual base at sector 8, which has two ships, 4.7 things of the 4.8 allowed, and loses 4.3 so), and the others leave you to them while any
  of the base's ships is up. A dropship up here has 0.55 of its hull and shield and flies at 36, not 42. Nothing of this is on the ground.
- **Only those that are up count** *(space-count)*, for how many raiders come and how many go for you: the ships the duties are shared among (`up` in `baseshipsup.js`), not one that rises, flies home hurt or dives. The table below is
  measured so; the usual base, which never has five, fights as it did. *It can happen* that more go for you than that: a sniper, a minelayer or an Aegis has no other quarry, and over the usual base more than two such are up 5 to 10% of
  the time by kind of attack, 7% over all eight (`basefight` prints it).
- **Force and pay** stay as the tables have them: the force is the dropships and the cruiser. So many more raiders would have paid more, so one pays 0.15 of its points, and leaves a chip or a patch 0.15 as often.
- **Two with you, the rest on guard** (`createDuties`, `baseships.js`), and **never more with you than on guard**: one with two or three up, none with one. When the count falls the last in line of those with you goes on guard at once; another comes only once
  there have been enough up for 5 s together, so that one that goes home to be mended as the next comes up sends nobody to and fro. The first two in line that fly keep to your sides, 36 off, and fight whoever is within 480 of you; one that falls or goes home hurt is followed by the next. The rest go only for who is
  within 760 of the way down, and with nobody there go to and fro before it, on the side the attack comes from. One in three of them never leaves it; the others go out to the cruiser too, for it fires on the base. With the last of the force gone they go out
  after the last raiders, or a fight could never end. **The ground fight does not use it**: nobody follows you there today (each goes for the nearest foe, one in three keeping by the tower), and `simtrace` finds its fights the same to the last bit. Any
  roster may ask for it.
- **What a base ship's shot does** now grows with how tough theirs are at the sector (times `difficulty.hull`: 9.3 on a dropship, 2.1 on the cruiser, 3.9 on a raider), so that the same base holds as well at 12 as at 8.
- **Hard as measured** (`basefight --kind space`), before and after:

| | assault 8 | assault 12 | siege 8 | siege 12 |
|---|---|---|---|---|
| Everything bought, nobody firing (96 fights): won of 24 | 21.8 → **18.5** | 16.0 → **18.5** | 13.8 → **11.3** | 12.0 → **11.0** |
| the same: raiders up, share of the time none is | 1.8, 28% → 5.0, 1% | 1.9, 23% → 5.0, 1% | 1.7, 34% → 5.2, 1% | 2.0, 28% → 5.2, 1% |
| the same: share of the time a heavy ship is up | 21% → 96% | 21% → 97% | 18% → 97% | 20% → 97% |
| Average pilot, everything bought (48): their own share of the force | 46% → 62% | 44% → 52% | 50% → 53% | 44% → 50% |
| the same: raiders up, share of the time none is | 0.3, 81% → 4.7, 2% | 0.3, 79% → 4.7, 2% | 0.3, 80% → 4.8, 1% | 0.3, 81% → 4.8, 1% |
| Average pilot, usual base (48): won | 48 → 48 | 48 → 48 | 48 → 45 | 48 → 45 |
| the same: things broken, and by skipping it | 0.8 → 2.6, 3.8 | 0.6 → 2.3, 3.8 | 3.4 → 5.4, 7.4 | 3.0 → 4.5, 7.6 |
| Weak pilot, usual base (48): things broken, and by skipping it | 3.5 → 4.1, 3.8 | 3.7 → 4.1, 3.8 | 6.0 → 7.9, 7.4 | 5.0 → 8.0, 7.6 |
| the same: shot down | 6% → 6% | 4% → 4% | 4% → 10% | 6% → 8% |
| Score, average pilot, usual base | 20637 → 21179 | 29075 → 30170 | 30543 → 29951 | 41352 → 43036 |

A raid (24 fights a cell, sectors 5, 8 and 12): the average and the weak pilot win every one, 0 to 0.8 things broken, 2.7 to 2.9 raiders up. A good pilot in a stock ship (sector 8, usual base, 24 fights a hull) won 231 of 264, the fewest in the Shepherd, 17 of 24 (before the rule that never more go with you than guard; the band has held since). `tests/basebandsspace.test.js` holds these.

### Day and night

The owner, 26 December: "I do want day and night cycling the planet"; "is the solar system it's in, a consistent design? Just so we aren't randomizing that." Approved from a
trial's film, with more daylight and enemies as easy to see by night as by day.

- **One system** (`gen/homesystem.js`): Cairn goes round a ringed giant and keeps one face to it, so from the base the giant stands still, low in the north, and the sun and
  stars go by. The sky over the base, its light, its shadows and the space over it read this file and nothing else. `spaceOver` lays out the giant and the sun as they stood
  over the base when the ship left the strip. The attack in space is to call it too.
- **A day is 12 minutes, 7 of them daylight** (`turnAt`): the sun keeps the path it had in the trial and goes along it at half its mean speed at noon, half as fast again at
  midnight. *(Ruling: a path with a longer day was built and looked at first. To keep the noon it needs the sun only just under the northern horizon at midnight,
  behind the giant, whose face is then black while the night is lit from its side. This way every hour's light is as it was approved.)* The stars go round with the sun.
- **The hour** (`core/dayclock.js`) goes on while the game does, a run in space included, and stands still when it is paused or in the hangar, so the light never jumps and the
  still hangar asks for no frame. View city, which draws anyway, lets it go on. A page opens at an hour off the computer's clock. Nothing the sim steps reads any of it
  (tested).
- **The light** (`render/base/hours.js`): by day the plan's own, to the number; then by how high the sun stands. Night is moonlight from the giant's side. All that is drawn in
  the city's skin has its windows and lit rooms brighter by night with no line of its own (`LAMPS`): new buildings, scaffolds and piers too, if they use `L` and the kinds in `parts.js`. Lamps themselves are
  no brighter by night, or the glow of the strip's lines hides your ship on them; the windows are, and more of them are lit. A smoke gun's cloud and the cloud you climb
  into have the hour's light too (`base.smoke`, `base.cloud`).
- **Shadows** (`render/base/daylight.js`) are drawn again whole each frame that the sun has moved. The picture's frame holds all of the top at every hour (tested): 5,376 by
  3,072. For a few seconds after sunset and before sunrise nothing casts one.
- **Enemies by night** (`kitship.js` `NIGHT`, told by `playership.js` `setNight`): a hull stood out less by night because what is round it is darker and its dark paint is not. So
  its dark paint takes less light, its pale paint gives off a little of its own, and a faint moonlit line runs along the edges its plates meet in. *(Ruling: a light along
  the edges alone was tried first in eight ways. Strong enough to count, it drew a wire frame on every hull; and brightening a dark ship brings it nearer the night
  sky, not farther.)* It begins as the sun gets low, whose haze takes as much from a hull as the dark does. Only enemies have it, only here, and it costs no draw.
- **The tools hold the hour**, at noon unless told, from before the page's first picture (`holdHour`): `--hour` in `shot` and `gpuframe`, `hour(h)` in a film. In `heat` the day goes by, from 10 or its `--hour`, and `gpuframe --passes` times one that does.
- **For the other planets** (`planets-ground`): `createSurfaceWorld` has `day`, its colours to start from, and `paint(light)`, which puts an hour's light on its air, clouds and water;
  `createDaylight` is what a moving sun's shadows need, once its frame (`SHADOW`, `SHADOW_MID`) is given and not the base's; `createHours(day)` works from any `day`, but its night
  and dusk are Cairn's colours. An enemy there keeps its contrast if the world has `foes`.
- **Measured** (High, the day going by, the machine busy with other builds; before to after, ms a frame at the best of 8): at noon `base` 6.3 to 6.8, `basewall` 7.2 to 7.8,
  `basecity` 8.0 to 8.5, `basedrop` 7.8 to 8.4, `basefight` 7.8 to 8.3, `basefightover` 8.3 to 8.8; low sun the same within 0.1; at midnight, with no shadows to draw again,
  within 0.4 either way. Low unchanged (1.5 to 3.0). No draw more. Noon's picture differs by 0.1 to 0.4 of 255. The idle title draws no frame, as before.
  How far an enemy stands out at midnight, as a share of noon (`nightfoes`; in brackets without the light), at 100, 200 and 400 off: the Hegemony's fliers 93% (85), 103% (97),
  150% (148), its vehicles 92% (78), 92% (76), 91% (77); the Compact's fliers 74% (64), 95% (83), 143% (134), its vehicles 118% (88), 124% (89), 133% (92). The Compact's
  fliers at 100 are short of the 10% asked for: more light than this makes white hulls shine.

### PR 11, first part: the cruiser over Cairn, seen from the ground (base-both)

Steps 1 and 2 of 14.6, at first by the debug key alone (Tab+A, and again); in runs since the third part, below.

- **`sim/cruiserabove.js`** has the clock, the marks, the marker, the shot; `basefight.js` steps it, wins only once it has settled, and counts it as two dropships fewer. What it aims at is any place with a ship or a thing on it (`mark`), so that something else may be put there later.
- **Two with you**: `createDuties` of the space attack, now over the ground too, in this attack alone. The rest hold the ground as ever.
- **Two numbers, not one** *(Ruling, measured)*: a marker tough enough that a usual base stops one in eight by itself was out of reach of every stock gun of yours in the time there is (`MARKER_HULL` 600: missed by all). It hangs still, so no shot of the base's misses it. So its
  hull is two seconds or so of your plainest gun (`MARKER_HULL` 100), and what the base's guns do to it is a number beside `BASE_FIRE` (`MARKER_FIRE`); once you have hit it they do more, as with whatever you hit.
- **Measured** (`basefight --kind both`, 12 seeds, sectors 8 and 12; you out of it unless said): of its shots a base stops by its guns, usual and with everything built, at `MARKER_FIRE` 0.03: 0 and 2%, 39 and 32%; at 0.045: 4 and 7%, 62 and 73%; at 0.07: 11 and 16%, 91 and 88%. No one value gives an
  eighth and a half: it is **0.04**, for the half, as a full base that stops nine in ten leaves you nothing to stay for. The dome takes half of what a usual base is shot with (48 to 52%), so it is still felt there. An average pilot who stays shoots down 69 to 76% of them, and 0 to 8% land.
- **Rulings**: the marker can be shot down till the shot lands, and a shell on its way then bursts in the air; the next mark is drawn as the last shot lands, and again if it has fallen since; with nothing left to mark it is the town; the marker hangs clear of a dome, up or down; a dome
  that is up takes the shot, the ring's harm and the tower's eighth; the base's own guns within the ring are not hurt but for the marked one; a vehicle in it is destroyed and pays nothing; a marker shot down scores 100; its last shot may take the tower, and then the base has fallen.
- **Drawn** (`render/cruiserabove.js`): the game's own two models, 4.4 times as large as their models' measure, which comes to what the pictures showed; 2.6 times since 29 December, and pale through the air, as the owner asked (`2026-12-28-satellite-design.md`, Built). All of it is made with the view and drawn once, too small to see, as the view is warmed: no program is new when it comes, for either
  navy. The light of a shot is dimmer than in the pictures. The marker is a kit model of each navy (`modelcheck` clean).
- **Frame** (`gpuframe`, High and Low, 1728 by 1000 at 2): `basefight` 7.6 and 3.3 ms; `basefightabove` (new: its gun full of light, its marker lit, before the camera) 6.9 and 2.4 ms, of 10.5. Without it, 140 of 140 fights of `simtrace` are the same to the last bit. A step of the attack with four outposts at IV, of a limit of 2: main 1.73 to 1.76, here 1.72 to 1.80, with the cruiser over it and a marker always up 1.78 to 1.84.
- **Left for steps 3 and 4**: `sim/baseboth.js`, the crossing, when it comes, the card, saving. By 14.4's table sector 7 has three dropships beside it, where two fewer than today's leaves two; and a siege four waves, where today's rule gives five.

### PR 11, second part: above and below, crossing between them (base-both-crossing)

Step 3 of 14.6, at first by the debug key alone (Tab+A twice); in runs since the third part, below.

- **`sim/baseboth.js`** has the record that crosses (plain data) and what goes on where you are not; `basefight.js` and `basespace.js` are made from it and hand it back, `run.js` `crossLeg` folds the leg, `main.js` makes the other place 6 ms a frame under the clouds. You climb through the ceiling, and dive at the planet lower than its raiders keep (`DOWN_TO`).
- **A pilot who did nothing gained by crossing** (won 11 of 12 to and fro, 0 below, 3 above). What the ground is made anew with was whole again each time: above all a repair rig's five charges, each 8% of the tower; also hurt guns, buildings and walls, broken domes, a shield fetched from an outpost, and the 25 s a tank may stand at the tower before its
  hits count sixfold. All of that is in the record now. The rigs mend the tower while you are above too, from the same charges. And a squad settled by the clock took far less of the tower than one that nobody fights below: `ALONE` is set by that.
- **Rulings, against 14.3 and 14.4**: the waves come by the clock alone, whatever has become of the last one (`BY_CLOCK`), so that the attack is as long above as below; eight shots in an assault, one every 36 s, and five in a siege, one every 54: a siege has seven dropships beside it, and its cruiser stays as long (the film had 10 and 11, one
  every 30 s; ten broke 6 things of the weak pilot's); a squad left alone takes about a quarter of the tower, nearly the same whoever stands guard, no two alike (`luck`), what it breaks is 14.3's share still; one group of raiders at the base with a wave below, not two (`RAIDS`);
  a siege's dropships come one by one, 44 s apart (two, two, two and one), as they do in a siege of the ground alone: in pairs it was several over the tower at once that felled it, four fifths of all the harm it took; the shots matter little to who holds. So one that is still up as you leave takes half
  a squad's share in a siege, whatever is left of its squad;
  at most 35 in 100 of the shots you do not see are stopped by guns, and a dome that is up takes 35 of the rest and is down for it; `MARKER_FIRE` 0.034.
- **Its gun is what holds the cruiser there.** It is as tough as in space alone. With its breech or its lens broken it has no shots left, above or below, and jumps out `DISARMED` (10) s later; break it up in that time and it pays for all its parts. A weak gun can do that in time: twice as tough,
  as it was at first, a good pilot in the stock ship won 8 and 25% above. In an attack in space alone nothing of this is so.
- **Nobody new of theirs comes up above** while no dropship crosses and no cruiser is there. Fewer raiders at once (four at most, not six) was tried and changed nothing for the stock ship.
- **What the review found, mended**: a ship of the base's that the ground lost while you were above flew on; the Beacon's ships came back whole and were called anew at each crossing; a squad that landed without you began its drive as you came; a raid shot down to its last ship came back whole (it is a raid
  no more once it has lost one, and who is left comes after you); an attack drawn to go for outposts could not be settled undecided. At a second look: the tower's warning came again each time you came down; a gun, a wall or a building broken in the very step you crossed was whole again; a rig could mend a tower whose last hull a shot had just
  taken; and a tower that fell in the 0.6 s of a crossing was told of twice (it now goes on falling in the other place). With `tanks-stand-off` a tank left on its way is found again no nearer than where it would stop before a wall.
- **What a later review found, mended**: in space the attacker holds, its satellite (rivalsat.js) stood over Cairn in the cruiser's place, the cruiser never came, and four of its shots fell at once as you came down: no satellite of theirs stands over your base now, in an attack in both places or in space alone, and a cruiser kept
  away for whatever reason keeps its shots till it is there. A shield vehicle came in the first wave of a third to a half of all sieges, for a siege's first wave here is two dropships, not one; and the second of them began a third of the way down before you: only the very first does.
- **The table** (`basefight --kind both`, 24 seeds, sector 8 then 12, won in 100):

| Hands, base | Size | Stays below | Stays above | Up once | To and fro |
|---|---|---|---|---|---|
| Nobody firing, everything built | assault | 92, 83 | 83, 79 | | 92, 83 |
| Nobody firing, everything built | siege | 50, 42 | 58, 46 | | 54, 42 |
| Average, usual | assault | 100, 100 | 100, 100 | 96, 100 | 100, 96 |
| Average, usual | siege | 100, 100 | 96, 100 | 100, 100 | 71, 92 |
| Average, everything built | assault | 100, 100 | 100, 96 | 100, 100 | |
| Weak, usual | assault | 88, 92 | 96, 100 | | 92, 100 |
| Good, stock ship, usual | assault | 83, 83 | 92, 92 | 75, 88 | |
| Good, stock ship, usual | siege | 29, 88 | 46, 71 | 17, 38 | |

  An assault takes 4 to 7 minutes, a siege with nobody firing 8 below and 6.9 to and fro at the middle, an average pilot's 5.5 to 6.5. The siege below with nobody firing over seeds 1 to 48: 54 and 46 in 100. (The siege's rows were flown again after what the later review found was mended; no number of it had to change.)
- **What does not hold**: with everything built and nobody firing, an assault below is held 22 times of 24 at sector 8 (18 to 20 are asked), to and fro too, and above 19 at sector 12. A good pilot in the stock ship who goes up once wins 75 in 100 assaults at sector 8, not 80. Sieges in the stock ship were asked for nowhere and are hard,
  above all at sector 8 (29 below) and for who goes up once: 17 and 38. The average pilot's siege to and fro, 71 at sector 8 (79 as it was ruled no limit), is further below the other ways. The weak pilot breaks no more than one thing over skipping it in any row.
- **Everything built, an average pilot below: the 40% is of what is destroyed.** Main's attack on the ground alone: 50 / 47% his own, 50 / 53% the base's (24 seeds, 8 / 12). Here it is 31 / 26% and 36 / 40%, and the third that is left is the cruiser's, which runs out of shots and leaves: of what was
  destroyed 46 / 39% is his. Ruled near enough at sector 12.
- **Checked**: attacks of one place, and every other fight tried, the same to the last bit by `simtrace` (three seeds of 73 scenarios: all of the base and Cairn, the ground, sieges, fortresses, ships, compact and squadron sectors); a step with four outposts at IV 1.79 and 1.90 of a limit of 2, main in turn 1.81 and 1.74; `jumpframes --cairn` loses no frame, up or down. Not measured again since: `gpuframe` on High 6.7 ms below with the cruiser, 5.8 for the crossing's own view above (`overcairnboth`; the space attack's fullest, `overcairnfull`, 7.2).

### PR 11, third part: in real runs (base-both-runs)

Step 4 of 14.6. The debug key is kept.

- **When it comes** (`baseattack.js` `drawKind`): from sector 7 half of all assaults and sieges, 10 in 20 both, 6 on the ground, 4 in space; a raid never. *(Ruling: it is drawn on a fork of its own out of what was drawn before, nine in fifteen of those on the ground and one in five of those in space. So an
  attack that is not one of these is fought where it was, and no other card or draw moves.)*
- **The card**: `ASSAULT ON CAIRN` · `ABOVE AND BELOW · ABOUT 6 MINUTES` (a siege 7), its dropships without the two the cruiser stands for; the warning `The Hegemony is coming for Cairn, above and below`. The Radar station tells what it does of any attack on the ground, and at II, in the fight, the cruiser's next mark.
- **Where you begin**: on the build map, over `Go`, `On the ground` and `Above`, the first on as the map opens; by the mouse, or the arrows and Enter. It stays in sight however long the list over it is. In the comms, as you come: `CLIMB TO GO ABOVE` or `DIVE AT CAIRN TO GO DOWN`.
- **Both places are made ready in the jump**, so that the first way over loses no frame (`jumpframes --begin ground|space`: 0 lost, up and down). The jump's white light holds some 0.3 s longer for it.
- **Left in the middle**, by closing the page, ending the run or being shot down, before a crossing and after, above and below: as 14.5 has it, each tested. Nothing of the fight is in the save, whose shape is as it was: `run.both` lives as long as the run, and a base is saved as it is settled.
- **Mended**: the debug key pressed in a real attack kept half of that attack.
- **Why an average pilot loses more sieges to and fro** (17 of 24 at sector 8, 24 of 24 below): two lost fights followed step by step. He crosses every 40 s whatever goes on. Of the tower a third to three fifths went to squads he left alone, a quarter in all to the cruiser's shots, which he was not there to stop. That is the price of leaving as 14.3 sets it, and no fault: left as it is.
- **Crossing paid, and pays no more.** Who fired at nothing and crossed every 40 s held sieges over a full base 75 and 66 times in 100 at sectors 8 and 12 (96 fights each), who stayed 44 to 56; now 36 and 27. The cause: a repair rig with no charge left was made anew as one that waits for work, and so found one
  more charge, 8% of the tower, at every return to the ground; and one so overdrawn had them without end while he was above. The tower got back 0.70 of its hull a fight, not the 0.28 to 0.40 of who stays. A spent rig stays spent now.
  The reckoning itself was set beside the ground flown with nobody firing (48 sieges, sector 8, in hulls of the tower a fight): squads take 1.15 above and 0.88 below, the cruiser 0.20 and 0.19, the rigs give back 0.40 and 0.28, and both are held about half the time. So it is no kinder than the ground, and no number of it was moved.
- **What else came back otherwise than it was left**, found by the review of that: the outposts' ships stood on their pads whole again at each return (eight more a crossing with four outposts at IV); raiders who fought you above came down with twice the hull and at full pay, not at 15 in 100; a stalker with its legs shot off stood up, had walked on and had not burnt; one that had bailed out counted double; and the
  raids at the base began again with the first, their shells whole. All of it is in the record now, each with its test. Left: a wall of light a shield vehicle holds is whole again as you come back.
- **The base's guns stop fewer markers** (`MARKER_FIRE` 0.034 to 0.028; two shots in five with everything built, not half). Nobody firing, everything built, below: over new seeds (101 to 136) an assault at sector 8 was held 36 times of 36, not the 22 of 24 seen before; now 32 and 25 of 36 at sectors 8 and 12, 19 of 24 over both.
- **Measured as built** (`tests/basebandsboth.test.js`, 996 fights, all of its limits held; won in 100, sector 8 then 12):

| Hands, base | Size | Stays below | Stays above | Up first | Up once | To and fro |
|---|---|---|---|---|---|---|
| Nobody firing, everything built | assault | 89, 69 | 83, 78 | | | 67, 58 |
| Nobody firing, everything built | siege | 50, 50 | 50, 44 | | | 46, 38 |
| Average, usual | assault | 100, 100 | 100, 100 | 100, 100 | 100, 100 | 100, 100 |
| Average, usual | siege | 100, 100 | 100, 100 | 100, 100 | 100, 100 | |
| Average, everything built | assault | 100, 100 | 100, 100 | 100, 100 | | |
| Weak, usual | assault | 92, 100 | 100, 96 | 96, 96 | | 96, 96 |
| Good, stock ship, usual, sector 8 | assault | 85 | 82 | 82 | 85 | |

  Nobody firing: 36 fights a figure, 24 to and fro. The average pilot's: 12, the weak one's 24, the stock ships' 33. With everything built 56 and 39% of what is destroyed below is the average pilot's own, 48 over both sectors. The weak pilot breaks at most 0.6 of a thing more than skipping it does. An assault takes the average pilot 4 to 6 minutes at the middle, a siege 5.6 to 6.7.

### Tanks stand off the wall (tanks-stand-off)

The owner, 28 December: "The tanks are firing at the walls while being right up against the wall. Is that correct? Shouldn't they be a bit away?"

| Its front to the wall, before a section that stands | Before | Now |
|---|---|---|
| The first tank of a squad | 13 to 16 | 76 to 94 |
| The second | 30 to 39 | 85 to 120 |
| It begins to fire at the wall from | 40 to 74 | 95 to 140 |
| A flak tank | 22 on three ways, else 34 to 102 | 52 to 109 |

Rulings:

- **Where a tank stops is the ground's to say** (`basevehicles.js` `halt`, `HALTS`): where its lane first comes within 86 to 106 of the wall, any of it, the second 8 to 32 further
  back; anywhere in between, by which squad it is. It was so far along its lane, for all alike, and lanes that come at the wall aslant run near it long before they are through.
- **It stops only where it sees the wall** (`vehicles.js` `faced`), looked at twice a second; till it does it drives on, 24 short of the section at the nearest. With the place its way goes through hidden behind the next section
  it lays on the nearest piece of its own that shows (`through`). So on every way both see it from where they stop.
- **A way in that opens is turned to from there too**, if it is nearer than its own.
- **A flak tank keeps 60 off the wall** (`STANDS`), where a tank on its way in goes by it. Tanks used to have passed that place before it came; now they pass it after, and one would have waited behind it for good.
- **`goesBy` took a bend in a lane too easily**: it asked how far ahead one stood from the lane's points, not from between them. Put right, which moves one stop of the shield vehicle, and of the siege gun or flak tank that comes behind it: 60 further out, on the way from the north-east.
- **The others stay**: siege guns that come without a shield vehicle hold where they did, a shield vehicle with 73 to 170 to the wall and who it covers behind it. A stalker without its legs lies where it fell and shoots from there. No arc gun comes to Cairn.
  At the tower a tank stops as it did, its ram at the foot.
- **A section under a shield dome is safe from tanks alone now.** A dome stops what is fired from outside its 96, and the first of a squad used to stand 95 from its middle: just inside, by chance. Now both stand outside, and what a squad does is far less than what leaks from a dome's strain:
  a squad on one of the two ways it covers (east, sections 2 and 3, with the generator on the first spot) shoots at it till it is shot or a nearer way in opens. For the owner: it is what a dome is for, or they should drive in under it, which is up to the wall again.
- **Two armies' ground war is untouched**: nothing closes a way there. The same battles, step for step, end alike to the last bit.

**Balance**, the same seeds on main and here (`basefight`); before, then now:

| Hands, base, size, sector | Won | Destroyed by the base | Tower left | Broken in a fight won (all, where none is) |
|---|---|---|---|---|
| Nobody, everything, assault, 8 | 83, 76 of 96 | 99, 97% | 46, 42% | 1.9, 1.8 |
| Nobody, everything, assault, 12 | 75, 77 of 96 | 95, 95% | 40, 41% | 2.2, 2.1 |
| Nobody, everything, siege, 8 | 21, 18 of 48 | 86, 85% | 21, 18% | 4.2, 4.4 |
| Nobody, everything, siege, 12 | 21, 22 of 48 | 84, 86% | 19, 17% | 4.4, 3.4 |
| Nobody, usual, assault, 5, 8, 12 | none of 144 | 19, 24, 29; 18, 24, 28% | 0% | 6.4, 6.1, 4.4; 6.8, 6.9, 4.1 |
| Average, usual, assault, 5, 8, 12 | 144, 141 of 144 | 7, 28, 49; 8, 27, 45% | 97, 76, 85; 98, 75, 84% | 2.2, 3.3, 2.6; 2.2, 3.2, 2.6 |
| Weak, usual, assault, 5 | 96, 95 of 96 | 19, 19% | 86, 85% | 4.5, 4.5 |
| Weak, usual, assault, 8 | 66, 78 of 96 | 39, 39% | 48, 55% | 5.1, 5.4 |
| Weak, usual, assault, 12 | 91, 94 of 96 | 59, 60% | 79, 80% | 4.0, 4.4 |

Of 24, everything built holds alone 19.8 assaults before and 19.1 now, 11.4 sieges and 11.3 (224 of them each). The weak pilot at 8 and 12 over 288 fights each: 495 won of 576 before and 511 now, 4.3 and 4.5 things broken in one won (skipping breaks 3.8; one more is the most). Nothing of a tank's was tuned: neither its damage nor its rest.

## 14. Above and below at once: the cruiser over Cairn

**Settled.** The owner, 28 December 2026, of its pictures and film: "the fight looks good. Pick the cruisers as per film." All four steps of 14.6 are built (§13). Replaces §4 "Both" and PR 11 of §12. Rough pictures and film: `docs/mockups/cairn-both/`. Every figure here is a first one, to be measured.

The owner's words this answers:

- "Also the cruiser can be shooting down at ground defenses too. On cairn we should be able to see it shoot down at us. It's up to the player how to they want to handle the fight."
- "Also the ships shouldn't all follow me. I can be in outer space or on the ground. They should be defending ground first. With a couple that comes with me."
- "attacking ships are from the existing roster of build ships, not just fighters"

**In short.** It is one attack with one clock. Its dropships, its cruiser and its raiders are the same ones wherever you are. You are in one of two places, and only that one is fought; the other goes on by one rule (14.3).
Climb into the clouds at any time and you are above; dive at the planet and you are below.

### 14.1 What you see from the ground

- **The cruiser** comes in 60 s after the attack begins, at 30 degrees over the horizon on the side they land, and stays. It is the game's own model, drawn some 2.5 times as large as it would really look from there *(Ruling: at its true size it is a
  speck behind the tower)*: about a fifth of the picture's width, in front of the clouds, its colours taken towards the sky's by day, its windows and lamps lit by night. It is out of reach from here, and no gun of yours or the base's fires at it.
- **Before a shot** its gun gathers light for 10 s. The Bombard, whose whole length is its gun, lies side on between shots and swings on to its mark: you end up looking into its barrel. The Vigil lies across the sky, its lens brightening under the keel.
- **Its marker** *(new)*. It cannot see through the clouds, so 14 s before each shot it lets a marker down through them. The marker hangs 95 over one thing of the base and lights it: a cone of light, and on the ground a ring 30 across the half, with a second ring
  that closes on it as the shot comes near. So the mark is in the world and not on the screen. The Hegemony's is a dark drum in three bronze claws, its light orange; the Compact's a pale lens in a broken ring, its light blue.
- **The shot.** The Bombard's shell burns down through the cloud in 1.7 s; the Vigil's light stands on its mark for 1.7 s. It breaks what is marked. The shock goes through the rock, and **the tower loses an eighth**: the same sum as in space (§4), so both places
  tell the same story. Anyone in the ring takes 60, as from the Bombard that leads a wave, you and theirs alike: a tank of theirs under it is gone.
- **What it marks**, in an order drawn from the attack's own fork: a gun, the dome's generator, a building, then a gun again; what still stands, those outside the wall likelier, as §5 draws them. Never a ship and never the tower itself.
- **Told in the comms alone**: `THE BOMBARD MARKS A ROCKET CARRIER · SHOOT ITS MARKER DOWN`; after the first, `MARKED: FLAK GUN 3`. On the radar the marked thing pulses in a ring, as a tank at the tower does today. Nothing in the middle of the screen.

### 14.2 What you can do from the ground

- **Shoot the marker down, and that shot is lost.** Any gun of any ship does it: it hangs still, about two seconds of an average pilot's fire. It is this and nothing more that makes staying a choice: every 30 s it asks whether you leave the tank you are on.
- **The base helps.** Its guns that hit air, and its ships, go for a marker as for any flier. What its guns do to the marker (`MARKER_FIRE`) sets how many a base stops by itself, and is **the one number to turn** in tuning *(as built, §13: one in twenty with a usual base)*: about one shot in eight with a usual base, half with
  everything built. So every flak gun, battery and ship you bought is felt here.
- **A dome that is up takes the shot** for what is under it, the tower's eighth too, and is down till it has recharged.
- **Radar station II** names the next mark as the last shot lands, some 16 s before its marker comes. It names the thing alone; what to do is yours.
- **Its shots run out**: 10 in an assault, 11 in a siege, one every 30 s from 92 s on (the space attack keeps its own pace, one every 20 s). Then it turns away. It has then not been beaten and pays nothing, but it is settled. *(Ruling: so holding the ground
  to the end wins too, and no fight is endless. Eight that land fell the tower, so of ten you and the base must stop three.)*

Not taken: a gun of yours that reaches space, or an order to send your ships up at it. Either would settle the cruiser without you, for whoever bought it.

### 14.3 Going up, coming down, and the place you left

- **The way** is the planet's own: past the ceiling you go through the clouds, and out over the way down; dive at the planet, and you come out over the town as at the start. As often as you like. From the wall to where you can fire on the cruiser is 12 to 15 s
  with Boost, and as much back: about half a shot's pause each way. The attack's clock stands still only while the clouds cover the screen (0.6 s).
- **What crosses with you**: your ship as it is and your wing (`foldLeg`), and **two of the base's ships**, the first two on duty unless you marked two in the Hangar *(which two: with the owner)*. All the others hold the ground and never leave it. If one of the
  two is lost or goes home hurt, the next comes up once that one is down. The raiders that were fighting you come after you 6 s later, with the hull they had: the clouds shake nobody off.
- **The cruiser** keeps every hit you did it. The wait for its next shot goes on where it was, a shot already gathering too.
- **What goes on without you.** The two sides are not alike, and that is what keeps it simple:

| You are | There, for real | The other place |
|---|---|---|
| on the ground | the landings, the raids, the marker and the shot | nothing to reckon: each dropship crosses by the clock and lands before you, and the cruiser fires as you see |
| above | the dropships crossing, the raiders, the cruiser and its gun | **the ground without you**, below |

- **The ground without you**, one rule, from §5: a dropship's squad that is down there, or comes down, fights the base alone. **After 40 s it is over: the base has destroyed it, and it has broken what its share of a skipped attack breaks.** That share
  is `breaks(F, G) / units`, `G` what guards the base now with its ships, less the two with you. A squad of which one vehicle in three is left counts a third. One that stood at the tower as you left takes an eighth of the tower as well, so leaving never saves it.
  Come down before the 40 s are up, and its vehicles are there as far along their way as they would have got.

| Broken for each squad left to the base | Usual base | Everything built |
|---|---|---|
| Assault, sector 8 (skipped whole: 3.4 and 1.1) | 0.57 | 0.18 |
| Assault, sector 12 (5.6 and 1.9) | 0.93 | 0.31 |
| Siege, sector 12 (10.7 and 4.0) | 1.19 | 0.44 |

- **A shot fired while you are above** lands unless you spoil it at the gun, or the base has its marker: a chance of `0.5 × G / 81`, one half at most (81 is everything built). It is written down from what the ground fight measures with nobody firing, so the
  base is worth the same seen or unseen.
- **Why nobody gains by sitting in the wrong place.** Above, letting the dropships by costs what skipping them would and pays nothing. Below, leaving the cruiser alone costs a thing and an eighth of the tower for each marker you miss. Whatever settles by itself is never paid.
- **Told in the comms**: going up `THE GROUND HOLDS ITSELF · 5 VEHICLES THERE`; then for each `A SQUAD IS STOPPED AT THE WALL` or `A SQUAD GOT IN · FIELD GUN BROKEN`; going down `THE BOMBARD IS STILL UP THERE · 6 SHOTS LEFT`. The line at the top left counts all that is
  left in both places: `DEFEND CAIRN · 3 DROPSHIPS · 5 VEHICLES · 1 CRUISER`.
- **One fight at a time**: what you left is some thirty numbers, not a fight that runs. Every draw is from the attack's own fork by the squad's or the shot's number, never by the time you crossed: the same crossings at the same steps give the same end.

### 14.4 Who comes, and the ways through

- **As strong as any attack of its size.** The cruiser counts for two dropships, as in space: an assault has 4 dropships and the cruiser (3 at sector 7), a siege 7 and the cruiser. Force and pay as §5 and §13 have them. Dropships in 3 waves, a siege's in 4.
- **The raiders** are the whole roster of that navy (§4), and come where you are: on the ground at the ground's pace; above, 4 to 6 at a time all through the fight, a gunboat, a frigate or an Aegis or Tether among them, some beside the dropships and some by the
  cruiser. That is the footing the small PR after #658 gives the space attack; this one uses it as it stands. Above it is a fight of two forces, with two ships of yours beside you and not eight.
- **It is won** when every squad is settled, the cruiser destroyed or out of shots, and the raiders round you destroyed.

| Way | How it goes | About |
|---|---|---|
| Up first | dropships and raiders over the planet, the cruiser as it comes in; what got by is met below, or left to the base | 4 to 5 min |
| Ground first | the squads as they land, a marker every 30 s; the ground clear at some 4 minutes, then up at the cruiser, or hold on till it is out of shots | 5 to 6 min |
| To and fro | up to break its gun as it comes in (every trip's hits stay), down for the wave that got by, up for the rest | 5 to 6 min |

- **In an attack in space alone**, two of the base's ships go with you and the rest stand between the dropships and the way down.
- **Room left** for a defending satellite over Cairn (being specced apart): what the cruiser aims at is any place given to it (`errand.mark`), and what stands above is carried from one crossing to the next as the cruiser is.

**What it is held to**, by `tests/tools/basefight.mjs --kind both --way up,ground,between`:

| | |
|---|---|
| Everything built, pilot not firing, sat on the ground or above, sectors 8 and 12 | 18 to 20 of 24 assaults, 10 to 14 sieges, in each place |
| Average pilot, everything built | wins 90 in 100; at least 40% of the force is their own |
| Average pilot, usual base, each way | wins 80 in 100 or more; the three ways within 10 of each other |
| Weak pilot, usual base, each way | at most one thing broken more than skipping it breaks |
| Holding the ground to the end, never climbing, an average pilot | wins 70 in 100 or more, an assault |
| Each stock ship with each first gun, a good pilot, each way | 80 in 100; at sector 8, 70, as on the ground alone (ruled 29 December 2026) |
| Going to and fro every 40 s without firing | never better than staying where you began |
| Length | 7 minutes at the most; a siege in which you cross 7.5 on average (ruled as it was built) |

By the clock, before any measuring: the last shot of an assault falls at 362 s and of a siege at 392. With everything built and half the shots stopped, eight of ten land once in eighteen fights; with a usual base, one in eight stopped, nearly nine times in ten.

### 14.5 When it comes, the card, saving, being shot down

- **From sector 7, half of all assaults and sieges** *(for the owner)*: 10 in 20 both, 6 on the ground, 4 in space. A raid is never both: it is two minutes long.
- **The card**: `Assault on Cairn · above and below · about 6 min`. You choose where you begin, `On the ground` or `Above`, by two words on the build map beside `Go` *(for the owner; the old plan drew it by lot)*. The Radar station tells as today, and II the marks.
- **Mid-fight**: what is left of the attack is part of the run (`run.both`) from one crossing to the next. Closing the page, ending the run or being shot down, above or below, settles as today: the tower under half its hull falls; at half or more it stands, and what
  is left breaks by §5, every squad and the cruiser (as two) counted, in both places.

### 14.6 The build

`sim/baseboth.js` holds the attack: the clock, each dropship (`waits`, `crosses`, `down`, `settled`, its vehicles' hulls and how far they are), the cruiser (wait, shots, its parts' hulls), what is broken, the tower's share, the raiders and ships that cross, the Beacon and bay
used. It is plain data. `basefight.js` and `basespace.js` are each made from it and hand it back; a fight of one place alone is made without it, and stays the same to the last bit.

| Step | What, and files | Held by |
|---|---|---|
| 1. Two with you | `sim/baseships.js`, `baseshipsup.js`: two beside you, the rest on guard; the ground and space attacks as they are | `basebandsfull`, `basespace` bands again |
| 2. The cruiser seen from the ground | `sim/cruiserabove.js` (its clock, the marker, the shot, domes), `basefight.js` (guns and ships at the marker), `render/cruiserabove.js` (the model, light, marker, rings, shell and light, all made ahead), comms, radar, sounds; a debug key alone | `cruiserabove.test.js`: every mark stands, 10 s of light at the least, any stock gun has the marker in time, a shot stopped breaks nothing; `gpuframe` `basefight` with it, 10.5 ms at most; still sims unchanged |
| 3. The two places | `sim/baseboth.js`; `world.js` (the ceiling and the dive open for this attack), `run.js` `foldLeg` and `main.js` (the climb folds to `space`), the raiders that follow, the settling and its comms; by the debug key | `baseboth.test.js`: nothing lost, used or broken comes back by crossing; crossing twenty times gains nothing; the same crossings, the same end; a planet's own climb still goes to `orbit`; `simtrace` clean |
| 4. When it comes | `baseattack.js` (`drawKind`, the card, where you begin, `settle`), the build map, `basefight.mjs --way`, `basepace.mjs`, how-to-play; tuning to the table above | bands for each way; the owner's look before it lands |

Four PRs, 2 and 3 the large ones; 1 is of use by itself.

**Cut first, in this order:** Radar II naming the next mark; vehicles found part of the way along (they then start from where they landed); harm to their own under the ring; choosing where you begin (always the ground). **Never cut:** the marker and its light, going
either way at any time, the place you left going on, the ground held to the end being a win.

**What I doubt.** Three calls on you at once, below: tanks, raiders and markers. If the weak pilot's line is missed, the pause between shots goes to 36 s before anything else. And the full base's 18 to 20 of 24 has to come out alike from a fight and from a rule; that is a long
measurement on GitHub, not a guess.

### Built (cairn-roster): on the ground, a variety of their ships with the dropships

The owner, 29 December 2026: "For the fight at cairn - make sure it comes with variety of ships to come with the dropship." What came had been more than cruisers and dropships, but not plain to see.

- **Three jobs** (`sim/baseroster.js`): raids on the base as before (Dart, Strafer, Missile frigate, Gunboat); beside one dropship a wave an escort (a Strafer, Missile frigate, Gunboat, Aegis or Tether leads, each once before any leads again, two Darts or a Strafer on its other side, or one Dart where a wave has a single raid),
  who turn on whoever comes within 460 of it and go free as it settles; the rest go for you and your ships. No group twice running; else each comes as often as that navy's mix has it (kinds not yet met sent first was tried: it brought heavy ones 42% of the time in place of 24%, and cost a good pilot in a stock ship 29 of 198 fights on the ground). The comms name the first escort, once an attack.
- **One clock** (`sim/groundfliers.js`): raids and those who come for you keep the times they had. An escort is the next lot for you, come early with its dropship, and the one after it comes when it would have. It is one lot more where the next was
  over 15 s off (`SOON`), or a raid is still to come in that place, so that you are never left long with nobody new. Nobody waits for an escort: with its dropship down, past half its glide or no room, a later one of the wave has it, or none.
- **Which dropship:** the first of the first wave; after that a wave's second, for the raids come with its first. In a fight in both places always the first, which crosses long after the raids. Escorts leave the raids still to come their room.
- **An escort is weaker** than another of its kind in hull and shield (`ESCORT_HULL`) and in what its shots do (`ESCORT_FIRE`), for it comes on top of the raids; heavy kinds go for the base less often than the mix has them (`HEAVY_RAIDS`).
- **Space** is as it was; so are the front lines' battles, which share `groundfliers.js` (their ships fly alike to the last bit).
- **Raids drop fewer shells** (`RAIDS.load`), where this spec says one a sector and twelve at least: 7 below sector 7, and from there four fifths of it, ten at least. An escort's ships fire on the base beside them, and an average pilot is to lose 2.6 things at most in a fight won: 3.1 and 2.4 at sectors 8 and 12 with the old load, 2.8 and 2.2 with this (96 fights each).
