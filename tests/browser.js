const { chromium, firefox, webkit } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const target =
  process.env.LIVE || pathToFileURL(path.resolve("index.html")).href;
fs.mkdirSync(".local/screens", { recursive: true });
async function exercise(engine) {
  const b = await engine.launch();
  try {
    const size = { width: 1440, height: 960 };
    const page = await b.newPage({
      viewport: size,
      offline: !process.env.LIVE,
    });
    const l = (s) => page.locator(s);
    const issues = [];
    const shot = async (name, fullPage = false) => {
      if (engine === chromium)
        await page.screenshot({
          path: ".local/screens/" + name + ".png",
          fullPage,
        });
    };
    page.on("pageerror", (e) => {
      issues.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("connect-src 'none'"))
        console.log(m.text().slice(0, 200));
    });
    page.on("request", (req) => {
      if (
        !["file:", "blob:", "data:"].includes(new URL(req.url()).protocol) &&
        (!process.env.LIVE || !req.url().startsWith(process.env.LIVE))
      )
        issues.push(req.url());
    });
    page.setDefaultTimeout(5000);
    await page.goto(target);
    await shot("home");
    assert.equal(await l("article").count(), 3);
    assert.match(await l(".context").innerText(), /competing product/);
    const audit = async (name) => {
      if (engine !== chromium || process.env.LIVE) return;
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
      if (errors.length) {
        console.log(name, JSON.stringify(errors));
        issues.push(...errors);
      }
    };
    await audit("home");
    const narrow = async (w) => {
      await page.setViewportSize({ width: w, height: 844 });
      await shot("mobile-" + w);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "page overflows at " + w,
      );
    };
    for (const w of [320, 390, 768, 900, 1024]) await narrow(w);
    await page.setViewportSize(size);
    await l("#create").click();
    await l("#load").click();
    await shot("editor");
    await audit("editor");
    await l("#run").click();
    assert.ok(await l("#save").isDisabled());
    assert.ok(await l("#choice").isDisabled());
    await l('[data-action="confirm"]').first().click();
    assert.equal(await l("article").count(), 2);
    await shot("pair");
    await l('[data-action="confirm"]').first().click();
    assert.match(await l(".score").innerText(), /1/);
    await l('[data-action="other"]').click();
    assert.match(await l(".seal").innerText(), /1 payment short/);
    await l("#feedback button").click();
    assert.ok(await l("#choice").isDisabled());
    await l('[data-action="other"]').click();
    assert.ok(await l("#choice").isEnabled());
    await l("#choice").selectOption({ label: "Test with a paid pilot" });
    assert.ok(await l("#save").isDisabled());
    await l("#reason").fill(
      "If fewer than 3 of 10 teams pay, revisit pricing.",
    );
    await shot("decision");
    await audit("decision");
    await l("#save").click();
    await shot("preview");
    await audit("brief");
    const download = async () => {
      const d = page.waitForEvent("download");
      await l("#download").click();
      return fs.readFileSync(await (await d).path(), "utf8");
    };
    const txt = await download();
    assert.match(txt, /Studio 04 \(L4\) — Payment → Other spend/);
    assert.match(txt, /L9 \[Objection\]/);
    assert.match(txt, /FrameDeck/);
    await l("#quotes").uncheck();
    assert.doesNotMatch(await download(), /FrameDeck/);
    await l("#quotes").check();
    if (engine === chromium) {
      await l("#log").evaluate((e) => (e.open = true));
      await page.pdf({
        path: ".local/screens/decision.pdf",
        format: "A4",
        margin: { top: "14mm", left: "14mm", right: "14mm", bottom: "14mm" },
      });
    }
    await l("#report [data-close]").click();
    await l("#choice").selectOption({ label: "Proceed with launch" });
    assert.ok(await l("#rationale").isVisible());
    assert.ok(await l("#save").isDisabled());
    await l("#rationale").fill("   ");
    assert.ok(await l("#save").isDisabled());
    await l("#rationale").fill(
      "A reversible launch for <two> design partners.",
    );
    assert.ok(await l("#save").isEnabled());
    await audit("launch against target");
    await l("#save").click();
    assert.equal(await l("#printed two").count(), 0);
    assert.match(await l("#printed").innerText(), /for <two> design partners/);
    assert.match(await download(), /Why launch below target — A reversible/);
    await l("#report [data-close]").click();
    await l("#choice").selectOption({ label: "Test with a paid pilot" });
    assert.ok(await l("#rationale").isHidden());
    assert.ok(await l("#save").isEnabled());
    await l('[data-action="all"]').click();
    assert.equal(await l("article").count(), 12);
    await l("article select").first().selectOption("2");
    assert.match(await l("#feedback").innerText(), /Interest/);
    assert.ok(await l("#save").isDisabled());
    assert.ok(await l("#rechecked").isVisible());
    await l("#rechecked").check();
    assert.ok(await l("#save").isEnabled());
    await l("#save").click();
    assert.doesNotMatch(await download(), /A reversible/);
    await l("#report [data-close]").click();
    await l("#filter").selectOption("changes");
    assert.equal(await l("article").count(), 2);
    await l("#feedback button").click();
    assert.ok(await l("#save").isDisabled());
    assert.equal(await l("#rechecked").isChecked(), false);
    await l("#create").click();
    await l("#question").fill("Will teams pay $49/mo?");
    await l("#target").fill("1");
    await l("#notes").fill("missing speaker");
    await l("#run").click();
    assert.match(await l("#error").innerText(), /line 1/);
    await l("#file").setInputFiles({
      name: "sample.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        'speaker,quote\nA,"We paid $80 per year, last year."\nB,"<img src=x>"',
      ),
    });
    await page.waitForFunction(() =>
      document.getElementById("notes").value.startsWith("A:"),
    );
    await l("#run").click();
    assert.match(await l(".warning").first().innerText(), /amount/);
    assert.equal(await l("#printed").innerText(), "");
    assert.equal(await l(".context").count(), 0);
    assert.equal(await l("#rationale").inputValue(), "");
    assert.ok(await l("#rechecked").isHidden());
    await l("#filter").selectOption("all");
    assert.equal(await l("article img").count(), 0);
    assert.equal(await l("article").count(), 2);
    await l("#create").click();
    await l("#question").fill("Will customers pay €49/mo?");
    await l("#target").fill("1");
    await l("#notes").fill(
      "A: We paid €49,99 for the monthly plan.\nB: We're very small.\na: The bank refunded us.",
    );
    await l("#run").click();
    assert.equal(await l("article").count(), 1);
    assert.match(await l(".risk").innerText(), /Check payment status/);
    assert.match(await l(".warning").first().innerText(), /amount/);
    assert.equal(await l("article select").inputValue(), "3");
    assert.ok(await l("#choice").isDisabled());
    await l('[data-action="confirm"]').click();
    assert.match(await l(".score").innerText(), /0\s*\/\s*1/);
    assert.match(await l(".questions").innerText(), /ultimately retained/);
    await l("#create").click();
    await l("#question").fill("<svg onload=alert(1)>");
    await l("#target").fill("2");
    await l("#notes").fill("P: I like this.");
    await l("#run").click();
    assert.equal(await l("#heading svg").count(), 0);
    assert.match(await l("#scorebox").innerText(), /exceeds/);
    assert.ok(await l("#choice").isEnabled());
    assert.deepEqual(issues, []);
    console.log(
      engine.name(),
      "review, export, responsive screens, import and text rendering passed",
    );
  } finally {
    await b.close();
  }
}
(async () => {
  for (const engine of process.env.ALL
    ? [chromium, firefox, webkit]
    : [chromium])
    await exercise(engine);
})();
