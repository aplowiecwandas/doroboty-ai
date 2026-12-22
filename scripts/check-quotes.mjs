import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [people, translator, marketplace] = await Promise.all([
  readFile(path.join(root, "src/features/prototype/data/people.json"), "utf8").then(JSON.parse),
  readFile(path.join(root, "src/features/prototype/data/translator.json"), "utf8").then(JSON.parse),
  readFile(path.join(root, "src/features/prototype/data/marketplace.json"), "utf8").then(
    JSON.parse,
  ),
]);
const candidateIds = translator.candidates.map((candidate) => candidate.candidateId);
const peopleById = new Map(people.map((person) => [person.id, person]));
const ratings = new Set(["Mocna", "Częściowa", "Słaba", "Brak odpowiedzi"]);
const evidenceLevels = new Set(["potwierdzone", "niepewne", "brak dowodu"]);
const aspects = ["ownContribution", "outcome", "context", "verifiability", "fit"];
const applicationSources = new Set([
  "cv",
  "exampleApplicationAnswer",
  "examplePortfolioDescription",
]);
const expectedDifferentiators = { "candidate-anna": 2, "candidate-julia": 1, "candidate-pawel": 0 };
const offer = marketplace.jobs.find(({ id }) => id === translator.job.id);
assert.ok(offer, "The translator's offer is missing from marketplace.json");
let questionQuotes = 0;
let panelQuotes = 0;
let differentiatorQuotes = 0;
let questionNearestFragments = 0;
let panelNearestFragments = 0;
const directEvidenceQuotes = new Set();

function exactQuote({ candidateId, quote, sourceField, source }) {
  const person = peopleById.get(candidateId);
  assert.ok(person, `Unknown candidate: ${candidateId}`);
  assert.ok(person[sourceField], `${candidateId}: missing source field ${sourceField}`);
  assert.ok(typeof quote === "string" && quote.length > 0, `${candidateId}: quote is empty`);
  assert.ok(
    person[sourceField].includes(quote),
    `${candidateId}: quote is not literal in ${sourceField} (${source}): ${quote}`,
  );
  assert.ok(typeof source === "string" && source.length > 0, `${candidateId}: source is empty`);
}

function verifyEvidence(item, label) {
  assert.ok(evidenceLevels.has(item.evidence), `${label}: invalid evidence status`);
  assert.ok(!("confidence" in item), `${label}: remove confidence from recruiter-visible data`);
  if ("rating" in item) {
    if (item.evidence === "brak dowodu")
      assert.equal(
        item.rating,
        "Brak odpowiedzi",
        `${label}: missing evidence needs no-answer rating`,
      );
    else
      assert.notEqual(
        item.rating,
        "Brak odpowiedzi",
        `${label}: evidence exists for a no-answer rating`,
      );
  }
  if (item.evidence === "brak dowodu") {
    assert.ok(!("quote" in item), `${label}: unsupported quote is presented as proof`);
    assert.ok(
      item.rationale?.startsWith("W materiałach nie ma informacji o"),
      `${label}: missing-evidence rationale must begin “W materiałach nie ma informacji o …”`,
    );
    assert.ok(item.nearestFragment, `${label}: missing evidence needs a nearest fragment`);
    assert.equal(
      item.nearestFragment.isEvidence,
      false,
      `${label}: nearest fragment must not be evidence`,
    );
    assert.equal(
      item.nearestFragment.label,
      "Najbliższy fragment (nie jest dowodem)",
      `${label}: nearest fragment label is missing`,
    );
    exactQuote({ candidateId: item.candidateId, ...item.nearestFragment });
    return "nearest";
  }
  assert.ok(
    !("nearestFragment" in item),
    `${label}: supported evidence should cite its source directly`,
  );
  exactQuote(item);
  const quoteKey = `${item.candidateId}:${item.quote}`;
  assert.ok(
    !directEvidenceQuotes.has(quoteKey),
    `${label}: repeated direct quote across different prompts`,
  );
  directEvidenceQuotes.add(quoteKey);
  return "quote";
}

assert.equal(translator.exampleDataLabel, "Przykładowe dane prototypu");
assert.equal(translator.questionSource, "Propozycja AI");
assert.equal(translator.uiText.candidateOverviewTitle, "Przegląd kandydatów");
assert.equal(
  translator.uiText.candidateOverviewTestNotice,
  "Wersja testowa – odpowiedzi przygotowane; dla własnych pytań generuje AI",
);
assert.ok(translator.ratingScale["Słaba"].includes("ogólnikowo"));
assert.ok(translator.ratingScale["Brak odpowiedzi"].includes("nie pojawia się"));
assert.equal(
  translator.uiText.assessmentNotice,
  "Ocena dotyczy tego, co potwierdzają materiały kandydata – nie jest oceną kompetencji ani decyzją rekrutacyjną.",
);
assert.equal(translator.questions.length, 4, "Expected four offer-derived questions");
assert.deepEqual(
  translator.questions.map(({ shortLabel }) => shortLabel),
  ["Proces", "Własny wkład", "Rezultat", "Jakość"],
);
assert.equal(translator.candidates.length, 3, "Expected three example candidates");
assert.deepEqual(
  new Set(candidateIds),
  new Set(["candidate-anna", "candidate-julia", "candidate-pawel"]),
);

for (const candidate of translator.candidates) {
  assert.ok(
    candidate.whatMaterialsConfirm.length > 0,
    `${candidate.candidateId}: no confirmed facts`,
  );
  assert.ok(candidate.whatWeDoNotKnow.length > 0, `${candidate.candidateId}: no unknowns`);
  assert.equal(
    peopleById.get(candidate.candidateId)?.exampleDataLabel,
    translator.exampleDataLabel,
  );
  const { candidateId, differentiators, differentiatorOpening } = candidate;
  assert.equal(differentiators.length, expectedDifferentiators[candidateId]);
  if (!differentiators.length) {
    assert.ok(differentiatorOpening.topic.trim());
    assert.ok(differentiatorOpening.question.trim().endsWith("?"));
  }
  for (const item of differentiators) {
    assert.ok(applicationSources.has(item.sourceField), `${candidateId}: unreachable source`);
    exactQuote({ candidateId, ...item });
    assert.ok(
      item.offerExcerpt.trim() && offer.description.includes(item.offerExcerpt),
      `${candidateId}: excerpt is not literal in the offer`,
    );
    assert.ok(item.title.trim() && item.relevance.trim(), `${candidateId}: missing offer linkage`);
    assert.ok(
      item.followUpQuestion.trim().endsWith("?"),
      `${candidateId}: missing interview question`,
    );
    differentiatorQuotes++;
  }
}

for (const question of translator.questions) {
  assert.equal(question.source, "Propozycja AI", `${question.id}: wrong source`);
  assert.ok(question.jobRequirement, `${question.id}: missing offer requirement`);
  assert.equal(
    question.evaluations.length,
    candidateIds.length,
    `${question.id}: missing evaluations`,
  );
  assert.deepEqual(
    new Set(question.evaluations.map((evaluation) => evaluation.candidateId)),
    new Set(candidateIds),
    `${question.id}: candidate coverage mismatch`,
  );
  for (const evaluation of question.evaluations) {
    assert.ok(ratings.has(evaluation.rating), `${question.id}: invalid rating`);
    assert.ok(evaluation.rationale && evaluation.thesis, `${question.id}: missing interpretation`);
    assert.equal(evaluation.followUpQuestions.length, 2, `${question.id}: expected two follow-ups`);
    for (const aspect of aspects)
      assert.ok(
        ["✓", "✗"].includes(evaluation.aspects[aspect]),
        `${question.id}: invalid ${aspect} mark`,
      );
    if (verifyEvidence(evaluation, `${question.id}/${evaluation.candidateId}`) === "quote") {
      assert.ok(
        applicationSources.has(evaluation.sourceField),
        `${question.id}: unreachable source`,
      );
      questionQuotes++;
    } else questionNearestFragments++;
  }
}

const pawelQuality = translator.questions
  .find((question) => question.id === "quality-and-errors")
  .evaluations.find((evaluation) => evaluation.candidateId === "candidate-pawel");
assert.equal(pawelQuality.rating, "Słaba", "Paweł describes quality only in general terms");
assert.equal(pawelQuality.evidence, "niepewne", "An unsupported declaration is not confirmed");

assert.equal(translator.aiRecruiterHints.length, 8, "Expected eight recruiter-panel prompts");
for (const hint of translator.aiRecruiterHints) {
  assert.ok(hint.prompt, `${hint.id}: missing prompt`);
  assert.equal(hint.answers.length, candidateIds.length, `${hint.id}: missing candidate answers`);
  assert.deepEqual(
    new Set(hint.answers.map((answer) => answer.candidateId)),
    new Set(candidateIds),
    `${hint.id}: candidate coverage mismatch`,
  );
  for (const answer of hint.answers) {
    assert.ok(["list", "table"].includes(answer.format), `${hint.id}: expected list/table format`);
    assert.ok(answer.answer, `${hint.id}: missing prepared answer`);
    assert.ok(answer.whatWeDoNotKnow.length > 0, `${hint.id}: missing unknowns`);
    assert.ok(answer.followUp, `${hint.id}: missing follow-up`);
    assert.ok(answer.rationale, `${hint.id}: missing evidence rationale`);
    if (verifyEvidence(answer, `${hint.id}/${answer.candidateId}`) === "quote") panelQuotes++;
    else panelNearestFragments++;
  }
}

console.log(
  `Przegląd kandydatów: checked 12 question assessments (${questionQuotes} direct quotes, ${questionNearestFragments} non-evidence fragments), 24 recruiter-panel answers (${panelQuotes} direct quotes, ${panelNearestFragments} non-evidence fragments), and ${differentiatorQuotes} differentiators with candidate and offer quotes. All excerpts are literal and correctly labelled.`,
);
