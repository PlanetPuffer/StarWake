# Capitals clear of the bodies, pilots clear of a star's heat

The owner's report (2026-12-07): a capital ship clips partly into a planet; ships (enemies and ours) fly into a star's
damaging heat. A graze is fine; the pilot should at least try to avoid it.

Measured on `main` first (scratch scripts, kept out of the repo):

- Capitals: 100 sims each (5 environments x 20 seeds) of a Meridian raid, a Bastion raid, a fleet battle and your
  capital in a squadron sector, placed by the real sim and flown on by `stepCapital` (with the fight's heading and
  pace) for 300 s: 2 battles place a capital's solids inside a planet; along the course 4-7% of each kind end up with
  solids inside a body, and more inside a star's heat. Causes: every placement is a fixed broadside (`broadside`,
  `RAID_AHEAD`, `YOURS_AHEAD`, `BATTLE_*`, the debug key's) that never looks at the bodies, and `stepCapital` steers
  only for the arena's edge and its fight, never for a body.
- Pilots: corona sectors with the player flying round the star just outside its heat: NPCs spend about 20% of their
  time in the heat and almost every NPC death (181 of 183 with nobody firing) is inside it. Cause: `ai.js`
  `avoidance` pushes off each body by its physical `radius` only, so the heat (1.6 star radii) is no obstacle.

1. Bodies carry their harm (world.js): `harm`, the radius inside which a body hurts a ship: a planet's surface, a
   star's heat (`STAR_HEAT_RANGE`). One number for both fixes.
2. Pilots (test first: a ship heading into the heat turns off before it, and the corona measure falls by far, with no
   NPC dying in the heat): `avoidance` pushes off a body by its `harm` (plus a margin for a hot one) instead of its
   radius. Every NPC that steers through `avoidance` (enemies, bosses, wing, mates, allies, freighters) gains it. Found
   while measuring: a ship past the arena's edge is turned straight home over its steering, through a star that
   straddles the edge; the turn home (and the player's autopilot) goes round a body's harm (test first). Other
   zones that hurt (a boss's event horizon, a leviathan's acid cloud) hurt only the player, so are no pilot's
   concern: left alone, ruled in the Built section.
3. Capitals, placement (test first: across seeds and environments no raid, battle, squadron or debug capital is placed
   with its solids within a margin of a body's harm, and its line ahead clear): capital.js gains `bodyClearance` (the
   least gap from the hull's solids to any body's harm) and a placement that tries the broadside as asked, its nose
   flipped, then the frame turned by growing angles, taking the first whose line ahead keeps `CAPITAL_CLEAR`, else
   the clearest. Raids, your capital, the battle's pair (one frame for both) and Shift+H all go through it.
4. Capitals, movement (test first: crawling, fighting, crippled and drifting, and broken into sections, nothing
   comes within `CAPITAL_KEEP` of a body's harm): `stepCapital` takes the bodies, turns away from one its hull would
   come near ahead (over its fight and the edge's turn), slows as it closes, and never takes a step (move, turn or
   crippled roll) that brings it nearer once inside `CAPITAL_KEEP`. Sections (capitalbreak.js) stop drifting likewise.
5. The harness: tests/curve*.test.js and the squad bands re-run; no band loosened. Pinned paths that move are
   justified in the Built section.
6. Full suite, a fresh review, CHANGELOG, Built sections (the capital ships spec; the sector variety spec for the
   heat), verify checklist, backlog, PR (not merged).
