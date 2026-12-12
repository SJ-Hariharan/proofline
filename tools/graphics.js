const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ offline: true });
    for (const [file, w, h] of [
      ["media/cover", 1500, 1000],
      ["architecture", 1560, 960],
      ["index", 1440, 1040],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      await p.goto(
        pathToFileURL(
          path.resolve(file + (file === "index" ? ".html" : ".svg")),
        ).href,
      );
      await p.screenshot({
        path: file === "index" ? "preview.png" : file + ".png",
      });
    }
    await p.locator('[data-action="confirm"]').first().click();
    await p.locator('[data-action="confirm"]').first().click();
    await p.locator('[data-action="other"]').click();
    await p.locator("#choice").selectOption({ index: 1 });
    await p
      .locator("#reason")
      .fill(
        "If fewer than 3 of the next 10 studios pay $49, revisit the price.",
      );
    await p.locator("#reason").blur();
    await p.screenshot({ path: "media/reviewed.png" });
    await p.locator("#save").click();
    await p.screenshot({ path: "media/brief.png" });
  } finally {
    await b.close();
  }
})();
