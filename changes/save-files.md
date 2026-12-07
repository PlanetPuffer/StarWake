### Added

- **Save slots in the dock.** When you play from the local server (`node serve.mjs`), the dock's foot has a Saves button between runs. It lists the saves kept in the `saves/` folder beside the game (name, when, credits, best, side, ships owned) and offers Load and Overwrite (each asks first) and New save (name it). Every port sees the same saves, so progress no longer stays behind on one port. The game also writes an Autosave after each run and when the page closes, which can be loaded like any other save. The published single-file build has no Saves button and works as before.
