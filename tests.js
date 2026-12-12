const { predict, analyze } = require("./model"),
  assert = require("node:assert/strict");
const cases = [
  ["We paid $30 for the trial.", 0],
  ["We signed a paid pilot yesterday.", 3],
  ["Our team bought the annual plan.", 0],
  ["I just sent the deposit.", 0],
  ["We can't afford the upgrade.", 1],
  ["This is too expensive for us.", 1],
  ["There is no budget left.", 1],
  ["I wouldn't pay $80.", 1],
  ["I love the prototype.", 2],
  ["I would pay $20 for that.", 2],
  ["Please send me a quote tomorrow.", 2],
  ["Can I try a demo this week?", 2],
  ["No comment.", 3],
  ["We paid for another service.", 3],
  ["If we paid, could we cancel?", 3],
  ["We use spreadsheets today.", 3],
];
for (const [quote, k] of cases) assert.equal(predict(quote).k, k, quote);
const group = analyze(
  "A: I love this idea. We lose hours chasing client feedback.\na: We won't pay for it.",
);
assert.equal(group.length, 1);
assert.ok(group[0].mixed);
assert.equal(group[0].k, 1);
assert.throws(() => analyze("missing speaker"));
assert.throws(() => analyze("A: "));
const notes = cases.map(([s], i) => i + ": " + s).join("\n");
const times = [];
for (let i = 0; i < 101; i++) {
  const start = performance.now();
  analyze(notes);
  times.push(performance.now() - start);
}
console.log(
  "Passed 16 synthetic quote checks, conflict grouping and invalid inputs. Median ms for 16 lines:",
  times.sort((a, b) => a - b)[50],
);
const {
  pending,
  review,
  undo,
  inspect,
  decisionReady,
  brief,
  prompts,
} = require("./review");
const { readNotes } = require("./import");
const fs = require("node:fs");
const dangerous = [
  "We paid $0.00 after credits.",
  "We paid nothing for it.",
  "We paid for it but got our money back.",
  "We paid $29 before cancelling.",
  "The payment failed.",
  "We paid for another solution.",
  "We paid last month and were refunded.",
  "We bought a competing product.",
  "I wish I paid only that much.",
  "I paid with a card that was declined.",
  "If we paid you would it be cheaper?",
  "I paid attention to it.",
  "I did not say we paid.",
  "I was paid to write a review.",
  "We signed the purchase order.",
  "We paid 0 rupees.",
  "We paid nothing yet.",
  "We paid and got a chargeback.",
];
for (const quote of dangerous) {
  const p = predict(quote);
  assert.notEqual(p.k, 0, quote);
  assert.ok(p.review, quote);
}
assert.match(predict("We paid $49/year.", "$49/mo").warning, /period/);
assert.match(predict("We paid $69.", "$49/mo").warning, /amount/);
assert.match(predict("We paid 49.", "₹49").warning, /currency/);
assert.equal(predict("I paid INR 1,000.", "₹1000").warning, "");
assert.equal(predict("I paid $0.90").k, 0);
assert.equal(predict("I paid €0,50").k, 0);
assert.equal(predict("I paid 0,00 EUR").k, 3);
assert.equal(predict("I paid 1.234,50 EUR", "€1,234.50").warning, "");
assert.equal(predict("We paid Rs. 1,23,456", "₹123456").warning, "");
assert.match(predict("I paid €49,99", "€49").warning, /amount/);
assert.match(predict("We paid ₹1,23,45", "₹12345").warning, /format/);
assert.match(predict("I paid $59", "$59 or $88").warning, /several/);
assert.equal(predict("My business debit card was charged today.").k, 0);
assert.equal(predict("The second installment went through at noon.").k, 0);
assert.equal(predict("You deducted a fee from my bank account.").review, true);
for (const text of [
  "I paid very little attention.",
  "We paid $19 in sandbox mode.",
  "We paid $49, still processing.",
  "We bought seats in the test environment.",
]) {
  assert.equal(predict(text).k, 3, text);
  assert.ok(predict(text).review, text);
}
for (const denial of [
  "The bank refunded us.",
  "That transfer bounced.",
  "We never paid after all.",
  "I got my money back.",
]) {
  const group = analyze("K9: We paid $9.\nOther: No comment.\nk9: " + denial);
  assert.equal(group[0].initial, 3);
  assert.equal(group[0].paymentConflict, true);
  assert.ok(pending(group[0]));
  review(group[0], group[0].k);
  assert.equal(inspect(group, 1).confirmed, 0);
  assert.match(prompts(group)[0].question, /retained/);
}
assert.equal(predict("I love it but I won’t pay $49.").mixed, true);
assert.equal(analyze("A: A\na: B\n\n A: C")[0].lines[2].n, 4);
assert.equal(analyze("A: hello\nB: hello").length, 2);
assert.throws(() => analyze("A: ok\n".repeat(1001)), /1,000/);
assert.throws(() => analyze("A: " + "a".repeat(3001)));
assert.equal(
  readNotes('speaker,quote\r\nA,"Hi, there"\r\nB,"He said ""yes""."', "csv"),
  'A: Hi, there\nB: He said "yes".',
);
assert.equal(
  readNotes("id\tquote\nX\tThe app was good.", "tsv"),
  "X: The app was good.",
);
assert.equal(readNotes('quote,speaker\n"One\nline",A', "csv"), "A: One line");
for (const text of [
  "a,b\n1,2",
  "speaker,quote\n,1",
  'speaker,quote\nX,"incomplete',
  "speaker,quote\nA,B,C",
  'speaker,quote\nA,B"',
]) {
  assert.throws(() => readNotes(text, "csv"));
}
for (const batch of ["A", "B"]) {
  const people = analyze(
    fs.readFileSync("batch-" + batch + ".txt", "utf8"),
    "Will they pay $49/mo?",
  );
  const state = {
    people,
    target: 2,
    question: "Question",
    choice: "Pilot",
    reason: "More evidence",
    example: true,
  };
  const r = inspect(people, 2);
  assert.equal(r.total, 14);
  assert.equal(people.length, 12);
  assert.equal(r.open, 3);
  assert.equal(r.original, 2);
  assert.equal(r.confirmed, 0);
  assert.equal(r.conflicts.length, 1);
  assert.throws(() => brief(state));
  const rival = people.find((p) => p.name.endsWith("04"));
  for (const p of people.filter(pending)) review(p, p === rival ? 4 : p.k);
  assert.equal(inspect(people, 2).gap, 1);
  assert.equal(inspect(people, 1).gap, 0);
  assert.equal(prompts(people)[0].person, rival);
  assert.ok(decisionReady(state));
  assert.match(brief(state), /Payment → Other spend/);
  assert.doesNotMatch(brief(state, false), /RivalCloud|FrameDeck/);
  assert.throws(() => brief({ ...state, needsRecheck: true }));
  const launch = { ...state, choice: "Proceed with launch" };
  assert.ok(!decisionReady(launch));
  assert.throws(() => brief({ ...launch, rationale: " " }));
  const exception = { ...launch, rationale: "A bounded, reversible rollout" };
  assert.match(brief(exception, false), /Why launch below target — A bounded/);
  assert.doesNotMatch(brief({ ...exception, target: 1 }), /reversible rollout/);
  assert.doesNotMatch(
    brief({ ...exception, choice: "Pause" }),
    /reversible rollout/,
  );
  assert.ok(decisionReady({ ...launch, target: 1 }));
  assert.ok(!decisionReady({ ...state, reason: "  " }));
  assert.ok(!decisionReady({ ...state, choice: "  " }));
  undo(rival);
  assert.ok(!decisionReady(state));
  assert.throws(() => review(rival, 7));
}
console.log(
  "Passed payment guardrails, price checks, line attribution, file parsing, dual-batch decision gates and quote omission.",
);
const { median, summarize, readPair } = require("./tools/summarize");
assert.equal(median([3, 4, 1, 9]), 3.5);
assert.equal(median([3, 4, 1]), 3);
assert.throws(() => readPair({ study: "unknown" }));
assert.throws(() => summarize([]));
const testOnly = {
  milliseconds: 1000,
  correct: 12,
  wrongPayments: 0,
  conflictCorrect: true,
};
assert.equal(
  summarize([
    { manual: testOnly, assisted: { ...testOnly, milliseconds: 1250 } },
  ]).medianPercentSaved,
  -25,
);
