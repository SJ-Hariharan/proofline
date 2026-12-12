"use strict";
(() => {
  const { labels, analyze, PAY } = ProofModel;
  const el = (id) => document.getElementById(id);
  const batches = {
    C: {
      raw: `C01: We would pay for automatic reminders if they worked with our calendar.
C02: We paid $29 last Friday for your monthly reminder plan.
C03: I really like this idea.
C04: We have no budget this quarter.
C05: We paid $29 per month for BellDesk.
C06: Can I try a demo with our office manager?
C07: We do this manually.
C08: We would consider paying for this.
C03: We won't pay $29 for it, though.
C09: This is too expensive for a two-person practice.
C10: Please send me a quote for the next quarter.
C11: We have a team meeting on Fridays.
C12: That sounds great.
C01: I would use it every week.`,
      key: [2, 0, 1, 1, 4, 2, 3, 2, 1, 2, 3, 2],
      conflict: "C03",
    },
    D: {
      raw: `D01: Our team works remotely.
D02: I'd like a trial of this.
D03: The price is too high.
D04: We paid $29 for PingBase last week.
D05: That sounds great.
D06: We use email for appointments.
D07: Please send me a quote.
D08: I love this idea.
D09: We paid $29 yesterday for your first month of reminders.
D10: We cannot afford this right now.
D11: We would pay for this feature.
D07: Can we try a demo?
D12: I like the concept.
D08: We won't buy this at $29.`,
      key: [3, 2, 1, 4, 2, 3, 2, 1, 0, 1, 2, 2],
      conflict: "D08",
    },
  };
  const sequences = [
    ["MC", "AD"],
    ["AD", "MC"],
    ["MD", "AC"],
    ["AC", "MD"],
  ];
  const results = [];
  // This local comparison counts final differences from the starting form.
  // It records neither keystrokes nor the path taken to reach a decision.
  const changes = {};
  let seq, start, rows, assisted, batch;
  el("sequence").selectedIndex = Math.floor(Math.random() * 4);
  function enter() {
    start = performance.now();
    const [mode, b] = sequences[seq][results.length];
    assisted = mode === "A";
    batch = b;
    const raw = batches[b].raw;
    if (assisted) {
      rows = analyze(raw, "Will customers pay $29/mo?").sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    } else {
      // Manual participants get only the deterministic grouping convenience.
      const ids = new Map();
      raw.split("\n").forEach((line, i) => {
        const [name, quote] = line.split(": ");
        if (!ids.has(name))
          ids.set(name, {
            name,
            lines: [],
            k: -1,
            priority: false,
            mixed: false,
          });
        ids.get(name).lines.push({ quote, n: i + 1 });
      });
      rows = [...ids.values()];
    }
    el("intro").hidden = el("intermission").hidden = true;
    el("game").hidden = false;
    el("round").textContent =
      "Round " +
      (results.length + 1) +
      " · " +
      (assisted ? "Assisted" : "Manual");
    el("instructions").textContent = assisted
      ? "Correct any wrong labels or flags. Tick Reviewed for each flagged row after checking its quotes."
      : "Choose a label for every customer. Tick Conflict where appropriate.";
    el("stage").innerHTML = rows
      .map(
        (p) => `<div class="line" data-id="${p.name}">
 <div><b>${p.name}</b>${p.lines.map((l) => "<p>" + l.quote + "</p>").join("")}</div>
 <select aria-label="Label for ${p.name}"><option value="">Choose…</option>
 ${labels.map((label, k) => '<option value="' + k + '" ' + (p.k === k ? "selected" : "") + ">" + label + "</option>").join("")}</select>
 <label><input aria-label="Conflict for ${p.name}" class="conflict" type="checkbox" ${p.mixed ? "checked" : ""}>Conflict</label>
 ${p.priority ? '<label><input class="check" aria-label="Reviewed ' + p.name + '" type="checkbox">Reviewed</label>' : ""}</div>`,
      )
      .join("");
    el("decisionTrial").value =
      el("reversal").value =
      el("warning").textContent =
        "";
    el("progress").textContent = rows.length + " customers";
    el("round").focus();
    window.scrollTo(0, 0);
  }
  function finish() {
    const entries = [...document.querySelectorAll(".line")];
    const incomplete = entries.find(
      (row) =>
        !row.querySelector("select").value ||
        row.querySelector(".check:not(:checked)"),
    );
    if (
      incomplete ||
      !el("decisionTrial").value ||
      !el("reversal").value.trim()
    ) {
      el("warning").textContent = incomplete
        ? "Choose a label and finish any required review for " +
          incomplete.dataset.id +
          "."
        : "Record a decision and a reversal condition.";
      if (incomplete) incomplete.scrollIntoView({ block: "center" });
      return;
    }
    const elapsed = Math.round(performance.now() - start);
    const chosen = entries.map((row) =>
      Number(row.querySelector("select").value),
    );
    const conflicts = entries
      .filter((r) => r.querySelector(".conflict").checked)
      .map((r) => r.dataset.id);
    changes[assisted ? "Assisted" : "Manual"] = rows.reduce(
      (n, row, i) =>
        n +
        Number(chosen[i] !== row.k) +
        Number(conflicts.includes(row.name) !== row.mixed) +
        Number(!!entries[i].querySelector(".check:checked")),
      0,
    );
    const { key, conflict } = batches[batch];
    const correct = chosen.filter((k, i) => k === key[i]).length;
    const wrongPayments = chosen.filter(
      (k, i) => k !== key[i] && (k === PAY || key[i] === PAY),
    ).length;
    results.push({
      batch,
      mode: assisted ? "Assisted" : "Manual",
      milliseconds: elapsed,
      correct,
      wrongPayments,
      conflictCorrect: conflicts.length === 1 && conflicts[0] === conflict,
    });
    el("game").hidden = true;
    window.scrollTo(0, 0);
    if (results.length === 1) {
      el("intermission").hidden = false;
      el("continue").focus();
      return;
    }
    el("out").hidden = false;
    const m = results.find((r) => r.mode === "Manual"),
      a = results.find((r) => r.mode === "Assisted");
    const diff = m.milliseconds - a.milliseconds;
    const pct = Math.abs((100 * diff) / Math.max(1, m.milliseconds)).toFixed(1);
    const perfect = results.every((r) => r.correct === 12 && r.conflictCorrect);
    const tradeoff =
      a.wrongPayments > m.wrongPayments ||
      (m.conflictCorrect && !a.conflictCorrect) ||
      a.correct < m.correct;
    const verdict = perfect
      ? "Both rounds matched the answer key, including payments and contradictions."
      : tradeoff
        ? "The assisted review made more errors on at least one measure. Check what went wrong before drawing conclusions about speed."
        : "At least one result missed evidence. Compare the errors before interpreting the timing.";
    el("results").innerHTML =
      "<h2>" +
      Math.abs(diff / 1000).toFixed(1) +
      " s " +
      (diff >= 0 ? "saved" : "longer") +
      " with assistance (" +
      pct +
      "%)</h2><p><b>" +
      verdict +
      "</b></p>" +
      "<table><thead><tr><th>Round</th><th>Time</th><th>Labels right</th><th>Payment errors</th><th>Conflict right</th></tr></thead><tbody>" +
      results
        .map(
          (r) =>
            "<tr><th>" +
            r.mode +
            " " +
            r.batch +
            "</th><td>" +
            (r.milliseconds / 1000).toFixed(1) +
            " s</td><td>" +
            r.correct +
            "/12</td><td>" +
            r.wrongPayments +
            "</td><td>" +
            (r.conflictCorrect ? "Yes" : "No") +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table>" +
      "<p><b>Fields changed</b> · " +
      changes.Manual +
      " manual and " +
      changes.Assisted +
      " assisted. This counts labels, conflict flags and review boxes that differ from their initial state. Reading, repeated edits and the written decision are excluded.</p>" +
      "<p>Only C02 and D09 paid us. C05 and D04 paid other vendors. C03 and D08 expressed interest and rejected the offer.</p>";
  }
  el("begin").onclick = () => {
    seq = Number(el("sequence").value);
    enter();
  };
  el("continue").onclick = enter;
  el("finish").onclick = finish;
  el("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { study: "proofline-1", order: seq + 1, results },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download = "proofline-study.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
})();
