// Title and pause screens. The markup lives in the page template so the title
// shows while Three.js is still loading; this wires it up.
export function createScreens(root, { onLaunch, onResume, onQuality, onMute, onLoadout }) {
  const title = root.querySelector('#screen-title');
  const action = root.querySelector('#screen-action');
  const buttons = root.querySelector('.screen-buttons');
  const quality = root.querySelector('#btn-quality');
  const mute = root.querySelector('#btn-mute');
  let onTitle = true;

  root.addEventListener('click', () => {
    if (onTitle) onLaunch();
  });
  root.querySelector('#btn-resume').addEventListener('click', onResume);
  quality.addEventListener('click', onQuality);
  mute.addEventListener('click', onMute);
  root.querySelector('#btn-loadout').addEventListener('click', (e) => {
    e.stopPropagation(); // on the title a click anywhere else launches
    onLoadout();
  });

  return {
    showPause() {
      onTitle = false;
      title.textContent = 'PAUSED';
      action.hidden = true;
      buttons.hidden = false;
      root.classList.add('paused');
      root.hidden = false;
    },
    /** Show the screen again as it was (title or pause), after the loadout panel covered it. */
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
      // A button left focused would take Space (boost) as a press.
      if (root.contains(document.activeElement)) document.activeElement.blur();
    },
    setQuality(q) {
      quality.textContent = `Quality: ${q === 'low' ? 'Low' : 'High'}`;
    },
    setMuted(m) {
      mute.textContent = m ? 'Sound: Off' : 'Sound: On';
    },
  };
}
