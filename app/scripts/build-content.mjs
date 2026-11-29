// Checks every passage in content/texts and every practice question in content/questions, and writes
// assets/texts.json, the file the app bundles.
// Usage: node scripts/build-content.mjs [--check content/texts/one-file.json | content/questions/one-file.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const textsDir = path.join(root, 'content/texts');
const questionsDir = path.join(root, 'content/questions');

// The app's own tokeniser, so a glossary key is exactly what a tap produces.
const source = fs.readFileSync(path.join(root, 'src/lib/words.ts'), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { wordPieces, wordKey } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

const stopwords = JSON.parse(fs.readFileSync(path.join(root, 'content/stopwords.json'), 'utf8'));
const stop = new Set(stopwords);
// German for the basic words, which have no glossary entry.
const basic = JSON.parse(fs.readFileSync(path.join(root, 'content/basic.json'), 'utf8'));

const only = process.argv.indexOf('--check') >= 0 ? path.resolve(process.argv[process.argv.indexOf('--check') + 1]) : null;
const listJson = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f)) : []);
const onlyQuestion = only && path.dirname(only) === questionsDir;
const files = only ? (onlyQuestion ? [] : [only]) : listJson(textsDir);
const questionFiles = only ? (onlyQuestion ? [only] : []) : listJson(questionsDir);

// The recorded pronunciations (scripts/make-audio.py).
const clipsPath = path.join(root, 'content/audio/index.json');
const clips = fs.existsSync(clipsPath) ? JSON.parse(fs.readFileSync(clipsPath, 'utf8')) : {};
const silent = new Set();
const problems = [];
for (const w of stopwords) if (typeof basic[w] !== 'string' || !basic[w].trim()) problems.push(`basic.json: no German for "${w}"`);
for (const w of Object.keys(basic)) if (!stop.has(w)) problems.push(`basic.json: "${w}" is not in stopwords.json`);

/** Every word of `parts` except the basic ones needs an entry in `glossary`, and every entry must be complete. */
function checkGlossary(raw, parts, say) {
  const glossary = raw && typeof raw === 'object' ? raw : {};
  const used = new Set();
  let words = 0;
  for (const p of parts) {
    for (const piece of wordPieces(p)) {
      if (!piece.word) continue;
      words++;
      const key = wordKey(piece.text);
      if (!key || stop.has(key)) continue;
      used.add(key);
    }
  }
  const missing = [...used].filter((k) => !glossary[k]);
  if (missing.length) say(`${missing.length} words have no glossary entry: ${missing.join(', ')}`);
  for (const [key, entry] of Object.entries(glossary)) {
    if (!used.has(key)) say(`glossary key "${key}" is not a word in the passage (keys are the lowercase form as written in the text)`);
    if (typeof entry?.lemma === 'string' && !clips[entry.lemma.toLowerCase()]) silent.add(entry.lemma.toLowerCase());
    for (const field of ['lemma', 'pos', 'definition', 'de']) {
      if (typeof entry?.[field] !== 'string' || !entry[field].trim()) say(`glossary "${key}" has no "${field}"`);
    }
    // English synonyms; a name (proper noun) may have none.
    if (!Array.isArray(entry?.synonyms) || entry.synonyms.some((x) => typeof x !== 'string' || !x.trim())) say(`glossary "${key}" needs "synonyms" as a list of words`);
    else if (!entry.synonyms.length && entry.pos !== 'proper noun') say(`glossary "${key}" has no synonyms`);
  }
  return { glossary, words };
}

const texts = [];
const ids = new Set();

for (const file of files) {
  const name = path.basename(file);
  const say = (m) => problems.push(`${name}: ${m}`);
  let t;
  try {
    t = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    say(`not valid JSON (${e.message})`);
    continue;
  }
  for (const field of ['id', 'title', 'subject']) if (typeof t[field] !== 'string' || !t[field].trim()) say(`"${field}" is missing`);
  if (ids.has(t.id)) say(`id "${t.id}" is used twice`);
  ids.add(t.id);
  if (!Array.isArray(t.paragraphs) || !t.paragraphs.length || t.paragraphs.some((p) => typeof p !== 'string' || !p.trim())) {
    say('"paragraphs" must be a list of non-empty strings');
    continue;
  }
  const { glossary, words } = checkGlossary(t.glossary, t.paragraphs, say);
  texts.push({ id: t.id, title: t.title, subject: t.subject, note: t.note || undefined, words, paragraphs: t.paragraphs, glossary });
  console.log(`${name}: ${words} words, ${Object.keys(glossary).length} glossary entries`);
}

// Practice questions (content/QUESTION-GUIDE.md).
const questions = [];
const LETTERS = ['A', 'B', 'C', 'D'];
for (const file of questionFiles) {
  const name = `questions/${path.basename(file)}`;
  const say = (m) => problems.push(`${name}: ${m}`);
  let q;
  try {
    q = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    say(`not valid JSON (${e.message})`);
    continue;
  }
  for (const field of ['id', 'domain', 'skill', 'question', 'explanation']) if (typeof q[field] !== 'string' || !q[field].trim()) say(`"${field}" is missing`);
  if (q.hard != null && typeof q.hard !== 'boolean') say('"hard" must be true or false');
  if (ids.has(q.id)) say(`id "${q.id}" is used twice`);
  ids.add(q.id);
  if (!Array.isArray(q.blocks) || !q.blocks.length || q.blocks.some((b) => typeof b?.text !== 'string' || !b.text.trim())) {
    say('"blocks" must be a list of { text }');
    continue;
  }
  const choices = q.choices && typeof q.choices === 'object' ? q.choices : {};
  if (LETTERS.some((l) => typeof choices[l] !== 'string' || !choices[l].trim()) || Object.keys(choices).length !== 4) say('"choices" needs exactly A, B, C and D');
  if (!LETTERS.includes(q.answer)) say('"answer" must be A, B, C or D');
  for (const l of LETTERS) if (l !== q.answer && (typeof q.why?.[l] !== 'string' || !q.why[l].trim())) say(`"why" has no explanation for wrong choice ${l}`);
  if (q.table && (!Array.isArray(q.table.columns) || !Array.isArray(q.table.rows) || q.table.rows.some((r) => !Array.isArray(r) || r.length !== q.table.columns.length))) say('"table" rows must match its columns');
  if (q.chart) {
    const c = q.chart;
    if (!['bar', 'line'].includes(c.kind)) say('"chart.kind" must be "bar" or "line"');
    if (typeof c.title !== 'string' || !c.title.trim()) say('"chart.title" is missing');
    if (!Array.isArray(c.categories) || c.categories.length < 2) say('"chart.categories" needs at least two labels');
    if (!Array.isArray(c.series) || !c.series.length || c.series.length > 4) say('"chart.series" needs one to four series');
    else
      for (const s of c.series)
        if (typeof s?.name !== 'string' || !Array.isArray(s.values) || s.values.length !== c.categories?.length || s.values.some((v) => typeof v !== 'number' || !Number.isFinite(v)))
          say(`"chart.series" "${s?.name}" needs one number per category`);
  }
  const parts = [...q.blocks.map((b) => b.text), q.question, ...LETTERS.map((l) => choices[l] ?? '')];
  const { glossary } = checkGlossary(q.glossary, parts, say);
  questions.push({ id: q.id, domain: q.domain, skill: q.skill, blocks: q.blocks, table: q.table || undefined, chart: q.chart || undefined, question: q.question, choices, answer: q.answer, hard: q.hard === true || undefined, explanation: q.explanation, why: q.why ?? {}, glossary });
}
if (questionFiles.length) console.log(`${questions.length} practice questions`);

for (const w of stopwords) if (!clips[w]) silent.add(w);
if (silent.size) problems.push(`${silent.size} words have no recording; run scripts/make-audio.py (see CLAUDE.md): ${[...silent].slice(0, 30).join(', ')}`);
// Word families (content/families.json): related dictionary forms, marked together in the passages.
const families = JSON.parse(fs.readFileSync(path.join(root, 'content/families.json'), 'utf8'));
const lemmas = new Set([...texts, ...questions].flatMap((t) => Object.values(t.glossary).map((e) => String(e.lemma).toLowerCase())));
const family = {};
for (const [base, members] of Object.entries(families)) {
  for (const m of members) {
    if (!lemmas.has(m)) problems.push(`families.json: "${m}" (in "${base}") is not a dictionary form in any passage`);
    if (family[m]) problems.push(`families.json: "${m}" is in two families`);
    family[m] = base;
  }
}
if (problems.length) {
  console.error(`\n${problems.join('\n')}`);
  process.exit(1);
}
if (!only) {
  fs.writeFileSync(path.join(root, 'assets/texts.json'), JSON.stringify({ basic, family, texts, questions }));
  console.log(`Wrote assets/texts.json with ${texts.length} passages and ${questions.length} questions.`);
} else {
  console.log('OK');
}
