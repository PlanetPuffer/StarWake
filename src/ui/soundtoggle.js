// The sound toggle in the corner of the menus: it says plainly whether the sound is on, and a click turns it over. It is
// hidden in flight, so never left focused there. It names the bound sound key, so a rebind sets it again.
import { keyText } from '../input/bindings.js';

export function createSoundToggle(button, onToggle) {
  button.addEventListener('click', onToggle);
  return {
    set(off) {
      button.textContent = `${off ? 'Sound off' : 'Sound on'} · ${keyText('sound')}`;
      button.classList.toggle('off', off);
    },
  };
}
