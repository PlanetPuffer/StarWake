# Weapon matchups: damage kinds against target classes

Status: **approved** by the user (2026-11-20). Calls the user did not make are marked as mine. A fresh builder read it first;
its three questions (does the seeker count, do bosses count, how big is the balance pass) are settled here as my
calls.

## Intent

The user asked for "some sort of system, where certain weapons are better against certain types of enemies
(structures, leeches, etc)". Today every weapon deals one number of damage that a target's shield takes first and
then its hull, whatever the weapon and whatever the target, so a loadout is chosen by fire rate and feel alone, and
nothing about an enemy tells you what to bring.

This is the first of three projects the user ordered: the matchups, then a new weapon or module (flares, or a
penetration missile that opens a target to more primary damage), then a reworked hangar and loadout with a ship
preview and a codex of what you have beaten, its weaknesses read from this system.

**Goals.**
- Each weapon is better against some kinds of target and worse against others, so the loadout is a choice.
- The player can learn the matchups: hits read differently when they are strong or weak, and the loadout says what
  each weapon is strong and weak against.
- The matchups are data the codex can show as an enemy's weaknesses, and that new weapons and enemies join by
  naming a kind or a class.

**Non-goals.**
- Enemy weapons against the player: unchanged. The player has no class.
- New weapons or enemies (the next project), and the hangar's look (the one after).
- Damage numbers floating over targets.

**Anti-goals** (failure even if it works):
- **A useless starter.** The pulse blasters you start with must stay a fair all-rounder.
- **A harder objective for the starting loadout.** The default loadout (the pulse blasters and the seeker missile
  in slot 1) must not take more damage than today to kill a required ground target or a boss.
- **A spreadsheet.** If a player needs a table to play, the feedback has failed.

## Approaches

1. **Damage kinds against target classes** (chosen; my call, the user handed me the how). Each weapon deals one
   kind of damage, each target has one class, its shield is a layer of its own, and one table of multipliers
   decides. One table, applied where damage is dealt; the codex reads weaknesses from it; a new weapon or enemy
   names its kind or class. It costs a balance pass.
2. **A special effect per pairing** (scatter knocks leeches off, rail ignores a gunboat's armour, flak shreds spore
   clouds). Flavourful, but bespoke code for every pairing, growing with each weapon and enemy, and nothing the
   codex can describe consistently. Not taken; a weapon may still have its own behaviour, as the rail's pierce and
   the EMP's stun already are.
3. **Shields against hulls only.** The smallest change, but it says nothing about structures or leeches, which the
   user named. Not taken; it survives as the shield layer of approach 1.

## The design (my calls)

### Kinds

| Kind | Weapons |
|------|---------|
| Energy | Pulse blasters, Lance, Wingman drone, Nova shield's shockwave |
| Kinetic | Scatter gun, Rail driver |
| Explosive | Seeker missile, Swarm pod, Flak cannon, Mine dropper, a fuel tank's or spore pod's blast |

The EMP deals no damage and stays outside the table: its stun is its own. Crashes, the ground, lava, star heat and
anything else that is not a weapon are untyped and take no multiplier.

### Classes

| Class | Who |
|-------|-----|
| Light | dart, strafer, sniper, minelayer, frigate, shielder, rammer |
| Armoured | gunboat, carrier, dreadnought, and a boss's turrets, hangars and vents |
| Creature | leech, jelly, spore, mimic, hive, the leviathan and its segments and nodes, a spore pod |
| Structure | generator, the ground flak gun, fuel tank, mast, silo |

Walls, bunkers, bone spires and the landmark never break, so they need no class. A leviathan's segment passes its
share to the head, which takes it as a creature.

### The table

A hit's damage is multiplied by the entry for its kind against the layer it lands on: the target's shield while
it has one, then its class.

| | Shield | Light | Armoured | Creature | Structure |
|---|---|---|---|---|---|
| **Energy** | ×1.5 | ×1.25 | ×1 | ×1 | ×1 |
| **Kinetic** | ×0.75 | ×1 | ×1.25 | ×1.5 | ×1 |
| **Explosive** | ×1 | ×0.75 | ×1.5 | ×1 | ×1.5 |

- **Weaknesses hit hard, resistances only mildly:** nothing above ×1.5 or below ×0.75. A wrong weapon is slower,
  never hopeless.
- **Each kind has a job:** energy is the all-rounder, weak to nothing and best against shields and fighters (the
  starter's job); kinetic breaks armour and tears creatures (scatter is the leech killer) but plinks off shields;
  explosive cracks structures and heavies but is wasted on nimble fighters.
- **The objective for the starter:** no entry the default loadout meets on a required target or a boss is below
  ×1. A generator (shield 120, hull 320) takes the pulse blasters 400 damage-units of fire instead of 440; the
  ground flak gun and the hive take the same as today, the carrier a little less (its shield), and the seeker hits the carrier and its
  hangars harder. A kinetic loadout takes about 9% longer on a generator (its shield); an explosive one is quicker.
- **The table is the whole balance pass** (my call): no weapon's or enemy's numbers change. Other loadouts do get
  slower against some targets today's game gives them for free, as scatter and rail against shielded fighters and
  missiles against light ships: that is the matchup. A time-to-kill report of every weapon against every class is
  kept with the tests for the record; retuning, if play asks for it, comes after the user has flown it.
- **Split across the layers.** A hit that breaks a shield carries the rest into the hull at the hull's multiplier:
  the raw damage left after the shield, not the shield-scaled amount. `applyDamage` takes the two multipliers and
  does the split, so every caller gets it right.
- **What stacks:** the table multiplies with what is there today (a shield drone's ward, a boss's armour while its
  guards stand, a blast's fall-off). A ward is not a shield layer: a warded light ship takes the light entry times
  the ward. Difficulty scaling of enemy damage is untouched.

### Where it applies

Every hit the player's weapons deal, through the paths that exist: bolts (primaries and the drone), missiles,
beams (the lance), blasts (flak, mines, the nova, a tank's or pod's blast), and structures. Each shot, missile,
beam and blast carries its kind from the weapon that made it; the hit looks up the target's class. Enemy fire
carries no kind and takes no multiplier, so enemy damage to the player and to each other is unchanged. A tank's
blast is the player's and explosive against enemies and structures, and untyped against the player.

### Reading it in play

- **Hits.** The hit event says whether the hit was strong (above 1), weak (below 1) or neither, by the entry of
  the layer it landed on first (the shield's while it had one). A
  strong hit throws a bigger, hotter spark and a sharper hit sound; a weak hit a small grey puff and a duller one.
  A shield hit keeps its bubble flash, strong or weak as the shield entry says.
- **The loadout.** Each weapon's row and card says what it is strong and weak against in one line, from the table:
  "Strong vs shields, light ships · Weak vs armour". The hangar's item cards say the same. (The next project but
  one restyles both screens; this one adds the line.)
- **The codex.** Not built here, but the classes and the table are exported so that an enemy's weaknesses ("Weak
  to kinetic and explosive") are read from them, not written by hand.

### Data

- Each weapon in the arsenal names its kind; each enemy role and breakable structure names its class.
- The table lives in one module beside the damage model, with a lookup the sim, the UI and later the codex share.
- A weapon or role without a kind or class is a programming error, caught by a test that walks every weapon, role
  and breakable structure.

## Testing

- The table: every weapon has a kind, every damaging role and breakable structure a class; the starter's
  multipliers are never below 1 against shields, required targets, bosses and their parts (the seeker is ×0.75 on light ships, which
  is its matchup).
- The split: a hit that breaks a shield carries its raw remainder into the hull at the hull's multiplier.
- Each path: a bolt, a missile, a lance beam, a flak blast, a mine, the nova and a tank's blast each deal their
  kind's multiplier to a target of a known class (and a structure); enemy fire on the player is unchanged.
- The objective: no table entry the default loadout's weapons meet on a required ground target, a boss or a
  boss's part is below ×1, so none takes more damage to kill than today.
- The report: the damage each weapon takes to kill each role, today's and with the table, written by a test.
- Feedback: hit events carry strong, weak or neither as the table says; the loadout line reads from the table.
- The existing pilots and sector tests still pass.

## Left to the builder

- The spark and sound treatments, within "bigger and hotter" and "small and grey".
- Where the kind travels on a shot, missile, beam and blast, and how the hit finds a class.
- The wording of the loadout line beyond the example.
