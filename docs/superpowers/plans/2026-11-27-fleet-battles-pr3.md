# Fleet battles PR 3: the battle (plan)

Spec: `docs/superpowers/specs/2026-11-26-fleet-battles-design.md` §3, §4, the winning half of §6, §5's two rules, §7.

1. **Your side's ships in the field.** An NPC built on your side (`friendly`, never for an unaligned pilot) is never
   your target, never hurt by you or your wing, never comes for you, never touches you. `comesForYou` reads hostility
   for every ship (it read it only for hunters, since no NPC was yours). Tests first: a Compact dart with a Compact
   pilot.
2. **Fleets, not one raid.** The raid's hangar, bays, docking, stowing and launching become a fleet's, one per capital
   that carries fighters (a raid has one, a battle two), with a cap on fighters out per fleet. The raid's tests hold.
3. **`src/sim/battle.js`** (pure): the battle's numbers, the fleet's complement (fighters and bombers, the same for both
   sides), the escort, the gun scale (defences broken by their share of the defences' hull, any part that is not a bay
   or an engine; engines down; crippled at the floor), the bomber's target pick, the rank perks' effects.
4. **The battle sector** (`sector.battle`): no waves, boss, twist or distress call; both capitals with parts and bars
   warp in, 1,800 apart, flank to flank, yours beside you; escorts; bays launch under the per-side cap.
5. **Turrets in a battle** take the nearest hostile ship in their cone and reach.
6. **Bombers** (frigates, gunboats) hold their quarry on a standing, unshielded part of the foe capital. In a battle a
   capital's parts take damage only from bombers and from you.
7. **Credit:** your fleet's kills pay you in full, as a front line's wing's.
8. **The tug of war** drives `guns.scale` each step; crippled launches nothing and fires at the floor.
9. **The end:** the foe's break-up wins (the sector clears, its fighters scatter and warp out); your bar at zero loses
   (a plain message, the sector clears normally).
10. **HUD:** both bars at the top through the battle, bomber marks, the phase line; the bay strip shows both bars.
11. **Debug: Shift+X** stages a full battle (replacing PR 2's bare exchange).
12. **Ranks:** `fighters` and `bombers` built; squad tier, extra squad, elite leaders, tougher bombers; the bound test.
13. **Model tests** (`tests/battlekit.js`): the unaided battle (even, its length), a modelled best play, the perks' tilt.
14. **Performance:** `tests/fleetperf.test.js` with both fleets out; the cap set from it.
15. Spec Built section, backlog, roadmap row, review, merge.
