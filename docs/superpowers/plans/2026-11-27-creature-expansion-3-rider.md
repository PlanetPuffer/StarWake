# Creature expansion, PR 3: the rider (§2)

Spec: `docs/superpowers/specs/2026-11-26-creature-expansion-design.md` §2, built on PR 7 and PR 8 (the creatures hunt,
and the leech's latch onto any ship, `latch.js`) and PR 1 (the skimmer, fusions, the Bloom's borders).

## Steps (each test-first)

1. **The role** (`ai.js`): `ROLE_STATS.rider` (creature class, soft, no gun), in `PREY_ROLES`, flying the leech's
   behaviour (straight at its prey, holding while latched). Its prey (`pickQuarry`): a ship of a side hostile to the
   Bloom that it may take (`rideable`: not the freighter, not a ship another rider holds), counting you at `RIDER_YOU`
   of your distance. `POINTS`, a design (`shipplan.js`), type colour lime, its glow pulsing while latched.
2. **The latch, generalised** (`latch.js`): `ridersOn` counts by role, so the leech's cap counts leeches and the rider's
   riders. The world's latch-on and shed become one for both; the rider's shed also frees its host.
3. **Taking a ship** (`world.js`): on an NPC ship or a wingman, stage one holds it limp (its `stun`, as an EMP or a
   clamp holds a ship), stage two turns its `side` to the Bloom (`taken.from` keeps its own: its guns, a rogue's bounty),
   and after `FUSE_TIME` the rider is consumed and the ship becomes a fusion (`fusion.js fuse`: its flesh, the
   erratic, the overgrown look by a `refit` event). Killing, stunning or flaring the rider frees it at once. A ridden
   ship never boosts to throw a rider (it is limp, or the Bloom's).
4. **The wing by side**: a wingman carries its own side, so the world reads it, not yours: `foesOf` (whom fire hurts),
   `ownerOf` (a turned wingman's shots are the enemies'), its controls (limp drifts, turned picks its foe as a raider
   picks its quarry), the radar's legend. A fused wingman pays as a fusion (`POINTS.wingman`); a taken one nothing.
5. **On you**: never taken. While it rides you your aim drifts (`RIDER_DRIFT`) and your primary misfires
   (`RIDER_MISFIRE`, its own stream), until `RIDER_SHAKE` of boost throws it, or your wing, drone or a flare takes it.
6. **Where** (`run.js`): from `RIDER_FROM`, a wave holding a Bloom raider group (a skimmer shoal or a fusion) brings a
   rider with `RIDER_ODDS`, on its own fork; borders with the Bloom and Bloom space.
7. **UI**: HUD warnings (on you; your wingman taken, turned, freed, lost), the taken wingman's chevron marked, the
   radar by side; Encounters entry (Creatures section) and show (a gunboat to take); debug Shift+E.
8. **Harness** (`tests/curvekit.js`): the rider's soak; on you, your gun's loss while it rides; a taken ally's cost;
   a taken rival as no saving. Every band for both sides and unaligned.
9. Spec Built section, CHANGELOG, backlog, verify checklist, roadmap; review; merge.
