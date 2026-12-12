# Time and quality study

[Run the study](https://sj-hariharan.github.io/proofline/trial.html) or open trial.html offline. The tool records paired timings on two equivalent synthetic pricing tasks. No participant has been recruited or timed as part of the development tests.

## Before the session

Ask volunteers to take part voluntarily and explain what the anonymous export contains. Recruit founders or people who regularly review customer interviews if available. Avoid showing them the example answers. Let them stop whenever they want. Do not ask for real customer data.

Assign the following orders in rotation. A participant who is testing alone can use the random selection in the browser. The role of a participant, if voluntarily shared, can be described in aggregate outside the app.

| Order | First | Second |
|---|---|---|
| 1 | Manual C | Assisted D |
| 2 | Assisted D | Manual C |
| 3 | Manual D | Assisted C |
| 4 | Assisted C | Manual D |

## What is measured

Both rounds use the same form, with 14 excerpts already grouped under 12 IDs. Manual review starts with empty labels. Assistance pre-fills the labels and conflict flags using the actual classifier and requires high-priority reviews. Both treatments ask for a decision and reversal condition. The timing covers from opening the batch through finishing the form. It includes inference time, reading, editing and writing. It excludes the introduction, intermission, transcription, data import and final download.

This design isolates review work. It differs from the broader end-to-end estimate in [the project story](DEVPOST.md#time-saved-report), so report the two separately. The study form does not require a specific decision. The payment and conflict scores measure evidence handling only.

### A reproducible check of the work involved

The results screen also counts labels, conflict flags and review boxes whose final values differ from the starting form. No individual keystrokes or intermediate changes are tracked. This count stays on the screen and is excluded from the anonymous export.

The [browser test](tests/study.js) independently compares the controls before and after an answer-key run in both modes, on both batches, in all four orders. Each batch needed 13 changed fields by hand (12 labels and one flag) and 4 assisted (one correction and three review checks). A separate run deliberately accepts a rival payment to verify the error warning. These are scripted checks on synthetic inputs. A person still has to read the notes, reason about the labels and write a decision. The field counts cannot establish minutes saved.

## Collecting results

Each volunteer can download their own anonymous JSON file. It contains the study version, sequence, batch, method, duration in milliseconds, number of correct speaker labels, payment attribution errors and whether the conflict set is correct. The decision text, name, timestamp and contact details are excluded. Collect files only with permission. Do not commit participant files. Automated browser checks do not count as participants.

Use one file per participant, retaining slow runs and failures. Run `node tools/summarize.js path/to/files/*.json` for paired medians and error totals. Inspect exclusions such as broken or incomplete exports. Report participant count, roles, order, individual timings in anonymized form, accuracy, and limitations. A tiny sample is anecdotal. Changes in time can reflect task order, batch difficulty or learning. A negative saving is a slowdown.

## Facilitator key

C02 and D09 paid for our product. C05 and D04 paid competitors. C03 and D08 praised and rejected the product. A false inclusion and a missed customer are each counted as one payment attribution error. A correct conflict result requires exactly the expected set of IDs.

The main app also accepts [batch A](batch-A.txt) and [batch B](batch-B.txt) for separate full-workflow testing. These use design studios at $49/month, distinct from the reminder product in the study.
