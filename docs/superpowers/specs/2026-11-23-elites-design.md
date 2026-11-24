# Elites: enemy ships armed from your own roster, with flares

Designed 2026-11-23, after the routes work. The owner has not been asked about any of the choices below: each one is
the designer's, marked *(my call)*, and listed under "Calls for the owner to check". Three PRs, in order.

## Intent

The owner's words: "you mentioned elite flightships? Were those implemented? Could they use more weapons, such as
flares to distract our missiles? And each equipped with a weapon/secondary from our equipment roster."

**What exists today (checked in the code).** Elites are only partly there, and only as numbers:
- **The elite twist** (`src/sim/twists.js`, `planWaves` in `src/sim/run.js`): a sector's last wave is `ELITE_SHARE`
  (60%) of its size, every group `elite`. `src/sim/world.js` gives each one `ELITE_HULL` (×2 hull and shield, via
  `toughen`) and `ELITE_FIRE` (its role's `fireInterval` ×0.6). Nothing else changes: same weapons, same AI.
- **The bounty twist** adds one ace (`ACE_ROLES`: gunboat, frigate, sniper or strafer) with ×4 hull and shield and a
  name from `ACE_NAMES`, marked on the HUD. It is not flagged `elite`, so it does not fire faster.
- **On screen** an elite looks like any other ship of its role. Only the phase line ("ELITE WAVE 3/3") says so.
- **No enemy uses flares.** `lureMissiles` lures only `owner: 'enemy'` missiles, so your missiles are never decoyed.

The why: today an elite is a damage sponge. The owner wants it to fight like you do, with the kit you know, and to
answer your missiles the way your flares answer theirs.

## Goals

1. **Elites carry a kit from your roster** (`ITEMS` in `src/sim/arsenal.js`): a primary and a secondary that suit
   the role, run by the same code as yours and fired by AI rules per secondary.
2. **Aces carry more:** a primary, two secondaries and one support item.
3. **Elites and aces throw flares** at your homing missiles, as yours do at theirs, with limited charges and a tell.
4. **Elites appear outside the twist:** from sector 4, a wave may carry one. The elite twist stays as the dense
   version.
5. **Elites are readable:** a tell on the hull, their kit named on the HUD, and a record in the Encounters tab.
6. **An elite pays:** a guaranteed chip and extra score. Aces keep their bounty.

## Non-goals

- **No new roster items,** and no change to what the player's items do.
- **No enemy cloak, wingman drone or penetration missile.** *(My call.)* A cloaked enemy needs a "find it" mechanic
  the targeting does not have; `sim.drone` is the player's only; a penetrator would need a breach on the player, and
  `makeShip` keeps the player's unbreached. Each could be its own later design.
- **No kits for creatures, bosses, boss parts, ground targets or carrier fighters.** *(My call.)* Creatures in an
  elite wave keep the ×2 hull only.
- **No elites on planet surfaces.** Twists already play out in space only (`twist = terrain ? null : …`).
- **Enemy fire stays untyped.** Matchups (`src/sim/matchups.js`) multiply only the player's weapons; a kit changes
  the shape of an elite's fire, not how your shield and hull take it.
- **No new Encounters ids.** The tab's count still follows `ENCOUNTER_IDS`.

## Anti-goals: failures even if everything works

- **One elite as a death sentence.** A lone elite at sector 4 against a starting loadout must be a fight you usually
  win. Its damage per second stays within about 1.5× its role's.
- **A missile build made useless.** Flares have few charges and a cooldown longer than a flare's burn, so baiting
  always works.
- **A shot you could not see coming.** Every enemy secondary has a tell before it hurts.
- **A field of elites all firing secondaries at once.** The dense twist wave must still read shot by shot.
- **An elite you cannot tell from a boss.** Pale gold is already the bosses' type colour.

## Constraints

- The sim stays node-testable with no DOM or WebGL, and the run stays reproducible from its seed and route. Kits are
  planned data, drawn from their own fork so today's wave plans do not shift.
- One weapon implementation per item. The fix is to make the player's firing code take a shooter; copying it into
  enemy-only versions is a patch. `stepSecondary` (`src/sim/weapons.js`) and `createPrimary`/`primaryShot`
  (`src/sim/guns.js`) are already pure and owner-free. The world's `fireSecondary`, `launchMissiles`, `fireLance`,
  `launchFlak`, `dropMine`, `pulse` and `throwFlares` all read `player` directly; these are what change.
- No import cycles (`tests/imports.test.js`). Three.js 0.170, ES modules, `node --test`, no new dependencies.
- Pools stay preallocated: `MAX_ORDNANCE` 160, `MAX_FLARES` 32, `MAX_ENEMIES` 8.
- Each PR has a CHANGELOG `[Unreleased]` entry, and the README is updated where it describes enemies and twists.
- **Semver:** new behaviour, backward compatible. Each PR implies a **minor** bump. PR 3 adds a key to the save; old
  saves load with it empty.

## Approaches

- **How elites are armed:**
  - **A. Kits from the roster, run by the player's code with owner `enemy`. Picked.** It is what the owner asked
    for, the player already knows each item's tell, and the answers carry over for free. Your flares already lure
    every `owner: 'enemy'` missile, and your bolts already shoot down enemy missiles and mines (`collideBolts`).
  - B. Bespoke elite weapons per role. Cheaper per role, but it duplicates the arsenal and does not answer "from our
    equipment roster".
  - C. Keep elites as stats and only add flares. Cheapest, but an elite still fights like its role.
- **When an elite throws flares:**
  - **A. When one of your missiles closes on it. Picked.** It rewards the bait: one missile draws the throw.
  - B. When your lock lands. You would lose the missile before it flies, and baiting is impossible.
  - C. On a timer. You cannot read it, and it wastes charges.

## The design

### Kits

A kit is `{ primary, secondaries: [...], support, level }` on a wave group, planned by `planWaves` from a `kits` fork
of the seed. Each role draws from its row of one `KITS` table (a new module beside `arsenal.js`). *(My call: the
whole table.)*

| Role | Primary | Secondary, one of | Why it fits |
|---|---|---|---|
| Dart | Pulse blasters, in place of its bolts | Mine dropper, flak cannon | It dives, fires and breaks away: flak on the dive, a mine as it leaves |
| Strafer | Pulse blasters or scatter gun | Seeker, EMP burst, flak cannon | It circles at 90–120, inside the scatter's 300 and the EMP's 150 |
| Gunboat | Rail driver or pulse blasters, from its turrets | Swarm pod, seeker, flak cannon | It holds station at about 450, off your side |
| Sniper | None: its cued shot stays its main gun | Lance in place of its beam, or mine dropper | Its cue, lock and snipe already are a charge weapon |
| Frigate | None | Seeker or swarm pod, in place of its missile pair | Its launch becomes a roster launch |
| Minelayer | None | Flak cannon, EMP burst | Its mines stay its act |
| Rammer | None: its charge is its weapon | Mine dropper, EMP burst | A mine or a pulse at the end of a missed pass |
| Shield drone | None | EMP burst | A pulse when you close on the ships it wards |

- **Adjusted from the brief:** only the roles that fire bolts (dart, strafer, gunboat) swap their guns for a roster
  primary. The others have no guns (`fireInterval: Infinity`) and fight by an act (`snipe`, `launch`, `mine`). Giving
  them guns would change what the role is, so their roster piece is the secondary.
- **Aces** draw a primary and two different secondaries. Their role's row is widened with the strafer's and the
  gunboat's options, so a frigate ace can carry a seeker and flak. They also draw **one support item**: repair,
  overdrive, the bulwark shield or the nova shield. *(My call.)* In the code bulwark and nova are shields
  (`kind: 'shield'`), not modules, so "module" here means a support item. Repair heals over 3 s, with green sparks.
  Overdrive makes its guns glow and fire faster. Bulwark gives a bigger shield that is slow to come back, and nova
  bursts when its shield breaks, with a flicker as it nears 0.
- **Strength:** an elite's items are at level 1 and an ace's at level 3 (`statsFor`). An enemy scale then applies to
  damage and charges, and damage is multiplied by `difficulty(sector).damage` as enemy bolts are. Intent:
  - a seeker hits about as hard as a frigate's pair (2 × 18);
  - the lance hits about 1.5× `SNIPE_DAMAGE`;
  - an enemy kit secondary holds 1 charge (an ace's, 2).

  The builder tunes the numbers.
- **`ELITE_FIRE` is deleted.** It stood in for an elite's weapons. A kit primary has its own rate, which sets its
  damage per second. An elite creature never fired anyway.

### Enemy secondaries: AI rules and tells

The world runs each kit secondary through `stepSecondary`, the player's own trigger logic, with the player as
`target`. The AI's controls gain a held trigger per slot. Nothing fires while the player is cloaked, as bolts already
hold. *(My call: the rules and ranges.)*

| Item | Fires when | Tell | Your answer |
|---|---|---|---|
| Seeker | You are within ~600 inside its nose cone (~30°); the lock takes 1.5× the item's `lockTime` | A red lamp on the elite while it locks, and a HUD lock warning with a rising tone | Leave its cone (the lock resets), flares, or shoot the missile |
| Swarm pod | As the seeker, painting you once | The same lamp and warning | As the seeker |
| Lance (sniper) | On the sniper's cue and lock, in place of its beam | Its existing aim line, over the full charge | Turn off the line; an EMP stun loses the charge |
| Flak cannon | You are ahead within ~400 and ~10° | The shell flies slowly (260) and glows | Turn across it |
| Mine dropper | You are behind it within ~250 | The mine is visible and arms after 0.5 s | Shoot it, or fly round it |
| EMP burst | You are inside ~0.8 of its radius for 0.5 s | A 1 s crackle and a ring at its radius | Leave the ring |
| Rail driver (primary) | Each shot, like its bolts | A 0.4 s glint at the muzzle before each slug | Move across its aim at the glint |

- **An enemy EMP on you** strips your shield, wipes your bolts and missiles inside its radius, and drops your lock,
  paint or charge (`resetSecondary`). **It never stuns your controls.** *(My call.)* Losing control is not a fight.
- **Owners:** enemy kit ordnance spawns with `owner: 'enemy'`. Enemy kit mines share the `ENEMY_MINES` cap with the
  minelayer's.
- **One at a time:** across the whole field, at most one enemy kit secondary fires per ~1.5 s. Aces are exempt.
  *(My call.)* This keeps the dense twist wave readable shot by shot.

### Flares on elites and aces

- **Charges:** an elite carries 2 throws and an ace carries 3. A throw is 3 flares from its tail, using the same fan
  as `throwFlares`. Throws do not recharge within the sector, and there are at least 8 s between throws, against a
  flare's 4 s burn. *(My call.)*
- **When:** about 0.3 s after one of your missiles comes within about 1.2 s of hitting it. That is the seeker, the
  swarm's micro-missiles or the penetrator, which homes (`turnRate` 3).
- **What they do:** the mirror of yours. Flares gain an owner. Each of your missiles inside an enemy flare's lure
  radius turns for the nearest such flare, chases it and is spent with it (`flareOut` already does this for lured
  missiles).
- **What they do not do:** stop your bolts, slugs, pellets, flak, mines or the lance. *(My call: an asymmetry. Yours
  also soak enemy shots; theirs only decoy missiles, so guns stay the answer.)*
- **Tell:** each elite carries small lit flare pods, one per throw left, which go dark as they are spent. The HUD's
  kit line shows the charges as pips.
- **The answers:** guns and the lance, which flares never touch. Bait it: one missile draws a throw, then you fire the
  rest once its flares burn out or you have left their radius. Or an EMP: a stunned elite cannot throw, and your
  `pulse` douses enemy flares inside its radius, as it already wipes enemy ordnance.
- **The pool:** enemy flares never take the room your own throw needs. A reserve in `MAX_FLARES`, or a second pool,
  is the builder's call.

### Elites beyond the twist

- **From sector 4,** each space wave holds one elite with odds of `min(0.6, 0.15 × (sector − 3))`. That is 15% at
  sector 4, rising to 60% from sector 7. *(My call.)*
- **Which one:** the elite is picked from the wave's groups of kit roles. A dart pack gives up one of its darts. A
  wave of creatures alone has none. Not in the elite twist's wave, which is all elites already.
- **Planned** in `planWaves`, as the twist's elite groups are, so tests and the HUD can see it.
- **The elite twist stays the dense version:** every raider in its last wave is an elite with a kit, at ×2 hull. Its
  +35% reward stands, to be re-checked once kits make it harder.
- **The ace** is an elite with `ACE_HULL` in place of `ELITE_HULL` (×4, not ×8), so it gets the tell, flares, chip
  and score. *(My call.)*
- **Messages:** a lone elite arriving says "ELITE STRAFER" (its role's name). `waveStart`'s `elite` flag today is set
  by any elite group, and the HUD would then call any wave with one elite an "ELITE" wave. It becomes the twist's
  wave alone.

### Readability

- **On the hull:** the type-colour rim stays, so the colour still says what the elite does. An elite adds white
  wingtip strobes and a rim that slowly pulses brighter. *(My call.)* **Adjusted from the brief:** a gold rim would
  read as a boss, since pale gold is the bosses' type colour (`TYPE_COLORS` in `src/gen/palettes.js`).
- **On the HUD:** there is no target name readout today, only the bracket. When the target is an elite or an ace, a
  short kit line shows under the bracket: "ELITE · SCATTER · SEEKER · ●●". An ace's line follows its name label.
- **The lock warning** is new: while any enemy seeker or swarm locks or paints you, a red edge chevron points at it,
  with "LOCK" and a rising tone. *(My call.)* Today there is no missile warning, since frigate missiles need none.
- **The Encounters tab:**
  - each kit role's entry gains an **Elite** badge once one is defeated, with the count, and a line on what its
    elites carry, read from `KITS`;
  - its found line gains "Elites from sector 4";
  - the progress save keeps a separate `elites` record (`{ role: count }`), cleaned as `mergeDefeats` cleans
    `defeated`;
  - an elite kill still counts in `defeated[role]`, so the tab's count is unchanged.
- **Tips:** the entries for the kit roles and the flares blurb mention the elites' flares and how to beat them.

### Rewards

- **An elite always drops a credit chip,** in place of `dropFrom`'s roll. *(My call.)*
- **Score:** an elite scores ×2 its role's `POINTS` and an ace ×3, before the combo. *(My call.)* The bounty is
  unchanged (`bountyFor`).

## Delivery

Each PR can be played on its own, and gets its own plan when its turn comes:

1. **Kits.**
   - The world's firing code takes a shooter (a refactor with no change for the player, proven by the existing
     tests).
   - The `KITS` table and the AI rules and tells for each secondary.
   - Kits for the elite twist and the ace, with the ace's support item; `ELITE_FIRE` deleted.
   - The hull tell, the HUD kit line and lock warning, and the rewards.
2. **Flares on elites.** Owners on flares, the throw rule and charges, the luring of your missiles, the pods and pips,
   and the EMP doused flares. Encounters tips.
3. **Elites beyond the twist.** The sector odds, the arrival message, the `waveStart` fix, and the Encounters badge
   with its saved record.

## Left to the builder

- The enemy scales, ranges, cones and timings; one lone-elite sim test that holds its damage to the anti-goal's
  budget.
- How the shooter-agnostic firing code is shaped, and how an enemy's secondary slots sit on its ship.
- The flare pool split, and the look of the pods, strobes, lock lamp and EMP ring.
- How a kit primary's look (bolt, pellet or slug) is drawn for enemy owners.
- Anything marked *(my call)* may be changed by the builder, with the reason recorded.

## Calls for the owner to check

None of these has been put to the owner.

1. The `KITS` table: which primary and secondaries each role may carry.
2. Only the bolt-firing roles (dart, strafer, gunboat) swap their guns for a roster primary; the others keep their
   act and carry a roster secondary.
3. No enemy cloak, wingman drone or penetration missile, in any kit.
4. No kits for creatures, bosses, boss parts, ground targets or carrier fighters; no elites on surfaces.
5. Aces carry a primary, two secondaries and one support item: repair, overdrive, the bulwark shield or the nova
   shield.
6. Elites' items at level 1 and aces' at level 3, scaled down for enemies.
7. Each secondary's firing rule, range and tell (the table above), and the HUD lock warning.
8. An enemy EMP strips your shield, wipes your shots and breaks your lock, but never stuns your controls.
9. At most one enemy kit secondary per ~1.5 s across the field, with aces exempt.
10. Flares: 2 throws for an elite and 3 for an ace, 3 flares each, no recharge in the sector, at least 8 s apart,
    thrown about 1.2 s before your missile would hit.
11. Enemy flares decoy only your missiles; they never stop your bolts or other shots.
12. Your EMP douses enemy flares in its radius, and a stunned elite cannot throw.
13. Random elites from sector 4 at `min(0.6, 0.15 × (sector − 3))` per wave, one at most, never in the twist's wave.
14. The elite twist's last wave: every raider is an elite with a kit, and its +35% reward stands for now.
15. An ace counts as an elite, at ×4 hull, not ×8.
16. The elite tell: white wingtip strobes and a pulsing type-colour rim, not gold.
17. The HUD kit line under the target bracket, with flare charges as pips.
18. The Encounters Elite badge and count per role, kept in a separate saved `elites` record.
19. An elite always drops a credit chip; elites score ×2 and aces ×3.
20. The "ELITE STRAFER" arrival message, and "ELITE" on a wave's start only for the twist's wave.
21. `ELITE_FIRE` is deleted, since kits replace it.
22. Delivery as three PRs, in this order: kits, flares, then elites beyond the twist.

## Amendment: the owner's brief for delivery 2 (2026-11-23)

The owner's words, on starting delivery 2: "the elites have modules too, and when my missiles lock on them, they do the
flares, or other modules/secondaries to fix or whatever the pool of options there are. Obviously they can only have 1
primary, 1 secondary, 1 module at any point."

What changes against the design above:
- **One of each.** Every kit is at most one primary (a gun role's), one secondary and one module. That holds for
  elites and aces alike.
  - An ace's second secondary is gone. It keeps level 3 and two charges.
  - 1b's "support item" splits in two: a **module** for every kitted ship, and a **shield** for an ace.
  - *(Builder's call:)* bulwark and nova are shields in the player's loadout, not modules. The player carries a shield
    besides one module, so an ace keeps one of the two as its shield.
- **The module pool:**
  - flares, repair, and overdrive (overdrive only with a primary);
  - not the cloak or the wingman drone (the non-goals above stand).
- **Answers to your missiles:**
  - Flares, thrown as one of your homing missiles closes on it, as designed above.
  - A kit EMP pulses at once to wipe your missiles inside its radius. It does so only while you are outside that
    radius, so the pulse never hurts you without its wind-up tell.
  - Repair patches the hull once it is down to half.
- **Flares on the hull:** the HUD kit line's pips are the tell. *(Builder's call:)* no hull pods; the strobes already
  mark the elite.

## Amendment: delivery 3, the builder's calls (2026-11-23)

- **Its own stream.** The lone elite is drawn from the sector seed's own `elites` fork, as kits are from `kits`, so a
  wave's groups never shift: the pick only marks one group's `lead`, the first of it to spawn, so a dart pack still
  arrives together. The kits drawn after it do shift (kits are drawn in wave order), which keeps a run reproducible
  within a build. It is never the bounty's ace, though the two may share a wave.
- **The odds** are per wave, rolled for every wave from sector 4, the elite twist's wave included (its roll is spent
  and ignored, so the other waves' draws do not depend on the twist).
- **The record** counts every kitted ship you shoot down, aces too, since an ace is an elite (see above). It keeps the
  Ships section's ids, which are exactly the kit roles.
- **The tip** sits under the badge, in an Elites part of the entry, beside what its elites carry: one tip for every kit
  role, with a line more for those whose elites may carry an EMP. Each role's own tip is unchanged.
- **The arrival message** replaces the wave's when both come in one step. The wave number stays in the phase line.
- **The aces' wider kit:** an entry of one of the bounty's ace roles adds what its ace may carry beyond its elites'
  (the widened secondaries and the shield), and its tip names the EMP if its ace may carry one.
- **The damage budget, and the rail slug:** the lone-elite test (a still player, 60 s, six kits a role) found a rail
  gunboat dealing about nine times a plain gunboat's damage: its slug, unspread, never missed, while a role's bolts
  scatter. Delivery 1's call that the slug flies true is reversed: it scatters as every enemy shot does, and the glint
  stays its tell. With that, every kit role stays within 1.75 times its role (the dart's and sniper's mines bring them
  closest, against a player who never moves).
