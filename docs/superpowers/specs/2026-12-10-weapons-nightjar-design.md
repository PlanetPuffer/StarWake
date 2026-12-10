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
  the pulse blasters' 192, inside a reach of 300 and a 5° cone. A 12% reward for flying into point-blank range, lost
  with the first pellet that misses.
- **The Nightjar**'s trait (Shade) halves the cloak's cooldown and gives +50% damage for 2 s after the cloak ends, on
  a ship with 0.9 hull and shield. The cloak is a module and takes one of its two module slots (the owner's "two
  secondaries, where cloak takes one": the cost is a slot either way). Averaged over the cloak's cycle the window is
  worth roughly 15% damage *(derived)*.

Goals: each a reason to fit or fly it in an ordinary sector, not only against a boss. Non-goals: other weapons, other
ships, new buttons. No difficulty band the owner set is loosened (§4).

## 1. The penetration missile: the breach chains *(Owner)*

"I fire 1 round, and if there are enough enemies, all gets chained weakened."

- **On impact the breach chains.** From the target it jumps to the nearest enemy within the chain's reach, then from
  that one to its nearest, and so on, to the chain's count. Each link is breached. A ship already breached or
  shrugging one off is passed over. Enemies only; a wingman or freighter is never a link.
- **A lone breach is stronger.** With nothing to chain to, the one target takes the lone factor, which is today's. So
  it keeps its place against a boss.
- **A boss's parts are links**: one missile breaches the part it hits and the parts and body round it, by the same
  reach and count.
- **It strips the first target's shield** on impact (the missile is kinetic, and often spends itself on a shield
  today). Chained ships keep theirs.
- **How long**: as now. On a small ship a breach holds until it dies; on a big one it runs for the breach's time and
  is then refused for as long again. The chain does not change those rules, it applies them to each link.
- **Seen**: an arc runs along the chain as it lands, link by link, and each breached ship wears the breach's mark; the
  HUD's target plate already says BREACHED.
- Whose hits it multiplies is not changed: the player's.

### Its levels *(Approved)*

Levels 2 to 4 step evenly between 1 and 5, as every arsenal item does; counts round to whole ships.

| | Level 1 | Level 3 | Level 5 |
|---|---|---|---|
| Ships breached | 3 (the target and 2) | 4 to 5 | 6 (the target and 5) |
| Chain reach, each link | 150 | 200 | 250 |
| Factor, a chained pack | 1.25 | 1.32 | 1.4 |
| Factor, a lone target (today's) | 1.4 | 1.5 | 1.6 |
| Breach time on a big target | 8 s | 11 s | 14 s |
| The missile's damage (today's) | 20 | 28 | 35 |
| Charges (today's) | 1 | 1 | 2 |
| Recharge (today's) | 8 s | 6.5 s | 5 s |

The chain's count, reach and pack factor are new and *measure*; the breach time starts a little under today's 10 s at
level 1.

## 2. The scatter gun: close pays, and a kill carries you on *(Approved)*

- **Harder up close**: inside 150 a full hit is about 1.5 times the pulse blasters' damage a second at the same level
  (*measure*), falling in a straight line to today's damage at its old reach of 300.
- **A little more reach**: 400 where it is 300, the pellets past 300 at reduced damage (falling to about half at 400,
  *measure*), so the run in already hurts.
- **A kill refills the boost**: a ship killed by the scatter gun's pellets inside 300 refills the player's boost in
  full (*measure*: all of it, or a share), with a cue on the boost bar. The next ship is a sprint away.
- Its cone, pellet count, speed and kind (kinetic) are not changed.

## 3. The Nightjar: the dark is its own *(Owner in outline; the details are approved proposals)*

- **It goes dark by itself.** After about 2 s without firing a weapon (*measure*), the Nightjar cloaks: no button, no
  slot. The cloak is the one the module gives (enemies stop firing and hunt where they last saw you; firing breaks
  it), running for the module's time at the level of the Nightjar's signature track (Baffles), as its cloak does
  today.
- **Firing from the dark is the strike**: +50% damage for 3 s (2 s today), then the cloak's cooldown, halved as Shade
  halves it now, before it can go dark again. A cloak that runs out unfired gives no strike.
- **The cloak module comes off the Nightjar**: it is not offered for it in the dock, and a saved Nightjar loadout
  that carries one has that slot emptied on load (the module itself, a common item, stays owned for other ships). Its
  second module slot is free for another module.
- **Its perks carry over** as written (Deep shade and Flicker on the cloak's time and cooldown; Ambusher and Vanish;
  Low signature and Night run), reading "the cloak" as its own; Ambusher's window becomes 5 s where it sets 4 (the
  base is 3 where it was 2).
- **Going dark is shown**: the ship's own shimmer as now, a short tone, and a small mark by the boost bar counting the
  2 s down, so the pilot learns the rhythm: stop shooting, vanish, move, strike.
- It does not go dark while landed, during a warp, or while a consumable or ability holds it lit (a beacon call does
  not; firing a secondary does break it, as now).
- Hull, shield and the rest of its stats are not changed here.

## 4. The harness and the bands

- **No band the owner set is loosened** (`tests/curve*.js`, `tests/squadbands.js`). Each PR measures before and after
  and stops and reports if one cannot hold.
- **The scatter gun is a reference**: the newer primaries are held inside "the scatter gun's and rail driver's
  envelope" (`tests/curve.test.js`, `tests/tools/primaries.mjs`). A stronger scatter gun widens that envelope. The
  builder reports the envelope before and after and every primary's place in it; if the Needle gun or the flak
  retune would now sit outside the bands they were tuned to, that is reported, not retuned here.
- **The breach** enters the model as the player's damage on breached ships: the chain raises it across a wave. The
  kill-time and attrition floors (the gunned floor, at least 0.9) are the ones a faster-dying wave presses; measured
  with the missile fitted at levels 1 and 5.
- **The Nightjar** has never been measured (`docs/roadmap-status.md`, "the six existing ships were never measured").
  This PR measures the Nightjar alone, before and after, against the bands at the sector it is first flown and at
  sector 12, and reports its place beside the Wayfarer; the other five ships stay an open item.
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
