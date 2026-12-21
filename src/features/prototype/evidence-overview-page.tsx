import { Collapsible } from "@base-ui/react/collapsible";
import { Tooltip } from "@base-ui/react/tooltip";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getEvidenceOverview } from "./evidence-overview";
import { stageLabels } from "./model";
import { Empty, NotFound } from "./shell";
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
type CellAnswer = Overview["rows"][number]["cells"][number]["answer"];
type Selection = { applicationId: string; questionId: string };

const orderingNote =
  "Kolejność: liczba wymagań potwierdzonych w materiałach. To nie jest ocena osoby.";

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

function EvidenceLabel({ answer }: { answer: Exclude<CellAnswer, { status: "unavailable" }> }) {
  return (
    <Badge
      variant="outline"
      className="evidence-overview__label"
      data-evidence={answer.response.evidence}
    >
      {answer.response.evidence}
    </Badge>
  );
}

function QuestionHeader({ heading, text }: { heading: string; text: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="evidence-overview__question-header"
          />
        }
        aria-label={`${heading}: ${text}`}
      >
        {heading}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup className="max-w-xs rounded-[var(--gui-radius-xs)] bg-foreground px-3 py-2 text-sm text-background max-sm:max-w-64">
            {text}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function EvidenceDetails({ answer }: { answer: CellAnswer }) {
  if (answer.status === "unavailable") return <p>{answer.message}</p>;
  const { rating, evidence, rationale, quote, source, followUpQuestions } = answer.response;
  return (
    <div className="evidence-overview__detail-body">
      <div className="evidence-overview__detail-material">
        <div className="evidence-overview__metadata">
          <strong>{rating}</strong>
          <EvidenceLabel answer={answer} />
        </div>
        {evidence !== "brak dowodu" && quote && source && (
          <>
            <blockquote>{quote}</blockquote>
            <p className="evidence-overview__source">Źródło: {source}</p>
          </>
        )}
        {evidence !== "potwierdzone" && <p>{rationale}</p>}
      </div>
      <div className="evidence-overview__follow-ups">
        <h3>O co dopytać</h3>
        <ul>
          {followUpQuestions.map((question, index) => (
            <li key={index}>{question}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function EvidenceMatrix({ overview }: { overview: Overview }) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const matrix = useRef<HTMLDivElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const detailId = useId();
  const instructionsId = useId();
  const selectedQuestion = overview.questions.find(
    (question) => question.id === selection?.questionId,
  );
  const selectedRow = overview.rows.find((row) => row.id === selection?.applicationId);
  const selectedCell = selectedRow?.cells.find((cell) => cell.questionId === selectedQuestion?.id);
  const detailOpen = !!(selectedRow && selectedQuestion && selectedCell);

  useEffect(() => {
    if (selection && detailOpen) detailHeading.current?.focus();
  }, [selection, detailOpen]);

  function closeDetails() {
    setSelection(null);
    (trigger.current?.isConnected ? trigger.current : matrix.current)?.focus();
  }

  return (
    <>
      <p className="sr-only" id={instructionsId}>
        Wybierz komórkę, aby otworzyć szczegóły pod tabelą. Przy większej liczbie pytań tabelę można
        przewijać poziomo.
      </p>
      <div
        ref={matrix}
        className="evidence-overview__matrix"
        tabIndex={0}
        role="region"
        aria-label="Tabela przeglądu kandydatów"
        aria-describedby={instructionsId}
      >
        <table style={{ "--evidence-questions": overview.questions.length } as CSSProperties}>
          <caption className="sr-only">
            Przegląd materiałów kandydatów według zaakceptowanych pytań oferty
          </caption>
          <thead>
            <tr>
              <th scope="col">Kandydat</th>
              <Tooltip.Provider delay={300}>
                {overview.questions.map((question) => (
                  <th scope="col" key={question.id}>
                    <QuestionHeader heading={question.heading} text={question.text} />
                  </th>
                ))}
              </Tooltip.Provider>
            </tr>
          </thead>
          <tbody>
            {overview.rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">
                  <strong>{row.candidateName}</strong>
                  <span className="evidence-overview__stage">{stageLabels[row.stage]}</span>
                  <Link
                    aria-label={`Szczegóły aplikacji: ${row.candidateName}`}
                    to={`/app/kandydaci/${row.id}`}
                  >
                    Szczegóły aplikacji
                  </Link>
                </th>
                {row.cells.map(({ questionId, answer }, index) => {
                  const selected =
                    row.id === selection?.applicationId && questionId === selection.questionId;
                  const description =
                    answer.status === "unavailable"
                      ? answer.message
                      : `${answer.response.rating}, ${answer.response.evidence}${answer.status === "generated" ? ", odpowiedź AI" : ""}`;
                  return (
                    <td key={questionId} data-selected={selected}>
                      <Button
                        type="button"
                        variant="ghost"
                        className="evidence-overview__cell"
                        aria-label={`${row.candidateName}, pytanie ${index + 1}. ${description}`}
                        aria-expanded={selected}
                        aria-controls={detailOpen ? detailId : undefined}
                        onClick={(event) => {
                          trigger.current = event.currentTarget;
                          if (selected) closeDetails();
                          else setSelection({ applicationId: row.id, questionId });
                        }}
                      >
                        {answer.status === "unavailable" ? (
                          <span className="evidence-overview__unavailable">{answer.message}</span>
                        ) : (
                          <>
                            <span className="evidence-overview__cell-rating">
                              <strong>{answer.response.rating}</strong>
                              {answer.status === "generated" && (
                                <Badge
                                  variant="outline"
                                  className="evidence-overview__ai"
                                  aria-hidden="true"
                                >
                                  AI
                                </Badge>
                              )}
                            </span>
                            <EvidenceLabel answer={answer} />
                          </>
                        )}
                      </Button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selectedQuestion && selectedRow && selectedCell && (
        <section
          id={detailId}
          aria-labelledby={`${detailId}-title`}
          className="prototype-panel evidence-overview__detail"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeDetails();
            }
          }}
        >
          <div className="evidence-overview__detail-heading">
            <div>
              <p>Wybrany dowód</p>
              <h2 id={`${detailId}-title`} ref={detailHeading} tabIndex={-1}>
                {selectedRow.candidateName} · Pytanie{" "}
                {overview.questions.indexOf(selectedQuestion) + 1}
              </h2>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={closeDetails}>
              Zamknij podgląd
            </Button>
          </div>
          <p className="evidence-overview__detail-question">{selectedQuestion.text}</p>
          <EvidenceDetails answer={selectedCell.answer} />
        </section>
      )}
    </>
  );
}

export function EvidenceOverviewPage() {
  const { id } = useParams();
  const { state } = usePrototype();
  const overview = id ? getEvidenceOverview(state, id) : null;
  if (!overview) return <NotFound />;
  const offerPath = `/app/oferty/${overview.job.id}`;
  const hasMatrix = overview.questions.length > 0 && overview.rows.length > 0;
  const hasAnyQuestions = overview.questions.length > 0 || overview.pendingQuestions.length > 0;

  return (
    <div className="evidence-overview">
      <BackLink to={offerPath}>Wróć do oferty</BackLink>
      <div className="evidence-overview__intro">
        <Collapsible.Root className="evidence-overview__assessment">
          <div className="evidence-overview__header">
            <div className="evidence-overview__heading">
              <h1>{candidateOverviewTitle}</h1>
              <p className="evidence-overview__offer-title">{overview.job.title}</p>
            </div>
            <Collapsible.Trigger render={<Button type="button" variant="outline" />}>
              Jak oceniamy? <ChevronDown aria-hidden="true" />
            </Collapsible.Trigger>
          </div>
          <Collapsible.Panel className="prototype-panel evidence-overview__scales">
            <AssessmentScale
              title="Siła odpowiedzi w materiałach"
              scale={verificationRatingScale}
            />
            <AssessmentScale title="Etykiety dowodu" scale={verificationEvidenceScale} />
          </Collapsible.Panel>
        </Collapsible.Root>
        {overview.job.hasExampleMaterials && (
          <Badge variant="secondary" className="max-w-full whitespace-normal text-left">
            {candidateOverviewTestNotice}
          </Badge>
        )}
        <p>{verificationAssessmentNotice}</p>
        {hasMatrix && <p>{orderingNote}</p>}
      </div>
      {hasMatrix && <EvidenceMatrix overview={overview} />}
      {(!hasAnyQuestions || overview.rows.length === 0) && (
        <Empty>
          {!hasAnyQuestions && (
            <p>
              W tej ofercie nie ma pytań weryfikacyjnych.{" "}
              <Link className="underline" to={offerPath}>
                Przejdź do edycji oferty
              </Link>
            </p>
          )}
          {overview.rows.length === 0 && <p>Na tę ofertę nie wpłynęły jeszcze aplikacje.</p>}
        </Empty>
      )}
      {overview.pendingQuestions.length > 0 && (
        <section
          className="prototype-panel evidence-overview__pending"
          aria-label="Pytania do akceptacji"
        >
          <h2>Pytania do akceptacji</h2>
          <ul>
            {overview.pendingQuestions.map((question) => (
              <li key={question.id}>
                <p>{question.text}</p>
                <Link
                  to={offerPath}
                  className="underline underline-offset-4"
                  aria-label={`Zaakceptuj w ofercie, aby sprawdzić to pytanie: ${question.text}`}
                >
                  Zaakceptuj w ofercie, aby sprawdzić to pytanie
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
