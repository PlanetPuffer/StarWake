# Key rebinding: implementation plan

Spec: `docs/superpowers/specs/2026-11-26-key-rebinding-design.md`.

1. **Binding model** (`src/input/bindings.js`, test first in `tests/bindings.test.js`): the action table with
   default codes; `keyLabel`; `refusal` (modifier-only, a chord, Esc for anything but pause, Tab, F1–F12, the debug
   keys); `rebind` (swap when taken, refused when the swap would hand Esc to another action); `defaultBindings`;
   `mergeBindings` per action, the way `mergeProgress` merges; the live bindings (`setBindings`, `keyOf`, `keyText`,
   `actionOf`).
2. **Input reads actions** (`src/input/input.js`): `controlsFromInput` and the keydown presses go through `keyOf` /
   `actionOf`; `MODULE_KEYS`, `ABILITY_KEY`, `USE_KEY`, `NEXT_KEY` are deleted. Tests: a rebound throttle, module and
   pick key follow the rebind.
3. **Every key hint shows the bound key**: the controls list (`screens.js controlKeys`, every row of it in the page
   template), HUD module, ability, secondary and consumable keys, the dock's and hangar's slot titles, the sound
   toggle, the tuning panel's list. Test: a HUD row follows a rebind.
4. **main.js**: pause, sound and tuning by action (Esc always pauses too); load and save `bindings`.
5. **Controls section** (`src/ui/controls.js`, pause screen): a button per action, the listen state announced in a
   live region and cancelled by Esc, Tab or leaving the button; refusals said; Reset to defaults. DOM test via
   `tests/domkit.js`.
6. CHANGELOG, Built section, full suite, review, merge.
