# Capital ships PR 4: your side's capital in squadron sectors

Spec: `docs/superpowers/specs/2026-11-26-capital-ships-design.md` §3 ("front-line" is the route's squadron sector),
with landing (PR 1, PR 2), the sector mix and the rank perks (`SYSTEMS.fighters`). Built test-first, each step's tests
seen failing first.

1. **The card** (`src/sim/yourcapital.js`, `run.js routeCards`): a squadron card holds your side's capital with odds of
   its own, more often a defence than an attack, drawn on its own stream (`'your capital'`), never on a planet card.
   It rides on the mix: `mix.capital` is the design (`CAPITALS[side]`). The route card and the arrival line say so.
2. **It is there** (`world.js`): in a space sector whose mix carries it, your capital lies broadside ahead as the sector
   opens, already arrived, flown by your side, no parts: nothing hurts it (PR 1's rule), and nothing breaks.
3. **Your wing launches from its bays** (the squadron's arrival, through `wingArrival` and `arrive`): each wingman at a
   bay's mouth, flung out, marked as the capital's (`carrier`); a Bastion opens the door.
4. **Repair and return**: an ally of the capital's hurt to `RETREAT_AT` breaks off for the nearest bay, flies in, is
   stowed and repaired over `REPAIR_TIME`, and comes out whole from that bay; a stowed ally keeps its place in the wing.
5. **The cover**: its point-defence mounts (and a Bastion's terrace mounts) fire bolts of your side's kind at enemies
   within reach of the hull, in their mount's cone; they and its allies never hurt a fenced ship (the boss, its parts
   and adds, a caller's pack); the turrets' kills pay nothing. Enemies at the bay's mouth while you are aboard are shot.
6. **Ranks** (`ranks.js SYSTEMS.fighters` built): Colonel's allies arrive as regulars (elites, the wing's count kept),
   General's capital holds an extra squad aboard that replaces allies lost. Grand Marshal's squad leader waits on
   fleet battles (a squad led by an elite adds nothing to a squad of regulars).
7. **Sizing and the harness** (`sectormix.js waveScale`, `tests/curvekit.js`, `tests/curve.test.js`): a model of the
   squadron sector with your capital (the cover's landed fire, the allies' presence and tier), measured in the sim; the
   waves sized by what it adds; every band at every rank the harness tells apart.
8. **Performance**: the capital bench with your capital through a squadron sector's waves and boss; the raid step-time
   test's sensitivity found and fixed at its root.
9. **Debug**: Y cycles a squadron's defence and attack with your capital too.
10. Docs: the spec's Built section, CHANGELOG, backlog (the bay-mouth line), the verify checklist, roadmap row.
