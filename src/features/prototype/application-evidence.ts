import translator from "./data/translator.json" with { type: "json" };
import { getEvidenceOverview, getExampleVerificationMaterials } from "./evidence-overview";
import type { Application, State } from "./model";

export function getApplicationEvidence(state: State, application: Application) {
  const overview = getEvidenceOverview(state, application.jobId);
  if (!overview) return null;
  const index = overview.rows.findIndex(({ id }) => id === application.id);
  const row = overview.rows[index];
  if (!row) return null;

  const example = getExampleVerificationMaterials(application);
  const candidate = translator.candidates.find(
    ({ candidateId }) => candidateId === example?.candidateId,
  );
  const description = state.jobs.find(({ id }) => id === overview.job.id)?.description ?? "";
  return {
    jobId: overview.job.id,
    confirmed: row.confirmed,
    questions: overview.questions.map((question, column) => ({
      ...question,
      answer: row.cells[column].answer,
    })),
    hasPendingQuestions: overview.pendingQuestions.length > 0,
    previousId: overview.rows[index - 1]?.id,
    nextId: overview.rows[index + 1]?.id,
    portfolio: example?.materials.examplePortfolioDescription,
    differentiators:
      candidate?.differentiators.filter(({ offerExcerpt }) => description.includes(offerExcerpt)) ??
      [],
    opening: candidate?.differentiatorOpening ?? {
      topic: "jeden przykład pracy związanej z tą ofertą",
      question: "Co udało Ci się zrobić samodzielnie w projekcie związanym z tą rolą?",
    },
  };
}

export type ApplicationEvidence = NonNullable<ReturnType<typeof getApplicationEvidence>>;
