const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const target = process.env.LIVE
  ? new URL("trial.html", process.env.LIVE).href
  : pathToFileURL(path.resolve("trial.html")).href;
(async () => {
  const b = await chromium.launch();
  try {
    const page = await b.newPage({ offline: !process.env.LIVE });
    page.setDefaultTimeout(4500);
    const l = (s) => page.locator(s);
    const audit = async () => {
      if (process.env.LIVE) return;
      if (!(await page.evaluate(() => !!window.axe)))
        await page.evaluate(
          fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"),
        );
      const errors = await page.evaluate(async () =>
        (await window.axe.run()).violations.map((x) => [
          x.id,
          x.nodes.slice(0, 3).map((n) => n.target.join()),
        ]),
      );
      assert.deepEqual(errors, []);
    };
    for (let n = 0; n < 4; n++) {
      await page.goto(target);
      if (n === 0) await audit();
      await l("#sequence").selectOption(String(n));
      await l("#begin").click();
      for (const round of [0, 1]) {
        if (round === 1) await l("#continue").click();
        assert.equal(await l(".line").count(), 12);
        const assisted = (await l("#round").textContent()).includes("Assisted");
        const c = (await l(".line b").first().textContent()) === "C01";
        if (n === 0) await audit();
        await l("#finish").click();
        assert.match(await l("#warning").textContent(), /Choose a label/);
        const keys = c
          ? [2, 0, 1, 1, 4, 2, 3, 2, 1, 2, 3, 2]
          : [3, 2, 1, 4, 2, 3, 2, 1, 0, 1, 2, 2];
        for (const [i, k] of keys.entries()) {
          const row = l(".line").nth(i);
          if (assisted) {
            if (k === 4) await row.locator("select").selectOption("4");
            if (await row.locator(".check").count())
              await row.locator(".check").check();
          } else {
            await row.locator("select").selectOption(String(k));
            if (i === (c ? 2 : 7)) await row.locator(".conflict").check();
          }
        }
        await l("#decisionTrial").selectOption({ index: 1 });
        await l("#reversal").fill("Automated input for QA only");
        await l("#finish").click();
      }
      if (n === 0) await audit();
      assert.equal(await l("tbody tr").count(), 2);
      const dl = page.waitForEvent("download");
      await l("#export").click();
      const str = fs.readFileSync(await (await dl).path(), "utf8");
      assert.ok(!str.includes("Automated input"));
      const pair = JSON.parse(str);
      assert.equal(pair.order, n + 1);
      for (const result of pair.results) {
        assert.ok(result.milliseconds > 0);
        assert.equal(result.correct, 12);
        assert.ok(result.conflictCorrect);
        assert.equal(result.wrongPayments, 0);
      }
    }
    console.log(
      "Passed study order, scoring, error checks and anonymous export. Automated data discarded.",
    );
  } finally {
    await b.close();
  }
})();
