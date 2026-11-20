# Flares and the penetration missile

Status: **approved** by the user (2026-11-20), who set the flares at level 5 to 12 and the breach time at level 1
to 10 s (level 5 at 14 s keeps the +4 the draft had: my call). Calls the user did not make are marked as mine. A fresh builder read it
first; its four questions (a boss's breach never running out, the guard's tear, the calls marked mine, lured
missiles that miss or pass the player) are settled here as my calls.

## Intent

The user asked for more modules and weapons and was unsure between two: "Flares to distract incoming missiles (also
blocks other projectiles by setting them off early, if collided)" and "Penetration missile - allows more primary
damage when penetration missile lands." They chose both. On the penetration missile they then said: its breach
"last forever on the smaller enemies, and timed on bigger ones (like bosses, or larger structures). It boosts all
weapon damages against them."

This is the second of three projects (weapon matchups, merged; these two items; then the hangar rework with a ship
preview and a codex).

Today nothing defends against a frigate's homing missiles or a minelayer's mines but shooting them down (a player
bolt passing within 1.5 of a missile or 2 of a mine destroys it) or flying clear; and no weapon sets up another.

**Goals.**
- **Flares:** a defensive module that pulls incoming homing missiles off you and soaks the shots that touch it.
- **The penetration missile:** a secondary whose hit marks a target so that everything you fire at it hurts more:
  a set-up weapon, the first that works with the rest of the loadout rather than beside it.
- Both bought and levelled in the hangar and equipped in the loadout like every other item.

**Non-goals.**
- Defence against beams (the sniper's, the dreadnought's): they are instant, nothing can be put in their way.
- Changing any existing weapon, enemy or price.
- The hangar's look (the next project).

**Anti-goals** (failure even if it works):
- **Flares as a shield.** They are a burst you time, not a wall: a flare stops one shot and burns out.
- **A breach that trivialises bosses.** On a boss it runs out; the fight still needs the boss's guards and armour.
- **An invisible breach.** A breached target must look breached, or the player cannot play around it.

## Approaches

1. **Flares a module, the penetration missile a secondary** (chosen; proposed by me, approved by the user). Flares
   are defensive and fit the E/F keys' press-and-cool-down; a module keeps the secondary slots for weapons. The
   penetration missile locks on like the seeker, the trigger players already know for a missile at one target.
2. **Flares a secondary with charges.** They would compete with weapons for the three secondary slots. Not taken.
3. **The breach permanently stripping armour, or only boosting the primary guns.** The user chose: permanent on
   small enemies, timed on big ones, boosting every weapon.

## The design

### Flares (a module, key E or F)

- **Use.** A press throws a fan of flares out behind the ship (my call: back and to the sides, so they fall away
  from the player's line of flight). The module then cools down; it has no running duration of its own (the flares
  burn on their own).
- **A flare.** A small bright burning point that drifts with the speed it was thrown at, slowing, and burns out
  after its life. It is not solid to ships and blocks nothing of the player's.
- **Lure.** While a flare burns, every enemy homing missile within the flare's lure radius of it turns to chase the
  nearest flare instead of the player. My calls, so that a flare works on a missile from any side, not only one
  chasing from behind:
  - a lured missile keeps its flare, and ignores the player: it no longer fuses on the player, so one coming from
    ahead passes the ship harmlessly on its way to the flare;
  - when its flare burns out (soaked by another shot, or at the end of its life) the lured missile is spent: it pops
    harmlessly where it is. A lured missile never comes back for the player, and one that overshoots and circles its
    flare (a frigate's missile turns wide) goes when the flare does.
- **Soak.** An enemy bolt, missile or mine that touches a flare goes off on it: a bolt stops, a missile bursts, a
  mine blows (its blast as usual, centred on the flare). The flare burns out with it. One flare, one shot.
- **What it never touches:** beams, a rammer's blast, creatures' attacks (a leech's latch, a jelly's ring, spores),
  ramming, the ground.
- **Numbers (my call; levels interpolate as every item does):**

  | | Level 1 | Level 5 |
  |---|---|---|
  | Flares per press | 6 | 12 |
  | Cooldown | 18 s | 10 s |
  | Burn time | 4 s | 6 s |
  | Lure radius | 250 | 350 |

  A flare's touch radius is 4 (about twice a missile's fuse, so a missile chasing it reaches it).
- **Read in play:** each flare a hot white-orange point with a short smoke trail; a soaked shot pops it in a small
  burst; a launch has its own sound (a hiss and pops). The HUD shows the module's cooldown like the others.
- **Hangar:** unlocked for 450 credits (my call: between repair, 400, and overdrive, 500).

### The penetration missile (a secondary, "hold to lock, release")

- **Use.** Exactly the seeker's trigger: hold on a target until the lock lands, release to fire one homing missile.
- **Its own hit.** Light damage, kinetic (a penetrator: strong on armour and creatures, weak on shields, by the
  matchups table). It hits ships and structures as the seeker does.
- **The breach.** The target it hits is breached: every hit the player deals to it is multiplied by the breach
  factor, on top of the matchups table, a ward and a boss's armour. "Every hit the player deals" means every weapon,
  the drone, the nova, and a fuel tank's or pod's blast the player set off (the user: "all weapon damages"); enemy
  fire on it is unchanged. The missile's own hit is not boosted by the breach it makes. The share of a boss's hull a
  guard's death tears off (12% today, past its shield and armour) is not a weapon hit and is not boosted (my call:
  the fight still turns on its guards). The code already names that tear a "breach": the builder renames one of the
  two.
- **Small and big targets.** On a small target the breach lasts until it dies. On a big one it lasts the breach
  time, and then the target shrugs off a new breach for as long as the one it had lasted; a penetration hit on a big
  target that is breached, or shrugging one off, deals its damage and breaches nothing (my call: a boss is breached
  at most half the time, whatever the missile's charges and recharge, so "timed" stays timed). Breaches never stack.
  Which is which
  (my call, from the user's "bosses, or larger structures"):
  - **Big:** the bosses (carrier, dreadnought, leviathan) and their parts (turrets, hangar bays, vents, nodes), the
    required ground targets (generator, ground flak gun, hive) and the silo.
  - **Small:** every other enemy (the raiders, gunboats included, and the creatures) and the other breakable
    structures (fuel tank, mast, spore pod).
  - This is data: each role and breakable structure says whether it is big, beside its class, so a new enemy or
    structure names it.
- **A leviathan's segment** passes the hit to its head as it passes damage: the head is breached.
- **Numbers (my call):**

  | | Level 1 | Level 5 |
  |---|---|---|
  | Damage | 20 | 35 |
  | Lock time | 0.9 s | 0.5 s |
  | Charges | 1 | 2 |
  | Recharge | 8 s | 5 s |
  | Breach factor | ×1.4 | ×1.6 |
  | Breach time (big targets) | 10 s | 14 s |

  The breach factor and time are the missile's level when it hit: a level-5 missile's breach is ×1.6.
- **Read in play:** a breached target wears a mark that is visible at range: a pulsing ring of jagged light around
  it (my call: in the hull colour, so it reads apart from the blue shield bubble); a timed one fades in its last
  second. The breaching hit itself has its own spark (a bright crack) and sound (a metallic punch).
- **Hangar:** unlocked for 550 credits (my call: between the lance, 600, and the EMP, 500); its card's matchup line
  reads from the table as every weapon's does.

### What it touches

- **Arsenal:** two new items, `flares` (module) and the penetration missile (secondary, kinetic); their prices;
  the loadout and hangar list them as they list every item.
- **Sim:** the flares (thrown, drifting, burning out, luring and soaking enemy shots); the penetration missile's
  launch and hit; a breach on each enemy and breakable structure (its factor, and its time left or forever), read
  wherever the player's damage lands (the same place the matchups table is applied).
- **View and sound:** flares, the breach mark, the breaching hit, the launch sound.
- **Saved progress** gains two unlockable items; older saves load as today (the items are simply not owned).

## Testing

- Flares: a press throws the level's count behind the ship and starts the cooldown; flares burn out after their
  life; a frigate's missile aimed at the player turns to a flare inside the lure radius and bursts on it, hurting
  neither the player nor the ship; a lured missile from ahead passes the player without fusing; a lured missile
  whose flare burns out pops harmlessly; enemy bolts and mines that touch a flare go off on it and burn it out; the
  player's own shots pass flares; beams are unaffected.
- The penetration missile: it locks and fires as the seeker; its hit deals kinetic damage by the matchups table;
  a small target is breached until it dies; a big one for the breach time, then shrugs one off for as long; a hit
  while it is breached or shrugging breaches nothing; a guard's death tears the same share as today; every
  player damage path (a primary's bolt, another missile, a blast, the lance, the drone, the nova, a tank's blast)
  is multiplied by the factor on a breached target, and enemy fire is not; a segment's hit breaches the head.
- Data: every role and breakable structure says big or small; both items have prices, stats and loadout rows.
- The existing pilots and sector tests still pass.

## Left to the builder

- The flare fan's exact pattern and throw speed, within "behind and to the sides".
- The breach mark's shape and the sounds, within the descriptions above.
- Where the breach lives on a ship and a structure, and how flares are pooled (the ordnance pool or their own).
