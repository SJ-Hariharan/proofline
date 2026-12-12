/* Shared by training and inference. The feature map has no product or customer IDs. */
(function (root) {
  "use strict";
  function normalize(text) {
    return text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }
  function features(text) {
    const words = normalize(text).match(/[a-z]+(?:'[a-z]+)?/g) || [];
    const result = new Map();
    words.forEach((word, index) => {
      result.set(word, 1);
      if (index) result.set(words[index - 1] + " " + word, 1.2);
      // Partial matches help with inflections and small spelling differences.
      if (word.length >= 4) {
        const padded = "^" + word + "$";
        for (let i = 0; i + 4 <= padded.length; i++) {
          result.set("#" + padded.slice(i, i + 4), 0.33);
        }
      }
    });
    return result;
  }
  function softmax(scores) {
    const peak = Math.max(...scores);
    const exps = scores.map((x) => Math.exp(x - peak));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((x) => x / sum);
  }
  const api = { normalize, features, softmax };
  if (typeof module !== "undefined") module.exports = api;
  else root.ProofFeatures = api;
})(globalThis);
