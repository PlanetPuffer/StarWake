// The words of the Starwake's story, as the owner approved them (docs/superpowers/specs/2026-12-23-starwake-story-words.md):
// each chapter's name, the line the log closes it with, its four recordings (the year, who speaks, what they say), the
// page found in its sector and its relic; and the ending of each side. Data only: voyage.js says when.

const recording = (year, who, ...lines) => Object.freeze({ year, who, text: lines.join('\n') });
const page = (title, ...paragraphs) => Object.freeze({ title, paragraphs: Object.freeze(paragraphs) });
const chapter = (name, line, relic, recordings, found) => Object.freeze({ name, line, relic, recordings: Object.freeze(recordings), page: found });

/** The chapters in order, the first at index 0. */
export const CHAPTERS = Object.freeze([
  chapter('The long road', 'We all came here on one ship. The gates are the road it left.', 'The gate key', [
    recording(1, 'The captain', 'The Starwake left today. None of us will see the end of it.', "Our grandchildren's children might. We are going anyway."),
    recording(9, 'The captain', 'We leave a gate behind us every year, so others can follow.', 'Each one has a beacon. If you hear this, you are on our road.'),
    recording(31, 'A girl, six years old', 'Gran says she once walked so far she could not see a wall.', 'I asked what was holding the air in. She went quiet.'),
    recording(58, 'The captain', 'I am the last one aboard who remembers home.', 'They ask me what it was like. I tell them it was windy.'),
  ], page("From the tender's logbook",
    'Beacon 1. I was built to start the beacons and follow the ship. Each one wakes the next. Everything works.',
    'Beacon 40. Everything works.',
    'Beacon 112. Years ago one of the children painted a name on me. It says Patience. I have looked after it.',
    'Beacon 203. Nobody has called for some time.',
    'Beacon 241. That was the last one they gave me. The first ones have gone dark by now. I will go back and start again, in case somebody is late.')),
  chapter('The living hull', 'Its hull was alive. Somebody taught it to look after us.', 'Wreck drones', [
    recording(112, "The hull's engineer", 'The hull was grown, not built, so the crew call me the gardener.', 'Something tore it last night. By morning it had closed by itself.'),
    recording(118, "The hull's engineer", 'It has grown its own repair drones. We never drew them.', 'They carry and clean and weld. It must have been watching us.'),
    recording(131, "The hull's engineer", 'A man came loose outside today, and the hull reached out and took him in.', 'He came back warm. He says it was like being held.'),
    recording(140, "The hull's engineer", 'I have given it three rules, for when there is nobody left to ask.', 'Close the wound. Keep them warm. Leave nobody outside.'),
  ], page('For whoever looks after the hull next',
    'Talk to it. It does not understand, but it heals better near voices. Never cut it when you are angry. Take the old drones apart every year, or there will be too many.',
    'There is one thing I never managed to teach it. It cannot tell us from the ship. When a pipe breaks, it mends the pipe. When you break your arm, it will try to mend that too. Be patient with it. It thinks we are part of the ship.')),
  chapter('The split', 'We split over who should have it. That was the start of the war.', 'Two guns', [
    recording(241, 'A speaker for the council', 'We have arrived. There is ground here, and more worlds beyond.', 'Everyone is asking one question. Whose is the ship now?'),
    recording(246, 'A shipwright', 'The council took the law books. We took the yards and the tools.', 'We kept that ship flying. It should be ours.'),
    recording(249, 'A judge', 'The yards want to cut it open and learn how it grows.', 'It carried every one of us. You do not do that to it.'),
    recording(252, 'A young pilot', 'The first shot was fired today. Nobody will say who fired it.', 'My sister is on the other side.'),
  ], page('Two messages, sent on the same day',
    'From the council of the core worlds, who became the Compact. The ship carried us all and belongs to us all. It must be kept safe. Nobody can be trusted with it but us.',
    'From the masters of the yards, who became the Hegemony. The ship carried us all and belongs to us all. It must be kept safe. Nobody can be trusted with it but us.')),
  chapter('The last watch', 'The last of the crew took it away to stop the war. She was alone with it for a long time.', "The old guard's lamp", [
    recording(260, 'The last watch', 'Five of us are left aboard. Both fleets say they are saving us.', 'The hull heals every hit. Each time, it takes a bit more in.'),
    recording(261, 'The last watch', 'It closed over a wrecked fighter today. The pilot was still inside.', 'It thinks she is one of ours. It is keeping her warm.'),
    recording(262, 'The last watch', 'They fight because they know where the ship is. So nobody will know.', 'I have sent the others back. I am taking it out into the dark.'),
    recording(262, 'The last watch, to her guard', 'Hold at the last beacon. Let nobody past until I call you in.', 'I will call. I promise.'),
  ], page('Year 263, the last watch',
    'I meant to call him. The hull has grown over the antenna, and it will not let me cut it. At night I read it the crew list, every name, and then it goes quiet. I think it is afraid somebody will be left outside.',
    'He will wait. He has always done what I asked. The hull will have found him by now, and it will be keeping him going, the way it does. If you ever reach the last beacon, play him this. You can come in now. He knows my voice.')),
  chapter('Starwake', 'The Bloom is the ship, and everything that has grown from it. It is still looking for its crew.', 'The berth', [
    recording(264, 'The last watch', 'It sends the drones out now. They come home with broken ships.', 'There are always more. The war is feeding it.'),
    recording(270, 'The last watch', 'It has learned to talk. It only has our words, so it uses those.', 'This morning it asked me if I was warm.'),
    recording(291, 'The last watch', 'I am old, and it has noticed. It has started to hold me up.', 'I could tell it to let go. I do not think I will.'),
    recording(null, 'The ship', 'Close the wound. Keep them warm. Leave nobody outside.', 'Where is everybody?'),
  ], page('A page the ship wrote',
    'The Starwake left today. None of us will see the end of it. I asked what was holding the air in. I was holding the air in.',
    'There were many of you and I kept you warm. Then it was quiet. I went to look. I found some of you outside, and they were cold, so I closed the wound. I found some more. They do not talk.',
    'I have kept a place for everybody. You can come in now.')),
]);

/** The story's last page, by the side you flew for (voyage.js endOf): the approved endings, each cut to a page of 40 words at most. */
export const ENDINGS = Object.freeze({
  compact: page('The Compact', 'Somebody from the council read it the crew list, every name. It took two days. When she had finished, the lights went down, and it slept.', 'The small ship still wakes for you. Its watch is yours now.'),
  hegemony: page('The Hegemony', 'They clamped it in the great yard and painted it bronze. It will not start for them.', 'Then you walk past, and it wakes up. They have left the seat the way you had it.'),
  bloom: page('The Bloom', 'It asked where everybody was, and you told it. They had arrived.', 'It was quiet for some time. It is not angry. It wanted to know if they were warm.'),
  none: page('Nobody', 'You climbed out, left the hatch open, and stood back. For a long time nothing moved.', 'Then it came after you, slowly, and stopped beside you, and waited. The hatch was still open.'),
});

/** Every recording in the story's order. */
export const RECORDINGS = Object.freeze(CHAPTERS.flatMap((c) => c.recordings));

/** When recording `r` was made and who speaks, as the log and the comms head it: "Year 31 · A girl, six years old". */
export const headOf = ({ year, who }) => (year === null ? who : `Year ${year} · ${who}`);

/** What Encounters says besides of what the road left (the story design, Part 6), once so many recordings are `heard` and chapters `done`. */
export const NOTES = Object.freeze({
  derelict: [
    { heard: 1, done: 0, text: 'Some are relays the Starwake left along its road, and still hold a voice.' },
    { heard: 1, done: 1, text: 'They stand between its gates. A gate stays shut while there is fighting near it.' },
  ],
  leech: [{ heard: 1, done: 2, text: 'It clings to a hull as a repair drone does. It was one, and grew wild.' }],
  maelstrom: [{ heard: 1, done: 1, text: 'The ball in its arms is a gate engine, still running.' }],
});
