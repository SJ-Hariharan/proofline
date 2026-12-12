// One anonymous, consented study export per participant. No sample participants are bundled.
const fs = require("node:fs");
const assert = require("node:assert/strict");
function median(values) {
  const a = values.slice().sort((a, b) => a - b);
  const i = Math.floor(a.length / 2);
  return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
}
function readPair(data) {
  const { study, order, results } = data;
  assert.equal(study, "proofline-1");
  assert.ok(Number.isInteger(order) && order >= 1 && order <= 4);
  assert.equal(results.length, 2);
  const sequence = results.map((r) => r.mode[0] + r.batch).join("");
  assert.equal(sequence, ["MCAD", "ADMC", "MDAC", "ACMD"][order - 1]);
  for (const r of results) {
    assert.ok(["Manual", "Assisted"].includes(r.mode));
    assert.ok(Number.isSafeInteger(r.milliseconds) && r.milliseconds > 0);
    assert.equal(typeof r.conflictCorrect, "boolean");
    for (const v of [r.correct, r.wrongPayments])
      assert.ok(Number.isInteger(v) && v >= 0 && v <= 12);
  }
  return {
    order,
    manual: results.find((r) => r.mode === "Manual"),
    assisted: results.find((r) => r.mode === "Assisted"),
  };
}
function summarize(pairs) {
  assert.ok(pairs.length > 0, "Supply at least one study export.");
  const round = (n) => Number(n.toFixed(2));
  const values = pairs.map(({ order, manual: m, assisted: a }, i) => ({
    pair: i + 1,
    order,
    manualSeconds: m.milliseconds / 1000,
    assistedSeconds: a.milliseconds / 1000,
    savedSeconds: (m.milliseconds - a.milliseconds) / 1000,
    pct: (100 * (m.milliseconds - a.milliseconds)) / m.milliseconds,
  }));
  const metrics = {};
  for (const mode of ["manual", "assisted"]) {
    const rows = pairs.map((pair) => pair[mode]);
    metrics[mode] = {
      correctLabels: rows.reduce((sum, r) => sum + r.correct, 0),
      possible: 12 * rows.length,
      paymentErrors: rows.reduce((sum, r) => sum + r.wrongPayments, 0),
      incorrectConflictSets: rows.filter((r) => !r.conflictCorrect).length,
    };
  }
  return {
    n: pairs.length,
    medianSavedSeconds: round(median(values.map((v) => v.savedSeconds))),
    medianPercentSaved: round(median(values.map((v) => v.pct))),
    metrics,
    values: values.map((v) => ({ ...v, pct: round(v.pct) })),
  };
}
if (require.main === module) {
  const files = process.argv.slice(2);
  assert.equal(
    new Set(files.map((f) => fs.realpathSync(f))).size,
    files.length,
    "Duplicate path",
  );
  console.log(
    JSON.stringify(
      summarize(
        files.map((f) => readPair(JSON.parse(fs.readFileSync(f, "utf8")))),
      ),
      null,
      2,
    ),
  );
}
module.exports = { median, readPair, summarize };
