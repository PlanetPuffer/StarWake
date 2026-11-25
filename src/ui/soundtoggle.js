// The sound toggles: one in a corner of the menus, one on the pause screen. Each says plainly whether the sound is
// on, and a click on either turns it over. Neither is left focused in flight: the corner one is hidden there, and
// the pause screen lets go of its focus as it closes (screens.js).

export function createSoundToggle(buttons, onToggle) {
  for (const button of buttons) button.addEventListener('click', onToggle);
  return {
    set(muted) {
      for (const button of buttons) {
        button.textContent = muted ? 'Sound off · M' : 'Sound on · M';
        button.classList.toggle('off', muted);
      }
    },
  };
}
