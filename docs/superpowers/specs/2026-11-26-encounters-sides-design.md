# The Encounters tab under sides

The Encounters tab catches up with sides: it shows each side's version of the shared enemy types, the side-only ships,
the capital ships and, when the war lands, the named pilots' dossiers.

Builds on `2026-11-24-encounters-show-design.md` and `2026-11-26-sides-design.md`.

## Why

The owner asked for it ("Update encounters tab too"). Since sides PR 2 every raider in play wears its side's look, but
the tab still stages the old one-look designs, which no longer appear in a fight; that was logged as a debt, with the
old designs kept alive only because the tab draws them.

## Decisions (mine, the owner handed this over)

- **By side.** The tab groups enemies by side: Compact, Hegemony, Rogues, the Bloom, then Bosses and Capital ships. A
  shared type appears under each side that builds it, staged in that side's look; its record (defeated counts) is kept
  per type as today, with a per-side count beside it once you have fought that side's version.
- **Each side's page opens with the side:** who they are, how they fight, what beats them (the counter loop in a line).
- **Side-only ships** (Aegis, Tether, Reaver, the skimmer) sit on their side's page like any other entry.
- **Capital ships** get entries with their parts and how to cripple them.
- **Named pilots** get a Pilots page per side when the war's second PR lands: this project leaves the place for it.
- **The old designs go.** With the tab staging side looks, the shared roles' own one-look designs and the show-only
  spawn path that kept them are deleted in the same change, with their tests moved onto the side looks.
- A side's page shows only what you have met, as entries do today.

## Constraints

- One PR. It lands after the Aegis, Tether, Reaver and skimmer PRs, so their entries are placed once. Semver: minor.

## Left to the builder

- The layout within the house look; how the show stages a capital ship at its size.
