# Cairn: the trade port, the outposts and the life of the city

Designed 2026-12-26, a part of the home planet's design (`2026-12-25-home-planet-design.md`, "the base's design" here; its § numbers
are given as "base §2"). Docs only: nothing is built. *(Owner)* said or agreed to by the owner; *(Ruling)* settled here, open to the owner.
The look is approved: `docs/mockups/cairn-life/` on branch `cairn-life-look`. Figures of the base's code are those of branch `base-works`.

*(Owner)* "the city feels very.. dead? ... Can we have a business center of some sorts? By edge of the cliff ... can be upgraded. Where we
can see trade ships flying in and out. It gives tiny amt of passive income." "10 credit, 25 credit, 50 credit, 75 credit, and 100 credit. 5
levels, where it gets better visually and sees more traffic." "Can we have B as the main, with bits of A in it ... And yeah carts but no
people." On the outposts: "an option of purchase. Make it damageable. They should be pretty expensive. Upgrading it gives it small defense
weapons and higher level even defense ships that they manage themself." "They don't need ground defenses right?"

## 1. The whole of it

| | What you get | What it asks |
|---|---|---|
| **Trade port** | 10 to 100 credits for every sector cleared; the busiest place in Cairn | 21,600 in five steps |
| **Outposts**, four | each its own side's lookout, a shield refill once an attack, later guns and ships of its own | 51,000 each in four steps |
| **City life** | lift, waterfall, shuttles, birds, carts, strip crews; a city that shows an attack coming and how the last one went | free, for everyone |

**One rule for the port and the outposts** *(Owner for the outposts; for the port: Ruling, §3)*: they stand in levels, and **a hit breaks only the
top one**. What is under it goes on working. Mending costs a quarter of *that level's* price, less the Workshop's share; the yard mends it too;
one more level cannot be bought till it is whole. At most one level of each is ever broken. After the tower falls the price is an eighth, as
for all else that still stood (base §6). They cannot be salvaged, moved, or built anywhere else *(Ruling: with the lower levels still standing
there is nothing to clear away, and no wrong click can cost 24,000)*.

## 2. The places

The wider top (`cairn-wider`) moved the brink out to about 672 on the three sides an enemy lands on, and left it by the strip as it was.
Checked against its `gen/baseplan.js`:

| | From the tower | What the wider land did to it | Settled |
|---|---|---|---|
| **Port**, 77 degrees | brink 392 | nothing: from 32 to 126 degrees the brink is what it was | at (88, 382), as drawn |
| Lift, 103 degrees; waterfall, 114 | 382; 389 | nothing | (-86, 373); (-158, 355), as drawn |
| **West** (-1020, 220) | 1,043 | its hill is cut to 130 across; part of the ground under it is 200 lower | same place, on a hill made for it |
| **North** (100, -1140) | 1,144 | little: a low hill, 157 high, ragged | same place, made level |
| **East** (1120, 140) | 1,129 | little: 247 high, one corner gone | same place, made level |
| **South** (-220, 1000) | 1,024 | the hill is gone: two crumbs, 186 high, are left of 256 | same place, on a hill made for it |

- **The four places the owner agreed to stay** *(Ruling)*. No natural hill is left in the west or south that holds an outpost (184 by 102 of level ground at
  IV): none was found from 930 to 1,330 out. So the land is given one, as it was given level landing grounds: `gen/baseplan.js` gains
  `OUTPOSTS`, and `land` brings each hill up to its top.

| `OUTPOSTS` | x, z | Top | `yaw` of its strip | Its side |
|---|---|---|---|---|
| `west` | -1020, 220 | 250 | 0.5 | the west landing ground, 508 off |
| `north` | 100, -1140 | 170 | 2.6 | the north landing ground, 600 off |
| `east` | 1120, 140 | 250 | 2.2 | the east landing ground, 596 off |
| `south` | -220, 1000 | 230 | 0.25 | the port, the strip and where you come out of the clouds, 242 off |

  In `land`, last: within 175 of one, `y = mix(y, top + 3 * baseNoise(x, z, 90, 2), smooth(R + 26, R, d))`, `R = 118 + 10 * baseNoise(x, z, 70, 2)`.
  Tried: level to 8 over the whole of a level IV, its foot 146 or more from the lower table's edge (the wider top asks for 140), and
  no land over 265 along the line of any strip. The hills are there for everyone from the start, bare.
- **How far.** 1,020 to 1,144 at Boost's 150 is the 7 s that was told, but a stock ship's Boost lasts 2.5 s: from the tower it is **about 10 s**, from the
  side's landing ground 4 to 7. It is far enough to be a choice and near enough to make. No figure changes for it.
- **Everything on the cliff is placed by `brink()`**, as the drawings do; the outposts by `OUTPOSTS` and `land`, never by a number typed twice.
- **What must know of them:**
  - the raiders' height over what stands (`basestands.js` `createTops`, a grid 345 out): the port reaches 462 to 605 from the tower by level, so the grid goes to 622.5; an outpost is no part of it but a disc of 100 at
    its top and 16 more, 40 from level III. Stands are all placed at `LEVEL` today: one gets a height of its own (`y`), as the outposts' tops are 170, 230 and 250;
  - a dropship's glide, which calls no way `clear` within 140 of an outpost;
  - the grid of the ground (`baseground.js`, 840 out): four patches 240 across, not a wider grid, laid only for outposts that stand;
  - what a ship keeps clear of in the take-off (`basesolids.js`): it drops all under 160, and the port hangs down to 79. The port gets a grid of its own, from 60 up, and each outpost a small one.
- **The take-off's edge moves out** *(Ruling)*: the ship begins to come round at 1,300, not 900, and is brought round at 1,700, not 1,500, or nobody could fly round what they
  bought. Known already: it can weave between two hills some 1,190 out at -40 degrees (`docs/backlog.md`); not to be made worse, measured by `takeoff.test.js`.

## 3. The trade port

*(Owner: levels, pay, look; the prices were put to the owner with the picture, and approved.)*

| Level | What stands there (as drawn) | Price | A sector cleared pays | Fixing its top level |
|---|---|---|---|---|
| I | one bay in the rock, a hall, a crane | 800 | 10 | 200 |
| II | two bays | 1,800 | 25 | 450 |
| III | three bays, a harbour tower, **the first pier** with two pads | 4,000 | 50 | 1,000 |
| IV | two floors, **a pier each side** | 6,000 | 75 | 1,500 |
| V | **the great arch** and its hauler, **four piers**, eight pads, more cranes | 9,000 | 100 | 2,250 |

- **It pays for a sector cleared**, in space, on a planet, a boss, a battle or an attack held; nothing for one you lose, for a visit, for the take-off or for time.
- **When, exactly:** once, as a cleared sector is left, by the port as it then is. Two places leave one: `atWarp`, and `endRun` for a run that ends before its gate (closed or shot down after the clear). Both go through **one new
  function**, in this order: the fight over the base settled (`baseSettled`), the port paid, the yard a sector on (`yardWorked`). So a port hit in that fight pays a level less, one the yard mends at that gate pays whole from
  the next, and an attack skipped at that warp (settled after) has not touched it. What it pays adds to `run.portPay`; `earnings` gives that as `fromPort` and `net` adds it, so the wallet can spend it at that warp.
  **Trap:** counted live from `run.base`, a port improved on the next visit would pay for sectors already flown.
- **It takes no lot, no spot and no limit**, and needs no other building.
- **Can it be hit?** *(Ruling)* Yes, but only from the air: a part of the base that nobody could touch would be the one thing not worth guarding. It is one more thing for
  the raids that go for a *building* (`RAIDS.jobs`), which take the nearest. Vehicles do not aim at it (no way leads to the
  cliff, and a siege gun would shell what it cannot see), nor dropships, and the cruiser (PR 10) breaks it only as "one thing", like any other. Its hull is a building's by level:
  400, 500, 600, 750, 900. In a skipped attack it is one thing inside the wall (a chance of 1, not 3).
- **Broken, it pays what the level under it pays**: a V pays 75, a I nothing. *(Ruling.)* Broken already, no raid goes for it and no skipped attack picks it: nothing more of it can break. It stays solid. Under the base's older rule, a quarter of all a thing cost, a V would ask
  5,400, all it earns in 54 sectors, and pay nothing meanwhile.
- **Under attack its ships are gone**: from the first alarm none comes in, the cranes stand, its lamps stay lit. That is also what keeps the fight's frame.

**What it is worth.** Beside a run's earnings (base §2: 7,200 for six sectors cleared):

| Level | The step pays for itself in | Runs of six (of four) | The port so far, all of it | It adds to a run of six |
|---|---|---|---|---|
| I | 80 sectors | 13 (20) | 80 sectors | 0.8% |
| II | 120 | 20 (30) | 104 | 2.1% |
| III | 160 | 27 (40) | 132 | 4.2% |
| IV | 240 | 40 (60) | 168 | 6.3% |
| V | 360 | 60 (90) | 216 (36 runs) | 8.3% |

- **No money machine.** At its best it adds 600 to a run of 7,200. In sector 1 alone, which banks about 560, 100 is much; but leaving to do it again
  earns less a minute than going on (sector 4 alone banks 1,500). Skipped attacks cost a III about a tenth of what it earns, a V less; what fought ones cost is `basepace.mjs`'s to say, and must stay under a quarter.
- **Plainly: IV and V are poor deals as money.** Whoever buys the whole port in the first three runs owns the rest of the base (541,700) after 72 runs, not 75.
  They are bought for the look, and to have done it. That fits "tiny amt of passive income". Should they pay sooner, the owner could set IV to 5,000 and V to 7,000 (200 and
  280 sectors); **not done, and not advised.**

## 4. The outposts

*(Owner)* Each is bought by itself, in any order, **from the air only is it attacked and only at the air does it shoot**.

| Level | Price | What stands there | What it does | Fixing it |
|---|---|---|---|---|
| I | 5,000 | houses, a short strip, small planes | sees its side sooner; **a full shield** once an attack | 1,250 |
| II | 8,000 | greenhouse, shed, **two flak guns** | shoots at what flies near | 2,000 |
| III | 14,000 | watch tower, **a flak battery**, a pad | **one ship** of its own | 3,500 |
| IV | 24,000 | a wall round it, a dish, **a second flak battery** | **two ships**, better ones | 6,000 |

- **Changed from the drawing** *(Owner: air guns only)*: level IV's rocket carrier (it hits the ground) and point defence go; a second flak battery takes the carrier's stand.
- **Sees its side sooner:** west, north and east say it 15 s before a dropship starts down to their landing ground (`LANDING IN THE WEST`), and its ground is marked on the radar;
  today you hear as it starts, 20 s from the ground. It is said as the lot's wait passes 15 s and there is room for its vehicles; with no room then, it is told as today: **nothing it says ever moves when a lot comes**.
  South has no landing ground: as the time to the next raid on the base (the fliers' `gap`) passes 10 s it says what that is for (`RAIDERS FOR THE TOWER`; a second at its heels goes unsaid). The very first, 3 s after
  you arrive, is told at once.
- **The shield:** come within 45 over its strip's deck, 30 of its line and 62 of its middle along it, for a moment, at any speed and heading, and your shield is full: once an attack for each outpost.
  With a full shield nothing is used. No key, no message before: its strip lamps run in a chain while it is to be had, and stand still after. It never mends the hull. It
  is a reason to go out there, paid for in time: 20 s away is most of the 25 after which a tank left alone at the tower hits it as hard as anything can (`ON_TOWER.alone`, 6 against 0.25 while you fight it).
- **Its guns** are the base's own (`baseguns.js`, level I, the fire of `baseFire`: next to nothing on a dropship you have not hit, 0.65 once you have). The Gunnery school has no part in them, and they take none of the 26 places.
  **They are not targets and have no hull**: they stand on a list of their own, not in `guns.guns`, which raids and vehicles choose from. They go when their level breaks.
- **Its ships:** an Interceptor at III, as one of the base's at level I; an Interceptor and a Gunship at IV, as at level II. On the base's roster (`baseships.js`), `BASE_SHIP_FIRE` theirs too, with `keeps` made a
  place: `{ x, z, r }`, the tower and 500 for every third of the base's, the outpost and **650** for these. That takes in its own landing ground and stops 370 short of the
  tower at the nearest. No foe there: they circle over it. No Hangar place, no Medical bay, no going home hurt: one shot down is there again after the fight, for nothing. One in the air as its level breaks flies on.
- **At most 4 up over all of them** *(Owner)*, beside the base's eight and the Beacon's three. They rise as the first dropship starts down: one from each outpost that has
  any, nearest first to where that dropship lands, then the second ones, till four fly. As one falls the next that waits goes up.
- **In space** (PR 10, and the space part of both) outposts have no part: none is hit, none sends ships. What one has used on the ground stays used.

**What comes for them** *(Owner: a few raiders split off for one, never dropships)*

- **One attack in two** goes for an outpost too, for **one** of them. It is on the card: `fight.posts`, null or the four sides in an order, from a fork of its own (`fork('outposts')`: no
  other draw moves). The first in that order that is **whole** is the one: one with a broken level is passed over (nothing more of it
  can break), and with none whole none is gone for. A Radar station II says which, under what is known on the build map: `They will go for the west outpost.`
- **In the fight:** with the second lot of dropships one group of raiders, drawn as a raid's (`raidMix`), comes in 900 beyond the outpost and goes for it. It takes the place of one of the groups that
  come *for you* *(Ruling: how strong an attack is never goes by what you have built, base §4; and the raids on the base all still come, so the base alone is relieved of nothing)*.
  **Trap:** in `sendFliers` it is that ordinary group that makes the next raids due: this one must do so in its stead.
  You are told as it sets out and have about 20 s: `RAIDERS GOING FOR THE WEST OUTPOST`; the outpost is pinned to the radar's rim till it is over.
- It drops 7 to 11 shells between them, each number as likely, as a raid's own; an outpost stands **9 hits and breaks on the 10th**, whatever its level or the sector (its hull is 9.5 of those shells' damage at that sector). A shot brings a shell down.
  If every one lands, that is 4 raids in 10. Then its raiders fight as the others do. It is said how it went: `WEST OUTPOST HOLDS`, or `WEST OUTPOST HIT · LEVEL III BROKEN`.
- Only the one they go for can be hurt, only once, and only by their shells: every other shot stops on an outpost and does nothing (the rule sits where a shot strikes, `standThing`'s `struck`, and where a shell bursts, the world's `blast`: raid shells burst). Losing it changes nothing about winning.
- **Never forced:** staying at the tower is right as often as going. **Limits, to be measured:** with nobody going there it breaks in 4, 3, 2 and 1 raids of 10 at levels I to IV
  (within 1 of 10); with an average pilot who goes, in at most half of those. If they miss, the number of shells is moved first, then the hits an outpost stands.
- **Broken:** its top level lies burnt and dark, what is under it works on; all of it stays solid, the wreck too. A broken I is nothing till it is fixed.
- **Left before it is settled** (shot down, run ended, page closed; `settle`): still to come or under way, it breaks by the chances below. Won meanwhile, it holds: nothing breaks after a win. If the tower falls, its level is marked
  `fell` with all the rest.

**Skipped** (base §5): the same draw. If the card goes for one, it breaks with the chances above (`POST_BREAKS`, 0.4, 0.3, 0.2, 0.1), from the attack's own fork, and then **in the place of one of the things the attack breaks**, not over and
above them *(Ruling: over and above, a full base would pay more to mend than defending pays)*; where the attack breaks nothing else, it breaks alone. An outpost adds 2 for each level above the first to the guard `G`. Base §5's rule is that
mending costs on average no more than going would have paid:

| Mending on average: base and outposts | None | One at I | One at II | One at III | One at IV | Four at IV | Pay |
|---|---|---|---|---|---|---|---|
| Usual base, sector 8 | 1,000 | 1,140 | 1,130 | 1,130 | 1,050 | 760 | 1,350 |
| Usual, sector 12 | 1,670 | 1,810 | 1,760 | 1,730 | 1,620 | 1,160 | 2,150 |
| Everything, no defending ships yet, sector 8 | 1,190 | 1,140 | 1,210 | 1,270 | 1,270 | 1,100 | 1,350 |
| the same, sector 12 | 2,090 | 2,040 | 2,090 | 2,140 | 2,120 | 1,810 | 2,150 |
| Everything with its ships (base PR 9), sector 8 | 1,150 | 1,100 | 1,170 | 1,250 | 1,250 | 1,110 | 1,350 |
| the same, sector 12 | 2,000 | 1,920 | 1,980 | 2,050 | 2,040 | 1,790 | 2,150 |

The rule holds in every row, **but in a full base at sector 12 only just**, as it did before; the port, one more thing that may break, adds some 10 there and up to 50 in a usual base. The rows are worked out from base §5's and §13's averages, not
flown: `basepace.mjs` must confirm them. If one fails, `POST_BREAKS` comes down, never the pay.

**On a bad day it does not hold:** a level IV hit costs 6,000 (4,200 with the Workshop at III), two or three attacks' pay. That is one attack in twenty; the yard mends it for nothing.
*(Were every attack to go for one, a full base would break the rule: hence one in two.)*

**What they are worth, plainly:** as fire they are a bad deal, by design. Level IV asks 24,000 for a flak battery and a ship that cost 3,000 in the base. What is worth its price is level I, a full shield in every attack
for 5,000; II to IV mostly guard that. *(Owner: "They should be pretty expensive.")* All four at IV, 204,000, are 28 runs of six; with the port the whole of Cairn is **767,300**, about 100
runs, where it was 75. If that reads as too long, 5,000, 7,000, 10,000, 14,000 (36,000 one) would bring it to 91. **Not changed: the owner's.**

## 5. The life of the city

*(Owner: the lift, the waterfall, shuttles, birds, traffic, strip crews and carts, yes; people in the streets, no.)* For everyone, from the free start, for nothing.

| | How many | From |
|---|---|---|
| Cargo lift on two masts, down to the lower table; the waterfall beside it | 2 cars | `cliff.js` |
| Freighters, haulers, shuttles, skiffs and a patrol, each on one errand between things that stand (Built, A) | 11 to 16 | new |
| Carts on the way inside the wall, lamps on | 10; more on the piers from port III | `town.js`, `port.js` |
| Strip crew round the second pad, a cart, a tug that tows a small plane | 7, 1, 1 | `town.js`; its towed ship was a ship model: a plane instead |
| Birds, that part round your ship | 130; Low none | `air.js` |
| Trade ships, cranes and carts of the port, by level | 3, 6, 14, 28, 39 | `port.js` |
| An outpost's planes, to and from Cairn; its own crew by its shed | 2 or 3; 3 to 6 | `outpost.js` |

- **Nothing that moves is solid**, is a target or is heard as a fight's: you fly through it; birds make way. What stands is: the lift's bridge, masts and depot and the water's spout are a piece of `build.js`, and solid by that.
- Trade ships come and go on bearings 52 to 78 and **120 to 150** degrees, out over the drop: never across the strip's end or a visit's way in (0 degrees). The drawing's 108 to 142 led over the south outpost.
- **It moves only in frames that are drawn anyway.** The hangar's picture behind the dock stays still, as now, and View city still stops after 60 s
  (`heat`: at rest 0 frames). Nothing here may ask for a frame.
- **Seen where it stands:** View city today circles the town and sees no cliff. It gets a row of names at its foot, `City`, `Port`, `West` …, those you have (click, or
  Tab); the port's camera keeps to its front (bearings 20 to 150, 150 to 420 off), an outpost's goes all round (120 to 350 off).
- **By the hour:** lamps, windows, glows and birds take the one figure the day and night work gives (`lamps`, 0 to 1, in the trial `render/base/hours.js`). No clock and no night of their own.

**The city reacts.** One function, `moodOf(base, fight)` in `render/base/life.js`, decides, once a change:

| Mood | When | What is seen |
|---|---|---|
| calm | else | all of the table above |
| alarm | an attack is on, till it is won or lost (the fight's `over`) | no trade ships, shuttles, carts, lift or birds; the crew is gone; **12 sirens** on masts, amber, one low beam each turning slowly for the first 8 s, 4 s at each next wave and 8 s as the tower falls under half, else their lamps blink; searchlights by night |
| hurt | anything is broken | as calm; a fire crew with its cart and hose at the two dearest broken things, scaffolding as now; windows dark there |
| won | an attack was flown and won: for the 3 sectors after (`feast`, §6) | lamps along the strip, a crowd of 160 there; fireworks for 20 s as the fight is won, and in View city |

Hurt and won may hold together: crews at the holes, a crowd on the strip. Amber, never red: red is the enemy's and a warning's.

## 6. Save, shop, map, words, sounds

```
progress.base = { …,
  port:  { level: 3, broken: true } or null,      // broken: true or 'fell'; its top level alone
  posts: { west: { level: 2 }, … },               // 'west', 'north', 'east', 'south'
  feast: 0,                                       // sectors the city still celebrates: 4 as the fight is won, the same gate takes the first
}
```

- **Old saves** have none of it and get `null`, `{}` and `0`: nothing they hold changes, no version number. `mergeBase` drops unknown sides and levels (**its `levelIn` stops at 3: these go to
  5 and 4**) and what is marked broken but absent.
- **Keys** in `sim/base.js`: `port`, `postwest` to `postsouth`; `placeOf` gives `port` and `post`. `standsAt(t)`, its level or one less when broken, is what
  pays, guards, shoots and shows. `fixPrice` takes the top level's price for these two kinds, all levels' for the rest. `Fix all`: they come with "the rest from the cheapest", after the walls; the yard,
  `breakAt`, `fall` and `mark` take them as anything else. `worthTaking` counts one with a level still standing. `grownBy` counts the port's levels, not the outposts'.
  `quieter` takes one off `feast` too, also with `quiet` at 0, where it returns early now. `sceneOf` hands on `port`, `posts` and `feast`: a fight's hits are drawn from it (`view.js` `drawBroken`).
- **The run** adds `portPay`; `endRun`'s summary `fromPort`, repaired by `mergeSummary` as the other figures; the run-over screen a line `Trade port` under `Sectors`, only when it is not 0. `Cairn` stays what was spent.
- **On the build map:** the port at the brink; the outposts, off the sheet, as four marks at its edge on their true bearings with a short arrow out (the map does not
  shrink for them). Both are picked, by mouse or arrows, like any place.

| Picked | Words (the panel's own form: name, one line, what the next level adds, a button) |
|---|---|
| Trade port | `Pays for every sector you clear.` `Level III: pays 50 a sector, and the first pier.` Bought: `Pays 25 a sector.` Broken: `Level III broken. Pays 25 till fixed.` |
| West outpost | `HITS AIR` from II. `Looks after its own side.` `Level I: tells of landings sooner. Fly along its strip once an attack: full shield.` `Level II: two flak guns.` `Level III: a flak battery and a ship of its own.` `Level IV: a second battery and a second, better ship.` Broken: `Level III broken. Works as level II.` |
| Only I on sale (PR D) | no button, no line of what the next level adds: `POSTS_SOLD`, 1 till PR E, beside `ON_SALE`, which knows no levels |
| What stops it | as now: `Short 250`; on a broken one the button is `Fix`, and `Improve` is not there |

- **The comms** (news lines, none in the middle; the same few words as the fight's own): `LANDING IN THE WEST`, `RAIDERS FOR THE TOWER` (or `FOR A GUN`, `FOR A BUILDING`), `RAIDERS GOING FOR THE WEST OUTPOST`, `WEST OUTPOST HOLDS`,
  `WEST OUTPOST HIT · LEVEL III BROKEN`, `PORT HIT · PAYS 50 TILL FIXED`, `SHIELD FULL`. Skipped, they count among the broken: `Cairn held off the Compact. 3 broken.` The first
  sector after buying the port says nothing: the run-over screen does.
- **Sounds, all there already:** the `siren` once as an attack begins, not in a loop; `pickup` for the shield; `liftOff`, softer, as an outpost's ships rise; the raids' shells and blasts; a dull flak burst for a firework. The port, the lift and the water are silent *(Ruling: the city has no sound of its own yet; a hum for all of Cairn would be its own small job)*. Each new event has its line in `audio/silent.js` or a sound.
- How-to-play: two lines, the port's pay and the outposts' shield.

## 7. The limits

**What binds first.** With nobody fighting, everything built, sector 8, the base may destroy **55%** of the force, and that limit is never loosened. It stood at 53% with the wider top; with the school and the Beacon
(`base-works`, still being settled) at 49 to 53%. Read it again when that is on main: what is left then is all there is. The force is dropships and
vehicles; fliers do not count. So the outposts are made to add nothing there by themselves: their fire on a dropship you have not hit is the base's own 0.05, no raid on the base is taken away, and nothing of theirs comes over the town.

| Limit, at sectors 5, 8 and 12 (`basefight.mjs --posts 0,1,4 --post-level 1..4`, `npm run remote`) | |
|---|---|
| Nobody fighting, everything built and four outposts at IV: destroyed in five minutes | at most 55%, and at most 2 more in 100 than without them, the same 48 seeds |
| Sitting out, the same: lost | 9 in 10, as now |
| The four files of base bands (`basebands`, `basebandsweak`, `basebandsfull`, `basebandsstock`), whose bases have no outposts | the same to the last bit |
| Everything built and four at IV, average pilot: broken; the tower; the base's share | inside `basebandsfull`'s own limits |
| A won fight's middle length | within 5% of the same without |
| The full shield, a pilot who takes every one: wins | no limit above (base §13, PR 6); the tower still ends under 95% |

**What gives way first, of the outposts' own figures, in this order:** 1. their fire on a dropship you have not hit, 0.05 to 0; 2. how far off their ships take a foe, 650 to 450 (then they stay off the landing grounds); 3. ships up at once, 4 to
3 to 2; 4. one gun fewer at IV. Never the base's own guns, school or Beacon, and never the 55%. If all four are spent, stop and report.

**The step** (`baseperf.test.js`, no dearer than a full fleet battle): four outposts at IV would be 16 more guns and 4 more ships. To save that, **an outpost sleeps**: its guns take no step till an enemy flies within 750 of it, asked once a
second for each. Two landings and a raid wake three, fliers may wake the fourth: the test holds all four awake, and what sleep saves is over and above.

**The frame** (High, 1728 by 1000, ratio 2, `gpuframe`, best of 12 in turn with and without): base §9's limits stay, `base` 8 ms and `basefight` 10.5. The wider top read 7.7 over the city and 8.3 to 8.5 in the fight, so there is **little room
over the city**, and day and night wants part of it. Read again when that is in; then:

| Part | At most | How |
|---|---|---|
| Port, still | 0.15 ms, 1 draw, 20,000 triangles at V | one mesh, one piece of `build.js`; past 700 the crates, ribs and rails are left out: they are last in its index, so a shorter draw |
| All that moves, city, port and outposts | 0.15 ms, 1 draw, 30,000 triangles at V | the drawings' `movers.js`: each mover's way is worked out once into a row of a picture, its corners read it in the vertex shader; a frame hands over the time |
| Lamps' glow, water, birds | 0.1 ms, 3 draws | one each, moved in their shaders; the glow's sizes are capped on screen, or coming close to 170 lamps would paint it many times over |
| Outposts, still | 0.1 ms, 1 draw each, 5,000 triangles | houses, wall, **guns and parked ships joined into the outpost's one mesh** in the kit's far shapes |
| Alarm or feast | 0.05 ms, 1 draw at a time | beams, searchlights and fireworks never together |
| In a fight: an outpost awake, 4 ships | 0.3 ms | its guns are drawn singly only while it is awake and within 900; then the joined ones are left off the end of its draw |

- That is 10 draws at most where the drawings had 51 (42 of them outposts' guns and ships). Their whole cost was 0.4 ms on a busy machine; what is asked for here is **0.5 at most, together**.
- Movers cast no shadow. The port casts one, and its cliff must lie inside the shadow's frame (cut to the land at present: `render/base.js` `SHADOW`). Low: no birds or spray, half the movers.
- If 8 ms will not hold: fewer birds, then spray, half the shuttles, the port's second floor of crates; never the ships in and out, which are what was asked for.
- A purchase makes one mesh and the movers' picture, a part of a frame at a time (`base.showing`). In a fight nothing is made but the one piece a hit changes, as the base's own are now.

## 8. What could go wrong

| Risk | What is done about it |
|---|---|
| You are pulled away from the tower, and it falls | told once, never again; an outpost is never worth a run, and its line on the map says what fixing costs |
| Three moving things too many over a fight | the alarm empties the sky but for who fights |
| The port reads as clutter at the hangar | it is under the brink, seen from the drop, the port's own view and a visit's way in |
| Four sides, four full shields: too easy | one each an attack, 20 s there and back; `basefight.mjs` with a pilot who takes them all; if it halves what a fight costs, only the outpost nearest the raid gives one |
| A second place to buy ships confuses | no choice there: a level is a level |

**Cut first:** the crowd, the hose, the chain of strip lamps, level IV's wall. **Never cut:** the ships in and out of the port, the sirens, the shield.

## 9. What must be drawn

Most is there, approved: the port's five levels, the outposts' four, lift, waterfall, shuttles, carts, crews, birds, sirens, fireworks. Still to draw: the port **with its top level broken** at each of five (dark mouths, a pier broken off, smoke; the outposts have theirs,
`hurt`); an outpost's second flak battery in the carrier's place; both on the build map (five signs of the port, one of an outpost with its level); far shapes. The sirens were weak in the still: the PR shows them by day and by night. Every solid that is new goes through
`modelcheck`; pictures by `npm run shot`, a film of 40 to 60 s at the end by `npm run film`.

## 10. The PRs, in order

Each full tier, as base §12 has it: a fragment, `docs/verify/` lines, a fresh review, safe on main alone. All wait for **`cairn-wider`** and **`base-works`** (they change `baseplan.js`, `base.js`, `baseattack.js`, `basefight.js`, `run.js`, `basemodel.js`).

| PR | What, and files | Tests and tools | Drawn, shown |
|---|---|---|---|
| **A. The city moves** | `render/base/movers.js`, `craft.js`, `life.js` (what moves, by mood: calm and hurt), `cliff.js` (lift, water), glows and birds; `CLIFF` angles (port, lift, waterfall) in `gen/baseplan.js`; `render/base.js` `update`; the moods' other two left for C | `baselife.test.js`: ways end where they should on the ground as it is, none crosses the strip's end or a visit's way, the shader's place equals the page's within 0.5, at most 5 draws, none made by `update`; `gpuframe` `basecity` and `basedrop` in turn with main; `heat`: hangar at rest 0; `takeoff.test.js` | shot `baselife` by day and night; a 40 s film |
| **B. The trade port** | `sim/base.js` (`port`, `standsAt`, prices, `fixPrice`, merge), `run.js` (`portPay` in `atWarp`, `earnings`, `endRun`, `mergeSummary`), `baseattack.js` (one of what a skipped attack breaks), `basestands.js` (its hull and solids; the grid to 622.5), `basefight.js` (a building for the raids, not for vehicles), `ui/basemodel.js`, `basemap.js`, `summarymodel.js`, `messages.js`; `world.js` (what stands and is struck), `audio/silent.js`; `sceneOf`, `piecesOf` in `render/base/build.js`, `render/base/port.js`, its movers, `basesolids.js`; `ui/cityview.js` and `render/base/orbit.js` (the row of names) | `port.test.js`: paid once a cleared sector, at the level then, none lost, visited or idle, improved on a visit pays from the next, broken pays the level under; `base.test.js`: every price, no way to gain by any order of buying, breaking, falling, fixing and reloading; old saves; `baseattack.test.js`: same draws, base §5's table still within the pay; `basestands.test.js` on the port; `basebands*` unchanged; `gpuframe` | the five levels and one broken, on the map too |
| **C. The city reacts** | `life.js` `moodOf`, alarm and won; `feast` in `base.js` and its `sceneOf` (set in `run.js` `baseSettled` on a fight won, one less in `quieter`); sirens, beams, crowd, fireworks | `baselife.test.js`: each mood from its state, never two of beams, searchlights and fireworks, all of calm gone in a fight; `gpuframe` `basefight` with an alarm; `baseperf` | shots of the four moods, by day and night |
| **D. Outposts, level I** | `OUTPOSTS` and the four hills in `gen/baseplan.js`; `base.js` `posts`; `baseattack.js` (`fight.posts`, `POST_BREAKS`, `G`); `sim/baseposts.js` (new: which is gone for, its raid, told sooner, the shield, how it ended), called by `basefight.js`; `world.js` (`fly` takes a place; stands of another height), `ui/radarmodel.js`, `radar.js` (the pin, the marked ground), `messages.js`, `audio/silent.js`; `takeoff.js` edge, `basesolids.js`, `baseground.js` patches; map, words; `render/base/outpost.js`. On sale: level I alone | `baseplan.test.js`: §2's table, level to 8 over a IV, foot 140 clear; `baseposts.test.js`: one of two attacks, one outpost, never a dropship, its group taken from yours and every raid on the base still sent, a loss changes neither win nor length, the shield once and only when short; `baseattack.test.js`: every older draw to the last bit, §4's table; `takeoff.test.js`; `basefight.mjs --posts`; `basepace` | the four hills bare and built; one hit; the way there from the seat |
| **E. Outposts, levels II to IV** | `baseguns.js` (guns that stand elsewhere, asleep and awake), `baseships.js` (`keeps` a place, four up), `baseposts.js`, joined and single guns in `render/base/outpost.js`; `basemodel.js`; all four on sale | §7's table by `npm run remote`, all of it; `baseships.test.js`: never past four, none takes a foe over 650 from its outpost, the next goes up; `baseguns.test.js`: only at what flies, asleep takes no step; `baseperf` with four awake; `gpuframe` `basefight` with one awake | levels II to IV, each hit; the fight at one, seen from the seat |

| May run beside | Must wait |
|---|---|
| **A** beside `stalker-models` and base PRs 9 and 10 | for `cairn-daylight` (both change `render/base.js`, its skin and its lamps' figure) |
| **B** beside `stalker-models`; beside 9 and 10 with care | for A |
| **C** beside `stalker-models`, 9, 10 and D | for A and B |
| **D** beside `stalker-models` and C; beside 9 and 10 with care | for B; not beside 11 |
| **E** beside C and `stalker-models` | for D and **9** (the roster and eight up); not beside 10 or 11 (all change `baseships.js`) |

*With care:* both add to `base.js`, `baseattack.js`, `basemodel.js` or `world.js` in other places; the second to land merges. 11 and D both change the card, `basefight.js` and what crosses between legs.

Order: **A beside 9; B; C and D beside 10; E; then 11**, which so carries what the outposts have used and lost between its legs, with a test of it. If 11 is ready before D is begun, it goes first, and D brings that test.
A and C make a patch version's worth each, B, D and E a minor one.

## Built

### A, the city moves (`cairn-moves`)

Moves by day and night: 11 craft in the air's timetable in the first base and 16 in the full one, each on one errand; five to ten carts, two lift cars at the cliff, two falls of water, seven crew behind and before the ships on the strip's second pad (with none there, round a small plane; away while one there is in scaffolding), a tug that takes another from stand to stand, 110 birds
in two flocks; and by what is broken, the yard's cart and four hands at each of the two dearest things. Every way is worked out once into a picture (`src/render/base/movers.js`); a frame hands over only the time.
Four draws: the movers, the water, the birds, and the lamps' glow by night.

Where it differs from the drawing, and why:

- **The craft go by a timetable** *(the owner on the first film: "why does it look like organized rings of vehicles flying around? It looks very weird")*. The first build strung
  44 skiffs and six ferries evenly along two closed lanes. The lanes are gone.
- **Each craft has one errand, and goes nowhere but between things that stand** *(the owner on the second: "make sure they have a goal, or go to our existing buildings in some way. They can be coming from outposts too")*.
  The errands (`errands` in `traffic.js`), read from what the base has:
  - **freight:** two freighters come down from space to the lift, whose boxes lift off on a frame with fans of its own, are put down on its bridge, and which go up empty;
  - **ammunition:** a hauler takes a rack of shells from the lift to the guns by the strip and outside, another to those inside, sets it down on the gun's plate and leaves without it;
  - nothing lands, stands or drives where the base's own ships stand: a plate too near one before a broken Hangar is left, a road that runs under one is shut;
  - **parts:** a hauler takes an engine and plates from the Workshop to the Hangar; without a Workshop from the lift, without a Hangar to the crew by the strip; and while the Builders' yard mends something, from the yard to that;
  - **people:** shuttles between the Homes, the houses, the strip's crew and the tower, one for each, five at most: three people walk out to it and in at a door by the tower;
  - **visitors:** three skiffs from space to the tower's lower terraces, whose people walk in there too;
  - **patrol:** a pair rolls off the strip one after the other, goes out over the drop, comes back from the north west and lands on it.
- **What is not bought, or is broken, is nobody's errand**, nor what stands under a shield dome (no craft flies through one) or under a crane; while the tower is hurt no people or visitors come. A gun on the wall has no plate: it is fed from its bastion. With a dome over the strip's inland end (on i2 or i3) the patrol stays away.
- **Landing plates:** each lot, each spot but the wall's and each group of houses has a plate beside it (`PLATES` in `gen/baseplan.js`), drawn while it is in use, clear of all that may ever stand there and of each other. i3 and l7 share one: there is no room for two.
- **An outpost** is to be one more place like `runway` in `traffic.js` ({ name, by, at, yaw, run, landed }): an errand that names it has craft roll off its strip and land on it, and nothing else need change. Today the one place outside is `space(bearing)`.
- **How it is laid** (`timetable.js`): a round of 768 s, 1,024 keys a craft, in which each goes its errand several times with waits of different lengths, out and back by the same side of the tower and never quite by the same line. A way is laid over all that stands. Then each craft in turn is fitted in: one that would come near another leaves later. So no two ever meet, and it can be checked for the whole round.
- **2 to 15 are on their way at any time**, 7 mostly in the first base and 9 in the full one (it was 8 to 20 when they flew between bare places too); with the tower down 4, and now and then none. Never a row at even gaps that lasts or a craft that goes round the tower (`baselife.test.js`, over the whole round, for the first base and the full one; `tests/tools/cairntraffic.mjs` says each errand and shows it). None crosses the strip where your ship runs.
- **Larger than drawn**, to be seen from 60 to 400 up: a freighter 51 long, a hauler 25, a skiff 17, a shuttle 13.
- **Their lamps are few and single**: white before, amber behind, half as bright as at first, most of the amber blinking, each in its own time, and lost in the haze with the craft.
- **The freighter, the hauler and the cutter are new shapes**, in the town's sea green, straw, cream and violet; and what they carry.
- **What else went round and round:** the 18 carts, one every 16.5 s, are at most ten that drive from door to door and wait there, on the outer road only at what is bought (five in the first base); the tug waits one to four minutes at each stand; the lift's cars wait for no two times alike;
  the birds wander where they wheeled.
- **Half the birds** fly past the strip's end, where a take-off goes by.
- **The carts' road stays on Low**, where no carts are: it is a laid way like the others in the ground's one picture, which both share.
- **The carts have ways of their own** (`CARTWAYS`): those drawn went through houses, building sites and the wall. All go one way round, and stand 7 off the road's middle.
- **No people in the streets**, as the owner said. Crew are at the strip, and at what is broken.
- **The lift stands further out** (66 from the brink, not 50): the rock below reaches 64.
- **No port yet:** its place on the cliff (88, 382) is left to B; freight comes to the lift's bridge.
- **Smaller birds**, and no water from the fire carts.
- **In an attack all of it is gone** but the lift itself and its bridge. The alarm, the running for cover and the coming back are C's.
- **On Low nothing of it is made or drawn**, the lift and the spout among it. The carts' road is painted on both.
- **In an attack the lift and the spout are only seen**: no target, and shots and ships pass through them. In a take-off and a visit they are solid. B makes them stand in the fight too, with the port's own.
- **Low or High chosen in a flight** leaves the lift and the spout as they were till the next one, so that what is seen is what is solid.
- **The lift's foot is a stage** held off the rock as the bridge is: the lower table ends just there.

What made room for it: the shadows' picture is 4,096 by 2,340 (it was 5,376 by 3,072) and drawn again when the sun has gone 0.00022 rad, every
second or third frame, where it was every frame.

Measured on High, 1728 by 1000 at 2x, on a busy Mac, main and this in turn, both ways round: what moves costs 0.08 to 0.16 ms with the sun standing still. As the sun goes,
the frame is 0.3 to 1 ms under main in `base`, `basecity`, `basestreet` and `basefight`, and level in `basewall`. By night the shadows stand still on main too, and
`basecity` is level (0.07 either way). `basespace`, whose draws are the same in both, read from 0.4 under to 0.4 over: noise. `gpuframe` leaves the sun still unless told
`--passes`, so it does not see the saving, and it is a wall clock: two builds of the same draws came out 0.5 apart either way.
On Low the draws are main's. The shadows never change more than 7 points in 10,000 at once at dawn (main 3), as many over a second. A purchase takes some 25 ms more in all, in steps.

### B, the trade port (`cairn-port`)

All of §3 and its share of §6 and §7: prices, pay, save, summary, the place on the map and its card, the comms' line, the port at its five levels whole and with the top one broken, its ships, haulers, carts and cranes, its hull and solids in a fight, a place of its own in View city.

Rulings, and where it differs:

- **Raids go for it now and then** *(the coordinating session's ruling: something nobody threatens is not worth guarding, and as "the nearest building" none of 15 fights went near it)*. One raid in four (`RAIDS.port`, drawn from a stream
  of its own, so a base without a port fights the very same fight) goes for the port first, all its group, while its top level stands; after that, and all the others, as before. It adds no raid. Fliers alone.
- **How often it is hit**, average pilot, usual base, assaults won, 96 fights a cell (`basefight.mjs --plus port:1,port:3,port:5`), at sectors 5, 8 and 12:

| Port | Hit in | The other things broken (none: 2.0, 3.0, 2.8) | Won of 96 (none: 96, 96, 96) |
|---|---|---|---|
| I | 12%, 45%, 40% | 1.6, 2.6, 2.5 | 96, 95, 96 |
| III | 6%, 29%, 20% | 1.5, 2.5, 2.1 | 96, 95, 96 |
| V | 1%, 13%, 5% | 1.6, 2.5, 2.2 | 96, 95, 95 |

  19% over them all: between one fight in eight and one in four, so the share stays a quarter. It is uneven: a V's hull takes more than one group carries. A raid at the port is one not at the town: 0.3 to 0.7 fewer other things break, which is
  more than chance; with the port counted, about as many as before. The full base at sector 12: 96 of 96 either way, the port never hit.
- **What mending it costs** (`basepace.mjs`, every attack fought and won, runs of 4 to 10 sectors): with a Builders' yard at I, as the usual base has, 3, 14, 12, 8 and 5% of what the port pays at I to V. **With no yard it is 72, 42, 33, 22 and 12%**: over the quarter asked for at I to III. At I that is 7 credits a sector.
- **Its look differs from the picture** in what the owner's coordinating session has accepted: a lower harbour tower (View city's camera passes there), three cranes on the terrace, the pads turned inwards, the bulker further out, haulers from level III.
- **It is solid to a take-off down the whole cliff**: what reaches under the plateau's grid (160) has a grid of its own, from its lowest point up (`basesolids.js`, `hung`).
- **Its crates, ribs and rails are drawn from afar too**: §7's shorter draw past 700 is not made, the frame has room.
- **The movers are at most 30,000 triangles**, §7's own figure.
- **The lift and the spout stay flown through in a fight**, as A left them: making them solid would change fights at a base without a port.
- **Nothing is laid in one go.** The traffic over a port at V took 1.0 to 2.4 s, all in one frame after a fight and at every purchase on a visit. Now what moves is laid 2 ms of a frame at a time (4 behind the hangar), what was laid going on till then, in about half the time: a craft's last wait
  was not looked at before its round was tried, and a way tried again looks first where it last met another. A piece drawn anew stands till the new one is whole, also in a fight; a piece's skin is inked in steps.

Measured on High, 1728 by 1000 at 2x, best of 12, with a port at V beside the same base without (`gpuframe --scenes basecity,portcity,…`):

| | Noon, without | with | Midnight, without | with |
|---|---|---|---|---|
| View city (`basecity`, `portcity`) | 6.7 ms | 6.7 | 6.6 | 6.7 |
| Out over the drop (`basedrop`, `portdrop`) | 6.5 | 6.5 | 6.4 | 6.5 |
| Facing the port (`portbare`, `portview`) | 6.0 | 6.1 | 5.8 | 6.0 |
| In the fight (`basefight`, `portfight`) | 6.8 | 6.8 | 6.7 | 6.7 |

One draw more. Nothing had to give way. The film: `npm run film -- cairn-port <out>`; the stills: `npm run shot -- cairnport --gpu --sheet`.

### C, the city reacts (`cairn-reacts`)

Four moods, decided by `moodOf` (`render/base/mood.js`, a file of its own beside `life.js`), told from 100 to 400 up:

- **Alarm.** In order: the lamps on the sirens and the town's siren (once); amber beams, the nearest to the tower first (in 3 s all); the windows dark from the tower out to the wall and the port (1.5 to 6.5 s); carts to the nearest door
  and in (3 to 11 s); shuttles and haulers to their plates and down under them (5 to 13 s); freighters, visitors and the port's ships off over the drop. All of it gone by 15 s; the first dropship comes at 20.
- **The waves read by it** *(ruling)*: the beams stop after 8 s; between waves and in them only the lamps blink. They go round again for 4 s as each next wave begins, and once for 8 s as the tower falls under half, never without end. *(The owner, 28 December: "The cairn siren beams are too much I feel. Tone it down." One beam a siren instead of two, 68 long instead of 135, a third as bright, once round in 5 s instead of 3.1; the lamps over them glow 30 across instead of 46.)* The windows stay dark till it is won.
- **Won.** The light comes back the way the dark went, rockets go up (all of them for 20 s, then two in five for whoever still flies there), lanterns hang along the wall, the strip and the terraces, and the traffic comes back.
  On a visit, in a take-off and in View city: three sectors, a third less each (`feast` in the save: 4 as it is won, the same gate takes the first; 0 as the tower falls, and for a fight left or skipped nothing is added).
- **Hurt.** A share of the town's quarters is dark (a fifth with one thing broken, 5 in 100 more for each other, at most 6 in 10; 72 in 100 with the tower down; all of it as it falls). What counts is what is mended there: the port and the ships at their berths show their own damage. At the two dearest things a repair craft that lets parts down, sparks, the yard's fire cart,
  and at the dearest a second cart. The smoke was there. It may feast and be hurt at once.

Where it differs, and why:

- **No people** *(the owner: "yeah carts but no people", newer than §5)*: no crowd, and the four hands at each broken thing are gone for the repair craft. The strip's crew and those who walk to a shuttle, of A, are as they were: calm was to stay as it is.
- **No searchlights by night**: they would lie over the sky a foe is told against. So never two of three is now never both of two: beams, or rockets.
- **The sirens stand on what is there**, 8 to 13 of them, on the wall and in the town, only while an attack is on, seen and not solid, and gone with a wall that falls under them: the fight is the same to the last bit (`simtrace`: the four on a full base, the six attacks with and without a port, the whole ones).
- **The windows are one uniform of the skin** (`WINDOWS`), so a hit draws nothing anew for them. The share burnt into the shapes (`dark`, which nothing in a run ever set) is gone.
- **Rockets by day** stand before the sky in colour, by night they are light. None bursts over the strip's end, and close to you they fade.
- **The traffic of peace is laid once the fight is won**, 2 ms of a frame, over the base as it is then; each craft comes into view at its next stop, or out of sight in space, its load with it.
- **On Low** only the windows and the siren.
- **The sounds** are told by the view (`base.hear`), so the sim has no new event: `townSiren`, a hand-wound pair of horns, 4.6 s, once; `rocket`, a dull thud and its sparks.
- A repair craft is kept clear of by the rest: their ways go over it.


### D, the outposts at level I (`cairn-outposts`)

What it does (`src/sim/baseposts.js`, asked by `basefight.js`). Rulings, and where it differs:

- **Level I is all there is**: one price in `POST_PRICES`, one chance in `POST_BREAKS`, no `POSTS_SOLD` and nothing of `G`: a second level is a second price there, added with its guns and ships by E.
- **"The second lot of dropships" is the second wave** *(from before the three sizes)*: the group for the outpost is due from the first dropship of an attack's second wave, in an assault and a siege alike; a raid of one wave has it from its second
  dropship. It takes the place of the next group that would have come for you, whenever that is; the raids on the base are owed as before and all come.
- **Told 10 s before they come in, not as they do:** they come in 740 beyond it, not 900 (the land ends at 2,000), and drop their first shell 6 to 12 s later, so you have 16 to 22 s. One told of in the last of a wave still comes in the breath after it.
- **Measured** (`tests/tools/basefight.mjs`, an outpost gone for in every fight), and left as designed. How often one breaks goes by who flies and where, some 0 to 35% of the attacks that go for one:

  | who | fights | sector | won without outposts | won with four | broken, of those gone for |
  |---|---|---|---|---|---|
  | the full base alone | assault | 8 | 42 of 48 | 42 of 48 | 17 of 48 |
  | | | 12 | 38 of 48 | 37 of 48 | 15 of 48 |
  | | siege | 8 | 13 of 24 | 12 of 24 | 8 of 24 |
  | | | 12 | 11 of 24 | 13 of 24 | 8 of 24 |
  | average pilot, usual base | assault | 5 | 24 of 24 | 24 of 24 | 0 of 10 |
  | | | 8 | 24 of 24 | 24 of 24 | 7 of 24 |
  | | | 12 | 24 of 24 | 24 of 24 | 5 of 24 |

  Main won 42 and 36 of the 48 assaults. The average pilot who goes to defend it lost it in 0, 4 and 2 and won every fight; one who fetches the shields won 24, 23 and 23 of 24.
- **They drop from 20 over it at least**, or the shells of darts that had gone past met the hill's side.
- **Its hull is a count**: it stands nine of their shells and breaks on the tenth, at every sector, wherever on it they burst. No other shot, shell or blast does anything to it, and it is in no list of what their raids or vehicles choose from.
- **The two far landing grounds**, newer than the design, are each looked over by the outposts on both sides of them: the north west by west and north, the north east by north and east.
- **On the radar** the ground told of is a hollow square in the attacker's colour, till the dropship is down or shot down; the outpost gone for a square in yours, held in at the rim.
- **The four hills change a few fights, bought on or not**: whoever flies out there flies over other land. With the same land in both, every attack `simtrace` flies is the same to the last bit with no outpost bought.
- **What is drawn** (`render/base/outpost.js`): the drawing's houses, strip, crates and wind sock, and changed from it: a green terrace that rolls over into the hill in place of its cut slab; a lookout with a mast and a dish, as it is what
  tells of its side; a plane that always stands by the strip; beds of green. 3,100 triangles whole, under 5,000 burnt or mended, a draw each. The trees on a hill are felled where an outpost stands and where its planes come in, and near by they are the whole
  trees of the plateau.
- **Its strip's lamps** are a draw of their own for all four, there on Low too: while its shield is to be had they run along the strip in the shields' blue, by day as well; else they stand warm and still; burnt they are out.
- **Burnt:** the houses cut down and black, two holes in the strip, fires, two columns of smoke that are seen from Cairn. Being mended: scaffolding and a crane, no fire.
- **Told of in time:** in the breath between two waves no raid comes, but the time till the next is known, so it is told of 10 s ahead there too; the raid at an outpost, still to come, goes first and the base's is told of after it. In a raid's breath,
  where they do come, it can be less. Each ground told of keeps its own mark till its dropship is down. An outpost broken tells of nothing more from then on.
- **The edge** is moved out in the air alone: in space a ship is still brought round from 900.
- **The moods:** the alarm's dark goes on past the wall and reaches the outposts at 8 to 10 s; the quarters dark for what is broken are the town's alone. No beam, rocket or repair craft goes there: like the port it shows its own damage.
- **Its plane** flies people to the strip and back in the round all traffic goes by, one for each outpost that stands whole; it comes in over Cairn's strip from the west and leaves that way. In a fight there is none.
- **Solid as drawn**: six boxes in a fight, a small grid each in a take-off, with a grid of their hill's ground (`baseground.js`).
- **The landing plates** have 14 sides where they are small, not 20: with the port at V and all four outposts what moves is under its 30,000 triangles.
- **On the build map** the defending ships' sign stands 26 further east, or the south outpost's would lie on it.
- **What skipping costs** (`basepace.mjs --posts`, assaults): usual base, sector 8, 1,015 with none and 1,161 with one or four, against 1,350; sector 12, 1,676 and 1,809 of 2,150; everything built, 1,233 and 1,165 of 1,350, 2,076 and 2,049 of 2,150. Raids under half.
  Sieges in a full base were over the pay before (2,526 of 2,430 and 4,269 of 3,870) and are a little less so with outposts.

### E, the outposts at levels II to IV (`outpost-levels`)

What each brings is §4's table, on sale for all four. Rulings, and where it differs:

- **Two of §7's steps back were taken**, as with four at IV a full base alone won 45 and 42 of 48 assaults (sectors 8 and 12) against 42 and 38 without: an outpost's gun does **nothing** to a dropship you have not hit, and its ships take
  a foe within **450** of it, not 650, so none over a landing ground (the nearest lies 508 off). Four ships up and four guns at IV are kept.
- **Measured** (`tests/tools/basefight.mjs --plus post:4:4 --raided`: an outpost gone for in every fight), won:

  | who | fights | sector | without outposts | four at IV | broken, of those gone for |
  |---|---|---|---|---|---|
  | the full base alone | assault | 8 | 83 of 96 | 83 of 96 | 4 of 96 |
  | | | 12 | 75 of 96 | 79 of 96 | 8 of 96 |
  | | siege | 8 | 13 of 24 | 14 of 24 | 3 of 24 |
  | | | 12 | 11 of 24 | 13 of 24 | 3 of 24 |
  | average pilot, usual base | assault | 5 | 24 of 24 | 24 of 24 | 1 of 15 |
  | | | 8 | 24 of 24 | 24 of 24 | 0 of 24 |
  | | | 12 | 24 of 24 | 24 of 24 | 0 of 24 |

  The force destroyed in five minutes with nobody fighting is 82 to 83% and 76%, as without. The average pilot's own part of the force: 71% and 57% (sectors 8 and 12), and in a full base 51% and 46%.
- **How often one breaks with nobody there:** I a third, II 5 of 24, III 3 of 48, IV as designed. III is under its 1 to 3 in 10. Shells and hits are the same for all levels, so they were not moved for it, nor the chance a skipped attack has (0.2).
- **What skipping costs** (`basepace.mjs --posts`): at every level and size under the pay, but for sieges in a full base, over it before (2,526 of 2,430 at sector 8 and 4,269 of 3,870 at 12 with none; 2,489 to 2,588 and 4,183 to 4,255 with one).
- **An outpost asleep is no part of the fight:** its guns are taken out of `sim.enemies` and put back as it wakes. They look for a foe in turn, as the base's own, and are never on the radar, or squares would come and go there.
- **Its guns are the game's own meshes within 900 of the eye**, asleep or awake, and from further off plain shapes at the end of the outpost's one mesh, left off its draw when near.
- **Its ships rise straight up off their pads** and leave along the strip, the nearest to the first landing first, and are parked in the one draw of all parked ships. One on its pad is not solid, in a take-off or a fight.
- **The look:** the watch tower stands behind the houses, the second battery on its own stand by the wall, the second pad beyond the wall's end. Under 5,000 triangles at every level, broken and mended, a draw each. A broken level takes its guns, pad and lights with
  it; the strip's lamps, its plane and the shield go on by the level that works.
- **The step** (`baseperf.test.js`, four at IV with all 16 guns awake): 1.73 to 1.91 times the busiest boss's fight where 2 is the limit; 1.04 to 1.29 without. How high an outpost stands is asked by squares: `Math.hypot` there cost a twentieth of the step.
- **The frame** (High, `gpuframe`, before and after in turn): `postcity` 7.2 and 7.3 ms, `postfight` 7.4 and 7.6, `postnear` 7.2 and 7.7.
- **With no outpost bought** every attack `simtrace` flies is the same to the last bit as on main (16 of 16).
