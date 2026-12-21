import { describe, expect, it } from "vitest";
import { initialState, transition, type Action } from "./model";
import { parseState, serializeState } from "./storage";
import {
  availableVerificationSuggestions,
  missingVerificationAnswer,
  offerVerificationQuestions,
  resolveVerificationAnswer,
  verificationJobId,
  verificationMaterials,
  type GeneratedVerificationAnswer,
} from "./verification-questions";

const revision = "9ea1f477-29af-42e5-b45d-98c914da698d";
const otherRevision = "7ee76939-ed13-4e31-bd6d-3135cfd1275f";
const employer = () =>
  transition(initialState(), { type: "select_person", id: "employer-brightlabs" });
type Change = Extract<Action, { type: "verification_question" }>["change"];
const update = (state: ReturnType<typeof employer>, change: Change, jobId = verificationJobId) =>
  transition(state, { type: "verification_question", jobId, change });
const list = (state: ReturnType<typeof employer>, jobId = verificationJobId) =>
  offerVerificationQuestions(state.verificationQuestions, jobId);

const sample = verificationMaterials[0];
const answer: GeneratedVerificationAnswer = {
  candidateId: sample.candidateId,
  rating: "Częściowa",
  evidence: "niepewne",
  rationale: "Materiały poruszają temat, ale bez pełnego kontekstu.",
  quote: sample.materials.examplePortfolioDescription.text.split(".")[0],
  sourceField: "examplePortfolioDescription",
  followUpQuestions: ["Jak wyglądał proces?", "Co dało się sprawdzić?"],
};

describe("offer verification questions", () => {
  it("reverses acceptance of both a proposal and an employer question", () => {
    const state = employer();
    const first = list(state)[0];
    const accepted = update(state, { kind: "accept", questionId: first.id });
    const unaccepted = update(accepted, { kind: "unaccept", questionId: first.id });
    expect(list(unaccepted)[0].accepted).toBe(false);
    const own = update(accepted, { kind: "add", text: "Kto testował?", revision });
    const pending = update(own, { kind: "unaccept", questionId: revision });
    expect(
      list(parseState(serializeState(pending))).filter((question) => question.accepted),
    ).toHaveLength(1);
  });

  it("restores the deleted question in the same position with its answers and acceptance", () => {
    const state = update(employer(), {
      kind: "edit",
      questionId: list(employer())[1].id,
      text: "Jak sprawdzono działanie?",
      revision,
    });
    const [before, edited, after] = list(state);
    const accepted = update(state, { kind: "accept", questionId: edited.id });
    const withAnswer = update(accepted, {
      kind: "answers",
      questionId: edited.id,
      revision,
      answers: [answer],
    });
    const removed = {
      question: list(withAnswer)[1],
      index: 1,
      beforeId: before.id,
      afterId: after.id,
    };
    const deleted = update(withAnswer, { kind: "remove", questionId: edited.id });
    const restored = update(deleted, { kind: "restore", removed });
    expect(list(parseState(serializeState(restored)))).toEqual(list(withAnswer));
    expect(update(restored, { kind: "restore", removed })).toBe(restored);
  });

  it("limits new employer questions to 200 characters", () => {
    const state = employer();
    expect(
      list(update(state, { kind: "add", text: "a".repeat(200), revision })).at(-1)?.text,
    ).toHaveLength(200);
    expect(() => update(state, { kind: "add", text: "a".repeat(201), revision })).toThrow();
  });

  it("adds a suggestion as an active question, filters it from the picker and rejects duplicates", () => {
    const state = employer();
    const [text] = availableVerificationSuggestions(verificationJobId, list(state));
    const added = update(state, { kind: "add", text, revision, source: "suggestion" });
    const restored = parseState(serializeState(added));
    expect(list(restored).at(-1)).toMatchObject({ text, accepted: true, source: "suggestion" });
    expect(availableVerificationSuggestions(verificationJobId, list(restored))).not.toContain(text);
    expect(() =>
      update(restored, { kind: "add", text, revision: otherRevision, source: "suggestion" }),
    ).toThrow("Ta podpowiedź nie jest już dostępna");
    const removed = update(restored, { kind: "remove", questionId: revision });
    expect(availableVerificationSuggestions(verificationJobId, list(removed))).toContain(text);
  });

  it("loads four proposals in old saves, but preserves an intentionally cleared list", () => {
    const state = employer();
    const [job] = state.jobs.filter((item) => item.id !== verificationJobId);
    const legacy = { ...state, verificationQuestions: undefined };
    const loaded = parseState(JSON.stringify(legacy));
    expect(list(loaded, job.id)).toEqual([]);
    expect(list(loaded)).toHaveLength(4);
    expect(list(loaded).every((item) => item.source === "ai" && !item.accepted)).toBe(true);
    const cleared = list(loaded).reduce(
      (current, question) => update(current, { kind: "remove", questionId: question.id }),
      loaded,
    );
    expect(list(parseState(serializeState(cleared)))).toEqual([]);
  });

  it("accepts and edits proposals and adds active custom questions independent of publication", () => {
    const state = employer();
    const initial = list(state)[0];
    expect(resolveVerificationAnswer(initial, sample.candidateId).status).toBe("prepared");
    const accepted = update(state, { kind: "accept", questionId: initial.id });
    const edited = update(accepted, {
      kind: "edit",
      questionId: initial.id,
      text: " Co zmierzono? ",
      revision,
    });
    const added = update(edited, {
      kind: "add",
      text: "Kto korzystał z procesu?",
      revision: otherRevision,
    });
    expect(list(added)[0]).toMatchObject({ text: "Co zmierzono?", source: "ai", accepted: true });
    expect(list(added).at(-1)).toMatchObject({ source: "employer", accepted: true });
    expect(resolveVerificationAnswer(list(added)[0], sample.candidateId)).toEqual({
      status: "unavailable",
      message: missingVerificationAnswer,
    });
    expect(added.jobs).toEqual(state.jobs);
    expect(added.applications).toEqual(state.applications);
    const job = state.jobs.find((item) => item.id === verificationJobId)!;
    const published = transition(added, { type: "publish", job: { ...job, title: "Nowa nazwa" } });
    expect(list(parseState(serializeState(published)))).toEqual(list(added));
  });

  it("guards the employer and offer ownership", () => {
    const change = { kind: "add", text: "Kto testował?", revision } as const;
    for (const id of ["candidate-anna", "employer-northstar", "operator"]) {
      const state = transition(initialState(), { type: "select_person", id });
      expect(() => update(state, change)).toThrow("Wybierz ofertę własnej firmy");
    }
    expect(() => update(employer(), { ...change, text: "  " })).toThrow();
  });

  it("stores grounded answers and ignores stale or deleted revisions", () => {
    const state = update(employer(), { kind: "add", text: "Jak sprawdzono działanie?", revision });
    const completion = {
      kind: "answers",
      questionId: revision,
      revision,
      answers: [answer],
    } satisfies Change;
    const saved = update(state, completion);
    const restored = parseState(serializeState(saved));
    expect(resolveVerificationAnswer(list(restored).at(-1)!, sample.candidateId)).toMatchObject({
      status: "generated",
      response: {
        quote: answer.quote,
        source: sample.materials.examplePortfolioDescription.source,
      },
    });
    const changed = update(saved, {
      kind: "edit",
      questionId: revision,
      text: "Co zmieniło się po wdrożeniu?",
      revision: otherRevision,
    });
    expect(list(changed).at(-1)?.answers).toEqual([]);
    expect(update(changed, completion)).toBe(changed);
    const removed = update(changed, { kind: "remove", questionId: revision });
    expect(update(removed, { ...completion, revision: otherRevision })).toBe(removed);
    expect(() =>
      update(state, { ...completion, answers: [{ ...answer, quote: "Nieistniejący cytat." }] }),
    ).toThrow();
  });
});
