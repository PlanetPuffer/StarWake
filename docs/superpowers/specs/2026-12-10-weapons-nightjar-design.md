# The penetration missile, the scatter gun and the Nightjar

Designed 2026-12-10 from the owner's play. Builds on the arsenal (`src/sim/arsenal.js`), the breach
(`src/sim/breach.js`), the ships and their traits and perks (`src/sim/progress.js`), the cloak module, and the
primaries' harness (`tests/curve.test.js`, `tests/tools/primaries.mjs`). The owner's decisions are marked *(Owner)*;
the coordinating session's proposals the owner approved are marked *(Approved)*; everything else is a ruling
*(Ruling)*. Numbers marked *measure* are starting points the builder sets in the harness (§4).

## Intent

*(Owner, 2026-12-10)*

- "Penetration missile - feel really useless tbh. Only good for a brief boss attack."
- "Scattergun - it feels really weak compared to other weapons, I have to get so close in order to deal any damage.
  Which is hard already, and then once I kill a ship by getting close, the next goal is find another ship to get
  close to."
- "Nightjar feels severely underpowered, because its main shtick is about 1.5x damage after cloak. And then only
  having 2 secondaries max, where cloak takes one. Whats a better solution to balance it? Having cloak automatically
  happen (like a default automatic ability that turns on?)"

What was found (on main after #240; read from the code, not from play):

- **The penetration missile** does 20 to 35 damage and breaches one target, so the player's hits on it count 1.4 to
  1.6 times. On a small ship the breach holds until it dies, which is a few seconds; on a big one it lasts 10 to 14 s
  and is then refused for as long again. One target a missile: in a wave it marks one ship of eight.
- **The scatter gun** at level 5 does 8 pellets of 9 at 3 a second: 216 a second with every pellet landing, against
  the pulse blasters' 192, inside a reach of 300 and a cone 5° to each side. A 12% reward at level 5 for flying into
  point-blank range (about a third more at level 1), lost with the first pellet that misses.
- **The Nightjar**'s trait (Shade) halves the cloak's cooldown and gives +50% damage for 2 s after the cloak ends, on
  a ship with 0.9 hull and shield. The cloak is a module, and the Nightjar starts with one module slot (a second can
  be bought): its default loadout spends that one slot on the cloak (the owner's "cloak takes one": the cost is a slot
  either way). Averaged over the cloak's cycle the window is worth roughly 15% damage *(derived)*.

Goals: each a reason to fit or fly it in an ordinary sector, not only against a boss. Non-goals: other weapons, other
ships, new buttons. No difficulty band the owner set is loosened (§4).

## 1. The penetration missile: the breach chains *(Owner)*

"I fire 1 round, and if there are enough enemies, all gets chained weakened."

- **On impact the breach chains.** From the target it jumps to the nearest enemy within the chain's reach, then from
  that one to its nearest, and so on, to the chain's count. Each link is breached. A ship already breached or
  shrugging one off is passed over. Enemies only; a wingman or freighter is never a link.
- **The ship it hits takes today's breach, always**; the links it chains to take the lesser, pack factor. So nothing
  is lost against a boss or a lone ship, and there is no jump in strength as a second enemy drifts into reach.
- **A boss's parts are links**, by the same reach and count, where a breach can mean something: the body and parts
  with hull of their own. A part that passes its damage to its host is passed over (the host's breach is the one
  that counts).
- **It strips the first target's own shield** on impact (the missile is kinetic, and often spends itself on a shield
  today). It does not touch a ward, a dome, a boss's armour or a capital's emitter shield, and chained ships keep
  theirs.
- **How long**: as now. On a small ship a breach holds until it dies; on a big one it runs for the breach's time and
  is then refused for as long again. The chain does not change those rules, it applies them to each link.
- **Seen**: an arc runs along the chain as it lands, link by link, and each breached ship wears the breach's mark; the
  HUD's target plate already says BREACHED.
- Whose hits it multiplies is not changed: the player's.
- **Elite wingmen carry this missile too** (rivals do not). A wingman's missile breaches its target as it does today
  and does **not** chain: a chain from the wing would raise the player's damage across a wave in every squadron
  sector, which is the squadron's bands' business and not this change's.

### Its levels *(Approved)*

Levels 2 to 4 step evenly between 1 and 5, as every arsenal item does; counts round to whole ships.

| | Level 1 | Level 3 | Level 5 |
|---|---|---|---|
| Ships breached | 3 (the target and 2) | 5 | 6 (the target and 5) |
| Chain reach, each link | 150 | 200 | 250 |
| Factor on the ship it hits (today's) | 1.4 | 1.5 | 1.6 |
| Factor on each chained link | 1.25 | 1.32 | 1.4 |
| Breach time on a big target | 8 s | 11 s | 14 s |
| The missile's damage (today's) | 20 | 28 | 35 |
| Charges (today's) | 1 | 1 | 2 |
| Recharge (today's) | 8 s | 6.5 s | 5 s |

The chain's count, reach and pack factor are new and *measure*; the breach time starts a little under today's 10 s at
level 1.

## 2. The scatter gun: close pays, and a kill carries you on *(Approved)*

- **Harder up close**: a pellet that has flown less than 150 hits for about 1.5 times the pulse blasters' damage a
  second at the same level across a full spread (*measure*), falling in a straight line to today's damage at its old
  reach of 300. No primary has a falloff by distance today: a pellet now carries how far it has flown, and its damage
  is set from that as it hits.
- **A little more reach**: 400 where it is 300, a pellet past 300 at reduced damage (falling to about half at 400,
  *measure*), so the run in already hurts. Every distance here scales with the ship's Range track, as the reach does
  now.
- **A kill refills the boost**: a ship whose last blow was a scatter pellet that had flown less than 300 refills the
  player's boost in full (*measure*: all of it, or a share), with a cue on the boost bar. The next ship is a sprint
  away.
- It multiplies with the Gunship's Knife fighter perk (which already lifts all its damage on a near target); that
  pairing is measured and reported.
- **The player's gun only.** Strafers, wingmen and rivals carry a scatter gun through their kits, whose damage is
  budgeted apart from the item and whose reach is taken from it: their scatter keeps today's reach and flat damage, so
  no enemy's threat and no ally's fire moves.
- Its cone, pellet count, speed and kind (kinetic) are not changed.

## 3. The Nightjar: the dark is its own *(Owner in outline; the details are approved proposals)*

- **It goes dark by itself.** After about 2 s without firing a weapon (*measure*), the Nightjar cloaks: no button, no
  slot. The cloak behaves as the module's does (enemies stop firing and hunt where they last saw you; firing a
  primary, a secondary or an attack ability breaks it).
- **Its numbers are the ship's own**, by its signature track (Baffles), since it no longer fits the module whose
  level set them: the module's own run and cooldown, level for level (4 s and 20 s at Baffles 1 to 7 s and 12 s at
  Baffles 5), plus the half second a level Baffles adds today, the cooldown halved as Shade halves it now.
- **Firing from the dark is the strike**: +50% damage for 3 s (2 s today), on every weapon as today, then the
  cooldown before it can go dark again. **A cloak that runs out unfired gives no strike.** That is a change: today
  the window opens however the cloak ends. With a cloak that comes back by itself, a window on every timeout would be
  a strike for doing nothing.
- **The cloak module comes off the Nightjar**: it is not offered for it in the dock, and a saved Nightjar loadout
  that carries one has that slot emptied on load (the module itself, a common item every pilot starts with, stays
  owned for other ships). Its one module slot, and the second when bought, are free for other modules. The dock has
  no per-ship exclusion today; this adds one.
- **Its perks carry over** as written (Deep shade and Flicker on the cloak's time and cooldown; Ambusher and Vanish;
  Low signature and Night run), reading "the cloak" as its own; Ambusher's window becomes 5 s where it sets 4 (the
  base is 3 where it was 2).
- **Going dark is shown**: the ship's own shimmer as now, a short tone, and a small mark by the boost bar counting the
  2 s down, so the pilot learns the rhythm: stop shooting, vanish, move, strike.
- It does not go dark while landed, during a warp, or while a consumable or ability holds it lit (a beacon call does
  not; firing a secondary does break it, as now).
- Hull, shield and the rest of its stats are not changed here. **This is a defensive change as much as an offensive
  one**: a Nightjar that stops shooting is soon not shot at. That is the ship's character, and §4 measures it as
  both.

## 4. The harness and the bands

- **No band the owner set is loosened** (`tests/curve*.js`, `tests/squadbands.js`). Each PR measures before and after
  and stops and reports if one cannot hold.
- **The scatter gun in the model.** The harness rates it as every pellet landing at full damage, with no reach
  (`tests/curvekit.js`), so a falloff shows nothing there unless the model learns distance. The builder gives the
  model an engagement distance for it (a ruling to make and justify from the sim, *measure*) and rates the gun at
  that. Three things then move and each is held, not just reported:
  - it is a common primary, band-tested in every territory: those bands hold;
  - it is the Hegemony's reference primary in the parity check (within 5% of the Compact on pulse): that holds;
  - the newer primaries are held inside "the scatter gun's and rail driver's envelope": the envelope is **kept at
    today's scatter figures** for that check, so a stronger scatter gun does not loosen what the Needle gun and the
    others were tuned to.
  If the gun cannot be made worth flying into range without breaking one of the three, the build stops and reports
  how far it got.
- **The breach in the model.** The penetration missile has no term in the harness today (only the seeker, the siege
  mortar and the spore pod do). The builder adds one: the player's damage raised on the ships a missile breaches,
  at levels 1 and 5. A faster-dying wave presses the floors (the gunned floor, at least 0.9) and lowers attrition;
  both are measured.
- **The Nightjar in the model.** No ship but the Wayfarer is in the harness, and nothing there knows a cloak
  (`docs/roadmap-status.md`, "the six existing ships were never measured"). This PR gives the model the Nightjar and
  one new term, enemy fire held while it is dark, measured in the sim; rates it before and after against the bands
  at the sector it is first flown and at sector 12; and reports its place beside the Wayfarer in damage dealt and
  damage taken. The other four ships stay an open item.
- Perf: the chain's arc and marks are pooled; the perf tests run and the result is said in each PR.

## 5. PR plan *(Ruling)*

Three builds, each full (Opus: all three move balance), one at a time since they share the harness:

1. **The penetration missile**: the chain, its levels, the arc and marks, the Encounters and dock text.
2. **The scatter gun**: the falloff, the reach, the boost refill; the envelope reported.
3. **The Nightjar**: the automatic cloak, the strike, the module removed, save repair, its measurement.

Each: tests first, `npm run shot` scenarios, the verify checklist, a changelog fragment, a "Built" section here.

## For the owner

- **A breached small ship stays breached until it dies**, as it does today; the 8 to 14 s applies only to big targets
  (bosses, capitals' parts, structures). So against a wave the chain's weakening lasts as long as the ships do.
- **Wingmen's fire is not multiplied by a breach**, as today. Say if your squadron should profit from it too; that
  would move the squadron's bands and be its own measurement.
- **The scatter gun's refill** starts as a full boost on every close kill; if that makes boost free in practice it
  comes down to a share.
- **The Nightjar's cloak module is removed from it**, not kept as a second, manual cloak.
- **The Nightjar is harder to hit, not only harder-hitting** (§3): a pilot who stops firing for two seconds vanishes.
  Its measurement will say how much safer that makes it; if it is too safe the wait before going dark grows.
- **The scatter gun's change is the player's only** (§2): enemy strafers and your wingmen keep the gun they have.
- **A wingman's penetration missile does not chain** (§1); only yours does.
- **The scatter gun may not get all of this** (§4): it is tied to three existing checks, and the build stops if the
  buff cannot fit them.

## Built: PR 2 (the scatter gun): built to §2, §4's first check not met

**Stopped under §4. Not for merge until the owner decides.** §2 is built in full. The gun rated where its damage lands
goes further under the harness's floors than it was, and two floors it met are now broken.

**Built.** Your own gun only (`guns.js createPrimary(…, { player: true })`; kits keep reach 300 and flat damage): 6.8 to
12 damage a pellet until it has flown 150 (1.5 times the pulse blasters' damage a second at levels 1 and 5), a straight
line to today's 6 to 9 at 300, then to half at 400. Every distance scales with the ship's range. "Flown" is muzzle speed
times time in the air, as the reach is counted. A kill whose last blow was your pellet, under 300, refills the whole
boost and flashes the gauge (no sound: §2 asks none). It is a kill the game counts: a ship's, or a ground target's that
is a ship to the sim (by reading, not run). A part broken off a ship that lives is not, nor a claimed wreck shot away,
and a pellet a mirror plate turns back keeps what it struck with. A boost run dry with the key still held waits for the
key to be let go, as it always has, the refill included. Pellets are drawn as heavy as they hit. The dock shows a
pellet's damage up close and at full reach, and the 400 reach.

**Rulings.**

- **The refill stays at all of it.** Scripted hands, told to boost whenever they can, got 0.4 refills a minute, on
  about half their kills. Boost is not free for them; a player who kills much faster refills as much more often, which
  no script here measures.
- **The model's engagement distance is 140** (`curvekit.js ENGAGE`): the sim's damage-weighted mean distance, 121 to 145
  over sectors 4, 8 and 12, average and good hands, before and after. So the model rates the gun at its near damage.
- **The envelope is the flat gun** (`pilot(…, { flat: true })`), today's figures to the digit.

**§4's three checks** (`node tests/tools/primaries.mjs '{}' scatter`, with `--flat` for before; worst over every
territory, as shares of the band: a floor under 1 breaks).

| | gunned floor | upgrades floor | attrition ceiling |
|---|---|---|---|
| Compact | 0.824 → **0.618** | 0.885 → **0.781** | 0.827 → 0.620 |
| Hegemony | 0.940 → **0.705** | 1.022 → **0.902** (newly broken) | 0.916 → 0.697 |
| Bloom | 1.034 → **0.775** (newly broken) | 1.189 → 1.049 | 1.078 (broken) → 0.809 |

- **Its own bands: not held.** Stale when built: the scatter gun is held to no band test (the new primaries design §7
  ruled it, and the owner's question is still open in the backlog). "Those bands hold" is read as: none it met breaks,
  and none it broke goes further under. No number of the gun's can do that: §2 makes a pellet harder than today
  everywhere under 300, so any honest distance under 300 lowers both floors.
- **The Hegemony's parity: held.** **The envelope: held** (kept flat). `tests/curve.test.js` passes with no limit changed: the
  envelope and the Needle gun's damage-a-second test read the flat gun.

**What the sim says, which the model cannot** (`node tests/tools/scatter.mjs`, six seeds a sector; the model takes every
pellet as landing). A still target, a perfect aim, level 3, damage a second, before → after:

| distance | 30 | 60 | 100 | 200 | 300 |
|---|---|---|---|---|---|
| dart | 156 → 196 | 44 → 55 | 20 → 24 | 0 → 0 | 0 → 0 |
| strafer | 156 → 196 | 120 → 150 | 39 → 49 | 16 → 18 | 0 → 0 |

The pulse blasters do about 160 at every one of those. **The cone, not the damage, is why the gun feels weak:** eight
pellets 5° to each side, none down the middle, miss a small ship past about 100. §2 leaves the cone and pellets alone,
so the longer reach and the falloff past 150 are hardly ever felt against fighters (they are against capitals and
bosses). Scripted hands, the gun alone, seconds from first hit to kill, before → after: average 60.0 → 69.7 (pulse 10.7),
good 55.0 → 35.1 (pulse 6.3). Kills under 150 / under 300: average 82/100% → 82/100%, good 86/100% → 89/100% (pulse:
average 73/97%, good 68/91%). Most flights with the scatter gun run to the tool's 420 s, so the seconds cover only the
ships that died, and the kill counts say as much: average 107 → 138, good 199 → 310, against the pulse blasters' 407 and
684. These hands stop firing to fly past inside 70, where the gun is at its best, so they understate a player who does
not.

**The Knife fighter** is the Interceptor's perk, not the Gunship's as §2 says. It multiplies: inside 150 the pilot who
has it does 1.33 times what they did before (1.6 times today's gun without the perk). Seconds a kill, before → after:
average 74.3 → 49.5, good 31.5 → 21.7.

**Bosses** (`bossfights.mjs --loadout scatter`, sectors first met and 12): all sixteen within 30 to 60 s, most quicker or
level, the leviathan at 12 45 → 48 and the carrier at 1 38 → 39. After the prism and Ironmaw rework landed (#334), run
again for those two: the Ironmaw 37 → 36 s at 8 and at 12, the prism unchanged at 36 and 38.

**Ways out, for the owner.** (1) State the two floors for the pulse blasters only (the backlog's open question) and
take the gun as built: it meets every ceiling, the Bloom's newly. (2) Tighten the cone or add a middle pellet, so the
distances §2 shapes are felt; the floors question stays. (3) Keep the near damage and take the boost refill alone.
