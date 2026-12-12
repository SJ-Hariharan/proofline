// A recorded walkthrough of the working app with timed captions and an on-screen pointer.
// Set QUICK=1 for layout checks. See media/README.md for optional narration generation.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const script = require("./media/narration.json");
const quick = !!process.env.QUICK;
const dir = ".local/demo";
fs.mkdirSync(dir, { recursive: true });
const timing = [];
function duration(f) {
  return +execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f],
    { encoding: "utf-8" },
  ).trim();
}
const lengths = script.map((s, i) =>
  duration(".local/narration/voice-" + i + ".wav"),
);
const viewport = { width: 1600, height: 900 };
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport,
      offline: true,
      ...(quick ? {} : { recordVideo: { dir, size: viewport } }),
    });
    page.setDefaultTimeout(5000);
    const origin = performance.now();
    await page.goto(pathToFileURL(path.resolve("tools/stage.html")).href);
    const f = page.frameLocator("iframe");
    const at = (sel) => f.locator(sel).first();
    const wait = (ms) => page.waitForTimeout(quick ? Math.min(ms, 40) : ms);
    async function point(sel, mode = "point") {
      const e = at(sel);
      await e.scrollIntoViewIfNeeded();
      const rect = await e.boundingBox();
      assert.ok(
        rect && rect.y > -10 && rect.y + rect.height < 823,
        sel + " outside view " + JSON.stringify(rect),
      );
      await page.evaluate(
        ({ rect: r, mode }) => {
          const cursor = document.querySelector("#mouse");
          const h = document.querySelector("#focus");
          const go = mode === "click" || mode === "point";
          Object.assign(cursor.style, {
            left: r.x + r.width * 0.76 + "px",
            top: r.y + r.height * 0.63 + "px",
            opacity: go ? 1 : 0,
          });
          Object.assign(h.style, {
            left: r.x - 6 + "px",
            top: r.y - 6 + "px",
            width: r.width + 12 + "px",
            height: r.height + 12 + "px",
            opacity: mode === "highlight" ? 1 : 0,
          });
        },
        { rect, mode },
      );
      if (mode === "click") {
        await wait(475);
        await e.click();
        await wait(100);
      }
    }
    const click = (sel) => point(sel, "click");
    const light = (sel) => point(sel, "highlight");
    const clear = () =>
      page.evaluate(() => {
        document.querySelector("#mouse").style.opacity = 0;
        document.querySelector("#focus").style.opacity = 0;
      });
    const scroll = async (y) => {
      await at("body").evaluate(
        (_, y) => window.scrollTo({ top: y, behavior: "instant" }),
        y,
      );
      await wait(120);
    };
    const slate = (text) =>
      page.evaluate((t) => {
        const s = document.getElementById("slate");
        s.hidden = !t;
        if (t) s.innerHTML = t;
      }, text);
    const scene = {
      title: async () => {},
      context: async () => {
        await slate("");
        await wait(1000);
        await light(".overview");
      },
      new: async () => {
        await click("#create");
        await clear();
        await wait(900);
        await light("#notes-row");
      },
      load: async () => {
        await click("#load");
        await clear();
        await wait(1200);
        await light("#notes");
      },
      target: async () => {
        await light(".inputgrid");
        await wait(2800);
        await clear();
        await point("#run");
      },
      run: async () => {
        await click("#run");
        await clear();
        await wait(1200);
        await light("#scorebox");
        await wait(2600);
        await clear();
      },
      explain: async () => {
        await scroll(220);
        await click("article details summary");
        await clear();
        await wait(270);
        await light("article details[open]");
      },
      conflict: async () => {
        await clear();
        await at("article details summary").click();
        await light("article");
        await wait(4900);
        await click("[data-action=confirm]");
        await clear();
      },
      first: async () => {
        await light("article");
        await wait(2200);
        await click("[data-action=confirm]");
        await clear();
      },
      second: async () => {
        await light("article blockquote");
        await wait(2900);
        await clear();
        await point("[data-action=other]");
      },
      other: async () => {
        await click("[data-action=other]");
        await clear();
        await scroll(234);
        await wait(800);
        await light("#scorebox");
        await wait(2000);
        await clear();
      },
      questions: async () => {
        await light(".questions div");
      },
      scan: async () => {
        await click("[data-action=all]");
        await clear();
        await wait(650);
        await scroll(670);
        await wait(1100);
        await scroll(1320);
        await wait(1000);
        await scroll(240);
        await at("#filter").selectOption("pending");
      },
      exception: async () => {
        await point("#choice");
        await wait(500);
        await at("#choice").selectOption({ label: "Proceed with launch" });
        await clear();
        await wait(650);
        assert.ok(await at("#save").isDisabled());
        await light("#rationale-field");
      },
      move: async () => {
        await point("#choice");
        await wait(350);
        await at("#choice").selectOption({ index: 1 });
        await clear();
        await wait(1700);
        await light("#reason");
      },
      reason: async () => {
        await clear();
        await at("#reason").pressSequentially(
          "If fewer than 3 of the next 10 studios pay $49, revisit the price.",
          { delay: quick ? 0 : 44 },
        );
        await point("#save");
      },
      report: async () => {
        await click("#save");
        await clear();
        await wait(1300);
        await light("#printed .outcome");
        await wait(1800);
        await clear();
      },
      save: async () => {
        await click("#quotes");
        const d = page.waitForEvent("download");
        await wait(850);
        await click("#download");
        await clear();
        const txt = fs.readFileSync(await (await d).path(), "utf8");
        assert.match(txt, /Payment → Other spend/);
        assert.doesNotMatch(txt, /FrameDeck/);
      },
      effort: async () => {
        await slate(`<div class="compare">
          <small>01 &nbsp; / &nbsp; MEASURED IN BROWSER TESTS</small>
          <h1>How many fields changed?</h1>
          <div class="columns">
            <div>Manual<strong>13</strong><p>12 labels + 1 conflict flag</p></div>
            <div>Assisted<strong>4</strong><p>1 correction + 3 review checks</p></div>
          </div>
          <small>Two synthetic batches · Same correct labels · Reading and decision excluded</small>
        </div>`);
      },
      estimate: async () => {
        await slate(`<div class="compare">
          <small>02 &nbsp; / &nbsp; ESTIMATED TIME FOR 14 PREPARED QUOTES</small>
          <h1>How long to a written decision?</h1>
          <div class="columns">
            <div>Manual<strong>5:35</strong><p>Group, check and cite by hand</p></div>
            <div>Assisted<strong>2:50</strong><p>Import, verify and export</p></div>
          </div>
          <small>Both allow 60 seconds for priority checks and 45 seconds for the decision.</small>
        </div>`);
      },
      study: async () => {
        await page.locator("iframe").evaluate((e) => (e.src = "../trial.html"));
        await at("#sequence").selectOption("0");
        await wait(350);
        await scroll(0);
        await clear();
        await slate("");
      },
      manual: async () => {
        await click("#begin");
        await clear();
        await wait(700);
        await scroll(185);
      },
      outro: async () => {
        await clear();
        await slate(
          '<div class="end"><small>PROOFLINE &nbsp; / &nbsp; HETIC 2026</small>14 quotes. 12 studios.<br><em>One payment that counts.</em><small class="link">sj-hariharan.github.io/proofline/</small></div>',
        );
      },
    };
    for (const [i, s] of script.entries()) {
      const t = performance.now();
      timing.push({
        scene: s.scene,
        offset: (t - origin) / 1000,
        duration: lengths[i],
      });
      await page.evaluate(
        ({ line, progress }) => {
          document.getElementById("caption").textContent = line;
          document.getElementById("progress").style.width = progress + "%";
        },
        { line: s.line, progress: ((i + 1) * 100) / script.length },
      );
      await scene[s.scene]();
      if (quick) await page.screenshot({ path: dir + "/" + s.scene + ".png" });
      const ms = lengths[i] * 1000 + 950 - (performance.now() - t);
      if (ms > 0) await wait(ms);
      console.log("Recorded", s.scene);
    }
    const end = (performance.now() - origin) / 1000;
    await page.close();
    if (!quick) {
      const video = await page.video().path();
      fs.writeFileSync(
        dir + "/timeline.json",
        JSON.stringify({ video, timing, end }, null, 2),
      );
      console.log("Finished in", end, "seconds");
    }
  } finally {
    await browser.close();
  }
})();
