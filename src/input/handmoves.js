// What the hand did, out of what the browser says it did. Under pointer lock Chrome's movement is wrong in two ways,
// and either would whip the view round in one frame:
//   a false jump  one piece of movement of hundreds of pixels that no hand made, soon after the lock lands or now and
//                 then in mid-flight, some of them minus the cursor's own place. Dropped.
//   a lump        the page hung, and all the hand did meanwhile comes at once. The last of it is given out over the
//                 next frames, and the older part dropped: the player was steering by a picture that stood still.
// All else passes at once and as it came, one turn an event. Times are in ms on the page's clock, as an event's `timeStamp` is.

const FAST = 15;       // px a ms: 15,000 px a second, half as fast again as the quickest flick
const SHORTEST = 8;    // ms: pieces may be stamped closer than the mouse sent them, so none is read as quicker than this
const LONGEST = 16.7;  // ms: nor any as slower, as a hand on the move sends one at least this often
const REST = 50;       // ms without a move: the hand was still, and sets off slower than it flicks
const LOOK = FAST * SHORTEST; // 120 px: no event this small holds a false jump to be told from a flick
const SETTLE_MS = 150; // after a lock lands
const SETTLE_PX = 40;  // the most one piece may move in that time
const HANG_MS = 50;    // a frame this long, and HANG_TIMES the usual one, is a hang: a slow machine's every frame is not
const HANG_TIMES = 3;
const KEEP_MS = 100;   // of a lump, what the hand did this long before the hang's end
const HAND_RATE = 5;   // px a ms: a lump is given out no faster than this quick hand, half a degree a ms as the mouse is set
const MOST_OWED = HAND_RATE * KEEP_MS; // so that it is over in about KEEP_MS

const KEPT = 30;       // odd moves remembered

/** `a` moved as `b` did: much the same way, and at least half as far. */
const like = (a, b) => a.x * b.x + a.y * b.y > 0 && Math.hypot(a.x, a.y) >= Math.hypot(b.x, b.y) / 2;
const px = (v) => Math.round(v * 10) / 10;

/**
 * The pieces of `move` as the pointer event before it tells them, without those that stand still. The whole move is
 * the one piece where the browser tells none, or tells of some other movement than the event's own.
 */
function piecesOf(move, pointer) {
  const list = pointer?.getCoalescedEvents?.() ?? [];
  const pieces = [];
  let x = move.movementX, y = move.movementY;
  for (const e of list) {
    x -= e.movementX;
    y -= e.movementY;
    if (e.movementX || e.movementY) pieces.push({ x: e.movementX, y: e.movementY, t: e.timeStamp });
  }
  if (pieces.length && Math.hypot(x, y) <= Math.max(2, Math.hypot(move.movementX, move.movementY) / 10)) return pieces;
  return [{ x: move.movementX, y: move.movementY, t: move.timeStamp }];
}

/**
 * `turn(x, y)` is given the hand's movement in pixels; `onOdd(entry)` what was dropped or eased:
 * { why: 'lock' | 'cursor' | 'jump' | 'hang', did: 'dropped' | 'given' | 'eased', x, y, since (ms from the move before),
 * frame (ms since the last frame began), usual (a frame's usual ms) }, an eased one with `kept`, the pixels given out.
 */
export function createHandMoves({ turn, onOdd = () => {} }) {
  const prev = { x: 0, y: 0, t: 0 }; // the hand's last move
  let held = null;  // a piece too fast to be true: only the next one can tell
  let waited = 0;   // frames it has been held
  let owedX = 0, owedY = 0;
  let frame = 0;    // when the last frame began; 0: none yet
  let usual = LONGEST;
  let settled = 0;  // when the lock's own jumps are over

  const note = (x, y, t) => { prev.x = x; prev.y = y; prev.t = t; };
  const odd = (why, did, p, now, more, last = prev.t) => onOdd({
    why, did, x: px(p.x), y: px(p.y), since: last ? px(p.t - last) : null, frame: frame ? px(now - frame) : null, usual: px(usual), ...more,
  });
  const began = (hung) => (hung ? Math.max(prev.t, frame) : prev.t); // when the piece after `prev` did
  const tooFast = (p, hung) => {
    const ms = p.t - began(hung);
    return Math.hypot(p.x, p.y) > FAST * (hung ? Math.max(SHORTEST, ms) : ms > REST ? SHORTEST : Math.min(LONGEST, Math.max(SHORTEST, ms)));
  };

  return {
    /** One mousemove, with the pointermove that came before it, `now` being when the page hears of it. */
    move(e, pointer, now) {
      const size = Math.hypot(e.movementX, e.movementY);
      const hung = frame > 0 && now - frame > Math.max(HANG_MS, HANG_TIMES * usual);
      if (!held && !hung && size <= (e.timeStamp < settled ? SETTLE_PX : LOOK)) {
        note(e.movementX, e.movementY, e.timeStamp);
        turn(e.movementX, e.movementY);
        return;
      }
      if (size === 0) return;
      const pieces = piecesOf(e, pointer);
      let x = e.movementX, y = e.movementY; // less what is not the hand's: the event's own sum, not one of the pieces
      let keptX = 0, keptY = 0;             // of a lump
      const before = held, last = prev.t;
      if (held) {
        x += held.x;
        y += held.y;
        pieces.unshift(held);
        held = null;
      }
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i], next = pieces[i + 1], far = Math.hypot(p.x, p.y);
        let why = null;
        if (p.t < settled && far > SETTLE_PX) why = 'lock';
        else if (far > LOOK && Math.abs(p.x + e.clientX) <= 1 && Math.abs(p.y + e.clientY) <= 1) why = 'cursor';
        else if (tooFast(p, hung) && !like(prev, p)) {
          if (!next) {
            held = p;
            waited = 0;
          } else if (!like(next, p)) why = 'jump';
        }
        if (why || held) {
          if (why) odd(why, 'dropped', p, now);
          x -= p.x;
          y -= p.y;
          continue;
        }
        if (p === before) odd('jump', 'given', p, now);
        if (hung) {
          const from = began(true);
          const share = p.t > from ? Math.min(1, Math.max(0, (p.t - Math.max(from, now - KEEP_MS)) / (p.t - from))) : Number(p.t >= now - KEEP_MS);
          keptX += p.x * share;
          keptY += p.y * share;
        }
        note(p.x, p.y, p.t);
      }
      if (!hung) {
        if (x || y) turn(x, y);
        return;
      }
      owedX += keptX;
      owedY += keptY;
      const owed = Math.hypot(owedX, owedY);
      if (owed > MOST_OWED) {
        owedX *= MOST_OWED / owed;
        owedY *= MOST_OWED / owed;
      }
      if (Math.hypot(x, y) > LOOK) odd('hang', 'eased', { x, y, t: e.timeStamp }, now, { kept: px(Math.hypot(owedX, owedY)) }, last);
    },
    /** A frame begins, after the moves it shows: what was held with no move to speak for it goes, and a part of a lump is given. */
    frame(now) {
      if (frame) usual += (Math.min(now - frame, HANG_TIMES * usual) - usual) / 20;
      if (held && waited++) {
        odd('jump', 'dropped', held, now);
        held = null;
      }
      frame = now;
      if (!owedX && !owedY) return;
      const share = Math.min(1, (HAND_RATE * usual) / Math.hypot(owedX, owedY));
      const x = owedX * share, y = owedY * share;
      owedX = share < 1 ? owedX - x : 0;
      owedY = share < 1 ? owedY - y : 0;
      turn(x, y);
    },
    /** The lock landed at `now`. */
    locked(now) { settled = now + SETTLE_MS; },
    /** Flight starts or stops, or the lock goes: nothing is owed from before. */
    clear(now) {
      held = null;
      owedX = owedY = 0;
      note(0, 0, 0);
      if (frame) frame = now;
    },
  };
}

/** The odd moves as stored, or none. */
export const mergeMoves = (stored) => (Array.isArray(stored) ? stored.slice(-KEPT) : []);

/** The last odd moves, kept under `moves` with the game's other settings, so that a save file tells of them. `later(fn)` runs the writing when the page is idle. */
export function createMoveLog(storage, later = globalThis.requestIdleCallback ?? setTimeout) {
  const moves = mergeMoves(storage.get('moves', []));
  let due = false;
  return (entry) => {
    moves.push({ at: Date.now(), ...entry });
    if (moves.length > KEPT) moves.shift();
    if (due) return;
    due = true;
    later(() => {
      due = false;
      storage.set('moves', moves);
    });
  };
}
