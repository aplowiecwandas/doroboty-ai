import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { BackLink } from "@/components/back-link";
import { ProcessTimeline } from "@/components/process-timeline";
import { RecordSheet } from "@/components/record-sheet";
import { CvAttachment } from "./cv-attachment";
import { MatchScore } from "./match-score";
import { stageLabels, type Application, type Stage } from "./model";
import type { VerificationCitation } from "./verification-questions";

type RecordEvent = { stage: Stage; at: string; note?: string };
type EvidenceTab = "weryfikacja" | "rozmowa";
type EvidenceApi = {
  showCitation: (citation: VerificationCitation) => void;
  openTab: (tab: EvidenceTab) => void;
};
const dateFormat = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeStyle: "short",
});

function MaterialText({ text, citation }: { text: string; citation?: VerificationCitation }) {
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    mark.current?.focus({ preventScroll: true });
    mark.current?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [citation]);

  const start = citation ? text.indexOf(citation.quote) : -1;
  if (!citation || start === -1) return text;
  return (
    <>
      {text.slice(0, start)}
      <mark className="record-citation-highlight" ref={mark} tabIndex={-1}>
        {citation.quote}
      </mark>
      {text.slice(start + citation.quote.length)}
    </>
  );
}

/** Role controllers authorize the record and project the history before rendering. */
export function ApplicationRecord({
  application,
  companyName,
  audience,
  history,
  statusRef,
  evidence,
  children,
  footer,
}: {
  application: Pick<
    Application,
    "candidateId" | "candidateName" | "jobTitle" | "stage" | "answer" | "cv" | "score" | "summary"
  >;
  companyName: string;
  audience: "candidate" | "employer";
  history: RecordEvent[];
  statusRef?: Ref<HTMLSpanElement>;
  evidence?: {
    portfolio?: { title: string; text: string };
    summary: ReactNode;
    verification: (api: EvidenceApi) => ReactNode;
    interview: (api: EvidenceApi) => ReactNode;
  };
  children?: ReactNode;
  footer?: ReactNode;
}) {
  const candidate = audience === "candidate";
  const title = candidate ? application.jobTitle : application.candidateName;
  const context = candidate ? application.candidateName : application.jobTitle;
  const submitted = history[0];
  const [activeSection, setActiveSection] = useState<string>(
    evidence ? "weryfikacja" : "exampleApplicationAnswer",
  );
  const [citation, setCitation] = useState<VerificationCitation>();
  const portfolio = evidence?.portfolio;
  const sheetRef = useRef<HTMLDivElement>(null);

  const api: EvidenceApi = {
    showCitation(next) {
      setActiveSection(next.sourceField);
      setCitation({ ...next });
    },
    openTab(tab) {
      setActiveSection(tab);
      setCitation(undefined);
      sheetRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    },
  };

  function materialText(sourceField: VerificationCitation["sourceField"], text: string) {
    return (
      <MaterialText
        text={text}
        citation={citation?.sourceField === sourceField ? citation : undefined}
      />
    );
  }

  const materialSections = [
    {
      value: "exampleApplicationAnswer",
      label: "Odpowiedź",
      content: (
        <>
          <h3>Przesłana aplikacja</h3>
          <p>{materialText("exampleApplicationAnswer", application.answer)}</p>
        </>
      ),
    },
    {
      value: "cv",
      label: "CV",
      content: (
        <>
          <h3>CV z momentu aplikowania</h3>
          <CvAttachment
            candidateId={application.candidateId}
            fallbackText={application.cv}
            textContent={portfolio ? materialText("cv", application.cv) : undefined}
            layout="row"
            preview
          />
        </>
      ),
    },
    ...(portfolio
      ? [
          {
            value: "examplePortfolioDescription",
            label: "Portfolio",
            content: (
              <>
                <h3>{portfolio.title}</h3>
                <p>{materialText("examplePortfolioDescription", portfolio.text)}</p>
              </>
            ),
          },
        ]
      : []),
  ];

  const timeline = (
    <ProcessTimeline
      items={history.map((event, index) => ({
        id: `${index}-${event.at}`,
        title: stageLabels[event.stage],
        dateTime: event.at,
        content: event.note || undefined,
      }))}
    />
  );

  return (
    <article className={`recruiting-record${evidence ? " recruiting-record--evidence" : ""}`}>
      <header className="recruiting-header">
        <nav aria-label="Ścieżka nawigacji" className="record-breadcrumb">
          <BackLink to={candidate ? "/app/aplikacje" : "/app/kandydaci"}>
            {candidate ? "Moje aplikacje" : "Kandydaci"}
          </BackLink>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1>{title}</h1>
        <div className="record-meta">
          <span>
            {context} · {companyName}
          </span>
          <span className="record-stage" tabIndex={-1} ref={statusRef}>
            {stageLabels[application.stage]}
          </span>
          {candidate ? (
            <>
              <MatchScore score={application.score} />
              {submitted && (
                <span>
                  Złożona:{" "}
                  <time dateTime={submitted.at}>{dateFormat.format(new Date(submitted.at))}</time>
                </span>
              )}
            </>
          ) : (
            <span className="record-text-match">
              <MatchScore score={application.score} />
              <span className="record-text-match__note">
                Dopasowanie tekstu – nie służy do oceny kompetencji
              </span>
              {submitted && (
                <span className="record-text-match__date">
                  Złożona:{" "}
                  <time dateTime={submitted.at}>{dateFormat.format(new Date(submitted.at))}</time>
                </span>
              )}
            </span>
          )}
        </div>
        {evidence?.summary}
      </header>

      {evidence ? (
        <div className="recruiting-layout recruiting-layout--evidence">
          <div className="recruiting-main" ref={sheetRef}>
            <RecordSheet
              label="Weryfikacja i materiały kandydata"
              activeSection={activeSection}
              onSectionChange={(section) => {
                setActiveSection(section);
                setCitation(undefined);
              }}
              sections={[
                { value: "weryfikacja", label: "Weryfikacja", content: evidence.verification(api) },
                { value: "rozmowa", label: "Rozmowa", content: evidence.interview(api) },
                ...materialSections.map((section) => ({
                  ...section,
                  content: <div className="material-card">{section.content}</div>,
                })),
              ]}
            />
          </div>
          <aside className="recruiting-decision" aria-label="Decyzja i notatka">
            <section className="recruiting-decision__card" aria-labelledby="decision-heading">
              <h2 id="decision-heading">Decyzja</h2>
              {children}
              {footer}
            </section>
            <details className="recruiting-decision__more">
              <summary>Historia procesu</summary>
              {timeline}
            </details>
            <details className="recruiting-decision__more">
              <summary>Podsumowanie profilu</summary>
              <p>{application.summary}</p>
            </details>
          </aside>
        </div>
      ) : (
        <div className="recruiting-layout">
          <RecordSheet
            label={candidate ? "Twoja wysłana aplikacja" : "Materiały kandydata"}
            sections={materialSections}
            footer={footer}
          >
            {children}
          </RecordSheet>
          <aside className="recruiting-margin" aria-label="Historia i podsumowanie">
            <section aria-labelledby="process-heading">
              <h2 id="process-heading">Historia procesu</h2>
              {timeline}
            </section>
            <section className="record-summary" aria-labelledby="summary-heading">
              <h2 id="summary-heading">Podsumowanie</h2>
              <p>{application.summary}</p>
            </section>
          </aside>
        </div>
      )}
    </article>
  );
}
