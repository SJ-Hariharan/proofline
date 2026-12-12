/* Decisions and exports are pure transformations of the reviewed evidence. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined";
  const { labels, PAY, NO, YES, OTHER, UNKNOWN } = node
    ? require("./model")
    : root.ProofModel;

  const pending = (p) => p.priority && !p.checked;
  const source = (p) => p.lines.map((l) => "L" + l.n).join(", ");
  function inspect(people, target) {
    const tally = labels.map((_, k) => people.filter((p) => p.k === k).length);
    const original = people.filter((p) => p.initial === PAY).length;
    const confirmed = people.filter((p) => p.k === PAY && p.checked).length;
    const open = people.filter(pending).length;
    const required = people.filter((p) => p.priority).length;
    const gap = target - confirmed;
    const corrected = people.filter((p) => p.k !== p.initial);
    const total = people.reduce((n, p) => n + p.lines.length, 0);
    const conflicts = people.filter((p) => p.mixed);
    const headline = open
      ? "Check the evidence"
      : gap > 0
        ? gap + " payment" + (gap === 1 ? "" : "s") + " short"
        : "Target reached";
    const sensitivity =
      gap > 0
        ? "You need " +
          gap +
          " more qualifying payment" +
          (gap === 1 ? "" : "s") +
          " to meet your target."
        : "Removing " +
          (1 - gap) +
          " confirmed payment" +
          (gap === 0 ? "" : "s") +
          " would put you below target.";
    return {
      tally,
      original,
      confirmed,
      open,
      required,
      gap,
      corrected,
      total,
      conflicts,
      headline,
      sensitivity,
    };
  }
  function review(person, k) {
    if (!Number.isInteger(k) || k < 0 || k >= labels.length)
      throw Error("Unknown label");
    person.checked = true;
    person.k = k;
  }
  function undo(person) {
    person.checked = false;
    person.k = person.initial;
  }
  function prompts(people) {
    const plans = [];
    const add = (fn, question) => {
      const person = people.find(
        (p) => !plans.some((t) => t.person === p) && fn(p),
      );
      if (person) plans.push({ person, question });
    };
    add(
      (p) => p.k === OTHER,
      "What led you to choose that product, and what happened the last time you considered switching?",
    );
    add(
      (p) => p.paymentConflict,
      "What happened to the original charge, and how much, if anything, was ultimately retained?",
    );
    add(
      (p) => p.mixed,
      "You mentioned both a benefit and a concern. What did you ultimately decide, and why?",
    );
    add(
      (p) => p.k === UNKNOWN && p.priority,
      "What, if anything, did you end up paying? Which product and billing period did it cover?",
    );
    add(
      (p) => p.k === YES,
      "How did you solve this last time, and what did it cost you?",
    );
    add(
      (p) => p.k === NO,
      "What did you choose instead, and who approved the budget?",
    );
    add(
      (p) => p.k === PAY,
      "What made you pay that day, and what might stop you from renewing?",
    );
    add(
      (p) => p.k === UNKNOWN,
      "Walk me through the last time this problem came up. What did you do?",
    );
    return plans.slice(0, 2);
  }
  function needsRationale(s) {
    return (
      s.choice.trim() === "Proceed with launch" &&
      inspect(s.people, s.target).gap > 0
    );
  }
  function decisionReady(s) {
    return !!(
      s.people.length &&
      !s.people.some(pending) &&
      s.choice.trim() &&
      s.reason.trim() &&
      !s.needsRecheck &&
      (!needsRationale(s) || s.rationale?.trim())
    );
  }
  function brief(s, includeQuotes = true) {
    if (!decisionReady(s))
      throw Error("Finish the evidence review and decision first.");
    const { people, question, target, choice, reason } = s;
    const r = inspect(people, target);
    const lines = [
      "PROOFLINE  /  PRICING DECISION",
      question,
      s.example ? "Synthetic example" : "Customer notes",
      new Date().toISOString(),
      "",
      "FOUNDER DECISION",
      choice,
      ...(needsRationale(s)
        ? ["Why launch below target — " + s.rationale.trim()]
        : []),
      "When to reconsider — " + reason.trim(),
      "",
      "EVIDENCE",
      r.original +
        " initial payment signals → " +
        r.confirmed +
        " confirmed against a target of " +
        target,
      r.headline + ". " + r.sensitivity,
      r.total +
        " quotes · " +
        people.length +
        " distinct speakers · " +
        r.conflicts.length +
        " conflicts",
      labels.map((l, k) => l + " " + r.tally[k]).join("  /  "),
      "These are attributed statements in this sample. A human confirmed relevance, not financial records.",
      "",
      "CORRECTIONS",
      ...r.corrected.map(
        (p) =>
          p.name +
          " (" +
          source(p) +
          ") — " +
          labels[p.initial] +
          " → " +
          labels[p.k],
      ),
      ...(r.corrected.length ? [] : ["No label changes."]),
      "",
      "QUESTIONS FOR THE NEXT CALL",
      ...prompts(people).map(
        ({ person, question }) =>
          person.name + " (" + source(person) + ") — " + question,
      ),
      "",
      "SOURCE LOG" + (includeQuotes ? "" : " · QUOTE TEXT OMITTED"),
      ...people.flatMap((p) => [
        "",
        p.name +
          " — " +
          labels[p.k] +
          " · initial " +
          labels[p.initial] +
          (p.paymentConflict
            ? " · disputed payment status"
            : p.mixed
              ? " · conflict"
              : "") +
          (p.checked ? " · reviewed" : " · unreviewed"),
        ...p.lines.map(
          (l) =>
            "L" +
            l.n +
            " [" +
            labels[l.k] +
            "] " +
            (includeQuotes
              ? l.quote + " — " + l.why + (l.warning ? " · " + l.warning : "")
              : ""),
        ),
      ]),
    ];
    return lines.join("\n");
  }
  const api = {
    pending,
    source,
    inspect,
    review,
    undo,
    prompts,
    needsRationale,
    decisionReady,
    brief,
  };
  if (node) module.exports = api;
  else root.ProofReview = api;
})(globalThis);
