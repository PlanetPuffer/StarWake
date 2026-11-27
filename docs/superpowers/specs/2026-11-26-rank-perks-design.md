# Ranks: titles and perks

A side's standing climbs through ten titled ranks, and each rank adds a benefit while you fly for that side.

Builds on `2026-11-26-sides-design.md` (standing, `STANDING_RANKS`), `2026-11-26-landing-design.md` (costs aboard) and
`2026-11-26-war-campaign-design.md` (the squadron, rookies, recovery).

## Why

The owner picked rank perks ("Rank perk I like"), asked for more in the progression, and for titled ranks: "like
corporal, general, you know?" Standing today has five unnamed ranks that only gate what the Shop sells; a rank should
have a name you earn and change how flying for that side feels.

## Standing and rank

One progression, two words. **Standing** is the points you earn with a side (a point per sector cleared, more for
bosses, objectives and battles). **Rank** is the titled step those points have reached. Everything a side unlocks
(abilities, gear, perks) unlocks by rank. The UI says both: "Captain · 104 standing · Major at 150".

## Decisions

- *(the owner's)* Titled ranks in the familiar military style. Higher rank brings better allies and cheaper services,
  not only unlocks. More ranks than five.
- *(mine)* Ten ranks, the same titles and the same ladder for every side (familiar titles read at a glance; a side's
  flavour is in its name beside the title, as "Captain of the Compact"). Before rank 1 you are a **Recruit**.
- *(mine)* Ranks 1 to 5 keep today's thresholds (10, 30, 60, 100, 150) and everything they unlock today, so nothing
  already earned moves. Ranks 6 to 10 continue the climb to about 400 standing (builder's thresholds).
- A perk applies only while you fly for that side, and is kept with your standing when you switch away and back.

| Rank | Title | Perk |
|---|---|---|
| 1 | Corporal | Your wingmen are more often elites (the elite odds for your allies rise a step). |
| 2 | Sergeant | Repair and rearm aboard your capital cost 10% less. |
| 3 | Lieutenant | A third squadron slot (two before). |
| 4 | Captain | Your side's downed pilots recover one run sooner (never less than one), and rookies arrive as regulars. |
| 5 | Major | Aboard costs 20% less in all (replacing Sergeant's 10%), and a ship change aboard has no flat fee. |
| 6 | Colonel | **Your side's other squads fly a tier better** (see Your fleet below): the fighters your capital launches in squadron sectors and fleet battles are regulars, not rookies. Also your side's dress paint and a personal marking on your ships. |
| 7 | Brigadier | An extra route choice whenever you are in your own territory. |
| 8 | General | Your capital launches an extra squad in squadron sectors and fleet battles. |
| 9 | Marshal | A fourth squadron slot, and your side's bombers in a fleet battle are tougher (they survive longer on a bombing run). |
| 10 | Grand Marshal | Your squadron mates arrive as veterans, each of your side's other squads is led by an elite, and your title and callsign show to rivals who have fought you. |

### Your fleet (the owner's: "there's other squads. Can we integrate upgrading those in the rank perks as well?")

In a fleet battle, and in a squadron sector with your capital present, you fly with two groups of your side's ships:
your own **squadron** (the named pilots you picked, up to three or four) and your side's **other squads** (the
fighters your capital launches in groups, and its bombers in a battle). Rank upgrades the other squads as well as your
own squadron: Colonel raises their tier, General adds a squad, Marshal toughens the bombers, Grand Marshal gives each
squad an elite leader.

These are the only perks that tilt a fight, and they tilt it through your side's ships, never your own. They are
bounded (my call): at Grand Marshal the whole ladder moves a fleet battle's even odds by no more than about a sixth in
your side's favour, so a battle is still decided by what you do in it, and the harness budgets the better squads in a
squadron sector's sizing.

- Your title shows in the hangar, on the side-choice and Shop's Side section, and on the run summary; reaching a rank
  is announced on the summary of the run that reached it.
- Perks that lean on a system not yet built (the squadron and pilots, the capital in squadron sectors) switch on when
  that system lands; until then the rank lists the perk as coming.
- The Shop's Side section lists every rank's title and perk beside what it unlocks, earned ones marked.

## Non-goals

- Perks that raise your ship's own damage or toughness (the refits and abilities do that; rank strengthens the ships
  around you, within the bound above). Perks for sides you are not flying for. Different titles per side (may come later as
  flavour).

## Constraints

- The harness: the better allies, the extra fighter group and the fourth slot are budgeted in the squadron sectors'
  sizing; the bands hold at every rank. Saves merge: standing is unchanged, ranks are read from it.

## Left to the builder

- The thresholds for ranks 6 to 10 and the exact numbers, within the shapes above. One PR. Semver: minor.
