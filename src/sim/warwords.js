// What is said in the comms of a battle on the ground (the ground war design, §3d and §4), by whoever speaks for your army: each line
// once, one in so many seconds at the most, and one that had to wait too long is not said at all. groundwar.js tells it what has happened.

/** At most one line in so many seconds, and how long one may wait for its turn. */
export const APART = 8, WAITS = 14;

const NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
const COUNT = [null, 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
export const SAID = Object.freeze({
  attack: "That's our armour below you. Their first post is just past it. Open it up for us.",
  push: "That's our armour below you. The post ahead is nobody's yet. Get us to it.",
  defend: "That's our armour below you. They're coming for our posts. Break them up before they get there.",
  /** To a pilot who has never flown over such a battle: how it is won, after the first line. */
  first: Object.freeze(['Break what holds a post and we take it.', 'Our guns fire at whatever you hit.']),
  open: 'That post has no guns left. Our tanks can take it now.',
  taken: Object.freeze(["Post's ours. On to the next.", "That's another one ours. Keep going.", 'One more. They are running out of posts.']),
  lost: Object.freeze(["They've taken a post. Hit their tanks and ours can take it back.", "Another post gone. Don't let them get to the next."]),
  raid: 'Fliers on the armour.',
  bombers: 'Our bombers are going in on their post.',
  ferry: 'Our dropship is coming down behind the line. Keep their fliers off it.',
  ferryLost: 'Our dropship is down, and all it carried.',
  /** With so many vehicles aboard. */
  ferryShot: (n) => `That dropship's down with its load. ${COUNT[n]} fewer for us.`,
  won: "That's the line. It's ours. The gate is open behind you.",
  lostAll: "They're through. We can't hold it. The gate is open behind you.",
  dryWon: "Nobody left on either side, and we hold more of it. That's ours. The gate is open behind you.",
  dryLost: 'Nobody left on either side, and we never broke them. The gate is open behind you.',
});
/** Wave `w` of theirs, from 0, with so many dropships behind it. */
export const waveLine = (w, drops) => `${NTH[w]} wave.${drops === 0 ? '' : drops === 1 ? ' A dropship behind it.' : ' Dropships behind it.'}`;

/** `say(text)`: one line in the comms; `now()`: the time (s). */
export function createWords(say, now) {
  const said = new Set(), queue = [];
  let next = 0;
  return {
    /** `text` has its turn next, or soon: never twice in one battle. Of a list the first not said yet. `first`: before all that wait; `waits`: how long it may (s);
     * `holds()`: whether it is still so as its turn comes, or it is not said. */
    say(text, first = false, waits = WAITS, holds = null) {
      const line = Array.isArray(text) ? text.find((one) => !said.has(one)) : text;
      if (!line || said.has(line)) return;
      said.add(line);
      queue[first ? 'unshift' : 'push']({ line, till: now() + waits, holds });
    },
    /** …and that is the last: nothing that still waited is said. */
    last(text) { queue.length = 0; queue.push({ line: text, till: Infinity }); },
    step() {
      while (queue.length && (queue[0].till < now() || queue[0].holds?.() === false)) queue.shift();
      if (!queue.length || now() < next) return;
      next = now() + APART;
      say(queue.shift().line);
    },
  };
}
