# Objective sectors: escort, defend, intercept

Three kinds of sector whose goal is not "kill the waves, then the boss": get a convoy across (escort), hold a station
(defend), catch a courier before it warps out (intercept). Each replaces the normal sector.

Builds on `2026-11-26-sides-design.md` (territory, front-line sectors), `2026-11-26-war-campaign-design.md` (the front
line) and `2026-11-23-allies-design.md` (the distress call's freighter, which is an escort in miniature).

## Why

Every sector plays the same way today. Sides, allies, capitals and the war are being built, and without other goals all
of it still plays as "kill the waves". The owner picked escort and defend ("Escort I like", "Defense could work too")
and said yes to intercept. With the war, they have a reason: you defend when your side loses ground and escort when it
pushes.

## Decisions (the owner's)

- **Escort, defend and intercept sectors.** Sabotage was passed on ("feels very easy").
- **They replace the normal sector:** no waves-then-boss alongside.
- **If the objective is lost, the sector goes on: destroy the remaining enemies.** The sector's final credit earning is
  deducted, and never goes negative.

## Approaches considered

- **Replace the sector or sit beside it.** An objective as the whole sector, or an optional side goal in a normal one
  (as the distress call is). **The owner picked replace:** the goal is the sector, so it changes how the sector plays.
- **What losing costs.** End the sector at once, end the run, or fight on for less. **The owner picked fight on with a
  deduction:** a lost objective never ends a run and never leaves a sector unfinished.
- **How they are chosen (my call).** Drawn onto route cards and marked, as twists and planets are, so you can take one
  or avoid it; or forced by the war. **Picked cards, weighted by the front line:** more defends when the line is pushed
  back, more escorts when it is pushed forward, intercepts anywhere in rival or open space.

## What gets built

### Common rules

- An objective sector is a route card, marked with its kind and what is at stake. From sector 3 (my call), at odds
  that put one or two in a run; never two running; never on a planet sector, a raid, a fleet battle or a sector with a
  twist.
- It has no boss and no ordinary waves: its enemies arrive as the objective's own attackers, sized to the sector's
  threat as waves are, and it is in the harness like any other sector.
- **Won:** the sector clears as usual and pays an objective bonus in place of the boss's pay (sized like a boss of the
  middle of that sector's band; builder's number), plus one extra standing. For the war it counts as a front-line
  sector held (defend) or a rival sector cleared (escort, intercept).
- **Lost (the owner's rule):** the HUD says so, the objective's remaining enemies stay, and the sector clears when they
  are destroyed. Then the deduction: no objective bonus, and the sector's kill earnings are cut by half (my call for
  the size), never below zero. No extra standing. For the war it counts as a front-line sector lost (defend) or
  nothing (escort, intercept).
- Partial results: an escort that saves some of its convoy pays that share of the bonus and takes that share of the
  deduction.
- You dying ends the run, as anywhere.

### Escort

- Your side's convoy (three freighters, in your side's paint, on the distress freighter's hull and health rules)
  crosses the sector along a line from one edge toward a warp point at the far side, slowly.
- Attackers of the rival that holds the space arrive in groups along the route, from ahead and from the flanks, going
  for the freighters (the quarry rules: a freighter is a ship of your side).
- Your wingmen, if the sector brings any, fly with the convoy.
- Won when at least one freighter warps out; each one lost reduces the bonus by a third.
- Found in rival territory and open space.

### Defend

- A station of your side's stands in the sector (a structure with health, in your side's look; it cannot be landed on).
  Attackers come in waves for a set time (builder's length, about that of a normal sector's waves), going for the
  station and for you.
- The station has light turrets of its own that cover the space near it.
- Won when the timer runs out with the station standing; the sector then clears once the attackers still present are
  destroyed. Lost if the station is destroyed.
- Found in your territory (it is a front-line sector, with its wingmen).

### Intercept

- A rival courier (fast, lightly armed, with an escort) warps in, crosses the sector toward a warp point and charges
  its jump there. You have until it jumps (a timer on the HUD) to destroy it.
- Its escort breaks off to stop you; mines or a rearguard cover its line.
- Won when the courier is destroyed. Lost when it jumps: its escort stays to be destroyed.
- Found in rival territory, borders and open space.

## The sector mix (the owner's, 2026-11-26)

The owner set how a run's sectors split, with the war deciding around it:

| Kind | Share | What it is |
|---|---|---|
| **Solo** | about 40% | Your ship against whoever holds the space. |
| **Squadron** | about 30% | You with a few wingmen (your squadron, when the war's lands), attacking into rival space or defending your own. |
| **The rest** | about 30% | Objective sectors (escort, defend, intercept), capital raids and fleet battles. |

- These are the shares over a run with the front line in the middle. **The war ultimately decides the split** (the
  owner's): the line's position shifts it within bounds (my call for the bounds: no kind below half or above one and a
  half times its share), and decides whether a squadron sector is an attack (line pushed forward) or a defence (pushed
  back).
- This replaces sides PR 3's rule that wingmen come only in your own territory: a squadron sector can be in rival
  space. Front-line sizing (more enemies when wingmen fly with you) applies to every squadron sector.
- The objective odds above ("one or two in a run") give way to this table: the rest's 30% is shared among objectives,
  raids and fleet battles, with fleet battles and raids keeping the rarity their own designs set and objectives
  filling the remainder.
- Sectors 1 and 2 stay solo, so a run opens simply.
- It is a change to the route's draw (`src/sim/territory.js`, `routeCards`), built as its own small PR after the war's
  first PR and Bloom space have merged, since both edit that draw. The harness is re-measured over the new mix.

## Goals

- Three sectors that play differently from a wave sector and from each other: protect something moving, protect
  something still, catch something fleeing.
- Losing one stings and never ends or stalls a run.

## Non-goals

- Sabotage sectors. Objectives on planet surfaces. Objectives inside fleet battles. Named convoys or stations.

## Anti-goals

- An objective that is lost in the first seconds through no fault of the player.
- A deduction that leaves a sector paying less than nothing.
- Allies that win the objective for you.

## Constraints

- Deterministic; every new draw on its own forked stream. The harness bands hold for both playable sides. House rules
  as the sides design.

## Suggested PR order

1. The objective sector's frame (the card, no boss or waves, won and lost, the deduction, the war's count) with escort.
2. Defend.
3. Intercept.

Semver: minor each.

## Left to the builder

- Every number: odds, convoy and station health, attacker sizing, timers, the bonus.
- The station's and the courier's looks, within each side's kit.
- How the weighting by the front line is read before the war's first PR has merged (use the middle of the line).
