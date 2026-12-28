# The heavy hull and the wall of light (ground war, row 8)

1. **One rule for what stops fire** (`src/sim/stops.js`): a dome and a wall are both a stop: whose it is, how it is met, how it bursts and comes back. `domes.js` keeps what only a dome has (its sources); `walls.js` has the flat, moving one.
   `fireStop` asks both and goes by the shot's side. Tests: side, facing, height, edge, burst, two in a row, bolt, missile, beam, blast, a wall that moves.
2. **The vehicle** (`vehicles.js`: `shield` on `HEAVY`): it stands with its wall to the nearest foe, or to you once you have hit it, 3 s to come round; arms out in the fight, folded on the road.
3. **In the armies**: from sector 5, a squad of it and one tank, one in an army at a time. Room by a vehicle's size. Measured by `warform`.
4. **The models**: the heavy hulls, the arms, the posts that fold flat. `modelcheck`, `vehicle-kinds`.
5. **The sheet** (`src/render/walls.js`): one quad a wall, its ripples, its burst, its return. `gpuframe`, `groundwarperf`.
6. Film, spec, changelog, review.
