# Writing SAT Reading & Writing practice questions

The Practice tab holds original questions written to look and work like hard (top-band) Digital SAT Reading and Writing items. They are written only when asked for in Claude Code, like the passages.

The rules for hard items come from the open-source generator **ashrit725-beep/SAT-question-generator** on GitHub (`backend/server.py`: difficulty guide, structural templates, exemplar patterns, self-check). The check after writing comes from its companion repo, **ashrit725-beep/sat-generator-blind-test** (a judge who solves each item blind and decides whether it reads as real). Nothing is copied from College Board items.

## The test's shape

One short text (25 to 150 words) or one pair of texts, one question, four choices, one correct answer. Four domains:

| Domain | Skills | Usual stem |
| --- | --- | --- |
| Craft and Structure | Words in Context | "Which choice completes the text with the most logical and precise word or phrase?" |
| | Text Structure and Purpose | "Which choice best describes the function of the underlined sentence in the text as a whole?" / "…the overall structure of the text?" / "…the main purpose of the text?" |
| | Cross-Text Connections | "Based on the texts, how would [author of Text 2] most likely respond to [claim] in Text 1?" |
| Information and Ideas | Central Ideas and Details | "Which choice best states the main idea of the text?" / "According to the text, …" |
| | Command of Evidence (textual) | "Which finding, if true, would most directly support/weaken [claim]?" / "Which quotation … most effectively illustrates the claim?" |
| | Command of Evidence (quantitative) | "Which choice most effectively uses data from the table to complete the text/support the claim?" |
| | Inferences | "Which choice most logically completes the text?" |
| Standard English Conventions | Boundaries | "Which choice completes the text so that it conforms to the conventions of Standard English?" (punctuation between clauses, around supplements) |
| | Form, Structure, and Sense | same stem (agreement, verb form, pronoun, modifier placement, possessives) |
| Expression of Ideas | Transitions | "Which choice completes the text with the most logical transition?" |
| | Rhetorical Synthesis | "The student wants to [goal]. Which choice most effectively uses relevant information from the notes to accomplish this goal?" (the stimulus is a student's bulleted notes) |

## What makes an item hard (from the generator's HARD guide)

- **Difficulty comes from logical subtlety.** Rare vocabulary belongs in Words in Context choices and in the academic register of the passage; it is never the only thing standing between the student and the answer.
- **The passage presents evidence and stops.** No sentence before the blank walks the reader to the conclusion ("this shows that", "in other words", "the researchers concluded"). If a strong student can predict the answer before looking at the choices, trim the passage.
- **Last-sentence pivot (inferences, and most completion items).** Everything before the last sentence is setup; the last sentence holds the specific finding, contrast or condition that only the correct answer accounts for. A reader who skips it cannot pick the answer.
- **Contextual opening.** Start with the subject, a phenomenon, a historical fact, or a scholar's position ("Although the Kuiper belt…", "Literary critic X, in her 2004 study, argued…"). Never open with "Researcher X studied Y"; named researchers appear mid-passage.
- **Define technical terms inline:** in parentheses, between dashes, with "meaning that…", or as an appositive.
- **Vary the signal phrase:** "could thus", "would thus", "X therefore contends that", "Taken together, these findings suggest that", "it can most reasonably be inferred that", "encouraging them to".

## Distractor engineering

Each hard item has three tempting wrong choices, each a different kind of trap:

1. **Scope reversal / dropped qualifier.** Uses the passage's words correctly but generalizes beyond the studied group, reverses cause and effect, or drops a qualifier ("in undisturbed conditions", "some", "on average").
2. **True in the world, not in the text.** Plausible, maybe even true, but the specific evidence in this passage does not establish it.
3. **Half right.** Gets one element right and adds an unwarranted second clause, or draws the wrong contrast between two pieces of evidence.

The correct answer is the only one fully supported. It respects every qualifier and often feels cautious. On hard items, the answer is usually the modest one that stays in scope, not the boldest one.

Conventions items use the same principle with grammar. Each wrong choice should be a real error that strong students make: a comma splice, a semicolon before a dependent clause, a colon after an incomplete clause, a singular verb attracted by the nearest noun, a dangling modifier, or "its/it's".

## Hard items (`"hard": true`)

Items marked `"hard": true` get a Hard tag in the app and a Difficulty filter. They must clear a higher bar than the rules above, because the first 200 items turned out to be answerable from surface cues. Every hard item meets all of these:

- **No lone hedge.** At least two choices are cautious and qualifier-respecting; the answer is never the only modest-sounding one. At least one wrong choice is cautious too and fails on scope, on the variable, or on which group it describes.
- **A true-but-unresponsive trap.** One wrong choice states something the text really says (or the data really show) but that does not answer this question, or supports a different claim.
- **Paraphrase, not echo.** The correct answer restates the decisive idea in new words; wrong choices reuse the passage's own wording.
- **Two-step reasoning.** The answer needs two pieces of the text combined (a finding plus an earlier exception, a concession plus the main claim, a data point plus the claim's exact wording). Restating one sentence is never enough.
- **The decisive detail is buried**: in a qualifier, a subordinate clause, a "however", or a single data point, not in a sentence that announces it.
- **Harder texts.** About a third of hard items use literature, poetry, historical speeches or letters, or dense humanities argument. Literature and historical texts are real public-domain excerpts (fetched from Project Gutenberg, quoted exactly, may be cut with ellipses), introduced the SAT's way: "The following text is from Edith Wharton's 1905 novel The House of Mirth. Lily Bart is …" (no asterisks or other markdown: the app shows them as typed). Science and social-science texts stay original.
- **Skill-specific:** Words in Context uses the uncommon sense of a common word ("qualify", "arrest", "check", "betray", "temper") or four close near-synonyms; Boundaries puts a long interrupter between subject and verb and makes the student choose between semicolon, colon, dash and comma; Transitions offers two choices of the same relation type with one subtly off (still / nevertheless / granted / indeed); Rhetorical Synthesis gives a narrow two-part goal (audience plus emphasis) and two choices that each meet half of it, and every choice stays accurate to the notes (wrong choices miss the goal; they never misquote a figure or swap who said what, which turns the item into detail-matching the real test does not do); Cross-Text items make the two texts partly agree.

Lessons from the second hard batch (241–340), where the first drafts were mostly rated medium:

- **A wrong choice the solver can dismiss in one word** ("overclaims", "unsupported", "restates", "only one part") is a wasted choice. Every wrong choice is cautious, uses the text's own content, and fails on one precise point.
- **The strongest trap beats the key on a quick read.** It fits the sentence nearest the blank or claim, and only a qualifier, exception, earlier concession or single data point rules it out.
- **The key must not stand out by its shape.** That means no "accept X, yet doubt Y" balance that no other choice has, no neat "both halves joined" summary, and not being the only choice that mentions observing or measuring.
- **Quantitative items** need a small calculation or a two-cell comparison. The trap cites real numbers that support a neighbouring claim (the wrong year, the wrong group, a raw count where a rate is needed).
- **Transitions:** never offer two choices that mean the same thing ("Still" / "Nevertheless"). Offer close but distinct relations, so the trap fits the two sentences around the blank but not the passage's direction.
- **Conventions:** make the choices differ in two places, so every wrong choice gets one point right (e.g. verb number × pronoun number, or the boundary before and after a phrase). Keep the sentence natural, with one real interrupter or an inversion, not stacked parentheticals.
- **Rhetorical Synthesis:** two or three choices should touch both parts of the goal on the surface.
- **Two-digit decades** ("1920s") tokenize into a stray "s"; write "around 1920" instead.

Hard items also pass two extra tests besides the blind solve. In the **no-passage test**, a small model sees only the question and choices; if it picks the key, the item leaks and is rewritten. In the **speed test**, a small model solves the item with the text at test pace; if it is right with high confidence while the careful blind solver rates the item below hard, the item is made harder. Run both tests on a set of older items too, as a baseline for the new batch. Rework every item that the fast model solves with high confidence while the careful solver rates it below hard, and every item rated easy. Send the solver's one-line reasons back to the writer, then test the reworked items again.

## Choice mechanics

- Choices are within roughly 3× of each other in length; no length outlier gives the answer away.
- Vary the first word across the four choices.
- Choices that complete a sentence start in lower case and fit the grammar of the blank.
- No "all of the above", no double negatives.
- Assign the correct letter before writing, so a batch spreads answers evenly over A–D.

## Back of the card

- `explanation`: why the correct choice is right. Quote or point to the decisive words in the text.
- `why`: one or two sentences for each wrong choice naming its trap ("overstates: the text says *some* colonies…", "comma splice: two independent clauses joined by a comma alone").

## Check before a batch goes in

1. Silent self-check per item, from the generator: contextual opening? inline definitions? last-sentence pivot? choices parallel and completing the blank? correct answer respects every qualifier? one real-world trap and one overgeneralization?
2. **Blind solve**, from the blind-test repo: a fresh subagent gets each item without the key, solves it as a student, gives its answer and confidence, and says whether the item reads as real or generated (with its strongest clue). Rewrite every item it answers differently, finds ambiguous, or flags as generated for a reason that changes the reasoning (not surface polish). Then run the check again on the rewritten items.

## File format

`content/questions/NNN-slug.json` (three digits, so the files sort in order):

```json
{
  "id": "q-slug",
  "domain": "Information and Ideas",
  "skill": "Inferences",
  "blocks": [{ "text": "Passage text with a blank ______ where needed." }],
  "question": "Which choice most logically completes the text?",
  "choices": { "A": "…", "B": "…", "C": "…", "D": "…" },
  "answer": "C",
  "hard": true,
  "explanation": "…",
  "why": { "A": "…", "B": "…", "D": "…" },
  "glossary": { }
}
```

- `blocks[]` items can have a `label` ("Text 1", "Text 2") and `kind: "note"` (a bullet in a student's notes). Underlined portions are marked with `[[double brackets]]`.
- Optional `table`: `{ "title": "…", "columns": ["…"], "rows": [["…"]] }`. The table is shown but its words are not tappable.
- Optional `chart` (a graph, as on the real test): `{ "kind": "bar" | "line", "title": "…", "yLabel": "…", "xLabel": "…" (optional), "unit": "%" (optional, shown after each value), "categories": ["2010", "2015", …], "series": [{ "name": "…", "values": [12, 18, …] }] }`. One to four series, one number per category. Bar charts group the series side by side; line charts draw one line per series. The values must be readable from the chart, so every claim in a choice can be checked against it. Its words are not tappable.
- `glossary` follows the passage rules in CLAUDE.md and covers every non-stopword in `blocks`, `question` and `choices`.
