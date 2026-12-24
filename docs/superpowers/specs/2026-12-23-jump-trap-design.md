# The Snare: pulled out of hyperspace

Status: **approved by the owner, 2026-12-23** ("I like the hyperspace trap design! Looks good."). Built 2026-12-24 (see "Built" at the end). Pictures: `docs/mockups/jump-trap/`.
Marks: *(Owner)* said so, *(Proposal)* mine to be changed.

The owner's flow, 2026-12-23: "It can happen after user selects a sector and then it gets pulled before arriving there.
And then after defeating, go into warp gate, then continue go to the original selected sector (without ability to select
map or shop, shows the hyperspace)."

## What happens

1. **You pick a sector and go into hyperspace**, as always. *(Owner)*
2. **The tunnel tears** (`1-torn.jpg`). For a second its streaks lean to one side; then the wall rips and you are
   dragged out through the hole.
3. **You drop in front of a Snare** (`2-held.jpg`), a machine about 560 long. Three claws hold the tear open, and each has
   a line of light on *your ship*. A card says **SNARED / BREAK ITS THREE CLAWS**; the status line counts `CLAWS 0/3`.
   Its fighters are already on you from both sides.
4. **You break the claws** (`3-claw.jpg`): one glowing joint each. As a claw goes its line snaps, so the lines are both
   the bond and the way to what is left to shoot.
5. **The tear becomes the warp gate** (`4-gate.jpg`): with nothing holding it, it springs round where it was, between the
   cut-off claws. **WARP GATE OPEN**, the words the game has.
6. **You fly in, hyperspace runs again, and you come out in the sector you picked.** No route map, no shop. *(Owner)*

No new button. The lines do not slow or steer you: being held means there is no way out until they are cut.

## Decisions *(Proposal)*

| | |
|---|---|
| **When the gate opens** | When the third claw breaks, not when all are dead: the machine is what holds you. You may leave with fighters alive. |
| **Who attacks** | The first wave of the sector you picked, come early and all at once, as in an `AMBUSH`. The sector then opens at its second wave. Any you leave alive join that wave: running skips nothing. |
| **Who built it** | Whoever holds the space you picked, in its navy's colours; rogues' scrap-built one in open space. None in Bloom space yet. |
| **How it counts** | Not a sector: the number, the route and the war do not move. It is one more leg of the sector you picked. |
| **Pay** | Its fighters pay as the wave they are. Being snared adds what an `AMBUSH` adds (+25% of that sector's credits). No drop. |
| **Repair** | None between trap and sector. The usual warp repair is given once, as you leave the sector before. |
| **What carries over** | Hull, shield, boost, charges, consumables, combo, beacon wing and brood, as between a planet sector's legs today. |
| **Dying, or leaving the page** | As in any leg: the run ends and is banked, at the sector you picked. |
| **Warning** | None on the route card. The leaning streaks are the only hint. |

**How often.** Half the jumps that allow it, by the run's own seed. A jump allows it from sector 4, into a solo sector in
ordinary or navy-held space, never:

- within 4 sectors of the last one, so never twice in a row;
- just after or into a raid, fleet battle or duel; into a planet sector, a job or a squadron sector; or into a sector
  that is already an `AMBUSH`.

A boss sector is allowed: its first wave comes early and its boss waits. By simulation over 400 careers, a run that
reaches sector 10 meets 0.70 traps if you fly for a navy (62% of runs meet one) and 1.27 if unaligned (92%).

## The machine

A spine with a reactor and cold radiators behind, a yoke, and three hooked claws a third of a turn apart. Its solids and
its picture come from one plan, as the capitals' do. It holds still and does not fire: the threat is its fighters. It
lies 450 ahead of you, turned so that at least two joints can be seen as you drop in. The field round it is nearly
bare, which also makes it quick to build.

Hull: **60 a claw**, times the sector's own hull multiplier. That number comes from the tests below.

## Sound

The tunnel's hum bends down for the second of leaning, a crack, half a second of near silence, then its three
lines biting and its builder's klaxon (`snared`: the sound design's PR 3, in place of the alarm of a boss). A taut hum for each line, one fewer with each claw. With "less motion" on, the tear is a fade.

## Difficulty

Because the wave is the sector's own, only the claws are extra. By the difficulty model, a fully upgraded ship, against
sector 3 with a stock one (the bands are the owner's and are not touched):

| Sector | Kill time now → with the Snare | Band | Attrition now → with | Band |
|---|---|---|---|---|
| 8 | 1.51 → 1.66 | 2 | 1.13 → 1.19 | 1.5 |
| 10 | 1.66 → 1.82 | 2 | 1.24 → 1.30 | 1.5 |
| 12 | 1.78 → 1.95 | 2 | 1.31 → 1.38 | 1.5 |
| 15 | 1.97 → 2.16 | 2.2 | 1.44 → 1.51 | 2 |

Sector 12 is the tight one: about 75 a claw is the most it takes, and sector 15 a hair less.

Flown by scripted hands, 24 flights a cell, a Compact ship in an asteroid belt. "Gate" is the median second the last claw breaks:

| Sector, hands | The wave alone: over in, died | Snare, nearest thing first: gate, died | Snare, claws first: gate, died |
|---|---|---|---|
| 4, average | 29 s, 1 | 50 s, 1 | 29 s, 1 |
| 4, good | 20 s, 0 | 34 s, 0 | 15 s, 0 |
| 8, average | 53 s, 1 | 83 s, 1 | 33 s, 2 |
| 8, good | 48 s, 1 | 63 s, 1 | 16 s, 0 |
| 12, average | 68 s, 0 | 90 s, 3 | 31 s, 1 |
| 12, good | 37 s, 0 | 61 s, 0 | 22 s, 0 |

So it is about 35 to 90 s, wider than the 45 to 75 aimed for: a pilot who goes straight for the claws is out in 15 to
33 s, with the fighters still to meet in the sector. An average hand is over 75 s from sector 8 on, mostly because the
wave alone already takes it that long.

The other sides, nearest thing first: a Hegemony ship's gate at 59, 88 and 100 s (average) and 35, 43 and 48 s (good); a
Bloom ship's at 42, 76 and 65 s, and 30, 52 and 45 s.

**It is deadlier than the wave alone, for average hands.** Over all sides and sectors they died in 27 of 216 flights,
against 17 of 216 with the same wave and no machine; good hands in 4 against 3. That fits "keep them deadly", but the
model above does not see it, so step 1 checks it again and 60 a claw comes down if a sector with a Snare proves too much.

**What the tests taught.** The first machine (300 a claw, 650 away) took 130 s and more. And
scripted pilots who could not see walls flew into its arms: at sector 4, 14 average ones of 24 died, against 3 once they
steered round hulls. A player has eyes, but the build must keep open air round each joint.

## Loading

Two hyperspaces, each building one place behind the tunnel, a few milliseconds a frame, as now: the trap in the first,
the sector you picked in the second. Never both at once.

## Build plan

1. **The leg.** `leg: 'trap'` in `run.js`: when it happens (own random stream), its wave taken from the sector behind it,
   what carries over, the sector opening at its second wave, survivors joining it. A plain ring for a machine.
   *Tests:* the rules above over many seeds; never two within 4 sectors; every wave met exactly once; the same seed, the same run; dying and leaving the page; bands.
2. **The machine in the sim.** Plan, solids, three joints, the gate where the tear was. *Tests:* each joint can be hit
   from open air; the hands' times above; no pilot pinned at the start.
3. **The machine and the lines drawn**, with each side's colours and scrap. *Checks:* `gpuframe` under 12 ms, `shot`.
4. **The tear in the tunnel, sound, words.** *Checks:* `jumpframes` and `jumpbreaks` (Esc, a lost window or the page left as it tears).

Version: a minor bump when it ships.

## Measured, and not

Measured on a scratch branch: how often, the difficulty model, the fights above. The pictures are composed scenes in the
game's own renderer: the machine is a mock-up, and the words and the shots in frame 3 were placed by hand.

Not measured: anything a person flew; the band that holds a boss-less sector beside its boss sector (step 1 runs it);
survivors joining the next wave; the frame rate with the machine there; the second jump's smoothness.

## Settled with the owner

The first two were put to the owner with these picks before they approved the design.

1. **How often?** Settled: as above, about one a run. The other way is rarer, one in three runs.
2. **May you leave with its fighters still alive?** Settled: yes, and they are waiting in the sector. It rewards going for the machine.
3. **Should the Bloom have its own later,** a living one? Not put to the owner yet; pick: yes, once this one is liked.

## Built

Branch `jump-trap`, all four steps in one PR.

**As designed:** when it happens, the leg, what carries over, the machine and its three joints, the gate where the tear
was, the second hyperspace with no map or shop, the sound. By the built rules a run to sector 10 meets 0.66 traps flying
for a navy (58% of runs meet one) and 1.23 unaligned (90%).

**Changed, and why:**

- **No card across the middle of the screen.** The owner wants messages in the comms: `SNARED · BREAK ITS THREE CLAWS`
  and `WARP GATE OPEN` come there, the status line counts `CLAWS 0/3`, and no wave card is dealt in the trap.
- **The claws are paid for out of the sector behind.** The design left them extra, against bands that held on the bare
  sector with little to spare. On every holding the difficulty harness runs they did not: 93 of 266 checks failed, kill
  time up to 2.06 of 2 (2.20 of 2.2 at sector 15), attrition up to 1.54 of 1.5, and a snared boss-less sector 25.1% over
  its boss sector's wall of 23%. No claw hull holds them all (the tightest row has room for under 1). So the sector
  reached through a trap leaves out ships as tough as the three claws (`lighten` in `src/sim/snare.js`), which keeps 60 a
  claw, leaves every band and limit as it was, and makes a snared sector cost in shooting what any other does.
- **What is left of a ship you killed stays behind:** a Bloom husk, or the wreck risen from one, is not carried on.
- **A beacon or a call still works with the gate open** while fighters are alive, since you may stay and fight them.
- **The gate is flown through from either side,** as every gate is.
- **Less motion:** the tear is a plain fade.

**Checked:** `gpuframe` on High, 6.2 ms where you drop in and 7.3 by a joint (limit 12); `jumpframes --trap`, one frame
lost in eight jumps (33 ms, in play); `jumpbreaks`, the trap's cases included, all pass.

**Still not measured:** anything a person flew; the sound by ear; the ambush itself, which the difficulty model does not
see (scripted average hands, Compact, sectors 6, 8 and 12: died in 13 of 108 flights, against 5 of 108 with the same wave
and no machine; with 1-hull claws 11, so it is the wave come all at once, not the claws).
