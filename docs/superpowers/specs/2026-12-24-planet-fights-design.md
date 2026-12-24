# Planets worth landing on

2026-12-24. Design only: nothing in the game changes with this document. The pictures are real 3D, drawn by the game's own renderer on its own terrain: `docs/mockups/planet-fights/`. Each choice is marked *(Owner)* (said by the owner), *(Proposal)* (mine, open until the owner has seen it) or *(Ruling)* (follows from an earlier decision or from the code).

## What was asked

*(Owner)* "Another thing I want to spec, is the additional planets, more planet details, and minibosses on planets. Right now planets just have ground targets like defenses, and air that has the ships. Can we have some kind of mini bosses? As well as ships unique to when you fly into a planet (not only the ones chasing you down?)"

Offered the ideas below, the owner answered: "Mini bosses are not necessary and ok to hit for extra pay. And drop the transport, we already have it right?" So every mini-boss is optional, and there is no transport: convoys that flee are in the game.

## Questions for the owner

1. **Which walker: A, B or C?** (`walker-shapes.jpg`.) My pick is **C, the siege gun**. Its one big gun tells you by itself what it is about to do: it stops, plants its feet, levels the barrel, then fires.
2. **How often?** I propose about one planet in three from sector 5, and one in two on oceans. That is one or two in a long run, so meeting one stays an event.
3. **How much?** I propose half of what a main boss pays in that sector: 225 credits at sector 5, 400 at sector 8.
4. **On a gas giant, should flying too deep into the cloud hurt you, or just turn you back?** I propose it hurts, after a clear warning. The top layer is free, and hides you; below it hurts.
5. **Do you want the forest world?** I propose yes, last. Trees turned out cheap to draw (see "Frame cost"), so only the look decides.

## How it is today

- A planet sector is flown straight down one time in four; otherwise one to three space waves come first. Then the surface, then, if there is a boss, the climb to orbit where it waits. With no boss, a gate opens on the surface when the last target falls.
- **Targets** are 4 to 6 of a generator, a flak gun, a hive, a missile battery (from sector 3) and a beam tower (from 6), 6 to 10 in a city. Optional defences guard them.
- **Fliers** are the same raiders and creatures space has at that sector, less the ones that make no sense there (`surfaceMix`; no creatures in a city, the Bloom's own over its planets). `directSurface` sends a group every 6 to 10 seconds, sooner while a radar stands, until the targets are down. At most eight enemies fly at once (a few more in a squadron, border or Bloom sector). Nothing in the air belongs to the planet.
- Each biome has one landmark and most have one hazard. A third of the surfaces from sector 5 have a convoy; oceans never do.
- A gas giant can be seen from space but not landed on.

## 1. Mini-bosses

### Rules they all share

- **Never needed.** *(Owner)* It is not an objective. The sector clears, the gate opens and the climb to orbit works whether it stands or not.
- **There from the start**, 600 to 1200 from where you arrive, big enough to be seen through the haze (which ends at 1600). *(Offered to the owner, who did not object.)* One line in the comms after you arrive, plain: "Siege walker on the ground here. Not our target. There's pay in it if you want it." No mark on the screen's edge, no new button, no bar until you hit it. *(Proposal)*
- **It leaves you alone until you choose.** *(Proposal)* It works at its own war, shelling something beyond the horizon. It turns on you when you hit it, or come within 250 of its middle. Fly 900 away for 10 seconds and it goes back to its work, its damage kept. A pilot who clears the targets and leaves never exchanges a shot with it. The whole of its path is at least 450 from every required target, so clearing those never wakes it. It goes on living after the gate opens; you may still turn back for it.
- **It has a machine's order: break the outside, then hit the core.** *(Proposal)* The walker has six knees and the fortress six lift engines; any three gone and the core opens. Until then nothing harms the core, and the target bracket goes to the lamp-lit part you are nearest to aiming at. Aim at the core itself and the bracket is the dashed one, with the word `SEALED`. That is a new rule for the picker: today it closes a target only for a shield, a door, a jam or a dome, and says `SEALED` only for a boss between phases. The warship is the exception: its core opens by itself, on a rhythm.
- **Length:** 30 to 45 seconds of fighting for an average kit, about a minute with the flying round it. *(A minute was offered to the owner, who did not object; the numbers are proposals.)* The outer parts have 160 hull each and the core 720, so 1200 to get through (three parts and the core), against a carrier's 1530. Hulls and damage grow by sector as every enemy's do. At sector 5 that is 1776: at half of a level-3 pulse gun's hits, about 27 seconds of shooting. Step 2 flies it with scripted hands and sets the numbers from that.
- **Your wingmen leave it alone.** *(Proposal)* They already leave anything marked as a ground target. All three mini-bosses and their parts carry that mark, the fortress too though it hangs in the air. So the choice stays yours, and so does the pay. The mark also makes your flares pass it by, draws it as a ground square on the radar and lets a radar dish steady its guns, as for any ground gun; all three are wanted.
- **Its colours are its side's**: the Hegemony's iron and red, the Compact's pale stone and blue, a rogue's soot and hazard yellow. Its parts come from the kit the redrawn ships use. *(Ruling)*

**How often** *(Proposal)*: from sector 5, half of the surfaces that have no convoy, so about one in three, and one in two on oceans. Never with a convoy: one side choice a planet is enough. It is drawn after everything else, so nothing else about a planet changes.

**Pay** *(Proposal)*: half of `objectivePay`, the middle of what bosses pay in that sector. The first three parts pay 40% between them (on the warship its two gun houses, 20% each), the core the rest. Parts still standing when the core goes are paid with it, so the sum is always the table's. The combo does not multiply it, as with bosses.

| Sector | Main boss, middle | The planet's targets and their bonus | Clearing the sector | A mini-boss |
|---|---|---|---|---|
| 5 | 450 | 343 | 250 | **225** |
| 8 | 800 | 491 | 400 | **400** |
| 12 | 1267 | 651 | 600 | **634** |

A run of 15 sectors meets about four planets, so one or two mini-bosses. One at sector 8 is worth about half an upgrade. The core also drops one hull patch, so taking the fight does not leave you ruined for a boss in orbit.

**A main boss later in the same sector** is untouched: same boss, same hull, no weaker for the mini-boss's fall. *(Proposal)*

**If you fly for the Bloom** *(Proposal)*: on planets the Bloom does not hold you meet them like anybody else. On your own ground there are none: the landing force is that fight, and it has been measured as it is. A Bloom-held planet has none either; the beast below is meant for those.

### The walker (rocky, desert, ice, and the forest once there is one)

`walker-shapes.jpg`, `walker-grounds.jpg`, `walker-fight.jpg`.

- **A, the keep.** A tower on five thick legs, guns all round, its core under a crown of plates. The most like a building; it has no moment when it is plainly about to fire.
- **B, the gantry.** A long low bridge between two pairs of legs, guns slung below. You can fly under it. The least like a gun, and the hardest to read from the front.
- **C, the siege gun (my pick).** One gun as long as the whole machine, slung low in a yoke open at the front, and six tall legs arching over it to hold it up. There is no hull and no deck: it is a gun being carried. The knees stand higher than the gun, each with a lit lamp, so you can hit them from the air. About 130 high at the knees, some twenty times your ship.

None is meant to be a film's walker: no animal with a head, no box on two legs, no pod on three. Readers who were not told what they were looking at checked that. They said the first C, a long hull with legs in two rows and the gun on its back, was strongly like one (4 of 5), so it was drawn again from nothing. The new C reminds them a little of a film's spider droid (3 of 5), A of nothing much (1), B faintly of the known family (2).

| What it does | How you see it coming | What you do |
|---|---|---|
| **The great gun**, every 9 seconds: one shell, 45 damage, speed 420, range 900; it bursts 18 wide | It stops and plants all six feet with a thud (1 s), the barrel levels at you (1 s), rows of lamps along it light one after another (1.6 s), a thin red line shows its aim and stops following for the last 0.4 s | Cross its line late, put a hill between you, or be close: it cannot aim down past its own feet |
| **Two turrets on the yoke**, within 450: a burst of four ordinary bolts every 3 seconds, 6 damage each | Their lamps, half a second; red bolts | Keep moving. One stands on each side of the gun, so from either side only one reaches you |
| **Its fall** | Three knees gone: it leans, groans and drops over 1.5 s | Do not be under it |

On its knees it cannot use the great gun. The house on the back of the yoke falls open in two halves and the core stands bare in a cage, best hit from behind and above. The turrets still fire.

**How it moves.** *(Proposal)* When the planet loads, a path 500 to 900 long is found for it over ground gentler than about 20 degrees, clear of water, sites, roads, landmarks and buildings. With no such path, that planet has no walker. It walks this beat to and fro at 9 a second, stately, stopping to fire. Each foot is placed on the real ground and stays there until its next step (on ice, never into a crack); the yoke rides level between them. So it cannot walk through a hill. Its legs, yoke and gun are solid: you can fly between the legs, and you can crash into them. Enemy pilots steer round it as round a landmark.

**Left alone**, it walks its beat and fires over the horizon every 20 seconds or so.

### The diving warship (ocean)

`diving-warship.jpg`. About 235 long, low, with a tower and two twin gun houses. Between them, under two long lids, are its vents: it cannot fire for long without cooling. Those are its core.

- **Under water** (12 s) nothing you fire reaches it. You see its dark shape through the water, and its masts draw a white wake. Its bracket is dashed, with one new word: `UNDER WATER`.
- **It comes up** with 2.5 seconds of white water first, in the place where it will rise.
- **Then its gun houses fire** (6 s): each swings round, lamps lit for 1.2 seconds, and sends a volley of four shells, 12 damage each, twice.
- **Then the lids open** (8 s) and the vents glow: hit them. Its guns fire one volley meanwhile. The lids close, and it dives.
- So a round is about 28 seconds, 8 of them open. Good shooting takes 720 in two rounds, ordinary shooting in three, so the fight is one to one and a half minutes: the longest of the three, most of it waiting. Shooting out the gun houses (160 each) makes it safer.
- It sails a closed loop found at load, over water deep enough to hide it and 100 or more from any island. The nearest point of the loop is 600 to 1200 from where you arrive. No such loop, no warship.
- **Left alone**, it comes up, shells the horizon, and dives again. It counts as woken only by a hit, or by you within 250 while it is up.
- In the comms: "Warship out there, one of the diving kind. Leave it or sink it, it pays."

### The sky fortress (city, lava, and the gas giant)

`sky-fortress.jpg`. About 240 long, a flat hull held up by six lift engines close along its sides, a launching mouth in its bow. It hangs above the tallest towers.

- **It launches fighters** once you have woken it: two at a time, four at most, drawn as today's darts and strafers are. While it does, no other groups come, so the sky is never fuller. They count toward the same limit. With the targets down it may still launch, but only while you fight it.
- **Flak from its sides**, the guns and warnings the ground has now.
- **A beam straight down**: a violet line for 1.6 s, then the beam, 34 damage, the beam tower's. It keeps you from parking under it.
- **Three engines gone**, it lists, sinks 90 and stops launching. Its loop is chosen so that even then it clears everything below by 40. Where no loop keeps 450 from every target, as in a crowded city, there is no fortress. The plates under its keel fall open and the core hangs bare below, so you hit it from underneath, between beams.
- It drifts on a slow loop at 6 a second, above everything solid. When it dies it breaks up in the air; the pieces burn out before the ground, as space wreckage does.
- **Left alone**, it drifts, and launches nothing.
- In the comms: "Sky fortress up there. Not our job today. Good pay if you want it."

### Later: the great beast

Alien worlds should have an animal rather than a machine: something as large as the walker, grazing across the living ground, harmless until hurt, that a Bloom pilot could call kin. It needs its own body, its own way of moving and probably its own reward, and "nothing alive in a city" and the Bloom's own side both bear on it. So it is its own design, after these three.

## 2. Ships found only over planets

`planet-ships.jpg`, `airfield.jpg`. They **replace** part of what comes today, never add to it. *(Ruling: no difficulty band moves.)* "Skimmer" is already the Bloom's fighter and "gunboat" and "Gunship" are taken, hence the names.

| | The grazer | The warden | The airfield |
|---|---|---|---|
| Job | A fast pair that hugs the ground and uses the hills | Guards one site: sits behind a ridge, rises as you come within 500 | Sends up fighters until it is destroyed |
| Takes the place of | Half the strafers on a surface | The gunboats on a surface from sector 5 (their share goes to the ordinary fighters) | One generator among the required targets |
| How many | Always a pair, and a pair counts as two groups: the next group waits twice as long. So never more ships than today | One, on six planets in ten; that is how many gunboats a surface sees today, about | One, on half the planets where one fits |
| From sector | 3 | 5 | 4 |
| Hull and shield | 40 and 20, a strafer's | 120 and 40, against a gunboat's 140 and 60, because of its plough | 320, a generator without its shield |
| Speed | 95, never higher than 60 up | 50, never more than 260 from its site | |
| Pays | 150, a strafer's | 300, a gunboat's | 300, a generator's |
| Attack | Pops up, nose lamps lit for 0.6 seconds, one strafer's burst, drops again; 3 to 5 seconds between | A gunboat's bursts and damage, lamps half a second before each | None of its own |
| Answer | Hit it from above; its dust wake gives it away | Its plough stops shots from the 90 degrees ahead: go over or round, at its two fans | Hit it first for a quiet sky, or last |
| Where | Everywhere but cities, over woods 24 up | Every biome | Rocky, desert, ice; on the gas giant a floating one |

- **The airfield is the choice.** While it stands, the darts, strafers and grazers come from its strip, and groups of every kind come a third more often than today. Once it is gone they all come from the haze, a third less often. Taken halfway through, the sum is today's. With an airfield no group comes sooner than 4 seconds after the last. Where no flat place fits its strip (170 by 60), the target stays a generator.
- Grazers and wardens count toward the most that may fly. Your wingmen hunt both.
- A grazer turns for the nearest rise when you get behind it, and keeps the hill between you. It flies by looking 2 seconds ahead along the ground, and must never hit a hill. That is the part to prove first.
- The airfield's fighters are the game's darts and strafers in whatever look they have by then. The plain wedge in the pictures stands in for them.
- If the pieces rule of the enemy looks design is agreed, the warden joins it: a fan shot off halves how fast it turns, as a lost engine does there.
- The swap happens where a surface's fliers are planned, not in `surfaceMix`, which a Bloom pilot's own ground and its difficulty bands also read.
- A Bloom-held planet keeps its own fliers. A Bloom pilot's own ground keeps the landing force's.

## 3. New worlds

### The gas giant

`new-worlds.jpg`, the first two pictures. Cream and umber, one pale sun, one moon; no other colour.

- **What stands for the ground:** three or four floating works, 500 to 900 apart, each a deck slung under gas cells with a pipe down into the cloud. They carry the same 4 to 6 targets and their guards. They are solid.
- **What the floor is:** the sea of cloud, measured from one fixed level whatever its billows show. The first 60 below it is free and hides you: guns and missiles lose you, you see about 120 ahead, and your shield does not come back while you are in it, so hiding gains nothing for long. Deeper, the alarm sounds and the comms say "Too deep. Climb."; two seconds later the pressure takes 4 hull a second, and 12 below 160. At 220 the ship is turned up by itself. Nothing of theirs goes in. *(Proposal, question 4.)* The billows are drawn, never solid.
- **What the rest of the game takes for ground** is that level, flat: enemies steer above it, things spawn over it, wrecks and missiles end in it. Your ship and your shots pass through it, which is a new case for the ground check. You arrive 250 above it, and leave as from any planet: up past the ceiling to a boss, or through the gate. No points for low flight here.
- **Its hazard:** lightning. The cloud glows from inside at one spot for 1.8 seconds, then a bolt stands there, 45 wide, for 25 damage to anything in it, enemies too. Fly out of the glow. Never at the works, whose masts take it.
- No walkers, grazers, convoys, hives or creatures. The sky fortress suits it best.
- **How it arrives:** a planet's type is drawn as now. Then, if it is one of the five wild kinds (never a city, never an alien world, so never a Bloom pilot's own ground), one more draw turns one in eight into a gas giant from sector 5, and one in eight into a forest from sector 3, in space and below alike. That draw comes after all the others, so the other planets of a run stay as they are. It replaces the note in the descent design that a gas giant cannot be landed on.

### The forest

`new-worlds.jpg`, the third picture. Rocky terrain with lower peaks and green valley floors, thick with firs; sites and guns stand in clearings.

**How it stays cheap:** all the trees are one draw of one 42-triangle fir, about 6500 of them, within 1150 of the middle. No trunk, no shadow of their own, no collision: you brush through the crowns and needles fly. It measured no slower than the same ground bare: the trees hide ground that costs more to draw. Its hazard is low mist in the valleys at first; a burning wood is tempting and left out, for smoke is the dear part.

Its sites, guards, convoys and creatures are rocky's. Trees stand clear of sites, roads and landmarks. Shots and sight pass through crowns, so a gun never hides unfairly. The walker can walk here, over the trees. Beyond 1150 the wood would stop in the haze, while sites may stand out to 1450. So the wood thins outward from 1000 to 1600, with the same number of trees; that was not drawn or measured. How it is met is written under the gas giant.

## 4. More on today's seven planets

`clouds-sea-sand.jpg`, `clouds-rock-lava.jpg`, `landmarks.jpg`.

**Clouds.** Today's 120 round blobs go. In their place: 14 to 46 lit clouds with flat bases and torn tops, and thin high cloud across the whole sky, worked out once when the planet loads. Heaps over the sea, long banks over rock and ice, thin streaks over sand, low red-lit smoke over lava, dark cover over a city. An alien world gets thin veils in its own colours (not drawn yet). On Low, half the clouds.

**Landmarks: two more each**, so each planet draws one of three. Today's are built of bars, orbs and wrecks, each with a solid shape to match. The new ones are drawn with the ship kit and need solids of their own, laid along them by hand. The dead walker is dark, unlit and half under the sand, and never stands on a planet with a live one.

| Planet | Today | New |
|---|---|---|
| Rocky | The wreck | A listening dish cut into a hillside; a giant digging wheel, stopped |
| Ice | The rib cage | A ship frozen in to its deck; a drill tower on stilts |
| Desert | The obelisks | **The fallen ring** (drawn); **the dead walker**, a rogue's, half buried (drawn) |
| Lava | The rig | Foundry towers with a chain bridge; a dam holding back the lava |
| Ocean | The platform | **The broken warship** (drawn); **the needles**, rock stacks with a mast on top (drawn) |
| City | The arcology | A great open bowl with lit tiers; a split tower |
| Alien | The swallowed wreck | An empty shell as big as a hill; a stalk hung with bells |

**Signs of war**, on every planet with a target, always beyond the edge of the ground you can fly over, so nothing there is ever mistaken for a target: two or three smoke columns, flashes under the haze, now and then a line of tracer going up. Nothing else in a city, where the lights are busy enough.

## 5. Frame cost

Measured on an M2 Pro at 1728 by 1000 and double density, High quality, by drawing each view with and without the thing, four times over. **Other builds were running, so the whole-frame figures are too high (10 to 15 ms) and are not a check of the 12 ms limit; only the differences are worth reading, and those to a few tenths.** `npm run gpuframe` and `npm run heat` on the real game are each step's own check.

| | Milliseconds more a frame | Triangles | Draws |
|---|---|---|---|
| Walker, standing | up to 0.2 | 21,100 | 24 |
| Walker on its knees, with smoke | 0.3 | | |
| Diving warship | none seen | 4,800 | 9 |
| Sky fortress | 0.2 to 0.3 | 18,600 | 22 |
| A pair of grazers | 0 to 0.4 | 6,500 | 4 |
| Warden | none seen | 4,700 | 2 |
| Airfield | none seen | 9,200 | 13 |
| A landmark (the ring) | 0.1 to 0.4 | | |
| New clouds in place of today's | 0 to 0.3 | | |
| Signs of war | up to 0.2 | | |
| Gas giant, against the ocean | 3 fewer | | |
| Forest, against the same ground bare | 0.3 fewer | 272,000 | 1 |

One reading in about ten stood a millisecond or more off the others, either way (the clouds over the ocean once read 1.0 more, the warden once 1.5, the forest once 2.2 fewer); I put those down to the other builds, and step 7 must settle the clouds on a quiet machine.

The first high clouds were worked out for every pixel of every frame and cost up to 1.0 ms. Drawn once onto a picture and only looked up after, they cost 0 to 0.3. The game must do it that way.

Not measured: Low quality, heat, loading time, and the simulation's own cost of a walker's feet (six ground lookups a step).

## 6. Difficulty

- The difficulty bands, the limits the owner set on how hard each sector may be, cover space sectors and a Bloom pilot's own ground. **No band covers an ordinary surface**, so nothing in the tests would notice a planet growing harder. That is a gap today, and this work would lean on it. So step 3 first writes a small tool that flies whole surfaces with scripted hands (average and good; seven planets; sectors 5, 8 and 12) and records time, damage taken and deaths. The planet ships must keep each median within 10% of what it reads before them.
- A Bloom pilot's own ground does not change, so its bands must not move at all.
- The model needs no change for mini-bosses: they are optional, and no band counts them. Their pay is the one effect: at most half an upgrade each, one or two a run. Step 2 runs the bands with that money added for a pilot who takes every one, and the share comes down if a band moves.

## 7. Tests

- Over many seeds: how often mini-bosses come; never with a convoy, never on a Bloom pilot's own ground or a Bloom-held planet; no earlier draw of any run changes.
- The sector clears and the gate opens with the mini-boss untouched. It never fires on a pilot who neither hits it nor comes close. Clearing every target never wakes it.
- The walker's feet are on the ground within 0.5 at every step over 200 planets; its yoke and gun never touch terrain, building or landmark. The warship never touches the bottom or an island. The fortress never touches a tower.
- Every attack that harms has its warning, at its full length, before it.
- Core sealed until the third part, then open; pay is exactly the table's however many parts are left, no combo; one hull patch. Wingmen never fire on it.
- `surfaceMix` is unchanged; grazers, wardens and an airfield's groups come as often as section 2 says; no creature comes to a city.
- A grazer never touches the ground over 200 planets.
- The airfield: groups from its strip while it stands; the gap's floor holds.
- Gas giant: a 2-second dip costs nothing; each depth hurts as written; the ship is turned back at 220; no bolt strikes a work.
- The scripted hands, with an average kit, kill the walker and the fortress in 30 to 60 seconds and the warship in 60 to 90.

## 8. Build plan

Each step is a small PR worth having alone. In the order the owner was told: walker, planet ships, detail, new planets. Those marked **W** edit `world.js`, so no two of them are built at once. Each mini-boss lives in a file of its own; `world.js` only creates, steps and pays it.

1. **W. The walker walks**: when it comes, its path, its feet, its solids, drawn as chosen. It fights nobody yet: a sight on the horizon.
2. **W. The walker fights**: attacks, parts, core, pay, comms line, sounds, its page in the field guide.
3. **The surface tool** (section 6), and today's figures.
4. **W. The grazer**, sim and look.
5. **W. The warden**, sim and look.
6. **W. The airfield**, sim and look.
7. **New clouds.** Can be built at any time, beside anything.
8. **Signs of war.** The same.
9. **Landmarks**, two or three planets a PR.
10. **W. The diving warship.**
11. **W. The sky fortress.**
12. **The gas giant's look**, as a debug planet.
13. **W. The gas giant's rules**: works, cloud floor, lightning, and its place in a run.
14. **The forest**: terrain, trees, its place in a run. Probably a few lines of `world.js`.

Version: a minor bump when the first step ships.

## Not settled by this

Anything a person has flown; every damage and hull number above, until step 2's and steps 4 to 6's hands have flown them; how the walker sounds; how it reads on a 2K monitor.
