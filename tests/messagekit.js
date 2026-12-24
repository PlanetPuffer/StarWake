// What a message says (src/ui/messages.js), for the tests that read its words.
import { arrivalGoal, arrivalMessage, messageFor } from '../src/ui/messages.js';

/** The centre card of event `ev`: its head, then its line under where it has one. */
export const cardSaid = (ev, sim = {}) => {
  const { head, under } = messageFor(ev, sim).centre;
  return under ? `${head} / ${under}` : head;
};

/** What event `ev` has read out without showing it. */
export const readOut = (ev, sim = {}) => messageFor(ev, sim).say;

/** The news line of event `ev`. */
export const newsSaid = (ev, sim = {}) => messageFor(ev, sim).news.text;

/** A sector's arrival: its card (the small line over, the head, the line under), its news and the goal on the status line. */
export function arrivalSaid(sim) {
  const { centre, news = [] } = arrivalMessage(sim);
  return { card: [centre.over, centre.head, centre.under].filter(Boolean).join(' / '), news: news.map((n) => n.text), goal: arrivalGoal(sim) };
}
