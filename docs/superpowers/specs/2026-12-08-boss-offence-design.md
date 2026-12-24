# Boss offence: the carrier, the leviathan, the ovarch, the ringfort, and bosses past sector 6

Designed 2026-12-08 from the owner's play. Builds on `2026-11-20-carrier-boss-design.md`,
`2026-11-24-bosses-rework-design.md` (the leviathan, the ringfort, the ovarch and the per-boss fight bands) and the
boss code in `src/sim/boss.js`, `ai.js` and `world.js`. The owner's decisions are marked *(Owner)*; the coordinating
session's proposals, for the owner to approve by approving this spec, are marked *(Proposal)*; everything else is a
ruling *(Ruling)*. Numbers marked *measure* are set by the builder in the fight tests (§6).

It **replaces three rulings of `2026-11-24-bosses-rework-design.md`**, which each PR amends there: "The carrier. It
doesn't change"; "The ringfort's mines. Phase 3's shell of mines stays as it is"; and boss damage holding at sector
6's 1.3.

## Intent

*(Owner, 2026-12-08)*

- "Ovarch and Leviathon both feels very weak in terms of its attacks." "Right now ovarch just feels like a big bulb."
- "Carrier - once I down all the things marked on it, nothing happens? It just floats around letting me shoot it to
  death."
- "I feel the ringfort needs a small buff, when its on its last phase, make it throw out more mines that are also
  bigger and faster."

What was found (2026-12-08, on main after #237; read from the code and the existing fight tests, not from play):

- **The carrier's only weapons are its parts**: four turrets and two hangar bays. Stripped, it has no attack and no
  last phase; it circles at speed 16. Its bays are its armour, so with both down it takes 2.5 times the damage and
  has lost 24% of its hull to their tears. Phase 3 closes to 325 and announces "ALL GUNS" with no guns left. It is the
  only boss with no fight test.
- **The ovarch and the leviathan have no heavy hit.** The ovarch's largest is a 32 stream once in 6 s, in phase 3
  only; the leviathan's bite is 34 to 39. A stock shield starts refilling 3 s after its last hit, and most of their
  hits are further apart than that. Everything they throw is slow and can be shot down. Their parts (nodes, plates,
  glands) change nothing when they die.
- A pilot who does not dodge loses, a minute: about 500 hull to the Ironmaw, 215 to the dreadnought, 177 to the
  ovarch (27 in its first phase) and 69 to the leviathan. All pass their band, which only asks for 40.
- **Boss attack damage stops growing at sector 6** (`difficulty().damage` reaches 1.3 and holds) while boss hulls
  grow on to 2.5 times and the player's ship keeps upgrading: past sector 6 every boss is longer to kill and no more
  dangerous.

Goals: every boss dangerous for the whole fight, most of all when it is nearly dead; a clear tell on every heavy
hit, so a pilot who reads it is safe; parts that matter. Non-goals: more hull or armour on any boss (that moves the
owner's kill-time band), new bosses, any change to ordinary enemies. Anti-goal, from the carrier's own spec: "a
damage sponge".

## 1. The carrier

### A weapon of its own *(Owner: "Yeah give it a weapon"; the weapon is a proposal)*

**Hull flak.** Four flak mounts on the carrier's own hull (new points on its plan, drawn as guns; not parts and not
destroyable) fire shells that burst beside the player out to 600, as the ringfort's core flak does, with one thing
that is new: a warning ring drawn in the scene where the shell will burst, 0.8 s before it does, then the blast. One
shell every 2.5 s in phase 1, 2 s in phase 2, 1.5 s in phase 3, each about 30 at sector 1 (*measure*). A pilot who
keeps moving across the line takes none; one who sits still to shoot takes every shell.

### Side flares *(Owner)*

"Make it also occasionally throw out flares on its sides that target nearby missiles, and therefore us, (like how
our flares behave?) and target only near enemies, that way we are kept away from it."

Read as, and built as *(Ruling)*:

- From launchers along both flanks (new points on its plan; an elite's flares leave its tail today) the carrier
  throws a spread of flares, every 8 s in phases 1 and 2 and every 5 s in phase 3 (*measure*), on the side the threat
  is on.
- They are the flares enemy elites already throw, by the same rules: a flare flies to a missile homing on the
  carrier and spends it, so the carrier defends itself against seekers and swarms; and a flare strikes a ship it
  meets, once, and is gone (about 15, *measure*).
- What is new is the leash: a flare seeks only an enemy of the carrier within 250 of its hull (the player, a wingman,
  a mate, a called fighter) and lives 3 s. Beyond 250 they seek nothing: they keep you off the hull, they do not
  chase you across the sector.
- A flare can be shot down, and outrun. The flare pool's reserve for the player's own flares stands (`FLARE_RESERVE`):
  the carrier's throws never starve yours, and the cadence is measured with that held.

### The last stand *(Owner: no ram; the rest is a proposal)*

The owner (2026-12-08): "I dont want it to ram, doesnt make sense as a carrier no?" A carrier fights at arm's length
through its air wing, so its last stand is that, pushed to the limit. When both hangar bays are down:

- **The reserve scrambles**: fighters launch from hatches in the hull (new launch points) up to the cap of six out at
  once, at once, and are topped up to that cap every 6 s after (a bay launches two at a time today, and the carrier
  keeps no count of fighters held). The reserve is its best: each launch after the bays fall carries one elite dart
  in a kit (*measure*).
- **It opens the range**: where it circles at 445 and closes to 325 today, it turns away and holds 600 from the
  player, on a top speed of about 30 where it has 16 (*measure*), so its flak, flares and fighters work on a pilot
  who must come to it.
- Its hull flak and flares run at their phase 3 pace whatever its hull.

Its armour rule, its hull and its tears are not changed.

## 2. The leviathan

- **The spit, heavier** *(Owner: "make the acid spray damage more, like the 3-4 acid bubbles")*: four large globs
  where there are five small ones, each about twice today's damage (15 to about 30 at sector 3, *measure*), faster
  (80 to about 130), each bursting into an acid cloud where it lands or is shot.
- **The wake, poisonous** *(Owner: "I see a green mist trail behind it, make it poisonous too?")*: the trail already
  burns (about 13 a second inside it) but reads as dressing. It becomes acid that clings (§5), is drawn thicker, and
  the HUD says ACID while it is on you.
- **The heavy hit: the lunge** *(Proposal)*. The bite today is whatever its charge runs into, with no wind-up. The
  charge stays as the approach; the bite becomes a lunge at the end of it: within about 150 the leviathan stops,
  coils, and its jaws light for 1 s with a rising tone, then it strikes in a straight line, the one it held when the
  tell began, at three times its charge speed for up to a second. The lunge is a move of its own with its own speed,
  not steered flight (its thrust could not reach that speed in time). A hit is about 110 at sector 3 (*measure*:
  enough to break a stock shield and bite hull) and shoves as now. Turning across its line during the tell clears
  it.
- **Its nodes matter** *(Proposal)*: each of its four nodes lost shortens its charge and spit cooldowns by a tenth;
  with all four down it is in a frenzy, and lunges twice in a row.

## 3. The ovarch

*(Owner: "what do you propose we do for the hit for ovarch and leviathan? Right now ovarch just feels like a big
bulb.")* The proposal is to make the bulb the weapon.

- **The heavy hit: the burst** *(Proposal)*. The sac swells and brightens for about 2 s with a rising tone and a
  warning, then bursts a ring of acid outward in every direction, a wall moving at about 220 out to about 420.
  Crossing it is about 100 at sector 6 (*measure*), and it leaves you in clinging acid (§5). It is dodged by being
  beyond its reach, by putting a rock between you and it, or through a gap (below). Every 14 s in phase 1, 11 s in
  phase 2, 9 s in phase 3 (*measure*). **It must always be escapable with no gap at all**: the tell, the wall's
  speed and its reach are set so a pilot at the fight's usual distance (260) who boosts straight out when the tell
  begins is clear, and the ace's band (§6) proves it.
- **Its glands shape the burst** *(Proposal)*: the ring is four arcs, each fed by the gland nearest it (two on its
  back, two on its flanks). With a gland dead its arc is a gap in the wall: break a gland, and that side is a way
  through. A gland sits under a plate until the plate is broken or, in phase 3, shed, and a covered gland is not
  marked today; here a covered gland wears a dim mark from the start ("under its plate"), so the way to a gap is
  readable in every phase: break the plate, then the gland. A gland is still a guard, so opening gaps also strips its
  armour and tears its hull as now: the pilot who works the glands is rewarded twice.
- **The stream from phase 2**, not only phase 3, and its damage dealt across the sweep rather than once (about 60
  for a pilot caught for the whole pass, *measure*).
The lobs, the shoal and the eggs stay as they are.

### Its body, redrawn and larger *(Owner)*

"I feel like we need to improve on the design and sizing of this boss - too small and details are bad compared to
the carrier/dreadnought."

- **Size**: grown to stand with the carrier and the dreadnought on screen at the fight's distance (*measure*: the
  builder shows the three side by side with `npm run shot` before and after, and the owner picks from two or three
  sizes before the PR merges). Its reach, its burst's reach and the distances its attacks are tuned to grow with it.
- **Detail**, to the standard of those two hulls: the sac as the centrepiece, translucent with veins and a glow that
  swells with the burst's tell; the plates as an overlapping carapace with seams and scars, not flat tiles; the four
  glands as distinct lit organs, each plainly joined to its arc of the sac; a maw that opens for the lob and the
  stream; trailing tendrils that move; egg clusters where it lays from. Original designs only.
- A larger body is easier to hit, which shortens its kill; the kill-time band is measured before and after and held,
  by its hull if needed (the one place this spec allows a hull change, and only to keep the kill time where it is).
- Per-quality budget and the perf tests as for any boss; geometry and materials reused, nothing allocated a frame.


## 4. The ringfort's last phase *(Owner)*

"When its on its last phase, make it throw out more mines that are also bigger and faster."

In phase 3 only:

- **More**: up to 18 of its own live where the limit is 12 (`FORT_MINES`), in shells of 9 where a shell is 6
  (`FORT_SOW`); a shell still comes every 8 s.
- **Bigger**: half as large again in body, trigger reach and blast radius, on mine numbers of the ringfort's own
  (the shared enemy mine, which minelayers, mortars and tenders also lay, is not changed); a mine's damage is not
  changed.
- **Faster** *(Ruling on "faster")*: a mine reaches its place in half the time; and, new for these mines only, a
  mine at rest **creeps** toward the nearest enemy ship within three times its trigger reach, slowly (about 12,
  *measure*), so a field closes in on a pilot who lingers. No other mine moves once it rests. *(Replaced on 2026-12-23:
  every mine hunts, `src/sim/minehunt.js`; these wake at 70, others at 100.)*

The perf tests are run with 18 live and the result said in the PR.

## 5. Acid that clings, and bosses past sector 6 *(Proposal)*

- **Clinging acid.** The leviathan's wake and spit clouds, and the ovarch's burst, lobs' clouds and stream, leave
  the player in acid for 3 s after leaving them: it burns on at a third of the cloud's rate, and **the shield does
  not start refilling while it clings**. This is what stops a stock shield soaking the creature bosses. It is built as
  damage dealt each step through the player's existing drain, which already holds the refill off; no second timer.
  Clouds and the stream touch only the player today and that stands: wingmen are not given the cling, so the
  squadron's bands do not move. The ordinary creatures' acid is not changed.
- **Boss damage keeps growing.** Past sector 6 a boss's own attacks (the host and its parts, not its fighters and not
  ordinary enemies) gain 0.04 a sector, added to today's 1.3, to a cap of 1.8 (reached at sector 19; *measure*).
  `difficulty()` is not changed, so the wave bands do not move. Boss attacks read the damage scale at about twenty
  places today; they are brought to one function ("this boss's damage scale") and the growth lives there.

## 6. The harness and the bands

- `tests/curvekit.js` models no boss fire, so none of this moves the owner's attrition, kill-time or step bands; the
  builder confirms it by running them. No boss gains hull or armour.
- The per-boss fight tests (`tests/*fight.test.js` on `tests/fightkit.js`) hold today: a pilot who does not dodge
  loses at least 40 hull a minute averaged over the phases, and an ace at most 10. *(Proposal)* for the four bosses
  here: **at least 150 a minute averaged and at least 60 in every phase** for the pilot who does not dodge, and **at
  most 15 for the ace**, so every heavy hit is truly avoidable. The other bosses' bands are not changed, nor are
  the bands these four already hold for their other pilots (the ovarch's far pilot at 25, the leviathan's
  follower): the burst does not reach a pilot at 500, by design.
- **A carrier fight test is written** (`tests/carrierfight.test.js`), with one more case no boss has today: with
  every part down the pilot who does not dodge still loses at least 60 a minute.
- Past sector 6: each boss's fight is measured at sectors 6, 10 and 14 and the hull lost a minute rises with the
  sector.

## 7. PR plan *(Ruling)*

Each is a full build (Opus), one at a time: they share `ai.js`, `boss.js`, `world.js` and `tests/fightkit.js`.

1. **PR 1, the carrier**: the hull flak, the side flares, the last stand (the reserve and the range, no ram), the
   carrier fight test.
2. **PR 2, the leviathan and clinging acid**: the spit, the wake, the lunge, the nodes; §5's acid.
3. **PR 3, the ovarch's body**: redrawn and resized (§3), the owner choosing the size from shots; no change to its
   attacks.
4. **PR 4, the ovarch's attacks**: the burst, the glands' gaps and marks, the stream from phase 2.
5. **PR 5, the ringfort's last phase, and boss damage past sector 6.**

Each PR: tells drawn and sounded, the Encounters tab's facts updated, `npm run shot` scenarios for each new attack,
the perf tests, the fight tests, a "Built" section here.

## For the owner

- **The side flares** (§1) are built as flares that spend missiles homing on the carrier and strike ships within
  250 of its hull. Say if you meant something else by "target only near enemies".
- **The ringfort's "faster" mines** (§4) arrive sooner and then creep toward a ship that lingers near them. Mines do
  not move at all once they rest today, so the creep is new; say if you only wanted them thrown out faster.
- **Working the ovarch's glands also kills it sooner** (§3), since each gland is armour and a tear in its hull. That
  is left as the reward for doing it.
- **The numbers** are starting points; each PR reports what it measured.
- **The fight bands** (§6) are new floors for these four bosses; they are yours to set.
- **The Needle gun** is not changed: its edge on the carrier is the kinetic bonus against armour, which every kinetic
  gun has.

## Built: PR 1, the carrier (`carrier-course`)

§1 as amended by the boss presence spec: no ram, and its movement is that spec's course (its Built section has the
course and the kill times). `tests/carrierweapons.test.js` holds the weapons, `tests/carrierfight.test.js` §6's bands.

- **Hull flak**: four guns at the hull's corners, two over the stern and two under the bow, so one always bears. A shell every 2.5, 2 and 1.5 s by
  phase, blast 22, its ring 0.8 s before it. It reaches 650 from the hull, not 600: its last stand holds 594 to 634 off,
  and at 600 its own guns fell silent for up to 45 s there.
- *(Departure, kept by the owner, 2026-12-22)* **The shell is aimed where you will be if you fly on**, not where you are. §1 asks for two things that
  cannot both hold: that a pilot who keeps moving across the line takes none, and that it fires as the ringfort's core flak does (which leads) with §6's
  strafer losing at least 60 a minute to a carrier with every part down. Unled, that strafer lost none, and the ring
  came up behind the pilot, where it tells nothing. A pilot who turns off the ring takes none.
- *(Departure, kept by the owner, 2026-12-22)* **Each shell does 10, not about 30.** At 30 a stock pilot who never dodges lost 620 to 1,070 hull a minute and
  died in about 17 s.
- **Side flares**: four from the flank you are on, every 8, 8 and 5 s, only once something is within 250 of the hull;
  15 each, 3 s of life, leashed to 250. They meet missiles homing on the carrier first. Your bolts shoot them down.
- **The last stand**: at once as its second bay falls, then every 6 s on the straight while fewer than its fighters'
  limit fly, a flight from four belly hatches, the first an elite dart with a kit (every launch,
  so they gather if you shoot only the plain darts: kept by the owner, 2026-12-22). Its course opens to 600. Flak and flares
  go at phase 3's pace whatever its hull. **Each of the six places in a launch pays and drops once**, however many launches fill it, so a
  last stand held open is not worth farming (paid each time, it was about 380 credits a minute). It is said on a red card
  in the centre, CARRIER / LAST STAND / Reserve scrambling; a phase that comes during it reads ALL GUNS on the boss bar,
  with no bays left to surge.
- **Measured**, sector 1, a stock Wayfarer, hull a minute: the strafer 204, 262 and 358 by phase and 342 in the last
  stand (floors 150 averaged, 60 in each); the ace 0 throughout (limit 15). Flak on the ace: none of 23 shells, 2 of 29,
  3 of 38, and 8 of 38 in the last stand, with six fighters on him. Over a stock ship's whole fight, 65 s: the strafer 290
  of its 100, the ace 0. The strafer flies far enough off that no flare struck him; `carrierweapons` tests the flares.

## Built: PR 2, the leviathan and clinging acid (`leviathan-offence`)

§2 and §5's acid. `src/sim/lunge.js` holds the lunge's numbers, line and flight, `ai.js` its mind, `cloud.js` `CLING`.
`tests/leviathan.test.js` holds each attack, `tests/leviathanfight.test.js` §6's bands.

- **The lunge**: a charge within 150 becomes it. It stops (from 120 to nothing in about half a second), draws its body
  up by 30% and turns its nose onto its line, for 1 s; then 360 for at most 1 s, or until 90 past you. 95 times the
  damage scale, 108 at sector 3. The line runs from where it will stop to where you will be if you go on as you are,
  turning included, so one who flies on is hit. A change of course half a second into the tell, boosting, clears it.
- **It lunges only down a line clear of a planet, moon or star's heat** (by 40), and stops short of one behind you. With
  one in the way it goes on with its charge, which no longer bites: beside a planet you are safe from the lunge.
- **The spit**: four globs, 26 times the damage scale (30 at sector 3), at 130. *(Departure)* **They are spaced 24 apart
  where they land, not by a fixed angle, and are led to be at least 1 s in the air** (slower when close; for 5 s at most, so one who outruns them is not chased for long). By angle, all four
  landed together from the coil's 75, half a second after they left: 57 globs a minute and no time to turn off.
- *(Departure)* **The coil rests longer**: 11 s between charges and 6 between spits, for 6 and 4. With each hit two to
  four times heavier, the old pace cost the strafer 1,610 hull a minute there.
- **The acid**: §5's as written. It is one number, `player.acid`, fed to the same drain, so what stops a drain stops it holding the refill too (the aegis bubble); `SHED`'s fresh skin takes it off.
- **The nodes**: a tenth off both rests each; the last one gone, FRENZIED on the boss bar (no card) and two lunges in a
  row, each with its own tell.
- **The tell is drawn by contrast**: its nodes and body go dark as its jaws light. A line down its path was tried and
  dropped: end on it is a wide red beam across the screen.
- **Its hull is 1,480, not 1,600**, to keep its fight as long as it was: the pulse at sector 12 measures 61 s against its
  limit of 62 (before: 58 by the test's three seeds, 62 by nine).
- **Measured**, sector 3, a stock Wayfarer, hull a minute by phase (before in brackets): the strafer 168, 502 and 800
  (22, 55, 131), 490 averaged (69; floors 150 averaged, 60 in each); one who sits still 931, 1,138 and 1,066; the follower
  392, 632 and 585; the ace 0, 0 and 1 (limit 10 kept, 15 asked), and 0, 0 and 5 against one in its frenzy. It lunges at
  the ace 5 or 6 times a minute, 11 or 12 in the frenzy: over six seeds none landed. New ceilings: 900 for the strafer, 1,200 for
  one who sits still.
- **Kill times**, sector 4 (before): pulse 56 s (53), rail 35 (37), needle 43 (37), scatter 42 (37), beam 38 (44), acid 48
  (51), half-upgraded 45 (45), stock 174 (187).
- **The ovarch** gains only the cling; its fight bands hold.

## Built: PR 3, the ovarch's body (`ovarch-body`)

§3's "Its body, redrawn and larger" and the boss presence spec's PR 5 body half. No attack changed. `gen/shipplan.js`
holds the body and `OVARCH_SIZE`, `tests/ovarch.test.js` the rules.

- **Size is one dial**, `OVARCH_SIZE`, built at 2.1 (*recommendation, for the owner*): radius about 66 against the
  carrier's 63 and the dreadnought's 71 (before: 28 to 32). Plates and glands grow at 0.8 and 0.85 of it.

  | Dial | Radius | Kill, pulse, sector 8 / 12 (s) | Stock ship (s) | Fight bands |
  |---|---|---|---|---|
  | before | 28 | 53 / 54 | 122 / 125 | hold |
  | 1.6 | 51 | 54 / 54 | 111 / 124 | hold |
  | **2.1** | **66** | **50 / 55** | **111 / 129** | **hold** |
  | 2.5 | 79 | 50 / 55 | 111 / 133 | hold |

- **No hull change**: the kill time stayed in its band without one.
- **What grew with it**: its station (260 to 293, the gap off its skin kept), and the reach its eggs are lobbed over (100
  to 170, now 166 to 236). The acid's lob and stream reaches are measured from the maw and were left; the next PR's
  burst must use the dial.
- **The body**: a plated thorax of five overlapping bands, a head with brow eyes, mandibles and a hinged jaw, three
  pairs of jointed legs, a see-through sac (the biggest thing on it) with eggs and a lit core, four arcs of veins fed
  from the four glands, egg clusters under its tail, four trailing tendrils.
- **Look hooks for the next PR**: `setSwell` (the sac), `setFeed(k)` (gland `k`'s veins), `setLid` and `mawGape` (the
  maw), `setSway`.
- *(Departure)* **A bared gland sits further out** (`SEAT.gland` 0.3 to 0.75), or it lay buried in the deeper carapace.
  A covered one is not drawn, or its cap showed through its plate.
- *(Ruling)* **Legs, mandibles and tendrils have no hit shape**: shots and ships pass through them. Thorax, sac and head
  do.
- **Cost**: GPU about 5 ms a frame on High and 1 on Low, as before (`npm run gpuframe -- --scenes ovarch,ovarchnear`); the
  sim's step unchanged. The scene draws 127 calls a frame on High for 110 before. Low draws the same
  geometry: the frame cost did not call for a second model.

## Built: PR 4, the ovarch's attacks (`ovarch-attacks`)

§3's burst, gaps, marks and stream. `src/sim/ovarch.js` holds the burst and the stream's bite, `render/burstwall.js`
the shell and wall, `ui/ovarchmarks.js` the marks. `tests/ovarchburst.test.js` holds each rule,
`tests/ovarchfight.test.js` §6's bands.

- **The burst**: every 14, 11 and 9 s, the first 8 s after it arrives; a 2.5 s tell; a wall from its sac at 220 to 380
  (347 and the size dial); 77 times the damage scale (100 at sector 6), and its acid clings. A rock or body between you
  and the sac takes it. It meets the player only, as the clouds and stream do.
- **Left the specced numbers** (tell ~2 s, reach ~420 and the dial): with them the Mattock could not get clear at all
  from 293, and the Gunship only with a quick start. Now every stock ship that boosts straight out, nose on the boss,
  is clear from every side starting up to 0.3 s after the tell (tested). Starting 0.5 s late, a Mattock can be caught.
- **The arcs** are by the way each gland's mount faces: before it the fore gland on its back, behind it the aft one,
  its sides the flanks. They are not equal quarters (the flanks' are the larger). The boss keeps its maw to you, so the
  fore gland feeds the side you usually see. The sac's vein arcs do not lie exactly where the wall's parts do; the
  shell drawn in the tell is what shows the gap.
- **Drawn**: the sac turns acid green inside a dotted shell; only the side of the shell facing you, so a gap is a hole
  you see through. No card or text for the warning: two pips, a rising whine, the green sac and the shell. It holds
  still through the tell.
- **One tell at a time**: the burst's clock waits while it streams or swells for a birth; through the tell its birth and
  a lob not yet lit wait, and its stream until the wall is gone.
- **The stream**: from phase 2 every 7 s (6 in phase 3); as wide as before (4, as drawn); 150 a second while it is on
  you, at most 46 a stream (60 at sector 6), for 25 once before.
- **Marks**: a dim diamond on each covered gland within 700, named inside 550 on your side of the body.
- **Measured**, sectors 6, 10 and 14 alike (the damage scale stops at 1.3 until PR 5), a stock Wayfarer, hull a minute
  by phase (before in brackets): the strafer 770, 999 and 1,167 (434, 464, 704); the far one at 500: 338, 150 and 336
  (426, 437, 275: its lobs and streams come less often there, around the tells, and it is past the wall); the ace 0
  throughout (0). No burst struck the ace; every one struck the strafer.
- **Kill times** are as before (sector 8, fully upgraded: 35 to 54 s). The survey's pilot, who never dodges, takes
  about twice as much over a fight (sector 8, pulse: 681 for 314), and flown with its own hull (`bossfights.mjs
  --mortal`) now sometimes dies: 21 of 24 fully upgraded fights won at sector 8 and 15 of 24 at 12, for 24 of 24
  before. There is no ceiling on the strafer's hull a minute as the leviathan has (900). Whether this is too hard is
  the owner's to say.

## Built: PR 5, the ringfort's last phase and boss damage past sector 6 (`ringfort-offence`)

§4 and §5's growth. `tests/ringfort.test.js` and `tests/bossdamage.test.js` hold the rules.

- **Mines** (`FORT_MINE` in `world.js`): shells of 9, at most 18 live, size, trigger (18) and blast (27) half as large
  again, damage unchanged, half way to their place in 0.5 s for another's 1 s. An armed one that has slowed to 12 makes
  for the nearest ship it can see within 54 (three trigger reaches) of it, says so once (the arming sound and sparks) and
  blinks faster from then on (one that comes to rest again keeps the quick blink and creeps off again without
  a second sound). A bolt meets it from half as far again. **Their look** (`fortMineGeometry` in `render/ordnance.js`; after the first build's dark red marks could not be seen):
  a pale bone casing shaded in itself, whatever the sector's light, with eight small red lamps and red horn tips, always
  lit, blinking every 1.6 s at rest and every 0.35 s once woken. Past 200 from the camera it is drawn larger, up to 1.7
  times, so it stays a few pixels at station distance (its reach is unchanged). One more instanced draw, only while such
  mines are out. **The ordinary mine is left as it was.** **Ruling:** the fort's mines die with it. A tender's,
  a minelayer's and a mortar's are unchanged. With 18 live a sim step took 0.0233 ms for 0.0229 with none.
- **The growth** (`bossGrowth` in `run.js`, `damageScale` in `world.js`): 1.3 + 0.04 a sector past 6, at most 1.8
  (sector 19), for every attack of a boss's hull or parts (but the Ironmaw's, below); a shell's ring carries its sender's scale and a zone reads
  its carrier's. `difficulty()` is unchanged. **Ruling:** fighters and brood (the carrier's darts and reserve ace,
  needlefins, spores) do not grow.
- *(Since `prism-ironmaw` it grows like the rest: see the boss presence spec's "Built: step 7".)*
- **The Ironmaw does not grow, for now** (`grows: false` in its `ROLE_STATS`; the coordinator's call on this PR). Its
  pulsers, launched or not, are its parts and do not either.
- **The ringfort's flak went from 6 to 11** (before the damage scale). §6's floors (150 a minute averaged, 60 in every
  phase) did not hold at 6: the strafer lost 1, 33 and 118 at sector 4; it now loses 74, 152 and 279 (mean 169), and the
  ace none. This undoes PR 3 of the boss rework's choice of a gentle first meeting.
- **§6's bands** are now held for all four of the carrier, leviathan, ovarch and ringfort: the strafer's loss rises at
  sectors 6, 10 and 14 and the ace loses at most 15 there. The ace's older bands (10) stand. The fight harnesses now set
  `sim.curve`, so the prism's fights include the growth; its bands, and the Ironmaw's, hold.
- **Stale in this spec:** phase 3 is announced (SOWING MINES) and hulls harden and seal (the boss presence spec), so a
  ringfort fight is longer than §4 assumed.
- **Measured, the strafer's hull lost a minute**, mean of the three phases (worst phase), stock Wayfarer. "Before" is
  the same at every sector from 6.

  | boss | before | 8 | 12 | 16 | 20 |
  | --- | --- | --- | --- | --- | --- |
  | carrier | 387 (496) | 411 (526) | 457 (585) | 504 (645) | 533 (682) |
  | dreadnought | 479 (707) | 522 (764) | 610 (880) | 698 (996) | 754 (1068) |
  | leviathan | 667 (730) | 731 (786) | 859 (904) | 986 (1050) | 1066 (1141) |
  | ringfort | 64 (140) | 217 (344) | 255 (396) | 293 (448) | 317 (480) |
  | maelstrom | 60 (173) | 70 (201) | 93 (255) | 121 (310) | 140 (344) |
  | ovarch | 978 (1167) | 1040 (1241) | 1164 (1388) | 1288 (1536) | 1366 (1629) |
  | prism | 126 (238) | 158 (271) | 224 (336) | 292 (407) | 334 (452) |
  | ironmaw | 503 (636) | 503 (636) | 503 (636) | 503 (636) | 503 (636) |

  The ringfort's "before" includes neither the flak's rise nor the growth. `fightsectors.mjs`'s ace loses at most 8 a
  minute (the prism at sector 20; 0 to most); it has no dodge of its own for the leviathan, whose ace is held in
  `tests/leviathanfight.test.js`.
- **Fights won of 24** (eight fully upgraded loadouts, `bossfights.mjs --mortal`, at sectors 8 / 12 / 16 / 20), before
  then after; `--share 0.5` lands half of every hit, a stand-in for a pilot who dodges some of it:

  | boss | never dodges, before | after | half, before | after |
  | --- | --- | --- | --- | --- |
  | carrier | 5 8 3 2 | 3 1 0 0 | 24 24 24 24 | 24 24 24 24 |
  | dreadnought | 22 21 21 19 | 21 19 16 6 | 24 24 24 22 | 24 24 24 21 |
  | leviathan | 6 5 5 4 | 3 3 0 1 | 22 22 22 22 | 21 19 17 15 |
  | ringfort | 24 24 24 24 | 24 24 14 12 | 24 24 24 24 | 24 24 24 24 |
  | maelstrom | 0 0 0 0 | 0 0 0 0 | 0 2 0 0 | 0 1 0 0 |
  | ovarch | 21 15 12 11 | 16 11 9 4 | 24 24 24 24 | 24 23 23 21 |
  | prism | 1 1 1 1 | 1 0 0 0 | 5 3 3 3 | 5 3 3 3 |
  | ironmaw | 0 0 0 0 | 0 0 0 0 | 10 4 6 4 | 10 4 6 4 |

  The half-upgraded loadout, which won 2 of 3 against the ringfort at sector 8, now wins none.
- **Why the Ironmaw is held.** With the growth it went from 10, 4, 6, 4 of 24 at half damage to 7, 1, 0, 0, near
  unwinnable from sector 12, and a cap of 1.5 or 1.6 did not restore it (0 to 2 wins at 16 and 20). Its own rework, a
  later PR, is to turn the growth back on. **The maelstrom is not held:** its 0 to 2 of 24 at half damage is the same
  without the growth (0, 2, 0, 0), so the growth is not the cause; it needs its own look.
- **The same ceiling as the leviathan's 900 a minute** for the strafer's worst phase (not built): the ringfort,
  carrier, maelstrom, prism and Ironmaw are under it at every sector. The leviathan passes it from sector 12 (it would need about
  15% less at 20), the dreadnought past sector 12 (13% less at 20), and the
  ovarch is past it already at sector 6 (about 20% less there, 40% less at 20).
