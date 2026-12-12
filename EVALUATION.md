# What we checked

Run `npm run evaluate -- --detail` from the repository root. The evaluator prints confusion matrices and every error. No dependency install, network access or API key is required.

## Synthetic development check

[80 English statements](data/check.txt) contain 20 cases per label. The labels describe what the words imply before a founder checks the offer. A completed payment for a named product is a payment signal, even if a reviewer knows that brand is a competitor. Other spend is a human disposition. A signed but unpaid agreement is insufficient.

| Version | Correct labels out of 80 | Nonpayment examples flagged as paid out of 60 |
| --- | ---: | ---: |
| Original 64-example Naive Bayes prototype with its rules | 50 | 5 |
| New logistic classifier without checks | 63 | 14 |
| New classifier with checks and abstention | 79 | 0 |

The development set is synthetic, authored in the same project and visible during design of the checks. It is separate from the 256 training rows, with normalized exact duplicates checked by code. Grammar and vocabulary overlap. It is a regression suite, not an independent measure of accuracy or a claim that false positives have been eliminated. Do not extrapolate these scores to sales.

### Full workflow confusion matrix

Rows are expected labels. Columns are assigned labels.

| Expected | Payment | Objection | Interest | Unclear |
| --- | ---: | ---: | ---: | ---: |
| Payment | 20 | 0 | 0 | 0 |
| Objection | 0 | 20 | 0 | 0 |
| Interest | 0 | 0 | 19 | 1 |
| Unclear | 0 | 0 | 0 | 20 |

“I joined your waiting list during the event” was classified as Unclear. That loses a signal of interest. The review can correct it. A more consequential example is the named competitor in the demo. The full pipeline tags it as a payment reference and makes a human resolve it before counting it.

## Harder wording and missed payments

We wrote [48 more synthetic cases](data/stress.txt) after deploying the first classifier and committed the cases and runner before testing them. Each label has 12 cases. This second set explores indirect payment reports, idioms, trial credits, reversals and less explicit intent. It was written by the same project, with knowledge of the design.

| Check | Correct labels | False payment suggestions out of 36 | Reports routed to review out of 12 |
| --- | ---: | ---: | ---: |
| First run, [commit 938ffef](https://github.com/SJ-Hariharan/proofline/tree/938ffef) | 37/48 | 2 | 10 |
| After revising checks on these examples | 41/48 | 0 | 12 |

Run `npm run evaluate -- --stress --detail` in either version. The runner checks for exact normalized duplicates between this set, the training data and the original 80 examples. The first run confused paying close attention and a sandbox transaction with actual purchases. Neither could count without review. It also missed an instalment and a withdrawal from an account. The revised checks distinguish non-monetary language, recognize more payment methods and route indirect claims to the founder.

The seven remaining misses all become Unclear. Three report money changing hands and reach review, including “My cofounder paid your invoice on Tuesday.” An accountant vetoing a purchase and three softer expressions of interest remain outside the priority queue. Always scan the other speakers. The second row is a regression result after addressing known failures. Both sets are synthetic and neither measures reliability in real customer interviews.

A separate multi-line test pairs a positive transaction with a later refund for the same ID. The default becomes Unclear, the founder sees both lines, and the brief asks how much was retained. The test also checks decimal commas, European and Indian grouping, currency suffixes and price warnings. Some formats are ambiguous. A single separator followed by three digits is interpreted as thousands.

## Model details

Training uses full-batch gradient descent on a four-class softmax with an L2 penalty on non-bias weights. There are 240 epochs. Repeated words are binary features. Adjacent word pairs receive a factor of 1.2 and four-character fragments a factor of 0.33. The training code quantizes coefficients in thousandths. The published script includes every weight. Run `node tools/train.js --check` to reproduce it.

The model identifies top positive word and phrase contributions relative to the next class. The explanation omits character fragments, negative terms and bias. Softmax scores are not calibrated. A top score below 0.48, a margin under 0.15 or no supporting word cues can trigger abstention. Explicit language rules may override either a learned label or an abstention. Insufficiently supported payments are downgraded to Unclear and transaction language still goes to review.

The pricing question is used for common currency and billing comparisons. It is not a semantic product matcher. For many languages, mixed currencies, irregular formatting, fees or discounts, manual comparison is essential. Automated checks cannot tell whether the same person holds two accounts or a customer spoke accurately.

## How to challenge the system

1. Run `npm test` to check invalid input, zero amounts, refunds, conditional claims, signed orders, quote attribution, CSV import, manual reversals, critical gates, omitted quotes and repeated speakers.
2. Compare “We paid $49” with “We paid $0”, “We paid $49 and got a refund” and “We would pay $49”. Inspect which lines are flagged. Change a currency or billing period to test a discrepancy.
3. Run the [paired study](TRIAL.md) to check whether the additional review actually saves time. Reporting speed alone could reward a rushed, wrong answer.

## Browser and privacy checks

The offline suite covers Chromium, Firefox and WebKit. Automated checks include the critical review path, text download and quote omission, correction undo, file import, literal rendering of markup-like notes and widths from 320 to 1,440 pixels. The Chromium suite also runs accessibility checks on key states and verifies all study orders. These tests do not establish exhaustive accessibility or security compliance.
