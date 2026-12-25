# The Bloom's ship: the Grafter

Designed 2026-12-23, **approved by the owner the same day** ("Sure looks good"); both PRs of §9 are built (see Built). The third side ship, after the Shepherd and the Ironclad. What
`2026-12-07-side-ships-design.md` rules holds here and is not repeated: the side-only rule (§1), who flies one (§5), the
dock (§6), saves (§7), the harness and parity rule (§10). Marks: *(Owner)*, *(Approved)* a proposal the owner took,
*(Ruling)* settled here. Figures are from a throwaway copy of the sim and of `curvekit.js`'s model, kept outside the
repository; "good" and "average" are the scripted hands of `tests/duelkit.js`. §8 lists what was not measured.

## Intent

*(Owner, 2026-12-23)* A ship only Bloom pilots fly, that **steals guns**. Hurt an enemy, fly close, and a tendril tears
its gun off by itself. The gun grows onto your hull and fires by itself; the enemy has lost it. Three slots; a better gun
replaces your weakest, never the other way round. "Make sure it lasts the entire run, not just sector. Otherwise too weak
to restart every time." No new button, no aiming: your gun, missiles and Bloom ability work as ever.

## Approaches

| Idea | Why, or why not |
|---|---|
| **Steals guns** *(Owner: this one)* | Every fight changes the ship, and it gives a reason to fly in close |
| Grows as it feeds | The Brood already grows by feeding, beside you |
| Grabs with tendrils | The Tether and the Tractor clamp already hold ships |
| Stealing from **wrecks** | Dropped *(Owner)*: of 34 to 42 ships in an ordinary sector from 4 on, about 3 leave a wreck, for 20 s |

## 1. The ship

| | |
|---|---|
| Name, blurb *(Ruling; or Strangler, or Magpie)* | **Grafter** (`grafter`). "An overgrown hull that tears the guns off hurt enemies and wears them." |
| Numbers | speed 1, turn 1.05, boost 1.05; hull 1, shield 1; fire rate 1, range 1, damage **0.75** *(Approved)*; slots: secondary [1, 2], module [1, 2] |
| Signature track | **Sap** (`sap`): +30% stolen gun damage per level |
| Trait | **Tendril**: tears the gun off a hurt enemy close by, and wears up to three. `{ id: 'tendril', count: 3 }` |
| Sold | rank 3 with the Bloom, **3,000 credits** *(Owner)* |

## 2. The tear

- **Who**: the nearest enemy at or under **half its hull** (when it starts to smoke), with a gun, within **80** of you,
  hull to hull. The tendril holds on out to 100.
- **How long**: **0.6 s** from a fighter, **1.5 s** from anything bigger, **one ship at a time**. Pulling away, cloaking
  or landing lets go.
- **A ship that dies within 80 of you gives its gun too** *(Owner)*, at once, whoever killed it.

**Why 80.** A dart lives 0.08 s once under half its hull at good hands, 0.12 s at average ones, so most small guns come
from ships that die close; the living tear is for what lives longer. Tried at 60, 80 and 110 (good hands, ten runs): 1.7,
**2.5** and 3.0 slots filled after sector 1, a cannon by sector 6 in 4, **6** and 9 runs. At 110, 20 of a sector's ships
died in reach, and flying close stops being a choice. A missile frigate stands off (4% or fewer die within 150), so its
launcher is the prize you must go and get.

### What can be torn *(Ruling)*

| | |
|---|---|
| Gives its gun | Any enemy with one, elites and objective ships included |
| Only if it dies close | The bounty's ace: its duel is measured with its gun on. It gives a cannon |
| A boss's or a capital's gun mounts (`turret`, `broadside`, `pdturret`), at half hull | Torn off: it counts as destroyed, and gives a cannon. Not while a guard or shield closes it. The boss's own hull guns stay |
| Never | Your own side's ships and brood, freighters, ground guns, the landing force's dropships |
| No gun to give | Rammers, minelayers, shielders, pulse drones, scavengers, buzzsaws, and every creature |

A Bloom pilot never fights in Bloom-held space, meets no creatures in the waves (only a creature boss) and no rivals
(`castFor`). What `batteries.js` will not fire at, a ship yours to answer for one, is not torn or fired at either.

### A ship without its gun *(Ruling)*

It flies on as its role does, smoking, its gun and its role's own shot gone (a sniper's lance, a frigate's missiles); an
elite's other gear still works. A Wake raises it armed again. It still counts for the wave, pays in full, and cannot be
torn torn again. This eased nothing that could be measured: most such ships are nearly dead, and they were 2 to 6% of the
enemy's armed strength at good hands, 3 to 12% at average. With the same thefts but no disarming you took 3% more fire at
good hands and 2% less at average: noise. The bands hold both ways: ceilings with no help from it, floors with 5% less fire.

## 3. The guns

| Gun | From | Fires at | How | Reach | Worth |
|---|---|---|---|---|---|
| **Repeater** | dart, strafer | the nearest enemy | 2 light bolts a second | 300 | least |
| **Lance** | sniper, Aegis | the farthest | a thin beam that hits at once, every 5 s | 200 to 600 | more |
| **Cannon** | gunboat, Tether, reaver, a boss's turret, the bounty's ace | the toughest | one heavy slug every 2.5 s | 450 | most |
| **Launcher** | missile frigate | your target | two homing missiles every 8 s | 600 | most |

- **They spit acid, whoever they came from** *(Ruling)*: green shots read as yours, and one kind is one set of bands. Asked
  below, as the owner had a fusion's guns keep their host's kind. Energy would be worth 5% more, kinetic the same.
- **An empty slot takes any gun. With three worn, a gun takes the place of your weakest only if it is better** *(Owner)*
  **and you wear none like it** *(Ruling)*. Without that last part, all three runs tried ended with three cannons by
  sector 9.
- **A gun it does not need, it eats** *(Ruling)*: the stolen guns fire half as fast again for 5 s. Without it, flying
  close is worth little once the three are good, about sector 8. It ran 17 to 37% of the time from sector 2 on.
- **Damage goes by the Sap track only**, with your refit's lean: no gun track, overdrive or overcharge cell. They hold
  fire while you are cloaked or landing.

**Nothing takes a gun away, and nothing jams one** *(Approved)*. The offer was that a heavy hit
knocks one off. Now that they last the run, that is the restart the owner ruled out; a passing jam only adds a thing to
watch in the close fights the ship is for.

**A run with it** (good hands, ten runs, sectors 1 to 12). It starts with **three empty slots** *(Ruling)*: the first gun
comes after 11 s (median), 2.5 slots are filled by the end of sector 1, all three in every run by the end of sector 2.
Sector 1 took 29 s, the Wayfarer 27. Lances come from sector 3 or 4, and every run has a cannon by 10. Lance, cannon and
repeater is the usual set; one whole run in twenty had a launcher.

## 4. Not the other ships

- **The Ironclad's turrets** are bolted on, all alike, and never fire ahead. These are earned by flying close, differ from
  run to run, fire any way, and each picks its own kind of target.
- **The Rider** boards a ship and turns it; **the Wake** raises the dead. This takes the gun and leaves the ship.
- **The Brood** hunts and feeds by itself; the Grafter takes none of its food. What it kills within 80 of you gives its
  gun.

## 5. The harness

**The term**: stolen guns are acid by themselves (`auto`), their worth by sector and by the Sap track: `STOLEN_WORTH` 7.4
a second for a repeater at level 1, a lance ×1.15, a cannon or a launcher ×1.3, all ×1.15 for eating (half as fast again,
30% of the time). The model has the guns a pilot has by then: one in sector 1, two in 2, three repeaters in 3 to 6, then a
lance, a cannon and a repeater (**usual**), and separately a launcher, a cannon and a lance in every sector (**best**).
`pilot` must learn to take `auto` by sector; today it is one figure.

| Every Bloom territory and home sector, no brood | attrition | kill time | step | upgrades (≥3) | gunned (≥0.9) | Parity |
|---|---|---|---|---|---|---|
| Usual guns, no perks | 0.989 | 0.858 | 0.997 | 4.01 | 1.006 | ×1.021 |
| Usual guns, all 8 perk choices | 0.971 to 0.997 | 0.840 to 0.866 | 0.997 | 3.90 to 4.05 | 0.995 to 1.025 | ×1.013 to ×1.043 |
| Best guns, all 8 | 0.897 to 0.931 | 0.816 to 0.851 | 0.998 | 3.60 to 3.78 | 0.932 to 0.952 | ×1.085 to ×1.129 |
| Bloom Wayfarer, for scale | 0.998 | 0.879 | 0.998 | 4.24 | 0.959 | ×1.000 |

Ceilings are shares of the band, floors multiples of the reference. **No band moves.** In the model:

- **With any brood of one to four, on home ground and in the Meridian raid**, no perks, they hold too. The usual guns:
  attrition 0.990, kill time 0.975, upgrades 3.74, gunned 0.937; the best: 0.920, 0.954, 3.50 and 0.919. The Wayfarer's:
  0.999, 0.997, 3.93 and 0.906.
- **The tightest is the gunned floor with the best guns and Deep roots**: 0.907 in the raid; with a brood no lower than
  0.905. That is why Deep roots gives 25%: at 30% the raid broke the floor (0.896).
- **Parity** is to the Bloom's Nightjar **as if it never went dark** (×1.035), as the Hegemony's is: ×1.000 to ×1.071. The
  usual guns are inside it with every choice of perks; the best three, which are rare, are up to 5% over.
- **With nothing stolen it breaks the ceiling** from sector 6 (1.04 of it there, 1.33 in sector 12), so a Grafter first
  boarded in mid-run arrives with guns (§7).

**In the sim**, guns that never miss land far more than the model says (as with the pack and the turrets), so their damage
is set low: 1.25 a repeater's bolt, 6.2 a lance's beam, 11.5 a slug, 8 a missile, times Sap.

| Sectors 1 to 12 | Share of the damage the stolen guns do | Sectors won | Wayfarer won |
|---|---|---|---|
| Good hands | 28% (24 to 35% from sector 2 on) | 120 of 120 | 69 of 72 |
| Average hands | 45% | 63 of 72 | 45 of 72 |

**It helps a pilot who aims badly a good deal**, more than the Shepherd's pack (33 to 38% at average hands). The build should
bring that to 40% or less by widening the bolts' spread, not by cutting damage, and measure again.

## 6. Perks

| Rank | a | b |
|---|---|---|
| 1, the tendril | **Long tendril**: tears, and takes from the dying, at 110; −3% stolen gun damage. | **Quick tendril**: tears in half the time, but reaches 70. |
| 2, the meal | **Long meal**: eating lasts 8 s; −5% stolen gun damage (−3% broke a floor: see Built, PR 2). | **Rush**: eating lasts 3 s, and gives back a quarter of your boost. |
| 3, the hull | **Fourth slot**: wears four guns; −20% stolen gun damage. | **Deep roots**: +25% stolen gun damage; −7% to your own gun. |

Edits on a `rack` record (`count`, `damage`, `reach`, `tear`, `feast`, `boost`), as the others are. Eating ran 37% of the
time with Long tendril, 25% with Quick, 42% with Long meal and 20% with Rush, against 31% without. Quick tendril tore a
sixth more guns from living ships. The model does not see that, nor Rush's boost.

## 7. What you see, and carrying it

- **The ship** (`ROLE_RADIUS` [2.8, 3.4]): an old lopsided hull half grown over, its veins teal, with a knot of flesh on
  each shoulder and the spine where guns grow; the fourth is on the tail. How it is drawn: below.
- **The stolen guns** are plainly different: a twin barrel, a long needle, a fat tube, a four-hole box. Each turns to what it
  fires at (`pivots.js`), so you can tell what a Grafter carries by looking.
- **The tendril**: one thin veined cord that lashes out, goes taut and reels the gun in; the gun swells out of the flesh.
  **Sound**: a wet snap as it lands, a creak while it pulls, a soft pulse when it eats.
- **HUD**: three small marks beside the ability slot, one shape a gun, dim when empty, brighter while eating. A new gun
  names itself once, small: `LANCE`. No other words.
- **From sector to sector** *(Owner)*: the guns are in the run's record (`run.js`), carried by `advanceRun` and `foldLeg`
  (so through a planet) and in `BANKED`, so a sector flown again starts with what you brought. They end with the run. A
  run is not kept over a reload, so saves gain only the ship.
- **Changing ship** (only in the Hive-ark's maw): a Grafter you leave keeps its guns for its return this run. One first
  boarded in mid-run is grown a set by the ark: three repeaters, or from sector 7 a repeater, a lance and a cannon (with Fourth slot, one more repeater).

### Its own weapons, its moving parts and its damage *(Owner, 2026-12-23: every ship you fly shows all three)*

- **Drawn with the ship looks kit** (`2026-12-23-ship-looks-design.md`, branch `ship-looks`; look approved): one more
  `draw(k)` beside the other ships', its growth modelled in the kit and not laid on by `overgrow`. Build it after that kit.
- **Its primary and secondaries are seen on it, as growths** *(Ruling)*, declared as that kit's ships do, by the
  `hardpoints` it returns (`guns`, `secondary`, `shield`, `module`), so `gen/hardware.js` fits what is equipped. The
  primary sits in the bow; the first secondary is a pair under the flanks, the second is under the belly. Each keeps its
  item's own shape, set in a collar of flesh. A secondary's doors are lids of flesh; an open empty slot is a closed lid.
- **Stolen guns never hide or pass for them** *(Ruling)*: stolen ones stand only on top (shoulders, spine, tail), yours only
  in the bow and below. Yours are dark, neat and point ahead, the flank pair matched. Stolen ones are single, crooked, in
  the paint of the ship they came from, and turn. No stolen gun may cover a module, or your guns seen from the chase camera.
- **Its own motion: the bow opens** *(Ruling)*. Lids along the bow, round the primary, peel back when an enemy it can tear is in
  reach; the tendril lashes out from between them, and they close on the gun it brings back. So it also tells you when you
  are near enough. Fins, recoil and lids otherwise move as the kit's ships' do, and less with less motion asked for.
- **Its damage** shows as on every ship (`damagelook.js`: smoke from half its hull, fire from a quarter). On it the growth
  also splits and its veins dim, and both mend as the hull does. A stolen gun never looks broken: none is ever lost.
- **Tests**: every primary and secondary shows on it with none, three and four stolen guns, from the chase camera and in the
  dock; no stolen gun's mount overlaps a hardpoint, turned any way; equipping anything leaves its size and hit area alone.

## 8. Cost, and what was not measured

- **Step**: about 1 µs with three guns, 1.1 with four; the Ironclad's turrets take 1.9 to 2.4 in the same copy. **Shots**:
  2.4 bolts a second with the usual guns, as many as a plain Ironclad's; at most 12 (four repeaters, eating), each gone in
  half a second. **Draws**: at most four gun meshes and one tendril; Low drops the cord's sway, not a gun.
- **Not measured**: weak hands with these numbers; how it feels; whether its speed, turn and boost suit it (the model sees
  none of them); in flight, any perk but the tendril's and the meal's, the Meridian raid and home ground (all in the model
  only); the other perks' ceilings with a brood; frame time. Boss turrets: only six fights with a carrier, 1.5 torn in each, 235 s against 249.

## 9. The build: two PRs, full tier, Opus

1. **The ship, the tear and the guns**, after the ship looks kit is merged. New `src/sim/rack.js` (with `batteries.js`'s checks on what may be shot, moved out
   of its closure to share) and `src/render/lash.js` (`tendril` already names creature parts in ship plans);
   `progress.js`, `world.js` (its step, deaths, a disarmed ship's trigger and `ACTS`, a change of ship), `run.js`,
   `landing.js`, `gen/shipplan.js`, `hud.js`, `audio.js`; the model's term, measured by `sideships.mjs sim`.
2. **The perks**, and tearing boss and capital turrets.

**Tests**: every row of §2, reach, time, letting go; the slot rules; a disarmed gunboat, sniper and frigate fire nothing and
still count; guns kept over a warp, a planet and a sector flown again, gone in a new run; the ark's set. **Bands**:
`flownBy('bloom')` puts it into `curve.test.js` and every `broodbands` file by itself; add usual and best guns, and the
Bloom to `BEST_SHIP`, parity held for the usual guns only. **Perf**: four guns and a tendril in the scene. Minor bump.

## Settled with the owner

Taken as recommended when the owner approved the design; any of them is theirs to change.

1. May stolen guns be safe for good, with no heavy hit knocking one off or jamming it? *Yes.*
2. Should a second cannon be eaten for a 5 s burst of fire, and not replace your repeater? *Yes.*
3. Should stolen guns spit your acid, whoever they came from? *Yes.*
4. May it help average pilots a little more than the other side ships do (about 40% of the damage)? *Yes.*
5. Is it called the Grafter, rather than Strangler or Magpie? *Yes.*

## Built

### PR 1: the ship, the tear and the guns (#399)

All of §1 to §5 and §7 but the perks, the tail's fourth place and boss or capital turrets, which are PR 2 and which
nothing in the game names: the dock shows this ship no mastery panel and the run-over screen no mastery for it, though its points are kept.

| Where | What |
|---|---|
| `src/sim/rack.js` | The tendril and the stolen guns: `TENDRIL`, `STOLEN`, `gunOn`, `placeFor`, `grownSet`, `createRack`; `sim.rack` |
| `src/sim/batteries.js` | `mayFire` and `inArc`, shared with the Ironclad's turrets |
| `src/sim/world.js`, `ai.js`, `run.js` | A torn ship's trigger (`disarmed`), deaths, a change of ship, `run.rack` |
| `src/gen/shipkit/grafter.js` | The hull, its lids and wounds, the four stolen guns' models |
| `src/render/lash.js` | The cord, a gun on its way in, the guns it wears |
| `src/ui/deck.js`, `src/audio/weapons.js` | The three marks; the shots, the tear, a gun grown and one eaten |

**The spread, measured** (`sideships.mjs sim`, sectors 4, 8 and 12, 24 flights each; the Wayfarer won 68 of 72 at good
hands and 37 of 72 at average ones):

| Spread | Good hands: share, seconds to clear, won | Average hands: share, seconds to clear, won |
|---|---|---|
| 4° | 24%; 100, 160, 207; 72 | 44%; 175, 365, 608; 62 |
| **6°** | 21%; 112, 169, 187; 72 | **37%** (26, 40, 39); 208, 599, 809; 54 |
| 8° | 21%; 127, 176, 205; 69 | 38%; 419, 559, unfinished; 41 |
| Wayfarer | 105, 172, 238; 68 | 585, 985, unfinished; 37 |

6° is what §5 asked for (40% or less at average hands, damage untouched), and a good pilot clears in the Wayfarer's time.

Weak hands (12 flights each) get about half their damage from the stolen guns (47, 57 and 59%) and still win few sectors: 12 of
36, the Wayfarer 8. **Bosses in sector 8** (8 flights each): a Dreadnought falls in 122 s at good hands (the Wayfarer 134) and
191 s at average ones (229); **a Carrier in 273 s against 525** and 737 s against none in time, as the stolen guns clear its
fighters while yours stays on it. The model does not see that. Before anything is torn off a boss (PR 2), look at the Carrier.

Rulings:

- **The flank pair stands on the wing roots, not under the flanks.** Hung under them, neither pair nor belly showed from the
  chase camera, which §7 also asks for. The belly's sits further aft for the same reason. Every weapon now shows there and in
  the dock, and three stolen guns hide at most a tenth of one (`tests/grafterlook.test.js`).
- **The shoulder guns lean 74° out and never swing far inward**, so that none passes through what the ship carries. Some gun
  bears whichever way an enemy lies, and mostly two of the three do, not always all.
- **A ship that dies near you gives nothing while the tendril is in**: cloaked, landing or arriving.
- **The bounty's ace** gives its cannon only by dying close: its gun is not torn off mid-duel.
- **A torn ship keeps what is not its gun**: a Tether still pulls, an elite still sends its missiles and flak.
- **A new gun's name goes to the comms**, as every message does now; one eaten is only heard. The three marks stand on the
  flight deck's top edge, where the drones' and the broadsides' pips are.
- **"No ship is strictly better than another"** (`tests/ships.test.js`) now skips two ships of different sides: no pilot
  chooses between them, and the Grafter beats the Shepherd on none of the test's eleven numbers.
- **The Bloom's parity** is held to its Nightjar as if it never went dark, as the Hegemony's (§5).

Checked: every band with the usual guns and the best, no brood and any brood; parity ×1.021; fights without a Grafter the
same to the last bit as main (`simtrace`, 95 of 95). Three guns add 1.2 µs to a step. On the GPU, with three guns firing and
the cord out, 5.5 ms a frame on High and 1.1 on Low (the Ironclad's scene 5.1 and 0.9).

Not checked: flown by a person; a brood beside it in the sim; its sounds were measured, not listened to.

### PR 2: the perks, the fourth place, and guns off big ships (#428)

| Where | What |
|---|---|
| `src/sim/progress.js` | The six perks, edits on `shipStats`' `rack`, which now also holds `reach`, `tear`, `feast` and `boost` |
| `src/sim/rack.js` | Reads them; `gunOn` takes a big ship's part that has a gun; a part that goes down with its ship gives none |
| `src/sim/world.js` | `disarm`: a big ship's gun torn off is destroyed by you (`explode` says `torn`) |
| `src/gen/shipplan.js`, `src/gen/shipkit/grafter.js` | The fourth place, on a tail that arches over the stern |
| `src/render/actors.js`, `lash.js` | A torn part breaks off in sparks and scraps; four guns worn |
| `tests/graftergiants.test.js` | Every boss and capital with guns, by its parts as they are listed |

Rulings:

- **What a big ship gives is read off its parts, not off a list of bosses**: any part riding a host whose plan has a gun.
  Today that is `turret` (Carrier 4, Dreadnought 4, Ringfort 8, Maelstrom 6), `broadside` (Dreadnought 4) and `pdturret`.
  A new hull needs no change here, and whatever closes a part to your shots (a shield, a guard, a dark section, the far side
  of the hull) closes it to the tendril.
- **The Bastion's terrace batteries stay.** §2 does not list them, they are a step of the raid (breaking them is what opens
  the next), and they are twice the size of any other gun.
- **A big ship's gun shot off within reach gives its gun too**, as any ship that dies there does. One that goes with its
  ship, or with a piece of it (a Meridian's ring torn loose), gives none: a boss's death would hand you four at once.
- **A torn gun does not blow up.** The blast of a turret 45 away whites out the screen and hid the gun flying to you.
- **The tail is an arch, in the fin's place.** Low on the stern the fourth gun covered the second module, and as a low hump it
  covered your bow gun from the chase camera. With three places the fin is as it was.
- **Long meal costs 5%, not 3%.** With the best guns, Long tendril, Long meal and Fourth slot a Compact raid stood at 0.898 of
  the gunned floor's 0.9, which the design did not measure; now 0.903. Raising Fourth slot's cost instead took an ordinary
  sector over its ceiling (1.002).
- **Mastery already flown counts**: a Grafter past a rank has that rank's first perk at once, as every ship does.
- **The ark grows a Fourth slot Grafter four guns**, the fourth a repeater: with three it would stand 4 to 6% over the
  attrition ceiling until it took one.
- **A stolen gun is never drawn hurt.** The ship's own flesh, plates and weapons blacken with its hull (#427); a stolen gun keeps
  its clean paint, as none is ever lost (§7), so it still tells whose it was (`shiphurt.mjs`, whose Grafter now wears four).
- **A cruiser's guns (#421) do not come up**: a Bloom pilot is never offered the fleet battle cruisers fly in.

Checked: every wave band with the usual and the best guns, no perks and all eight choices (attrition at most 0.997 of its
band), the Compact raid's floor with all eight (0.903 to 0.929); once by hand, every band with every brood in every kind of
sector with all eight, usual and best (4,352 cases, none broken). Fights without a Grafter are the same to the last bit as
main (`simtrace`, 95 of 95). With four guns firing and the cord out a frame takes 5.9 ms on High and 1.1 on Low, as the
Ironclad's scene.

**The Carrier, looked at** (`sideships.mjs sim boss`, sector 8, scripted hands, median seconds, before this PR and with it):

| | Good hands, 16 fights | Average hands, 8 fights | Guns torn off it a fight |
|---|---|---|---|
| Carrier | 304, now 264 (the Wayfarer 479) | 737, now 955 (the Wayfarer mostly unfinished) | 0.6 to 0.8 |
| Dreadnought | 127, now 121 (128) | 191, now 190 (231) | 2 to 3 |

Single fights run from 167 to 637 s, so the Carrier's change is within the noise either way: these pilots rarely come close enough to
tear a Carrier's guns. The Grafter's lead over the Wayfarer there is PR 1's (its guns clear the fighters), and no larger for the tears.
With Long tendril, Long meal and Fourth slot a Carrier took 275 s, with their opposites 266 (8 fights each, 226 with none).

**The share that fires by itself, with the perks** (average hands, ordinary sectors 4, 8 and 12, 8 fights each): 22, 37 and 36% with
none; 32, 40 and 43% with Long tendril, Long meal and Fourth slot; 37, 40 and 57% with their opposites, the last from fights the pilot
could not finish (3 of 8). The owner took about 40% for the ship without perks; no perk made a sector clearly quicker.

Not checked: flown by a person, who may go for the turrets as no scripted hand does; a capital raid in the sim (its bands hold in the
model, which does not count a torn turret); its sounds, not listened to. The strongest rack there can be, four cannons with Long tendril,
Long meal and Fourth slot, puts a Compact raid at 0.896 of the 0.9 floor; it takes four cannons before any other gun, as a cannon never
takes a place while another is worn, so the bands are held with one of each kind and a second cannon.
