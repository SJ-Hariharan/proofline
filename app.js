"use strict";
(() => {
  const { analyze, labels, PAY, NO, YES, UNKNOWN, OTHER } = ProofModel;
  const {
    pending,
    source,
    inspect,
    review,
    undo,
    prompts,
    needsRationale,
    decisionReady,
    brief,
  } = ProofReview;
  const el = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const example =
    "Studio 01: I love this idea. We lose hours chasing client feedback.\nStudio 02: We paid $49 for the first month of your review tool.\nStudio 03: I would pay for that if it worked with Figma.\nStudio 04: We paid $49 for FrameDeck last month.\nStudio 05: We have no budget for new tools.\nStudio 06: Please send me a quote for our design team.\nStudio 07: We use spreadsheets for approvals.\nStudio 08: This looks amazing.\nStudio 01: We won't pay $49 for it. Our clients already use email.\nStudio 09: The price is too high for our team.\nStudio 10: I would use it every week.\nStudio 11: We have five designers.\nStudio 12: Sign me up for the waitlist.\nStudio 03: Can I try a demo?";
  const exampleQ = "Will design studios pay $49/mo for our review tool?";
  const peopleLabel = (n) => n + " speaker" + (n === 1 ? "" : "s");
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  const edit = el("editor"),
    filter = el("filter"),
    cards = el("cards");
  let state,
    limit = 24,
    latestBrief = "",
    undoStack = [];
  function fill(question, target, raw) {
    el("question").value = question;
    el("target").value = target;
    el("notes").value = raw;
    el("error").textContent = "";
  }
  function showEditor(blank) {
    if (blank) fill("", "", "");
    else fill(state.question, state.target, state.raw);
    edit.showModal();
  }
  function run() {
    const question = el("question").value.trim(),
      target = Number(el("target").value),
      raw = el("notes").value;
    try {
      if (!question) throw Error("Add a pricing question.");
      if (!Number.isInteger(target) || target < 1 || target > 1000)
        throw Error("Enter a target of 1 to 1,000 paying customers.");
      const people = analyze(raw, question);
      state = {
        people,
        raw,
        target,
        question,
        example: raw.trim() === example,
        choice: "",
        reason: "",
        rationale: "",
        needsRecheck: false,
      };
    } catch (err) {
      el("error").textContent = err.message;
      return;
    }
    undoStack = [];
    latestBrief = "";
    el("printed").replaceChildren();
    el("heading").textContent = question;
    el("kind").textContent = state.example ? "Synthetic example" : "Your notes";
    el("choice").value = el("reason").value = el("custom").value = "";
    el("rationale").value = "";
    el("recheck").hidden = true;
    el("rechecked").checked = false;
    el("quotes").checked = true;
    edit.close();
    filter.value = state.people.some(pending) ? "pending" : "all";
    limit = 24;
    render();
    window.scrollTo(0, 0);
  }
  function options(person) {
    return labels
      .map(
        (name, k) =>
          '<option value="' +
          k +
          '" ' +
          (k === person.k ? "selected" : "") +
          ">" +
          name +
          "</option>",
      )
      .join("");
  }
  function line(l) {
    const original =
      l.ml.best === l.k
        ? "Model suggestion matches this label."
        : "Model suggested " + labels[l.ml.best] + ".";
    const cues = l.ml.cues.length
      ? " Strongest terms against the next label: " +
        l.ml.cues.map(esc).join(", ") +
        "."
      : " No strong learned terms.";
    const why = l.why.startsWith("Model cues")
      ? "Learned from examples"
      : esc(l.why);
    return `<div class="quote"><span class="ref">L${l.n}</span><div><blockquote>“${esc(l.quote)}”</blockquote>
 <details><summary><b class="c${l.k}">${labels[l.k]}</b> · ${why}</summary>
 <p>${original}${cues} ${l.ml.weak ? "Weak match. " : ""}A speaker correction leaves this source unchanged.</p></details>
 ${l.warning ? '<small class="warning">' + esc(l.warning) + "</small>" : ""}</div></div>`;
  }
  function card(person, index) {
    const title = esc(person.name);
    const label = labels[person.k];
    const open = pending(person);
    const disclosure = person.paymentConflict
      ? "Check payment status"
      : person.mixed
        ? "Conflicting signals"
        : person.initial === PAY
          ? "Verify payment"
          : "Check context";
    const button =
      person.initial === PAY
        ? "Counts for us"
        : person.initial === NO
          ? "Keep objection"
          : "Keep " + label.toLowerCase();
    const wording = person.paymentConflict
      ? "Was the payment retained? Check every line before counting it."
      : person.mixed
        ? "Which statement matters for this offer?"
        : person.initial === PAY
          ? "Did they pay for your offer at this price?"
          : "Is there evidence of a qualifying payment?";
    return `<article data-i="${index}">
 <div class="row cardhead"><div class="speaker"><h3>${title}</h3>
 ${open ? '<span class="risk">' + disclosure + "</span>" : person.checked ? '<span class="done">✓ Reviewed</span>' : ""}</div>
 <select class="c${person.k}" aria-label="Label for ${title}">${options(person)}</select></div>
 ${person.lines.map(line).join("")}
 ${state.example && person.lines.some((l) => l.quote.includes("FrameDeck")) ? '<small class="context"><b>Example context</b> · FrameDeck is a competing product.</small>' : ""}
 ${
   open
     ? `<div class="cardfoot"><span>${wording}</span><div class="actions">
 ${person.initial === PAY ? '<button data-action="other">Other spend</button>' : ""}
 <button class="ok" data-action="confirm">${button} ✓</button></div></div>`
     : person.checked
       ? `<div class="cardfoot"><span>${person.initial !== person.k ? labels[person.initial] + " → " + label : "Confirmed as " + label}</span><button class="flat" data-action="reset">Reset</button></div>`
       : ""
 }</article>`;
  }
  function inView(p) {
    switch (filter.value) {
      case "all":
        return true;
      case "pending":
        return pending(p);
      case "changes":
        return p.k !== p.initial;
      default:
        return p.k === Number(filter.value);
    }
  }
  function recommendations() {
    return (
      '<div class="questions"><h3>Questions for the next call</h3>' +
      prompts(state.people)
        .map(
          ({ person, question }) =>
            "<div><small>" +
            esc(person.name) +
            " · " +
            source(person) +
            "</small><p>" +
            question +
            "</p></div>",
        )
        .join("") +
      "</div>"
    );
  }
  function render() {
    const { people, target } = state;
    const r = inspect(people, target);
    const n = people.length;
    const slots = r.tally
      .map((amount, k) =>
        amount ? '<i class="c' + k + '" style="flex:' + amount + '"></i>' : "",
      )
      .join("");
    const legend = r.tally
      .map((amount, k) => {
        if (!amount && k === OTHER) return "";
        return (
          '<button class="c' +
          k +
          '" data-label="' +
          k +
          '" aria-pressed="' +
          (filter.value === String(k)) +
          '"><strong>' +
          amount +
          "</strong> " +
          (k === PAY
            ? amount !== r.confirmed
              ? plural(amount, "payment signal").split(" ").slice(1).join(" ")
              : amount === 1
                ? "Payment"
                : "Payments"
            : k === NO && amount !== 1
              ? "Objections"
              : labels[k]) +
          "</button>"
        );
      })
      .join("");
    el("summary").innerHTML =
      '<div class="bar" aria-hidden="true">' +
      slots +
      '</div><div class="legend">' +
      legend +
      "</div>";
    el("metrics").innerHTML =
      "<b>" +
      plural(r.total, "quote") +
      "</b><span>→</span><b>" +
      peopleLabel(n) +
      "</b>";
    el("queue").textContent = r.open
      ? r.required - r.open + " of " + r.required + " reviewed"
      : r.required
        ? "✓ All flags reviewed"
        : "No flags";
    el("queue").classList.toggle("clear", !r.open);
    filter.options[1].textContent = r.open
      ? "Needs review (" + r.open + ")"
      : "Summary";
    const prior = undoStack.at(-1);
    el("feedback").innerHTML = prior
      ? `<span>${esc(people[prior.index].name)} · ${labels[people[prior.index].k]}${people[prior.index].checked ? " saved" : " reset"}</span><button class="flat" data-action="undo">Undo ↶</button>`
      : "";
    const visible = people
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => inView(p));
    const results = visible
      .slice(0, limit)
      .map(({ p, i }) => card(p, i))
      .join("");
    const outcome =
      r.original >= target && r.gap > 0
        ? "The original signals met your target. The reviewed evidence falls short."
        : r.original < target && r.gap <= 0
          ? "Your review brought the sample up to target."
          : "Priority review complete";
    const done = `<div class="complete"><h3>${outcome}</h3><p>${r.original} payment signals → ${r.confirmed} confirmed. ${r.corrected.length ? plural(r.corrected.length, "label") + " changed." : ""}</p>
 <button data-action="all">See all ${peopleLabel(n)}</button> <button class="mobile" data-action="choose">Decide →</button></div>`;
    cards.innerHTML =
      results ||
      (filter.value === "pending"
        ? done
        : '<div class="complete"><p>No speakers in this view.</p><button data-action="all">See all speakers</button></div>');
    if (!r.open && filter.value === "pending")
      cards.insertAdjacentHTML("beforeend", recommendations());
    el("more").hidden = visible.length <= limit;
    let sub;
    if (r.open) {
      const provisional = r.tally[PAY];
      sub =
        provisional === target
          ? "You have just enough reported payments. Excluding one would put you below target."
          : plural(r.open, "speaker") +
            " left to check. Only confirmed payments count.";
    } else sub = r.sensitivity;
    const progress = Math.min(100, (r.confirmed / target) * 100);
    const potential = Math.min(100, (r.tally[PAY] / target) * 100) - progress;
    el("scorebox").innerHTML = `
  <div class="row"><div class="eyebrow">Payment target</div><span class="seal">${r.open ? "In review" : r.headline}</span></div>
  <div class="score"><strong>${r.confirmed}</strong><span> / ${target}</span> confirmed</div>
  <div class="track"><i style="width:${progress}%"></i><i class="ghost" style="width:${potential}%"></i></div>
  <p>${sub}</p>
  ${target > n ? "<small>Your target exceeds the number of speakers in this batch.</small>" : ""}`;
    const locked = r.open > 0;
    el("guide").innerHTML = locked
      ? `Check payments and conflicting quotes before you decide. <button class="flat" id="focus-queue">Review ${r.open} remaining →</button>`
      : "You own this decision. Check the other sources before acting.";
    el("choice").disabled =
      el("reason").disabled =
      el("rationale").disabled =
      el("rechecked").disabled =
      el("custom").disabled =
        locked;
    el("decision").classList.toggle("locked", locked);
    updateForm();
  }
  function updateForm() {
    const choice = el("choice").value;
    el("custom").hidden = choice !== "Another action";
    state.choice = el("custom").hidden ? choice : el("custom").value;
    state.reason = el("reason").value;
    const rationaleNeeded = needsRationale(state);
    el("rationale-field").hidden = !rationaleNeeded;
    state.rationale = rationaleNeeded ? el("rationale").value : "";
    state.needsRecheck = !el("recheck").hidden && !el("rechecked").checked;
    el("save").disabled = !decisionReady(state);
    const r = inspect(state.people, state.target);
    el("hint").textContent = r.open
      ? ""
      : rationaleNeeded && !state.rationale.trim()
        ? "Explain why you would launch below the payment target."
        : state.needsRecheck
          ? "Evidence changed. Review the updated count before export."
          : el("save").disabled
            ? "Choose a move and explain when you would reconsider."
            : "Ready to export · " +
              peopleLabel(state.people.length) +
              " included";
  }
  function evidenceChanged() {
    if (state.choice.trim() || state.reason.trim() || state.rationale.trim()) {
      el("recheck").hidden = false;
      el("rechecked").checked = false;
    }
  }
  function setView(view) {
    filter.value = view;
    limit = 24;
    render();
  }
  function record(index, k) {
    const p = state.people[index];
    undoStack.push({ index, k: p.k, checked: p.checked });
    if (k === null) undo(p);
    else review(p, k);
    evidenceChanged();
    render();
    if (!state.people.some(pending) && filter.value === "pending") {
      el("decision-heading").focus({ preventScroll: true });
      if (window.innerWidth <= 860)
        el("checkpoint").scrollIntoView({ block: "start" });
    } else if (filter.value === "pending") {
      const next = cards.querySelector("article select");
      if (next) next.focus({ preventScroll: true });
    }
  }
  cards.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "all") {
      setView("all");
      return;
    }
    if (action === "choose") {
      el("choice").focus();
      return;
    }
    const i = Number(button.closest("article").dataset.i);
    record(
      i,
      action === "reset"
        ? null
        : action === "other"
          ? OTHER
          : state.people[i].k,
    );
  });
  cards.addEventListener("change", (event) => {
    if (event.target.matches("select"))
      record(
        Number(event.target.closest("article").dataset.i),
        Number(event.target.value),
      );
  });
  el("feedback").onclick = (e) => {
    if (!e.target.closest("button") || !undoStack.length) return;
    const prev = undoStack.pop();
    Object.assign(state.people[prev.index], {
      k: prev.k,
      checked: prev.checked,
    });
    evidenceChanged();
    render();
  };
  el("summary").onclick = (e) => {
    const button = e.target.closest("button");
    if (button)
      setView(
        filter.value === button.dataset.label ? "all" : button.dataset.label,
      );
  };

  el("guide").onclick = (e) => {
    if (e.target.closest("button")) {
      setView("pending");
      el("evidence-heading").scrollIntoView({ block: "start" });
    }
  };
  el("more").onclick = () => {
    limit += 24;
    render();
  };
  labels.forEach((l, k) => filter.add(new Option(l, k)));
  filter.onchange = () => setView(filter.value);
  for (const id of ["choice", "custom", "reason", "rationale", "rechecked"])
    el(id).oninput = updateForm;
  el("run").onclick = run;
  el("create").onclick = () => showEditor(true);
  el("sources").onclick = () => showEditor(false);
  el("load").onclick = () => fill(exampleQ, 2, example);
  el("loadfile").onclick = () => el("file").click();
  el("file").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 1000000) throw Error("Use a file under 1 MB.");
      const ext = file.name.split(".").pop().toLowerCase();
      if (!["csv", "txt", "tsv"].includes(ext))
        throw Error("Use a TXT, CSV or TSV file.");
      const converted = readNotes(await file.text(), ext);
      el("notes").value = converted;
      el("error").textContent = "";
    } catch (err) {
      el("error").textContent = err.message;
    }
    event.target.value = "";
  };
  el("how").onclick = () => el("about").showModal();
  document
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  function preview() {
    const r = inspect(state.people, state.target);
    latestBrief = brief(state, el("quotes").checked);
    el("printed").innerHTML = `
 <div class="eyebrow">${state.example ? "Synthetic example" : "Customer notes"} · ${peopleLabel(state.people.length)}</div>
 <h3>${esc(state.question)}</h3>
 <div class="outcome"><b>${r.original} payment signals → ${r.confirmed} confirmed</b><p>Target of ${state.target} · ${r.headline}. ${r.sensitivity}</p></div>
 <h4>Founder decision</h4><b>${esc(state.choice)}</b>
 ${needsRationale(state) ? "<p><b>Why launch below target</b> · " + esc(state.rationale.trim()) + "</p>" : ""}
 <p><b>When to reconsider</b> · ${esc(state.reason)}</p>
 <h4>Changes to the evidence</h4>
 ${r.corrected.map((p) => "<p>" + esc(p.name) + " (" + source(p) + ") · " + labels[p.initial] + " → " + labels[p.k] + "</p>").join("") || "<p>No label changes.</p>"}
 ${recommendations()}
 <details id="log"><summary>Source log · ${r.total} quotes</summary><pre></pre></details>`;
    el("log").querySelector("pre").textContent = latestBrief
      .split("\nSOURCE LOG")
      .at(-1)
      .trim();
    el("notice").textContent = el("quotes").checked
      ? "Includes speaker IDs and original quotes. Keep the file private."
      : "Quotes omitted. The file still includes IDs, your question and your decision.";
  }
  el("save").onclick = () => {
    if (decisionReady(state)) {
      preview();
      el("report").showModal();
      el("report").scrollTop = 0;
    }
  };
  el("quotes").onchange = preview;
  el("print").onclick = () => {
    el("log").open = true;
    window.print();
  };
  el("download").onclick = () => {
    if (!decisionReady(state)) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([latestBrief], { type: "text/plain;charset=utf-8" }),
    );
    a.download = "proofline-decision.txt";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    el("notice").textContent = "Brief generated. Check your downloads.";
  };
  fill(exampleQ, 2, example);
  run();
})();
