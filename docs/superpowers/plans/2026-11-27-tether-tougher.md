# The Tether, tougher (not rarer)

**Goal:** the owner's call on the Tether (#176): "Make it tougher, not rarer." It shipped at hull 70, shield 20 because
sector 12's kill time (unaligned, in Hegemony space) sat at 1.999× against the 2× band. Raise it to an armoured
frigate's standing without making it rarer and without loosening a band.

**Spec:** `docs/superpowers/specs/2026-11-26-sides-design.md`, PR 5b, and a new "Built" section after it.

## Shape

- `ai.js` ROLE_STATS: `tether` hull 70 → 110, shield 20 → 30 (the numbers its build first meant; between the Aegis's
  100 and the gunboat's 200 in all); `tetherarm` hull 40 → 50 (as the Aegis's ring: cutting one stays the cheap way
  out, but not trivially so beside a tougher body).
- `run.js` `WAVE_WEIGHT.tether` 2 → 4: the wave that brings it brings fewer others, so its toughness takes the place of
  other ships, not of its own appearances. Kill time is work alone; only the weight can pay for the extra hull.
- `run.js` `OWN_ROLES.tether.share` 0.015 → 0.018. Measured: a heavier Tether drawn when the wave has less room left
  than its weight becomes a dart pack, so weight 4 at 0.015 brings 15% fewer Tethers a sector (0.260 against 0.305
  over sectors 8 to 15). 0.018 brings it back (0.311), as often as the Aegis in the Compact's space. Ruling: the owner's
  "not rarer" is about how often it comes; the share is the means, so it rises.
- The harness: no change to `THREAT.tether`. The sim confirms its hold (a pilot boosting as the hold lands is held its
  1 s strain, a hold every cycle; a 0.3 s reaction makes it 1.3 s). Record that in the backlog.

## Tests first

- `tether.test.js`: the numbers (110, 30; arm 50), the weight (4), the share (0.018), and a new test: Tethers a sector
  in the Hegemony's space over sectors 8 to 15 at least the Aegis's in the Compact's (what the Tether had before).
- The full suite, the curve bands untouched.

## Docs

Spec Built section, backlog (PR 5b section), CHANGELOG (fold into the unreleased Tether entry), verify checklist
(the Tether's line), roadmap status row.
