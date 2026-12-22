import { describe, expect, it } from "vitest";
import { getEvidenceOverview } from "./evidence-overview";
import { initialState, transition, type Action, type State } from "./model";
import {
  groundedVerificationAnswers,
  missingVerificationAnswer,
  verificationJobId,
  verificationMaterials,
} from "./verification-questions";

const employer = () =>
  transition(initialState(), { type: "select_person", id: "employer-brightlabs" });
const overview = (state: State) => getEvidenceOverview(state, verificationJobId)!;
type Change = Extract<Action, { type: "verification_question" }>["change"];
const updateQuestion = (state: State, change: Change) =>
  transition(state, { type: "verification_question", jobId: verificationJobId, change });
const acceptPrepared = (state: State) =>
  overview(state).pendingQuestions.reduce(
    (current, { id }) => updateQuestion(current, { kind: "accept", questionId: id }),
    state,
  );
const candidateAnna = "application-anna-ai-operations";
const revision = "8ae47d76-f9b2-48c7-952b-1b9c025b9cd7";
const editedRevision = "ef5b91e5-cf62-441d-842e-86a69ffefe1e";

describe("offer evidence overview", () => {
  it("scopes the overview to the role, offer owner and applications of this offer", () => {
    expect(getEvidenceOverview(initialState(), verificationJobId)).toBeNull();
    for (const id of ["candidate-anna", "employer-northstar", "operator"]) {
      expect(
        getEvidenceOverview(
          transition(initialState(), { type: "select_person", id }),
          verificationJobId,
        ),
      ).toBeNull();
    }
    const state = employer();
    expect(getEvidenceOverview(state, "missing-offer")).toBeNull();
    const otherOffer = getEvidenceOverview(state, state.jobs[0].id)!;
    expect(otherOffer.questions).toHaveLength(0);
    expect(otherOffer.rows.map((row) => row.candidateName)).toEqual(["Marek Nowak"]);
    expect(overview(state).rows).toHaveLength(3);
  });

  it("only includes accepted questions and orders confirmed evidence first with surname ties", () => {
    const state = employer();
    expect(overview(state).questions).toEqual([]);
    expect(overview(state).pendingQuestions).toHaveLength(4);
    const accepted = acceptPrepared(state);
    accepted.applications.reverse();
    const result = overview(accepted);
    expect(result.questions.map((question) => question.id)).toEqual([
      "process-context",
      "personal-contribution",
      "outcome",
      "quality-and-errors",
    ]);
    expect(result.questions.map((question) => question.heading)).toEqual([
      "Proces",
      "Własny wkład",
      "Rezultat",
      "Jakość",
    ]);
    expect(result.pendingQuestions).toEqual([]);
    expect(result.rows.map((row) => row.candidateName)).toEqual([
      "Anna Kowalska",
      "Julia Krawczyk",
      "Paweł Mazur",
    ]);
    expect(result.rows[0]).not.toHaveProperty("score");
    expect(result.rows[1].cells[2].answer).toMatchObject({
      status: "prepared",
      response: { rating: "Słaba", evidence: "niepewne" },
    });
    expect(result.rows[2].cells[3].answer).toMatchObject({
      status: "prepared",
      response: {
        rating: "Słaba",
        evidence: "niepewne",
        quote: "Sprawdzałem, czy odpowiedzi AI są poprawne.",
      },
    });
  });

  it("shows edited and added questions and uses saved results only for the current text", () => {
    const state = acceptPrepared(employer());
    const withOwn = updateQuestion(state, {
      kind: "add",
      revision,
      text: "Jak potwierdzono poprawność?",
    });
    const edited = updateQuestion(withOwn, {
      kind: "edit",
      questionId: "process-context",
      revision: editedRevision,
      text: "Jakie ścieżki rozpisano?",
    });
    const before = overview(edited);
    expect(before.questions[0].text).toBe("Jakie ścieżki rozpisano?");
    expect(before.questions[0].heading).not.toBe("Proces");
    expect(before.questions.at(-1)?.text).toBe("Jak potwierdzono poprawność?");
    expect(before.questions.at(-1)?.heading).toBe("Potwierdzono poprawność");
    expect(before.rows[0].cells[0].answer).toMatchObject({
      status: "unavailable",
      message: missingVerificationAnswer,
    });
    const saved = updateQuestion(edited, {
      kind: "answers",
      questionId: revision,
      revision,
      answers: groundedVerificationAnswers([
        {
          candidateId: "candidate-julia",
          rating: "Mocna",
          evidence: "potwierdzone",
          sourceField: "cv",
          quote: "Nieistniejący cytat.",
        },
        {
          candidateId: "candidate-pawel",
          rating: "Słaba",
          evidence: "potwierdzone",
          sourceField: "exampleApplicationAnswer",
          quote: verificationMaterials[2].materials.exampleApplicationAnswer.text.split(".")[0],
          rationale: "Materiały zawierają krótki opis.",
          followUpQuestions: ["Jak wyglądał proces?", "Co dało się sprawdzić?"],
          aspects: {
            ownContribution: "✗",
            outcome: "✗",
            context: "✓",
            verifiability: "✗",
            fit: "✓",
          },
        },
      ]),
    });
    const result = overview(saved);
    expect(result.rows.map((row) => row.candidateName)).toEqual([
      "Anna Kowalska",
      "Paweł Mazur",
      "Julia Krawczyk",
    ]);
    expect(result.rows[1].cells.at(-1)?.answer).toMatchObject({
      status: "generated",
      response: { evidence: "potwierdzone", source: "Odpowiedź w aplikacji" },
    });
    expect(result.rows[2].cells.at(-1)?.answer).toMatchObject({
      status: "generated",
      response: { rating: "Brak odpowiedzi", evidence: "brak dowodu", quote: null, source: null },
    });
    expect(result.rows[0].cells.at(-1)?.answer).toMatchObject({ status: "unavailable" });
    expect(
      overview(updateQuestion(saved, { kind: "remove", questionId: revision })).questions,
    ).toHaveLength(4);
  });

  it("shortens an employer question and shows it below the table when acceptance is undone", () => {
    const text = "Jak sprawdzono poprawność odpowiedzi po wdrożeniu w różnych zespołach?";
    const added = updateQuestion(employer(), { kind: "add", revision, text });
    expect(overview(added).questions).toEqual([
      { id: revision, text, heading: "Sprawdzono poprawność…" },
    ]);
    const unaccepted = overview(updateQuestion(added, { kind: "unaccept", questionId: revision }));
    expect(unaccepted.questions).toEqual([]);
    expect(unaccepted.pendingQuestions).toContainEqual({ id: revision, text });
  });

  it("reads the current process stage but does not attribute sample evidence to changed materials", () => {
    const state = transition(acceptPrepared(employer()), {
      type: "stage",
      applicationId: candidateAnna,
      stage: "reviewed",
      note: "",
    });
    expect(overview(state).rows[0].stage).toBe("reviewed");
    const application = state.applications.find((item) => item.id === candidateAnna)!;
    application.answer = "Inna przykładowa odpowiedź w zaimportowanym scenariuszu.";
    const row = overview(state).rows.find((item) => item.id === candidateAnna)!;
    expect(row.cells.every(({ answer }) => answer.status === "unavailable")).toBe(true);
  });
});
