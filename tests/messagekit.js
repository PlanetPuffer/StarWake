// What a message says (src/ui/messages.js), for the tests that read its words.
import { arrivalGoal, arrivalMessage, messageFor } from '../src/ui/messages.js';

/** The turning point of event `ev`: its head, then its line under where it has one. */
export const turnSaid = (ev, sim = {}) => {
  const { head, under } = messageFor(ev, sim).turn;
  return under ? `${head} / ${under}` : head;
};

/** What event `ev` has read out without showing it. */
export const readOut = (ev, sim = {}) => messageFor(ev, sim).say;

/** The news line of event `ev`. */
export const newsSaid = (ev, sim = {}) => messageFor(ev, sim).news.text;

/** A sector's arrival: its turning point (the head, the line under), its news and the goal on the status line. */
export function arrivalSaid(sim) {
  const { turn, news = [] } = arrivalMessage(sim);
  return { turn: [turn.head, turn.under].filter(Boolean).join(' / '), news: news.map((n) => n.text), goal: arrivalGoal(sim) };
}
