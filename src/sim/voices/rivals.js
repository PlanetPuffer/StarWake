// What the other side says on the radio (docs/superpowers/specs/2026-12-21-radio-voices-design.md §3): rivals, the
// bounty's ace and the Reaver, as the owner approved the lines in its appendix, by call (RIVAL_CALLS) and by whose line it
// is, as lines.js does for your squad: `any`, a side's (`compact`, `hegemony`), a `rookie`'s, a temper's or a
// background's; `facts` holds the lines about one fact whoever says them. The ten exchanges are EXCHANGES, each written
// whole. A line that states something `needs` it (the facts onair.js works out). More lines go straight into these lists.
//
// `{me}` is the speaker, `{who}` your pilot it concerns, `{n}` a count in words (`count` names which), `{ago}` how long
// since, `{place}` a front or a sector (of your downing them; `{there}` and `{since}` of their downing you).

const asLine = (line) => (typeof line === 'string' ? { text: line } : line);
const needs = (facts, line) => ({ ...asLine(line), needs: facts.split(' ') });
/** A line with a turn of wit or menace to it; every other is plain talk (as in lines.js). */
const wry = (line) => ({ ...asLine(line), wry: true });
/** A line whose `{n}` is the count `count` (see onair.js). */
const counting = (count, facts, text) => ({ ...needs(facts, text), count });
/** Lines of a hail by a rival with nothing between you. */
const own = (...lines) => lines.map((text) => needs('own', text));

/**
 * What each call is: its `priority` (radio.js), the `chance` it is said at all when its moment comes, and how long after
 * it the radio is asked again while the air is taken (`wait`, seconds).
 */
const call = (priority, chance, wait, more = {}) => Object.freeze({ priority, odds: 1, chance, wait, small: false, answers: null, ...more });
export const RIVAL_CALLS = Object.freeze({
  hail: call(2.25, 1, 3),
  ward: call(2, 1, 20),
  silence: call(1, 1 / 3, 5, { answers: 'hail' }),
  taunt: call(1, 1 / 3, 10),
  hitHard: call(2, 1 / 2, 3),
  breakOff: call(2, 1 / 2, 5),
  mateLost: call(2, 1, 8),
  gloat: call(2, 1, 8),
  downsYou: call(3, 1, 0), // your death: heard as a mate's is
  lastWords: call(2.5, 1, 8), // a downing: it cuts in on small talk, their own hail of a moment ago included
  nemesisEnd: call(3, 1, 8), // the third victory over a nemesis (story.js): always heard
  aceArrive: call(2, 1, 4),
  aceHit: call(2, 1, 3),
  aceFalls: call(2, 1, 8),
  acePaid: call(3, 1, 0),
  reaverArrive: call(1, 1, 5),
  reaverTurn: call(2, 1, 4),
});

export const RIVAL_LINES = Object.freeze({
  hail: {
    compact: [
      ...own(wry("This is {me}. I'd like your surrender or, failing that, your attention."), wry("{me}, of the Compact. I'll try to be quick about this."), wry("I've read your file. It was short. Let's keep it short."), wry("Do hold still. I've somewhere to be.")),
      wry(needs('score youShot youShotAgo', 'You left me drifting, {ago}. I had time to compose this.')),
      wry(needs('score youShot youShotAt', 'Do you know how long a pod takes to go cold? {place}. I do.')),
      wry(counting('downed', 'score youShotMany', "{n} times, now. I'm told it builds character.")),
      wry(needs('score youShotOnce', "You shot me down once. I'd call it rude, but it was very neat.")),
      wry(needs('score theyShot', "You again. I was sure I'd finished that sentence.")),
      wry(needs('score theyShotAt', "We met at {there}. You'll remember it as the end.")),
      needs('turned', 'You flew with us, once. I had your left.'),
      counting('wing', 'turned turnedMany', "{n} runs I held your wing. I know what you do when you're frightened."),
      needs('own', 'This is {me}. I have you on my scope.'),
      needs('own', '{me} here. Turn back while you can.'),
      needs('own', 'I am {me}. Let us settle this.'),
      needs('score youShot', 'You shot me down. I have not forgotten.'),
      needs('score theyShot', 'I beat you once. I will be careful anyway.'),
      needs('turned', 'I remember flying beside you. I am sorry for this.'),
    ],
    hegemony: [
      ...own(wry('{me}. Hold still. It hurts less.'), wry("{me} here. I build things and I break things. It's not a building day."), wry('The yards send their regards. All at once.')),
      wry(needs('own abroad', "You're a long way from home. That's all right. So am I.")),
      wry(needs('score youShot youShotAt', "{place}. They sent me the bill for that ship. It's yours.")),
      wry(counting('downed', 'score youShotMany', "You've had {n} ships off me. The yard sends its thanks.")),
      wry(needs('score youShotOnce', "You put me down once. I got up. That's the whole story.")),
      wry(needs('score youShot', 'They pulled me out with a crane. I told them to keep the engine warm.')),
      needs('score theyShot theyShotAgo', 'I put you down {since}. Stay put this time.'),
      wry(needs('score theyShot', "I know that hull. I've seen the inside of it.")),
      wry(needs('score theyShot', 'They fixed you. Good. I was proud of that work.')),
      needs('turned', "That's our training under the wrong paint."),
      counting('wing', 'turned turnedMany', 'I held your wing {n} runs. Turn round and go home.'),
      needs('own', '{me}. I see you.'),
      needs('own', 'This is {me}. You should not be here.'),
      needs('own', '{me} here. Last chance to turn round.'),
      needs('score youShot', 'You put me in a pod. I came back.'),
      needs('score theyShot', 'I have beaten you before. Get ready.'),
      needs('turned', 'You were one of ours. I have not forgotten.'),
    ],
    rookie: own('This is {me}. Prepare yourself. Please.'),
    choir: own(wry("You're rushing the beat. Listen.")),
    charts: own(wry("I've plotted where you fall. It isn't far.")),
    cards: own(wry("I'll raise you one hull.")),
    garden: own(wry('Everything out here goes to seed in the end.')),
    stage: own(wry("What an entrance. Let's work on your exit.")),
    yard: own(wry("Somebody built that ship with care. I'm sorry for them.")),
    galley: own(wry("Low heat, long time. That's how it's done.")),
    mine: own(wry("You're scared of the dark. I can tell by the lights.")),
    ledger: own(wry("Let's see. Debts, debts, debts... ah. You.")),
    letters: own(wry('Dear Tilde: I found them.')),
    facts: {
      bySlugs: [wry(needs('score', 'Slugs, last time. I still find the pieces.'))],
      byBeam: [wry(needs('score', 'You left a very clean hole last time. I have the scar to match.'))],
      byBlast: [wry(needs('score', "You got me with a blast and a lucky angle. I've looked up the angle."))],
      oneEach: [wry(needs('score', 'One each. Shall we?')), wry(needs('score', 'One each. Somebody ought to win.'))],
      mateGotThem: [wry('Which of you is {who}? ...Ah. There you are.'), wry('{who}. Come out from behind your lead.')],
      mateGotThemAway: [wry("{who} not flying today? Pity. You'll pass it on.")],
      gotMate: ["{who}! They put you back together. I'd wondered."],
      killedMate: ["Is that {who}'s place behind you? It looks empty."],
      swornYou: ["Everyone else can leave. I'm here for you.", wry("I promised someone your ship. Don't make a liar of me."),
        'You shot me down. I came back for you.',
        'This is between you and me.',
        'I have no business with the others. Only with you.',
        'I have thought about how you beat me. I am ready now.',
        'I did not come here to turn back.',
        'You beat me, and I have not stopped thinking about it.',
        wry('I owe you one ship, slightly used.'),
        wry(needs('leads', "Flight, spread out. The quiet one's mine.")),
      ],
      swornMate: ['No war today. Just you, {who}.',
        '{who}. You shot me down. My turn.',
        'I am here for {who}. The rest of you can go.',
        '{who}, I have been looking for you.',
        '{who}. I hoped you would be here.',
        wry('{who}. You still owe me a ship.'),
      ],
      nemesis: ['You know who this is.', wry("They gave me a name because of you. I'd have kept my own."), wry('People ask about us, you know.'),
        'It is me again.',
        'We keep meeting. It ends with one of us.',
        'Here we are again.',
        'I knew it would be you.',
        'They call me {title} now. That is your doing.',
      ],
      nemesisOnce: ['They named me, and you beat me anyway. Not this time.'],
      nemesisTwice: [wry('Every ship they give me ends up with your holes in it. Come on, then.'),
        'If I lose this one, I am done.',
        'You have beaten me before. This is the last time.',
      ],
      leadsAlone: [wry({ text: '{n} of us, one of you. I did ask for a fair fight.', count: 'flight' }),
        { text: '{n} of us are here. You are on your own.', count: 'flight' },
      ],
    },
  },
  ward: {
    compact: [
      wry(counting('out', 'outMany', "{n} more runs, they say. Don't let anyone else shoot you down.")),
      'The ward is very white. I think of you often.', "They've let me have a window. I can see the fighting. I can't see you.",
    ],
    hegemony: ["Bed four. It's dull. Stay alive till I'm out.", wry("They say rest. I'm resting. I'm resting at you.")],
    letters: [wry("Dear Tilde: the food is terrible and I'm winning at nothing.")],
  },
  silence: {
    any: ["Nothing? They said you don't talk.", wry('Say something. Anything. No? All right.'), 'You could just say hello.',
      'No answer. Very well.',
      'I know you can hear me.',
      'As you like. We will do this quietly.',
    ],
    facts: { youShotMany: [counting('downed', 'score', "{n} ships I've lost to you, and I've never heard your voice.")] },
  },
  taunt: {
    compact: [wry("You fly as if you're being graded."), wry("I've had tea go cold faster than this."), wry("Is that the gun they gave you? I'm so sorry."),
      'I have your measure now.',
      'You are tiring. I can see it.',
    ],
    hegemony: [wry("Nice ship. I'll send the pieces back."), wry("You dance. I weld. Let's see who tires."),
      'Stay and fight.',
      'You cannot keep that up.',
    ],
  },
  hitHard: {
    compact: ["Ow. All right. That one's yours.", wry("Good hit. Kindly don't do it again."),
      'I am hit. Still flying.',
      'That hurt. Well done.',
    ],
    hegemony: [wry("Dent. It's a dent."), wry("You'll pay for the paint."),
      'That took a piece of my hull.',
      'That one went deep.',
    ],
  },
  breakOff: { any: ['Another time.', wry("This isn't running. It's scheduling."), wry('I know when to leave a party.'),
      'I am pulling back.',
      'Enough for today.',
      needs('hurt', 'Too much damage. I am leaving.'),
    ] },
  mateLost: {
    any: ["{who}! ...You'll answer for {who}.", 'That was my friend you just shot.',
      '{who} is gone. You will pay for that.',
      needs('staying', 'I have lost {who}. I am not leaving now.'),
      '{who}! Answer me.',
    ],
    bold: [wry('{who} owed me money. Now you do.')],
  },
  gloat: {
    compact: ["{who} flew well. I'd want someone to say so.", wry("That's {who}. Is it getting cold out there?"),
      '{who} is down. Yours is a smaller flight now.',
      'I am sorry about {who}. It had to be done.',
    ],
    hegemony: [wry("One wing gone. Let's see you fly on the other."), "{who}'s down. Nothing personal.",
      '{who} is out of it.',
      'That was {who}. You are next.',
    ],
    facts: { settled: ['That was for shooting me down, {who}.', 'I came for {who}. That is done.', wry('{who} and I are even. I feel better.')] },
  },
  downsYou: {
    compact: ['And there it is. Good fight. Go home.', wry("You'll be back. I'll leave a light on."), "I'd hoped for more, honestly.",
      'It is over. You fought well.',
    ],
    hegemony: ['Down. Stay down.', "Somebody fetch them out. I'm not finished with that one.",
      'That is the end of it.',
      'Finished.',
    ],
    facts: {
      youShotAt: ["That's for {place}."],
      nemesis: ["I thought I'd feel something.", 'It is done, then.', 'So that is how it ends.'],
      swornYou: ['That was for shooting me down.', 'That is what I came for.'],
      friendOwed: ["That's for {who}."],
    },
  },
  lastWords: {
    compact: [wry(needs('shot', 'Oh. Well flown.')), 'Tell them I was... no. Never mind.',
      wry('I had rather more planned.'),
      needs('shot', wry('You might have let me finish.')),
      wry('Mention me, if anyone asks.'),
      wry(needs('shot', 'Neatly done. I hate that.')),
      wry(needs('shot', 'How very thorough of you.')),
      'I am going down.',
      'Ship is lost. Goodbye.',
      needs('shot', 'You have me. Well done.'),
    ],
    hegemony: [needs('shot', 'Good shot. That was a good shot.'), wry('Should have checked that weld.'),
      'Huh. I had that wrong.',
      wry('The yard is going to shout at me.'),
      wry("Shift's over, then."),
      needs('shot', 'Fine. Yours.'),
      wry(needs('shot', "I'd have done it the same way.")),
      'Losing the ship.',
      'That is me finished.',
      needs('shot', 'You got me.'),
    ],
    facts: {
      burned: ["Pod. Pod. Where's the—", "If there's a pod in this heap, I'll see you again.",
        wry("It's getting warm in here. Excuse me."),
        wry("Where's the lever? There's always a lever."),
      ],
      thirdFall: [wry(counting('falls', 'thirdFall', "That's {n} ships. They'll start charging me."))],
    },
  },
  nemesisEnd: { any: [wry("Who's going to chase you now?"), wry("I had a line ready for this. It's gone."),
      'That was my last chance. I am finished.',
      'I think I always knew it would be you.',
      'No more after this one. Goodbye.',
      'You win. That is the end of it.',
    ] },
  aceArrive: { any: [wry('{me}. No flag, no friends, no refunds.'), wry("Nothing personal. It's barely even professional."), wry("Someone's paying for you. Not much. Don't be hurt."), wry(needs('alone', 'Both your navies want me dead. Only you turned up.')),
      '{me}. I have been paid to find you.',
      'This is only work. Nothing more.',
    ] },
  aceHit: { any: [wry("Careful. That's the resale value."),
      'You are better than I was told.',
      'That is a real hit.',
    ] },
  aceFalls: { any: [wry("How much was I worth? ...That's insulting."), wry('Keep the change.'),
      'It was only a job.',
      'This job went badly.',
    ] },
  acePaid: { any: [wry('Paid. Next.'),
      'Job done.',
    ] },
  reaverArrive: { any: [wry("Don't mind us. Just here for the metal."), wry('Are you using that hull?'),
      'We take what is left. Stay clear.',
    ] },
  reaverTurn: { any: [wry('Leave it, leave it. Fine. Them first, then the scrap.'),
      'You fire on us, we fire on you.',
    ] },
});

/** Seconds a hail's card holds the centre (ui/messages.js); the first answer to it waits for it to leave (onair.js). */
export const HAIL_TIME = 3.5;

/** Every fact a rival's line may need (onair.js works them out). */
export const RIVAL_FACTS = Object.freeze([
  'own', 'isRookie', 'score', 'youShot', 'youShotOnce', 'youShotMany', 'youShotAt', 'youShotAgo', 'bySlugs', 'byBeam', 'byBlast',
  'theyShot', 'theyShotAt', 'theyShotAgo', 'oneEach', 'mateGotThem', 'mateGotThemAt', 'mateGotThemAway', 'gotMate', 'abroad',
  'killedMate', 'killedFriend', 'alone', 'turned', 'turnedMany', 'outMany', 'shot', 'burned', 'thirdFall', 'friendOwed',
  'hurt', 'staying', 'swornYou', 'swornMate', 'settled', 'nemesis', 'nemesisOnce', 'nemesisTwice', 'oldFriend', 'leads', 'leadsAlone',
]);

/** A turn of the speaker's (the rival or the ace) or your pilot's, `after` seconds after the one before. */
const them = (text, after = 1.8) => ({ by: 'them', text, after });
const mate = (text, after = 1.8) => ({ by: 'mate', text, after });
/**
 * The exchanges a moment may bring in place of its one line (§3.1): the `call` it stands in for, what it `needs`, the
 * count its `{n}` is, and its turns. The appendix's numbers 4 and 5 come with quarter and the honour duel.
 */
export const EXCHANGES = Object.freeze([
  { call: 'hail', needs: ['mateGotThem', 'mateGotThemAt'], turns: [them('Which of you is {who}?'), mate('Depends who\'s asking.'), them("You cut my tail off at {place}. I'd like yours.")] },
  { call: 'hail', needs: ['killedFriend'], turns: [mate("That's {foe}. That's the one who got {who}."), them('{who}. Was that the name?'), mate("You'll remember mine.")] },
  { call: 'hail', needs: ['score', 'youShotMany'], count: 'downed', turns: [them("{n} ships I've lost to you, and I've never heard your voice."), them('Not even now?', 3), mate("Don't take it to heart. Lead doesn't talk to us either.")] },
  { call: 'hail', needs: ['turned', 'turnedMany'], count: 'wing', turns: [them("{n} runs I held your wing. I know what you do when you're frightened."), mate('What do they do?'), them("Get better. It's very annoying.")] },
  { call: 'aceArrive', needs: [], turns: [them("Nothing personal. It's barely even professional."), mate('What are they paying?'), them("For you? Nothing. You're extra.")] },
  { call: 'hail', needs: ['own', 'isRookie'], turns: [them('This is {me}. Prepare yourself. Please.'), mate('First day?'), them('...Second.')] },
  { call: 'hail', needs: ['gotMate'], turns: [them('{who}! They put you back together.'), mate('Most of me. You kept a bit.'), them("It's on a shelf.")] },
  { call: 'hail', needs: ['nemesis', 'oldFriend'], turns: [them('People ask about us, you know.'), mate('What do you tell them?'), them('That lead still drifts left when it matters.')] },
  { call: 'hail', needs: ['swornMate'], turns: [them('You shot me down, {who}.'), mate('You would have done the same.'), them('I am about to.')] },
]);
