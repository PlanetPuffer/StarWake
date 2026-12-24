# The Ghost: a stealth warship you follow by its engine trail

Designed 2026-12-24. Design only: nothing in the game changes in this PR. Its twin is `2026-12-24-arsenal-boss-design.md`, which also
settles how often every boss comes up (its §10). Builds on `2026-12-21-boss-presence-design.md`, `2026-12-08-boss-offence-design.md`,
`2026-12-22-honest-targeting-design.md`, `2026-12-23-enemy-looks-design.md` (the ship kit) and the veilwing's veil, the game's one
fading enemy today. Pictures and film: `docs/mockups/arsenal-ghost/`.

Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway build in the real sim or renderer, not kept; what it left out is listed in §10. Damage and hull are at sector 1 and grow with the sector,
as every boss's do.

*(Owner, 2026-12-24)* Offered "a stealth warship. It fades out, moves and strikes from a new angle. You follow its engine trail and hit
it hard when it appears": **"I like the Arsenal and the Ghost."**

# Decided (2026-12-24)

- **Shape B**, and six seconds of dark at the longest: *(Owner)* "I've agreed with all the rest of your designs".
- *(Owner)* **"Make the trail dimmer for the ghost."** The three lines are half as bright, and fade in 4 s, not 7. Only the
  bright ends at the engines keep enough light to be followed under the dimmest star: the promise of §3 (it never stops and never lies) stands.
  The owner flies build 2 to judge it.
- *(Owner)* **"The attacks it has seems rather weak, anything we can do to cover for it?"** Four additions were put to the owner, who
  answered: *(Owner)* "Ghost: 4 torpedoes. 12 shells good. No sweeping beams we've seen too many of that. And deck turrets yes." So:
  - **The ambush**: as it strikes, the whole flank fires at once, a wall of twelve shells with one gap in it, where it fired three. Then its volleys.
  - **Four torpedoes at each fade**, not two, from two sides.
  - **Deck turrets**, two, that fire whenever it is seen, so a pass is never quiet after the ambush.
  - **No sweeping beam**, here or in another new boss: the spine gun keeps its single shot down its line.
  - The rule stands: nothing fires from the dark, and every attack has its warning. The bands of §9 set the numbers.

# For the owner

1. **Which shape, A or B?** *My pick: B, three slim hulls joined by swept decks.* Nothing else in the game has that outline, and its three
   engine lines in the dark can only be the Ghost's. A is a single-hulled stealth destroyer: handsome, but nearer to other ships.
2. **Is six seconds of dark at the longest right?** *My pick: yes*: six at first, five, then three. Your shots cut it short.
3. **Fight length and how often bosses come up** are asked once for both ships, in the Arsenal's spec.

# 1. What it is

| | |
|---|---|
| Size | 225 long, 114 wide, 47 tall: nearly twice today's Dreadnought, a little shorter than the Arsenal and far slimmer |
| Shape *(Proposal)* | A long knife of a centre hull, two shorter hulls on swept decks, a low leaning bridge. Flat faces, no clutter: a ship built not to be seen |
| Hidden in it | Four veil masts that fold flat into the hull, a port of three guns in each side behind a sliding shutter, one long gun down its spine that fires out of a slot in the prow |
| Who flies it *(Proposal)* | Rogues, in one paint everywhere: slate, in plates of slightly different greys. No flag, no name on it |
| Lights | Three small lamps a side, the engines, the gun ports when open. Nothing else |
| First sector | 5, at the usual odds of a boss |

**Dark, but never lost** *(Ruling)*: half of its pixels are over lightness 35 (of 100) under two of the game's skies and over 27 under
the dimmest star, and one in twenty is near black. The rule for the Ringfort and the Ironmaw is 43, measured in a brighter test light;
the build measures all three in one light and lifts the Ghost to match.

Pictures: `ghost-b-front.jpg`, `-side`, `-behind`, the same for `ghost-a`, and `sizes.jpg`.

# 2. The fight

It goes round a loop: **seen, fading, dark, striking.**

| Stage | How long | What it does | What you do |
|---|---|---|---|
| **Seen** | 8 s (7, then 6) | Flies past you side-on. Its flank guns fire as it appears, then fall silent; its spine gun fires throughout | Shoot it. For the first 4 s it is **soft**: heavy fire wears it down about twice as fast |
| **Fading** | 1 s | Four masts stand up and the veil runs down it from bow to stern, plate by plate. It drops two slow torpedoes | Shoot a mast: they are up only now, in the dark, and for 4 s after |
| **Dark** | at most 6 s (5, then 3) | Curves round you to a new side | Follow the trail and fire ahead of its bright end. Deal with the torpedoes |
| **Striking** | 1.2 s of warning, then guns | Ports glow on the side it is about to fire from, a rising hum, the veil draws off bow first | Turn to the glow, get off its flank, and hit it: it is soft again |

**Three phases, each a different fight:**

| Hull left | New | What it changes for you |
|---|---|---|
| **1. Hunting**, 100 to 60% | The loop above; it comes round 100 to 140 degrees each time | You learn to read the trail |
| **2. Mined wake**, 60 to 30% | It lays mines along its trail while dark, and stays dark 5 s at most | Follow from beside the trail, not in it; shoot the mines from range |
| **3. Cloak failing**, 30% to the end | The veil flickers and holds 3 s at most. It stops passing and comes straight at you, all guns, breaking off at 200 | Hardly any hiding left on either side: finish it |

The bar names the change: `SOWING MINES`, `CLOAK FAILING`. The comms carry the rest, few words each: "It's gone dark. Follow the trail." the first time;
then only where it strikes from: "High left!"

- **It fades as each phase ends** *(Ruling)*. A boss's hull is sealed for 5 s there today, when shots do nothing. Going dark fills that time
  with a chase, so while a mast stands even the strongest ship sees it fade twice.
- **With all four masts gone it cannot fade at all** *(Ruling)*: your reward. It stays seen, passing and firing each time it would have
  struck, lays its mines in its wake as it flies, and seals at a phase mark as any boss does.
- **It first fades about 3.5 s after it arrives**: long enough to see what it is.

# 3. The dark, second by second

The rule *(Ruling)*: **there is always something to shoot and somewhere to be, and the dark is never longer than 6 s at a stretch nor
two-fifths of the fight.** Something to shoot: the ship itself, at the head of its trail. Somewhere to be: off the flank it is bringing
round to you, off the mines, and clear of the torpedoes.

| Second | On screen | You can |
|---|---|---|
| 0 to 1 | Masts up, veil running down it, two torpedoes falling away | Break a mast. Each one gone takes a second off every dark to come |
| 1 to 2 | The hull is a faint outline. Three thin ember lines run on from where it was | Turn after them. The torpedoes come at you: shoot them as you do any missile, by eye |
| 2 to 4 | The lines curve round you, bright where the engines are now, fading over 7 s | Fire a little ahead of the bright ends. A hit sparks and shows the plate it struck |
| 4 to 6 | The same, closing on its new side; in phase 2, mines behind it | Keep hitting it, or get off its new flank early |
| The last 1.2 | Ports glow, hum rises, comms call the side | Turn in and be ready |

**Shots work in the dark.** They do six-tenths of their damage *(Ruling)*, and:

- **Flush it out**: once you have hit it for 6% of its hull in one dark (and at least 2 s in), the veil breaks. It appears stunned for 2 s, soft,
  its guns shut, and stays seen 2 s longer. The 6% counts what your shots would
  do to a bare hull, before armour, hardening or a seal takes its share, so it works at a phase mark too.
- **The masts**: 120 hull each. A mast gone leaves a strip of hull always in plain sight. All four gone, it cannot go dark again.
- **An EMP** breaks the veil at once, as it does a veilwing's.
- **Close to it** (90 or less) its outline brightens, so nobody flies into it blind.

A weak ship that never flushes it still gets its strikes, its masts and its torpedoes; measured, the dark was 37% of a stock ship's
fight at most and 32% of an upgraded one's.

**The trail is the promise.** It never stops, never lies and shows against every sky: hot straw at the engines, dull ember behind. It is the
one thing about the ship that is never hidden, and the picture to judge is `ghost-dark.jpg`.

# 4. Its parts

| Part | How many | Hull each | What changes when it goes |
|---|---|---|---|
| Veil mast | 4 | 120, only while up | One second less dark each time, a strip of hull left showing, 3% off the hull |
| Gun port | 2 | 170 | That flank has no volley |
| Spine gun | 1 | 140 | No more long shot |

The hull is armoured (40% gets through) while a mast stands, as every boss's while a guard does. Masts can only be hit while they are up, so the
armour lasts at least a fade or two: that is meant. A shut port is hull. Broken parts stay broken and burning
(`ghost-hit.jpg`).

# 5. Every attack

| Attack | How often | Damage | You see it coming by | The answer, with any ship |
|---|---|---|---|---|
| Flank volley, 3 shells at a time | 3 volleys as it strikes, half a second apart (4 in phase 3), then none till the next strike | 15 a shell | ports lit for 1.2 s, the hum, the side called | The shells are slow (260) and led: change direction as they leave, or get off its flank |
| Spine gun, one long shot | every 7 s (6, then 5) | 36 | the prow slot glows and a violet line follows you for 1 s, holds still for 0.4 s, then a shell comes down it at 700 | Be off the line once it holds still |
| Two torpedoes | at every fade | 28 | they drop, light up a second later, and come at 70 | Shoot them (one hit), a flare, or boost across |
| Mines in its wake, from phase 2 | one every 0.6 s of dark | 18 a blast | red lamps in a row down the trail | Fly beside the trail; shoot them |
| The run, phase 3 | after each short dark | its guns only | it turns its nose to you, engines flare | Cross its bow and hit it as it breaks off |

- **It never shoots from the dark.** Every gun waits for the 1.2 s of warning *(Ruling)*. Only what it dropped beforehand can hurt you there.
- It never appears closer than 250, nor behind you without the call and a mark at the screen's edge on that side.
- Violet aims a line, orange is a missile or a mine, as everywhere.
- **No spot is safe for long**: it chooses the side it comes from, and in phase 3 it comes to you. Nothing asks you to hide.

# 6. How it moves and how it dies

- **A warship, not a fighter**: 60 a second when seen, about 110 in the dark, and slow turns, heeling over into them. In phase 3 it
  runs at 80. Today's Carrier passes at 40.
- **It never rams.**
- **Its end**: the veil fails for good, stutters on and off down the hull twice; one side hull tears loose; the engines burn out one
  line at a time; it breaks across the bridge and goes dark, this time with no trail. About 4 s, to be seen only: the sector clears at once, as today.

# 7. Targeting

| | Seen | Fading, 1 s | Dark | Striking |
|---|---|---|---|---|
| Bracket | as any boss | masts too | **none on it**, and none on anything it dropped | back at once, on what you point at |
| Missiles you have in the air | home | home | lose it and fly straight on, as with any hidden enemy | a new lock may start |
| Missiles loosed unguided | hit | hit | hit | hit |
| Turrets, drones and wingmen | fire on it | fire on it | hold their fire till it shows | fire on it |
| Radar | its mark | its mark | the trail, drawn as three fading lines | its mark |
| Its bar | whole | whole | stays, name dimmed | whole |

- **Aim is never taken from you**: the bracket goes, your guns do not swing, and nothing is thrown off.
- A lock you were holding is lost, as on any hidden enemy today. The full second of fading is there so you can let the missile go first.

# 8. Sounds, in words

| Moment | Sound |
|---|---|
| It fades | Four latches, a rising electric breath, then its engine drops to a hush |
| Dark | The hush, placed where it is: a low double thrum you can follow by ear. The music thins |
| About to strike | One rising hum over 1.2 s from its side, shutters sliding |
| Volley | Three heavy flat reports |
| Spine gun | A tightening whine, half a second of nothing, a crack |
| Flushed out | Glass and static, the engine coughing back |
| A mast breaks | A snapped cable, a falling whistle |
| Its end | The hum trying and failing twice, tearing metal, silence |

# 9. Pay, length, difficulty, cost

**Pay**: weight **9/14** on the ladder, between the Maelstrom and the Ovarch. Sector 8: 829 credits.

**Length**, measured with the ten fully upgraded loadouts, three tries each, the band being 30 to 60. One of
the ten is a ship at half its upgrades: 36 to 39 s. The game's own test looks at sectors 1, 4, 8 and 12, so its first for the Ghost is 8.

| Sector | Ten upgraded loadouts | A stock ship (limit 150) | Fades |
|---|---|---|---|
| 5, where it is first met | 32 to 43 s | 85 s | 1 to 5, stock 7 |
| 8 | 31 to 45 s | 96 s | 1 to 5, stock 8 |
| 12 | 32 to 47 s | 106 s | 1 to 5, stock 9 |

Hull 1,400, shield 150, `knee` 0.016 (how fast heavy fire can wear it down), doubled while soft. 31 is too near the floor: the build aims for 33 or more. The pilot in the dark
aimed about 26 units wide of the engines and a quarter second late, as someone reading a trail would.

**How hard.** With most of its weapons but not its mines or locked line, a pilot who never dodges lost 90 to 500 hull at sector 8; today's Carrier takes about
450, and that pilot lost none of thirty fights. **It is not deadly enough yet**, so the build raises it with the mines and the run, to
the bands of the Carrier's fight test, as the Arsenal's (§9 there).

**The difficulty model**: `bossSoak` counts its parts, hull and seals already. New terms: the share of the fight it is dark (damage at six-tenths), and `knee`
doubled for 4 s a loop. The model gives 81 s for a stock ship at sector 8 where the fight took 96.

**Frame cost**, measured at 1728 by 1000 and ratio 2 on High, budget 12 ms, the best of six rounds:

| Scene | Time | Draws |
|---|---|---|
| Empty sector | 7.4 ms | 22 |
| Today's Dreadnought | 7.9 ms | 77 |
| The Ghost, seen | 7.9 ms | 24 |
| Veiled | 7.8 ms | 25 |

- The hull is 5,500 triangles in one draw. Veiled, it is drawn once more, depth only, so its far side never shows through; the three trail lines are one draw.
- **No screen effect** *(Ruling)*: no bending of the picture behind it, which would cost a pass of the whole screen. The veil is plates thinning out, edges last.
- **The step**: 0.020 ms, under the Carrier's 0.027 in the same run.

# 10. What was not flown

The prototype flew the loop, the caps, the masts, the flush, the soft spell, volleys, a spine shot without its line, the torpedoes and the pilot
who aims by the trail. **Not flown**: the mines, the locked line, the head-on run, the stun, the spine gun as a part. No person has played it, and whether the
trail is easy to follow in a real fight is the first thing to try.

# 11. Tests

- `bosstime`: in its table at 8 and 12, inside the band.
- **The dark**: over six seeds, a stock and an upgraded ship: never over 6, 5 and 3 s by phase, never over 40% of a fight.
- In every second of the dark a shot at the head of the trail lands and sparks.
- No gun of its fires while it is dark or in the first 1.2 s of a strike.
- It never appears within 250.
- The trail's bright ends are within 10 units of the engines at every step.
- Masts: each takes a second off, four end it. Six in a hundred of its hull flushes it, sealed or not.
- `hidden` rules: no bracket, no lock, no wingman firing on it dark; a shot by eye still takes a torpedo.
- `ghostfight`: each phase in the fight bands.
- The look: `npm run gpuframe` with it seen and veiled, under 12 ms; the hull's lightness against the Ringfort's in one light.

# 12. Build, in small PRs

After PRs 1 and 2 of the Arsenal's plan (bosses on the ship kit, the weights). Until PR 5 its weight is 0: never drawn, met from the debug keys.

| PR | What | Edits `world.js` |
|---|---|---|
| 1 | The hull, the veil and the trail, with its name and pay | no |
| 2 | The loop: seen, fading, dark, striking; masts, flush, targeting, radar | **yes**, a few lines; the rules in a file of their own, `src/sim/cloak.js`. The veilwing stays as it is |
| 3 | The ambush, volleys, deck turrets, spine gun, four torpedoes | **yes** |
| 4 | Mines, the run, the phases, its end | **yes** |
| 5 | Its weight to 3: facts, sounds, comms, fight tests | no |

Players meet it only at PR 5. **The owner should fly PR 2 before the rest is built**: if the trail is not fun to follow, nothing after it will save
the fight. For the release that carries it: a **minor** version. Its `world.js` PRs and the Arsenal's go one at a time.

# The blind reader

Someone told nothing of what the pictures show described each one, and a second reader four that were redone. Both were fresh
reviewing sessions, not players.

- The Ghost was read as a warship every time, "a fast destroyer or cruiser". Shape A was taken for the same ship without its side hulls.
- **Fading was read as a cloak by one, and as a drawing fault by both**: the band of half-gone plates looks like broken texture in a still. It was
  made narrower and softer and still drew that remark. It moves in the film, and it has a sound; whether that is enough is for PR 1 to show, before the
  loop is built on it.
- **The dark picture was called too dark, twice**: the hull goes, and what you see is the trail and your own shots. That is what the fight asks, but it means the
  trail has to do all the work. It was made more than twice as wide after the first look; the second still called the lines wires. The owner should judge it in the film.
- **Changed after it**: the strike was drawn again, clear of the planet; the first had its bow lost against it. It then "reads at once".
