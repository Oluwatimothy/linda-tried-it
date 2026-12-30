// Lines Linda has ready. They cost nothing, arrive instantly, and mean a visit never
// goes quiet because a model is busy. Anything specific to the website comes from mind.ts.

const LINES = {
  start: [
    'Let me get my glasses on.',
    'All right. What have we got.',
    "Gerald, hush. I'm working.",
    "Let's have a look at you.",
    'Coffee, glasses, fern. Go on, then.',
  ],
  again: [
    "I'm back. Let's see what they've done with the place.",
    'Right. Let us see if anybody read my note.',
    "Same chair, same fern. Let's see what's changed.",
    'Morning. Show me what you did.',
  ],
  winback: [
    "One look. I'm not taking my coat off.",
    "I said I was done. But I'm nosy.",
    'You asked nicely. You have one minute.',
  ],
  waiting: [
    "It's thinking about it. So am I.",
    'I could have boiled an egg.',
    'Any day now.',
    'Somewhere a very small man is carrying this page over by hand.',
    "I'm going to count the kitchen tiles.",
    "I've had faster service at the DMV.",
  ],
  dead: [
    'Hm. Nothing.',
    'I pressed it. It knows I pressed it.',
    "That's a picture of a button, then.",
    "Nothing. I'll ask it once more, politely.",
    'Did that do anything? It did not.',
  ],
  'dead-again': [
    'Twice now. My microwave has better buttons.',
    'No. That one is for decoration.',
    "I've rung doorbells at empty houses that did more.",
    "Well, it isn't me.",
    "The copier at the school used to do this. We hit it. I can't hit this.",
  ],
  cookies: [
    "There's always a cookie thing.",
    'Cookies. And never once an actual cookie.',
    "I'll deal with you first, then.",
  ],
  popup: [
    "I haven't even sat down yet.",
    'Something jumped out at me. I was reading.',
    'I just got here, hon.',
    'Imagine a shop doing that. A man leaping out with a clipboard.',
  ],
  pestered: ["It wants to send me notifications. We've only just met.", "No, you may not. I don't know you."],
  noise: ["Good Lord, it's making noise.", "Who turned that on? I didn't turn that on."],
  broke: [
    "Well, that's broken.",
    'It fell over.',
    "That's an error. I didn't do that.",
    "Something's gone wrong back there.",
  ],
  blank: ["It's empty. There's nothing here.", "That's a blank page. I have a drawer full of those."],
  'ate-it': ['It threw away everything I typed.', 'Gone. All of it. I am not typing that again.'],
  quick: [
    'Well. That just worked.',
    'Opened right up. Somebody here has manners.',
    'Good. It did what it said.',
    'See, now that was easy.',
  ],
  hunting: [
    "It's got to be here somewhere.",
    'Down we go.',
    "I'll keep going till something makes sense.",
    'Still looking.',
  ],
  circles: ["I've been here before. It's the same page.", "And we're back where we started."],
  'told-off': ["It's cross with me. I only did what it asked.", "I'm being corrected by a box."],
  covered: ["There's something lying on top of it.", "I can see it. I just can't get to it."],
  'slow-press': ["It heard me. It's just taking its time.", 'I pressed it a while ago now.'],
  squint: ['Who is this written for, ants?', 'Pale grey on white. Very tasteful. Can anybody read it?'],
  jumpy: ['The page moved just as I went for it.', 'Hold still.'],
  pictures: ["There's supposed to be a picture there."],
  'not-that': ["That isn't what the button said.", 'I pressed one thing and got another.'],
  nosy: ["It wants my details and I still don't know what it does.", 'Buy me dinner first.'],
  'did-it': ["There. That's what I came for.", 'Done. Gerald, we did it.', "That's me sorted."],
  enough: [
    "That'll do me for today.",
    "I've seen enough to have an opinion.",
    'I think I have the measure of this one.',
  ],
  leaving: [
    "No. I'm going to go and water Gerald.",
    "That's enough. I have a fern who listens.",
    "I'm closing the lid.",
  ],
  'last-step': ["I've filled it all in. I don't press the last button on somebody else's website."],
  'other-site': ["This is somebody else's website now. Back we go.", "I've been sent across the street. I'll go back."],
  'sign-in': [
    "It wants an account. I don't open accounts on other people's websites, hon.",
    'Locked. You need an account to see anything.',
  ],
  'robot-wall': [
    "It wants me to prove I'm human. I'm not going to lie to it.",
    "It wants to know if I'm a robot. Well. Yes.",
    "Prove I'm not a robot. I can't do that, hon. I am one.",
  ],
  'no-such-place': ["There's nobody at that address."],
  'would-not-open': ["It won't open. I've knocked twice."],
  'too-slow': ['I waited. It never came.'],
  late: [
    'Oh. There it is. It was only slow.',
    'It heard me the first time, then. It was thinking about it.',
    'There you are. I had nearly gone home.',
  ],
  recheck: ['Now then. That button.', "Let's see about that thing from last time."],
  fixed: [
    'Oh. They fixed it. Gerald, they fixed it.',
    'Well, look at that. Somebody read my diary.',
    'That works now. Thank you.',
  ],
  'still-there': [
    'Same as last time. I did write it down for them.',
    'Still like that, then.',
    'I told them about this.',
    "That one's still on my list.",
    "Nobody's touched it.",
  ],
  bracing: [
    "I'm waiting for that box to jump out at me.",
    'Any second now. That box.',
    "Last time something leapt out about here. I'm ready for it.",
  ],
  quit: ["Get your pot, Gerald. We're leaving."],
  remembered: ['It remembered me. That was nice.'],
  'forgot-me': ["It's forgotten me completely."],
  'more-cost': ["Now, what does it cost? There's always a number somewhere."],
  'more-who': ['I like to know who I am dealing with.'],
  'more-ask': ['Suppose I had a question. Who would I ask?'],
  'more-example': ['Fine words. Show me one.'],
  'more-rules': ['I always read the small print. Thirty-one years of permission slips.'],
  'more-new': ["While I'm here, let me see what's new."],
  typing: ['There we are. Typing it in.', 'One finger at a time. No, I am joking. I type ninety words a minute.'],
} as const;
export type Moment = keyof typeof LINES;
/** Every line she has ready, so her voice can be recorded for them once and kept. */
export const everyLine = () => Object.values(LINES).flat() as string[];

/** Picks a line she hasn't used in this visit, and avoids the ones she's used lately. */
export function lines() {
  const said = new Set<string>();
  return (m: Moment): string => {
    const all = LINES[m] as readonly string[],
      fresh = all.filter((l) => !said.has(l) && !recent.includes(l));
    const from = fresh.length ? fresh : all.filter((l) => !said.has(l)),
      pick = (from.length ? from : all)[Math.floor(Math.random() * (from.length || all.length))];
    said.add(pick);
    recent.push(pick);
    if (recent.length > 30) recent.shift();
    return pick;
  };
}
const recent: string[] = [];
