# Proofline

**Two studios paid $49. Only one paid us.** Proofline turns customer interview notes into a pricing decision brief. It highlights the claims that could change a founder's decision and keeps every correction traceable to a quote.

[Run the app](https://sj-hariharan.github.io/proofline/) · [Try the timing study](https://sj-hariharan.github.io/proofline/trial.html) · [Read the evaluation](EVALUATION.md) · [See the disclosure](DEVPOST.md#ai-disclosure)

![Proofline sample review with a conflict and two reported payments](preview.png)

## Try the example

The first screen is a working synthetic example. FrameDeck is a competing product. The founder chose a target of two paying studios before reviewing the notes.

1. Read Studio 01's quotes on lines 1 and 9. Expand a line label to inspect the model cues. Confirm **Keep objection**.
2. For Studio 02, confirm **Counts for us**. Studio 04 bought FrameDeck, so select **Other spend**.
3. The original two claims now yield one qualifying payment. Read the follow-up questions. Open **All speakers** to check the rest of the quotes or change a label. **Undo** reverses a review.
4. Choose a next move, then state what would change your mind. Preview the decision brief. Uncheck **Include quotes** for a shorter version, or keep them for the source log. Download as text or use the print dialog.

Try **Proceed with launch** when the target is missed. The founder can override the threshold by explaining why. The explanation travels with the decision in the brief. If a label changes after a decision is drafted, the founder must check the decision against the updated evidence before exporting.

To replay from input, choose **New analysis → Load example → Analyze evidence**.

## Offline setup

[Download the repository ZIP](https://github.com/SJ-Hariharan/proofline/archive/refs/heads/main.zip), extract it and open `index.html` in a modern browser. Keep the files together. No API keys, external models, subscriptions, local server or package installation are needed. Open `trial.html` for the separate timing exercise. The GitHub Pages link is optional. When using a hosted copy, the initial static site requests reach the host. The app makes no inference or analytics requests.

## Use your own notes

Choose **New analysis**. Enter a pricing question, the number of distinct paying customers you need in this batch, and anonymized English customer quotes. Use an ID consistently. Remove interviewer prompts. Split unrelated claims across lines.

```text
P01: I would use it weekly.
P02: We paid $29 for your first month.
P01: We won't spend $29 on another subscription.
```

You can also import TXT, CSV or TSV. Use `speaker` and `quote` column headers for tabular files. The editor shows converted text so you can correct it first. Citations refer to line numbers in that editor. File limit is 1 MB. Maximum input is 1,000 statements and 300,000 characters. A single label summarizes each speaker and all their statements remain visible.

Use only material you are allowed to process. A refresh or a new analysis clears the review. There is no online account or built-in persistence. Protect the downloaded file. Even without quotes, it still includes speaker IDs and your decision.

## How it works

![Training and browser workflow](architecture.svg)

1. **Learn.** A deterministic four-class logistic regression model learns from 256 synthetic examples using words, adjacent word pairs and character fragments. [Features](features.js), [training code](tools/train.js), [training corpus](data/training.txt) and [weights](weights.js) are included. No training runs when the page opens.
2. **Check the claim.** A conservative pass looks for completed transactions, conditional language, negations, refunds, explicit objections and price or billing discrepancies. Weak matches can fall back to Unclear. The disclosure under each quote shows both model cues and the resulting label. This makes disagreements inspectable.
3. **Reconcile.** Group IDs after normalizing case and spacing. Put conflicting speakers and transaction references first. A statement about payment is only a candidate. Target progress counts human confirmations. Amber warnings highlight some price differences. The software cannot establish who received money.
4. **Challenge.** The founder can confirm, change or undo labels, including separating Other spend. Corrections recompute the gap, the evidence summary and two sourced follow-up prompts when enough speakers are available. The prompts use fixed question templates selected by the reviewed evidence.
5. **Decide.** Export requires resolving every flag and writing a decision and a reversal condition. A person chooses the next step even if it goes against the target. Nothing is sent to customers.

See [limitations and failure modes](EVALUATION.md) before interpreting the results.

## Development and verification

Only contributors running tests need Node.js 22 or a compatible later release.

```sh
npm test
npm run evaluate -- --detail
npm run evaluate -- --stress --detail
npm ci
npx playwright install chromium firefox webkit
npm run test:e2e
ALL=1 npm run test:e2e
```

The first command runs quote, import, review and redaction checks, reproduces all weights and reports the synthetic benchmark. The browser suite exercises the app in offline Chromium and checks key views with axe-core. Setting ALL=1 adds Firefox and WebKit for the main workflow. The paired study test counts form fields that change. It discards automated timings. See [trial instructions](TRIAL.md) for collecting human measurements and [demo production](media/README.md) for the optional screen recording.

Built for the [AI Agents for Founders Challenge at HETIC](https://ai-agents-founders-hetic-26.devpost.com/). See [the project story](DEVPOST.md) for the time-saved report, human checkpoint and AI disclosure.
