// What the radio says when you fly the Starwake (the story design, Part 5; the approved words' "Afterwards"): your wing as it
// arrives, a mate mended in its wake, your capital ship, a rival who meets it or knows you, and their capital ship. Plain
// lines, taken into lines.js and rivals.js; when one may be said is facts.js mayNotice's.
export const STARWAKE = Object.freeze({
  arrive: ['I can see your wake from here, lead.', 'My grandmother used to tell me about that ship.', "Never thought I'd fly beside it.", "It's quieter than I expected."],
  mending: ["My hull's closing up. Is that you?", 'Stay in the light. It helps.'],
  yourCapital: ['We see the Starwake. All decks, it is with us.', 'Half the crew is at the windows. Good hunting.'],
  stranger: ["That can't be the Starwake.", 'We were told it was lost.', 'They gave it guns. Of course they did.'],
  known: ['So it was you who found it.', "It suits you. I'm still going to shoot at it.", 'I heard those recordings too, you know.'],
  theirCapital: ['That ship belongs to all of us. Bring it down gently, if you can.', 'Keep it away from the bays.'],
  echo: 'There you are.',
});
/** The words of all of them, to know one as it is said. */
export const STARWAKE_WORDS = new Set(Object.values(STARWAKE).flat());
