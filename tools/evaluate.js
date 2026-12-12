const { dataset, labels } = require("./dataset");
const assert = require("node:assert/strict");
const { predict } = require("../model");
const baseline = require("./baseline");
const stress = process.argv.includes("--stress");
const test = dataset(stress ? "data/stress.txt" : "data/check.txt");
const normalizeRow = (r) => r.text.toLowerCase().replace(/\W/g, "");
const training = new Set(
  [
    ...dataset("data/training.txt"),
    ...(stress ? dataset("data/check.txt") : []),
  ].map(normalizeRow),
);
console.log(stress ? "Synthetic stress cases" : "Synthetic development check");
assert.equal(new Set(test.map(normalizeRow)).size, test.length);
for (const row of test)
  assert.ok(!training.has(normalizeRow(row)), row.text);
function run(name, fn) {
  const matrix = labels.map(() => [0, 0, 0, 0]);
  const errors = [];
  for (const { text, k } of test) {
    const guessed = fn(text);
    matrix[k][guessed]++;
    if (guessed !== k) errors.push([text, labels[k], labels[guessed]]);
  }
  const fp = matrix.slice(1).reduce((n, row) => n + row[0], 0);
  console.log(
    name,
    test.length - errors.length + "/" + test.length,
    "correct,",
    fp,
    "false payment flags",
  );
  if (process.argv.includes("--detail")) {
    console.table(matrix);
    console.table(errors);
  }
  return { name, matrix, errors, fp, correct: test.length - errors.length };
}
const results = [
  run("Prototype", (text) => baseline.predict(text).k),
  run("Linear model only", (text) => predict(text).ml.best),
  run("Full triage", (text) => predict(text).k),
];
if (stress) {
  const paid = test.filter(({ k }) => k === 0);
  const missed = paid.filter(({ text }) => !predict(text).review);
  console.log(
    "Reported payments routed to review",
    (paid.length - missed.length) + "/" + paid.length,
  );
  if (process.argv.includes("--detail")) console.table(missed);
}
module.exports = results;
