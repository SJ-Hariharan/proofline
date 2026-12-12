/* A learned classifier proposes a label. A separate audit pass checks risky claims.
   A payment is only credited after a reader explicitly confirms its relevance. */
(function (root) {
  "use strict";
  const node = typeof module !== "undefined";
  const { features, normalize, softmax } = node
    ? require("./features")
    : root.ProofFeatures;
  const model = node ? require("./weights") : root.ProofWeights;
  const weights = new Map(model.entries);
  const labels = ["Payment", "Objection", "Interest", "Unclear", "Other spend"];
  const PAY = 0,
    NO = 1,
    YES = 2,
    UNKNOWN = 3,
    OTHER = 4;

  function classify(text) {
    const scores = model.bias.slice();
    const matches = [];
    for (const [key, x] of features(text)) {
      const row = weights.get(key);
      if (!row) continue;
      for (let j = 0; j < 4; j++) scores[j] += row[j] * x;
      if (!key.startsWith("#")) matches.push({ key, row, x });
    }
    const probs = softmax(scores.map((s) => s / model.scale));
    const order = [0, 1, 2, 3].sort((a, b) => probs[b] - probs[a]);
    const [best, second] = order;
    // Show the strongest positive terms relative to the runner-up, without
    // presenting uncalibrated class scores as probabilities of buying.
    const cues = matches
      .map(({ key, row, x }) => ({
        key,
        lift: ((row[best] - row[second]) * x) / model.scale,
      }))
      .filter((m) => m.lift > 0.13)
      .sort((a, b) => b.lift - a.lift)
      .map((m) => m.key)
      .slice(0, 3);
    return {
      best,
      cues,
      weak:
        probs[best] < 0.48 ||
        probs[best] - probs[second] < 0.15 ||
        !cues.length,
    };
  }

  // Preserve cents in both 1,234.50 and 1.234,50. Ambiguous formatting
  // should produce a review warning instead of silently dropping digits.
  function numericAmount(raw) {
    if (/^\d+$/.test(raw)) return Number(raw);
    if (
      /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(raw) ||
      /^\d{1,2}(?:,\d{2})+,\d{3}(?:\.\d{1,2})?$/.test(raw)
    )
      return Number(raw.replaceAll(",", ""));
    if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw))
      return Number(raw.replaceAll(".", "").replace(",", "."));
    if (/^\d+[.,]\d{1,2}$/.test(raw)) return Number(raw.replace(",", "."));
    return NaN;
  }
  function prices(text) {
    const units = {
      usd: "$",
      eur: "€",
      gbp: "£",
      inr: "₹",
      rs: "₹",
      "rs.": "₹",
    };
    const results = [];
    for (const m of normalize(text).matchAll(
      /([$€£₹]|\b(?:usd|eur|gbp|inr|rs\.?))\s*(\d+(?:[.,]\d+)*)|\b(\d+(?:[.,]\d+)*)\s*(usd|eur|gbp|inr|[$€£₹])(?=\W|$)/g,
    )) {
      const unit = m[1] || m[4];
      results.push({
        currency: units[unit] || unit,
        amount: numericAmount(m[2] || m[3]),
      });
    }
    return results;
  }
  function billing(t) {
    if (/\b(annually|annual|yearly|per year|a year)\b|\/\s*(yr|year)\b/.test(t))
      return "year";
    if (/\b(monthly|per month|a month)\b|\/\s*(mo|month)\b/.test(t))
      return "month";
    return "";
  }
  function priceWarning(text, question) {
    const targets = prices(question),
      amounts = prices(text);
    if ([...targets, ...amounts].some((x) => !Number.isFinite(x.amount)))
      return "Check the currency format and amount against the original source.";
    if (targets.length > 1)
      return "Your question has several prices. Check which one applies.";
    if (
      targets.length === 1 &&
      amounts.length &&
      amounts.some(
        (x) =>
          x.amount !== targets[0].amount || x.currency !== targets[0].currency,
      )
    )
      return "The quoted amount or currency differs from your question.";
    const q = billing(normalize(question)),
      a = billing(normalize(text));
    if (q && a && q !== a)
      return "The billing period differs from your question.";
    if (!amounts.length && targets.length === 1)
      return "The quote does not specify a currency amount.";
    return "";
  }

  const barrier =
    /\b(no budget|zero budget|too (expensive|costly|pricey|steep)|too high|can't afford|cannot afford|can't justify|couldn't justify|won't (pay|buy|switch|subscribe|renew)|(?:don't|didn't|do not) (?:like|love|want|need)|will not (pay|buy|switch)|wouldn't (pay|buy|spend)|never (pay|buy)|not interested|out of (our|my) budget|overpriced|not worth|no thanks|hard no|deal breaker|costs? too much|out of the question)\b/;
  const enthusiasm =
    /\b(love (this|it|the|your)|looks (great|amazing|promising)|sounds (great|good)|really like|interested in|i'm interested|we're interested|would (pay|buy|use)|i'd (pay|buy)|happy to pay|sign me up|like this)\b/;
  const transaction =
    /\b(paid|prepaid|bought|purchased|wired|transferred|debited|charged|settled|deposit|purchase order|payment|money back|refund\w*|chargeback|did pay|instalments?|installments?|transaction|bank transfer|direct debit|card charge|remitted)\b/;
  const accountMovement =
    /\b(?:took|withdrew|deducted|collected|debited)\b.{1,45}\bfrom (?:my|our) (?:bank )?(?:card|account)\b|\b(?:money|funds) (?:left|came out of) (?:my|our) (?:bank )?account\b/;
  const personal =
    /\b(i|we|our (?:[a-z]+ ){0,2}(?:company|studio|team|agency|business|firm)|my team)(?:'ve)? (?:(?:actually|finally|recently|just|have|had|already|also|successfully|only|still|now) ){0,3}(?:paid|did pay|bought|purchased|prepaid|wired|transferred|settled|(?:made|sent|put down|placed) (?:you )?(?:(?:the|a|our|my|first|initial|full) ){0,3}(?:payment|deposit|installment)|completed the purchase)\b/;
  const processed =
    /\b((?:deposit|payment|transaction|instal+ment|bank transfer|direct debit) (?:has |was |is )?(?:cleared|went through|successful|processed)|(?:my|our) (?:(?:credit|debit|corporate|business|company) ){0,2}card (?:was |got |has been )?charged|charged (?:my|our) card|debited from (?:my|our) account)\b/;
  const nonSale =
    /\b(?:paid (?:\w+ ){0,3}(?:attention|tribute|respect|respects|a visit|lip service)|(?:sandbox|dummy|simulated|mock|test|demo) (?:payment|transaction|charge|purchase|order|environment|mode)|in (?:the )?sandbox|play money|monopoly money|fake (?:money|card)|trial credits?|promotional credits?)\b/;
  const negated =
    /\b(no|not|never|nothing|zero|none|free of charge|unpaid|haven't|hasn't|hadn't|didn't|don't|wasn't|couldn't|can't|cannot|won't|wouldn't|did not|has not|yet to)\b/;
  const conditional =
    /\b(if|would|could|should|might|maybe|wish|wished|imagine|imagined|suppose|supposed|thought|unsure|uncertain|hypothetically|assuming|whether|wonder|unless|pretend)\b|\?/;
  const reversal =
    /\b(refund\w*|cancel\w*|chargeback|disputed|declin\w*|reject\w*|reversed|bounced|fail\w*|pending|overdue|awaiting|outstanding|on hold|still processing|in progress|money back|didn't go through|did not go through|not cleared|unsuccessful|denied|fraud\w*|unauthori[sz]ed)\b/;
  const outside =
    /\b(competitor\w*|competing|rival|(?:another|other|previous|different|old) (?:tool|service|app|solution|team|company|product|vendor|provider|platform)|instead of|someone else)\b/;
  function predict(text, question = "") {
    const ml = classify(text);
    const t = normalize(text);
    const indirect =
      /\b(said|says|thinks|told me|claims?|asked|asking|quoted|reads?) (?:that )?(we|i) (?:paid|bought|purchased)\b/.test(
        t,
      );
    const negative = barrier.test(t);
    const positive =
      enthusiasm.test(t) &&
      !/\b(not interested|never would|don't (like|love)|do not (like|love)|would not pay)\b/.test(
        t,
      );
    const completed = personal.test(t) || processed.test(t);
    const paymentLanguage =
      transaction.test(t) || accountMovement.test(t) || completed;
    const disputed =
      reversal.test(t) ||
      /\b(?:never paid|haven't paid|didn't pay|did not pay|no payment)\b/.test(
        t,
      );
    const mixed = negative && (positive || completed);
    const uncertain =
      paymentLanguage &&
      (indirect ||
        nonSale.test(t) ||
        negated.test(t) ||
        conditional.test(t) ||
        reversal.test(t) ||
        outside.test(t) ||
        prices(t).some((x) => x.amount === 0) ||
        /\bpaid (?:0\b(?![.,]\d*[1-9])|for free|by|leave|time off|in exposure|in time off|attention|less than|more than)\b/.test(
          t,
        ));
    let k = ml.weak ? UNKNOWN : ml.best;
    let why = ml.weak
      ? "Weak or unfamiliar wording"
      : ml.cues.length
        ? "Model cues · " + ml.cues.join(", ")
        : "No clear signal";
    let warning = "";
    if (
      /\b(wouldn't mind paying|would not mind paying)\b/.test(t) &&
      !completed
    ) {
      k = YES;
      why = "Conditional interest";
    } else if (negative) {
      k = NO;
      why = "Explicit objection";
    } else if (uncertain) {
      k = UNKNOWN;
      why = nonSale.test(t)
        ? "Possible test or non-monetary use"
        : reversal.test(t)
          ? "Payment may be pending or reversed"
          : outside.test(t)
            ? "Possible outside purchase"
            : conditional.test(t)
              ? "Conditional or unverified payment"
              : "Negated, zero or ambiguous payment";
    } else if (completed) {
      k = PAY;
      why = "Reported transaction";
      warning = priceWarning(t, question);
    } else if (positive && (k === UNKNOWN || k === PAY)) {
      k = YES;
      why = "Expression of interest";
    } else if (k === PAY) {
      k = UNKNOWN;
      why = "No clear completed transaction";
    }
    // Keep uncertain transactional statements visible to the reviewer even when
    // the statistical label is weak. A model suggestion cannot clear the gate.
    return {
      k,
      why,
      warning,
      mixed,
      disputed,
      review: paymentLanguage || mixed,
      ml,
    };
  }
  function analyze(raw, question = "") {
    const people = new Map();
    let count = 0;
    if (raw.length > 300000)
      throw Error("Use at most 300,000 characters per analysis.");
    raw.split(/\r\n?|\n/).forEach((line, i) => {
      if (!line.trim()) return;
      if (++count > 1000)
        throw Error("Split your notes into batches of up to 1,000 quotes.");
      const at = line.indexOf(":");
      const name = line.slice(0, at).trim(),
        quote = line.slice(at + 1).trim();
      if (at < 1 || !name || !quote)
        throw Error(
          "Check line " + (i + 1) + ". Use a speaker ID, a colon and a quote.",
        );
      if (name.length > 80 || quote.length > 3000)
        throw Error(
          "Shorten line " +
            (i + 1) +
            " to 80 characters for the ID and 3,000 for the quote.",
        );
      const key = normalize(name);
      if (!people.has(key)) people.set(key, { name, lines: [] });
      people
        .get(key)
        .lines.push({ n: i + 1, quote, ...predict(quote, question) });
    });
    if (!people.size) throw Error("Add at least one quote.");
    return [...people.values()]
      .map((p) => {
        const has = (x) => p.lines.some((l) => l.k === x);
        const contradictory =
          p.lines.some((l) => l.mixed) || (has(NO) && (has(PAY) || has(YES)));
        const paymentConflict = has(PAY) && p.lines.some((l) => l.disputed);
        const mixed = contradictory || paymentConflict;
        const initial = paymentConflict
          ? UNKNOWN
          : contradictory
            ? NO
            : [PAY, NO, YES, UNKNOWN].find(has);
        const priority = mixed || p.lines.some((l) => l.review);
        return {
          ...p,
          mixed,
          paymentConflict,
          initial,
          k: initial,
          priority,
          checked: false,
        };
      })
      .sort(
        (a, b) =>
          Number(b.mixed) - Number(a.mixed) ||
          Number(b.priority) - Number(a.priority) ||
          a.k - b.k,
      );
  }
  const api = {
    analyze,
    predict,
    classify,
    labels,
    prices,
    PAY,
    NO,
    YES,
    UNKNOWN,
    OTHER,
  };
  if (node) module.exports = api;
  else root.ProofModel = api;
})(globalThis);
