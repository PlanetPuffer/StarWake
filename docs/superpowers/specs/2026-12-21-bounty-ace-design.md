# The bounty ace buffed

Designed 2026-12-21 from the owner's decisions of 2026-12-08 (`docs/roadmap-status.md`, "The bounty ace buffed"). Builds
on the sector twists (`src/sim/twists.js`), the kits (`src/sim/kits.js`) and the rivals' dodging and time-to-kill
measure (`2026-12-08-rival-flights-design.md`, §4, §8 and its Built section). **Approved by the owner on 2026-12-21**,
with the recommended answer to each of the four questions at the end; so every *(Proposal)* below is approved. Marks: *(Owner)* decided by the owner;
*(Proposal)* awaits the owner's approval with this spec; *(Ruling)* a detail this spec settles. Every number in a
proposal is a starting point the builder measures and tunes (§6).

## Intent

*(Owner, 2026-12-08)* The ace stays a rogue in a raider hull, so a player ship stays the mark of a roster pilot. It gets
a skill of its own above any elite's, a kit that rises with the sector (fixed at level 3 today) and a bounty to match,
and it dodges as the rivals do: the owner wants dodging for every named pilot.

*(Ruling)* The card is taken by choice, so it may be hard. Not here: a new hull or model, more bounty cards, dodging for
your squadron's mates (a build of its own).

## 1. What it is today

Read from the code on main after #243:

- **When.** A card has a twist half the time from sector 2, one of five (`run.js` `TWIST_FROM`, `TWIST_ODDS`), so about
  a card in ten is a bounty before the kinds of sector that carry none. The ace joins the middle wave after the wave's
  own groups (`planWaves`), over and above its size.
- **Hull.** The first of gunboat, frigate, sniper and strafer the sector's mix holds (`ACE_ROLES`): a **strafer in
  sector 2, a frigate in 3 and a gunboat in every sector from 4**. Four times its role's hull and shield (`world.js`
  `ACE_HULL`; an elite has two). A gunboat ace at sector 8 has 963 hull and 413 shield, before a bulwark's lift.
- **Kit.** Level 3 in every sector (`kits.js` `ACE_LEVEL`; an elite's is 1): a primary if its hull carries one (a
  frigate's does not), one secondary from a wider list than an elite's with two charges, a module, and a bulwark or a
  nova shield. The bulwark holds 1.77 times the shield at level 3; the nova bursts once when it breaks. It waits its
  turn with no one (`armKit`).
- **Skill.** None of its own. It flies its hull's ordinary mind (`ai.js`): a gunboat holds station off your side at a
  top speed of 50 with its domes turning on you. It never dodges, and its shots spread as every raider's do.
- **Whom it fights.** It is a rogue, so every other side in its wave is its enemy, and it theirs (`sides.js` `hostile`).
  A gunboat, frigate or strafer takes the nearest hostile ship as its quarry, you counted nearer (`ai.js` `pickQuarry`);
  its kit's secondaries stay on you (`kitPreyOf`). An ace another side kills pays you nothing (`docs/backlog.md` leaves
  that to the owner). Your wing leaves it to you unless it is your target or shot them.
- **Bounty.** `100 + 100 × the sector` (`bountyFor`), half if your wing kills it, kept whatever happens next, and three
  times its role's points. The comment there says "about what a sector earns"; the pacing model (`tests/economykit.js`,
  combo 1.5 to 2.5) says a sector banks 2,600 to 3,300 at sector 8 against a bounty of 900.

**Measured for this spec** with a throwaway copy of the rivals' duel (`tests/rivalkit.js`): the reference pilot at full
upgrades on a maxed rail driver, weaving, one ace alone, 48 seeds, capped at 60 s; "lands" is hull and shield a second
at that sector's damage, over 8 seeds. A veteran rival takes 29.3 s and lands 9.0 (sector 1's damage; about 11.7 at
sector 8's).

| Sector | 2 | 3 | 4 | 6 | 8 | 10 | 12 | 15 |
|---|---|---|---|---|---|---|---|---|
| Hull | strafer | frigate | gunboat | gunboat | gunboat | gunboat | gunboat | gunboat |
| Median to kill, today | 5.0 s | 12.2 s | 14.3 s | 19.3 s | 21.6 s | 22.0 s | 23.9 s | 24.4 s |
| Lands a second, today | 5 | 8 | 18 | 19 | 18 | 20 | 19 | 19 |

So the ace falls sooner than a veteran at every sector, and only the gunboat hits hard, because its domes never stop.
And as a trial, before any other change:

- **Dodging works on the gunboat**: at sector 12 the median goes from 23.9 to 43.5 s with today's hull (a boost carries
  a slow ship out of your sights), and its fire falls from 19 a second to 12, as it spends the dodge out of range.
- **The jinker's weave does not**: at sector 10 a jinking gunboat died in 14.6 s, sooner than one that never dodges.
- **It does nothing for the strafer and little for the frigate** (5.0 and about 12 to 15 s).
- **Kit level alone is barely felt**: a kit primary's damage a second does not depend on its level (`kitShot`), so a
  rising level moves only the secondary, the module and the nova's blast.

## 2. Its skill

- **Traits of its own** *(Owner; the number a Proposal)*: every ace flies at 0.8 in all four traits, a veteran's mean,
  on the rival's map (`pilots.js` `rivalFlying`), where a plain elite is 0.5. That is about half an elite's spread,
  flares thrown a third sooner, and a quicker lock and dodge. The same in every sector: the kit is what rises.
- **It comes for you** *(Proposal)*: every ace has the `hunter` habit, so it takes you as its quarry over a nearer ship
  whenever it can see you. In 30 staged sector 8 waves today's ace was on some other ship 29% of the time.
- **The wave leaves the ace to you** *(Proposal)*: no other enemy takes the ace as its quarry (the nearest pick, and a
  grudge's or guardian's in `foeOf`) and no enemy side's fire hurts it, so nobody else can take the bounty from you.
  Today the rest of the wave was on it 19% of the time in the same waves. The ace is still a rogue: a stray shot of its
  may hurt the wave, and with you unseen it may turn on them. The rule is the ace's own, **not** the `fenced` flag,
  which would also strip its rings and bring other changes.
- **It keeps its hull's mind** *(Ruling)*: station, circling and guns are the role's, not the rivals' hunting mind.

## 3. Dodging *(Owner; the details are rulings)*

- **The rivals' code, not a copy**: `wing.js` `dodgeControls` runs over the ace's own controls each step, with the same
  triggers (lined up in your sights, or hit), timings (`DODGE`) and traits. A gunboat's and a frigate's controls never
  `fire`, so nerve's hold on an attack run does not apply to them: they dodge as soon as their reflexes allow.
- **The roll** (the hunter's style, `DODGE_STYLE`): a corkscrew about your line of fire. No ace jinks (§1).
- **Domes keep turning and firing through a dodge**: a gunboat's guns are fired apart from its controls (`ai.js`
  `aiGuns`), so only a strafer holds fire. A stunned ace must skip it: its controls are the shared, frozen `STUNNED`.
- **An ace is not a roster pilot**: `ship.pilot` is one to the war's log, the HUD's marks and the wing's callouts
  (`downPilot` would throw on an ace). What flying reads (traits, habit, map, dodge, `hitAt`, `hurtBy`) moves to a
  record of its own that rivals and aces both carry, with its readers: the quarry pick, the shots' spread, the flares'
  reaction, the seeker's lock and `dodgeControls`.

## 4. Toughness, fire and kit

- **Toughness** *(Proposal)*: a gunboat ace goes from 4 times to **3 times** its role, because dodging does more than
  the extra hull did; a strafer and a frigate keep 4. With all of §2 to §4 the trial gave (one ace alone, so the wave's
  part is not in it):

| Sector | 4 | 6 | 8 | 10 | 12 | 15 |
|---|---|---|---|---|---|---|
| Median to kill, proposed | 21.8 s | 26.7 s | 29.1 s | 31.5 s | 33.9 s | 36.3 s |
| Lands a second, proposed | 14 | 16 | 17 | 17 | 17 | 18 |

- **Fire** *(Proposal)*: a term of its own, `ACE_FIRE`, on its kit primary, starting at 1.5, to win back what it loses
  while dodging (the table has it). It still lands up to a fifth less a second than today, for about 40% longer, so the
  whole fight costs you roughly a fifth to a quarter more (about 40% at sector 15).
- **Kit by sector** *(Owner; the steps a Proposal)*: every item at **level 3 in sectors 2 to 6, level 4 in 7 to 9, level 5
  from 10**, and from 10 **a second, different secondary**, by the sector's place on the difficulty curve. The second
  secondary makes the last step felt (about a tenth more landed). It comes from the same wider list, drawn after every
  other draw of the kit, so no ace's other items change; and sectors 1 to 6 plan exactly as they do, so the pinned plans
  in `tests/curve.test.js` do not move.
- **Sectors 2 and 3 stay gentle** *(Ruling)*: both gain the skill and the hunt, and the strafer the fire (a frigate has
  no primary), but hardly a longer fight. In the same duel a stock pilot already needs over a minute for most of either.

## 5. The bounty *(Owner; the number a Proposal)*

`50 + 150 × the sector`, beside roughly what the paying twists add on the pacing model, in a sector with a boss at a
combo of 2 (25% for an ambush, 40% for an ion storm; less with no boss):

| Sector | 2 | 4 | 8 | 12 | 15 |
|---|---|---|---|---|---|
| Today | 300 | 500 | 900 | 1,300 | 1,600 |
| Proposed | 350 | 650 | 1,250 | 1,850 | 2,300 |
| An ambush to an ion storm, modelled | 205–330 | 445–710 | 670–1,075 | 850–1,355 | 975–1,560 |

So by sector 8 it is the best-paid twist, as the only one you must win a duel for. The wing's half share, the kill's
points and "kept whatever happens next" do not change. **A saved freighter's pay does not rise with it** *(Ruling)*:
`distress.js` `rescueFor` is half of `bountyFor` today, and becomes its own `50 + 50 × the sector`, the same credits as
now. The comment on `bountyFor` is corrected.

## 6. How the difficulty is measured

- **Time to kill** *(Owner, 2026-12-08: the measure for a named pilot)*. The rivals' duel is extended to fly an ace; no
  second harness. New terms in `tests/curvekit.js`, 48 seeds, at sectors 4, 8, 12 and 15:
  - `ACE_FLOOR`: a least median a little under the target of §4: 18 s at sector 4, 25 at 8, 29 at 12, 31 at 15;
  - `ACE_CEILING`: no median over 40 s, and at most 5 of 48 past 60 s, so the duel does not drag;
  - `ACE_THREAT`: what it lands a second, held within 25% as `RIVAL_THREAT` is.
  - Dodging must lengthen the fight on the gunboat; sectors 2 and 3 are reported, not held.
- **The ordinary bands do not apply to it and are not touched.** Every band case plans a sector with no twist, so none
  has ever held an ace. None is loosened, and the build shows them unchanged.
- **A whole bounty sector** is reported, not banded: the ace's work and threat beside its wave's at sectors 4, 8 and 12,
  before and after, so the owner sees what the card costs.

## 7. What the player sees *(Ruling)*

- **The card** shows the new bounty by itself. The sector's opening note becomes "BOUNTY · AN ACE IS HUNTING YOU".
- **Its arrival is called**, which it is not today (only its jump is heard): "ACE VEX · GUNBOAT", as a lone elite's and
  a rival's are.
- **The dodge reads** as a rival's does: the roll and its boost flare. The roster card lists both secondaries.
- **Encounters** says the ace's levels by sector, its second secondary and that it dodges.

## 8. PR plan *(Ruling)*

One small build, on Opus (balance), test-first: the flying record and the ace's dodge; the hunt and the truce;
toughness, fire and kit by sector; the bounty and the freighter's own pay; the arrival and texts; the harness terms.
Tests that pin today's ace change with it (`kits`, `twists`, `distress`, `hud`). A changelog fragment, checklist lines
and a Built section here; a **minor** version bump. It shares `world.js`, `wing.js` and `curvekit.js` with rival flights
PR 2, so not beside it.

## For the owner *(answered 2026-12-21: the recommendation in each)*

1. **How long should an ace take?** *Recommended: about 22 s at sector 4 rising to about 34 at sector 12* (a veteran
   rival is 29). Keeping today's 4 times hull with dodging would make it 29 rising to 43.
2. **Is a gunboat the right hull from sector 4 on?** *Recommended: yes, keep it.* It is where dodging pays most. A
   fighter-like ace (a strafer everywhere) would look livelier but needs the rivals' hunting mind made to fly a raider:
   a larger build.
3. **Should the rest of its wave leave the ace alone?** *Recommended: yes*, so nobody else can take your bounty.
4. **Is `50 + 150 × the sector` the right bounty?** *Recommended: yes*: 1,250 at sector 8 where it is 900.

## Built (PR #255, 2026-12-21)

All of §2 to §7, in one PR. Measured with `tests/tools/aceduel.mjs` (one ace alone, 48 seeds of kit, the reference pilot
at full upgrades on a maxed rail driver, weaving) and held in `tests/aces.test.js`:

| Sector | 4 | 8 | 12 | 15 |
|---|---|---|---|---|
| Median to kill, before this PR (this harness) | 15.6 s | 21.8 s | 23.2 s | 23.7 s |
| Median, the spec's target (§4) | 21.8 s | 29.1 s | 33.9 s | 36.3 s |
| **Median, built** | **19.3 s** | **29.1 s** | **33.9 s** | **36.3 s** |
| 10th to 90th percentile, built | 16.3–21.8 | 21.9–33.9 | 26.7–41.1 | 29.1–43.5 |
| `ACE_FLOOR` | 18 | 25 | 29 | 31 |
| Past 60 s (`ACE_CEILING`: at most 5 of 48; no median over 40 s) | 0 | 0 | 0 | 0 |
| Lands a second, before | 17.7 | 19.5 | 19.5 | 19.5 |
| Lands a second, the spec's (§4) | 14 | 17 | 17 | 18 |
| **Lands a second, built** (`ACE_THREAT` 15, 17, 17.5, 17.5, within 25%) | **16.9** | **16.9** | **17.5** | **17.5** |

A median moves in steps of about 2.4 s, one slug of that pilot's rail driver. Sector 4's is under §4's 22 s, since its
dodge comes in by degrees (below); it holds its floor.

**Left alone it hurts more than it did.** The terms measure a pilot fighting the ace. One that flies on, neither turning
to it nor firing (16 seeds, weaving), is landed on for 2.9, 4.5, 9.4 and 9.4 a second at sectors 4, 8, 12 and 15, where
the old ace landed 2.5 to 2.7: it dodges only when lined up or hit, so it then has its steadier aim, `ACE_FIRE` and its
second secondary with no dodge to pay for them. Still well under what it lands in a duel; reported, not held.

**A whole bounty sector**, in the curve model's units: the ace's work (its hull and shield against that pilot's gun) and
what it lands a second, beside the sector's plain waves (no boss):

| Sector | Its work, of one wave's | Of all the waves' | Lands, of a full field's |
|---|---|---|---|
| 4 | 206% (206% before) | 51% (51%) | 144% (151%) |
| 8 | 110% (158%) | 28% (39%) | 131% (151%) |
| 12 | 109% (156%) | 27% (39%) | 137% (154%) |

From sector 8 its work falls because a gunboat's hull does; what it costs you is time, which the dodge adds and the
model cannot see.

**The ordinary bands are unchanged**: no file of theirs is touched but `curvekit.js`, which only gains the ace's terms.

**The dodge comes in by the sector** (the coordinating session's ruling of 2026-12-21, on this build's measure of a
lighter ship). At a rival's own rate from sector 2, the dodge broke §4's ruling that sectors 2 and 3 stay gentle: for the
same scripted pilot in the starting ship with nothing upgraded, on level 1 pulse blasters, most sector 2 aces and every
sector 3 one outlasted 120 s, and sector 4's took a median of 112 s. So:

- in sectors 2 and 3 an ace does not dodge at all, and is otherwise as built;
- from sector 4 it rests longer between two dodges, 9 times a rival's rest in sector 4, then 7, 5 and 3, and a rival's own
  from sector 8 (`pilots.js` `ACE_DODGE`, by the curve's sector as its kit is). A slower first reaction was tried and left
  out: it made the light ship's fight no shorter and the full one's shorter;
- until sector 8 a gunboat ace keeps the 4 times hull it had before this PR and its gun hits 0.8 times as hard as an
  elite's (`world.js` `ACE_EASED`), this build's own ruling. At 2.8 no rest held both the light ship's target and
  `ACE_FLOOR` in sector 4, and at `ACE_FIRE` an ace that dodges so seldom lands 30 a second there, twice
  `ACE_THREAT`. Sector 7 to 8 is so a step: the gun from 0.8 to 1.5, the hull from 4 to 2.8, the rest from 3 to 1.

Medians to kill and, in brackets, how many of 48 fights pass 90 s (cut at 120 s), then what it lands a second:

| Sector | Nothing upgraded | Half upgraded (level 3) | Fully upgraded |
|---|---|---|---|
| 2 (strafer) | 90 s (23), 1.8 | 27 s (0), 1.9 | 12 s (0), 2.1 |
| 3 (frigate) | 85 s (17), 5.5 | 27 s (0), 5.6 | 17 s (0), 8.7 |
| **4** | **36 s (0)**, 19.5 | 25 s (0), 18.0 | 19 s (0), 16.9 |
| 5 | 49 s (0), 20.2 | 19 s (0), 19.3 | 21 s (0), 17.8 |
| **6** | 72 s (11), 20.2 | **29 s (0)**, 21.7 | 19 s (0), 19.8 |
| 7 | over 120 s (48), 16.0 | 56 s (3), 18.4 | 29 s (0), 19.9 |
| 8 | over 120 s (48), 14.5 | 70 s (16), 16.9 | 29 s (0), 16.9 |

For the full ship sector 6 is the soft spot: the rare dodge there shortens its fight by a slug (21.3 s with no dodge, as
before this PR). A rest of 4 there, not 5, gave 19.8 s and took the half upgraded ship to 34 s, so it was left.

The targets were 45 s or less, and at most a quarter past 90 s, with nothing upgraded in sector 4, and 35 s or less half
upgraded in sector 6. Before this PR the pilot with nothing upgraded took 85, 88, 28, 36 and 38 s in sectors 2, 3, 4, 6 and
8 (24 seeds), so sectors 2 and 3 are the fights they were: slow ones, since that pilot rarely gets a bead on a fast
strafer. `ACE_LIGHT` holds sectors 2, 3 and 4 with nothing upgraded and sector 6 half upgraded.

Rulings:

- `ACE_HULL` is by role: a gunboat **2.8** once its dodge is full (the spec's start of 3 gave 31.5, 36.2 and 38.6 s in
  sectors 8, 12 and 15), the rest 4. `ACE_FIRE` stays 1.5 but for a gunboat's before then (`ACE_EASED`, above).
- The record is `ship.flying` (`wing.js` `createFlying`): traits, habit, map, dodge, `hitAt` and `hurtBy`. Your squadron's
  mates carry one too, with no dodge, since they share its readers (their seeker's lock, their shots' spread). `ship.pilot`
  keeps who a pilot is and their nerve (`broke`, `breakT`).
- The dodge runs inside `aiControls`, handed in by the world, before a surface's pull-up, which keeps the last word.
- The truce covers ships on your own side as well where they pick a quarry: they leave the ace to you as your wing does.
  Their fire can still hurt it, as your wing's can. The truce ends while the ace flies for you (a Bloom pilot's Rider has
  turned it): then the rest go for it and hurt it as they do any ship of yours (`ai.js` `leftToYou`).
- The ace's kit is planned by the curve's sector; its bounty counts by the sector number a player sees.
- `sim.makeAce` is on the sim as `makeElite` is, so the harness and the tests make an ace as the director does.
