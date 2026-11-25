# Hyperspace arrival — design

Owner request: "when bosses phase in, can you make it so it looks like it phased in from hyper space? Do the same
for elite enemy ships and winged help."

The owner approved the feature. The look and the timing below are the builder's calls, recorded here so the owner
can check them on the bench.

## Why

Today these ships just appear. A boss pops into being BOSS_AHEAD in front of you after its warning, a lone elite
pops in where its group spawns, and a wing pops in behind you with a small spark burst (`wingIn` → `warpFlash`). The
ships that matter most should arrive with weight: you should see them come in from hyperspace and know something
big, or some help, just showed up.

## Who arrives this way

One shared arrival, used by three kinds of ship:

- **Bosses.** Every `spawnBoss`: the boss stage's, the orbit leg's, the debug key's and the encounters show's. The
  boss's parts (turrets, bays, rings, coils, plates, glands) arrive with it, on the same clock.
- **Elite enemy ships.** Every enemy the wave director spawns with a kit: a lone elite, the kitted ships of an elite
  wave, and a bounty's ace. A creature in an elite wave has no kit (it gets only the extra hull) and does not jump
  in: it is an animal, not a crewed ship.
- **Allies.** Every wingman `addWingman` brings in: a beacon's wing, an Allied patrol's, elite wingmen, and a
  planet sector's carried wing on its next leg. And a distress call's freighter.

Ordinary enemies, a distress call's raid, a carrier's fighters, an ovarch's brood, ground targets, satellites and the
player's drone appear as they do today.

## Approaches considered

1. **Streak and snap (picked).** The ship's drawn position slides in along its heading from a long way behind its
   spot, braking hard (most of the distance in the first third), with a bright line of light laid along the path it
   covers. When it stops: a white-blue flash, a ripple ring, and the jump sound lands with a thump. The sim's ship
   sits at its spot the whole time; only the drawing slides. Cheap: a handful of additive particles a frame on the
   existing light pool, the existing flash and shockwave ring; no new pass. Works for a many-part boss, because every
   part slides by the same offset along the boss's heading, so the boss arrives whole.
2. **Stretch.** The ship's mesh drawn stretched long along its heading, shrinking into shape. Reads well on a single
   fighter, but a boss is many meshes pinned at different orientations (a ringfort's rings, a leviathan's coils on
   its trail): scaling each along its own axis tears the boss apart as it arrives.
3. **Rift.** A glowing disc opens and the ship flies out through it. Reads as a gate, not hyperspace, and it would be
   confused with the warp gate you leave by. It also needs a new mesh per arrival.

Streak and snap wins: it reads as hyperspace (a ship dropping out of a jump, decelerating into place), it keeps a boss
whole, and it costs almost nothing to draw.

## The look (builder's call)

- **Slide.** Over the arrival, the ship is drawn `D × (1 − p)^4` behind its spot
  along its heading (`p` the arrival's progress, 0 → 1), with `D = 24` radii of the arriving ship (the boss's for its
  parts) plus 60 units. So it covers most of the way in the first third and visibly brakes into place.
- **Streak.** A line of short-lived blue-white light particles laid along the drawn path every frame (spaced by the
  ship's radius), fading over about a third of a second: the tail of the jump.
- **Head.** A bright light 2.5 radii across riding the drawn ship, shrinking with the arrival to nothing at the snap.
  Added after the bench check: a boss or an elite spawns facing you, so its jump comes straight at you and its streak
  is end-on, a dot; the head makes it read as a star rushing in that collapses into the ship.
- **Snap.** As the arrival ends: a flash sized to the ship and a ripple ring of a few radii.
- **Sound.** As it starts: a falling rush (bandpass noise sweeping down) that lands on a low thump at the snap, by
  distance like the other world sounds but never under 0.3 of full, and a boss's at full (a boss arrives 600 out,
  where the world's 650 hearing range would leave it all but silent).

## The rule during the arrival (builder's call on the timing)

- **0.8 s**, the same for every kind (`HYPERSPACE_TIME`). Short enough never to stall a fight, long enough to read.
- **It takes no part in the fight until it has arrived.** It holds its course (no AI, no steering, its throttle as it
  came), fires nothing, acts on nothing (no kit secondary, module, flare, ward, boss act or rammer blast), and its AI
  timers do not run, so its first attack comes as long after it arrives as it does today after it spawns.
- **Nothing can touch it.** It is not targetable (no lock, no homing, no wingman or swarm picks it), no enemy takes
  it for its quarry (a distress call's raid flies at its arriving freighter but holds fire until it is here), shots
  and blasts pass through it, no shield drone wards it, and nothing hurts it (a hazard, a crash, a blast that names
  it). It is out of the weather (no spout throws it), and you fly through an arriving boss as through its picture:
  no push, no crash, no lash, and a leviathan lays no wake. It still keeps out of rocks and the ground, as any ship
  does.
- **Its clocks wait.** A distress call's freighter starts its time to jump clear once it has arrived. A beacon's
  wing timer starts as the beacon is used, as today: its 0.8 s of arrival is part of the wing's stay.
- **It reads as incoming.** Its edge arrow and radar blip show from the start of the arrival, as they show any enemy;
  the elite's HUD line shows as it starts.

The sim stays deterministic: the arrival draws nothing from any stream; it is a timer on the ship.

## The encounters tab

The show's mini-fight stages bosses through `spawnBoss`, so a boss entry opens with its arrival. An elite variant of
a ship entry is staged the way the director makes one, so it jumps in too. Nothing else in the show changes.

## For the owner's bench: the wing's arrival is out of sight

The allies design has a wing warp in about 60 behind you, and the chase camera sits 11 behind the ship, so a wing's
jump (and an Allied patrol's at a sector's start) happens behind the camera: you see the wing only as it overtakes
you, as before. The arrival rule still holds for it. Moving the wing's arrival spot alongside you would put the
jump on screen, but that changes the allies design's arrival layout (and a lone elite wingman needs a side to arrive
on), so it is left for the owner to call. A distress call's freighter arrives off your side, in view.

## Non-goals

- No change to when anything spawns, where, or how many.
- No departure effect change (a wing warping out, a freighter jumping clear keep today's flash).
- No new HUD element.

## Left to the builder

The particle colour and sizes, the flash size and ripple reach, the exact sound shape, and whether a boss part
draws a streak of its own (it does not: the host's streak covers it).
