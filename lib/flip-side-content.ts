/**
 * Flip Side: all of the game's words live in this one file, in English only.
 * To change a story, card or question, edit the text here. Principle ids must
 * match lib/inventory.ts; scripts/test-flip-side.mjs checks every entry.
 * The people and events are fictional.
 */
import type { StepTool } from "./reflection-journals";

export { flipSideMotto, flipSideMottoMore, flipSideTagline } from "./flip-side-brand";

export type Mood = "calm" | "troubled" | "relieved";
export type Cast = "maya" | "leo" | "ruth" | "andre" | "dana" | "sam";
export type Scene = "office" | "kitchen" | "car" | "checkout" | "living" | "porch" | "busstop" | "bedroom" | "circle" | "cafe" | "holiday" | "break";

export type FlipCard = { defect: string; says: string; principle: string; why: string };
export type Reply = readonly [label: string, reply: string];
export type Question = { ask: string; options: readonly Reply[] };
export type Story = {
  title: string; scene: Scene; who: Cast; lines: readonly string[]; ask: string;
  choices: readonly { text: string; outcome: string; mood: Mood }[];
  pull: Question; answer: Question; prompt: string;
};
export type PassageLine = { text: string; defect?: string; why?: string; note?: string };
export type Passage = {
  title: string; scene: Scene; who: Cast; intro: string; lines: readonly PassageLine[];
  replyAsk: string; replies: readonly { text: string; reply: string; right?: true }[]; prompt: string;
};
export type Situation = { scene: Scene; text: string; defect: string; principle: string; why: string };
export type FlipStep = {
  step: number; title: string; journal: StepTool; principles: readonly string[];
  cards: readonly FlipCard[]; story: Story; passage: Passage; words: readonly string[]; table: readonly string[];
};

export const flipCast: Record<Cast, { name: string; about: string }> = {
  maya: { name: "Maya", about: "Works in logistics. Likes a plan." },
  leo: { name: "Leo", about: "Retired bus driver. Cooks for his friends." },
  ruth: { name: "Ruth", about: "Many years in recovery. Still learning." },
  andre: { name: "Andre", about: "Twenty-three, and new to all of this." },
  dana: { name: "Dana", about: "Maya’s coworker. Means well." },
  sam: { name: "Sam", about: "Leo’s friend. Often running late." },
};

export const flipSceneAlt: Record<Scene, string> = {
  office: "A meeting room with a long table and a blank screen on the wall.",
  kitchen: "A kitchen in the evening with a table set for two.",
  car: "The view from the driver’s seat of a parked car.",
  checkout: "A grocery store checkout lane with a row of carts.",
  living: "A living room at night with one lamp on.",
  porch: "A front porch with two chairs and a small table.",
  busstop: "A bus stop shelter in the rain.",
  bedroom: "A bedroom at dawn with a phone on the nightstand.",
  circle: "A community room with folding chairs in a circle.",
  cafe: "A coffee shop counter with a pastry case.",
  holiday: "A dining table set for a family meal.",
  break: "A workplace break room with lockers and a small table.",
};

const pullAsk = (name: string) => `What was pulling at ${name}?`;
const answerAsk = "Which principle answers it?";

export const flipSteps: readonly FlipStep[] = [
  {
    step: 1, title: "Admitting the Problem", journal: "step1", principles: ["honesty", "acceptance", "surrender"],
    cards: [
      { defect: "Denial", says: "“It’s not that bad. Other people have it worse.”", principle: "honesty", why: "Honesty starts with telling myself the truth about how things are." },
      { defect: "Control", says: "“If everyone did it my way, we’d be fine.”", principle: "surrender", why: "Surrender means I stop fighting what I cannot control and ask for help." },
      { defect: "Pride", says: "“I should be able to fix this alone.”", principle: "humility", why: "Humility makes room to ask for help." },
      { defect: "Fear", says: "“If I look at this, everything falls apart.”", principle: "courage", why: "Courage is taking the step while the fear is still there." },
      { defect: "Blaming", says: "“I wouldn’t be like this if they hadn’t pushed me.”", principle: "responsibility", why: "Responsibility names my part without carrying anyone else’s." },
      { defect: "Self-pity", says: "“Nothing ever works out for me.”", principle: "acceptance", why: "Acceptance separates what I can change from what I cannot." },
    ],
    story: {
      title: "The Third Alarm", scene: "bedroom", who: "andre",
      lines: [
        "Andre wakes at 9:40. His shift started at 8:00. It is the third time this month.",
        "His phone shows two missed calls from his manager and one text: “Everything okay?”",
        "He sits on the edge of the bed with his thumbs over the keyboard.",
      ],
      ask: "What does Andre send?",
      choices: [
        { text: "“My alarm didn’t go off. My phone must be broken.”", outcome: "It works, for today. His manager writes back, “Get it fixed.” Andre feels the relief of getting away with it, and under that, the weight of one more story to keep straight.", mood: "troubled" },
        { text: "Nothing. He turns the phone face down and lies back.", outcome: "By noon there are four missed calls. The longer he waits, the harder the first sentence gets. He spends the day in bed, awake.", mood: "troubled" },
        { text: "“I overslept. It’s the third time. I need to change something, and I’m sorry.”", outcome: "His manager takes a while to answer. “Thank you for being straight with me. Come in and we’ll talk.” It is not comfortable. Andre notices he can breathe.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Andre"), options: [
        ["Dishonesty", "Yes. The broken-phone story protects his image and hides the real problem, most of all from himself."],
        ["Fear", "It was there. Fear of the consequences sits under most excuses. This story was written with dishonesty in mind."],
        ["Pride", "It was there. Admitting it means not looking in control. This story was written with dishonesty in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Honesty", "Yes. One true sentence, without decoration."],
        ["Courage", "Close. It takes courage to send it. This story was written with honesty in mind."],
        ["Acceptance", "It helps. He had to accept that this is a pattern. This story was written with honesty in mind."],
      ] },
      prompt: "Where am I still telling myself, or someone else, that it is not that bad?",
    },
    passage: {
      title: "The Parking Lot", scene: "car", who: "maya",
      intro: "Maya sits in her car outside work. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Maya has been in the parking lot for eleven minutes with the engine off." },
        { text: "It was one rough week, she thinks. Everybody has those.", defect: "Denial", why: "One rough week is the story. It has been most of a year." },
        { text: "Other people have real problems. Hers hardly count.", defect: "Rationalization", why: "Comparing her troubles to worse ones is a way not to look at them." },
        { text: "Her phone lights up. It is her sister, asking how she is doing." },
        { text: "If people would just leave her alone, she could manage this.", defect: "Isolation", why: "Pushing away support is how a problem stays hidden." },
        { text: "She has it under control. She has always had it under control.", defect: "Control", why: "Saying it twice does not make it so." },
        { text: "She checks her eyes in the mirror and reaches for the door." },
      ],
      replyAsk: "Maya answers her sister. Which reply practices honesty?",
      replies: [
        { text: "“All good! Just busy.”", reply: "This is the answer that keeps everything exactly as it is." },
        { text: "“Honestly, not great. Can I call you tonight?”", reply: "Yes. True, short, and it lets someone in.", right: true },
        { text: "“Why does everyone keep asking me that?”", reply: "This pushes the question away, along with the person asking." },
      ],
      prompt: "Who asked me how I am this week, and what did I tell them?",
    },
    words: ["HONESTY", "ACCEPT", "SURRENDER", "TRUTH", "HELP", "ADMIT", "COURAGE", "REALITY", "HUMBLE", "ASK"],
    table: [
      "Tell about a time you said “I’m fine” and were not. What would the honest answer have been?",
      "What is one thing you kept trying to manage that kept getting worse?",
      "Which is harder for you: asking for help, or accepting it?",
      "What did admitting a problem cost you? What did it give you?",
      "Name one thing this week that was not yours to control.",
      "Who was the first person you told the truth to? How did they take it?",
    ],
  },
  {
    step: 2, title: "Finding Hope", journal: "step2", principles: ["hope", "open-mindedness"],
    cards: [
      { defect: "Dismissiveness", says: "“That might work for them. It won’t work for me.”", principle: "open-mindedness", why: "Open-mindedness listens before it decides." },
      { defect: "Self-pity", says: "“I’ve tried everything already.”", principle: "hope", why: "Hope leaves room for one more possibility." },
      { defect: "Fear", says: "“If I let myself hope, I’ll only be let down.”", principle: "faith", why: "Faith trusts the next small step before the whole path is visible." },
      { defect: "Rigidity", says: "“I already know how this ends.”", principle: "willingness", why: "Willingness tries the next helpful action anyway." },
      { defect: "Isolation", says: "“Nobody would understand.”", principle: "courage", why: "Courage lets one safe person in." },
      { defect: "Envy", says: "“Everyone else has it figured out.”", principle: "gratitude", why: "Gratitude brings my eyes back to my own path." },
    ],
    story: {
      title: "Not for Me", scene: "circle", who: "andre",
      lines: [
        "It is Andre’s first time in this room. Folding chairs, a coffee urn, twelve strangers.",
        "A woman named Ruth says, “I didn’t think it could get better. It did.” People nod.",
        "Andre thinks: good for her. She is not me.",
      ],
      ask: "At the break, what does Andre do?",
      choices: [
        { text: "Slip out the side door while everyone gets coffee.", outcome: "He is home in twenty minutes. Nothing bad happened. Nothing else happened either. The evening is exactly like the ones before it.", mood: "troubled" },
        { text: "Stay, arms crossed, listing every way these people are different from him.", outcome: "He collects his evidence: older, luckier, softer. By the end he has proven he does not belong, and he feels worse for being right.", mood: "troubled" },
        { text: "Walk up to Ruth and ask, “How long did it take?”", outcome: "Ruth laughs. “Longer than I wanted. Shorter than I feared.” She hands him a paper cup of coffee. It is not an answer, exactly. He decides to come back on Thursday.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Andre"), options: [
        ["Judgment", "Yes. Listing the differences keeps everyone at a safe distance."],
        ["Fear", "It was there. Hoping is a risk when hope has let you down before. This story was written with judgment in mind."],
        ["Self-pity", "It was there. “Not for someone like me” has some of that in it. This story was written with judgment in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Open-mindedness", "Yes. One honest question, and listening to the answer."],
        ["Hope", "Close. Open-mindedness is how hope gets in the door. This story was written with open-mindedness in mind."],
        ["Willingness", "Close. Coming back on Thursday is willingness. This story was written with open-mindedness in mind."],
      ] },
      prompt: "What have I already decided cannot work for me, and how do I know?",
    },
    passage: {
      title: "The Late Bus", scene: "busstop", who: "sam",
      intro: "Sam waits for a bus after his first meeting in months. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "The bus is late. Sam stands under the shelter and watches the rain." },
        { text: "Nothing ever changes, he thinks. Not buses, not people, not him.", defect: "Self-pity", why: "“Nothing ever” turns one late bus into a verdict on his life." },
        { text: "Those people in that room are kidding themselves.", defect: "Judgment", why: "Dismissing them means he never has to try what they tried." },
        { text: "A man from the meeting stops under the shelter and nods hello." },
        { text: "Sam already knows how this conversation goes, so he looks at his phone.", defect: "Rigidity", why: "Being sure how it ends is a way to keep it from starting." },
        { text: "He tried once before and it did not work. That is all the proof anyone needs.", defect: "Fear", why: "One hard try becomes a reason never to risk a second." },
        { text: "The bus pulls in, twelve minutes late, with its lights on." },
      ],
      replyAsk: "The man asks, “First time back?” Which reply practices open-mindedness?",
      replies: [
        { text: "“Just passing through.”", reply: "This closes the door before it opens." },
        { text: "“Yeah. I’m not sure about it yet. What keeps you coming?”", reply: "Yes. Honest about the doubt, and curious anyway.", right: true },
        { text: "“I’ve heard it all before.”", reply: "Maybe so. It also makes sure he hears nothing new." },
      ],
      prompt: "Where am I so sure of the ending that I will not start?",
    },
    words: ["HOPE", "OPEN", "LISTEN", "TRUST", "POSSIBLE", "BELIEVE", "CURIOUS", "WILLING", "CHANGE", "LIGHT"],
    table: [
      "Who is one person whose change gave you some hope?",
      "What did you once believe could never work for you?",
      "When did you last change your mind about something? What changed it?",
      "What does hope look like on an ordinary Tuesday?",
      "What is one thing that is better today than a year ago, even slightly?",
      "Whose point of view is hard for you to hear? What might they see that you do not?",
    ],
  },
  {
    step: 3, title: "Making a Decision", journal: "step3", principles: ["faith", "willingness", "surrender"],
    cards: [
      { defect: "Control", says: "“I’ll handle everything myself, so nothing goes wrong.”", principle: "surrender", why: "Surrender stops fighting what I cannot control and asks for help." },
      { defect: "Forcing outcomes", says: "“It has to work out exactly this way.”", principle: "acceptance", why: "Acceptance does my part and lets the result be what it is." },
      { defect: "Fear", says: "“If I let go, who catches me?”", principle: "faith", why: "Faith takes one willing step before the fear has gone." },
      { defect: "Procrastination", says: "“I’ll decide when I feel completely sure.”", principle: "willingness", why: "Willingness chooses one small action without waiting to feel ready." },
      { defect: "Pride", says: "“Changing course would mean I was wrong.”", principle: "humility", why: "Humility can change direction without losing face." },
      { defect: "People-pleasing", says: "“I’ll just go along with whatever they want.”", principle: "boundaries", why: "Healthy boundaries give an honest yes or an honest no." },
    ],
    story: {
      title: "The Spreadsheet", scene: "living", who: "maya",
      lines: [
        "Maya’s sister is moving next month. Maya has built a spreadsheet: movers, boxes, a job for every cousin.",
        "Her sister texts, “Thanks, but I’d like to do this my own way.”",
        "It is 11 p.m. The spreadsheet is still open on Maya’s lap.",
      ],
      ask: "What does Maya do?",
      choices: [
        { text: "Send it anyway. “Just look at tab 3. You’ll see I’m right.”", outcome: "Her sister replies with one word: “Maya.” The next morning the group chat is quiet. The move will happen either way. Now it will happen with a chill in it.", mood: "troubled" },
        { text: "Close the laptop. “Fine. Don’t call me when it falls apart.”", outcome: "She says it to the empty room, then lies awake planning what she will say when it does fall apart. Letting go this way feels a lot like holding on.", mood: "troubled" },
        { text: "Reply, “Okay. It’s your move. Tell me what you’d like from me.”", outcome: "Her sister answers within a minute: “Can you bring lunch on Saturday?” It is so much smaller than the spreadsheet. Maya closes the laptop and, to her surprise, sleeps.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Maya"), options: [
        ["Control", "Yes. The spreadsheet is care, and it is also a way to manage someone else’s life."],
        ["Fear", "It was there. Control usually has fear underneath: what if it goes wrong? This story was written with control in mind."],
        ["Pride", "It was there. “You’ll see I’m right” has pride in it. This story was written with control in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Surrender", "Yes. She stops fighting what was never hers to run, and asks what is wanted."],
        ["Acceptance", "Close. She accepts that the move belongs to her sister. This story was written with surrender in mind."],
        ["Respect", "Close. Asking what her sister wants is respect. This story was written with surrender in mind."],
      ] },
      prompt: "What am I managing right now that is not mine to manage?",
    },
    passage: {
      title: "The Application", scene: "porch", who: "leo",
      intro: "Leo is waiting to hear about an apartment. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Leo sits on the porch with his phone on the little table. The office said they would call by Friday." },
        { text: "It is Wednesday. He has called them twice already. A third call might speed things up.", defect: "Impatience", why: "Forcing the outcome will not make Friday come sooner." },
        { text: "He decides to expect a no. That way it cannot surprise him.", defect: "Fear", why: "Rehearsing the worst feels safer than hoping." },
        { text: "A neighbor waves from across the street. Leo does not see her." },
        { text: "Nobody in that office does anything unless somebody pushes.", defect: "Control", why: "He has put himself in charge of other people’s work." },
        { text: "If this falls through, the whole year was for nothing.", defect: "Self-pity", why: "One answer is being asked to carry a whole year." },
        { text: "The phone stays quiet. The evening is warm." },
      ],
      replyAsk: "Leo calls Ruth. Which thing he says practices surrender?",
      replies: [
        { text: "“Tell me it’s going to work out.”", reply: "This asks Ruth for a promise nobody can make." },
        { text: "“I’ve done my part. The rest isn’t mine today. Want to get dinner?”", reply: "Yes. He names what is his, lets go of what is not, and turns toward the evening.", right: true },
        { text: "“I’m going down there tomorrow to sort them out.”", reply: "This is the third phone call, in person." },
      ],
      prompt: "What am I waiting on that I keep trying to push?",
    },
    words: ["FAITH", "WILLING", "SURRENDER", "DECIDE", "RELEASE", "TRUST", "CHOICE", "ACCEPT", "CARE", "STEP"],
    table: [
      "What is one decision you kept putting off? What finally moved you?",
      "What does letting go feel like in your body?",
      "Where do you find it hardest to trust the process?",
      "Tell about a time something worked out without your managing it.",
      "What would you do today if you were a little less afraid?",
      "What do you rely on when you cannot rely on yourself?",
    ],
  },
  {
    step: 4, title: "Personal Inventory", journal: "step4", principles: ["honesty", "courage", "responsibility"],
    cards: [
      { defect: "Scorekeeping", says: "“I remember every single thing they did.”", principle: "forgiveness", why: "Forgiveness takes one step toward letting the resentment go." },
      { defect: "Blaming", says: "“My list would be short if it weren’t for them.”", principle: "accountability", why: "Accountability owns my part without adding excuses or blame." },
      { defect: "Harsh self-criticism", says: "“If I write it down, it proves I’m a terrible person.”", principle: "compassion", why: "Compassion lets me look at my part without tearing myself down." },
      { defect: "Avoidance", says: "“I’ll start my inventory when life calms down.”", principle: "courage", why: "Courage faces the fear instead of letting it decide." },
      { defect: "Omission", says: "“I’ll leave that one off. It doesn’t count.”", principle: "honesty", why: "Honesty includes the part I would rather skip." },
      { defect: "Half-finishing", says: "“I wrote two pages. That’s probably enough.”", principle: "perseverance", why: "Perseverance returns to the work without demanding that it be perfect." },
    ],
    story: {
      title: "The Blank Page", scene: "cafe", who: "dana",
      lines: [
        "Dana has a new notebook and a corner table. Tonight she starts her inventory.",
        "Forty minutes later the first page is full. Every line is about someone else: her ex, her mother, a manager from years ago.",
        "The second page is blank. At the top she has written two words: “My part.”",
      ],
      ask: "What does Dana do?",
      choices: [
        { text: "Close the notebook. “I’ll come back when I have a whole free weekend.”", outcome: "The notebook goes in her bag, then in a drawer. The free weekend does not come. Three weeks later she finds it under a stack of mail.", mood: "troubled" },
        { text: "Go back to page one and add six more things her ex did.", outcome: "It flows easily, and it feels like work. She leaves the café tired and oddly satisfied, with a longer list and the same blank page.", mood: "troubled" },
        { text: "Stay with the blank page and write one true line.", outcome: "It takes ten minutes to write eleven words: “I stopped answering, and I let her think it was her fault.” Her hand shakes a little. She orders another tea and writes a second line.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Dana"), options: [
        ["Fear", "Yes. The blank page is frightening, so anything else feels more urgent."],
        ["Blaming", "It was there. A full page about other people is blaming. This story was written with fear in mind."],
        ["Perfectionism", "It was there. Waiting for a whole free weekend is waiting for perfect conditions. This story was written with fear in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Courage", "Yes. One true line, written while her hand is still shaking."],
        ["Honesty", "Close. The line she wrote is honest. This story was written with courage in mind."],
        ["Responsibility", "Close. “My part” is responsibility. This story was written with courage in mind."],
      ] },
      prompt: "What is the one line I keep not writing?",
    },
    passage: {
      title: "Two Plates", scene: "kitchen", who: "leo",
      intro: "Leo made dinner for a friend. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Sam’s text came in at 5:40. “So sorry, can’t make it tonight. Rain check?”" },
        { text: "Leo set the phone down between the two plates he had already put out." },
        { text: "Of course, he thought. Nobody ever shows up for me.", defect: "Self-pity", why: "“Nobody ever” turns one cancelled dinner into a life story." },
        { text: "He remembered last month, and the month before, and started a list of every time Sam had let him down.", defect: "Resentment", why: "He is building a case out of old evidence." },
        { text: "He picked the phone back up and typed, “No worries at all! I was busy anyway.”", defect: "Dishonesty", why: "He was not busy, and he does mind." },
        { text: "Then he put one plate back in the cabinet." },
        { text: "Fine. The next time Sam needs a ride to the airport, he can ask someone else.", defect: "Getting even", why: "He is planning to make Sam pay for it later." },
      ],
      replyAsk: "Leo deletes the message and tries again. Which reply practices honesty?",
      replies: [
        { text: "“Whatever works for you.”", reply: "This one hides the hurt again." },
        { text: "“I’m disappointed. I was looking forward to tonight. Can we pick a day that will work?”", reply: "Yes. It is true, it is kind, and it asks for something.", right: true },
        { text: "“Third time this month. Noted.”", reply: "The facts are right, but it is aimed to sting." },
      ],
      prompt: "Where did I say “no worries” this week when I did have worries?",
    },
    words: ["HONESTY", "COURAGE", "INVENTORY", "PATTERN", "TRUTH", "OWNERSHIP", "FEARLESS", "SEARCH", "WRITE", "LOOK"],
    table: [
      "What is one pattern you can see in yourself now that you could not see before?",
      "Which is easier for you to list: your faults or your strengths? Why?",
      "What is one resentment that got smaller once you looked at your own part?",
      "Which fear shows up most often in your day?",
      "Name one strength you are glad you have.",
      "What helped you keep going when the inventory got hard?",
    ],
  },
  {
    step: 5, title: "Preparing to Share", journal: "step5", principles: ["integrity", "honesty", "courage"],
    cards: [
      { defect: "Fear", says: "“If they knew this about me, they would leave.”", principle: "courage", why: "Courage tells one safe person the truth." },
      { defect: "Omission", says: "“I’ll tell most of it.”", principle: "integrity", why: "Integrity means the story I tell matches the one I lived." },
      { defect: "Approval-seeking", says: "“I’ll tell it so that I come out looking like the victim.”", principle: "honesty", why: "Honesty tells it the way it happened, not the way it flatters me." },
      { defect: "Pride", says: "“My secrets are worse than anyone’s.”", principle: "humility", why: "Humility remembers I am one person among many, neither the worst nor the best." },
      { defect: "Withholding", says: "“I’ve carried it alone this long. I can keep carrying it.”", principle: "willingness", why: "Willingness lets someone help carry it." },
      { defect: "Judgment", says: "“They’ll judge me the way I would judge them.”", principle: "compassion", why: "Compassion I offer others becomes easier to accept for myself." },
    ],
    story: {
      title: "The Page He Skipped", scene: "porch", who: "andre",
      lines: [
        "Andre sits on Ruth’s porch with his inventory in his lap. He has been reading aloud for an hour.",
        "He turns a page, sees what is on it, and turns one more.",
        "Ruth says nothing. She tops up his coffee and waits.",
      ],
      ask: "What does Andre do?",
      choices: [
        { text: "Keep reading from the next page as if nothing happened.", outcome: "He finishes. Ruth thanks him and means it. Driving home, the skipped page sits on the passenger seat like a second person in the car.", mood: "troubled" },
        { text: "Make a joke. “That page is just the boring stuff.”", outcome: "Ruth smiles a little and does not laugh. Andre reads on, faster now. The joke worked. He wishes it had not.", mood: "troubled" },
        { text: "Turn back. “There’s a page I don’t want to read. I’m going to read it.”", outcome: "His voice goes quiet in the middle, and he has to start one sentence twice. When he finishes, Ruth nods. “I had a page like that,” she says. “Thank you for trusting me with yours.”", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Andre"), options: [
        ["Dishonesty", "Yes. Leaving a page out is omission: a true story with the important part missing."],
        ["Fear", "It was there. He is afraid of what Ruth will think. This story was written with omission in mind."],
        ["Pride", "It was there. He wants to look better than the page. This story was written with omission in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Integrity", "Yes. The story he tells now matches the one he lived."],
        ["Courage", "Close. Turning back took courage. This story was written with integrity in mind."],
        ["Honesty", "Close. Integrity is honesty all the way through. This story was written with integrity in mind."],
      ] },
      prompt: "What is the page I would skip, and who is safe enough to hear it?",
    },
    passage: {
      title: "The Edited Version", scene: "car", who: "maya",
      intro: "Maya is driving to meet the person who will hear her inventory. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Maya is ten minutes away, rehearsing out loud at a red light." },
        { text: "She will tell the part about the money. She does not need to say how much.", defect: "Omission", why: "It keeps the facts and removes the weight." },
        { text: "If she tells it the right way, it will be clear she had no choice.", defect: "Approval-seeking", why: "She is shaping the story so she will be thought well of." },
        { text: "The light turns green. She misses it, and someone honks." },
        { text: "Anyone would have done the same. Most people have done worse.", defect: "Pride", why: "She is ranking herself against others instead of looking at what happened." },
        { text: "Maybe today is not the day. She could say she got held up at work.", defect: "Fear", why: "Avoidance, with a small lie ready to cover it." },
        { text: "She pulls into the lot and turns off the engine." },
      ],
      replyAsk: "Maya walks in and sits down. Which opening practices courage?",
      replies: [
        { text: "“It’s a pretty short list, honestly.”", reply: "This lowers the stakes before she starts." },
        { text: "“I’m nervous, and there’s one part I’ve been editing in the car. I’d like to tell it straight.”", reply: "Yes. She names the fear and walks toward it.", right: true },
        { text: "“Before I start, you should know what they did to me.”", reply: "This puts someone else’s part in front of her own." },
      ],
      prompt: "Which part of my story do I edit when I tell it?",
    },
    words: ["INTEGRITY", "HONESTY", "COURAGE", "SHARE", "TRUST", "LISTEN", "SECRET", "WHOLE", "SPEAK", "HEARD"],
    table: [
      "What made someone feel safe enough for you to tell the truth to?",
      "What is the difference between privacy and secrecy for you?",
      "How did it feel the first time someone heard your story and stayed?",
      "What is one thing you thought only you had done?",
      "What makes you a safe listener for someone else?",
      "What do you do with what other people tell you in confidence?",
    ],
  },
  {
    step: 6, title: "Patterns I’m Ready to Change", journal: "step67", principles: ["willingness", "humility"],
    cards: [
      { defect: "Rigidity", says: "“That’s just how I am.”", principle: "willingness", why: "Willingness stays open to being different tomorrow." },
      { defect: "Numbing out", says: "“This habit is the only thing that calms me down.”", principle: "mindfulness", why: "Mindfulness pauses long enough to notice what I am actually feeling." },
      { defect: "Fear", says: "“Who would I be without it?”", principle: "hope", why: "Hope leaves room for a self I have not met yet." },
      { defect: "Waiting to feel ready", says: "“I’ll work on it when I’m ready.”", principle: "self-discipline", why: "Self-discipline picks one realistic commitment and keeps it." },
      { defect: "Pride", says: "“I can fix my own character, thank you.”", principle: "humility", why: "Humility accepts help with what willpower has not changed." },
      { defect: "Harsh speech", says: "“My temper is how people know I’m serious.”", principle: "patience", why: "Patience pauses and breathes before it answers." },
    ],
    story: {
      title: "That’s Just Me", scene: "busstop", who: "sam",
      lines: [
        "Sam is at the bus stop in the rain, already fifteen minutes late to meet his sister.",
        "His phone buzzes. It is Leo, about last week: “I was disappointed. I was looking forward to dinner.”",
        "Sam has been late or absent four times this month. He knows the number without counting.",
      ],
      ask: "What does Sam tell himself?",
      choices: [
        { text: "“That’s just how I am. People who know me know that.”", outcome: "It settles the matter for about a block. Then the bus comes, late, and he watches a woman check her watch the way his sister is checking hers right now.", mood: "troubled" },
        { text: "“Starting today I will never be late again. Ever.”", outcome: "It feels strong to say. By Friday he is late again, and the promise becomes one more thing he did not keep.", mood: "troubled" },
        { text: "“I do this a lot. I don’t know how to stop yet. I’m willing to look at it.”", outcome: "Nothing changes at the bus stop. He is still late and still wet. But he texts his sister the truth, “Fifteen minutes behind, my fault,” and for once does not add a reason.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Sam"), options: [
        ["Irresponsibility", "Yes. Broken commitments, with “that’s just me” as the excuse."],
        ["Pride", "It was there. “People who know me know that” asks everyone else to adjust. This story was written with irresponsibility in mind."],
        ["Fear", "It was there. A grand promise can be a way to avoid looking closely. This story was written with irresponsibility in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Willingness", "Yes. Not a promise to be perfect. A readiness to look."],
        ["Humility", "Close. Admitting he does not know how yet is humility. This story was written with willingness in mind."],
        ["Accountability", "Close. “My fault,” with no reason added, is accountability. This story was written with willingness in mind."],
      ] },
      prompt: "Which pattern do I defend with “that’s just how I am”?",
    },
    passage: {
      title: "Comfortable Shoes", scene: "break", who: "dana",
      intro: "Dana eats lunch alone and thinks about a pattern someone pointed out. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Dana’s sandwich is half eaten. Her notebook is open beside it." },
        { text: "Sarcasm is just her sense of humor. People who mind are too sensitive.", defect: "Judgment", why: "If the pattern is fine, everyone else must be the problem." },
        { text: "If she stopped worrying about everyone, who would hold things together?", defect: "Control", why: "The worry has become her job description." },
        { text: "She will work on it when things calm down. Maybe after the holidays.", defect: "Procrastination", why: "Waiting to feel ready." },
        { text: "The sarcasm has kept her safe since she was twelve.", note: "Nothing hiding here. This is an honest look at where the pattern came from." },
        { text: "And she is better than she used to be. That should be enough.", defect: "Pride", why: "Better than before becomes a reason to stop." },
        { text: "A coworker comes in for coffee, says hello, and leaves." },
      ],
      replyAsk: "Dana writes one line in her notebook. Which line practices willingness?",
      replies: [
        { text: "“I am who I am.”", reply: "This closes the question." },
        { text: "“I’m not ready to give up the sarcasm, and I’m willing to notice when I use it.”", reply: "Yes. Honest about where she is, and open to the next step.", right: true },
        { text: "“Starting Monday: no sarcasm, ever.”", reply: "A promise this big usually lasts until Tuesday." },
      ],
      prompt: "Which of my patterns once kept me safe, and what does it cost me now?",
    },
    words: ["WILLING", "READY", "PATTERN", "HABIT", "CHANGE", "NOTICE", "HUMBLE", "OPEN", "HONEST", "RELEASE"],
    table: [
      "Which habit of yours once protected you, and now gets in your way?",
      "What does “that’s just how I am” usually mean when you say it?",
      "What is one pattern you are not ready to let go of yet? What would make you ready?",
      "Who has seen you change? What did they notice?",
      "What do you get out of your most stubborn habit?",
      "What is the smallest sign that you are willing?",
    ],
  },
  {
    step: 7, title: "Asking for Help to Change", journal: "step67", principles: ["humility", "willingness"],
    cards: [
      { defect: "Superiority", says: "“I’m further along than most people here.”", principle: "humility", why: "Humility makes room for others instead of ranking them." },
      { defect: "Impatience", says: "“I asked for help yesterday. Why am I still like this?”", principle: "patience", why: "Patience lets change take the time it takes." },
      { defect: "Perfectionism", says: "“If I slip once, none of it counted.”", principle: "perseverance", why: "Perseverance returns after a setback without demanding perfection." },
      { defect: "Control", says: "“I’ll change, but on my terms and my schedule.”", principle: "surrender", why: "Surrender stops setting conditions and asks for help." },
      { defect: "Hidden motives", says: "“I’m being humble so that people will notice.”", principle: "integrity", why: "Integrity acts the same whether or not anyone is watching." },
      { defect: "Harsh self-criticism", says: "“I should be ashamed that I still struggle with this.”", principle: "acceptance", why: "Acceptance starts from where I am today." },
    ],
    story: {
      title: "Lane Four", scene: "checkout", who: "leo",
      lines: [
        "Leo is in lane four with a basket. The cashier is new. She has rung up the same melon three times.",
        "The line behind him is growing. Leo spent thirty years keeping a bus on schedule.",
        "He feels the old heat rise in his chest, and the old sentence line up behind his teeth.",
      ],
      ask: "What does Leo do?",
      choices: [
        { text: "Sigh loudly and say, “Is there anyone here who knows how to do this?”", outcome: "The cashier’s ears go red. A supervisor comes over and fixes it in ten seconds. Leo carries his bags to the car feeling right, and then feeling something that is not right at all.", mood: "troubled" },
        { text: "Say nothing, stare at the ceiling, and answer her “Have a nice day” with silence.", outcome: "He did not say the sentence. He let his face say it. In the car he is still angry, now at her and at himself.", mood: "troubled" },
        { text: "Breathe out, ask silently for help with his temper, and say, “Take your time. First week?”", outcome: "“Second day,” she says, and laughs with relief. It takes four more minutes. Nobody is harmed by four minutes. Leo notices the heat has gone somewhere without his having to win.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Leo"), options: [
        ["Anger", "Yes. The old heat, and a sentence built to sting."],
        ["Impatience", "It was there. Four minutes felt unbearable. This story was written with anger in mind."],
        ["Pride", "It was there. “Anyone who knows how to do this” puts him above her. This story was written with anger in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Humility", "Yes. He asks for help with something willpower has not fixed, and makes room for her."],
        ["Patience", "Close. He lets it take the time it takes. This story was written with humility in mind."],
        ["Kindness", "Close. “Take your time” is kindness. This story was written with humility in mind."],
      ] },
      prompt: "Which old reaction do I need help with, because trying harder has not worked?",
    },
    passage: {
      title: "The Expert", scene: "circle", who: "ruth",
      intro: "Ruth is listening to a newcomer share. Even after many years, defects still show up. Four of these lines carry one. Tap the lines where you see it.",
      lines: [
        { text: "Ruth has her hands folded. A man in his thirties is talking about his week." },
        { text: "She has heard this exact story two hundred times and knows how it ends.", defect: "Superiority", why: "It turns a person into a type." },
        { text: "He should really be doing it the way she did it.", defect: "Judgment", why: "Her path has become the only path." },
        { text: "He pauses, looking for a word. The room waits with him." },
        { text: "She starts composing what she will say when it is her turn, so that it lands well.", defect: "Approval-seeking", why: "She is preparing to be admired, not listening." },
        { text: "Last month she gave someone advice that turned out wrong. She has not mentioned it since.", defect: "Pride", why: "She is protecting a reputation by not admitting an error." },
        { text: "The man finishes. People thank him." },
      ],
      replyAsk: "It is Ruth’s turn to share. Which opening practices humility?",
      replies: [
        { text: "“What you need to understand is...”", reply: "This puts her above the room." },
        { text: "“I caught myself judging tonight instead of listening. I still need help with that.”", reply: "Yes. She tells the truth about today, and stays one member among many.", right: true },
        { text: "“After nineteen years, I can tell you this works.”", reply: "True, and it puts the years between her and the room." },
      ],
      prompt: "Where has my experience started to sound like rank?",
    },
    words: ["HUMILITY", "ASK", "HELP", "PATIENCE", "GENTLE", "PRACTICE", "SLOWLY", "GROWTH", "ACCEPT", "KIND"],
    table: [
      "When is it hardest for you to ask for help?",
      "Tell about a time you were wrong and said so. What happened next?",
      "What does humility look like in this house on a hard day?",
      "Which reaction of yours has softened over time?",
      "Who do you know that is humble without putting themselves down?",
      "What is one thing you are still learning after all this time?",
    ],
  },
  {
    step: 8, title: "Preparing for Amends", journal: "step89", principles: ["love", "forgiveness", "willingness", "courage"],
    cards: [
      { defect: "Scorekeeping", says: "“I’ll add their name when they add mine.”", principle: "forgiveness", why: "Forgiveness takes a step toward letting go, whatever the other person does." },
      { defect: "Avoidance", says: "“Some names are better left off the list.”", principle: "courage", why: "Courage writes the name down, even before I am ready to act." },
      { defect: "Blaming", says: "“I only did that because of what they did first.”", principle: "responsibility", why: "Responsibility looks at my part, whatever theirs was." },
      { defect: "Self-seeking", says: "“I’ll make amends so I can feel better about myself.”", principle: "love", why: "Love acts for the other person’s good, even when it costs me something." },
      { defect: "Denial", says: "“Nobody was really hurt.”", principle: "honesty", why: "Honesty looks at the harm as the other person lived it." },
      { defect: "Self-pity", says: "“I’m the one who got hurt the most.”", principle: "compassion", why: "Compassion makes room for someone else’s pain beside my own." },
    ],
    story: {
      title: "The Name She Left Off", scene: "kitchen", who: "maya",
      lines: [
        "Maya is at the kitchen table with a list of names. It is the list of people she has harmed.",
        "Eleven names came easily. The twelfth would be Dana, from work.",
        "Dana took credit for her plan last spring. Maya spent the next two months telling anyone who would listen.",
      ],
      ask: "What does Maya do with the twelfth line?",
      choices: [
        { text: "Leave it blank. “She started it.”", outcome: "The list looks finished. Maya puts it in a folder. On Monday she passes Dana in the hallway and feels her jaw tighten, the same as every Monday.", mood: "troubled" },
        { text: "Write “Dana,” and next to it everything Dana did.", outcome: "The line runs into the margin and onto the back of the page. It is an accurate record. It is also a different list from the one she sat down to write.", mood: "troubled" },
        { text: "Write “Dana,” and next to it only her own part.", outcome: "“I talked about her behind her back for two months.” It is one line. Writing it does not mean Dana was right. It means the list is true. Maya is not ready to do anything about it yet. The name is there.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Maya"), options: [
        ["Resentment", "Yes. Keeping score of what Dana did, so that her own part never has to be counted."],
        ["Pride", "It was there. Being the wronged one is a comfortable place to stand. This story was written with resentment in mind."],
        ["Fear", "It was there. A name on the list might someday mean a conversation. This story was written with resentment in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Willingness", "Yes. She is not making the amends tonight. She is becoming willing."],
        ["Honesty", "Close. Her own part, in one true line. This story was written with willingness in mind."],
        ["Forgiveness", "Close. Writing only her part loosens the grip a little. This story was written with willingness in mind."],
      ] },
      prompt: "Whose name am I leaving off because of what they did to me?",
    },
    passage: {
      title: "Draft Messages", scene: "bedroom", who: "sam",
      intro: "Sam is awake early, drafting a message to someone he hurt. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "It is 5:50. Sam has written and deleted the message four times." },
        { text: "Draft one: “I’m sorry if you felt let down.”", defect: "Blaming", why: "“If you felt” moves the problem from what he did to how they reacted." },
        { text: "Draft two: “I’ve had so much going on lately.”", defect: "Excuses", why: "An excuse, placed where the apology should be." },
        { text: "He gets up, opens the window, and sits back down." },
        { text: "Draft three: “To be fair, you’ve cancelled on me too.”", defect: "Scorekeeping", why: "It tries to make the debt come out even." },
        { text: "Draft four: “I need to get this off my chest so I can stop feeling bad.”", defect: "Self-seeking", why: "The amends has become about his own relief." },
        { text: "He puts the phone down. He will not send anything yet. He will talk it through with someone first.", note: "Nothing hiding here. Talking it through before acting is a wise step." },
      ],
      replyAsk: "Later, Sam writes down what he is willing to say. Which line practices willingness?",
      replies: [
        { text: "“I’ll apologize once they apologize.”", reply: "This makes his willingness depend on theirs." },
        { text: "“I cancelled three times. I’m willing to say so, with no ‘but’.”", reply: "Yes. His own part, plainly, with nothing attached.", right: true },
        { text: "“I’ll say whatever makes this go away fastest.”", reply: "This is about ending the discomfort, not repairing the harm." },
      ],
      prompt: "Which of my apologies still has a “but” in it?",
    },
    words: ["FORGIVE", "WILLING", "LOVE", "LIST", "COURAGE", "REPAIR", "NAMES", "COMPASSION", "MERCY", "OWN"],
    table: [
      "What makes a person hard to put on your list?",
      "What is the difference between being sorry and being willing to make it right?",
      "Who has forgiven you? What was that like?",
      "Is there someone you harmed who also harmed you? How do you hold both?",
      "What would you want someone to understand before they apologized to you?",
      "What does being willing feel like before you are ready to act?",
    ],
  },
  {
    step: 9, title: "Making Things Right", journal: "step89", principles: ["amends", "courage", "love", "forgiveness"],
    cards: [
      { defect: "Excuses", says: "“I’m sorry, but you have to understand why.”", principle: "accountability", why: "Accountability admits the mistake without adding excuses or blame." },
      { defect: "Forcing outcomes", says: "“I apologized. Now they owe me forgiveness.”", principle: "acceptance", why: "Acceptance makes the repair and lets the other person answer in their own time." },
      { defect: "Avoidance", says: "“A text is basically the same as saying it in person.”", principle: "courage", why: "Courage prepares one honest, respectful sentence and says it." },
      { defect: "Rushing", says: "“I’ll just show up and get it over with.”", principle: "respect", why: "Respect asks when and how a repair would be safe and welcome." },
      { defect: "Broken commitments", says: "“I said I’d pay it back. Eventually.”", principle: "amends", why: "Making things right takes an appropriate step to repair the harm." },
      { defect: "Approval-seeking", says: "“I’ll make sure everyone knows I made amends.”", principle: "humility", why: "Humility makes the repair without needing an audience." },
    ],
    story: {
      title: "Friday", scene: "porch", who: "sam",
      lines: [
        "Sam stands on Leo’s porch on Thursday evening. He has cancelled on Leo three times.",
        "He has talked it over with someone he trusts, and he knows what he came to say.",
        "Leo opens the door, surprised, with a dish towel over his shoulder.",
      ],
      ask: "What does Sam do?",
      choices: [
        { text: "Hold out an expensive box of chocolates. “Saw these and thought of you!”", outcome: "Leo thanks him. They talk about the weather for five minutes. The gift is nice. The three empty chairs are still there between them, unmentioned.", mood: "troubled" },
        { text: "Explain. Work was wild, then his sister’s car, then the bus.", outcome: "Leo listens to all of it. “Sounds like a hard month,” he says kindly. Sam walks home having explained everything and repaired nothing.", mood: "troubled" },
        { text: "“I cancelled on you three times. That was wrong, and you had cooked. Can I make you dinner on Friday? I’ll be here at six.”", outcome: "Leo looks at him for a moment. “Six,” he says. “Bring the good bread.” On Friday Sam is there at ten to six, holding bread, and he does not mention being early.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Sam"), options: [
        ["Avoidance", "Yes. The gift and the small talk are ways around the sentence."],
        ["Excuses", "It was there. A list of reasons is not a repair. This story was written with avoidance in mind."],
        ["Approval-seeking", "It was there. A gift can be a way to be liked again without doing the repair. This story was written with avoidance in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Making things right", "Yes. He names the harm, skips the excuses, and repairs it with an action."],
        ["Accountability", "Close. “That was wrong,” with nothing added. This story was written with making things right in mind."],
        ["Courage", "Close. Saying it on the porch took courage. This story was written with making things right in mind."],
      ] },
      prompt: "What repair am I replacing with a gift, a joke, or an explanation?",
    },
    passage: {
      title: "The Note to the Team", scene: "office", who: "dana",
      intro: "Dana took credit for a coworker’s plan. Now she is writing to the team. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Dana has the email open. The cursor blinks after “Hi all.”" },
        { text: "“There may have been some confusion about who developed the delivery plan.”", defect: "Dishonesty", why: "There was no confusion. A vague word is hiding what happened." },
        { text: "“In the rush of the meeting, things got simplified.”", defect: "Blaming", why: "The meeting is being blamed for her choice." },
        { text: "She deletes both lines and goes to make a cup of tea." },
        { text: "“As you know, I contributed a great deal to this as well.”", defect: "Self-seeking", why: "She is protecting her image inside her own correction." },
        { text: "Maybe she could tell the manager privately and leave it there.", defect: "Fear", why: "A smaller audience than the one that heard the first version." },
        { text: "She types a new first line and reads it twice." },
      ],
      replyAsk: "Which line makes things right?",
      replies: [
        { text: "“Maya and I worked on this together.”", reply: "Kinder than before, and still not what happened." },
        { text: "“The delivery plan I presented was Maya’s work. I should have said so then. I’m sorry, Maya.”", reply: "Yes. The same audience, the plain fact, and no excuse.", right: true },
        { text: "“Apologies for any misunderstanding.”", reply: "This apologizes for other people’s understanding, not for her action." },
      ],
      prompt: "Where does my correction need to reach as far as my mistake did?",
    },
    words: ["AMENDS", "REPAIR", "COURAGE", "RESPECT", "SAFE", "DIRECT", "SORRY", "RESTORE", "LOVE", "ACTION"],
    table: [
      "What is the best apology you ever received? What made it good?",
      "When is it kinder not to contact someone?",
      "What is one repair you made that had nothing to do with words?",
      "How do you tell an apology from an excuse?",
      "What did you learn from an amends that did not go the way you hoped?",
      "Who helps you decide when and how to make something right?",
    ],
  },
  {
    step: 10, title: "Daily Inventory", journal: "step10", principles: ["accountability", "mindfulness", "self-discipline", "perseverance"],
    cards: [
      { defect: "Excuses", says: "“I was short with her, but I was tired.”", principle: "accountability", why: "Accountability owns the mistake quickly, without the “but”." },
      { defect: "Procrastination", says: "“I’ll look at today some other day.”", principle: "self-discipline", why: "Self-discipline follows through on a small, healthy commitment." },
      { defect: "Rumination", says: "“I keep replaying what he said at lunch.”", principle: "mindfulness", why: "Mindfulness notices the replay and chooses a response." },
      { defect: "Harsh self-criticism", says: "“One bad moment. The whole day is ruined.”", principle: "perseverance", why: "Perseverance keeps going without demanding perfection." },
      { defect: "Defensiveness", says: "“I don’t owe anyone an apology.”", principle: "humility", why: "Humility hears the whole thing before defending itself." },
      { defect: "Lying", says: "“It was only a small lie. It kept the peace.”", principle: "integrity", why: "Integrity keeps my actions in line with my values, in small things too." },
    ],
    story: {
      title: "The Meeting", scene: "office", who: "maya",
      lines: [
        "Thursday’s team meeting runs long. Dana asks Maya about the delivery numbers, the same question twice.",
        "Maya answers the second time with an edge: “As I already said.” The room goes quiet for a second, then moves on.",
        "Back at her desk, Maya can still hear her own voice.",
      ],
      ask: "What does Maya do before the day ends?",
      choices: [
        { text: "Nothing. “She should have listened the first time.”", outcome: "The sentence is true, and it does not help. Maya replays the moment on the drive home and again while brushing her teeth. Tomorrow it will be a little harder to bring up.", mood: "troubled" },
        { text: "Be extra friendly to Dana for the rest of the week, and never mention it.", outcome: "She brings Dana a coffee on Friday. Dana says thanks, puzzled. The edge from the meeting is still there between them, now with a coffee on top of it.", mood: "troubled" },
        { text: "Stop at Dana’s desk. “I was sharp with you in the meeting. I’m sorry. Ask me anything twice.”", outcome: "Dana blinks. “Honestly, I was worried I had annoyed you.” It takes ninety seconds. Maya drives home with nothing to replay.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Maya"), options: [
        ["Pride", "Yes. Being right about the question was easier than being wrong about the tone."],
        ["Anger", "It was there. The edge came out before she chose it. This story was written with pride in mind."],
        ["Fear", "It was there. Being extra nice is a way around the awkward sentence. This story was written with pride in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Accountability", "Yes. She owns it the same day, without excuses."],
        ["Humility", "Close. It takes humility to walk to that desk. This story was written with accountability in mind."],
        ["Making things right", "Close. A prompt apology is a repair. This story was written with accountability in mind."],
      ] },
      prompt: "What from today would be easier to put right now than tomorrow?",
    },
    passage: {
      title: "End of the Day", scene: "living", who: "ruth",
      intro: "Ruth is looking back over her day before bed. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Ruth sits on the couch with one lamp on and her notebook on her knee." },
        { text: "She was short with the young man at the pharmacy counter. Well, he was slow.", defect: "Excuses", why: "An excuse, attached to the admission." },
        { text: "She will think about it properly tomorrow. Or at the weekend.", defect: "Procrastination", why: "Putting off a two-minute look." },
        { text: "She did call her neighbor back, and she listened more than she talked.", note: "Nothing hiding here. Noticing what went well belongs in the inventory too." },
        { text: "One sharp moment. Nineteen years, and she is still like this. Hopeless.", defect: "Harsh self-criticism", why: "It turns one moment into a verdict." },
        { text: "Anyway, the people at the meeting would never guess she has days like this.", defect: "Pride", why: "She is protecting an image instead of looking at the day." },
        { text: "She uncaps her pen." },
      ],
      replyAsk: "Ruth writes one line. Which line practices accountability?",
      replies: [
        { text: "“Bad day. Try harder.”", reply: "This judges the day without looking at it." },
        { text: "“I was short with the young man at the pharmacy. I’ll stop by tomorrow and tell him so.”", reply: "Yes. Specific, prompt, and no excuse.", right: true },
        { text: "“He should have been faster.”", reply: "This is about his part, not hers." },
      ],
      prompt: "What is one moment from today I would do differently, and one I would keep?",
    },
    words: ["DAILY", "PAUSE", "PROMPT", "REVIEW", "ADMIT", "MINDFUL", "BALANCE", "PERSEVERE", "HONEST", "TODAY"],
    table: [
      "What is one thing from today you would do differently?",
      "What is one thing from today you would keep exactly as it was?",
      "How quickly do you usually admit a mistake? What slows you down?",
      "What does a good day look like for you now?",
      "Which principle did you practice this week without planning to?",
      "What helps you look at your day without beating yourself up?",
    ],
  },
  {
    step: 11, title: "Morning Reflection", journal: "step11", principles: ["spiritual-awareness", "faith", "mindfulness"],
    cards: [
      { defect: "Rushing", says: "“I don’t have two minutes to sit still.”", principle: "mindfulness", why: "Mindfulness pauses and notices before the day begins." },
      { defect: "Control", says: "“Today has to go exactly the way I planned.”", principle: "faith", why: "Faith does the next right-sized thing and trusts the rest." },
      { defect: "Numbing out", says: "“I’ll scroll until I feel like getting up.”", principle: "self-discipline", why: "Self-discipline keeps one small morning commitment." },
      { defect: "Dismissiveness", says: "“Quiet time is for other people.”", principle: "open-mindedness", why: "Open-mindedness tries a practice before deciding about it." },
      { defect: "Fear", says: "“If I get quiet, I’ll hear what I’ve been avoiding.”", principle: "courage", why: "Courage sits with what is there instead of outrunning it." },
      { defect: "Self-seeking", says: "“I only ask for help when I want something.”", principle: "spiritual-awareness", why: "Spiritual awareness makes time for the practice, not only for the emergency." },
    ],
    story: {
      title: "Before the Phone", scene: "bedroom", who: "dana",
      lines: [
        "Dana’s alarm goes off at 6:30. Before her eyes are fully open, her hand is on her phone.",
        "Fourteen notifications. One is from her manager. One is from her mother.",
        "Her notebook and a pen are on the nightstand too, where she left them last night on purpose.",
      ],
      ask: "What does Dana do first?",
      choices: [
        { text: "Open the phone. Forty minutes go by.", outcome: "She has read the news, two arguments between strangers, and her manager’s message three times. She gets up already behind and already tense, and the day has not asked anything of her yet.", mood: "troubled" },
        { text: "Jump up. There is no time for any of it. She can think in the car.", outcome: "She is out the door in twelve minutes, which feels like winning. In the car she rehearses her reply to her manager. She arrives having already had the argument once.", mood: "troubled" },
        { text: "Leave the phone face down. Sit up, take three slow breaths, and write one line in the notebook.", outcome: "“Today I want to listen before I answer.” It takes two minutes. The notifications are all still there afterward, and none of them got worse. She reads her manager’s message once.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Dana"), options: [
        ["Numbing out", "Yes. Reaching for the phone covers the day before it can be felt."],
        ["Impatience", "It was there. Rushing out the door skips the day’s first choice. This story was written with numbing out in mind."],
        ["Fear", "It was there. Fourteen notifications can feel like fourteen threats. This story was written with numbing out in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Mindfulness", "Yes. She pauses, notices, and chooses before she acts."],
        ["Self-discipline", "Close. Leaving the notebook out last night was self-discipline. This story was written with mindfulness in mind."],
        ["Spiritual awareness", "Close. Two minutes of quiet is a practice. This story was written with mindfulness in mind."],
      ] },
      prompt: "What is the first thing I reach for in the morning, and what would I like it to be?",
    },
    passage: {
      title: "The Quiet Chair", scene: "porch", who: "leo",
      intro: "Leo is trying to sit quietly for five minutes before the day starts. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Leo is on the porch with his coffee. The street is not awake yet." },
        { text: "He does not have time for this. There are six things to do before nine.", defect: "Impatience", why: "Rushing past the one quiet part of the day." },
        { text: "He starts planning what he will say to the landlord, and how the landlord will answer, and what he will say back.", defect: "Rumination", why: "An argument rehearsed with nobody there." },
        { text: "A bird lands on the railing and looks at him." },
        { text: "This sitting-still business is for other people. He is a practical man.", defect: "Dismissiveness", why: "He is ruling out a practice before trying it." },
        { text: "Today needs to go exactly right, or the week is ruined.", defect: "Control", why: "He is asking one day to obey him." },
        { text: "He notices his coffee has gone cold in his hand." },
      ],
      replyAsk: "Leo sets an intention for the day. Which one practices mindfulness?",
      replies: [
        { text: "“Get everything done.”", reply: "This is a to-do list, not an intention." },
        { text: "“When I feel rushed today, I’ll take one breath before I answer.”", reply: "Yes. One small pause he can actually practice.", right: true },
        { text: "“Don’t let anyone get to me.”", reply: "This prepares for a fight that has not happened." },
      ],
      prompt: "What did my mind do this morning when I gave it one quiet minute?",
    },
    words: ["MINDFUL", "FAITH", "QUIET", "BREATH", "MORNING", "AWARE", "REFLECT", "STILL", "LISTEN", "INTENTION"],
    table: [
      "What does your morning look like before you talk to anyone?",
      "Where do you go, or what do you do, when you need quiet?",
      "What is one intention you would set for tomorrow?",
      "What gets in the way of sitting still for two minutes?",
      "What do you turn to for guidance, in whatever way fits your beliefs?",
      "When did you last feel calm? What were you doing?",
    ],
  },
  {
    step: 12, title: "Being of Service", journal: "step12", principles: ["service", "love", "gratitude", "anonymity"],
    cards: [
      { defect: "Approval-seeking", says: "“I help so people will see what a good person I am.”", principle: "service", why: "Service offers one useful act without controlling how it is received." },
      { defect: "Resentful caretaking", says: "“After everything I’ve done for them.”", principle: "boundaries", why: "Healthy boundaries let me give freely, or say an honest no." },
      { defect: "Superiority", says: "“Let me tell you exactly what you need to do.”", principle: "humility", why: "Humility shares experience and leaves the choosing to the other person." },
      { defect: "Neglect", says: "“Someone else will welcome the new person.”", principle: "kindness", why: "Kindness says hello first." },
      { defect: "Gossip", says: "“You won’t believe what she shared last night.”", principle: "anonymity", why: "Anonymity keeps what others share private and treats everyone the same." },
      { defect: "Entitlement", says: "“I’ve done my part. Now it’s my turn to be served.”", principle: "gratitude", why: "Gratitude remembers what was given to me when I was new." },
    ],
    story: {
      title: "The Chair by the Door", scene: "circle", who: "ruth",
      lines: [
        "Ruth has been setting up these chairs on Thursdays for nineteen years.",
        "Tonight a young woman sits near the door with her coat still on. Ruth knows that chair. She sat in it once.",
        "After the meeting the young woman says, to nobody in particular, “I don’t know if this is for me.”",
      ],
      ask: "What does Ruth do?",
      choices: [
        { text: "Sit down beside her and explain exactly what she needs to do, in order.", outcome: "Ruth talks for fifteen minutes. All of it is good advice. The young woman nods, says thank you, and looks at the door. Ruth drives home pleased, and then unsure why she did all the talking.", mood: "troubled" },
        { text: "Keep stacking chairs. Somebody younger will talk to her.", outcome: "Nobody does. Andre is laughing with his friends by the coffee. When Ruth looks up again, the chair by the door is empty.", mood: "troubled" },
        { text: "Bring her a coffee. “I said that too, my first night. I’m Ruth. What’s your name?”", outcome: "“Kayla.” They talk for five minutes, mostly about Kayla’s dog. Ruth says, “We’re here on Thursdays.” She does not give advice. She waves Andre over to say hello, and goes back to the chairs.", mood: "relieved" },
      ],
      pull: { ask: pullAsk("Ruth"), options: [
        ["Self-seeking", "Yes. Fifteen minutes of advice can be about being the wise one."],
        ["Neglect", "It was there. Leaving the welcome to someone else is neglect. This story was written with self-seeking in mind."],
        ["Pride", "It was there. Nineteen years can start to feel like rank. This story was written with self-seeking in mind."],
      ] },
      answer: { ask: answerAsk, options: [
        ["Service", "Yes. One useful act, with no control over how it is received."],
        ["Humility", "Close. “I said that too” puts her beside Kayla, not above her. This story was written with service in mind."],
        ["Kindness", "Close. A coffee and a name is kindness. This story was written with service in mind."],
      ] },
      prompt: "Where can I offer one useful act this week without managing what happens next?",
    },
    passage: {
      title: "The Favor", scene: "break", who: "maya",
      intro: "Maya has been covering a coworker’s shifts. Four of these lines carry a character defect. Tap the lines where you see one.",
      lines: [
        { text: "Maya is making coffee in the break room. She has covered three of Priya’s shifts this month." },
        { text: "After everything she has done for Priya, a thank-you card would not hurt.", defect: "Resentful caretaking", why: "Giving that keeps a bill." },
        { text: "She has mentioned the extra shifts to the manager, twice, in passing.", defect: "Approval-seeking", why: "Help that needs an audience." },
        { text: "Priya comes in, tired, and thanks her quietly." },
        { text: "Maya almost tells another coworker why Priya needed the time off. It is a good story.", defect: "Gossip", why: "Priya’s reasons are Priya’s to share." },
        { text: "She should really tell Priya how to organize her life so this stops happening.", defect: "Control", why: "Advice nobody asked for." },
        { text: "The coffee finishes. Maya pours two cups." },
      ],
      replyAsk: "Priya asks whether Maya can cover Saturday too. Which reply practices service with healthy boundaries?",
      replies: [
        { text: "“Sure,” through her teeth.", reply: "A yes she resents is not a gift." },
        { text: "“I can’t do Saturday. I was glad to help this month, and I hope things ease up.”", reply: "Yes. An honest no, and help given without a bill attached.", right: true },
        { text: "“Fine, but you owe me.”", reply: "This turns a favor into a debt." },
      ],
      prompt: "Where am I giving with a bill attached?",
    },
    words: ["SERVICE", "LOVE", "GRATITUDE", "ANONYMITY", "WELCOME", "SHARE", "GIVE", "LISTEN", "KINDNESS", "CARRY"],
    table: [
      "What is one small thing someone did for you when you were new?",
      "What is one useful thing you can offer this house this week?",
      "How do you know when helping has turned into controlling?",
      "What are you grateful for today that you once took for granted?",
      "Why does it matter to keep other people’s stories private?",
      "Who could use a hello from you this week?",
    ],
  },
];

/** Everyday moments, drawn at random on every Step. Three per scene. */
export const flipSituations: readonly Situation[] = [
  { scene: "office", text: "A coworker is praised for work you helped with.", defect: "Envy", principle: "gratitude", why: "Gratitude notices what I have without needing someone else to have less." },
  { scene: "office", text: "Your manager changes the plan you spent a week on.", defect: "Control", principle: "acceptance", why: "Acceptance separates what I can change from what I cannot." },
  { scene: "office", text: "You made a mistake in a report. Nobody has noticed yet.", defect: "Dishonesty", principle: "accountability", why: "Accountability owns the mistake before anyone has to find it." },
  { scene: "kitchen", text: "Someone left their dishes in the sink again.", defect: "Resentment", principle: "kindness", why: "Kindness replaces a criticism with a clear, considerate request." },
  { scene: "kitchen", text: "You are cooking for people who never ask what you would like.", defect: "People-pleasing", principle: "boundaries", why: "Healthy boundaries say what I need as well as what I will give." },
  { scene: "kitchen", text: "It is late and you are standing at the open refrigerator, not hungry.", defect: "Numbing out", principle: "mindfulness", why: "Mindfulness pauses and asks what I am actually feeling." },
  { scene: "car", text: "Another driver takes the parking space you were waiting for.", defect: "Anger", principle: "patience", why: "Patience breathes before it responds." },
  { scene: "car", text: "You are stuck in traffic and will be late for something important.", defect: "Impatience", principle: "acceptance", why: "Acceptance does what it can, such as one honest phone call, and lets the rest go." },
  { scene: "car", text: "You sit in the driveway rehearsing an argument before going inside.", defect: "Rumination", principle: "mindfulness", why: "Mindfulness notices the rehearsal and returns to what is actually happening." },
  { scene: "checkout", text: "The person ahead of you has a full cart in the express lane.", defect: "Judgment", principle: "tolerance", why: "Tolerance makes room for others without needing to correct them." },
  { scene: "checkout", text: "The cashier gives you too much change.", defect: "Dishonesty", principle: "integrity", why: "Integrity keeps my actions in line with my values when nobody would know." },
  { scene: "checkout", text: "Your card is declined, and people are waiting behind you.", defect: "Pride", principle: "humility", why: "Humility can be seen having an ordinary, awkward moment." },
  { scene: "living", text: "A friend has not answered your message in two days.", defect: "Fear", principle: "faith", why: "Faith leaves room for a reason that has nothing to do with me." },
  { scene: "living", text: "You promised yourself an early night. It is midnight and you are still scrolling.", defect: "Procrastination", principle: "self-discipline", why: "Self-discipline keeps one realistic commitment, starting now." },
  { scene: "living", text: "Your family is making plans in the group chat without asking you.", defect: "Self-pity", principle: "honesty", why: "Honesty says what I would like instead of waiting to be guessed." },
  { scene: "porch", text: "A neighbor gives you advice you did not ask for.", defect: "Pride", principle: "open-mindedness", why: "Open-mindedness listens for the one useful thing in it." },
  { scene: "porch", text: "Someone you once hurt walks past and does not look up.", defect: "Avoidance", principle: "willingness", why: "Willingness stays open to a repair, in the right way and at the right time." },
  { scene: "porch", text: "A friend cancels plans at the last minute.", defect: "Resentment", principle: "acceptance", why: "Acceptance lets one evening be one evening." },
  { scene: "busstop", text: "The bus is late and it is raining.", defect: "Impatience", principle: "patience", why: "Patience lets things take the time they take." },
  { scene: "busstop", text: "A stranger at the stop wants to talk, and you want quiet.", defect: "People-pleasing", principle: "boundaries", why: "Healthy boundaries give a clear, kind no." },
  { scene: "busstop", text: "You see someone you owe money to at the stop.", defect: "Avoidance", principle: "accountability", why: "Accountability says hello and names the debt." },
  { scene: "bedroom", text: "You wake at 3 a.m. replaying something you said.", defect: "Harsh self-criticism", principle: "compassion", why: "Compassion speaks to me the way I would speak to a friend." },
  { scene: "bedroom", text: "The alarm goes off and the day already feels like too much.", defect: "Fear", principle: "hope", why: "Hope finds the next manageable step." },
  { scene: "bedroom", text: "You told a small lie yesterday, and it is the first thing you think of.", defect: "Dishonesty", principle: "honesty", why: "Honesty corrects it while it is still small." },
  { scene: "circle", text: "Someone shares for a long time and repeats themselves.", defect: "Judgment", principle: "compassion", why: "Compassion remembers needing to be heard." },
  { scene: "circle", text: "You are asked to share and want to sound further along than you are.", defect: "Approval-seeking", principle: "humility", why: "Humility tells the truth about today." },
  { scene: "circle", text: "After the meeting, someone starts telling you what another member said.", defect: "Gossip", principle: "anonymity", why: "Anonymity keeps what others share private." },
  { scene: "cafe", text: "Your order is wrong and the place is busy.", defect: "Anger", principle: "kindness", why: "Kindness asks for what I need without putting anyone down." },
  { scene: "cafe", text: "You notice you have talked about yourself for most of an hour.", defect: "Selfishness", principle: "compassion", why: "Compassion asks about the other person, and listens." },
  { scene: "cafe", text: "You are meeting someone you trust and consider leaving something out.", defect: "Omission", principle: "courage", why: "Courage prepares one honest sentence and says it." },
  { scene: "holiday", text: "A relative brings up one of your worst moments at the table.", defect: "Anger", principle: "mindfulness", why: "Mindfulness notices the heat and chooses the response." },
  { scene: "holiday", text: "Everyone is celebrating and you feel like an outsider.", defect: "Isolation", principle: "willingness", why: "Willingness takes one small step toward the room." },
  { scene: "holiday", text: "Someone pushes you to stay longer than is good for you.", defect: "People-pleasing", principle: "boundaries", why: "Healthy boundaries can leave kindly and on time." },
  { scene: "break", text: "Coworkers are complaining about someone who is not there.", defect: "Going along", principle: "integrity", why: "Integrity does not say behind someone’s back what it would not say to their face." },
  { scene: "break", text: "The vending machine takes your money and gives you nothing.", defect: "Impatience", principle: "acceptance", why: "Acceptance keeps a small loss small." },
  { scene: "break", text: "A new employee does your old job differently than you did.", defect: "Control", principle: "respect", why: "Respect lets other people do things their own way." },
];

/** Closing prompts for stops that have no prompt of their own. */
export const flipClosingPrompts = {
  cards: "Which of these three showed up in my day today?",
  scenes: "Which of these moments is most like my week, and what did I do?",
  words: "Which one of these words do I want to practice tomorrow, and where?",
  table: "Before you leave the table: tonight, each person writes one line about what they heard.",
} as const;
