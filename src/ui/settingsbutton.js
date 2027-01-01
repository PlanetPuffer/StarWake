// The corner's Settings button, on the screens with none of their own (the page's styles say which): a press opens the
// settings page, and while the sound is off it says so and names the key.
import { keyText } from '../input/bindings.js';

export function createSettingsButton(button, onPress) {
  const note = document.createElement('span');
  note.className = 'note';
  button.textContent = 'Settings';
  button.appendChild(note);
  button.addEventListener('click', () => onPress(button));
  return {
    set(off) {
      button.classList.toggle('off', off);
      note.textContent = off ? `· sound off (${keyText('sound')})` : '';
      button.setAttribute('aria-label', off ? `Settings, sound off (${keyText('sound')})` : 'Settings');
    },
  };
}
