// Draws one view of the settings drawing (see index.html).
import { createControls } from '../../../src/ui/controls.js';

// the game's own stylesheet, before the drawing's
const template = await (await fetch('../../../src/index.template.html')).text();
const game = document.createElement('style');
game.textContent = template.match(/<style>([\s\S]*?)<\/style>/)[1];
document.head.prepend(game);

const view = new URLSearchParams(location.search).get('view') || 'a-sound';
const frame = '<img class="frame" src="frame.jpg" alt="">';

const SOUND = [
  ['Music', 70],
  ['Your weapons and abilities', 100],
  ['Enemy and friendly weapons', 80],
  ['Hits and explosions', 85],
  ['Ships and engines', 100],
  ['Warnings and messages', 100, 'These warn you of missiles.'],
  ['Menus', 60],
];
const row = ([name, at, note], lead = false) => `
  <div class="vol${lead ? ' lead' : ''}">
    <div class="name">${name}${note ? `<small class="caution">${note}</small>` : ''}</div>
    <input type="range" min="0" max="100" step="5" value="${at}" style="--at:${at}%" aria-label="${name}">
    <output>${at}%</output>
    ${lead ? '<span></span>' : `<button type="button" class="play" aria-label="Play an example of ${name}"></button>`}
  </div>`;
const pick = (choices) => `<div class="pick" role="group">${choices.map((c, i) => `<button type="button" aria-pressed="${i === 0}">${c}</button>`).join('')}</div>`;

const sound = `
  <div class="vol lead"><div class="name">Sound<small>M turns all sound on and off.</small></div>${pick(['On', 'Off'])}</div>
  ${row(['Overall', 90], true)}
  <hr>
  ${SOUND.map((s) => row(s)).join('')}
  <div class="under"><button type="button">Back to normal</button></div>`;
const choice = (name, choices, note) => `<div class="choice"><div class="name">${name}</div>${pick(choices)}<p>${note}</p></div>`;
const graphics = [
  choice('Quality', ['High', 'Low'], 'Low is for a computer that stutters or runs hot.'),
  choice('Frame rate', ['60', 'Display'], 'Display draws every refresh of your screen. 60 runs cooler.'),
  choice('Strange sights', ['Full', 'Less'], 'Less stops strange things taking over your readouts.'),
].join('');
const controls = '<section id="controls" aria-label="Controls"></section>';
const head = '<h2>Settings</h2>';
const foot = '<div class="foot"><button type="button" class="back">Back</button><span>Esc</span></div>';

let page;
if (view === 'pause') {
  page = `<div id="screen" class="paused"><div class="screen-inner">
    <h1 id="screen-title">PAUSED</h1>
    <div class="screen-sub">Loadout changes apply at the next sector, or when you land\nSector seed 4009362391</div>
    <div class="screen-buttons"><button type="button" id="btn-resume">Resume</button><button type="button">Loadout</button><button type="button">Settings</button><button type="button">End run</button></div>
  </div></div>`;
} else if (view === 'b') {
  page = `<div class="scrim"><div class="sheet wide">${head}
    <div class="cols">
      <section><h3>Sound</h3>${sound}</section>
      <section><h3>Graphics</h3>${graphics}</section>
      <section><h3>Controls</h3>${controls}</section>
    </div>${foot}</div></div>`;
} else {
  const tab = view.slice(2);
  const tabs = ['sound', 'graphics', 'controls'].map((t) => `<button type="button" role="tab" aria-selected="${t === tab}">${t}</button>`).join('');
  const body = { sound, graphics, controls }[tab];
  page = `<div class="scrim"><div class="sheet tabbed">${head}<div class="tabs" role="tablist">${tabs}</div><div class="body ${tab}">${body}</div>${foot}</div></div>`;
}
document.body.innerHTML = frame + page;

const root = document.getElementById('controls');
if (root) {
  createControls(root, { onChange: () => {}, onClose: () => {} }).open();
  root.querySelector('.controls-done').remove(); // the page's own Back closes it
  root.insertAdjacentHTML('afterbegin', '<p class="mouse"><b>Mouse</b> aims · <b>Left click</b> fires · <b>Right click</b> secondary weapon</p>');
  document.activeElement?.blur();
}
await document.fonts.ready;
document.title = 'ready';
