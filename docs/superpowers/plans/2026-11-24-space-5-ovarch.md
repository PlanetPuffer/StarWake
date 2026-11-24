# Space 5: the ovarch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The fifth boss, a creature one. A swollen, plated creature with a glowing egg sac that hangs about 260 from the player, turning slowly to keep its maw on them. Four carapace plates on its back and flanks each cover a gland; a plate is no guard, but breaking it bares its gland, and the glands are its guards (armour while one stands, a 12% tear as each dies). Through the fight it births needlefin shoals from its sac, one of its own alive at a time; at 60% it also lobs eggs that hatch into spores if left unshot; at 30% it sheds every plate left and sprays acid from its maw. It joins the boss pool from sector 6.

**Architecture:** `ovarch` is a boss role on the shared frame (`boss.js`, `bossparts.js`). Its plan's mounts are its four plates, then four glands, each gland's mount naming the plate it lies `under` (an index into the parts, resolved to the ship as `on` is). Its hit shape is boxes round its body and sac (as the carrier's are), so its plates and glands stand out of it and the body shades them from the front. A gland under a standing plate is `hidden` (never targeted) and *covered*: whatever reaches it lands on its plate (the plate is its body in the hit order, so a bolt, slug, missile, blast or lance meets the plate once). A plate's fall bares the gland under it; phase 3 sheds (`shed: 'plate'`) every plate left. Its AI keeps station and acts: `birth` (a shoal from the sac, held while one of its own lives), `clutch` (eggs, phase 2), `spray` (acid, phase 3). Eggs are a kind of enemy ordnance (`egg`), drifting to rest as a mine does, shot by the player's bolts as a mine is, hatching on expiry into spores (with room under MAX_ENEMIES), and dying with their mother. Its sac is a new kind of part, `swells`, drawn on its own group that the view scales.

**Spec:** `docs/superpowers/specs/2026-11-23-space-content-design.md`, "The ovarch (PR 5): a creature boss", "Bosses by sector", the Encounters paragraph, the Draw cost row, "Left to the builder", and calls 14 and 16.

## Global Constraints

- ovarch: class creature, hull 1500, no shield, radius about 30, 3500 points; hangs about 260 from the player, turning slowly to keep its maw on them; plates on its back and flanks.
- Plates: 4, class armoured, hull 140, 150 points; not guards; breaking one bares its gland.
- Glands: 4, class creature, hull 120, 250 points, guards; hidden (not targeted) under their plate until it breaks.
- Brood: PR 3a's needlefin shoals from its sac, at most one of its own alive; its brood stays after it dies and never holds the gate.
- Phases: a shoal every 12 s, 10 s, 8 s; phase 2 lobs 3 eggs every 8 s (an egg unshot after 3 s hatches into 2 spores); phase 3 sheds every plate left and every 6 s sprays a short cone of acid from its maw (20 × the damage scale). Messages `OVARCH · CLUTCH SWELLING`, `OVARCH · CARAPACE SHED`.
- Tells: the sac swells and glows for 2 s before a shoal; eggs glow as they fly; the maw lights for 1.2 s before a spray.
- HUD: `OVARCH`, `ARMORED` while a gland stands, marks at 60% and 30%. Pool from sector 6.
- Draw cost: 1 host + 4 plates + 4 glands = 9 ships; its shoal in the fins' InstancedMesh; at most 6 eggs, in one InstancedMesh.

## Review Focus

1. The hit order: a covered gland can never be hurt, from any side or by any weapon (bolt, rail slug, missile, flak or mine splash, lance, nova); hits that reach it land once on its plate. A bared gland takes hits as itself. Nothing hits the host through a plate it should not.
2. The guard rule holds without a stall: plates are always targetable and breakable, the host is armoured while any gland stands (covered or bare), phase 3 bares every gland, and the fight ends under a pilot.
3. The brood: at most one shoal of its own alive, the sac's tell only before a shoal it will birth, the brood outliving it and never holding the gate.
4. The phases: eggs only in phase 2 (capped at 6, hatching into spores only with room, dying with it), the shed at 30%, the acid's cone, reach and tell, the messages.
5. The other bosses are unchanged (their parts, looks, hit boxes and seating), and the dock seats the ovarch's parts where the sim does.

### Task 1: The frame
- `boss.js` `createMount` keeps `under`; SEAT and UPRIGHT for plate and gland; `bossparts.js` one helper that resolves a mount's `on` and `under` indices to ships, used by the sim and `partPoses`.
- `shipplan.js` ovarchDesign (two designs), plateDesign, glandDesign; a `swells` part and a plan's `sac`; `ships.js` draws `swells` parts on a sac group (`setSwell`).
- Tests: the plan (mounts, plates over glands, boxes, sac); the parts and their seating; a gland seated under its plate's sphere.

### Task 2: The ovarch
- `ai.js` ROLE_STATS ovarch, plate, gland; the ovarch's station keeping, `birth`, `clutch`, `spray`; `boss.js` BOSS_PHASES.ovarch; `world.js` POINTS, covered glands (hidden, the hit order, bared by their plate), the shed, `birth`, `clutch`, eggs (ordnance kind `egg`: drift, shot, hatch, die with it), `spray`; `ordnance.js` eggs drift; `run.js` bossPool from sector 6.
- Tests: arrival and the boss bar; the hit order by every weapon; bared glands; guards and tear; the shed; the brood rules; eggs; the acid; station keeping; the pool; the fight ends under a pilot.

### Task 3: Drawing, HUD, encounters, docs
- `view.js` LOOKS ovarch, plate, gland; `render/ordnance.js` the eggs; `effects.js` the acid spray; `palettes.js` gold; `hud.js` BOSS_NAMES; `main.js` the phase notes, the events' cues and a debug key (`Shift+[`); encounters Bosses + ovarch and the plate and gland entries; CHANGELOG, README, spec Built notes, backlog.
