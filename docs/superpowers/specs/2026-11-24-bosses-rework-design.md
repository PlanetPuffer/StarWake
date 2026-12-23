# The boss rework: the dreadnought, the leviathan, the ringfort and the ovarch

Designed 2026-11-24, from the owner's play. **Approved by the owner on 2026-11-24**, the dreadnought and the leviathan
first and the ringfort and the ovarch later the same day, when the owner added them. Each choice is marked *(Owner)*
when the owner made it and *(My call)* when the designer did; the designer's calls, gathered at the end, were approved
with the document. Four PRs: the dreadnought, the leviathan, the ringfort, then the ovarch. A builder check after
approval settled three of the designer's calls, marked so where they stand: the sector each boss is banded at, the
coil's form, and where the follower sits. A second builder check, on the ringfort's and the ovarch's sections, settled
four more, marked the same way: the cannon holding fire inside the rings, the lobs' speed and lead, the cloud's puffs,
and the stream's sweep with its bands.

## Intent

The owner's words:

- "Leviathan and Dreadnought are all underpowered I feel? The beams dont really land, can we add another weapon system
  to that? Leviathan doesnt really hit me either, same issue. The bosses feels too easy to beat in terms of mechanics
  (health is good, takes a good amt of hits)."
- Scope: just these two bosses. *(Owner)*
- On the dreadnought's second weapon: "batteries then later phase salvos." *(Owner)*
- On the leviathan: "make it so it leaves an acid cloud behind, so if we follow it, our ship gets damaged." *(Owner)*

**What the code does today** (read from `src/sim/ai.js`, `src/sim/boss.js`, `src/sim/world.js` and
`src/gen/shipplan.js` at 1696ad7, and measured with a prototype of the harness below: a stock Wayfarer at sector 3's
damage scale, circling each boss for 60 s a phase over six seeds; sector 1's numbers are lower still):

- **The dreadnought** (`dreadnought` in `ai.js`; `BEAM_CHARGE` 2, `BEAM_SWEEP` 3, `BEAM_ARC` 80°, `BEAM_RANGE` 1100,
  `BEAM_DAMAGE` 45, `BEAM_WIDTH` 4 in `boss.js`):
  - Idle for its phase's cooldown (6, 4.5, 4 s), it charges at a player inside `BEAM_RANGE`. As the charge starts it
    fixes the arc: centred on where the player is then, in the plane at right angles to a **random** axis
    (`ai.arcAxis`). Its aim holds at the arc's start for the 2 s charge, then sweeps across the arc in 3 s (and back
    for a second pass in phase 3). Nothing about the arc moves after the charge starts.
  - So any motion off that plane dodges it: the beam hits within `BEAM_WIDTH` plus the player's radius of its line,
    about 8 units, and a ship at cruise (60) leaves that in a fraction of a second. **Measured:** the beam lands on
    about 4% of passes (0.2 of 5 a minute) on a player who only circles, and never on one who moves off the plane.
  - **Its parts** (`dreadnoughtDesign` in `shipplan.js`): four turrets, two on top and two on the belly, and two heat
    vents aft on the flanks, which are its guards. Between beams the turrets are its only weapon (`turret` in
    `ai.js`: bolts at 0.9 s, 0.7× and 0.5× that by phase, at a player on their side of the hull within
    `TURRET_RANGE` 500). Nothing covers its flanks.
  - **Measured:** a circling player takes about 25–34 damage a minute in all, every point of it soaked by a stock
    shield (100, refilling at 25 a second after 3 s). It loses no hull in any phase.
  - The dreadnought's own design (`2026-11-20-dreadnought-boss-design.md`) listed "a beam that tracks you" as an
    anti-goal. The owner's call here reverses it; the beam's tell stays, and its tracking is capped under the
    player's speed, so it is still fair. *(Owner)*
- **The leviathan** (`leviathan` in `ai.js`; `STRIKE_REACH` 400, `STRIKE_CONE` 30°, `STRIKE_TIME` 4; `JAWS_GAP` 3,
  `JAWS_DAMAGE` 30 in `world.js`):
  - It weaves round the player at its phase's range (220, 200, 160). When its cooldown (7, 5.5, 4.5 s) is up and the
    player is within `STRIKE_REACH`, it charges: `seek` steers straight at where the player **is now**, boosting
    (120) while its nose is within 30° of them, for at most 4 s. The world ends the charge with a bite when its head
    comes within `JAWS_GAP` of the player.
  - Its turn (yaw 0.85 rad/s) at 120 is a circle about 140 across, so a player who flies across its path is never
    caught. It has no ranged attack. Its body only nudges a ship aside (`collideTerrain`'s `pushOut`), with no
    damage. In phase 3 its tail sheds 3 spores as each charge starts.
  - **Measured:** a player who only circles it, at 200 or at 380, takes no damage at all, in any phase.

**Added the same day:** the owner then asked for the ringfort and the ovarch too. *(Owner)*

- "Ovarch and Ringfort? Both feel weak in its offenses? Especially ovarch, what does it do?"
- On the ringfort: "add the flak cannon kind of weapon in the middle (tho ensure it visually goes well, I am just
  talking about weapon type)". *(Owner)*

**What the code does today** (read from `src/sim/ai.js`, `src/sim/boss.js`, `src/sim/world.js` and
`src/gen/shipplan.js` at 81a348b, and measured with the same kind of prototype: a stock Wayfarer at the damage scale
of the first sector each comes in, the ringfort's 4 (1.18×) and the ovarch's 6 (1.3×), circling for 60 s a phase over
six seeds):

- **The ringfort** (`ringfort` in `ai.js`; `BOSS_PHASES.ringfort` in `boss.js`):
  - Its weapons are the 8 turrets on its rings (bolts every 0.9 s, within 60° of their mounts, out to
    `TURRET_RANGE` 500), the core's pulse while the player is inside its radius (`FORT_PULSE`), and in phase 3 a shell
    of 6 mines every 8 s, resting 100–170 out.
  - **The turrets already fire faster as it is hurt.** A phase's `fire` (1, 0.7, 0.5) multiplies the turrets' fire
    interval (`fireInterval` in `world.js` reads the host's phase), so they fire every 0.9, 0.63 and 0.45 s. The space
    content design's table writes it "× 0.7" and "× 0.5", which reads as slower but isn't. The owner agreed to
    "reverse the curve" on that reading; there is nothing to reverse.
  - **Measured,** circling at 400: the turrets deal about 9, 24 and 27 damage a minute by phase, rising as it is
    hurt, and the mines and the pulse never reach a player out there. A stock shield soaks all of it: no hull lost in
    any phase. Circling at 260 deals more (about 24, 54 and 61), and the shield still soaks it.
  - So the turrets are its one weapon at the range the fight is flown from, and their bolts come as a trickle a
    shield outlasts.
- **The ovarch** (`ovarch` in `ai.js`; `sprayAcid`, `layClutch` and `hatchEgg` in `world.js`):
  - It hangs 260 off the player. It births a needlefin shoal (6 fins) from its sac, holding its next one while a shoal
    of its own flies. From 60% it lobs 3 eggs every 8 s that hatch 2 spores each after 3 s. From 30% it sprays acid
    every 6 s, after a 1.2 s tell through which it holds its aim, along its nose in a 20° cone out to 300 from its maw
    (`ACID_REACH`, so it does reach 260), for `ACID_DAMAGE` 20.
  - **Measured,** circling at 260: its one shoal lives the whole minute (it births about one a minute) and its runs
    deal about 100 damage a minute, all of it soaked by the shield. The eggs add nothing measurable. Of its 10 sprays
    a minute in phase 3, **none lands**: through the tell the player moves out of the cone it holds. No hull is lost
    in any phase.
  - So its only attack of its own never lands, and the shoal's hits come too spread out to get past a shield.

## Goals

1. **Every boss here lands real hits on a player who doesn't dodge,** and still lets a player who dodges well come
   through. *(Owner)*
2. **Health stays as it is:** every hull, shield and guard number of all four bosses is unchanged. *(Owner)*
3. **The dreadnought gets a second weapon system:** broadside batteries, and in its later phase missile salvos.
   *(Owner)*
4. **The leviathan gets ways to hit:** a charge that leads, an acid spit, an acid cloud along its path that hurts a
   player who follows it, a body that hurts to touch, and a coil in its last phase. *(Owner: the cloud; My call: the
   rest)*
5. **Measured, not guessed:** a node harness flies scripted players past each boss and holds them inside bands this
   design defines. *(Owner: the test; My call: the pilots and the bands)*
6. **The ringfort gets a flak cannon in its core:** shells that lead the player and burst round them, from a cannon
   that is part of the core's design, not a turret stuck on it. With its turrets it gets harder as it is hurt.
   *(Owner: the cannon, its place and its look; My call: the rest)*
7. **The ovarch gets real reach:** lobbed acid that bursts into lingering clouds ahead of the player, shoals sent at
   the player as they are born, eggs that hatch sooner, and in its last phase a long sweeping stream of acid.
   *(Owner)*

## Non-goals

- **The carrier.** It doesn't change. *(Owner: at first the ringfort and the ovarch were out of scope too; the owner
  added them the same day.)*
- **The ringfort's turret curve.** It already quickens as the fort is hurt (see What the code does today), so it
  stays as it is; the bands below hold the fight to getting harder. *(My call)*
- **The ringfort's mines.** Phase 3's shell of mines stays as it is. *(Owner; replaced by
  `2026-12-08-boss-offence-design.md` §4.)*
- **Health and phase thresholds.** The phases still begin at 60% and 30% of the hull. *(Owner)*
- **New player counters.** Flares, the missile warning and the guns are as they are today.
- **New sounds.** New attacks reuse existing cues (a shot, a missile launch, the acid spray's) unless the builder
  finds one missing. *(My call)*

## Anti-goals: failures even if everything works

- **A beam that can't be dodged.** It tracks slower than the player can move across its plane, and its 2 s charge and
  line stay as the tell.
- **A bullet sponge that's now a bullet hell.** The batteries fire volleys with rests between them, from a side of the
  hull the player can leave, and each can be destroyed.
- **A fight won by hiding in one spot.** Somewhere that nothing can reach would make the new weapons pointless. Each
  weapon covers a different place: the turrets above and below, the batteries the flanks, the beam and the salvos
  anywhere.
- **A cloud that punishes the fight rather than the chase.** It lies only where the leviathan has just been and fades
  in a few seconds; a player fighting it head-on or from the side never needs to enter it.
- **A shell that can't be dodged.** The core's cannon glows before each shell, the shell is slow enough to see, and it
  bursts where the player was going, not where they are: a player who changes course after it leaves is clear.
- **A sky carpeted in acid.** The ovarch's clouds lie where its lobs burst, ahead of the player, and fade in a few
  seconds; there are never more than a few at once.
- **A wall at the first meeting.** The dreadnought is in the boss pool from sector 1 (`BOSS_FROM` in `run.js`: "sectors
  1 and 2 draw from the gentler two"), so a run meets it in sector 1 or 2, the leviathan from sector 3, the ringfort
  from 4 and the ovarch from 6. Each is banded at the damage scale of the first sector it can come in (the dreadnought
  sector 1, 1.0×; the leviathan sector 3, 1.12×; the ringfort sector 4, 1.18×; the ovarch sector 6, 1.3×) against a
  stock Wayfarer, so a new player's first meeting is the reference. *(My call)*

## Constraints

- **The sim stays deterministic and node-testable.** New draws come from the sim's own streams. The harness is a node
  test under `tests/`, with no DOM or WebGL.
- **Damage scales with the sector's damage scale** (`sim.difficulty.damage`), as every other boss damage does:
  the beam, the bites and the acid already do, and each new source multiplies by it too. With the difficulty curve
  (`2026-11-24-difficulty-curve-design.md`), that scale holds at sector 6's 1.3× from there on, so later sectors
  are at most 30% (the dreadnought), 16% (the leviathan) and 10% (the ringfort) harder through damage than the sector
  each is banded at; the ovarch's sector 6 is already at the top. *(Replaced by `2026-12-08-boss-offence-design.md` §5: a
  boss's own attacks keep growing past sector 6.)*
- **Draw cost** (`2026-11-23-space-content-design.md`, Draw cost): nothing may exceed the leviathan's 17 ships.
  - The dreadnought becomes 11 ships: the hull, 4 turrets, 2 vents and 4 batteries. The batteries are one design
    (one look), as its turrets are.
  - The leviathan stays at 17 ships. Its globs and its acid cloud are each one InstancedMesh with a bounded count.
  - The ringfort stays at 14 ships. Its cannon is part of the core's own plan, not a ship, and its shells are the
    flak shells already drawn with the ordnance.
  - The ovarch stays at 9 ships, plus its shoal and eggs as today. Its lobs are drawn with the leviathan's globs and
    its clouds with the leviathan's puffs, in their pools; its stream is a spray of light particles, as its acid is
    today.
- **A new role's checklist** (from the space content design's Constraints): `ROLE_STATS`, `POINTS`, a ship design in
  `shipplan.js`, and an entry in `encounterfacts.js`. A boss part has no section of its own in `ENCOUNTER_SECTIONS`:
  it is listed in its boss's entry, as the vents are.
- **The name `battery` is taken** by the ground missile battery (`ROLE_STATS.battery`, `batteryDesign`). The new part
  is the role `broadside`, called "Broadside battery" in the game. *(My call)*
- **The Encounters tab's show** (`src/sim/show.js`) must still stage each boss with every variant. The variants are
  every combination of a boss's hull and part designs (`encountervariants.js`), so a new part with two designs doubles
  the dreadnought's.
- **Seeds:** the parts a boss carries come from its look (`bossParts`), so a given seed's dreadnought keeps its hull,
  turret and vent designs. Its batteries are a new kind, drawn after the others, and the extra draws come from the
  boss's own streams. Runs are never saved mid-sector, so nothing stored changes. The ringfort's cannon takes no
  draws (its sizes are shares of the core's), so a given seed's ringfort keeps its look; the ovarch's new draws (a
  lob's spread, if any) come from its own fork ('ovarch').
- **CHANGELOG `[Unreleased]` entries** in each PR. **Semver: minor** in each (new behaviour, no save or API change).

## Approaches

**The dreadnought's second weapon:**

- **A. Broadside batteries, then missile salvos in its later phase, picked.** *(Owner)* The batteries cover the
  flanks, the one place nothing reaches today, and give it parts to work down. The salvos add a threat that ignores
  position and has a counter the player already carries (flares and the missile warning).
- B. Batteries alone. They make where you fly matter, but a player who has killed all four is back to today's fight
  with one beam, at the point where the fight should be hardest.
- C. Salvos alone. They hit anywhere, so they don't change where to fly, and there's nothing new to shoot: the fight
  becomes "throw flares every few seconds".

**The beam:** tracking, capped under the player's speed, was the designer's pick, approved with the document. The
others were a wider, faster sweep alone (the same plane dodge still works), or two crossing beams (a new tell to
learn for one boss). *(My call)*

**The leviathan:** the owner chose the acid cloud. The designer chose a leading charge, a spit and a body that hurts,
so it has a way to hit from each range: far (spit), mid (charge), and touching (bite and body). The cloud punishes
the one place left, behind it. *(My call)*

**The ringfort's cannon:** the owner chose a flak cannon in the middle. The designer chose how it reads as the
station's own:

- **A. Cannons built into the core's two caps, picked.** The core's caps (its `tower` parts, above and below) become
  turning cannon mounts: one weapon, fired from whichever cap is on the player's side. It covers every direction, as
  the middle of a ring-walled station should, and needs no new ship. *(My call)*
- B. One cannon on the upper cap. It leaves the lower half of the sky to the turrets alone, so "fly under it" would
  answer the cannon outright.
- C. The cannon as a new part (a ship mounted on the core). It would be one more thing to kill, which changes the
  fort's health, and a mounted turret is what the owner asked it not to look like.

**The ovarch:** the owner chose all four changes. Its lobs are its reach at range, the shoals its reach at middle
range, and the stream its last phase's answer to a player who stays in front of it. *(Owner)*

## The design

### The dreadnought *(PR 1)*

**The beam tracks** *(Owner: tracking; My call: the rule and the numbers)*

- The charge and its line stay the tell: `BEAM_CHARGE` 2 s, then the sweep, `BEAM_SWEEP` 3 s.
- From the moment the charge starts until the last pass ends, the arc's centre (`ai.center`) turns toward the
  player's direction from the emitter by at most `BEAM_TRACK / d` radians a second, `d` being their distance from it.
  `BEAM_TRACK` is a speed across the line of fire, about **55** (a stock Wayfarer cruises at 60). The arc's axis is
  then made square to the new centre again, so the arc stays a plane through the player's side of the sky.
- So the sweep still crosses the player wherever they drift in its plane, and their motion off the plane is followed
  at up to `BEAM_TRACK`. A player who turns square to the arc's plane and holds it, or boosts (150), gets clear. One
  who keeps on circling is caught unless their path happens to run square to the plane already.
- The beam keeps everything else: rocks and hulks still stop it, one hurt a pass, `BEAM_DAMAGE` 45 times the damage
  scale.
- The charge line already moves on screen while it tracks, so the line itself shows the tracking. *(My call)*

**Broadside batteries** *(Owner: batteries; My call: the numbers)*

- A new boss part, the role `broadside`: four of them, two on each flank of the hull, forward of the vents and clear
  of the turrets. Their mounts face straight out (`normal` ±X).
- Each is **armoured** (class `armoured`, `big`), about **120 hull** and no shield, and can be destroyed. None is a
  guard: they don't armour the hull, and killing one tears nothing off it.
- **It fires while the player is on its flank:** within `BROADSIDE_RANGE` (about 650) and within 60° of straight out
  from its mount (`cone` 0.5, the cosine). That leaves the space above and below to the turrets, and fore and aft to
  nothing but the beam and the salvos, so "stay off its flanks" is a real choice.
- **It fires in volleys:** about 4 bolts 0.12 s apart from its barrels, each at the player's lead point, then a rest
  of about 2 s before the next. The rest and the bolt gap both scale with its host's phase `fire` (1, 0.7, 0.5), as
  the turrets' fire does. A volley's rest runs only while it could fire.
- Its bolts are the enemy's standard bolts (`enemyBoltDamage` 6 times the damage scale), so the shot effects, the
  hits and the point defence's rules all hold. Whether a volley needs anything more to land (a wider spread across
  the lead, or faster bolts) is the harness's to settle. *(My call: start plain)*
- **It turns to aim,** as a turret does (`pin` faces a turret along its aim), so its barrels show where it fires.
- **Its look:** a casemate, an armoured block with two or three barrels, in one of two designs, so the Encounters tab
  shows it with its variants. *(My call)*

**Missile salvos in its later phase** *(Owner: salvos; My call: from phase 2, and the numbers)*

- In phases 2 and 3, every `salvo` seconds of its phase (about 9 and 7) it launches a salvo of **3** homing missiles at
  the player from three launch tubes along its spine. The first comes about 3 s into phase 2.
- They are the enemy's standard missiles (`ENEMY_MISSILE`: 18 times the damage scale, speed 95, turn 1.2 rad/s), so
  the missile warning (PR #83) shows them and flares lure them, with no new rules.
- The tubes are the dreadnought plan's `guns`. A missile battery's `guns` are its rails, and `launchEnemyMissiles`
  already fires one from each. The dreadnought never fires bolts, so nothing else reads them.
- A salvo due in a step its beam starts to charge goes the step after (one act a step, as the ovarch's do).

**Its last phase** *(Owner: wider and faster; My call: by how much)*

- The arc widens from 80° to about **120°**, still swept in 3 s, and it keeps its two passes.
- The batteries fire faster through the phase's `fire` (0.5), with the turrets.

**Its entry** (`encounterfacts.js`): the description names the tracking beam, the batteries and the salvos. The tip
says how to dodge the beam (turn square to its line and hold, or boost), where the batteries reach, and that flares
spoil a salvo. The `broadside` part gets a line of its own, as the vents do.

### The leviathan *(PR 2)*

**Its charge leads** *(My call)*

- It steers at the player's **intercept** (`leadTarget` at its boost speed) rather than where they are, and boosts
  while its nose is within `STRIKE_CONE` of that point. `STRIKE_TIME` goes from 4 s to about **6 s**, so a charge it
  must turn round for isn't over before it's turned.
- The bite is unchanged (`JAWS_GAP`, `JAWS_DAMAGE` 30, `JAWS_SHOVE`).

**Acid spit** *(My call)*

- Every few seconds (about 6, 5 and 4 s by phase), while it weaves and the player is within about 500, its head spits
  a spread of about **5 globs** fanned across the player's lead point.
- Globs are slow (about 80, so a player at cruise can outrun one fired from behind them) and live about 6 s. Each that
  reaches the player hurts about **10** times the damage scale.
- Any player shot or blast brings a glob down, as the ovarch's eggs are shot down: a glob is enemy ordnance in the
  ordnance pool (a new kind, `glob`). Flares don't lure globs: they aren't guided.
- **Drawn** as one InstancedMesh, at most `MAX_GLOBS` (about 16) alive; a spit that would pass it fires fewer.

**The acid cloud trail** *(Owner: the cloud; My call: the numbers)*

- As its head flies, the leviathan leaves acid behind it: a puff every `CLOUD_STEP` of its head's travel (about 20
  units). A puff lies where the head was, about **18** across, and fades over about **4 s**: it shrinks and thins as
  it fades. *(Owner: it fades after a few seconds)*
- A player inside any puff takes about **12 a second** times the damage scale while there, once a step however many
  puffs overlap. This is acid, not a hit: it doesn't shove them.
- So chasing it down its trail hurts, and a player crossing behind it takes a brief touch; fighting it from the side
  or head-on never meets the cloud.
- **Drawn** as one InstancedMesh, at most `MAX_PUFFS` (about 48) puffs; with the pool full the oldest goes first. At
  its top speed (120) and `CLOUD_STEP` 20, a 4 s cloud is 24 puffs, so the bound has room to spare.

**Its body hurts** *(My call)*

- Flying into a body segment hurts the player about **12** times the damage scale and shoves them out at about 30. The
  existing nudge (`pushOut`) still applies, and a segment can't hurt them again for about 1 s.
- The head's own touch outside a charge stays a nudge: its bite is the head's attack.

**Its last phase: the coil** *(My call)*

- **What it can and can't do:** its body is about 78 long (12 segments; the last at 1.5 × their sizes' sum × the
  head's radius), and it is at the 17-ship bound, so it has no segments to spare. At its top speed (55) and yaw rate
  (0.85 rad/s) its tightest circle is about 65 in radius, and a player cruising at 60 outruns it. So its body alone
  can never lie round a moving player in a ring: the coil is not a ring of body.
- **The coil instead:** in phase 3, between charges, it boosts round the player in a tight circle, about **70** out,
  turning faster than its usual flight (a coil turn rate, about 1.6 rad/s), for about 6 s, then charges from the
  coil. Its head and body sweep round the player, and its acid cloud lies on the arc it has just flown, so the ring
  round the player is head, body and fresh cloud together, closing on whichever side it is passing.
- A player who holds a line through the coil crosses the body or the fresh cloud; one who breaks away from the side
  it has just left gets out clean. Its tail still sheds spores as each charge starts.

**Its entry:** the description names the spit, the cloud and the coil. The tip says to fight it from the side, shoot
the globs, stay out of its wake, and leave the coil early.

### The ringfort *(PR 3)*

**The core's flak cannon** *(Owner: a flak cannon in the middle, looking the station's own; My call: the rest)*

- **The weapon is the game's flak shell.** The ground "flak gun" fires plain enemy bolts (`gun` in `ai.js`); the
  bursting shell is the player's flak cannon (`launchFlak` in `world.js`: an ordnance `flak` shell that bursts beside
  the first foe it passes within its `fuse`, or at the end of its range, hurting everything in its `blast`). Enemies
  with a flak secondary already fire it. The core's cannon fires that shell, with its `flakFire` and `burst` effects
  and sounds, so nothing about how a shell flies, bursts or is drawn is new.
- **It leads and bursts round the player.** Each shell is aimed at the player's intercept at the shell's speed
  (`leadTarget`), and its life is set to its flight time there, so a shell that meets nothing bursts at the point the
  player was heading for. Passing within its fuse of the player, it bursts there sooner. A player who holds their
  course is caught in the burst; one who turns, boosts or brakes after it leaves is clear of it.
- **Numbers, to be tuned to the bands:** a shell about every **3 s**, times its phase's `fire` (1, 0.7, 0.5: about 3,
  2.1 and 1.5 s), so it quickens with the turrets as the fort is hurt. Shell speed about **200** (slower than the
  player's 260, so it can be seen coming), reach about **650**, `blast` about **28**, `fuse` about **10**, damage about
  **16** times the damage scale (the burst falls off to half at its edge, as every blast does).
- **When it fires:** while it sees the player (`visible`) within its reach and outside its own radius, in any
  direction. Inside its radius (inside its rings) a shell would arrive too soon to dodge, and that is the pulse's
  ground, so the cannon holds there, with the pulse's own gate (`d > ship.radius`). *(My call, from the builder
  check)* Its clock runs only while it may fire; otherwise it holds a tell's length off, so its glow comes only before
  a shell it will fire (the rule the sowing keeps).
- **Its tell:** over the last **0.8 s** before each shell, the firing cap's muzzle glows up, and the barrel is already
  turned on the player. Then the muzzle flashes as the shell leaves (`flakFire`).
- **One act a step:** the cannon is an act (`act: 'flak'`) on its own clock. A shell due in a step that pulses or sows
  goes the step after, as the ovarch's acts do.
- **Its shells pass its own rings,** as every enemy shot does today (a ring stops the player's fire, not its own fort's).

**The cannon's look** *(Owner: it must look the station's own; My call: how)*

- **In the caps, not on them.** Each of the core's two caps (its `tower` parts, above and below the belt) becomes a
  cannon mount: an armoured drum seated into the cap, turning about the core's upright axis, with a short, heavy,
  wide-mouthed barrel that elevates from it (flak's bore, thicker than a turret's bolt gun), a muzzle ring in the
  belt's glow, and the core's dark banding carried round the drum so it reads as one piece with the core.
- **It turns to aim:** the drum and barrel are a group of the core's own parts that the renderer faces along the
  cannon's aim (as `turns` turns the radar's head, but to an aim the sim gives rather than a steady spin). The cap on
  the player's side of the core's middle plane fires; the other holds its last aim.
- **One look** for both designs (flat and crossed): no new variant. Its sizes are shares of the core's (`C`, `H`), so it
  takes no draws. *(My call)*
- **Hit as the core:** the cannon is the core's own geometry, so a hit on it is a hit on the core, its hit boxes
  growing only if the drum stands out of today's.

**Its turrets and mines** *(My call)*

- The turret curve stays (0.9, 0.63, 0.45 s): it already quickens as the fort is hurt. Its numbers move only if the
  bands need them to.
- Phase 3's mines stay as they are. *(Owner; replaced by `2026-12-08-boss-offence-design.md` §4.)*

**Its entry:** the description names the core's flak cannon. The tip says its shells burst where you were heading, so
change course once one leaves, and that its cannon and turrets quicken as it is hurt.

### The ovarch *(PR 4, after the leviathan's acid cloud)*

**Lobbed acid: its reach** *(Owner: lobbed acid bursting into lingering clouds, reusing the leviathan's; My call:
the numbers)*

- **In every phase,** every few seconds (about **6, 5 and 4 s** by phase) while it sees the player within about
  **650**, it lobs an acid glob from its maw at where the player will be when it gets there. The lob flies straight
  (there is no gravity in space) at about **180** and bursts at that point, its life set to its flight time there, or
  on passing within about **6** of the player.
- **Its lead follows the player's turn** *(My call, from the builder check)*: it predicts the player's path from their
  velocity and their present acceleration (how their velocity changed over the last step), not from their velocity
  alone. A straight-line lead misses a player who is turning: at 180 a lob takes about 1.3 s to reach a player circling
  at 260 at cruise, and their curving path drifts about 12 from a straight-line intercept; at 500 it is about 2.6 s and
  25. That is as wide as the cloud, so the lob would never land on the drifters it exists for. Leading along the turn,
  it bursts where they were going if they hold their turn; one who changes it (tightens, reverses, climbs, boosts or
  brakes) after the lob leaves is clear of it.
- **The burst:** a splash of about **10** times the damage scale to a player inside the cloud's radius (about 18) as it
  bursts, then an **acid cloud** of **7** of the leviathan's puffs (18 across each): one on the point and one about 9
  out from it along each of the six ways of the burst's own frame, overlapping so they fill a cloud about **36**
  across with no gaps to slip between. Each fades over the puff's life (about 4 s; it shrinks and thins). Inside, a
  player takes the leviathan's puff hurt: about 12 a second times the damage scale, once a step however many puffs
  overlap. *(My call, from the builder check)*
- **The puff is the leviathan's, unchanged:** its size, life and hurt stay PR 2's, so PR 2's follower band never moves
  for the ovarch. If the ovarch's bands need more, PR 4 raises its own numbers (the lob's rate, its splash, the puffs
  a cloud has), never the shared puff's. *(My call, from the builder check)*
- **It can be shot down:** a lob is the leviathan's `glob` ordnance, larger, so any player shot or blast brings it
  down; shot down, it bursts where it was hit. Bursting far off, its cloud lies harmlessly there. Flares don't lure
  it.
- **Its tell:** its maw glows briefly (about **0.5 s**) before each lob, and the lob glows acid green as it flies, slow
  enough to watch.
- **One act a step,** on its own clock, as its other acts are.
- **Drawn** with the leviathan's globs and puffs, in their pools (`MAX_GLOBS`, `MAX_PUFFS`). One boss flies at a time,
  so the two never share them. At its fastest (a lob every 4 s, each cloud fading over 4 s) about 2 clouds lie at
  once, 14 puffs, well inside `MAX_PUFFS`.

**Its shoals, sent at the player** *(Owner)*

- A shoal it births bursts from its sac **already running at the player**: it starts in its run (`SHOAL_RUN`) rather
  than circling first, its fins aimed at the player as they leave the sac. The sac's 2 s swell is the tell, as now.
  After that first run the shoal circles and runs as every shoal does.

**Its eggs hatch sooner** *(Owner)*

- `EGG_HATCH` goes from 3 s to about **1.5 s**. They still hatch 100–170 toward the player (they fly faster to get
  there), so a player has half the time to shoot them.

**Its last phase: a long sweeping stream** *(Owner: the stream; My call: the numbers)*

- The spray becomes a **stream**. Every `spray` seconds (6, as now), after its 1.2 s tell (as now), it streams acid
  from its maw for about **2.5 s**, out to about **450**.
- **It sweeps across the player's path:** as the stream starts, its line is aimed about **20°** behind the player along
  their motion across its view, and it sweeps forward through them at about **30°/s** for its 2.5 s, in the plane
  holding the line to them and their motion as the stream starts, fixed from then on. A strafer circling at 260 at
  cruise moves about 13°/s across its view, so the line closes on them at about 17°/s and crosses them about 1.2 s in.
  No speed along that plane outruns it, and turning back runs into it sooner. The way out is off the plane: a player
  who turns square to it and boosts is well clear by the time the line comes round. *(My call, from the builder
  check: the first numbers, 25° at 20°/s, never reached a circling player)*
- **Damage:** a player the line crosses, within about **4** of it plus their radius, takes about **25** times the
  damage scale, once a stream, as the dreadnought's beam hurts once a pass. Rocks and hulks stop it, as they stop the
  beam (a stream that reaches 450 should not reach through a rock; today's 300 spray ignores them).
- Its maw holds its tell's light through the stream; the stream is drawn as today's acid particles, along the line,
  for its length.

**Health stays as it is:** hull 1500, its plates and glands as they are. *(Owner)*

**Its entry:** the description names the lobs and their clouds, the shoals sent at you, and the stream. The tip says
to change course when a lob leaves (or shoot it down), to meet a shoal head-on as it bursts from the sac, and to turn
square to the stream's sweep and boost.

### The harness *(Owner: the test; My call: the pilots and the bands)*

A node test for each boss (`tests/dreadnoughtfight.test.js` in PR 1, `tests/leviathanfight.test.js` in PR 2,
`tests/ringfortfight.test.js` in PR 3, `tests/ovarchfight.test.js` in PR 4), with its pilots and tallies in a test
helper beside them. PR 3 and PR 4 reuse PR 1's helper and fight, adding their pilots.

**The fight:**

- An empty arena, with the boss spawned at the difficulty of the first sector it comes in (the dreadnought
  `difficulty(1)`, damage 1.0×; the leviathan `difficulty(3)`, 1.12×; the ringfort `difficulty(4)`, 1.18×; the ovarch
  `difficulty(6)`, 1.3×), its hull held at each phase in turn, so every
  phase is measured and none is skipped by the boss dying.
- A **stock Wayfarer** (hull 100, standard shield 100), mortal, its hull deepened so it never dies and its losses can
  be counted. Its real shield regenerates, so **hull lost** is what gets past the shield.
- 60 s a phase, over six seeds, from the same start.

**The pilots:**

- **The strafer:** circles the boss at about 400 (the leviathan: its phase's range; the ovarch: 260, its station) at
  cruise, never shooting, never reacting to anything. It stands for a player who drifts round a boss and doesn't read
  the tells.
- **The far strafer** (ovarch only): the strafer at about 500, well outside the old spray's reach, as a player who
  hangs back would.
- **The ace** reads every tell, as a good player does:
  - Dreadnought: as a charge starts, it turns square to the beam's plane (the arc's axis) and boosts until the sweep
    ends. Between beams, it shoots the batteries, the nearest standing one first, keeping its range. It carries
    flares (the flares module at level 1) and throws them when a missile homing on it is close.
  - Leviathan: at a charge it turns across the head's path and boosts. It shoots the globs coming for it, keeps out of
    the cloud, flies off the body, and leaves the coil as it tightens.
  - Ringfort: circling as the strafer does, as each shell leaves (`flakFire`) it turns square to its own motion and
    the line to the core, and boosts for about 1.5 s. Between shells it shoots the turrets, the nearest standing one
    in its view first, keeping its range. It never goes inside the rings.
  - Ovarch: circling as the strafer does, as each lob leaves it turns square to the lob's line and boosts briefly. It
    shoots a shoal's fins as they come at it, and the eggs. As the stream starts in phase 3 it turns square to the
    stream's sweep plane and boosts until the stream ends.
- **The follower** (leviathan only): sits on its path about 20 behind its last segment (about 100 behind its head),
  outside its body, as a player chasing it would. The cloud's numbers are tuned for a chaser there: the puffs it meets
  are about 1.5–2 s old at the leviathan's weaving speed, so they must still hurt at that age.

**What is tallied:** damage taken (before the shield) and hull lost a minute, each source on its own (the beam's
passes and how many landed, bolts, missiles, bites, globs, cloud, body; the ringfort's shells fired and how many
landed, its turrets' bolts, mines and pulses; the ovarch's lobs, their clouds, the shoal, spores, and its streams and
how many crossed the player).

**The bands, dreadnought** *(My call)*:

| Band | Holds (sector 1, stock Wayfarer) |
|---|---|
| The beam lands on a drifter | It lands on at least **40%** of the strafer's passes, in every phase (50% as first written: see Built: PR 1) |
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the three phases |
| A dodge works | It lands on at most **15%** of the ace's passes |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| The batteries matter | With all four batteries destroyed, the strafer's bolt damage is at most **60%** of what it is with them standing (phase 1) |
| Flares matter | The ace takes at most a **third** of the strafer's missile hits (phases 2 and 3) |

**The bands, leviathan** *(My call)*:

| Band | Holds (sector 3, stock Wayfarer) |
|---|---|
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the three phases |
| Following it costs | The follower loses at least **30 hull a minute** to the cloud alone, averaged over the phases |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| The coil bites | In phase 3 the strafer loses at least as much hull to the body and the cloud together as in phase 2 |

**The bands, ringfort** *(My call)*:

| Band | Holds (sector 4, stock Wayfarer) |
|---|---|
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the three phases |
| The cannon lands on a drifter | At least **50%** of the shells fired at the strafer hurt it, in every phase |
| A dodge works | At most **15%** of the shells fired at the ace hurt it |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| Hurt, it gets harder | The strafer loses at least as much hull in phase 3 as in phase 2, and in phase 2 as in phase 1 |

**The bands, ovarch** *(My call)*:

| Band | Holds (sector 6, stock Wayfarer) |
|---|---|
| A drifter loses its ship | The strafer loses at least **40 hull a minute**, averaged over the three phases |
| Hanging back doesn't save you | The far strafer loses at least **25 hull a minute**, averaged over the three phases |
| The ace comes through | The ace loses at most **10 hull a minute** in every phase |
| The stream lands on a drifter | It crosses the strafer on at least **50%** of its streams |
| A dodge works | It crosses the ace on at most **15%** of its streams |
| The stream bites | In phase 3 the strafer loses at least as much hull as in phase 2 |

**Why these numbers:** a first-meeting fight with any of these bosses runs about one and a half to two minutes for a
stock Wayfarer. At 40 a minute the strafer loses most or all of its 100 hull in a fight; at 10 a minute the ace
finishes with most of it. Today the strafer loses 0 against all four. The ovarch's far strafer is held lower (25):
hanging back should cost, but a player out there also deals less. *(My call)*

**Watched failing first:** each PR's harness is written and run against today's boss before anything changes. The
strafer bands fail there, and the PR records the before and after numbers.

The test prints its table (pilot, phase, each source's damage and hull lost a minute), so each PR can show it.

## Delivery

Four PRs, the dreadnought first. *(Owner: the order of the first two; My call: the ringfort and the ovarch after
them)*

1. **Bosses 1: the dreadnought reworked:** the tracking beam, the broadside batteries (role, design, mounts, AI,
   entry), the salvos, the wider last phase; its harness and bands; the existing dreadnought and variant tests
   updated where they pinned what changed; CHANGELOG entries; a "Built: PR 1" section here.
2. **Bosses 2: the leviathan reworked:** the leading charge, the spit, the acid cloud, the body's hurt, the coil; its
   harness and bands; its entry; CHANGELOG entries; a "Built: PR 2" section here. Built in a separate session after
   PR 1 merges. *(Owner)*
3. **Bosses 3: the ringfort reworked:** the core's flak cannon (its act, its shells, its look in the caps, its tell),
   the turret curve checked against the bands; its harness and bands; its entry; the Encounters show still staging it
   at every variant; CHANGELOG entries; a "Built: PR 3" section here. It needs PR 1's harness, and merges after PR 1.
4. **Bosses 4: the ovarch reworked:** the lobs and their clouds, the shoals sent at the player, the sooner hatch, the
   stream; its harness and bands; its entry; CHANGELOG entries; a "Built: PR 4" section here. Built in its own
   session after PR 2's acid cloud (its puffs and globs) lands on main.

## Left to the builder

- Every number marked "about", tuned to the bands. Each PR records what it settled on and why.
- The batteries' design (two casemate designs, their barrels), and the tubes' and batteries' exact positions on each
  hull design, clear of the turrets, vents, windows and the hit boxes' faces.
- Whether a volley needs a wider spread or faster bolts to land, if the plain one can't meet its band.
- The pilots' exact flying, within what this document says each one does.
- The glob's and the puff's look (an acid green in the ovarch's acid's colour, if it reads), and whether they need a
  sound.
- The ringfort's cannon: its drum and barrel's exact shapes in the caps, how the renderer turns the group to its aim,
  and whether its hit boxes need to grow for the drum.
- The ovarch's stream: its sweep's plane when the player is still (no motion to sweep along: a plane through the line
  to them, drawn from its own fork), and its particles.
- How the ovarch's lead reads the player's acceleration (the velocity change over the last step, or a short average
  of it), within what its section says.
- Anything marked *(My call)*, changed with a reason in the PR.

## Calls the owner approved

Decided by the owner and not repeated here: at first just the dreadnought and the leviathan, then the ringfort and
the ovarch added; health stays; the dreadnought's batteries, then missile salvos in its later phase; the leviathan's
acid cloud behind it; a node harness with a strafer and a good dodger; the dreadnought first. On the ringfort: a flak
cannon in its middle, looking the station's own; its mines stay; its turrets faster as it is hurt. On the ovarch:
lobbed acid bursting into lingering clouds (the leviathan's), shoals sent at the player as they are born, eggs that
hatch sooner, a long sweeping stream in phase 3, health as it is.

The designer's calls, approved with the document on 2026-11-24:

1. **The beam tracks** at a capped speed across its line, about 55 (a stock Wayfarer cruises at 60), from the charge
   through the last pass. The old anti-goal "a beam that tracks you" goes.
2. **The new part is the role `broadside`** ("Broadside battery"), since `battery` is the ground missile battery.
3. **The batteries:** four, two a flank; armoured, about 120 hull, no shield, not guards; firing within 60° of their
   flank, in volleys with rests, faster by phase.
4. **The salvos** from phase 2, 3 missiles about every 9 s (7 s in phase 3), the enemy's standard missiles, from tubes
   on the spine.
5. **The last phase's arc** about 120°.
6. **The leviathan's** leading charge (about 6 s long), its acid spit (globs that can be shot down), its body hurting
   to touch, and its coil in phase 3.
7. **The cloud's numbers:** a puff every 20 units of travel, 18 across, fading over 4 s, 12 a second inside.
8. **The harness:** the first sector each boss comes in (the dreadnought 1, the leviathan 3), a stock Wayfarer, 60 s
   a phase over six seeds; the strafer, the ace and (leviathan) the follower behind its tail; the bands above.
9. **Semver:** minor, in each PR.
10. **The coil** is the head, body and fresh cloud sweeping round the player in a tight boosted circle, not a ring of
    body: the body is too short and the boss is at its ship bound.
11. **The ringfort's turret curve stays:** the owner agreed to reverse it on the reading that it slowed, but it
    already quickens (0.9, 0.63, 0.45 s), which is what was asked for.
12. **The ringfort's cannon** is built into both of the core's caps, one weapon fired from the cap on the player's side;
    a flak shell (the player's flak cannon's) about every 3 s times the phase's `fire`, at about 200, reaching about
    650, bursting at the player's intercept; a 0.8 s muzzle glow as its tell; holding fire inside its radius (the
    pulse's ground); one look, no draws.
13. **The ovarch's lobs** in every phase, about every 6, 5 and 4 s, out to about 650, at about 180, leading along the
    player's turn: the leviathan's glob, larger, bursting into 7 of its unchanged puffs packed about 36 across; they
    can be shot down.
14. **The ovarch's shoal** starts in its run as it is born; **its eggs** hatch after about 1.5 s.
15. **The ovarch's stream:** about 2.5 s long, out to about 450, sweeping from 20° behind the player along their
    motion at about 30°/s in a plane fixed as it starts, about 25 once a stream; rocks stop it; it has bands of its own
    for landing and for the dodge.
16. **The harness** for both: their first sectors (the ringfort 4, the ovarch 6); the ovarch's strafer at its 260 and
    a far strafer at 500; the bands above.
17. **Semver:** minor, in PRs 3 and 4 too.

## Built: PR 1

- **The harness**, at sector 1's damage scale, 60 s a phase over six seeds (damage taken, hull lost, beam hits of
  passes, bolt and missile hits, each a minute):

  | pilot, phase | before: taken | hull | beam | bolts | after: taken | hull | beam | bolts | missiles |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | strafer 1 | 29 | 0 | 0.3/5 | 2.3 | 222 | 55 | 2.8/5 | 15.7 | 0 |
  | strafer 2 | 18 | 0 | 0/6 | 3.0 | 524 | 260 | 3.5/6 | 25.0 | 12 |
  | strafer 3 | 23 | 0 | 0/10 | 3.8 | 712 | 462 | 5.0/10 | 36.2 | 15 |
  | ace 1 | ≈0 | 0 | 0/5 | ≈0 | 15 | 0 | 0/5 | 2.5 | 0 |
  | ace 2 | ≈1 | 0 | 0/6 | ≈0 | 38 | 0 | 0/6 | 2.3 | 1.3 |
  | ace 3 | ≈1 | 0 | 0/10 | ≈0 | 25 | 0 | 0/10 | 4.2 | 0 |

  With its batteries destroyed the strafer takes 2.7 bolts a minute in phase 1 (15.7 with them standing). Before,
  the code failed the beam, strafer-hull, batteries and missiles bands; every band passes now.
- **The beam band is 40%, not 50%; `BEAM_TRACK` stays 55.** At 55 the beam lands on 56%, 58% and 50% of the
  strafer's passes. Phase 3 sits on the 50% line, and with the batteries at their first stations phase 1 landed
  44%: the share moves a few points with changes elsewhere in the fight, because the strafer escapes whenever its
  circle happens to run square to the beam's plane, as "The dreadnought" above says it does. Only a cap of 58
  cleared 50% with margin. A test pins the approved rule (Call 1, the anti-goal): a stock ship cruising square
  across the line, without boost, gets clear. It holds up to a cap of 55 and fails from 56, so the cap stays and
  the band, my call, moves. (A build at 60 was reviewed and reverted for breaking that rule.)
- **What it settled on, against the other "about" numbers:**
  - **Volleys of 3 bolts, resting 3 s** (about 4 and 2 in the design), and **salvos every 15 s and 12 s** (about 9
    and 7). At the design's numbers the strafer lost 112, 502 and 770 hull a minute, so a pilot who never dodges
    died in the first half of phase 2 at sector 1. It still loses 55, 260 and 462: a pilot who never dodges or
    flares dies in the fight's later phases, and the ace loses none.
  - **The batteries' bolts fly at 420 with a 1° spread** (an enemy bolt: 260 and 4°), set by the role's own
    `boltSpeed` and `spread` in `ROLE_STATS`, which `fireEnemy` reads. At the enemy bolt's numbers a volley at 400
    landed about 1.3% of its bolts, under the batteries' band whatever the volley's size.
  - **A salvo goes only at a visible player within 650** (`SALVO_REACH`, the batteries' range). Further off, it
    waits ready and goes as they come back.
  - **The beam's arc is set as its charge starts** (`ai.arc`), so a phase that begins mid-beam doesn't move its line.
- **The batteries:**
  - **They face out**, like the vents: barrels along their mount's normal at rest, and aiming with the hull's up as
    their up. As first built they were upright, like the turrets, and aimed with their mount's normal as up. That
    normal is the centre of their own cone, so they flipped 180° about their barrels as a player crossed straight
    out from them.
  - **Their designs:** a casemate (a wedge-fronted block, three barrels abreast, on a back plate) or a sponson (a
    drum in a collar, two long barrels one over the other). It is one design function with two looks, and all four
    on a hull share one.
  - **They sit at 0.25 and 0.47 of the hull from the prow, 0.25 under the flank's middle.** At 0.3 and 0.55 the aft
    pair's bounding spheres overlapped the belly turrets' on monitor hulls. They are appended after the vents, so the
    turrets' and vents' looks are drawn as before (the first 16 looks' designs and radii are pinned).
  - **A battery's eye** flares over the half second before each volley, only while it could fire, and stays lit
    through the volley. A stun, or a player leaving its flank, cuts a volley short and starts its rest.
- **The tubes** are the plan's `guns`: three on the spine at −0.22, −0.17 and −0.12 of its length from the middle,
  each under a dark hatch laid on the tapered top of the hull (or a monitor's spine). The dreadnought fires no bolts
  of its own, so `launchEnemyMissiles` fires a missile from each. A salvo due as a charge starts goes the step
  after, so the beam's tell is never hidden under a launch.
- **Its words:** the phase-2 note is "MISSILES ARMED" (it was "BEAM OVERCHARGED", from before the salvos). The entry
  tells of the tracking beam, the batteries and the salvos, and the tip of turning square or boosting, of flares and
  of its flanks. The batteries have their own part entry, and there are 16 variants (the batteries' two designs
  double them).

## Built: PR 2

- **The harness**, at sector 3's damage scale (1.12×), 60 s a phase over six seeds (damage taken and hull lost a
  minute, and the sources a drifter's and a chaser's come from):

  | pilot, phase | before: taken | hull | after: taken | hull | from |
  | --- | --- | --- | --- | --- | --- |
  | strafer 1 | 0 | 0 | 316 | 12 | bites 168, globs 148 (12 hull) |
  | strafer 2 | 0 | 0 | 460 | 40 | bites 190, globs 269 (40 hull) |
  | strafer 3 | 3 | 0 | 516 | 112 | bites 118 (20 hull), globs 393 (92 hull) |
  | ace 1 | 0 | 0 | 0 | 0 | — |
  | ace 2 | 0 | 0 | 7 | 0 | globs |
  | ace 3 | 0 | 0 | 59 | 1 | globs 49, bites 6, spores 4 |
  | follower 1 | 0 | 0 | 279 | 83 | cloud 154 (32 hull), globs 110 (45 hull), body 9 |
  | follower 2 | 0 | 0 | 311 | 132 | cloud 178 (72 hull), globs 117 (56 hull), body 16 (5 hull) |
  | follower 3 | 7 | 0 | 719 | 521 | globs 478 (399 hull), bites 157 (82 hull), cloud 81 (40 hull) |

  Both columns are on the dreadnought's shared harness (`tests/fightkit.js`), the boss held in its phase. The strafer
  loses 54.6 hull a minute averaged over the phases, the follower 48.1 to the cloud alone, and the ace at most 1.1 in
  any phase. Before, every band but the ace's and the coil's failed.
- **What it settled on, against the "about" numbers:**
  - **Its charge** leads with `leadCurve`, which follows a player who is turning (their turn read from how their
    ship turns, so a bite's or the body's shove reads as no turn), not `leadTarget`, and it steers its *flight* onto that point rather than its nose: its
    velocity trails its nose as it turns, and a charge that only pointed its nose passed 25 to 60 off. Now nearly
    every charge in phases 1 and 2 bites a player who only circles. `STRIKE_TIME` is 6.
  - *(Its spit, its bite, its cloud's cling and the coil's rests are replaced by `2026-12-08-boss-offence-design.md`'s
    Built: PR 2.)*
  - **The spit** is every 6, 5 and 4 s within 500, first 3 s after it arrives, its timer running through charges:
    five globs at 80, 2.5° apart along the player's path across the lead, living 6 s, hitting within 4 of a ship,
    `MAX_GLOBS` 16. **Each glob hurts 13** (about 10 in the design): at 10 the strafer lost 28 hull a minute, at 12
    37, under its band. A slow glob fired from 200 rarely lands on a player who drifts (5–10% of spits from past 120): over
    its 3 s flight they drift 30 off any lead. Its globs land from the coil's range and in the spit that follows a
    bite.
  - **The cloud** is a puff every 20 of the head's travel, 18 across, 12 a second inside, `MAX_PUFFS` 48, but it
    **fades over 5 s** (about 4): at 4 s the follower lost 21 hull a minute to it, at 4.5 s 30, on the edge of its
    band.
  - **Its body** hurts 12 and shoves 30, a segment resting 1 s after it hurts.
  - **The coil:** phase 3's cooldown is 6 s and its range 70, the coil's ring (it no longer weaves there). The whole
    phase flies by the coil's flight, turning at 1.6 rad/s with its boost never running out, its charges from the
    coil included: at its usual 0.85 a charge from the coil swung wide and missed. Its path trails its nose, so it
    holds about 85 out round a still player and about 80 to 90 round one cruising at 60. A circle of 70 round a
    player at 60 would need about 3.9 rad/s on the side going against them. The phase-3 note reads COILING.
- **The bands that measure less than they say.** A drifter's hull comes mostly in phase 3 (112 a minute; 12 and 40
  in phases 1 and 2): a bite and its spit land about every 11 s, and a stock shield refills between them. The coil
  band, "at least as much hull to the body and the cloud in phase 3 as in phase 2", holds near zero (0.1 hull a minute in phase 2, 0.3 in phase 3): a drifter fights
  from the side in phase 2, and in phase 3 it circles the coil rather than holding a line through it, so it never
  meets either. The coil bites through its charge and spit instead.
- **The arena** is empty (`bare`, as the dreadnought's harness has it): no field, hulks or bodies, so a pilot that
  drifts far is never hurt by a star's heat and counted against the boss.
- **The pilots:** the strafer circles the head about the dreadnought harness's axis at its phase's range. The ace
  also shoots the spores. The follower keeps the path it watched the head fly, since the boss's own trail ends at its
  tail, and lets its boost go when it runs dry so it can boost again.
- **The fight test's pilot** aims on the lead (`pilot(sim, { lead: true })`): the coil sweeps its nodes round a pilot
  too fast for one that aims straight at them.
- **Its look:** globs are acid-green, wobbling as they fly, in the ovarch's acid's colour. The cloud is one
  instanced mesh of additive puffs, shrinking and thinning as they fade. A spit flings acid at its jaws with the
  acid spray's sound, and a body hit sparks. The entry tells of the leading charge, the spit, the cloud, the body
  and the coil, and the tip of fighting it from the side, shooting its globs, keeping out of its wake and breaking
  away from the coil early.

## Built: PR 3 (the ringfort)

- **The harness** (`tests/ringfortfight.test.js`, on PR 1's `fightkit.js`), at sector 4's damage scale, 60 s a phase
  over six seeds (damage taken, hull lost, shells that landed of those fired, bolt hits, each a minute):

  | pilot, phase | before: taken | hull | shells | bolts | after: taken | hull | shells | bolts |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | strafer 1 | 9 | 0 | 0/0 | 1.3 | 120 | 17 | 19/19 | 1.3 |
  | strafer 2 | 22 | 0 | 0/0 | 3.2 | 180 | 80 | 27/27 | 3.2 |
  | strafer 3 | 25 | 0 | 0/0 | 3.5 | 240 | 140 | 37/38 | 3.5 |
  | ace 1 | 24 | 0 | 0/0 | 3.3 | 10 | 0 | 0.2/19 | 1.3 |
  | ace 2 | 51 | 0 | 0/0 | 7.2 | 7 | 0 | 0/27 | 1.0 |
  | ace 3 | 45 | 0 | 0/0 | 6.3 | 2 | 0 | 0/38 | 0.3 |

  Before, the code failed the strafer-hull and both shell bands; every band passes now. The strafer loses 79 hull a
  minute on average, rising with each phase. The ace's jinks (square to its motion and the line to the core, for
  1.5 s as each shell leaves, spotted by the cannon's clock jumping back up) also take it off its run at the turrets,
  so it now takes fewer turret bolts than before. The kit gained a per-fight `mind` for its pilots, the ace's
  ringfort branch, and the `shells` and `landed` tallies (a landed shell is not counted among the bolts).
- **The cannon** (its damage raised to 11 by `2026-12-08-boss-offence-design.md`, "Built: PR 5"): `CORE_FLAK` in `ai.js`: a shell every **3 s** times the phase's `fire` (3, 2.1, 1.5 s), a **0.8 s**
  tell, speed **200**, reach **650**, `blast` **28**, `fuse` **10**. The fort's act `flak` (`fortCannon`,
  `aimFortCannon`, `cannonAim`, `cannonMuzzle` in `ai.js`) fires through `sendFlak` in `world.js`, which the player's
  `launchFlak` now uses too, so the two shells are one code path.
- **Damage moved from about 16 to 6** times the damage scale. A shield refills only 3 s after its last hit, so a
  shell every 3 s or less never lets it start, and at 16 the strafer lost about 200, 340 and 500 hull a minute by
  phase. At 6 it loses 17, 80 and 140 (79 on average, about twice the band's 40), and the ace none. At 7 the average
  was about 107, too steep for a first meeting. *(The 16 and the 7 measured with a prototype pilot before PR 1's
  harness landed; the 6 with the harness.)*
- **Its look:** each cap's cannon is an armoured drum seated into the cap's face (its centre 0.8 of its radius above
  it), banded dark as the core is, with a wide dark barrel long enough to reach past the cap's corners, and a glowing
  muzzle ring (`fortCannons` in `shipplan.js`). Its parts carry `cannon` (0, 1) and are drawn in a group of their own
  per cap, turned about the drum's centre to the sim's aim (`setCannon` in `ships.js`); the muzzle has its own glow
  material, so the belt's tell and the cannon's never light each other. The drums' hit boxes join the core's. One
  look for both designs; no draws, so every seed's ringfort is as before (pinned by a test against the values at
  ab7d88e).
- **Its aim** *(My call, from the review)*: each cannon's aim is held in the fort's own frame, so the idle one turns
  with the fort. It dips at most its `droop` below its cap's face (about 11°: the most whose barrel clears the cap's
  corners), so the barrel is never drawn through its own cap; a player who would need it lower gets a shell along
  its lowest aim, on their heading. Seen from 400 out, a player crossing the middle plane needs a few degrees of it.
  The intercept is led from the pivot with the barrel's head start, so a shell leaving the muzzle meets it exactly.
- **A shell and a sowing due in one step:** the shell goes first and the sowing the step after *(My call)*. The
  design said a shell yields to a sowing; the cannon's clock is the short one, and a sowing a step late is unseen.
  The pulse fires only inside the fort's radius, where the cannon holds, so the two never meet.
- **The turret curve** is unchanged (0.9, 0.63, 0.45 s), as is everything else of the fort's.
- **Its entry** names the cannon, and its tip says to change course once a shell leaves. That its cannon and turrets
  quicken as it is hurt stays in the description, with the rest of what its phases change ("Hurt, its rings turn
  faster and its guns fire faster"), rather than in the tip as the design had it *(My call)*: the tip keeps to what
  to do.

## Built: PR 4 (the ovarch)

- **The harness** (`tests/ovarchfight.test.js`, on PR 1's `fightkit.js`), at sector 6's damage scale (1.3×), 60 s a
  phase over six seeds (damage taken, hull lost, lobs that splashed the pilot of those lobbed, streams that crossed
  it of those streamed, the shoals' nips, damage from the acid cloud, other hits, each a minute; "before" had no
  nips or cloud tallies, so its hits hold the nips):

  | pilot, phase | before: taken | hull | streams | hits | after: taken | hull | lobs | streams | nips | cloud | hits |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | strafer 1 | 102 | 0 | 0/0 | 19.7 | 304 | 27 | 15/15 | 0/0 | 14.7 | 65 | 0 |
  | strafer 2 | 102 | 0 | 0/0 | 19.7 | 292 | 113 | 17/17 | 0/0 | 6.7 | 73 | 0 |
  | strafer 3 | 114 | 0 | 0/10 | 21.8 | 560 | 391 | 9/9 | 10/10 | 17.3 | 47 | 0 |
  | far 1 | 82 | 0 | 0/0 | 15.8 | 305 | 41 | 14/15 | 0/0 | 19.7 | 51 | 0 |
  | far 2 | 82 | 0 | 0/0 | 15.8 | 289 | 97 | 16/17 | 0/0 | 11.2 | 58 | 0 |
  | far 3 | 91 | 0 | 0/10 | 17.5 | 244 | 0 | 8/9 | 1/10 | 20.7 | 25 | 0 |
  | ace 1 | 16 | 0 | 0/0 | 3.0 | 10 | 0 | 0/15 | 0/0 | 1.8 | 0 | 0 |
  | ace 2 | 11 | 0 | 0/0 | 2.2 | 2 | 0 | 0/17 | 0/0 | 0.3 | 0 | 0 |
  | ace 3 | 62 | 0 | 0/10 | 4.5 | 7 | 0 | 0/9 | 0/10 | 1.3 | 0 | 0 |

  Before, the code failed the strafer, far strafer and stream-landing bands (its old spray crossed no one: "streams"
  there counts its sprays). Every band passes now: the strafer loses 177 hull a minute on average, the far strafer
  46, and the ace none. The kit gained the ovarch's ring (260), the far strafer (500), the ace's ovarch branch (a
  jink square to each new lob's line, flight along the stream's sweep axis, shooting the running fins and eggs), and
  the `lobs`, `splashed`, `streams`, `crossed`, `fins` (nips) and `cloud` (damage in steps with no hit) tallies.
- **The lob:** `ACID_LOB` in `ai.js`: first 2 s in, a 0.5 s tell, reach 650, speed 180, fuse 6, a splash of 10 over
  18, drawn twice a glob's size. It is the leviathan's `glob` with a `blast` (`isLob` in `world.js`), in the same
  pool and `MAX_GLOBS`, and it bursts through the flak shells' `burst` (kind `acid`), whether it meets the player or
  the wing, ends its life where it was led, is shot, or is caught in the player's blast. Its cloud is 7 of the
  leviathan's puffs (`splashAcid`), unchanged: 9 apart along the lob's flight, a way square to it and the third.
  Its lead is `leadCurve` along the turn the ovarch reads them flying (`readTurn`, the leviathan's).
- **Lobs every 4, 3.5 and 3.5 s by phase** (about 6, 5 and 4 in the design). A lob every 6 s lands on the strafer
  every time, but a stock shield refills 3 s after its last hit, so at the design's gaps the strafer lost 0, 0 and
  89 hull a minute and the far strafer none. The lob's rate is the ovarch's own number to raise (the puff is
  shared), so the rate moved, not the splash or the puff. At 3, 2.5 and 2 s it lost 264, 283 and 391.
- **One act a step, and the maw lights for one thing at a time** *(My call)*: the acts go spray, birth, clutch,
  lob, a due one waiting a step behind another. The lob's clock runs down no lower than its tell while its maw is
  lit for a stream or streaming, or while the player is out of sight or reach (the sac's rule), so in phase 3 it
  lobs about once a stream cycle (9 a minute).
- **The shoals** burst from the sac in their first run (`createShoal(fins, axis, mother)`), leaving together at
  their boost speed (that run is unstaggered). The sac lies behind the body, so each fin leaves along the line to
  the player turned just clear of the ovarch's body (`clearOf`), and steers round her through that run. Without
  that they rammed her back and stuck. Every fin nips a player who sits still in that first run.
- **The eggs** hatch 1.5 s after they leave, still 100–170 off (they fly faster to get there).
- **The stream:** `ACID_STREAM` in `ai.js`: 2.5 s, reach 450, starting 20° behind the player, sweeping at 30°/s,
  width 4, damage 25 once a stream. The world's `spray` act (`startStream`) fixes its start and its sweep's axis
  (the line to the player crossed with their motion across it, theirs less the ovarch's; with none, a way from the
  ovarch's own fork), and `traceStream` sweeps it each step, stops it at rocks (`hitsTerrain`, as the beam does) and
  hurts once. The ovarch holds still through it, its maw lit. It crosses the strafer on all of its streams and the
  ace on none. The old spray (`ACID_DAMAGE`, `ACID_REACH`, `ACID_CONE`) is gone.
- **Flares and a lob** *(My call, a ruling)*: a flare neither seeks a lob nor stops one. The flares redesign (#94)
  has flares seek threats that home or hunt (missiles on their thrower, leeches, spores, running needlefins), and
  what a flare stops in passing goes by ordnance kind: enemy bolts and mines are soaked, globs, eggs and flak shells
  are not. A lob is the leviathan's glob, which PR 2 ruled passes flares, so one ordnance kind keeps one rule and the
  leviathan's fight doesn't move; its answer is a change of course or a shot. Pinned by a test.
- **Its look:** a lob is the glob drawn twice as big, acid green, wobbling; its burst flings acid all round and a
  ring of the acid's glow (`acidBurst`), with no smoke; the stream is a few droplets a step along its line
  (`acidStream`), bending as it sweeps; the maw lights before a lob, before a stream and through it. The launch
  and the stream's start fling acid at the maw with the spit's sound; the burst has the burst's.
- **Its entry** tells of the lobs and their clouds, the shoals that run straight at you, and the stream sweeping
  across your path. Its tip says to change course once a lob leaves or shoot it down, meet a shoal head-on, and
  turn square to the stream's sweep and boost. "Get behind it when its maw lights" is gone: the stream sweeps.
- **From the review:** the stream starts, and a born shoal runs, at the player as the enemies see them (`target`:
  where they last saw them, still, while the player is cloaked or in a storm), as every other aim does. A lob that
  meets a rock, hulk or body bursts there, as a flak shell does: one rule, `goesOff`, for ordnance that goes off
  wherever it stops. The turn read (`readTurn`, the leviathan's too) forgets the player's rotation while it can't see
  them, so a turn made cloaked no longer reads as one step's spin on the first sight after (it read about 490, and
  111 half a second on, when a lob can first leave).
- **A test that moved:** the scripted kill in `tests/ovarch.test.js` now has 600 s, not 420. Its lobs fly down the
  pilot's line of fire and take its bolts, so the pilot is slower (seed 3: 444 s, from 331).
