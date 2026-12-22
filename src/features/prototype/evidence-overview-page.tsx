import { Collapsible } from "@base-ui/react/collapsible";
import { ArrowRight, Check, ChevronDown, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { BackLink } from "@/components/back-link";
import { Button } from "@/components/ui/button";
import { getApplicationEvidence } from "./application-evidence";
import { getEvidenceOverview } from "./evidence-overview";
import { MatchScore } from "./match-score";
import { stageLabels, type Stage } from "./model";
import { NotFound } from "./shell";
import { usePrototype } from "./store";
import {
  candidateOverviewTestNotice,
  candidateOverviewTitle,
  verificationAssessmentNotice,
  verificationEvidenceScale,
  verificationRatingScale,
} from "./verification-questions";
import "./evidence-overview.css";

type Overview = NonNullable<ReturnType<typeof getEvidenceOverview>>;
type Row = Overview["rows"][number];
type CellAnswer = Row["cells"][number]["answer"];

const orderingNote =
  "Kolejność: liczba wymagań potwierdzonych w materiałach. To nie jest ocena osoby.";
const invitable: Stage[] = ["submitted", "reviewed"];
const undecided: Stage[] = ["submitted", "reviewed"];

function AssessmentScale({ title, scale }: { title: string; scale: Record<string, string> }) {
  return (
    <div>
      <h3>{title}</h3>
      <dl>
        {Object.entries(scale).map(([label, explanation]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{explanation}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function EvidenceStatus({ answer }: { answer: CellAnswer }) {
  if (answer.status === "unavailable")
    return (
      <span className="overview-status" data-evidence="brak dowodu">
        Brak odpowiedzi
      </span>
    );
  return (
    <span className="overview-status" data-evidence={answer.response.evidence}>
      {answer.response.rating} · {answer.response.evidence}
      {answer.status === "generated" && <span className="overview-status__ai">AI</span>}
    </span>
  );
}

function firstGap(row: Row, overview: Overview) {
  for (const [index, cell] of row.cells.entries()) {
    const { answer } = cell;
    if (answer.status === "unavailable")
      return { topic: overview.questions[index].heading, question: overview.questions[index].text };
    if (answer.response.evidence !== "potwierdzone")
      return {
        topic: overview.questions[index].heading,
        question: answer.response.followUpQuestions[0] ?? overview.questions[index].text,
      };
  }
  return null;
}

function InviteAction({ row }: { row: Row }) {
  const { run } = usePrototype();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  if (row.stage === "interview_invited")
    return (
      <span className="overview-invited">
        <Check aria-hidden="true" /> Zaproszono na rozmowę
      </span>
    );
  if (!invitable.includes(row.stage)) return null;

  function invite() {
    setError("");
    const note = "Zaproszenie z przeglądu kandydatów.";
    const reviewed =
      row.stage === "reviewed" ||
      run({ type: "stage", applicationId: row.id, stage: "reviewed", note: "" });
    if (
      !reviewed ||
      !run({ type: "stage", applicationId: row.id, stage: "interview_invited", note })
    ) {
      setError("Nie udało się zapisać zaproszenia.");
      return;
    }
    setConfirming(false);
  }

  return confirming ? (
    <div className="overview-confirm" role="group" aria-label={`Zaproszenie: ${row.candidateName}`}>
      <span>Zaprosić na rozmowę?</span>
      <Button type="button" size="sm" onClick={invite}>
        Tak, zaproś
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
        Anuluj
      </Button>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
    </div>
  ) : (
    <Button type="button" size="sm" onClick={() => setConfirming(true)}>
      Zaproś na rozmowę
    </Button>
  );
}

function CandidateCard({ row, overview }: { row: Row; overview: Overview }) {
  const { state } = usePrototype();
  const application = state.applications.find((item) => item.id === row.id);
  const details = application ? getApplicationEvidence(state, application) : null;
  const highlights = details?.differentiators ?? [];
  const open = row.cells.length - row.confirmed;
  const gap = firstGap(row, overview);
  const detailsPath = `/app/kandydaci/${row.id}`;
  const headingId = `candidate-${row.id}`;

  return (
    <article className="overview-card" aria-labelledby={headingId}>
      <header className="overview-card__head">
        <div className="overview-card__identity">
          <h2 id={headingId}>
            <Link to={detailsPath}>{row.candidateName}</Link>
          </h2>
          <div className="overview-card__meta">
            <span className="overview-card__stage">{stageLabels[row.stage]}</span>
            {application && <MatchScore score={application.score} />}
            <span className="overview-card__muted">Dopasowanie tekstu, nie ocena kompetencji</span>
          </div>
        </div>
        <div className="overview-card__actions">
          <InviteAction row={row} />
          <Link to={detailsPath} className="overview-card__details">
            Szczegóły <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="overview-card__body">
        <section className="overview-card__requirements" aria-label="Wymagania z oferty">
          <h3>
            Wymagania z oferty
            <span>
              {row.confirmed} z {row.cells.length} potwierdzone
              {open > 0 && ` · ${open} do dopytania`}
            </span>
          </h3>
          <ul>
            {row.cells.map(({ questionId, answer }, index) => (
              <li key={questionId}>
                <span title={overview.questions[index].text}>
                  {overview.questions[index].heading}
                </span>
                <EvidenceStatus answer={answer} />
              </li>
            ))}
          </ul>
        </section>

        <div className="overview-card__aside">
          <section aria-label="Wyróżniki">
            <h3>Wyróżnia się</h3>
            {highlights.length > 0 ? (
              <ul className="overview-card__highlights">
                {highlights.map((item) => (
                  <li key={item.title}>
                    <Sparkles aria-hidden="true" />
                    {item.title}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="overview-card__muted">W materiałach nie widać wyróżników.</p>
            )}
          </section>
          <section aria-label="Najpierw dopytaj">
            <h3>Najpierw dopytaj</h3>
            {gap ? (
              <p className="overview-card__question">
                <span>{gap.topic}:</span> {gap.question}
              </p>
            ) : (
              <p className="overview-card__muted">Materiały potwierdzają wszystkie wymagania.</p>
            )}
          </section>
        </div>
      </div>
    </article>
  );
}

export function EvidenceOverviewPage() {
  const { id } = useParams();
  const { state } = usePrototype();
  const overview = id ? getEvidenceOverview(state, id) : null;
  if (!overview) return <NotFound />;
  const offerPath = `/app/oferty/${overview.job.id}`;
  const hasRows = overview.questions.length > 0 && overview.rows.length > 0;
  const hasAnyQuestions = overview.questions.length > 0 || overview.pendingQuestions.length > 0;
  const waiting = overview.rows.filter((row) => undecided.includes(row.stage)).length;
  const invited = overview.rows.filter((row) => row.stage === "interview_invited").length;

  return (
    <div className="evidence-overview">
      <BackLink to={offerPath}>Wróć do oferty</BackLink>
      <Collapsible.Root className="overview-header">
        <div className="overview-header__top">
          <div>
            <h1>{candidateOverviewTitle}</h1>
            <p className="overview-header__offer">{overview.job.title}</p>
          </div>
          <Collapsible.Trigger render={<Button type="button" variant="ghost" size="sm" />}>
            Jak oceniamy? <ChevronDown aria-hidden="true" />
          </Collapsible.Trigger>
        </div>
        <Collapsible.Panel className="overview-scales">
          <AssessmentScale title="Siła odpowiedzi w materiałach" scale={verificationRatingScale} />
          <AssessmentScale title="Etykiety dowodu" scale={verificationEvidenceScale} />
        </Collapsible.Panel>
        <dl className="overview-summary" aria-label="Podsumowanie oferty">
          <div>
            <dt>Kandydaci</dt>
            <dd>{overview.rows.length}</dd>
          </div>
          <div data-tone="accent">
            <dt>Czeka na decyzję</dt>
            <dd>{waiting}</dd>
          </div>
          <div>
            <dt>Zaproszeni na rozmowę</dt>
            <dd>{invited}</dd>
          </div>
        </dl>
        <p className="overview-header__notice">
          {verificationAssessmentNotice}
          {overview.job.hasExampleMaterials && <> {candidateOverviewTestNotice}.</>}
          {hasRows && <> {orderingNote}</>}
        </p>
      </Collapsible.Root>

      {hasRows && (
        <div className="overview-list">
          {overview.rows.map((row) => (
            <CandidateCard key={row.id} row={row} overview={overview} />
          ))}
        </div>
      )}

      {(!hasAnyQuestions || overview.rows.length === 0) && (
        <section className="overview-empty">
          {!hasAnyQuestions && (
            <p>
              W tej ofercie nie ma pytań weryfikacyjnych.{" "}
              <Link className="underline" to={offerPath}>
                Przejdź do edycji oferty
              </Link>
            </p>
          )}
          {overview.rows.length === 0 && <p>Na tę ofertę nie wpłynęły jeszcze aplikacje.</p>}
        </section>
      )}

      {overview.pendingQuestions.length > 0 && (
        <section className="overview-pending" aria-label="Pytania do akceptacji">
          <h2>Pytania do akceptacji</h2>
          <p className="overview-card__muted">
            Te pytania nie są jeszcze sprawdzane w materiałach kandydatów.
          </p>
          <ul>
            {overview.pendingQuestions.map((question) => (
              <li key={question.id}>
                <p>{question.text}</p>
                <Link
                  to={offerPath}
                  aria-label={`Zaakceptuj w ofercie, aby sprawdzić to pytanie: ${question.text}`}
                >
                  Zaakceptuj w ofercie <ArrowRight aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
