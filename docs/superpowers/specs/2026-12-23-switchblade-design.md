# The Switchblade

Designed 2026-12-23, **approved by the owner on 2026-12-24**. A ninth ship, one every side can fly. Built the same day (see "Built" at the end). Builds on
`2026-11-12-ships-design.md` (ships, traits, perks), `2026-12-21-brake-and-flames-design.md` (the brake) and
`2026-12-23-ship-looks-design.md` (branch `ship-looks`: the hull kit, moving parts, weapons and damage). Look at `docs/mockups/switchblade/switchblade.jpg`
and `switchblade.mp4` first; `mounts.jpg` has the weapons before and after.

## Intent

*(The owner was offered)* "It changes shape as you fly. Go fast and the wings fold back: quick, hard to hit, light guns.
Slow down and they swing open: heavier guns and a tougher hull, but it's a bigger, slower target. You'd constantly choose
between running and hitting hard, just by using your speed." *(Owner)* "I do like switchblade." And of the
mockup: "The switch blade itself looks good."

And, for every ship: moving parts; the equipped primary and secondaries seen on it; damage seen on its hull; no new
buttons; few words; not too colourful.

## 1. The rule

**Boost folds the wings. Brake opens them.** Otherwise the throttle has it: over half back they open; flat out they fold
once the ship is up to speed. In between they stay as you left them.

| | |
|---|---|
| Folds | at once on a boost; or at a throttle of 95% or more, once at 92% of its own top speed under its own power |
| Opens | at once on the brake; or at a throttle of 60% or less |
| Neither | the wings stay as they are, so a tap of boost or brake is enough |
| Swing | 0.45 s to open, 0.35 s to fold; turned back halfway, it goes back from where it is |

Everything a stance changes follows the wings, from one to the other as they swing. Nothing jumps, and the guns never stop.
A sector starts at half throttle, so the ship arrives open.

| | Folded | Open |
|---|---|---|
| Top speed | +12% | −5% |
| Damage, every weapon | −20% | +15% |
| Damage taken, hull and shield | as built | −28% |
| Size to shots, beside the ship between | 0.8 | 1.1 |
| Turn | as built | as built |

The brake and the boost work as on any ship; the ship itself is 1.05 speed, 1.05 turn, 1.1 boost, 0.91 hull and 0.91 shield.

**The play it asks for:** come in folded, brake, swing open while still going fast, hammer, boost away folded. The brake
gives the heavy guns at once, while the ship is still coasting at two or three times its top speed: that second or two is
the best of it, and it has to be earned each time by a boost.

**Why nobody sits in one stance.** Open and slow all the time is easy to hit: for an average pilot it cost the most of any way to fly it, and a
good one did far better swinging (§3).
Folded all the time is safe and kills slowly. Heavy guns means every weapon, missiles and lances too, so folded with a rack
of missiles is no way round it.

**Always the ship's to decide elsewhere:** folded in a jump, in a capital's bay from the mouth on, and as it launches; open
in a siege lock. Over a planet the same rule holds.

### What else was tried

Three rules went by speed alone, with a gap between the speed it folds above and the one it opens below (shares of its own top
speed): **A** open except on a boost (1.10, 1.02), **B** (0.92, 0.75), **C** a wide gap (0.75, 0.55). They fought about as well as each
other. They failed on feel: after a full boost the brake took 2.1 s to bring the ship under B's opening speed, so you asked for the
guns and waited. A also stayed open at full throttle, so its folded half was seldom seen. The rule chosen answers the hand and
opens within half a second at any speed.

## 2. Beside the other ships

The difficulty model rates what a sector costs a fully upgraded ship, sector 12, against the Wayfarer (more is better). The
wings go in as the Nightjar's cloak does: a measured share of what lands on you, here 10% (the build measures it again).

| Ship | Worth | Bands |
|---|---|---|
| Wayfarer | 1.000 | holds |
| **Switchblade** | **1.011** | **holds every wave band for the Compact, the Hegemony, the Bloom and unaligned pilots** |
| Interceptor | 0.92 | over a band |
| Shepherd / Ironclad | 0.995 / 1.040 | hold |
| Nightjar, as if never dark | 1.035 | accepted by the owner under one floor |
| Gunship | 1.81 | under the gunned floor |

**The room is narrow.** Much under 1.00 the Bloom's attrition band breaks; from about 1.02 the Compact's gunned floor does. No band is
loosened: the builder tunes hull and shield inside that gap. Not run: rank 6's regulars, escorts, raids and incursions beyond
what `tests/sidebands.js` covers.

## 3. What was measured

A patched copy of the sim (branch `switchblade-sim`, not for merging) with scripted hands in ordinary solo sectors 4, 8 and 12: the same
seeds for every ship, 48 a sector for average and good hands, 32 for weak, pulse blasters and a seeker. **Cost** is damage taken for
damage dealt, for the ship's hull and shield, beside the Wayfarer's: under 1 is better. Each figure is good to about ±7%.

| How it is flown | Average: kills a minute, cost | Good | Weak |
|---|---|---|---|
| Wayfarer | 4.7, 1.00 | 8.8, 1.00 | 2.3, 1.00 |
| Never minds its wings (flat out: folded) | 4.7, 0.98 | 7.6, 1.17 | 2.2, 0.86 |
| Eases the throttle on a target | 5.1, 0.99 | 8.9, 1.03 | 2.6, 1.11 |
| Brakes on a target | 5.4, 1.05 | 9.9, 0.94 | 2.8, 1.29 |
| Brakes, then folds and runs when its shield is gone | 5.7, 1.00 | 9.9, 0.93 | 3.0, 0.99 |
| Slow and open all the time | 5.1, 1.15 | 9.5, 1.12 | not run |

- **An average pilot gains**: 9 to 21% more kills a minute than the Wayfarer for about the same damage taken for each. The best way is the
  one the ship asks for: in, open, out.
- **A good pilot gains more**: 12% more kills at 6 to 7% less cost, and pays 17% for never opening.
- **A weak pilot** is safe folded and gains if they run when hurt, but pays for braking and staying. No tuning tried cured that: slowing
  down among enemies costs a weak pilot 40 to 50% in this same hull with no wings at all.
- The first numbers tried (open: +20% damage, 15% less taken, size 1.2; folded 0.75) made an average pilot who braked pay 21% more, so value
  was moved to the hull. Two other sets were flown the same way; this one came out best for average hands.
- Hull and shield were trimmed from 0.95 to 0.91 after the runs to fit the bands; the costs above are worked out for 0.91.

### By primary

Average hands, 24 seeds a sector, with the first numbers (so read them against each other, not as final):

| Primary | Damage dealt beside the Wayfarer with the same gun: folded only, eased, braked | |
|---|---|---|
| Pulse blasters | 0.90, 1.07, 1.11 | the plain case |
| Scatter gun | 0.80, 1.01, 1.19 | flattered open; folded it gets you there |
| Rail driver | 0.87, 1.14, 1.39 | flattered: a slow, steady ship lands more. Watch it folding between shots |
| Beam carbine | 0.72, 1.25, 1.65 | flattered the most: the builder checks it first |
| Mass driver | 0.87, 1.01, 1.05 | hardly: its spin-up eats the first second open |

**None breaks the rule.** The wings never touch the trigger: the beam's warmth and the mass driver's spin carry through a swing, a
charged lance hits by the stance it is let go in, and a missile by the stance it was launched in. Not flown: the needle gun, arc caster, ricochet gun,
acid sprayer, and any lance.

## 4. Its record

| | |
|---|---|
| Name, role | Switchblade, "Swing-wing" |
| Dock text | "Boost, and its wings snap back. Brake, and they swing open on heavier guns." |
| Trait: **Swing wing** | "Folded: faster and harder to hit, lighter guns. Open: heavier guns and a tougher hull, but slower and bigger." |
| Slots | secondaries 1, up to 2; modules 1, up to 2 (the Nightjar's) |
| Its own track: **Hinges** | "Open, 2% less damage taken per level." |
| Price | 2,800 credits, above the Mattock's 2,600 and under a side ship's 3,000 |
| Unlocked by | downing the Prism: the one boss of the early four no ship waits on, and a thing of folding facets |

Perks, a choice of two at each of three ranks:

| Rank | One | Or the other |
|---|---|---|
| 1, the swing | **Spring hinges**: the wings swing in half the time; −5% hull | **Air brake**: open, the brake bites 50% harder; −10% boost |
| 2, the hull | **Thin edge**: folded, a smaller target still (0.8 to 0.7); −10% shield | **Shutters**: open, 10% less damage taken; −5% speed |
| 3, the guns | **Cleaver**: open guns gain half as much again, folded ones lose half as much again | **Even blades**: folded guns lose half as much, open ones gain half as much |

The perks were not measured. The room is narrow (§2), so each must trade nearly even: the builder sets their figures with every one of
the eight choices held to the bands, as the side ships' are.

## 5. The look

A folding knife. The hull is the handle: two long plates over a dark core, a slot down each flank for a blade to lie in. The
wings are the blades, each on a bolt through the shoulder as thick as a manhole cover.

- **The swing.** A ram pinned to the spine drives a crank on each bolt. Folded, the blade lies along the flank with its edge
  outward; open, it stands square to the hull and droops a little to its tip.
- **The equipped weapons are built into it.** *(Owner: "The switch blade itself looks good. Tho the weapons on it looks glued on.")* The
  primary lies flat in the blade under a hood of hull paint, about half sunk: barrels out over the leading edge, only its back showing
  behind. Tall guns are drawn lying down or pressed flat for this ship (the rail driver on its side, its rails abreast; the mass driver's
  slug box flat beside it; the scatter gun's drum an oval). It turns in a socket as far as the blade turns, so it always looks ahead, and
  folded it lies in a slot down the blade, along the flank. The first secondary goes into the same socket from below, inboard of the
  coloured band: missiles abreast in troughs, the skin closed over their middles, noses in front and tails behind; other weapons sunk
  in a shallow swelling. Folded, they lie along the belly side of the flank. The second stands in a rimmed well in the spine. Only the
  weapon has metal and a little accent. `weapons.js` has each one's height and flatness.
- **The fins** lean out over the guns as it folds and stand up as it opens.
- **In order,** in 0.45 s: fins up, wings round (a hair past, then home), guns forward. Folding is the same backwards.
- **From behind** the two read apart by width alone: folded it is less than half as wide as open, a wedge over two long fires;
  open, a wide cross with short ones. So there is no word or light on the HUD for it.
- **As it locks:** a small shake of the view, about half a hit's, 0.16 s; none with reduced motion. The swing itself stays.
- **Sound.** Folding: two quick metal clicks and a short hiss, rising. Opening: a hydraulic push that ends in one deep clunk
  as the wings lock. The guns a shade lower and fuller open than folded. Nothing plays while it stays as it is.
- **Paint.** The side's hull colour, the stripe on the wings and spine in its accent, bare metal along the blades' edge.

**Declared as `ship-looks` declares it:** moving parts by `move(hinge, pose, draw)`, posed from the ship's own
motion `state.act` (0 folded, 1 open); weapons by seats that `arm()` draws and fills, each naming the moving part it rides (`on`) and its kind; rounds by `load`; damage
by its one number, 0 to 3. The wing's two seats draw their own (`hold`), for which that kit now has `hold` in `arm()`, `place` with a length
for each axis and a shallow `nacelle` that is shorter too. Still to add when it moves in: its blocks (`parts`), its far
version and its wing as a piece that can come off.

Its budget is that design's (16,000 triangles near, 2 draws). The hull with a pulse gun, seekers and a flak turret takes 10,600, the heaviest
loadout of all 13,800, flames aside, in two draws, with 18 moving parts of the 28 the kit allows.

**Beside the new Interceptor**, whose small wings also sweep a little with speed: that is trim on a needle with one engine. Here the
whole wing folds away, guns and all, and the outline goes from a cross to a blade.

## 6. What a changing size touches

Open, its wing tips and nose reach 4.0 from its middle, and that design lets nothing drawn leave a ship's sphere. So its fixed `radius`
is **3.8 to 4.3** (about the Ironclad's), and what shots test is a number of its own, `player.hitRadius`: 0.59 of it folded (2.4 at the
middle), 0.81 open (3.3). The Wayfarer's middle is 2.9. The stance's size is for **shots only**: bolts, beams, missiles, blasts and
clouds.

- **Solids, bays, landing, blink, pickups, the camera:** the fixed radius. Opening beside a wall never pushes or hurts you, and
  a bay it can enter folded it can enter open.
- **Enemy aim** leads the ship's speed as it does now. It slows at once on the brake, so shots led for its boost pass ahead.
- **The aim you see:** shots leave the muzzle where the wing has it, and still meet at the aim point.
- **Its wreck** breaks in the stance it died in, wings and guns first.
- **The radar** has no size for you: nothing changes.
- **The Bloom's flesh** (that design's growths) sits on the hull plates and along the blades, each patch part of what it grows on, so it swings with
  the wing. Bolts, rams and the guns' sockets stay bare.
- **The wing and the rivals do not fly it.** A pilot's ship is drawn from the list of shared ships by its seed, so a ninth name
  there would change the ship of every pilot in every save. The six they draw from stay a list of their own. (Question 2.)

## 7. Build plan

After `ship-looks`' build steps 1 and 4 (the kit and the weapons). Two PRs:

1. **The ship and its rule** (full tier). `src/sim/swing.js`, pure: the rule, the swing, what a stance multiplies. `world.js`: the
   multipliers where the Nightjar's strike and the brace already have theirs, `hitRadius` in the hit tests. The record, track,
   perks, price and milestone in `progress.js`; the frozen six for wing and rivals; the dock. The model's term for it in
   `curvekit.js`, measured as `DARK_HELD` is; `tests/tools/switchblade.mjs` committed.
2. **The look, the swing seen and heard** (small tier). `docs/mockups/switchblade/ship.js` moved in as it stands, `act` fed from
   the sim's wings, muzzles from the wings, flesh, wreck, sounds, the shake, a `switchblade` shot scenario.

**Tests, first:** the rule (boost, brake, each throttle, the band between; no flutter with the brake tapped ten times a second
at full throttle); a swing turned back halfway; all weapons follow the stance; opening beside a wall moves nothing; a bolt that
misses folded and hits open; bays, jump, siege; the shared six unchanged for a thousand seeds; every band for each navy, the
Bloom and unaligned, with each perk choice; parity within what the side ships hold (3.5%); a sim test that an average pilot who uses the wings beats one who does not, and that sitting open is worst; two draw
calls; reduced motion.

## 8. Not checked

- Nobody has flown it: every figure is scripted hands or the model, and the feel is from the film.
- The final numbers with any gun but the pulse blasters; its perks; bosses, squadron sectors, raids, duels; a full test suite.
- The bigger fixed radius (§6) against solids: the trial flew with 3.0, not 4.0.
- Every gun was drawn open, half folded, folded and from behind, and every secondary from below open and folded, by eye; no test yet that
  nothing touches. From behind at the size it is flown, the guns are small: a fresh viewer told the scatter gun and the swarm apart easily
  and the rail driver from the pulse blasters only barely.
- Frame time in the game, a phone, the far version, and the sounds (words only).

## 9. Settled with the owner (2026-12-24)

*(Owner)* "Yes to switch blade. Ensure that it does have an actual difference between the 2 modes in terms of stats." So the two stances of §1 are a
promise, not a starting point: open deals 1.44 times folded's damage and takes 28% less from each hit, folded is 18% faster and a smaller target. If a
band forces a number to move, the builder moves both stances together or the hull and shield, and **never lets open deal less than 1.4 times folded's
damage, nor folded fly less than 15% faster**; a test holds both. The ship's card in the shop and the loadout shows the two stances side by side
(speed, damage, damage taken), so the difference can be read as well as felt. The picks below stand.

1. **Are boost and brake the right switch?** *Pick: yes.* No button, and the hand already knows them. The wings answer the
   moment you ask, not when the speed gets there.
2. **Should wingmen and rivals fly it too?** *Pick: not at first.* It would change the ships of pilots you already know. Later, as
   a ship new rivals can come in.
3. **The Prism unlocks it, 2,800 credits?** *Pick: yes.*
4. **Is the name shown on its perks and trait enough, with no word on the HUD?** *Pick: yes*, the ship says it itself.

## Built (2026-12-24, `switchblade-two`)

Both parts of §7, as one branch. The rule is `src/sim/swing.js`; what each stance multiplies is the ship's own trait in `progress.js`.

| | Folded | Open |
|---|---|---|
| Top speed (beside the Wayfarer's) | 118% | 100% |
| Damage, every weapon | 80% | 115% |
| Damage taken | 100% | 72% |
| Size to shots | 0.59 of its radius | 0.81 |

**What differs from the text above, and why.**

- **Tapping the brake at full throttle does not flutter the wings:** by the throttle alone they fold only once the brake has been let go for
  0.3 s, and only at a speed that is its own (a boost's coast does not count).
- **"Up to speed" is 97% of what its throttle asks for with the wings open**, the same speed as §1's 92% flat out. Taken of its top speed, a
  throttle of 95% or 96% could never get there, and the wings stayed open.
- **Over a planet it comes in folded** and stays so until you brake or ease off: a surface starts at a throttle of 0.7, not a half.
- **Hull and shield are 0.94 each**, not 0.91. The wings were measured again on today's game (below) and are worth 11.4% at level 1 but only
  6.3% at level 5, not 10%, so its hull makes up the rest. Sector 12 fully upgraded it stands at 1.003 of a Wayfarer, 0.969 of the
  Hegemony's and the Bloom's best (the Nightjar), and with any of the eight perk choices at 1.000 to 1.013: every wave band and the 3.5%
  parity hold for all of them, none loosened. The room is narrower than the measurement is sure of: that 6.3% is the mean of six figures
  good to about 7% each, and the margins are 0.3 to 3%, so "holds" is for the figure as measured.
- **Perks.** *Even blades* is +5% damage, folded or open, for 6% of its hull and shield: as written it left open guns only 1.19 times folded
  ones, under the 1.4 of §9. *Spring hinges* costs 5% of its turn, not of its hull; *Thin edge* 5% of its shield, not 10%; *Shutters* 12% of
  its hull, not 5% of its speed; *Cleaver*, which cost nothing, 5% of its hull and shield. The model does not see a quicker swing, a harder
  brake, turn or boost, so what rank 1 is worth is not measured.
- **Its fixed radius is for everything but shots**, as §6 says, and jaws, rams and pickups too: only bolts, beams, missiles, blasts (a shock
  ring's and a capital's last fires' among them) and clouds read the size of a stance.
- **Hurt, it smokes and burns from its hull only**, never from a wing, whose place is empty once it has folded.
- **The blades are a hair shorter** (0.03) than the mock's, so nothing leaves the ship's sphere with the fattest growth on the tip.
- **For every ship on the ship kit:** its wreck is cut with its moving parts where they stood, and a Bloom pilot's growths ride the part they
  grow on. Both were needed here and are the same code.
- **The camera's shake** is half of a full one, fading over 0.16 s: a hit does not shake the view in the game, so there was none to halve.
- **The dock** has the two stances under the ship's name in the Shop, and in the Loadout's band. The bars stay the ship's own numbers, between
  its stances.

**Measured again** (`node tests/tools/switchblade.mjs`, 48 seeds a sector, 32 for weak hands; sectors 4, 8 and 12, pulse blasters and a seeker). Kills a
minute, then damage taken for damage dealt, for the ship's hull and shield, beside the Wayfarer's (under 1 is better; good to about ±7%). Flown with
0.91 hull and shield: at 0.94 each cost is 3% lower.

| How it is flown | Average, level 1 | Average, level 5 | Good, level 1 | Good, level 5 | Weak, level 1 |
|---|---|---|---|---|---|
| Wayfarer | 2.7, 1.00 | 7.0, 1.00 | 3.5, 1.00 | 8.9, 1.00 | 2.3, 1.00 |
| Never minds its wings | 2.9, 0.92 | 6.3, 1.00 | 3.2, 1.05 | 7.2, 1.11 | 2.2, 0.88 |
| Eases the throttle on a target | 3.2, 1.06 | 7.7, 0.91 | 4.0, 0.97 | 10.4, 0.93 | 2.7, 0.96 |
| Brakes on a target | 3.6, 0.85 | 9.3, 0.93 | 4.4, 0.91 | 11.9, 1.06 | 2.9, 0.89 |
| Brakes, then folds and runs | 3.7, 0.75 | 9.2, 0.92 | 4.5, 0.81 | 12.3, 0.97 | 3.1, 0.79 |
| Slow and open all the time | 3.3, 1.17 | 7.3, 1.18 | 4.1, 0.98 | 9.5, 1.09 | 3.0, 1.02 |

In, open and out costs the least, or within the error of the least, for every hand and level, and kills as fast as any. Sitting slow and open costs an average pilot the most of all, and never beats diving in. The weak pilot, who
paid for braking in the first measurement, no longer does. The flown test (`tests/switchbladebands.test.js`) is far shorter: it shows only that
diving in beats both never minding the wings and sitting slow and open.

**Not checked:** nobody has flown it; the perks, other guns and bosses were not flown by the scripted hands; frame time on a phone.
