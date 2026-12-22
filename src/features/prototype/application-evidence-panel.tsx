import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  FolderOpen,
  MessageSquareText,
  Plus,
  X,
} from "lucide-react";
import { Link } from "react-router";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { ApplicationEvidence } from "./application-evidence";
import { candidateOverviewPath } from "./evidence-overview";
import {
  candidateOverviewTitle,
  verificationAspectLabels,
  verificationAssessmentNotice,
  verificationSourceField,
  type VerificationCitation,
} from "./verification-questions";
import "./application-evidence-panel.css";

export type ShowCitation = (citation: VerificationCitation) => void;
export type OpenTab = (tab: "weryfikacja" | "rozmowa") => void;
export type NoteActions = {
  canAdd: boolean;
  items: ReadonlySet<string>;
  add: (text: string) => void;
};

type Question = ApplicationEvidence["questions"][number];
type CitationInput = { quote: string; sourceField: string; source: string };

const isOpenEvidence = (question: Question) =>
  question.answer.status === "unavailable" || question.answer.response.evidence !== "potwierdzone";

function highlightLabel(count: number) {
  if (count === 1) return "wyróżnik";
  const last = count % 10;
  const lastTwo = count % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "wyróżniki" : "wyróżników";
}

/* ---------- Shared building blocks: one card, label | value rows ---------- */

function FactCard({
  id,
  title,
  caption,
  aside,
  children,
}: {
  id: string;
  title: string;
  caption?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="fact-card" aria-labelledby={id}>
      <header className="fact-card__header">
        <div>
          <h3 id={id}>{title}</h3>
          {caption && <p className="fact-card__caption">{caption}</p>}
        </div>
        {aside}
      </header>
      <div className="fact-card__rows">{children}</div>
    </section>
  );
}

function FactRow({
  label,
  meta,
  tone,
  children,
}: {
  label: ReactNode;
  meta?: ReactNode;
  tone?: "accent" | "muted";
  children: ReactNode;
}) {
  return (
    <div className="fact-row" data-tone={tone}>
      <div className="fact-row__label">
        {label}
        {meta && <div className="fact-row__meta">{meta}</div>}
      </div>
      <div className="fact-row__value">{children}</div>
    </div>
  );
}

const sourceIcons = {
  exampleApplicationAnswer: MessageSquareText,
  cv: FileText,
  examplePortfolioDescription: FolderOpen,
} as const;
const sourceShortLabels = {
  exampleApplicationAnswer: "Odpowiedź",
  cv: "CV",
  examplePortfolioDescription: "Portfolio",
} as const;

/** Candidate's own words: thin pink rule, quote, short source. Click opens the material. */
function Citation({
  quote,
  sourceField,
  source,
  showCitation,
}: CitationInput & { showCitation: ShowCitation }) {
  const field = verificationSourceField.safeParse(sourceField);
  const Icon = field.success ? sourceIcons[field.data] : MessageSquareText;
  const label = field.success ? sourceShortLabels[field.data] : source;
  return (
    <figure className="fact-quote">
      <blockquote>
        {field.success ? (
          <button
            type="button"
            className="fact-quote__link"
            title="Pokaż cytat w materiałach kandydata"
            onClick={() => showCitation({ sourceField: field.data, quote })}
          >
            „{quote}”
          </button>
        ) : (
          <>„{quote}”</>
        )}
      </blockquote>
      <figcaption title={source}>
        <Icon aria-hidden="true" />
        <span className="sr-only">Cytat kandydata, źródło: {source}</span>
        <span aria-hidden="true">{label}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- Header and side navigation ---------- */

export function EvidenceSummary({ details }: { details: ApplicationEvidence }) {
  const total = details.questions.length;
  const open = details.questions.filter(isOpenEvidence).length;
  const count = details.differentiators.length;
  return (
    <dl className="evidence-summary" aria-label="Podsumowanie weryfikacji">
      <div data-tone="confirmed">
        <dt>Potwierdzone w materiałach</dt>
        <dd>
          {details.confirmed}
          <span> z {total}</span>
        </dd>
      </div>
      <div>
        <dt>Do dopytania</dt>
        <dd>{open}</dd>
      </div>
      <div>
        <dt>{count === 1 ? "Wyróżnik" : "Wyróżniki"}</dt>
        <dd>
          {count}
          <span className="sr-only"> {highlightLabel(count)}</span>
        </dd>
      </div>
    </dl>
  );
}

export function EvidenceNavigation({ details }: { details: ApplicationEvidence }) {
  const { jobId, previousId, nextId } = details;
  return (
    <nav className="evidence-navigation" aria-label="Nawigacja po aplikacjach oferty">
      <BackLink to={candidateOverviewPath(jobId)}>{candidateOverviewTitle}</BackLink>
      <div>
        {previousId ? (
          <Link to={`/app/kandydaci/${previousId}`} className="back-link">
            <ArrowLeft size={17} aria-hidden="true" /> Poprzedni kandydat
          </Link>
        ) : (
          <span />
        )}
        {nextId && (
          <Link to={`/app/kandydaci/${nextId}`} className="back-link">
            Następny kandydat <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
}

/* ---------- Tab 1: Weryfikacja ---------- */

function EvidenceBadges({ question }: { question: Question }) {
  const { answer } = question;
  if (answer.status === "unavailable")
    return (
      <span className="fact-status" data-evidence="brak dowodu">
        Brak odpowiedzi
      </span>
    );
  return (
    <>
      <span className="fact-status" data-evidence={answer.response.evidence}>
        {answer.response.rating} · {answer.response.evidence}
      </span>
      {answer.status === "generated" && <Badge variant="secondary">AI</Badge>}
    </>
  );
}

function aspectSummary(aspects: Record<string, string>) {
  const label = (key: string) =>
    verificationAspectLabels[key as keyof typeof verificationAspectLabels] ?? key;
  const shown = Object.entries(aspects)
    .filter(([, mark]) => mark === "✓")
    .map(([key]) => label(key));
  const missing = Object.entries(aspects)
    .filter(([, mark]) => mark !== "✓")
    .map(([key]) => label(key));
  return { shown, missing };
}

export function VerificationTab({
  details,
  showCitation,
  openTab,
}: {
  details: ApplicationEvidence;
  showCitation: ShowCitation;
  openTab: OpenTab;
}) {
  const { questions, differentiators, opening, jobId } = details;
  return (
    <div className="evidence-stack">
      <FactCard
        id="application-differentiators-heading"
        title="Co wyróżnia kandydata"
        caption="Na tle tej oferty, na podstawie materiałów kandydata. Bez porównań z innymi osobami."
      >
        {differentiators.length > 0 ? (
          differentiators.map((item) => (
            <FactRow key={item.title} label={item.title} meta={<>Oferta: „{item.offerExcerpt}”</>}>
              <Citation {...item} showCitation={showCitation} />
              <p>{item.relevance}</p>
            </FactRow>
          ))
        ) : (
          <FactRow label="Brak wyróżników" tone="muted">
            <p>
              W materiałach nie widać wyróżników względem tej oferty – zapytaj o {opening.topic}.
            </p>
          </FactRow>
        )}
      </FactCard>

      <FactCard
        id="application-questions-heading"
        title="Pytania z oferty"
        caption={verificationAssessmentNotice}
      >
        {questions.length > 0 ? (
          questions.map((question) => {
            const { answer } = question;
            const aspects =
              answer.status !== "unavailable" && answer.response.aspects
                ? aspectSummary(answer.response.aspects)
                : null;
            return (
              <FactRow
                key={question.id}
                label={question.heading}
                meta={<EvidenceBadges question={question} />}
                tone={isOpenEvidence(question) ? "accent" : undefined}
              >
                <p className="fact-row__question">{question.text}</p>
                {answer.status === "unavailable" ? (
                  <p>{answer.message}</p>
                ) : (
                  <>
                    {answer.response.evidence !== "brak dowodu" &&
                      answer.response.quote &&
                      answer.response.sourceField &&
                      answer.response.source && (
                        <Citation
                          quote={answer.response.quote}
                          sourceField={answer.response.sourceField}
                          source={answer.response.source}
                          showCitation={showCitation}
                        />
                      )}
                    <p>{answer.response.rationale}</p>
                    {aspects && (
                      <ul className="fact-aspects" aria-label="Aspekty odpowiedzi">
                        {aspects.shown.map((label) => (
                          <li key={label} data-state="shown">
                            <span className="fact-aspects__icon" aria-hidden="true">
                              <Check />
                            </span>
                            {label}
                            <span className="sr-only">: pokazano w materiałach</span>
                          </li>
                        ))}
                        {aspects.missing.map((label) => (
                          <li key={label} data-state="missing">
                            <span className="fact-aspects__icon" aria-hidden="true">
                              <X />
                            </span>
                            {label}
                            <span className="sr-only">: brakuje w materiałach</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                {isOpenEvidence(question) && (
                  <button
                    type="button"
                    className="fact-row__action"
                    onClick={() => openTab("rozmowa")}
                  >
                    Dopytaj na rozmowie <ArrowRight aria-hidden="true" />
                  </button>
                )}
              </FactRow>
            );
          })
        ) : (
          <FactRow label="Brak pytań" tone="muted">
            <p>
              <Link className="fact-inline-link" to={`/app/oferty/${jobId}`}>
                {details.hasPendingQuestions
                  ? "Zaakceptuj pytania w ofercie"
                  : "Dodaj pytania w edycji oferty"}
              </Link>
              , aby sprawdzić je w materiałach.
            </p>
          </FactRow>
        )}
      </FactCard>
    </div>
  );
}

/* ---------- Tab 2: Rozmowa ---------- */

type InterviewItem = { id: string; question: string; topic: string; why: string };
type InterviewGroup = { id: string; title: string; hint: string; items: InterviewItem[] };

function interviewGroups(details: ApplicationEvidence): InterviewGroup[] {
  const gaps: InterviewItem[] = [];
  const strengths: InterviewItem[] = [];
  for (const question of details.questions) {
    const { answer } = question;
    if (answer.status === "unavailable") {
      gaps.push({
        id: `${question.id}-open`,
        question: question.text,
        topic: question.heading,
        why: answer.message,
      });
      continue;
    }
    const target = answer.response.evidence === "potwierdzone" ? strengths : gaps;
    answer.response.followUpQuestions.forEach((followUp, index) =>
      target.push({
        id: `${question.id}-${index}`,
        question: followUp,
        topic: question.heading,
        why: answer.response.rationale,
      }),
    );
  }
  const highlights: InterviewItem[] = details.differentiators.length
    ? details.differentiators.map((item) => ({
        id: `highlight-${item.title}`,
        question: item.followUpQuestion,
        topic: item.title,
        why: item.relevance,
      }))
    : [
        {
          id: "highlight-opening",
          question: details.opening.question,
          topic: "Pytanie otwierające",
          why: `W materiałach nie widać wyróżników względem tej oferty – zapytaj o ${details.opening.topic}.`,
        },
      ];
  return [
    {
      id: "gaps",
      title: "Luki do wyjaśnienia",
      hint: "Materiały odpowiadają częściowo albo wcale. Zacznij od tych pytań.",
      items: gaps,
    },
    {
      id: "highlights",
      title: "Wyróżniki do sprawdzenia",
      hint: "Sprawdź, czy to, co wyróżnia kandydata, potwierdza się w rozmowie.",
      items: highlights,
    },
    {
      id: "strengths",
      title: "Mocne strony",
      hint: "Materiały to potwierdzają. Dopytaj o szczegóły i własną rolę.",
      items: strengths,
    },
  ].filter((group) => group.items.length > 0);
}

export type InterviewItemState = { asked?: boolean; answer?: string; saved?: boolean };
export type InterviewState = {
  items: Record<string, InterviewItemState>;
  own: { id: string; question: string }[];
};
export const emptyInterviewState: InterviewState = { items: {}, own: [] };
type SetInterviewState = (update: (state: InterviewState) => InterviewState) => void;

function InterviewRow({
  item,
  note,
  value,
  update,
}: {
  item: InterviewItem;
  note: NoteActions;
  value: InterviewItemState;
  update: (patch: InterviewItemState) => void;
}) {
  const asked = Boolean(value.asked);
  const answer = value.answer ?? "";
  const text = answer.trim() ? `${item.question} — odpowiedź: ${answer.trim()}` : item.question;
  const saved = Boolean(value.saved) || note.items.has(text);
  const inputId = `interview-answer-${item.id}`;
  const checkId = `interview-asked-${item.id}`;
  return (
    <FactRow
      label={
        <span className="interview-check">
          <Checkbox
            id={checkId}
            checked={asked}
            onCheckedChange={(checked) => update({ asked: Boolean(checked) })}
            aria-label={`Zadane: ${item.question}`}
          />
          <span>{item.topic}</span>
        </span>
      }
      meta={asked ? "Zadane" : undefined}
    >
      <p className="interview-question" data-asked={asked || undefined}>
        {item.question}
      </p>
      <p className="fact-row__muted">Dlaczego pytać: {item.why}</p>
      {asked && (
        <div className="interview-answer">
          <label htmlFor={inputId}>Odpowiedź kandydata (krótko)</label>
          <Input
            id={inputId}
            value={answer}
            maxLength={300}
            onChange={(event) => update({ answer: event.target.value, saved: false })}
            placeholder="Np. 18 rozmów prowadzonych samodzielnie, wynik mierzony co tydzień"
          />
        </div>
      )}
      <button
        type="button"
        className="fact-row__action"
        disabled={!note.canAdd || saved}
        onClick={() => {
          note.add(text);
          update({ saved: true });
        }}
      >
        {saved ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
        {saved ? "Dodano do notatki" : "Dodaj do notatki"}
      </button>
    </FactRow>
  );
}

export function InterviewTab({
  details,
  note,
  state,
  setState,
}: {
  details: ApplicationEvidence;
  note: NoteActions;
  state: InterviewState;
  setState: SetInterviewState;
}) {
  const groups = interviewGroups(details);
  const [draft, setDraft] = useState("");
  const own: InterviewItem[] = state.own.map(({ id, question }) => ({
    id,
    question,
    topic: "Twoje pytanie",
    why: "dodane przez rekrutera.",
  }));
  const all = [
    ...groups,
    ...(own.length
      ? [{ id: "own", title: "Twoje pytania", hint: "Pytania dodane przez Ciebie.", items: own }]
      : []),
  ];
  const asked = Object.values(state.items).filter((item) => item.asked).length;
  const total = all.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <div className="evidence-stack">
      <div className="interview-intro">
        <p>
          Ściąga na rozmowę: od luk do mocnych stron. Zaznacz zadane pytanie, zapisz krótko
          odpowiedź i dodaj ją do notatki.
        </p>
        <p className="interview-progress">
          Zadane <strong>{asked}</strong> z {total}
        </p>
      </div>
      {!note.canAdd && (
        <p className="fact-card__caption">Notatka jest niedostępna na tym etapie.</p>
      )}
      {all.map((group, index) => (
        <FactCard
          key={group.id}
          id={`interview-${group.id}`}
          title={`${index + 1}. ${group.title}`}
          caption={group.hint}
        >
          {group.items.map((item) => (
            <InterviewRow
              key={item.id}
              item={item}
              note={note}
              value={state.items[item.id] ?? {}}
              update={(patch) =>
                setState((current) => ({
                  ...current,
                  items: { ...current.items, [item.id]: { ...current.items[item.id], ...patch } },
                }))
              }
            />
          ))}
        </FactCard>
      ))}
      <form
        className="interview-own"
        onSubmit={(event) => {
          event.preventDefault();
          const question = draft.trim();
          if (!question) return;
          setState((current) => ({
            ...current,
            own: [...current.own, { id: `own-${current.own.length}`, question }],
          }));
          setDraft("");
        }}
      >
        <label htmlFor="interview-own-question">Dodaj własne pytanie na rozmowę</label>
        <div>
          <Input
            id="interview-own-question"
            value={draft}
            maxLength={200}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Np. Jak wyglądała współpraca z inżynierem przy wdrożeniu?"
          />
          <Button type="submit" variant="outline" disabled={!draft.trim()}>
            <Plus aria-hidden="true" /> Dodaj
          </Button>
        </div>
      </form>
    </div>
  );
}
