# Proofline

**Two studios paid $49. Only one paid us.**

Which studio paid a competitor? [Try the synthetic example](https://sj-hariharan.github.io/proofline/) and find out before you bet a sprint on the wrong signal.

## Inspiration

Ask a founder what customers said about a prototype and you may hear, “They loved it.” Ask who actually paid and suddenly there are fourteen quotes to reread, a spreadsheet to update and one important detail to check on line four.

Proofline handles the repetitive part of that pricing review. It groups quotes by customer, surfaces contradictions and keeps the evidence behind each label one click away.

## What it does

Before reading the results, the founder sets a minimum of two studios paying $49 a month for the team's own product. In our synthetic demo, 14 quotes become 12 distinct speakers and three priority reviews.

- Studio 01 praises the idea on line 1, then refuses the price on line 9. The founder keeps the objection.
- Studio 02 paid for the first month of our tool. The founder confirms it.
- Studio 04 paid the same amount for FrameDeck, a competitor. The founder records that as other spend.

The initial two payment signals become one qualifying customer. Proofline calculates the shortfall, updates the brief and drafts a question about the competitor purchase. A founder who chooses a paid pilot can now state a test for the next ten conversations.

## Human judgment

Proofline can spot transaction language. Only the founder knows whether the purchased product, terms and customer fit the question. Neither the classifier nor a positive quote can credit a sale. The founder must resolve all flags, choose an action and say what evidence would reverse it. Even after missing the target, the founder can choose to launch and record why. If the evidence changes, the founder must check the decision again.

The brief keeps the initial and corrected labels side by side. The founder can omit quotes from the exported copy. The system never contacts a customer or changes a price.

## How we built it

A small text classifier reads words, word pairs and character fragments. A second pass checks payment wording, possible refunds, negation and price differences. Another pass reconciles speaker IDs and prioritizes conflicts. Review changes feed back into the count and the next questions. The workflow runs offline.

[Architecture diagram](architecture.svg) · [Code and setup](README.md) · [Reproducible evaluation](EVALUATION.md)

## What went wrong

Our first prototype treated “We paid $0” as a payment. A standalone learned classifier also confused transaction words with completed purchases. We kept the failure cases, added explicit checks and separated reported spend from confirmed payments. In the 80-example synthetic development check, the prototype matched 50 labels, the learned classifier alone matched 63, and the whole workflow matched 79. The remaining error was a waiting-list comment marked unclear. These cases guided development and cannot predict performance on customer interviews.

On [48 harder synthetic cases](EVALUATION.md#harder-wording-and-missed-payments), our first run matched 37 labels and missed two payment reports in the review queue. After revising checks on those cases, 41 labels matched and all 12 payment reports reached review. Seven statements remain unclear. One failure involved “I paid close attention.” We also added a check for refunds mentioned later by the same customer.

## Time-saved report

The comparison starts with 14 prepared excerpts and ends with a written decision and supporting evidence. The times below are **estimates**. No human study result is claimed.

| Task | Manual | Assisted |
| --- | ---: | ---: |
| Label and group 14 quotes, or paste and run | 140 s | 15 s |
| Check three priority cases | 60 s | 60 s |
| Tally and assemble citations, or scan nine other speakers and export | 90 s | 50 s |
| Decide and record a reversal condition | 45 s | 45 s |
| Total | 335 s | 170 s |

The estimate is **165 seconds saved per batch, about 49%**. It allows ten seconds per manual label, twenty seconds per priority check, and five seconds per remaining assisted speaker plus five seconds to export. Both sides get the same decision time. If scanning nine speakers takes ten seconds each, the saving falls to 120 seconds. Harder material or cleaning up raw transcripts could eliminate it.

[Try the timing study](https://sj-hariharan.github.io/proofline/trial.html). Its two matched rounds measure the narrower task of reviewing pre-grouped quotes and recording a decision. It reports time and evidence errors together. Transcription is excluded from both comparisons.

**What we measured.** A [browser test](tests/study.js) compared the starting and finished forms on two synthetic batches in all four study orders. Matching every answer took 13 field changes manually (12 labels and a conflict flag) and four with assistance (one competitor correction and three review boxes). Nine fewer fields changed in each batch. Reading time and writing the decision are excluded from this count. We also deliberately accepted the wrong payment to check the warning. Automated timings were discarded.

## AI disclosure

- **Runtime**. Proofline's original four-class logistic regression classifier runs in plain JavaScript. The team supplies the open weights, 256 synthetic training examples and deterministic training code. The 71 kB weight file is included. Each analysis performs one local classification per nonblank quote, 14 for the example. Startup analyzes the default example once. Editing a label reuses stored results. The optional study runs 14 classifications in its assisted round. No provider account, hosted model calls, billable tokens, paid credits or subscriptions are used at runtime. Rules and question templates are deterministic.
- **Development**. OpenAI Codex (GPT-6) assisted with ideation, design, coding, synthetic data, testing, documentation and demo production. The development account is separate from the shipped tool. Codex is never called by Proofline.
- **Video**. The demo uses local synthetic narration from [Hexgrad Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), an Apache-2.0 open-weight model, via the ONNX community conversion, kokoro-js and the af_heart voice. The video includes 23 narration clips. No speech model is loaded by the application.
- **Other tools**. The interface uses original HTML, CSS, JavaScript and SVG. Development and recording use Node.js, npm, Playwright, Chromium, Firefox, WebKit, axe-core, Prettier and FFmpeg. GitHub hosts the repository and static demo. These tools do not process customer input for inference.

## Responsible AI

Training examples, fixtures, video and study tasks are synthetic. Use authorized, anonymized notes. Hosted use loads static assets from GitHub Pages. Interview analysis stays in the browser with no analytics or external inference. Reloading clears the app state. Exported IDs and quotes may still be sensitive.

Direct English language is overrepresented. Sarcasm, ambiguous references, missing context and mixed languages may defeat the model. Reused IDs can merge different people. A payment claim is never independent verification of a sale. A convenience sample cannot establish market demand. Review the underlying statements before acting.

## What's next

Collect consented results from founders, measure incorrect payment attribution alongside time, and expand testing to less direct language and non-English interviews.
