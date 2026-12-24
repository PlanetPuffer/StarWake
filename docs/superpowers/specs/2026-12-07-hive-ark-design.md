# The Hive-ark: the Bloom's capital ship (capital ships PR 5)

Designed 2026-12-07 with the owner. Fills in the two lines `2026-11-26-capital-ships-design.md` §1 gave it ("a
derelict capital swallowed in flesh, spawning sacs along its sides"; "spawning sacs that grow back unless the root
beneath each is burned out") on the systems that spec's PRs 1–4 built (the solid hull, parts, the raid sector, your
side's capital, landing aboard). Needs `2026-12-07-bloom-incursion-design.md` (where navy pilots meet it). **Approved
by the owner on 2026-12-07** ("Yes, as proposed"; "I like all of them, spec it out").

Choices are marked *(Owner)* when the owner made them and *(My call)* when the designer did and the owner approved
them in outline. Numbers are the builder's unless given.

## Intent

The Compact has the Meridian, the Hegemony the Bastion; the Bloom has none (`main.js`: "the Bloom has no capital ship
yet"). So a navy pilot never raids the Bloom's big ship, and a Bloom pilot has no capital to fight beside or land in.
The Hive-ark is both: a raid for navy pilots in the Bloom's space, and the Bloom pilot's own capital.

## The design

### 1. The look

- *(My call)* **An old human capital, two-thirds buried in flesh.** About 900 long and 400 across at its widest, as
  the other two. Its plan: the old hull's spine and plating (neither navy's, an older era's: a long blunt hull with a
  bridge tower) with flesh grown over it in ribbed, lumpy masses, in the Bloom's violet and deep green with aqua veins
  that pulse slowly (`palettes.js` Bloom colours; the veins dimmer than the alien world's today, see the descent
  spec's look fix).
- Showing through the flesh: the bridge tower, broken plating, a snapped antenna mast.
- **Rows of sacs along both flanks**, glowing; **tendrils** trailing aft and swaying; **a maw at the bow** in place of
  hangar doors; **propulsion bladders** at the stern that swell and squeeze as it moves.
- Its own look draws on its own stream; it meets the perf budget the Meridian set (capital ships PR 1).

### 2. What it does (its parts, on the capital systems)

| The navies' part | The Hive-ark's |
|---|---|
| Turrets (`pdturret`, `terracegun`) | **Spitters**: rooted acid guns along the hull, aimed as turrets are, firing the Bloom's acid |
| Hangar bays (`bay`) | **Sacs**: each bursts out a clump of skimmers (the Bloom's clumped arrival, `CLUMP_ODDS`) as a bay launches a group |
| Engines (`engine`) | **Bladders**: burst them and it stops moving and turning |
| The side's one thing (emitters, bay doors) | **Roots**: the sacs grow back (below) |
| — | **The maw**: where its own damaged skimmers fly in to mend, as fighters return to a bay; a Bloom pilot lands here |

- **The sacs grow back** *(Owner)*: a sac destroyed bursts and **exposes its root**, a glowing knot in the hull. Burn
  the root out within **about 8 s** *(My call)* and that sac is gone for good. Miss the window and the sac **regrows
  after about 20 s** *(My call)* at a part of its toughness, launching again. A root is its own part, hit only while
  exposed.
- **Crippled** *(My call)*: every sac gone for good (its root burned) and most of its spitters down, as the crippled
  rule of the other two counts bays and turrets. Then it drifts, its veins dimming. Never destroyed, as the others.
- Riders never take it; nothing counts it as a quarry (as the others).

### 3. For a navy pilot: the raid, in Bloom space

- *(My call)* A **capital raid in an incursion**: the raid card's rules (`capitalraid.js`: from sector 8, its odds, at
  most two a run) with the Hive-ark as the capital where the incursion holds it. Its waves are its sacs' clumps, a
  thin escort of skimmers and fusions arrives with it, and crippling it clears the sector. Its card warns twice:
  incursion and raid.
- Its raid sits under the incursion's own ceiling (1.8×), not the 1.5× of a navy raid, since you chose the incursion.
- Pay: the raid rule (the top of the sector's boss pay) times the incursion's ×1.5. It counts as a boss downed for
  mastery and standing and has an entry on the Bloom's Encounters page.
- Unaligned pilots meet it too, wherever they meet incursions.

### 4. For a Bloom pilot: your capital, at home

- **A home sector** *(My call)*: a Bloom pilot's route gains the Bloom's own space under attack, **a navy (drawn per
  card) invading it**, as a navy pilot's squadron defence is their space attacked. Your brood flies there as it does
  everywhere. The descent spec puts the planet fight in these sectors.
- **The Hive-ark is there at odds** *(My call: the navies' 0.6 in a defence, `yourcapital.js`)*: its spitters cover
  the space round it, its sacs launch skimmers on your side, your damaged skimmers mend in its maw, and the invading
  navy tries to cripple it. If it is crippled the sector goes on, as your capital falling does in a squadron sector.
- **Landing in the maw** *(Owner: as the navies land aboard theirs)*: fly into the maw to repair, rearm, refit and
  change ship, the landing system's PRs 1–2 unchanged, its bay the maw. Tab+H warps it in, as for the others.
- Sizing as your capital's in squadron sectors (`MATE_CAPITAL_ROOM` and its kin), re-measured for a Bloom pilot with
  a brood: it helps, never carries.

### 5. Sound

Wet and huge *(My call)*: a low organic groan as it arrives, sacs bursting with a tearing pop, the roots' burn a hiss,
spitters the creatures' acid sound scaled up.

## Left to the builder

Every number not given: its plan and solids, spitters' count and reach, sac count, root window and regrow time, the
crippled share, its escort, its odds in home sectors, the home sector's share of a Bloom pilot's map, the maw's
solids for landing, the invading navy's waves.

## The harness

A model for the Hive-ark as for the other capitals (`raidCost`, the root window as part of how long its sacs live),
its raid inside the incursion ceiling for every navy pilot, and the home sector inside the main bands for a Bloom
pilot with each brood size and each ability. Never loosen a band; stop and report if one cannot hold.

## PR order

1. **The ship and the raid**: the plan and look, the solids, spitters, sacs, roots, bladders, the maw (its own
   skimmers mending), crippling, the raid in incursions, pay, Encounters, the harness. After the incursions PR.
2. **Your capital at home**: the Bloom pilot's home sector, the Hive-ark there, landing in the maw. After the Brood
   and PR 1; ships with or before the Bloom descent.

Semver: minor each.

## Calls for the owner to check

- The roots' 8 s window and the sacs' 20 s regrow.
- The raid under the incursion's 1.8× ceiling.
- A Bloom pilot's new home sector (a navy invading the Bloom's space).

## Built: PR 1 (2026-12-23)

The ship and its raid. Capitals changed a great deal after this spec was written (the raid rework's sections, scramble,
finishers and look; the living capitals), so the ark plays by those rules.

### What had gone stale, and what was built instead

| The spec said | Now | Built |
|---|---|---|
| The raid comes in an incursion in Bloom space (§3) | Incursions were never built, and the Bloom's space is off the route (`BLOOM_SPACE`) | A raid card where the map drew the Bloom's slot, for a Compact or Hegemony pilot, from sector 8, at the other raids' odds (`capitalraid.js` `RAIDED`, `raidCard`); the card holds the Bloom's space, which moves nothing in the navies' war (`campaign.js`) |
| Unaligned pilots meet it too (§3) | An unaligned pilot meets only the Meridian | Unaligned and Bloom pilots never meet it |
| Ceiling 1.8x, pay x1.5 (§3) | There is no incursion | The other raids' bands, nothing loosened, and their pay |
| Crippled: every sac gone and most spitters down (§2) | A capital opens section by section, and a section falls when its steps are done | Three sections. Each: its **veil glands** (two; the membrane over it is its shield, as the Meridian's rings are), its **nerve knot** (fire control: its spitters stop), then its sacs and their roots. Spitters are its defence and do not count |
| Glands and knots: not in the spec | The other two have a defence before the bays | Added for that: without them the ark would open all at once |
| A sac bursts a clump of skimmers (§2) | A capital sends alarms out of its bays, a ship at a time (the scramble) | Its own alarms (`HIVE_SCRAMBLE`): skimmers, fusions of your rival's wrecks, then needlefins and a veilwing. A follower fusion after the win |
| Never destroyed (§2) | A crippled capital can be finished, and breaks up | Its finisher, **the maw**: the forge's part and column code. The heart sits deep in the maw; the maw breathes out on the columns' clock; get in close between breaths and hit it. It slips away after 60 s |
| Roots (§2) | — | As said: 8 s bare, regrows at 20 s at half toughness. One root per sac pair, the pair bursting together as bays burn in pairs |
| An entry on the Bloom's Encounters page (§3) | All capitals are on the Capital ships page | There, with the root |
| Sound: groan, tearing pop, hiss (§5) | — | Existing sounds reused (the arrival tell, the sac burst, the spray). New sounds are not made |

### Numbers

900 long. 12 spitters (firing every 1.15 s), 8 sacs, 3 bladders, 6 glands, 3 knots. The harness (`curvekit.js`
`raidCost`) takes a quarter of roots as missed (`ROOTS_MISSED`). The step into a raid is measured from your rival's
space and from open space, the Bloom's own being off the route (7.2% at most, the Compact pilot's). Sector 12, gunned attrition over the reference
(at least 0.9): Hive-ark 0.91 (Compact pilot) and 0.92 (Hegemony); Meridian 1.03 and 0.91, Bastion 0.91.

### The look

Its own modules (`gen/hiveplan.js`, `gen/hiveparts.js`, `render/hiveark.js`): lumpy ribbed flesh in violet and deep
green over the old hull, its bridge, broken plating and snapped mast, the maw and its teeth, tendrils that sway, dim
pulsing veins and a few spots. No crews, traffic or escape pods. Once it is crippled its maw takes no fighter in. The membrane is a thin skin with no grid, so the ship
reads through it. A dead section goes dark; crippled, it lies still.

**The look pass** (same PR, view only): the flesh is folded in cells and muscle segments, muted violet with dark creases,
with a fine skin grain at High; the old warship is frames and torn plating with its bow broken open on its decks, dead
turret rings and a listing bridge, the flesh's raw seam and cords creeping over it; the maw is uneven lips, pleats and a
gullet, with crooked teeth. Parts are known by shape and pale against the body: a ribbed pear on eggs (sac), a crown of
horns (veil gland), a tangle of cords (nerve knot), a fanged, thorned head (spitter), a ribbed balloon (bladder). Rulings:

- A part's size, muzzle and mount are what they were: each design draws from its stream as often as before.
- The flesh stays between 6% inside and 3% outside its cylinders' radius, and breathes 1.7 units either way of that.
  Thorns, cords, teeth and tendrils stand a little further off, thin things on it.
- Sacs and bladders swell only inward from their size, so they are never drawn past what you hit.
- Crippled or dead, it keeps more of its colour than a navy hull, and its mouth most of it, being still at work.
- The membrane is fogged in a nebula as the body is. All three capitals' hulls are all but gone at 700 off in the
  thickest nebula, so the ark's body has no exception made for it. (The Meridian's ring sleeve is not fogged.)

## Built: PR 2 (2026-12-23)

Your capital at home, for a Bloom pilot.

### What had gone stale, and what was built instead

| The spec said (§4) | Now | Built |
|---|---|---|
| A home sector: the Bloom's space under attack, a navy invading | A Bloom pilot had no squadron sectors at all | A card of its own, from sector 3, `HOME DEFENCE`: your space, attacked by a navy, drawn per card. As often as a navy pilot's squadron defence, on its own stream (`sectormix.js` `homeMix`), so no other draw moves. Never a planet's card. No navy wing: your brood is yours in every sector |
| The ark there at odds of 0.6 | The navies' capitals are there at 0.85 in a defence | 0.85, as theirs (`yourcapital.js`) |
| The navy tries to cripple it | A navy pilot's capital in a squadron sector carries no parts and cannot be hurt | The same: it cannot be hurt. It wears its sacs, spitters, bladders, glands and knots as part of its hull |
| Sacs launch skimmers on your side; hurt ones mend in its maw | — | Three skimmers (`sim/hivehome.js`). They circle it, take the enemies, mend in the maw at 0.4 of their hull and come out of a sac again. A lost one is gone; a General's extra squad replaces one each |
| Land in its maw | A bay is a plan's slot, and the ark's bays are its sacs | The maw is its one docking mouth (`landing.js` `docksOf`). Everything a bay gives, it gives: repair, rearm, refit, change ship, the clock, the launch, calling home, hurrying the mending |
| — (the brood came later) | — | Your brood docks in the maw as a wing does: it breaks off when hurt, can be called home, and comes out again as the same creature |
| Tab+H warps it in | Refused for the Bloom | Warps it in. The sector debug key offers `HOME DEFENCE · HIVE-ARK` to a Bloom pilot |

Buying for the maw is not built here: a follow-up, **the Hive-ark's brood shop** (`2026-12-23-brood-shop-design.md`: the
owner chose Regrow alone, built).

### The harness

The ark's cover lands 0.56 bolts a second (the Meridian 1.31, the Bastion 0.78) and its skimmers about 0.12 damage a
second (`tests/tools/coverlanded.mjs`). Its brood hits the boss as anywhere, unlike a launched navy wing. With that
help alone a brood of three elders falls just under the gun tracks' floor when the Compact attacks (0.898 against 0.9),
so those waves are sized 1.018 (`HIVE_WAVE`). The Hegemony's attack is already at its attrition ceiling without the ark
(1.499 of 1.5), so it takes none. Closest, any brood, ship, ability and gear, with the ark (without it):

| Attacker | Gunned, sector 12 (floor 0.9) | Stock, sector 8 (floor 3) | Attrition ceiling (1.5x deep) | Kill time ceiling |
|---|---|---|---|---|
| Compact | 0.913 (0.908) | 3.13 (3.18) | 88% (88%) | 69% (69%) |
| Hegemony | 1.054 (1.066) | 3.69 (3.79) | **1.476 of 1.5** (**1.499**) | 83% (85%) |

`tests/broodbands.test.js` holds the home sector under both navies, with and without the ark.

### Rulings

- A mouth under way along the way it opens could step past you between two frames. `boardBay` now judges your way and
  the capital's together, for every side. The navies' side bays move across their openings, so only a crossing right at
  an opening's rim could resolve differently.
- The skimmers fly as the Bloom's skimmers do, and take no one further than 650 from the ark's middle. Against fast or
  distant enemies they fire seldom; they are not tuned to carry.
- The ark's fire, the cover's and the skimmers', pays no credits or score, as a capital's turrets pay none.

## Built: in every Bloom sector (2026-12-24)

*(Owner: "when do we ever see the bloom capital?", then "Can we have fights against the bloom capital in the bloom
sector?")* From sector 8 every Bloom incursion that is not a planet's holds the Hive-ark's raid, in place of three in ten.

- **Every one** (`capitalraid.js` `raidCard`, `run.js` `drawRaids`). The raids are now drawn last, once each card's mix
  and space are settled. Before, a card drawn as an objective and turned solo in the Bloom's space had missed the raid
  draw, as had a rank's extra card: over a third of the Bloom's solo sectors could never hold the ark. Sector 8 is the
  curve's, as for any raid: each fleet battle flown puts it one later.
- **The most a run meets, two, is the navies' alone.** The ark is not counted in it, so it neither stops at two nor shuts
  the Bastion and the Meridian out. A pilot who picks the Bloom twice running meets it twice running: no rule says a raid
  may not repeat, and an incursion is always a choice.
- **A way on past both:** a navy's raid gives way when another card of the draw is an ark's, so a draw is never all raids.
  Two arks in one draw come once in about 180, always beside another card. The navies' odds are as they were.
- **Its card** sits on the Bloom's flank of the front map and says HIVE-ARK. It sat on the rival navy's home ground and
  said RAID, as a navy's does.
- Unchanged: a Bloom pilot and an unaligned one never meet it, a planet in the Bloom's space has none, and the raid's
  fight, pay and bands.

Runs that meet it, of 3,000 a side to sector 12 (the two navies' figures are the same):

| | By sector 8 | By sector 10 | By sector 12 | Arks a run |
|---|---|---|---|---|
| A pilot who takes it when offered, before | 3% | 10% | 16% | 0.17 |
| now | 17% | 45% | 63% | 0.86 |
| A pilot who picks cards at random, before | 1% | 4% | 7% | 0.07 |
| now | 8% | 22% | 34% | 0.39 |

The navies' raids a run, cards picked at random: 0.12 before, 0.13 now. For that pilot battles are unchanged (0.64); one
who always takes the ark flies a few less (0.56 from 0.62).

An ark's sector pays about what the incursion it replaces did (sector 8: 2,050 credits before its fighters' and the
finisher's, against 2,380 with a boss half the time; sector 12: 3,150 against 2,960).
