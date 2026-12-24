# Cruisers: a ship between the fighters and the giant, one a side

Designed 2026-12-24. Design only: nothing in the game changes in this PR. Builds on `2026-12-21-fleet-war-design.md` (the battle),
`2026-12-21-living-capitals-design.md`, `2026-12-22-honest-targeting-design.md` and `2026-12-07-bloom-incursion-design.md`.
Pictures and film: `docs/mockups/cruisers/`.
Marks: *(Owner)* said by the owner; *(Proposal)* for the owner to like or not; *(Ruling)* a detail settled here. "Measured" means a
throwaway build of the two navies' cruisers in the real sim (§9).

*(Owner)* "Should we design up more bosses too? Or any other capital ships?" Offered a **cruiser** for each side (a third of the
capital's size, beside it in fleet battles, about 30 seconds to destroy, at most one a side): **"I like the cruisers."**

# For the owner

1. **Which shape for each side, A or B?** *My pick: A for all three.* Each A is built round its job, so you can tell what it does
   from its outline.
2. **Should the Vigil leave your own missiles alone?** It shoots down missiles. On 21 December you agreed an enemy capital should
   never shoot down yours, because it would spoil the missiles made for that target. *My pick: yes, it leaves yours alone* and
   burns only the fleets' missiles.
3. **Should the navies' cruisers also turn up outside fleet battles?** Fleet battles are about one sector in ten, so you would not
   meet them often. *My pick: yes, but later*: once you have fought them, as the last wave of a rival's sector that has no boss.

# 1. The three

Each is about a third of its capital's length, and each does **one job that changes what you do**.

| | Compact: the **Vigil** | Hegemony: the **Bombard** | Bloom: the **Trawler** |
|---|---|---|---|
| What it is | A picket ship | A siege gun with a ship built round it | A salvage hauler, long taken over |
| Its job | Burns down the missiles fired at its capital | Fires one great shot at your capital every 20 s | Hauls in wrecks and sends them back out as raiders |
| Against you | Your bombers' missiles do nothing till it is gone | It wears your capital down till you stop it | Kills you make near it come back |
| With you | Fly to it with a missile on your tail | Keep their raiders off it while it charges | (yours in no battle: §6) |
| Length | 320 | 330 | 330 |
| Its capital | Meridian, 900 | Bastion, 900 | Hive-ark, 880 |

**Shapes** *(Proposal; the owner picks)*. Pictures `<ship>-a.jpg` and `<ship>-b.jpg`, `sizes.jpg` for scale.

| | A (my pick) | B |
|---|---|---|
| Vigil | A tall ivory hull with one great swept crescent, six lamp guns along it, a stepped bridge aft | A long slim keel, a tall raked mast above and below, a caged lamp burning in the prow |
| Bombard | A barrel half the ship long, an open breech you can see into, armour laid down both sides | A forked bow, the gun short between two horns |
| Trawler | A blunt fore block, a ribbed cage amidships holding a wreck, four jointed booms with winches and hooks | Two hulls abreast, a pair of jaws ahead, a crane between |

- **Not small copies of the capitals** *(Ruling)*: the Meridian is a spine in rings, the Vigil has none; the Bastion is stepped
  terraces, the Bombard is a gun; the Hive-ark is three prows, the Trawler is booms and a cage.
- **The side's own paint**: ivory and blue; gunmetal and muted bronze; old hull grey, violet-grey plates and a dull red panel.
  Few windows. Lights only on what works: lamp guns, the breech, winches.
- **The Trawler is a ship first** *(Owner, of the old Hive-ark: "It looks like a blob")*: the growth is plate, in rows, over an old
  hull. No tendrils, nothing that breathes.
- **Names**: none is used anywhere in the game or its designs today.

# 2. Parts, and breaking one

A cruiser has a few parts and no hull bar of its own: **break the ones that matter and it breaks up** *(Ruling)*. No steps, no
shields, no doors, no bay to land in, nothing mended: it is a target, not a second capital.

| | Break these | Hull each, ×sector | Also there |
|---|---|---|---|
| Vigil | 6 lamp guns | 100 | the same guns fire on you when nothing else needs burning |
| Bombard | the breech, 2 recoil rams | 420, 210 | 4 twin guns that only shoot back, 45 each |
| Trawler | 4 winches | 105 *(not flown)* | 2 spitters, 45 each |

- **Your fire counts in full on it.** A battle capital's parts take half; a cruiser's do not, or it would last a minute.
- **Each part gone weakens the job at once**: a lamp fewer, a slower charge without a ram, a winch's line dropped.

**Measured**, first hit to destroyed, sector 8, three seeds, a scripted pilot who goes straight for it:

| Seconds | Weak kit | Average | Strong |
|---|---|---|---|
| Vigil | 32 to 36 | 23 to 27 | 21 to 25 |
| Bombard | 32 to 37 | 20 to 21 | 13 to 17 |

The owner was told "about 30 seconds". An average kit takes 20 to 27 on the trigger's end of it; with the flight in, about 30.

# 3. The jobs, exactly

**Vigil.** A lamp gun lights the missile it has chosen for 0.4 s with a thin beam, then burns it: one missile a lamp every 3 s,
within 600 of the ship. It never touches yours, your mates' or a named pilot's *(question 2)*. Nothing in it harms you but its
guns' ordinary bolts, as a capital's turrets do. Yours burns what is after **you** too when you come within 600: a place to run to.

**Bombard.** Every 20 s its breech opens and glows for **6 s** and a thin lane lights from muzzle to target; then one shot takes
SHOT_TAKES off the enemy capital's bar. Three answers:
- hurt the breech by a quarter of its hull while it glows and **the shot is spoiled**, the 20 s start again;
- break it for good;
- stay out of the lane: a shot that passes within 10 of you does 60, as a broadside's shell does, and says `BROADSIDE` the same way.

It never takes the last of a bar: a capital falls to its rival or to you.

**Trawler.** It throws a line to a wreck within 700, one a winch, and reels it in over 12 s. A wreck that reaches the cage leaves
as a **raider the Bloom has woken** (the ones an incursion has now) 4 s later. Answers: cut the winch, and the line drops; shoot the
wreck on the line; or kill ships away from it. At most two of its raiders are alive at once and it wakes six in all.

# 4. Where it stands, and how it moves

- **Over its capital's shoulder** *(Ruling)*: the Vigil 220 toward the enemy, 200 ahead and 280 above; the Bombard 150 toward, 260
  astern and 300 above. The broadside lanes run below both, and neither blocks a bay.
- **Stately** *(Owner)*: at most 2.2 times its capital's own crawl, turning 3° a second. It keeps its place as the capitals drift
  and never circles, dodges or runs.
- **The Vigil lies as its capital lies; the Bombard points at its target**, since it is the gun. So the two navies look different
  from across the battle.
- **What the commander orders** *(Ruling)*: nothing of the cruiser, which holds its place and does its job. It orders ships **at**
  one: while the enemy's cruiser stands, its breakers and raiders go for that first, then the capital as today. So yours can be
  lost, and you can save it.

# 5. What losing one changes

- **The job stops.** Nothing else: no bite off a hull bar *(settled in the fleet war: "early luck snowballs")*, no bonus to the fleet.
- **In the comms**, one line each: `THEIR VIGIL IS GONE`, `WE LOST THE BOMBARD`, and `BOMBARD CHARGING` the first time only.
- **Score and pay** *(Ruling)*: its parts pay like a capital's, a tenth of the battle's pay, **taken from the capital's parts' share**,
  so a battle pays what it pays now and no price in the dock moves.
- **Yours costs you nothing afterwards**: the next battle brings a new one.
- **How it dies**: three small blasts run along it for 3 s, then it breaks into three, a larger blast at each break. Harm: 40 within
  60 of a blast, and the three small ones are the warning. The pieces drift apart, burning, dark, solid, till the battle ends.
  They count as three of the twelve wrecks a battle keeps. No finisher, no core.

# 6. Where they appear

| Place | Cruiser | Why |
|---|---|---|
| A fleet battle | The Vigil and the Bombard, one a side, there from the start | What the owner liked |
| A Bloom incursion with no boss | The Trawler leads the last wave | The Bloom fights in no fleet battle; without this it has nowhere to be |
| A capital raid's guard | None | Raids are at their limit (attrition 0.910 and 0.918 where 0.9 is the least): anything added breaks a band |
| A rival's sector with no boss | Later *(question 3)* | It must take the wave's elite lead and heavy ships out to fit |
| A Bloom pilot's own sectors | None | The Hegemony's attack on a Bloom home reads 1.499 of 1.5: no room |

- **At most one a side**, and never two in a sector outside a battle.
- **Not bought, not repaired, not in the capital tab** *(Proposal: not at first)*. The tab has four parts and eight improvements to
  prove itself first.

# 7. Targeting

- **The bracket** treats its parts as a capital's: the nearest one your gun can hurt that faces you. Nothing on it is ever shut, so it is
  never marked `SHIELDED`. The Bombard's twin guns come after its breech and rams.
- **`NEXT`** may name it: `VIGIL · BURNS YOUR BOMBERS' MISSILES`, `BOMBARD · SHELLS YOUR CAPITAL`. It competes as one more section of the
  enemy capital, by the same rule: nearest to you, and left only for something 600 nearer. A charging Bombard counts as 600 nearer.
- **On the map and edge arrows**: one mark, between a ship's and a capital's in size. No bar on the HUD: the bars are the capitals'.
- **No new button.**

# 8. The balance

BALANCE_SECTION

# 9. What it costs to run

COST_SECTION

# 10. Under the hood

- **Its own list, `sim.cruisers`** *(Ruling)*, not `sim.capitals`: the battle, the finisher, the repairs and the view all read "the two
  capitals" as exactly two (`battlerepairs.js`, `finisher.js`, `render/view.js`), and a third would be taken for the enemy's.
  Only what must know a big solid thing is there reads both: `solidHulls` (collision, steering) and the exit gate's room.
- `gen/cruiserplan.js`: the three plans, solids, mounts and sections, pure. `sim/cruiser.js`: station, jobs, breaking, pure of drawing.
  `render/cruiser.js`: the hull as one mesh and one material, from the ship kit (`gen/shipkit`), the wounds and the break cut in the shader.
- `createRng(seed).fork('cruiser')` for the little that is drawn by lot.

# 11. Tests

- `cruiser.test.js`: each breaks when its parts do; the Vigil never burns your missile; a spoiled shot takes nothing; the Bombard never takes a
  bar's last point; a cut line drops its wreck; at most two raised raiders alive; none stands in a broadside lane; both hold their
  place for eight minutes without touching a hull.
- `battlemodel.test.js` as it stands, no number loosened, with cruisers in. `battlenext.test.js`: `NEXT` with a cruiser.
  `fleetperf.test.js`: its bounds unchanged. `capitalfight.test.js`: still two capitals.
- `curve.test.js`: incursions, whose last wave gains a term for the Trawler (build 4).

# 12. Build plan

| PR | What | `world.js`? | Tier |
|---|---|---|---|
| 1 | The two navies' plans and looks: hulls, wounds, break-up, a debug key and a `shot` scenario. In no sector yet | no | small |
| 2 | In the battle: `sim.cruisers`, station, parts, both jobs, the commander's orders, the balance | **yes** | full |
| 3 | Reading it: `NEXT`, the map mark, comms lines, pay, the charge and the beams, sounds from the library | **yes**, a little | small |
| 4 | The Trawler in incursions, with the curve's new term | **yes** | full |
| 5 | Later, if question 3 is yes: a rival's boss-less last wave | **yes** | full |

PRs 2 and 4 must not run beside another build that edits `world.js`'s battle or waves. Each is a **minor** version.

# 13. Not checked

NOTCHECKED_SECTION
