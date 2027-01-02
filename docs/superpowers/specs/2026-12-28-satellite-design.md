# The defending satellite: Cairn's, and those over planets you attack

**Settled by the owner on 28 December 2026** (the outline, then §11). PR 1 is built (see "Built" at the end). *(Proposal)* marks what this adds to it, *(Ruling)* how a thing is done. Figures are first ones; where one was measured it says how.
Pictures and their models: `docs/mockups/satellite/` (`yours-a.jpg`, `theirs.jpg`, `over-cairn.jpg`, `from-the-strip.jpg`). It builds on the home planet's design, `2026-12-25-home-planet-design.md`: "base §" below is a section of it, §14 the cruiser over Cairn.

The owner's words: "It's an upgradable item for Cairn - defending satellite. I want this to be specced for other planets too that we are attacking, various look of the level of the satellite that are there before wave 1." "For our planet, it also increases
the speed that ships come to help us. Kind of acts like an alert. Ships can also go to the satellite for repairs instead of having to go back to the planet for a round trip." "Have some defenses on it too." "Also the ships shouldn't all follow me." Then, asked §11's questions: "Yes upright for the satellite." (look A, the Lantern) and "Let's do 20-22 for satellite." (what a base with everything built and level IV wins of 24 assaults by itself).

**In short.** Yours stands over Cairn and does three things: your ships come sooner, they are repaired up there and not below, and their cruiser has to break it before it fires on Cairn. A base with everything built and level IV wins 20 to 22 of 24 assaults with nobody firing (18 to 20 without one). So your ships' shot in space still gives way a little while it stands, by less than was drawn first (§4: PR 2 measures it).
Theirs stands over a planet you attack: break its dish early and the first wave is late and smaller; leave it and it fires down at you; break it and its wreck falls on their base.

## 1. Cairn's: what each level has and costs

| | I Lookout | II Armed | III Station | IV Fortress |
|---|---|---|---|---|
| **Price** | 5,000 | 9,000 | 16,000 | 28,000 |
| Mending it (a quarter; the Workshop's cut counts) | 1,250 | 2,250 | 4,000 | 7,000 |
| **Looks** (the Lantern) | a core, a dish, two sails | four gun arms in a cross | a ring round it, four berths | four keeps on the ring, the great gun under it |
| Across, high (world units) | 87, 53 | 85, 76 | 212, 113 | 239, 172 (its gun level) |
| **Stands so many of the cruiser's shots** | 2 | 3 | 3, its shield comes back | 4, its shield comes back |
| Hull and shield, before `difficulty.hull` | 600, 0 | 600, 300 | 600, 300 | 900, 300 |
| **Repair spots** | 1 | 2 | 4 | 4 |
| One repair | 8 s | 8 s | 7 s | 6 s |
| Guns | none | 4 | 4, and missiles | 8, missiles, the great gun |
| You can dock | | | once a fight | once a fight |
| While it stands a base ship's shot in space does (§4) | *open: over 0.92* | *over 0.88* | *over 0.88* | *over 0.85* |

- **58,000 for all**: beside the Hangar's 51,000, one outpost's 51,000, the Garage's 27,000. Eight runs that clear six sectors, every credit put in. All of Cairn is then 58,000 dearer.
- It is bought in order, I to IV, on the base's screen, in a place of its own over the map *(Ruling: it needs no Homes, no Power station and takes none of the 26 places: any order can win)*.
- **Where it stands** *(Ruling)*: 300 to the side of the way down and 60 over the sector's middle, fixed: `at(420)` plus 300 along the level way square to `GIANT` (`basespace.js`). Attacks come within 40 degrees of the giant's side and the cruiser within 83, so it is beside the fight, not in it, and stands in your view, 27 to 35 degrees to the right of where you face as you
  come out. By the constants the nearest lane passes 250 from its middle, your ships' way up 320, the Beacon's come in some 300 away and the cruiser holds 600 off at the least. A test holds your place over 200 seeds, and their dropships and cruiser in three whole fights; PR 2, which gives it a body, holds the rise, the dive and the Beacon's too. The beat of the ships on guard would cross it when an attack comes from its side: a point of the beat within 220 of it is drawn again. Of the two sides square to `GIANT` it takes the one to your right as you come out.

## 2. What it does, in figures

**The alert: your ships come sooner,** while it is whole.

| | None | I | II | III | IV |
|---|---|---|---|---|---|
| In space, your ships are with you after | 14 s | 8 s | 8 s | 4 s | they are there |
| On the ground, already flying as you arrive (of eight) | 0 | 2 | 4 | 6 | 8 |
| The Medical bay's wait (60, 45, 30 s) | whole | 0.8 | 0.7 | 0.6 | 0.5 |
| The Beacon's ships come as the tower falls under | half | 0.55 | 0.6 | 0.6 | 0.65 |

In space the whole group sets out at once (`FIRST` 0, not 5) and takes 8, 8 or 4 s, not 9 (`RISE.takes`); at IV it is made at its places as you come out. On the ground those that fly already are made on their beat, the rest roll as today.
With the Hangar's places few, fewer: never more in the air than there are. How strong the attack is, and when its dropships come, never moves.

**Repairs.** In space a ship at 40% of its hull flies to a free berth, is held by its two jaws, sparks fly, and it leaves whole. Today it dives (4 s), mends (9 s) and rises (6 s): 19 s and the way there and back; here 6 to 8 s and a way about as long: some 11 to 13 s sooner each time. With every berth taken, or
the satellite broken, it goes home as today. The Beacon's ships still stay out. On the ground they land on the strip as today. **Your own dock** (III): come within 40 of a lit berth under 15 u/s and hold 3 s: shield full, half your hull back. Once a fight, no key; its lamps run in a chain while it is
to be had and stand still after, as an outpost's strip does.

**Its guns are for raiders.** Each does 10 a second to a raider within 600, which takes in the way down (a base ship's shot at a raider: 14), and a twentieth of that to a dropship or the cruiser, so the force stays yours to break. Its missiles (III): four every 12 s, 30 each, at raiders within 700. More raiders come as
some fall (base §13, "A fight of two forces"), so guns make it safer near the satellite, not emptier.

**The great gun** (IV): three shots a fight *(Proposal)*, 10 s of gathering light before each, ready at 100, 150 and 200 s after you arrive, wherever you are.

- **It fires where you hit** *(Ruling)*: at the last thing you or your wing hit within 10 s, a raider not counted.
- **Left alone it picks for itself** *(Ruling, 29 December 2026; it replaces "with nobody firing it waits, so it adds nothing to what the base does alone", by which IV added nothing on the ground)*: with a shot ready for 40 s and none of what it goes for hit by you in them (a raider, or from the ground a dropship, does not count: busy with those, you get its help), it fires at the heaviest of what Cairn's own guns or ships hit within 10 s, one it can still hurt. The same three shots, times and light, in space, on the ground and in both. It spoils no shot of the cruiser's: only your mark does. The comms say whose mark it was: `YOUR MARK · GREAT GUN HIT 2 VEHICLES`, `CAIRN'S MARK · ...`.
- **You are above:** on the cruiser, the shot that was gathering is lost, and a tenth of its hull, shared over those of its `vital` parts that stand; on a dropship, a quarter of its hull.
- **You are on the ground:** on a vehicle, and all within 20 of it: half their hull, and they stand still for 6 s. Never within 60 of a ship of yours or 45 of the wall.
- **It cripples, it does not kill** *(Ruling)*: nothing it hits falls under a quarter of its hull. Who finishes a thing is paid for it, and the pilot's share holds.

**Your ships keep their duties:** two go with you, the rest guard, never more with you than on guard; all of them stay on the ground in a fight there. None is told off to stand by the satellite: that was measured (§4), and it loses sieges.

## 3. What comes for it, and how it is mended

- **The cruiser first.** Its `errand.mark` is the satellite till that is broken; then Cairn, as today. A shot that lands takes 300, times `difficulty.hull` as its hull and shield are, so the count is the same in every sector: the shield first, then the hull. Its shots come at the pace they have (every 20 s in space, every 30 in both). It can be spoiled at its gun as ever.
- **Raiders:** two at a time at most, of those that are up and not on you *(Ruling: none are added: how strong an attack is never goes by what you built)*. Left alone two take 75 a minute off it (one number, `SAT_RAIDER`, on what their shots do to it; it grows as its hull does): over a whole assault one shot's worth.
- **III and IV mend their shield** when no shot of the cruiser has hit for 1.65 times as long as it takes from one to the next: 33 s in space, where they come every 20 *(corrected with PR 3: above and below they come every 36 or 54, not 30, so there it is 59 or 89; at the 35 first written it never broke there, and in space a shot spoiled early gave no shield)*. So left alone it never does: each one you spoil gives it back a shot's worth.
- **A raid** has no cruiser and cannot break it. **An attack on the ground alone:** nobody fights for the sky, it cannot be hurt; its alert and its great gun work.
- **Broken, it is out for the rest of that fight:** dark, no guns, no berths, no alert; those in its berths fly out as they are. Its top level lies in pieces, some burn down through the air. **After the fight the level under it works again**, and the broken one is
  fixed for a quarter of its price or by the Builders' yard, as an outpost is. One level at the most is broken in an attack.
- **Skipped** (or left before it is settled): in an attack with a cruiser its top level breaks with 0.3, 0.2, 0.08, 0.04 at I to IV (`SAT_BREAKS`), drawn from a fork of its own (`fork('satellite')`), **in the place of** one of the things the attack breaks. It adds nothing to the guard `G`.

Base §5's rule, that mending costs on average no more than defending pays, worked out for a skipped assault (14 attacks in 20 have a cruiser; a thing broken costs 295 to mend in a usual base, 1,050 with everything built, where the Workshop takes 30% off, 20 in a usual one):

| Mending on average | None | I | II | III | IV | Pay |
|---|---|---|---|---|---|---|
| Usual base, sector 8 | 1,000 | 1,150 | 1,210 | 1,160 | 1,150 | 1,350 |
| Usual base, sector 12 | 1,670 | 1,820 | 1,880 | 1,830 | 1,820 | 2,150 |
| Everything built, sector 8 | 1,150 | 1,115 | 1,225 | 1,250 | 1,260 | 1,350 |
| Everything built, sector 12 | 2,000 | 1,965 | 2,075 | 2,100 | 2,110 | 2,150 |

With four outposts beside it the last row stays under (they take 200 off); with one outpost at III and no other it would be some 10 over: `basepace.mjs` must say, and if it fails `SAT_BREAKS` comes down, never the pay.

## 4. The limits, by numbers

**The owner, 28 December: "Let's do 20-22 for satellite."** With nobody firing, everything built and the satellite at IV wins **20 to 22 of 24 assaults**. Everything built without a satellite stays at 18 to 20, and sieges at 10 to 14 of 24, with it or without.
So of what the satellite adds, some two fights in 24 are kept and the rest must give. Measured on today's attack in space (`basefight --kind space`, 24 fights a cell, seeds 501 on; two
either way is chance), with stand-ins: a shot it takes is one more the tower stands (`CRUISER.shots`), a repair up there is one 8 s shorter (`REPAIR_TIME`).

| Everything built, nobody firing: won of 24 | Assault 8 | Assault 12 | Siege 8 | Siege 12 |
|---|---|---|---|---|
| Today | 19 | 18 | 11 | 10 |
| It takes two shots | 21 | 21 | 11 | 11 |
| It takes four | 23 | 22 | 13 | 11 |
| Four, and each base ship's shot 15% weaker (`SHIP_ON_*`) | 19 | 18 | 13 | 11 |
| **The same with repairs shorter: level IV** | 19 | 18 | 13 | 11 |
| Instead, repairs shorter and one ship of eight kept beside it | 21 | 23 | 11 | 9 |
| Instead, repairs shorter and two of eight kept beside it | 21 | 20 | 8 | 7 |

- **So what gives way is the ships' shot,** only in space and only while it stands, **by less than was flown here: open, for PR 2 to measure.** The 0.85 of the table held IV to 18 to 20; at 1 it won 23 and 22, so 20 to 22 lies between the two, likely 0.9 to 0.95, and I to III's (first drawn 0.92, 0.88 and 0.88, for the 2, 3 and 3 shots they take) come nearer 1 with it. Taking ships out of the line instead leaves assaults too easy and loses sieges, which need every ship.
- **Quicker repairs add nothing to a base with everything built:** those fights came out the same to the last figure. Sixteen are on duty and eight fly, so a mended ship only joins the end of a line. Over the usual base, whose four all fly, they change the fights but not how they end (sieges at 12, 12 fights: the base's part 16% before,
  15 after). So a ship in a berth keeps its place among those up, no reserve takes it, the duties are shared among those not in a berth, and it is back in the fight as it leaves *(Ruling; not measured)*. Repairs are there to be seen and to keep ships by you, not for their strength; nobody should be sold a level on them.
- **The numbers to turn, in this order:** that share; then the shots it stands. Never the 20 to 22, nor the 18 to 20 without one, nor the sieges.
- **On the ground** the base alone wins 20.3 and 19.3 of 24 today, the top of what is asked. *(Corrected with PR 3: with the great gun waiting for you, the ships already flying added nothing; it picks for itself now, §2.)*
- **Average pilot, everything built:** 63 and 54% of the force his own at 8 and 12 today; 63 and 59% with IV's stand-ins: over the 40 asked. *Open:* with ships that weaker 1.0 and 1.7 things break in his fights (0.8 and 1.0 today), where skipping breaks 0.8 and 1.4: over the limit that going breaks no more, unless the shots the satellite takes make it good, which the stand-in cannot show. The guns and the great gun, which kill none of the force, leave that alone.
- **Usual base:** its part in space is 12 and 13% today, 11 and 14% with II's shots and repairs: far under 35.
- **What it is worth there.** An average pilot has won before the third shot: 1.2 of them land, 15% of the tower. At I those 1.2 fall on the satellite and not on Cairn. By reckoning, not measured, that is some 1.2 of the 2.5 to 3.2 things now broken, at 295 each to mend, against 1,250 in the third or so of fights where the second lands (reckoned from 1.2 a fight): about even in
  credits, and the tower whole. II to IV break more seldom, and matter most in an attack above and below at once, which has ten shots where this has four.

## 5. With §14's one clock and two places

- **The cruiser's shots at the satellite are among its ten** (eleven in a siege). So no fight is longer, and its first two to four markers do not come: over the ground you see its light, a flash on the shield, and hear it 3 s late. The first marker comes 16 s after the shot that breaks it, that marker's shot 30 s after.
  An assault's ten shots leave eight, seven, seven and six for Cairn, and eight fell the tower: from II on the cruiser alone cannot any more. The ground has to go wrong too. (A siege's eleven: from IV on.) *(Not so as built: eight and five shots, and those that struck it made up for; the first marker 6 s after, in a siege 13, its shot 20 and 27 s after. See PR 3 below.)*
- **You are on the ground:** the satellite is a rule, not a fight: each shot takes its 300 unless spoiled, the raiders nothing. **You are above:** it is fought for real.
- **Carried from one crossing to the next** (`run.both.sat`): hull, shield, the wait till that comes back, the great gun's shots and wait, your dock used, who lies in which berth and for how long. A ship in a berth is not one of the two that cross with you.
- **The pause it makes** is the player's: go up and save it at the cruiser's gun, or use it to clear the ground.
- **In space alone** it is the same without the ground, and the cruiser's shots are not counted.

## 6. What is seen, heard, told and saved

- **From Cairn** (`from-the-strip.jpg`): a warm light in the north, 34 degrees up *(Ruling: a place of its own in the picture, where the strip sees it beside the tower, as the cruiser has one; not where it stands in space)*, by day and by night, in front of the clouds. At I and II a bright point; at III and IV its ring and its gun show, some 8 degrees across, larger than it would look *(smaller and paler since 29 December: Built)*. It is lit at its
  heart and does not blink. On a visit it is there too, broken it is dark. From its great gun a white line comes down through the cloud. **If it falls:** a flash, then five burning pieces with tails streak down behind the hills over 6 s, where nothing stands.
- **On the radar** a ring of its own, green to amber as the outposts'; its berths when you may dock. On the HUD one line under the tower's bar, in an attack that has it: `SATELLITE`, hull and shield.
- **Comms**, nothing in the middle of the screen: `THE LOOKOUT SAW THEM · TWO OF YOURS ARE UP`; `THE BOMBARD FIRES ON THE SATELLITE · 3 MORE AND IT BREAKS`; `SATELLITE BROKEN · REPAIRS GO HOME AGAIN`; `GREAT GUN READY · IT FIRES WHERE YOU HIT`; `BERTH FREE · SLOW DOWN TO DOCK`; `THE SATELLITE HELD`.
- **Sounds** (`soundcheck` after): the alert, two low bells and one high, once; the jaws closing; sparks as `weld`; its great gun, a long rise and a deep blow; its fall, a groan and three far booms.
- **Saved:** `progress.base.sat = { level: 1..4, broken?: true }`, no entry: none. `mergeBase` drops a level that is no level. The yard's mark for it is `sat`. Old saves lose nothing.
- **Card and Radar station:** a satellite of yours changes nothing on the card. The town's Radar at II says `Their cruiser goes for the satellite first`.

## 7. Theirs, over planets you attack

**Where.** Over every planet in a rival's space (`territory.kind` `rival`, a navy's or the Bloom's) from sector 3 that has a fight above it (`spaceWaves` 1 or more: three planets in four), and over every ground war's planet you attack. None in open space, on a border, in your own space, over a straight
way down, or where the fight above is a fleet battle or a capital raid. It is there as you arrive, 700 off, between you and the planet. It is gone from sight in the boss's leg afterwards *(Ruling: never two great fights at once)*.

| Sector | Size | Hull, by an average pilot's fire | Guns | Dish | Ships it mends at once | Shots down at you |
|---|---|---|---|---|---|---|
| 3 to 5 | small | 10 s (first figure 260) | 2 or 3 | 2.5 s (70) | 1 | 3, harm 35, ring 20 |
| 6 to 9 | middling | 18 s (480) | 4 | 3 s (90) | 2 | 4, harm 60, ring 30 |
| 10 on | great | 30 s (800), three parts to break | 6 | 3 s (90) | 3 | 5, harm 60, ring 30 |

- **The alarm** *(the alarm itself is settled; its figures are first ones)*. The first wave waits for its call. Its dish turns on you, lights up, and calls 14 s after you arrive (today a wave comes after 3 s); fire on anything else and it calls at once. **Break the dish before that and the first wave comes 26 s after you arrived and a third smaller**, the light
  ones left out. Called, it is the wave the sector has today. Going for it costs you a fight with its guns. Its guns are the small turrets of a cruiser with an errand, at the sector's strength, with that one's rests (`FIRES`, `rests` 3), reach 450. The dish hangs clear of the hull from every side, so any gun has it.
- **While its dish stands,** the next wave comes after 1.5 s, not 4 (`RELAY_BREATHER`; of a relay's `calls` this pause alone, not its extra group), and a raider under 40% of its hull flies to a berth and is whole in 8 s. A dish broken later ends the calls; the berths go with the hull.
- **It holds nothing up:** the way down opens when the waves are over, whether it stands or not. Never more raiders than the sector has.
- **Leave it, and it fires down.** From 30 s after you come out of the clouds, one shot every 40 s, at where you are or at a mate of yours, whoever is nearer a target. The warning is §14.1's own marker and ring, 10 s long, that navy's: shoot the marker (2 s) and the shot is lost, or fly
  out. It breaks what is under it, theirs too. After its last shot it is silent. Over a ground war it goes for your vehicles, one at a time.
- **Break it, and its wreck comes down.** As you come out of the clouds it burns down across the sky and strikes 60 to 120 from the nearest site of theirs that is not a target you need: 1 or 2 of their guns are gone (two at most: at three, breaking it saved too much, see Built), unpaid; the wreck stays, solid, smoking. With no guns there it falls on open
  ground. In a ground war it takes one stand of guns from their line.
- **Neither way is the right one:** breaking it takes 20 to 45 s under fire and saves you three to five shots and some guns; leaving it is faster and keeps you looking up.
- **Pay:** a quarter of what the sector's walker pays: 56 at 5, 100 at 8, 158 at 12, for you or your wing.
- Squadmates, your capital and a called wing fire on it as on any foe; its guns go for all of them.

**Looks** (`theirs.jpg`), each navy's three sizes told apart by shape:

| | Small | Middling | Great |
|---|---|---|---|
| **Hegemony**, a star fort of iron | three wedges, a listening slab | four, two terraces | six, three terraces, the gun straight down through it |
| **Compact**, crescents round a lens | one crescent, three vanes | a second upright one | three, five vanes, a burning lens in claws |
| **Bloom**, grown | a bud with an eye | a flower, four pods on stalks | a crown of ribs, a brood sac, roots |

**The Bloom's is alive.** It breathes, its feelers drift, its eye follows whoever is nearest. The eye is its dish: it swells and glows as it calls. Hit, its petals close over the eye for 3 s and take 0.7 of what comes (slower, never shut to you), then open. Its pods are its guns: they
spit spores. It mends its own by holding them in its feelers. The great one lets two broodlings go every 40 s, four alive at most *(Proposal)*, in place of its third berth. It fires down seeds: the marker is a hanging spore, the ring burns 5 s as acid. Broken, it dies slowly: it goes dark from the roots
up, and its body comes down in rags near a nest and takes that.

## 8. What it is held to

| | | Tool |
|---|---|---|
| Base alone, everything built and IV, in space, on the ground and in both, 8 and 12 | 20 to 22 of 24 assaults (18 to 20 without a satellite), 10 to 14 sieges | `basefight.mjs --sat 0,1,2,3,4` *(new option)*, 96 fights a cell by `npm run remote` |
| The same with everything but the satellite | today's, to the last bit | `simtrace` |
| Average pilot, everything built and IV | at least 40% of the force his own; above and below, from the ground, 40% of what is destroyed (the owner, 29 December 2026) | the same |
| Usual base with I or II | its part 35% at most; never more broken than without it | the same |
| Worth its price, usual base, average and weak pilot, over space and both | at least one thing fewer broken than without it, at every level; III and up: a weak pilot shot down half as often | the same |
| It breaks, average pilot, usual base | in at most 4, 2, 2 and 1 of ten attacks with a cruiser, I to IV | the same |
| Repairs | none lost, two in one berth or stuck; a hurt ship back at least 8 s sooner on average than by the planet | `satellite.test.js` |
| Their alarm: dish broken in time, stock ships | good pilot 9 in 10, average 5, weak 2 | `satfight.mjs` *(new, as `walkerfight.mjs`)* |
| A planet sector with one: time, hull lost and deaths of each hand, broken or left | within a tenth of today's, and of each other | `satfight.mjs --whole`, the curve bands untouched |
| `gpuframe`, `overcairn` and `basefight` with IV | 9 and 10.5 ms at most | `gpuframe` |

**Frame cost.** The models are 3,000 to 15,000 triangles, one draw each (their moving parts are the kit's), the shield one more, the glow one. Far off, the plain drawing. All made while the sector is loaded. From the ground a mesh of level IV's far drawing and one glow: two draws. Its step: up to eight guns that look
for a target four times a second in the foes' own list, no list made.

## 9. The PRs, in order

| PR | What, and files | Tests |
|---|---|---|
| 1. `sat-look`: buy it, see it | `gen/shipkit/satellites.js` (the Lantern, four levels), `render/base/satellite.js` (in the sky, over Cairn), `sim/base.js` (prices, `mergeBase`, fix, yard), `ui/basemap.js`, `ui/basemodel.js`; a visit shows it | `modelcheck`, `satellite.test.js`: prices, save, mend, yard; `gpuframe` |
| 2. `sat-space`: the attack in space | `sim/satellite.js` (hull, shield, guns, berths, dock, great gun), `basespace.js` (`errand.mark`, the alert, `settle`), `baseshipsup.js` (berths before the dive), `baseraiders.js` (two for it), `baseattack.js` (skipped), HUD, comms, sounds | `satellite.test.js`, `basebandsspace.test.js` with IV, `simtrace` clean without one, `basepace.mjs` |
| 3. `sat-both`: with the ground, **after §14's step 3** | `baseboth.js` (`sat`), `basefight.js` (alert, great gun down), `cruiserabove.js` (its first shots), the fall | `baseboth.test.js`: crossing gains nothing; `basebandsfull` |
| 4. `sat-theirs`: the navies' over planets | `gen/shipkit/theirsatellites.js`, `sim/rivalsat.js` (alarm, calls, berths, guns), `run.js` (which sector has one, from a fork of its own), `world.js` `startWave`, encounters page, `mapshapes` | `rivalsat.test.js`, curve bands, a sector without one the same to the last bit |
| 5. `sat-below`: fired on from above, the wreck, and the Bloom's | `run.sat` through `foldLeg`, `sim/rivalsat.js`, the marker of `cruiserabove.js`, `groundwar.js`, `gen/shipkit/bloomsatellites.js` | `surfacefight.mjs`, `satfight.mjs --whole` |

1, 2 and 4 can go ahead now, 4 beside 2. 3 waits for §14's steps 2 and 3; 5 for its step 2 (the marker). All full tier but 1; each a minor version.
**Cut first:** broodlings, the Beacon's earlier call, the wreck in a ground war, missiles. **Never cut:** the alarm, the choice to leave it, repairs up there, the light in the sky.

## 10. What could go wrong

- **It gives a full base little by itself.** The owner's 20 to 22 of 24 allows it two fights in 24 over a base without one; what it adds past that the ships' shot gives back. Its worth is with a pilot there: the cruiser's first shots do not fall on Cairn, a dock, the great gun. Things broken did not fall in the stand-ins (over a usual base 2.5 and 3.2 before, 2.9 and 3.1 with two shots and repairs), for there a shot still broke a thing; PR 2 must show that they do.
- **The ground and both are not measured,** only reasoned: §14 is not built. There ships already flying and the cruiser's four lost shots both help the base alone; if it wins too often, fewer fly already and the satellite stands one shot less there.
- **A usual base has two to four ships**, where the alert and the first two shots matter most: I may be the best buy of all. That is meant; if I alone does more than two field guns do, its second shot goes.
- **On a bad day IV costs 7,000 to mend**, three attacks' pay: one skipped attack in 36. The yard does it for nothing.
- **Planet sectors grow longer** by the 11 s the call takes. If that breaks the tenth of §8, it calls at 8 s.
- **Two satellites by name:** the relay and the mine tender of open space are "hostile satellites" already. In code these are `sat` and `rivalsat`; in words `satellite` and `their satellite`.

## 11. What the owner settled, 28 December 2026

1. **The look: A, the Lantern.** "Yes upright for the satellite." Each level has a shape of its own even as a small light in the sky, and its gun swings from their cruiser down to the ground without turning the station. B is dropped, its drawings with it.
2. **The great gun cripples and never kills:** what it hits is left at a quarter of its hull.
3. **What it may add to a base that fights alone:** "Let's do 20-22 for satellite." A base with everything built and level IV wins 20 to 22 of 24 assaults with nobody firing; without a satellite 18 to 20 stays, and sieges stay 10 to 14. By how much the ships' shot gives way for that is open till PR 2 measures it (§4).

## Built

**PR 1, `sat-look`, 28 December 2026.** It can be seen, and is not for sale: `SATELLITE.forSale` in `sim/base.js` is false till PR 2, which turns it. Till then no level can be bought or improved, and the base's screen shows nothing of it.

- **Models** (`gen/shipkit/satellites.js`, `satparts.js`): the four levels at full finish, whole and broken. 5,500, 10,400, 14,000 and 23,200 triangles in one draw, over the 3,000 to 15,000 of §8 at IV; what they cost to draw is below. Plain drawings for far off are 1,700 to 7,500. What moves: the dish, two sails that fold leaf on leaf, two jaws a berth, eight guns (those under the keeps turn and do not
  lift), the great gun's yoke and barrel. 27 of the kit's 29 moving parts are the most a level has. `satState()` is the state PR 2 poses.
- *(Ruling)* **Broken** is a drawing of its own a level: every light out, plates scorched, petals and sail leaves gone, an arm, a stretch of ring or a keep torn off, pieces adrift. It is the whole satellite that is dark in the fight and on a visit after, though the level under works again.
- *(Ruling)* **In Cairn's sky** it goes with your eye, as the sky's giant does: always 34 degrees up to the north-east, never nearer. Two draws, its windows brighter by night. At I and II its glow is half as wide, or its shape is lost in it.
- **Smaller and fainter up there** (the owner, 29 December: "Satellite and also cruiser looks too clear and big while above cairn. I feel like a satellite despite being big, should be a bit further/smaller/fainter"): 0.57 of its first size, its heart's light 0.6 as bright, and
  it and their cruiser (0.59 of its size, its gathering light 0.7 as wide) are seen through the air (`render/base/farair.js`): 56 to 58% of all that is drawn of a hull, shadows and lights too, is the sky's own colour. In space both are as they were.
- *(Ruling)* **View city has a third place, `Satellite`,** up past the tower from the strip: from over the city nobody looks 34 degrees up. It is there when there is a satellite.
- **In space** it stands where §1 has it (`SAT_STANDS`), no hull, no guns, and no step of the sim knows of it. The beat of the ships on guard still crosses it: PR 2.
- *(Ruling)* **It is no part of what stands at the base** (`standingOf`): a hit there or the tower's fall leaves it whole. Broken it is kept as an outpost is, `{ level, broken: true }`; there is no `fell`, as nothing makes it cheaper.
- **The base's screen:** a dashed round place at the top left, off the land. Its lines are the most a panel's neighbours have.
- **Debug:** Tab+I in flight, Shift+I in the dock; `starwake.satellite(level, broken)` for the tools.
- **Figures** (`gpuframe`, High, without and with level IV): Cairn's sky from the strip 6.4 and 6.4 ms, the attack on the ground seen the same way 6.5 and 6.6, the fight in space with it before you 5.6 and 5.6; `basefight` 7.3. So its 23,200 triangles stay. Made while loading, level IV in some 230 ms, no step over 28 (what the sky shows: 45, none over 7).
  The attacks on Cairn are the same to the last bit as before it (`simtrace`, 12 of 12).

**PR 2, `sat-space`, 29 December 2026.** Its part in an attack fought in space (§2, §3), and its sale: `sim/satellite.js`, its measures `gen/satplan.js`, which the drawing shares.

- *(Ruling)* **The ships' own shot is not touched.** §4 left open by how much it gives way: by nothing. Everything built, nobody firing, 96 fights a cell (`basefight --kind space --hands away --bases full --plus none,sat:4`), as won of 24:

| | none, sector 8 | IV, 8 | none, 12 | IV, 12 |
|---|---|---|---|---|
| Assaults | 19.3 | 20.8 | 17.0 | 20.3 |
| Sieges | 11.8 | 12.8 | 11.0 | 12.8 |

  Without a satellite sector 12 is a little under its 18, as it was before this PR, whose fights without one are the same to the last bit; its band holds. I to III, 48 fights a cell on an earlier step of this PR: 21, 22, 21 at 8 and 19.5, 23.5, 22.5 at 12, too near each other to rank.

- **What it is worth** (48 fights at sector 8, the usual base, before the review's fixes; things broken without it, then at I to IV): an average pilot 2.5, 1.6, 1.3, 1.3, 0.7; a weak one 4.9, 4.1, 3.1, 2.5, 1.9. The base's share stays 7 to 13%. Level I falls just short of §8's "one thing fewer" (0.9 and 0.8). An average pilot over everything
  built with IV does 58% himself. It broke in 2, 1, 1 and none in ten of an average pilot's fights. §8's "a weak pilot shot down half as often" shows nothing: he is shot down in 1 to 3 of 48 with it or without.
- **Skipped:** `SAT_BREAKS` as designed. Over the attacks a run really brings, mending costs half of what defending pays or less at every level, with an outpost or none; over sieges alone at sector 8 it was over the pay already and is 6% more at IV.
- *(Ruling)* **Raiders never break it:** they wear its hull to its last point. Only the cruiser's shot does, so a raid cannot. What they wear off counts: `N MORE AND IT BREAKS` is always so. Rammers are not sent at it.
- *(Ruling)* **The great gun lets itself down as it is raised** (`satplan.js` `greatDrop`): their cruiser holds a place up to 0.65 above it, and from where it hangs its barrel would go through the ring and the guns under the keeps. Its yoke slides down a column out of the hull, 8 at the most; level or under, it hangs as it was
  approved. It bears on the cruiser wherever that holds. Its light gathers in the 10 s before it is ready.
- *(Ruling)* **A broken top level** is drawn, and fights, as the level under it in the next attack. A broken level I has no part and hangs there dark.
- *(Ruling)* **Berths:** a ship boosts to within 150 of the way in and is drawn in from 110. A hurt one is back 8 s sooner than by the planet at the least, at every level.
- **Nothing runs through it:** the rise, the dive home, the Beacon's way in and the round of those on guard are held clear of its hull (`tests/satspace.test.js`).
- **One event,** `yourSat`, by `what`. All its words are in the comms; under your squadron's list it has a line, a ring on the radar, and `BERTH` on the berth you may use.
- **Not as designed:** the lamps of a berth you may dock at do not run in a chain; the mark `BERTH` says it.
- **Till PR 3,** in an attack above and below and in one on the ground it is only seen: no alert, no guns, no berths, nothing hits it or breaks it, skipped or fought. Both are the same to the last bit with one and without.
- **Figures** (`gpuframe`, High): IV near and before you in a siege, its guns firing and its shield struck, 5.1 ms *(corrected with PR 3: the 6.8 first written here was the ground's scene of the same name, which hid this one; it is `satfightspace` now)*. `simtrace` flies the attack in space and above and below now: the same without a satellite, to the last bit. The wreck is made while the sector is loaded, in the same steps as the whole one.

**PR 4, `sat-theirs`, 29 December 2026.** The Hegemony's and the Compact's, in the fight above a planet you attack (`sim/rivalsat.js`, plans in `gen/rivalsatplan.js`, drawn in `gen/shipkit/theirsatellites.js`). The Bloom's, firing down and the wreck coming down are PR 5; no word in the game says it fires down.

- *(Ruling)* **It is a cruiser to the rest of the sim** (`makeCruiser`, `sim.waveCruiser`): its place on the radar, its target box, what mates and shots make of it and how it comes apart are a cruiser's. Planet sectors have no cruiser of a wave.
- *(Ruling)* **None on a planet with an ambush,** whose wave is on you as you arrive. A ground war's planets are not looked at.
- **It stands** 700 off beside the planet, upright and leaning to you, and you arrive facing it.
- **Hull and dish** 700, 1,300 and 2,300, and 200, 240 and 240, not the first figures of §7: those hulls fell in 3, 6 and 10 s of an average pilot's fire, these in 7, 14 and 28 (10, 18 and 30 asked).
- *(Ruling)* **The hull takes every hit,** on the nearest of the parts it is broken by: one at the small and middling, three at the great.
- *(Ruling)* **Only your own fire sets the alarm off,** past 20 harm (times `difficulty.hull`) to anything but the dish. A mate's shots, a drone's or a turret's do not, and the same blast or slug that hits the dish may do four times as much to what is round it. Until it has called, your wing goes only for what you target or what shoots at them.
- *(Ruling)* **The lighter wave** spares elites, aces, a rogue raid, a rival flight and a trap's fighters.
- *(Ruling)* **A berth** takes light raiders and frigates only, each once; they fly round the hull to it. Stun or your clamp frees one that lies there.
- **Pay** as §7. The encounters' pages: Iron star, Lens station.
- **Looks:** scorched and burning at two thirds and one third of its hull, in three pieces at the end.
- **Checked:** `modelcheck` 6 of 6 clean, none too dark; `gpuframe` on High with a great one filling the view and its wave about it 5.5 ms; a sector without one the same to the last bit (`simtrace`, 140 of 140).
- **Figures** (`satfight.mjs`, usual gear, 80 fights a line: won, and the middle win's seconds):

| Sector, pilot | no satellite | left alone | dish first | all of it | dish in time |
|---|---|---|---|---|---|
| 4, weak | 31%, 240 s | 26%, 198 s | 33%, 221 s | 25%, 239 s | 84% |
| 4, average | 73%, 93 s | 66%, 105 s | 75%, 104 s | 71%, 100 s | 99% |
| 4, good | 100%, 76 s | 100%, 89 s | 100%, 82 s | 96%, 81 s | 100% |
| 8, weak | 4%, 370 s | 5%, 313 s | 6%, 301 s | 10%, 405 s | 79% |
| 8, average | 51%, 241 s | 46%, 211 s | 45%, 182 s | 51%, 183 s | 100% |
| 8, good | 98%, 101 s | 88%, 107 s | 94%, 116 s | 94%, 100 s | 100% |
| 12, weak | 4%, 326 s | 6%, 372 s | 11%, 329 s | 9%, 356 s | 74% |
| 12, average | 51%, 215 s | 49%, 203 s | 57%, 167 s | 55%, 230 s | 98% |
| 12, good | 95%, 113 s | 86%, 119 s | 93%, 120 s | 93%, 124 s | 99% |

  Averaged over the nine, usual gear: 56% won without one, 52 left alone, 57 with the dish broken first, 56 with all of it broken; stock gear 27, 21, 27 and 24. The middle win keeps its whole hull in nearly every line. The most it moves a line: a good pilot in stock gear at 4, 68% without one and 48 left alone, which is over §8's tenth (60 fights a line, so some 9 either way).
- **Not met:** §8's row on the alarm. In stock gear the scripted hands break the dish in time 9 to 10 in 10 (average, good) and 7 to 8 (weak), where 9, 5 and 2 were asked. They fire from the first second, as no person does, and all three shoot a thing that big and still alike; a dish tough enough for 5 in 10 at sector 4 is out of reach of stock gear at 12.

**PR 5, `sat-below`, 30 December 2026.** One left whole fires down on you on the ground, a broken one's wreck comes down (`sim/satbelow.js`, `render/satbelow.js`), and the Bloom has its own (the Seed crown, `gen/shipkit/bloomsatellites.js`). How you left it goes down with you as `run.carry.satellite`.

- **Its shots:** 3, 4 or 5 by its size; the first marker comes 30 s after the clouds and its shot lands at 40 s, then one every 40 s. The ring is 20, 30 and 30 wide and does 35, 60 and 60 harm; what stands on the ground takes 130, theirs too. A roof or a dome spares what is under it. With the objective or the battle over it stops.
- *(Ruling)* **For you or the mate nearest a target.** Who stays where its last shot fell is left be for that one turn, and marked again the next: no place is safe for good, and none is shot at twice running.
- *(Ruling)* **A great one with the part it fires by broken** (gun, lens or sac) stands over you and fires nothing.
- **Over a battle** every other shot is for a vehicle of your army that stands still; the marked one does not survive it.
- **The wreck** strikes 10 s in, by the guns nearest you, with a ring on the ground for the 6 s before. It takes 1, 2 and 2 guns at most by its size, unpaid, and lies there solid, burning and smoking. Over a gas giant it goes into the cloud.
- *(Ruling, "Cut first")* **Over a battle the wreck takes no gun:** it lies on open ground off the armies' lanes. By a stand of guns it lay in the vehicles' way, and one stood inside it.
- **The Bloom's** follow the navies' rules, sizes, alarm, calls and mending; they call the Bloom's own, their pods fire acid, their seed's ring burns for 5 s at a twentieth of its harm each half second, and they burn green. *(Ruling)* The small one has two small pods, which the picture does not show; the red flesh of the picture is plum shell.
- **Seen from the ground** it is a small pale thing in the sky that you never come nearer to.
- *(Ruling, 30 December)* **The wreck's fall and strike are held to its size** (the owner: a shot, its flame, flash and smoke are never wider than what they come out of). Its glow as it falls is 1.2 times the wreck's length, its flash at most 1.4 times and over in 0.45 s, its fire, smoke and shards within 1.5 times, the wave over the ground thinner. The guns it takes are **drawn** going 0.35 and 1.05 s after the strike, their blasts, usual for their size, heard with them; in the sim they are gone at the strike.
- **The Bloom's in space** (`satfight --side bloom`, sectors 4, 8 and 12, 72 fights a cell; won with none, left alone, its dish broken, all of it broken): weak 21, 17, 22 and 18%, average 62, 62, 67 and 65%, good 90, 89, 93 and 93%. All within §8's tenth.
- **Left out:** lids that close over the eye; broodlings, the Beacon's earlier call and missiles (the list above).
- **Checked:** `modelcheck` clean on all three and the marker; `gpuframe` on High, over a planet's ground 8.3 ms with one and 8.4 without, the Bloom's great one filling the view 6.4, a battle on the ground 7.7 and 7.9. The figures of the fights are in the pull request.
- *(Ruling)* **Its wreck takes 1, 2 and 2 guns by its size,** not 3 at the great: at 3, breaking it saved an average pilot about 16% of the damage, where about a tenth is allowed.
- **Figures on the ground** (`surfacefight --hands average --sectors 5,8,12 --seeds 6 --held rival1`, a navy's; the mean of the 24 medians by biome and sector): damage taken 419 with none, 418 left whole, 358 broken; downed 0.59, 0.61 and 0.39 times a flight. **Not met:** breaking it saves 15% of the damage, over the 12% that would have been let pass. Left so: fewer guns again is the owner's call. And the Bloom's (`--biomes alien --seeds 24 --held rival2`, median of all 72 flights) 410, 400 and 365, downed 0.28, 0.28 and 0.35: 11% saved (13% by the mean of the three sector medians).
- Over a battle (`warfight --above none,whole --seeds 1-16`, attack and push at sectors 3, 5, 8 and 12, a navy's left whole; won without and with): weak 103 and 103 of 128, average 123 and 116, good 127 and 126.

**PR 3, `sat-both`, 29 December 2026.** Its part in an attack above and below at once, and on the ground (§2, §3, §5, §6). `createSatelliteFar` in `sim/satellite.js` is the rule it is from the ground; `both.sat` is what goes with you at a crossing.

- *(Ruling)* **Their cruiser's shots are 8 in an assault and 5 in a siege,** as `baseboth.js` has them, not the ten and eleven §5 reckoned with. Were those at the satellite simply among them, IV would leave 4 and 1 for Cairn, and a base left alone won 24 of 24, sieges too. So **once it breaks they make up for those that struck it** (`ABOVE.again`, `sooner`): up to 4 shots more in an assault and 3 in a siege, one every 20 and 27 s, not 36 and 54. Every level leaves all 8 for Cairn in an assault, only later; in a siege IV leaves 4 and the others 5. *(Till 30 December 2026 up to 3 in an assault too, so that IV left 7: with the Garage beside it that was too much, see the ground war's design, row 19.)* Those you spoiled are not made up for, nor is any with its gun shot off. On the ground no attack left alone takes longer: an assault's last lands at 360 s at IV, 324 at III and II, 288 at I (344 without one), and none of 72 was won before 378 (above, where the last shot ends it, one is won after 385 s in place of 364), a siege's at 362, its last squad being there till 415. Each shot you spoil before it breaks puts that off by 16 s in an assault, 27 in a siege: at the most to 424 and 389 *(as far as flown: four and one spoiled)*. While it stands nothing changes: save it, and Cairn is not fired at. `SATELLITE BROKEN · THEY FIRE FASTER ON CAIRN`. *Tried without that second rule: the satellite standing fewer shots there. Nobody firing, all built, you above, 96 fights a cell, sectors 8 and 12, won of 24: with IV standing two, 23.2 and 22.5 assaults and 19.5 and 16.0 sieges; standing one, broken by the first shot, 22.0 and 21.5, and 17.0 and 13.2, where sieges without a satellite are 14.0 and 10.2. (From the ground two held: 22.5 and 20.2, 14.0 and 13.5.) One shot kept from Cairn is worth three sieges of 24, so no whole number of them holds the 10 to 14 "with it or without", and a satellite that goes at the first shot is not worth its price. So they are made up for.*
- *(Ruling)* **Up already on the ground:** 2, 4, 6 and 8 ships, by level (`SAT_LEVELS.fly`). The alert is given once an attack, and counts them; begun above, it is given there.
- *(Ruling)* **The great gun on the ground** goes for the vehicle you hit and those within 20 of it: half the hull, never the last of it, and 6 s still. It holds its fire with a ship of yours within 60 or the wall within 45. Three shots an attack, above and below together.
- **Smaller** (the owner, 29 December: "Satellite looks good - size reduce a bit? Ships look tiny in the claws."): every level 23% smaller in space (`SAT_UNIT`), and the berths 4.5 of the world's units a size at each level (`BERTH_SIZE`; they were 7.8 to 11.5), shut a little further: a ship fills its claws, their pads at its sides. Pictures: `PARTS=claws npm run shot -- satfight --gpu --sheet`. From Cairn it is as large in the sky as before. The navies' satellites over planets you attack have plans of their own (`rivalsatplan.js`) and stay as they are.
- *(Ruling)* **An attack on the ground alone** has no cruiser, so nothing can hurt it there: no line on the HUD. From the ground it has no ring on the radar, being no place you could fly to. A shot at it has no marker on Cairn, and is told once: `AIMS AT THE SATELLITE`.
- **Crossing renews nothing:** its hull and shield as they were, to the last figure, the great gun's shots and wait, your dock. A ship in a berth keeps its place among the eight, and comes down when it is mended, or as it is if the satellite breaks.
- *(Ruling)* **A top level broken** hangs dark over Cairn till it is fixed, as PR 1 has it; in the next attack the level under it is what stands and is drawn. A skipped attack above and below can break it too (`satBreaks`).
- **Mended on the way:** a cruiser's shot that landed in the very step you crossed landed again in the other place (`basespace.js`).
- **Seen** (`createSkySatellite`): its shield as it is struck, heard 3 s after; the light in its great gun and the line down; the flash and the five pieces, below the horizon in 6 s.
- **Figures.** `gpuframe`, High and Low: the attack on the ground with the satellite in view 6.7 and 2.7 ms (6.7 and 2.8 without), its fall 6.7 and 2.6, above in both 5.4 and 2.0. Without a satellite, attacks and bases are the same to the last bit (`simtrace`) but for the two things below: what a squad left to the base takes in a siege, and the last squad's blow.
- **On the way: the last squad's blow.** With you above, a squad that settled as the attack's last and took the last of the tower left it won: that was looked at a step too late (`basespace.js`). From above, 16.5 of 24 sieges were won at sector 8 for it. With that mended a squad left to the base takes 0.214 of the tower in a siege, not 0.235 (`ALONE.most`).
- **The limits** (`basefight --hands away --bases full --seeds 1-96`, won of 24, sectors 8 and 12; chance is about one either way). The great gun waits 40 s for you and reaches 20 round its mark: at 20 s and 35 it won 22.8 and 22.5 assaults and 14.5 and 15.8 sieges on the ground; at 60 s no fewer than at 40.

| | Assaults, none | Assaults, IV | Sieges, none | Sieges, IV |
|---|---|---|---|---|
| On the ground | 19.0, 19.3 | 22.2, 20.8 | 10.3, 12.0 | 14.0, 14.5 |
| In space | 19.3, 17.0 | 21.5, 21.2 | 11.8, 11.0 | 14.2, 14.2 |
| Above and below, from the ground | 20.8, 17.8 | 22.2, 19.8 | 11.3, 10.5 | 14.0, 14.2 |
| Above and below, from above | 20.5, 20.2 | 21.2, 20.0 | 14.0, 10.2 | 14.5, 11.2 |
| Above and below, to and fro (never better than staying; IV at 20 s and 35) | 17.0, 14.0 | 17.5, 17.0 | 9.8, 8.2 | 12.2, 9.0 |

  Over by the letter, all by less than chance: sieges with IV by 0.2 to 0.5 in five cells of eight (14.5 the most), assaults with IV by 0.2 on the ground and in both from the ground at sector 8, and 0.2 under there at 12; without one, assaults at 12 are 17.8 and 17.0, and 20.8, 20.5 and 20.2 in three cells of both.

  With IV above and below, 48 fights: an average pilot over a full base destroys 29 and 29% of the force from the ground (31 and 26 without one) and 84 and 80 from above; a weak one over the usual base breaks 4.3 and 3.9 things from the ground, 0.4 and 0.3 from above, where skipping breaks 3.8.

**Seen as you take off (the owner, 1 January 2027: "flew up, and didnt see it").** The space over the base after a take-off has the satellite too (`sim/takeoff.js` `satOver`, drawn by `createSatelliteOver`), solid, ahead and to the right at every level. Not at `SAT_STANDS`: a take-off comes out some 690 over Cairn, and from there that place lies under the bow, out of view.
