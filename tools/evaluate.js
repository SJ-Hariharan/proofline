const { dataset, labels } = require("./dataset");
const assert = require("node:assert/strict");
const { predict } = require("../model");
const baseline = require("./baseline");
const test = dataset("data/check.txt");
const training = new Set(
  dataset("data/training.txt").map((r) =>
    r.text.toLowerCase().replace(/\W/g, ""),
  ),
);
for (const row of test)
  assert.ok(!training.has(row.text.toLowerCase().replace(/\W/g, "")), row.text);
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
module.exports = results;
