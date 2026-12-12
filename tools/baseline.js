// Open training corpus. Each pipe separates one synthetic training example.
const corpus = [
  "we paid the invoice|i paid yesterday|we just bought a license|our team purchased seats|i sent the deposit|i transferred the money|we signed the purchase order|we signed a paid pilot|i prepaid for a year|we already paid for our subscription|the deposit cleared|payment went through|we upgraded to the paid plan|i put down a deposit|we renewed the contract|i wired the first payment",
  "we won't buy this|i would never pay for it|it is too expensive|we have no budget|we cannot afford it|we wouldn't pay that much|my boss rejected the purchase|we cancelled our subscription|the price is too high|i can't justify the cost|we will stick with the free version|we decided against buying|we won't switch|i am not interested|we have zero budget|no way we pay for that",
  "i would pay for that|i might buy it|i love this idea|i would use it every week|we are interested|that sounds great|please send me a quote|can i try a demo|sign me up for the waitlist|i like it|this looks amazing|we could buy it next year|i would consider paying|keep me posted|i'd pay for it if it worked|i plan to subscribe",
  "we spend hours on this|we use spreadsheets|our team works remotely|we have five designers|i manage operations|it takes a long time|we spoke yesterday|we have an existing tool|we lose invoices|my colleague handles it|i do this manually|we have a meeting|we need more information|we use email for approvals|i have a question|clients request changes",
];
const labels = ["Paid action", "Objection", "Interest", "Unclear"];
function features(s) {
  const words =
    s
      .toLowerCase()
      .replaceAll("’", "'")
      .match(/[a-z]+(?:'[a-z]+)?/g) || [];
  return [
    ...new Set([...words, ...words.slice(1).map((w, i) => words[i] + " " + w)]),
  ];
}
const vocab = new Set();
const counts = corpus.map((group) => {
  const c = new Map();
  for (const phrase of group.split("|"))
    for (const f of features(phrase)) {
      vocab.add(f);
      c.set(f, (c.get(f) || 0) + 1);
    }
  return c;
});
function predict(s) {
  const fs = features(s).filter((f) => vocab.has(f));
  // Bernoulli naive Bayes with Laplace smoothing and equal priors
  const scores = counts.map((c) => {
    let score = 0;
    for (const f of vocab) {
      const p = ((c.get(f) || 0) + 1) / 18;
      score += Math.log(fs.includes(f) ? p : 1 - p);
    }
    return score;
  });
  const order = [0, 1, 2, 3].sort((a, b) => scores[b] - scores[a]);
  const top = order[0],
    margin = scores[top] - scores[order[1]];
  const cues = fs.filter(
    (f) => counts[top].get(f) && counts.every((c, i) => i === top || !c.has(f)),
  );
  const t = s.toLowerCase().replaceAll("’", "'");
  const block =
    /\b(no budget|zero budget|too expensive|too high|can't afford|cannot afford|won't (pay|buy|switch)|wouldn't (pay|buy)|never (pay|buy)|not interested|can't justify|rejected the purchase|cancelled our subscription)\b/.test(
      t,
    );
  const paid =
    /\b((we|i|our team|our company) (have |just |already )?(paid|bought|purchased|prepaid|wired|upgraded to the paid|sent (a |the )?deposit|signed (a paid pilot|the purchase order)|put down a deposit)|deposit cleared|payment went through)\b/.test(
      t,
    );
  const risk =
    /\b(not|if|would|might|could|never|refund\w*|competitor|instead|but|another|other|don't|didn't|hadn't|before|previous|old|haven't)\b|\?/.test(
      t,
    );
  const praise = /\b(i love (this|the)|looks amazing|sounds great)\b/.test(t);
  let k = block
    ? 1
    : paid
      ? risk
        ? 3
        : 0
      : praise
        ? 2
        : top === 0 || margin < 0.85 || !cues.length
          ? 3
          : top;
  return {
    k,
    why: block
      ? "Explicit price or purchase barrier"
      : paid
        ? risk
          ? "Payment language needs context"
          : "Reported transaction · verify product and price"
        : praise
          ? "Explicit praise"
          : k === 3
            ? "No clear signal or conflicting language"
            : "Model cues · " + cues.slice(-3).join(", "),
  };
}
module.exports = { predict };
