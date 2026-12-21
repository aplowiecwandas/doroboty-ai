import { currentPerson, type Application, type State } from "./model";
import {
  offerVerificationQuestions,
  resolveVerificationAnswer,
  unavailableVerificationAnswer,
  verificationExampleDataLabel,
  verificationJobId,
  verificationMaterials,
  verificationQuestionHeading,
} from "./verification-questions";

export const candidateOverviewSegment = "przeglad-kandydatow";
export const candidateOverviewPath = (jobId: string) =>
  `/app/oferty/${jobId}/${candidateOverviewSegment}`;

const byName = new Intl.Collator("pl", { sensitivity: "base" });
const surname = (name: string) => name.split(/\s+/).at(-1) ?? name;

function hasExampleMaterials(application: Application) {
  return (
    application.jobId === verificationJobId &&
    application.exampleDataLabel === verificationExampleDataLabel &&
    verificationMaterials.some(
      ({ candidateId, materials }) =>
        candidateId === application.candidateId &&
        materials.cv.text.trim() === application.cv &&
        materials.exampleApplicationAnswer.text.trim() === application.answer,
    )
  );
}

export function getEvidenceOverview(state: State, jobId: string) {
  const person = currentPerson(state);
  if (person?.role !== "employer") return null;
  const job = state.jobs.find((item) => item.id === jobId && item.companyId === person.companyId);
  if (!job) return null;

  const currentQuestions = offerVerificationQuestions(state.verificationQuestions, job.id);
  const questions = currentQuestions.filter((question) => question.accepted);
  const pendingQuestions = currentQuestions.filter((question) => !question.accepted);
  const rankedRows = state.applications
    .filter(
      (application) => application.jobId === job.id && application.companyId === job.companyId,
    )
    .map((application) => {
      const { id, candidateName, stage } = application;
      const eligible = hasExampleMaterials(application);
      const cells = questions.map((question) => ({
        questionId: question.id,
        answer: eligible
          ? resolveVerificationAnswer(question, application.candidateId)
          : unavailableVerificationAnswer,
      }));
      const confirmed = cells.filter(
        ({ answer }) =>
          answer.status !== "unavailable" && answer.response.evidence === "potwierdzone",
      ).length;
      return { row: { id, candidateName, stage, cells }, confirmed };
    });

  rankedRows.sort(
    (a, b) =>
      b.confirmed - a.confirmed ||
      byName.compare(surname(a.row.candidateName), surname(b.row.candidateName)) ||
      byName.compare(a.row.candidateName, b.row.candidateName) ||
      a.row.id.localeCompare(b.row.id),
  );
  return {
    job: { id: job.id, title: job.title, hasExampleMaterials: job.id === verificationJobId },
    questions: questions.map((question) => ({
      id: question.id,
      text: question.text,
      heading: verificationQuestionHeading(question),
    })),
    pendingQuestions: pendingQuestions.map(({ id, text }) => ({ id, text })),
    rows: rankedRows.map(({ row }) => row),
  };
}
