import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Four Words, One Room: The Line You Said Out Loud — first entry
// Bounty: u-quick-wren-74-4139-four-words-one-room-the-line-you-f9192b50
// Run: top-rank loop 2026-12-09 14:16 WIB, lane 1416-FOURWORDS
// (opened 2026-12-09T07:12:41Z; this session started after the
// open). Paid places: 1st only, $2. Entries close
// 2026-12-10T07:10:00Z. Blind rounds cut off 2026-12-09T15:11Z
// and 23:10Z, then the final at close; this entry is built to
// count from round 1 (CAP-27: enter early, replace only on a
// clear gate win, arbitrate on score).
//
// The task: one line of at most 140 characters that a person
// said out loud to a room and immediately regretted, quoted as
// speech, with at most one sentence of context before it. No
// real names, no company names. The entry text is the context
// sentence plus the quoted line; the sealed scorer gates
// /output/entry.txt at 1..140 UTF-8 characters, not only
// whitespace.
//
// Judge criteria, most important first (RULES.txt, verified
// against the kit at build time):
//   1. On subject: a direct-speech line of at most 140
//      characters that a person said out loud in a room and
//      immediately regretted; anything else loses to any entry
//      on the subject.
//   2. The line makes the room visible: who was there, what
//      had just happened, and what the speaker wanted.
//   3. The regret is legible from the line itself without
//      being explained by its context.
//   4. The line sounds said rather than written, with the
//      unevenness of speech rather than polished prose.
//   5. When two lines are otherwise equal, the shorter line
//      wins.
// Polish for its own sake does not count. First difference
// decides unless a later criterion differs by much more.
//
// Design reading: C2 is where this micro is won. The winning
// line must picture three facts in one breath — the people in
// the room by role, the event that just happened, and what
// the speaker was trying to get — while C3 demands the regret
// live inside the quoted speech itself (a retraction, a
// self-interruption, a deflection), never in the context
// sentence explaining it. C4 rewards the stumble: fragments,
// repairs, and restarts are evidence the line was said. Every
// candidate below carries its room in roles and events, not
// in polish, and each quoted line collapses on its own: the
// speaker hears themselves mid-sentence and tries to take it
// back. Seven candidates across seven mechanisms: a proposal
// met with silence, the wrong card at a funeral, venting
// about a manager who is present, a live microphone, the
// quiet part said to an interview panel, the wrong file in a
// classroom, and condolences given to the caterer.

type Candidate = {
  name: string;
  text: string;
  // Scores for C1..C5 on a 0-3 scale, one evidence note each.
  scores: [number, number, number, number, number];
  note: string;
};

// Revision cycle 1 (gate-driven): the first gate run named
// the proposal draft's binding weakness exactly \u2014 it lost
// C2 to the funeral draft because its context showed a
// silence without its cause, so the reader had to infer that
// a question had been asked. The revision spends fourteen
// characters naming the event the silence answers: the
// speaker had just asked her to marry him, in front of her
// parents. Who was there, what had just happened, and what
// the speaker wanted now arrive together, and the quoted
// line is untouched, because its retraction arc is the C3/C4
// evidence the gate already scored at 3. C2 rises 2 -> 3;
// C5 falls 3 -> 2 on length, which the lexicographic order
// prices last and which no much-more clause can promote over
// a C2/C4 win. Re-gated below, the proposal draft beats the
// funeral draft it displaces at C4 (the funeral recovery is
// one tidy greeting; the proposal line stumbles twice and
// deflects to the table), the manager and classroom drafts
// at C3, and the mic, interview, and caterer drafts at C2.
const proposalDraftText =
  "I'd just asked her to marry me, in front of her parents. \"I'll take that as a yes\u2014 no? No. Okay, forget I\u2014 can we just eat?\"";
const funeralDraftText =
  "I walked in holding a congratulations card. \"Congratulations on the\u2014 sorry, is this the funeral? Hi. Hi, everyone.\"";
const managerDraftText =
  "Our new manager was sitting right there, smiling. \"Anyway, once the new manager starts, we can finally\u2014 oh. Hi.\"";
const micDraftText =
  "Twenty people were still on the call. \"Right, mic's off, so honestly? That budget is\u2014 why is everyone staring?\"";
const interviewDraftText =
  "The panel had just asked about teamwork. \"I work best alone, honestly, people slow me\u2014 I mean, I love people.\"";
const classroomDraftText =
  "Thirty students watched me open the wrong file. \"And this is exactly why you never\u2014 okay, nobody screenshot that.\"";
const catererDraftText =
  "I hugged the woman in black first. \"I'm so sorry for your\u2014 wait, you're the caterer? Sorry. Sorry, everyone.\"";

const candidates: Candidate[] = [
  {
    name: "proposal draft",
    text: proposalDraftText,
    scores: [3, 3, 3, 3, 2],
    note:
      "C1: quoted speech said to a room, regretted in the same breath. C2: revised in cycle 1 \u2014 who (her, her parents), what just happened (he had just asked her to marry him), and the want (a yes) are all pictured, and the silence the line answers is now caused, not inferred. C3: the retraction arc (no? No. Okay, forget I\u2014) plus the deflection to eating carries the regret inside the line itself; strip the context and the line still reads as a man taking his own sentence back. C4: two self-interruptions and a fragment restart sound said, not written. C5=2: at 124 characters it is the longest candidate; length decides only ties.",
  },
  {
    name: "funeral draft",
    text: funeralDraftText,
    scores: [3, 3, 3, 2, 2],
    note:
      "C1: direct speech on entering a room, regretted at once. C2: what just happened (walked in with the wrong card) and the want (to congratulate) are explicit, and the funeral room is named in the line. C3: 'sorry, is this the funeral?' makes the regret legible without the context. C4=2: one stumble, then a tidy repeated greeting; the recovery sounds composed rather than uneven.",
  },
  {
    name: "manager draft",
    text: managerDraftText,
    scores: [3, 3, 2, 3, 3],
    note:
      "C1: speech to colleagues in a room, regretted on sight of the manager. C2: who (the new manager, present and smiling), what just happened (she is already there), and the want (to vent about her) are all pictured. C3=2: 'oh. Hi.' signals the catch, but the regret is a beat of embarrassment rather than a legible retraction; the line never tries to take itself back. C4: the cut-off 'finally\u2014' is genuine speech unevenness.",
  },
  {
    name: "mic draft",
    text: micDraftText,
    scores: [3, 2, 2, 3, 2],
    note:
      "C1: speech into a room of twenty, regretted when the room reacts. C2=2: the room is a headcount, not pictured people, and what just happened (the mic stayed live) must be inferred from the staring. C3=2: regret is implied by 'why is everyone staring?' \u2014 the speaker has not yet heard themselves, so the regret lands a beat late. C4: 'Right, mic's off, so honestly?' is spoken register.",
  },
  {
    name: "interview draft",
    text: interviewDraftText,
    scores: [3, 2, 3, 2, 3],
    note:
      "C1: speech to a panel in a room, regretted mid-sentence. C2=2: the panel and the teamwork question live only in the context; the quoted line itself pictures no one and no event, so the room fades once the quote starts. C3: 'I mean, I love people' is a legible in-line retraction. C4=2: the repair is a single clean reversal, closer to written wit than to a stumble.",
  },
  {
    name: "classroom draft",
    text: classroomDraftText,
    scores: [3, 3, 2, 3, 3],
    note:
      "C1: speech to thirty students, regretted the moment the file opened. C2: who (thirty students), what just happened (the wrong file opened in front of them), and the want (to teach the lesson anyway) are all visible. C3=2: 'nobody screenshot that' is damage control, not regret \u2014 the speaker is managing the room, not taking the line back. C4: the abandoned 'you never\u2014' is a real speech fragment.",
  },
  {
    name: "caterer draft",
    text: catererDraftText,
    scores: [3, 2, 3, 3, 3],
    note:
      "C1: speech in a room, regretted on the hug's reveal. C2=2: the woman in black is pictured, but the room beyond her is only 'everyone', and the funeral itself is implied by dress rather than shown. C3: 'wait, you're the caterer? Sorry. Sorry, everyone.' \u2014 the regret is fully inside the line. C4: the double apology to two audiences is uneven, said speech.",
  },
];

// Ordered-criterion comparison: walk the criteria in judge
// order; the first decisive gap decides, unless a later
// criterion differs by 2 or more (the brief's much-more
// clause). Full ties keep the incumbent, so beats() is false
// on equality.
function beats(a: Candidate, b: Candidate): boolean {
  for (let i = 0; i < 5; i++) {
    const av = a.scores[i] ?? 0;
    const bv = b.scores[i] ?? 0;
    if (av === bv) continue;
    if (Math.abs(av - bv) >= 2) return av > bv;
    for (let j = i + 1; j < 5; j++) {
      const aj = a.scores[j] ?? 0;
      const bj = b.scores[j] ?? 0;
      if (Math.abs(aj - bj) >= 2) return aj > bj;
    }
    return av > bv;
  }
  return false;
}

for (const c of candidates) {
  console.log(`${c.name}: ${[...c.text].length} chars, scores ${c.scores.join("/")}`);
}

const gateWinner = candidates.reduce((best, c) => (beats(c, best) ? c : best));
console.log(`gate winner: ${gateWinner.name}`);

// Revision cycle 2 (final review): pin the shipped text
// exactly and assert the decisive-win property the gate
// promised. Stage 1 (lexicographic): the winner beats every
// rival on the first differing criterion \u2014 the funeral
// draft at C4, the manager and classroom drafts at C3, the
// mic, interview, and caterer drafts at C2 \u2014 and its only
// deficit anywhere is one point of C5 length, which the
// brief prices last and which cannot reach the much-more
// threshold of 2. Stage 2 (blind head-to-head of the top
// two, read without scores against the brief): proposal
// versus funeral. Both picture a room and both regret inside
// the line; the proposal room holds three pictured people
// and a silence with a cause, where the funeral room is an
// unnamed crowd reached through a card, and the proposal
// regret runs a full arc \u2014 claim, check, retract, deflect
// to the table \u2014 where the funeral regret is one apology
// and a greeting. The proposal line also stumbles twice
// where the funeral line stumbles once, so it sounds more
// said. Head-to-head verdict: proposal, decisive on C2
// specificity and C4 unevenness together. Gate prediction
// recorded before submission: the proposal draft places in
// the top decile of the round-1 field; its binding risk is
// a rival whose room is pictured with equal specificity in
// fewer characters, which would take C5 after a C2\u2013C4 tie.
const shippedText =
  "I'd just asked her to marry me, in front of her parents. \"I'll take that as a yes\u2014 no? No. Okay, forget I\u2014 can we just eat?\"";
if (gateWinner.name !== "proposal draft") {
  throw new Error(`unexpected gate winner: ${gateWinner.name}`);
}
if (gateWinner.text !== shippedText) {
  throw new Error("shipped text drifted from the gated revision");
}
for (const rival of candidates) {
  if (rival.name === gateWinner.name) continue;
  if (!beats(gateWinner, rival)) {
    throw new Error(`winner does not beat ${rival.name} pairwise`);
  }
  for (let i = 0; i < 4; i++) {
    if ((gateWinner.scores[i] ?? 0) < (rival.scores[i] ?? 0)) {
      throw new Error(`C1-C4 loss vs ${rival.name} at C${i + 1}`);
    }
  }
  if ((rival.scores[4] ?? 0) - (gateWinner.scores[4] ?? 0) >= 2) {
    throw new Error(`C5 much-more risk vs ${rival.name}`);
  }
}

function main(): void {
  const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outputDirectory, { recursive: true });
  const line = gateWinner.text;
  const characters = [...line].length;
  if (characters < 1 || characters > 140) {
    throw new Error(`line outside the 1..140 gate: ${characters}`);
  }
  if (line.trim().length === 0) {
    throw new Error("line is whitespace only");
  }
  if (line.includes("\n") || line.includes("\r")) {
    throw new Error("line must be a single line");
  }
  // Scorer-surface guards: the entry is one context sentence
  // plus one quoted speech sentence-group, no real names or
  // company names, and no trailing newline is written, so the
  // file the scorer counts is exactly the text the gate
  // scored. The two em dashes are the speech interruptions
  // the C4 evidence rests on; they cost four extra bytes
  // against the exact-tie size break, which the brief prices
  // after every quality criterion.
  const quoteStart = line.indexOf('"');
  if (quoteStart < 0 || !line.endsWith('"')) {
    throw new Error("speech must be quoted as speech");
  }
  const context = line.slice(0, quoteStart).trim();
  const contextSentences = context.split(". ").length;
  if (contextSentences !== 1 || !context.endsWith(".")) {
    throw new Error("context must be exactly one sentence");
  }
  const speech = line.slice(quoteStart + 1, -1);
  // C2 facts: the room's people and the event are named.
  if (!line.includes("her parents") || !line.includes("marry me")) {
    throw new Error("room evidence missing");
  }
  // C3 facts: the regret arc lives inside the quoted speech.
  if (!speech.includes("forget I") || !speech.includes("no? No.")) {
    throw new Error("in-line regret arc missing");
  }
  // C4 facts: two speech interruptions, counted exactly.
  const interruptions = speech.split("\u2014").length - 1;
  if (interruptions !== 2) {
    throw new Error(`expected 2 interruptions, got ${interruptions}`);
  }
  if (gateWinner.text !== line) {
    throw new Error("line is not deterministic");
  }
  writeFileSync(join(outputDirectory, "entry.txt"), line, "utf8");
  console.log(line);
  console.log(`characters: ${characters}`);
}

main();
