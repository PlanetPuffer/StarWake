# Living capitals PR 3: damage and death

Spec: `docs/superpowers/specs/2026-12-21-living-capitals-design.md` §4, §5.1, §7. View only.

1. **Breaches** (`render/breach.js`, new). Slots worked out from the parts as they break: five burn, a sixth has room
   to burn out. Everything that moves is done on the GPU from the ship's clock, and nothing takes a draw of its own:
   the wound and its light in the hull's, windows' and bays' shaders; flames, smoke and welding as points in the lamps'
   draw; the crews as figures in the bays' draw.
2. **Pods** (`render/pods.js`, new). One instanced draw for the sector, hidden with none out, written once a pod.
   Hatches found on each plan's flanks, each with a clear way out. Stepped by `capitalfight.js`.
3. **Wiring**: `capitallife.js` (uniforms, step, points), `capital.js` (hull paint, crews, swatches, a torn ring).
4. **Tests** first: which breaches burn, a fallen section's fire, a repaired part, crews on the hull, pods' ways clear,
   the stream outliving the split, draws and counts within §7, nothing allocated, the sim untouched.
5. **Pictures and cost**: `capital-damaged` with far shots and `raid-look`, before and after; `gpuframe` before and
   after, High and Low, with a scene for a damaged Bastion and one for a falling ship; `fleetwar`.
