# Routes and twists: every run plays out differently

Brainstormed 2026-11-23, alongside the planets design (`2026-11-23-planets-design.md`).

## Intent

The user's words:
- "if a player gets to sector 5 and dies, he has to restart from sector 1 right? Shouldnt we make it a bit more
  randomized so its not like the same grind again and again?"
- What bothers them is **the sameness**, not the replay time.
- "its not explicitly clear enough as to when a user can descend on a planet, technically any time right?"

The why: a restart should feel like a new run, not the same opening again. Today a new run has its own seed, which
changes layouts, the space environments from sector 2 on, and which sectors have a planet. But the shape is fixed
(`src/sim/run.js`):
- sector 1 is always a belt;
- sectors 1 and 2 always end with the carrier, and the bosses then rotate in a fixed order;
- enemy types unlock in a fixed order.

And the descent is only possible in a planet sector after its one wave, which nothing says until it opens.

## Goals

1. **Choose your route.** At each warp you pick the next sector from 2 or 3 cards on a route screen. Each card shows
   the environment, whether it has a planet to descend to (and its planet type), the boss, any twist and the credit
   reward.
2. **A random opening.** Sector 1 can be any environment.
3. **Bosses drawn per run** instead of a fixed rotation.
4. **Sector twists:** ion storm, elite wave, bounty, salvage field and ambush. A twist is shown on its card, so you
   can take it or avoid it.
5. **Clear descents.** A planet sector says so from the moment you arrive, and says how to descend.

## Non-goals

- **Skipping ahead.** No starting at later sectors; replay time was not the complaint.
- **A shuffled enemy lineup per run.** This is option C, set aside for later. Enemy types still join in the order
  they do now.
- **A map of the whole run.** You see only the next choice.
- **Undoing a choice,** or going back to the gate from the route screen.

## Anti-goals

- **A choice with an obvious answer every time.** If one card always wins, the choice is noise. Each twist carries a
  reward that is worth its pain.
- **Cards you have to puzzle out.** A card reads at a glance: words and an icon per line, with no numbers needed to
  understand it, though the reward shows as a percentage.
- **An early run made harsh by the draw.** Sector 1 stays gentle whatever its environment, and the first two
  sectors' bosses come from the gentler two.

## Constraints

- A run stays reproducible: its run seed plus the choices made replay it. A card's sector is planned from the run
  seed, the sector number and the route so far, as `sectorSeed` does today.
- The sim and run logic stay node-testable. The route screen is UI over pure data, as the dock is over
  `dockmodel.js`.
- The CHANGELOG and README describe the run.
- The Encounters tab's "Found" line for bosses comes from `bossOf(sector)` today ("The boss of sectors 5, 8, 11…").
  With drawn bosses that list would be false, so it changes to the sectors a boss can be drawn in.

## Approaches (chosen in the conversation)

- **What to fix:**
  - **A. Route choice, with a random opening and drawn bosses, picked.**
  - **B. Sector twists, picked, with A.**
  - C. A shuffled enemy lineup per run. Set aside for later.
- **How you choose:**
  - **A. A route screen when you fly into the gate, picked.** All of a card's lines can be compared side by side,
    and it is cheaper to build.
  - B. Several gates in space with floating labels. More immersive, but harder to read mid-flight.

## The design

### The route screen

- **When it shows:** the boss dies and the gate opens as now. Flying into the gate warps, and the game shows the route
  screen over the warp before the next sector is built.
- **Inside the warp** (the user's ask, 2026-11-23: "it seems that we are inside a warp hole, with the boost animation at
  max, then show the selection. This would also give the user a chance to take a break"):
  - Flying into the gate takes you into a warp tunnel: the old sector is gone, the ship flies on at the centre with
    its engines and the speed streaks at full boost, through a tunnel of light rushing past.
  - The cards fade in over the tunnel after a moment (about 1.5 s), so the jump reads first.
  - Nothing can hurt you in the tunnel and no time passes in the run: it is a rest, and it waits as long as you like.
    The tunnel keeps flowing while you choose.
  - Choosing a card flies you out: a flash, and the next sector is built as now.
  - The tunnel is drawn from the warp's own effect, not a new scene: the sector's backdrop gives way to the tunnel.
- **Cards:** 2 cards, or 3 with a one-in-three chance from sector 3.
- **What a card shows, one line each:**
  - its environment;
  - **PLANET** and the planet type, when it is a planet sector;
  - its boss;
  - its twist, or none;
  - its reward, when its twist carries one (see Twists); a card without a twist has no reward line.
- **Choosing:** click a card, or press 1, 2 or 3. The next sector is built from that card.
- **On a phone width** the cards stack.
- **Closing the page** on the route screen banks the run as closing mid-run does now.

### Building the cards

- **Sector seed:** each card is a sector seed for the next sector number, drawn from the run seed, the sector number,
  the card's index and the route so far. Two cards never share an environment.
- **Planets:** each card is a planet sector with the odds planet sectors have today (from sector 3, one in three).
  - **No planet two in a row:** after a planet sector, no card is one.
  - **At least one planet card** when a planet sector is allowed and none of the last 3 sectors flown, counting only
    sectors from 3 on, was a planet sector. So a run cannot go long without the choice; the first time the rule can
    apply is sector 6. *(My call: "flown", not "offered".)*
- **The opening:** sector 1 (the run's first, with no choice) is drawn from the belt, the ringed field and the wrecks,
  with no twist. The corona's heat edge and the nebula's fog are kept for later sectors, so sector 1 needs no new
  tuning. *(My call.)*
- **Bosses:**
  - drawn from the run seed per card;
  - sectors 1 and 2 draw from the carrier and the dreadnought, and from sector 3 any of the three;
  - never the boss of the sector just flown.

  `bossOf(sector)` gives way to the boss a sector was planned with, carried in the run record. The Encounters entry
  for bosses changes to match.

### Twists

From sector 2, each card has a twist with a one-in-two chance. One twist at most per card. *(My call.)* The numbers
below are intent; the builder tunes them.

| Twist | What changes | Reward |
|---|---|---|
| **Ion storm** | Shields recharge at about half their rate; a blue static over the view | +40% |
| **Elite wave** | One wave is replaced by fewer, tougher enemies (more hull, faster fire), marked on the HUD | +35% |
| **Bounty** | A named ace (a raider role with more hull and a name on the HUD) joins a wave; killing it pays a bounty | The bounty: about a sector's credits, paid as credits when the ace dies and kept like chips if you die later |
| **Salvage field** | More pickups drop, and drift in from the field | No bonus (its help is its reward) |
| **Ambush** | The first wave arrives at once, with no arrival breather, from two sides | +25% |

- **What a reward pays** *(my call)*: a percentage reward multiplies the credits that sector earns, meaning its
  score ÷ 10 plus its clear payment. It is paid as credits only if the sector is cleared (you warp out of it); dying in
  it pays none. It never touches score, so it never raises the best score. A harsh twist is a gamble.
- **Planet sectors:** a twist on a planet sector applies to its space legs only. The surface keeps its own rules,
  and the hazards from the planets design.
- **On screen:** each twist gets a message on arrival and a HUD tag while its sector lasts.

### Clear descents

- **A planet sector says so on arrival:** "PLANET SECTOR · CLEAR THE WAVE, THEN DESCEND".
- **Phase label:** during its wave it reads "WAVE 1/1 · THEN DESCEND".
- **The descent planet** is marked from arrival, dimmed and labelled "OPENS AFTER THE WAVE". Once open, it is the
  bright marker of today.
- **Other planets** carry no marker; they are the sky.

## Delivery

The overall order with the planets design:

1. **Planets PR 1:** fixes.
2. **Routes PR 1:** the route screen (cards without a reward line), the random opening, drawn bosses and clear
   descents.
3. **Routes PR 2:** twists, with their rewards and the reward line.
4. **Planets PRs 2 to 5:** formations, ground defenses, the city world and hazards.

## Left to the builder

- The route screen's look, matching the dock's style.
- How a run record carries the route and each sector's boss and twist.
- The twists' numbers and effects on screen.
- How the debug keys (N, Shift+N) pick a route: the first card is fine.
- Anything marked *(my call)*, changed with a ledgered reason.
