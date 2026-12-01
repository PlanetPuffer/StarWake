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

## Built

The rulings made while building it:

- **The pages are a view, not a new catalogue.** `src/sim/encounterpages.js` builds the pages from the catalogue's
  kinds (`ENCOUNTER_SECTIONS`, which stays) and one rule for who builds what: `buildersOf` in `src/gen/sidekits.js`.
  A shared role is built by every raider side, a side-unique role by its own side (sides.js `OWN_SIDE`), and the
  Bloom has the Creatures kind. Each side's page holds its types under the catalogue's kinds (Ships, Machines,
  Creatures). After the side pages comes a page for each kind that no side builds: Satellites and Ground (after the
  Bloom), then Bosses and Capital ships. Ground creatures (the hive and so on) and creature bosses stay on Ground and
  Bosses, by their kind. Nothing is special-cased to the Meridian: the Capital ships page is whatever that kind lists,
  so the Bastion lands there by being listed.
- **The skimmer** (#177, merged while this was building) is a creature, listed under Creatures, so it is on the
  Bloom's page by the Creatures rule with nothing added. A side-only raider of a playable side or the rogues lands on
  its side's page by being listed in `OWN_SIDE`.
- **The Pilots pages.** War PR 2 (#183) landed while this was building, with the rival side's pilots drawn as a
  section under the tiles. Here they are pages: every page has a `kind`, a `roster` or `pilots`, and each side at
  war (the Compact, the Hegemony) has a Pilots page right after its roster page. As #183 had it, the Encounters tab
  holds the pilots you meet in a fight: a side's Pilots page shows its pilots when it is the side yours is at war
  with, and otherwise says why not (your own side's are on the War tab; flying for neither, you meet none). Its tab
  has no met count: the pilots are the campaign's, not a catalogue to complete. Choosing a pilot whose ship you know
  stages that ship as their side's page does, in their side's look, and marks it chosen there.
- **The Pilots pages and the War tab** (#186) share one piece: the War tab shows both sides' rosters for the
  campaign, a side's Pilots page that side's roster as you meet it, and both draw the same tiles
  (pilotsmodel.js `rosterTiles`, one tile drawer in the dock) and the same dossier (`dossier`, `drawDossierLines`).
- **The rider's prey** (#184) is a raider, so its show stages the prey in the show's raiders' look, as any raider.
- **Accessibility.** The page shown is a region named by its title, and each page button controls it. The side's
  opening is a section with its own heading, a sibling of the kinds' sections rather than their parent.
- **One copy source.** `sideCopy(side)` in `src/sim/sides.js` gives each side's name, blurb, how it fights and what
  beats it (`counter`, new for the playable sides). The rogues and the Bloom have the same fields in `NPC_SIDES`.
  `SIM_SIDES` is the pages' order.
- **Showing only what you have met.** A side's page shows its opening only once you have met anything on it, and a
  tile stays `???` until its type is defeated, as before. The page buttons always show, with how much of each page
  you have met (2/14).
- **The record by side.** `sideDefeats` (`{ [side]: { [role]: n } }`) sits beside the record by type, which still
  counts every defeat and still unlocks the tile. It counts only the shared roles, since a side-only ship has one
  side and its count is the type's. A fusion (#177) counts by type alone: it flies for the Bloom, which builds no
  shared role in its own look, so no page would show the count. It is kept through the sim, the run, a restart of the sector, the banked progress
  and a reset, and `mergeSideDefeats` cleans it from a save. A save from before has none.
- **A side's count shows only above 0.** On the Hegemony's page, a dart you have downed only from the Compact is
  unlocked and shows its count by type, with no Hegemony count beside it.
- **Variants.** A side's version of a type is one variant, its design, labelled with the side's short name, plus its
  elite once you have met one. A rogue's airframe kit and a gunboat's dome layout are not separate variants: they are
  drawn per ship, so the show picks one by its look. A host's variants, such as the buzzsaw's saws, are labelled with
  the side (Rogues · ripper saw). With one variant, the variant bar still names the side, since the entry in the pane
  can be from a page other than the one shown.
- **The show stages by the variant's side.** `stageShow` sets the bare sim's `raiders` to the variant's side, so the
  entry, its pack and anything it guards fly for that side. The stand-in you fly against flies for no side, so it is
  hostile to every side.
- **Deleted.** The shared roles' own designs in `src/gen/shipplan.js` (dart to buzzsaw, and the helper only they
  used) and the bare sim's own-design spawn path in `src/sim/world.js` are gone. `planShip` now refuses a role with no
  design of its own. Their tests moved onto the side looks: the facts the old tests compared against the own design
  (guns, gun mounts, mounts, maw) are now an explicit table in `tests/sidekits.test.js`. Pins of the old designs'
  draws (the gunboat's and the frigate's pivot draws, and the shared roles' looks before sides) are deleted with the
  designs. The test that no part floats still covers the roles that keep their designs. The roles no side builds keep
  their designs.
