# The boss rework: the dreadnought and the leviathan

Designed 2026-11-24, from the owner's play. **Approved by the owner on 2026-11-24.** Each choice is marked *(Owner)*
when the owner made it and *(My call)* when the designer did; the designer's calls, gathered at the end, were approved
with the document. Two PRs: the dreadnought, then the leviathan. A builder check after approval settled three of the
designer's calls, marked so where they stand: the sector each boss is banded at, the coil's form, and where the
follower sits.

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

## Goals

1. **Both bosses land real hits on a player who doesn't dodge,** and still let a player who dodges well come through.
   *(Owner)*
2. **Health stays as it is:** every hull, shield and guard number of both bosses is unchanged. *(Owner)*
3. **The dreadnought gets a second weapon system:** broadside batteries, and in its later phase missile salvos.
   *(Owner)*
4. **The leviathan gets ways to hit:** a charge that leads, an acid spit, an acid cloud along its path that hurts a
   player who follows it, a body that hurts to touch, and a coil in its last phase. *(Owner: the cloud; My call: the
   rest)*
5. **Measured, not guessed:** a node harness flies scripted players past each boss and holds them inside bands this
   design defines. *(Owner: the test; My call: the pilots and the bands)*

## Non-goals

- **The other bosses.** The carrier, the ringfort and the ovarch don't change. *(Owner)*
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
- **A wall at the first meeting.** The dreadnought is in the boss pool from sector 1 (`BOSS_FROM` in `run.js`: "sectors
  1 and 2 draw from the gentler two"), so a run meets it in sector 1 or 2, and the leviathan from sector 3. Each is
  banded at the damage scale of the first sector it can come in (the dreadnought sector 1, 1.0×; the leviathan sector
  3, 1.12×) against a stock Wayfarer, so a new player's first meeting is the reference. *(My call)*

## Constraints

- **The sim stays deterministic and node-testable.** New draws come from the sim's own streams. The harness is a node
  test under `tests/`, with no DOM or WebGL.
- **Damage scales with the sector's damage scale** (`sim.difficulty.damage`), as every other boss damage does:
  the beam, the bites and the acid already do, and each new source multiplies by it too. With the difficulty curve
  (`2026-11-24-difficulty-curve-design.md`), that scale holds at sector 6's 1.3× from there on, so later sectors
  are at most 30% (the dreadnought) and 16% (the leviathan) harder through damage than the sector each is banded at.
- **Draw cost** (`2026-11-23-space-content-design.md`, Draw cost): nothing may exceed the leviathan's 17 ships.
  - The dreadnought becomes 11 ships: the hull, 4 turrets, 2 vents and 4 batteries. The batteries are one design
    (one look), as its turrets are.
  - The leviathan stays at 17 ships. Its globs and its acid cloud are each one InstancedMesh with a bounded count.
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
  boss's own streams. Runs are never saved mid-sector, so nothing stored changes.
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

### The harness *(Owner: the test; My call: the pilots and the bands)*

A node test for each boss (`tests/dreadnoughtfight.test.js` in PR 1, `tests/leviathanfight.test.js` in PR 2), with
its pilots and tallies in a test helper beside them.

**The fight:**

- An empty arena, with the boss spawned at the difficulty of the first sector it comes in (the dreadnought
  `difficulty(1)`, damage 1.0×; the leviathan `difficulty(3)`, 1.12×), its hull held at each phase in turn, so every
  phase is measured and none is skipped by the boss dying.
- A **stock Wayfarer** (hull 100, standard shield 100), mortal, its hull deepened so it never dies and its losses can
  be counted. Its real shield regenerates, so **hull lost** is what gets past the shield.
- 60 s a phase, over six seeds, from the same start.

**The pilots:**

- **The strafer:** circles the boss at about 400 (the leviathan: its phase's range) at cruise, never shooting, never
  reacting to anything. It stands for a player who drifts round a boss and doesn't read the tells.
- **The ace** reads every tell, as a good player does:
  - Dreadnought: as a charge starts, it turns square to the beam's plane (the arc's axis) and boosts until the sweep
    ends. Between beams, it shoots the batteries, the nearest standing one first, keeping its range. It carries
    flares (the flares module at level 1) and throws them when a missile homing on it is close.
  - Leviathan: at a charge it turns across the head's path and boosts. It shoots the globs coming for it, keeps out of
    the cloud, flies off the body, and leaves the coil as it tightens.
- **The follower** (leviathan only): sits on its path about 20 behind its last segment (about 100 behind its head),
  outside its body, as a player chasing it would. The cloud's numbers are tuned for a chaser there: the puffs it meets
  are about 1.5–2 s old at the leviathan's weaving speed, so they must still hurt at that age.

**What is tallied:** damage taken (before the shield) and hull lost a minute, each source on its own (the beam's
passes and how many landed, bolts, missiles, bites, globs, cloud, body).

**The bands, dreadnought** *(My call)*:

| Band | Holds (sector 1, stock Wayfarer) |
|---|---|
| The beam lands on a drifter | It lands on at least **50%** of the strafer's passes, in every phase |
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

**Why these numbers:** a first-meeting fight with either boss runs about one and a half to two minutes for a stock
Wayfarer. At 40 a minute the strafer loses most or all of its 100 hull in a fight; at 10 a minute the ace finishes
with most of it. Today the strafer loses 0 against both. *(My call)*

**Watched failing first:** each PR's harness is written and run against today's boss before anything changes. The
strafer bands fail there, and the PR records the before and after numbers.

The test prints its table (pilot, phase, each source's damage and hull lost a minute), so each PR can show it.

## Delivery

Two PRs, the dreadnought first. *(Owner)*

1. **Bosses 1: the dreadnought reworked:** the tracking beam, the broadside batteries (role, design, mounts, AI,
   entry), the salvos, the wider last phase; its harness and bands; the existing dreadnought and variant tests
   updated where they pinned what changed; CHANGELOG entries; a "Built: PR 1" section here.
2. **Bosses 2: the leviathan reworked:** the leading charge, the spit, the acid cloud, the body's hurt, the coil; its
   harness and bands; its entry; CHANGELOG entries; a "Built: PR 2" section here. Built in a separate session after
   PR 1 merges. *(Owner)*

## Left to the builder

- Every number marked "about", tuned to the bands. Each PR records what it settled on and why.
- The batteries' design (two casemate designs, their barrels), and the tubes' and batteries' exact positions on each
  hull design, clear of the turrets, vents, windows and the hit boxes' faces.
- Whether a volley needs a wider spread or faster bolts to land, if the plain one can't meet its band.
- The pilots' exact flying, within what this document says each one does.
- The glob's and the puff's look (an acid green in the ovarch's acid's colour, if it reads), and whether they need a
  sound.
- Anything marked *(My call)*, changed with a reason in the PR.

## Calls the owner approved

Decided by the owner and not repeated here: just these two bosses; health stays; the dreadnought's batteries, then
missile salvos in its later phase; the leviathan's acid cloud behind it; a node harness with a strafer and a good
dodger; two PRs, the dreadnought first.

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
