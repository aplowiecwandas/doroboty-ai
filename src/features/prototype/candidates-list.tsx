import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getApplicationEvidence } from "./application-evidence";
import { candidateOverviewPath } from "./evidence-overview";
import { MatchScore } from "./match-score";
import { currentPerson, stageLabels, type Application, type Stage } from "./model";
import { PageTitle } from "./shell";
import { usePrototype } from "./store";
import { candidateOverviewTitle } from "./verification-questions";
import "./candidates-list.css";

type Filter = "all" | "waiting" | "invited" | "closed";
const filterStages: Record<Exclude<Filter, "all">, Stage[]> = {
  waiting: ["submitted", "reviewed"],
  invited: ["interview_invited", "first_conversation_held", "continued", "hired"],
  closed: ["rejected", "withdrawn"],
};
const filterLabels: Record<Filter, string> = {
  all: "Wszyscy",
  waiting: "Czeka na decyzję",
  invited: "W rozmowach",
  closed: "Zakończone",
};
const dateFormat = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short" });

function applicationsLabel(count: number) {
  if (count === 1) return "aplikacja";
  const last = count % 10;
  const lastTwo = count % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "aplikacje" : "aplikacji";
}

const matches = (filter: Filter, stage: Stage) =>
  filter === "all" || filterStages[filter].includes(stage);

function CandidateRow({ application }: { application: Application }) {
  const { state } = usePrototype();
  const evidence = getApplicationEvidence(state, application);
  const submitted = application.events[0]?.at;
  const waiting = filterStages.waiting.includes(application.stage);
  return (
    <li>
      <Link to={`/app/kandydaci/${application.id}`} className="candidates-row">
        <span className="candidates-row__person">
          <span className="candidates-row__name">
            {application.candidateName}
            {application.stage === "submitted" && <span className="candidates-row__new">Nowa</span>}
          </span>
          <span className="candidates-row__summary">{application.summary}</span>
        </span>
        <span className="candidates-row__evidence">
          {evidence && evidence.questions.length > 0 ? (
            <>
              <span className="candidates-row__dots" aria-hidden="true">
                {evidence.questions.map((question) => (
                  <span
                    key={question.id}
                    data-evidence={
                      question.answer.status === "unavailable"
                        ? "brak dowodu"
                        : question.answer.response.evidence
                    }
                  />
                ))}
              </span>
              <span>
                {evidence.confirmed} z {evidence.questions.length} potwierdzone
                {evidence.differentiators.length > 0 && (
                  <span className="candidates-row__highlights">
                    {" "}
                    · <Sparkles aria-hidden="true" /> {evidence.differentiators.length}{" "}
                    {evidence.differentiators.length === 1 ? "wyróżnik" : "wyróżniki"}
                  </span>
                )}
              </span>
            </>
          ) : (
            <span className="candidates-row__muted">Bez pytań weryfikacyjnych</span>
          )}
        </span>
        <span className="candidates-row__score">
          <MatchScore score={application.score} />
        </span>
        <span className="candidates-row__stage" data-waiting={waiting || undefined}>
          {stageLabels[application.stage]}
        </span>
        <span className="candidates-row__date">
          {submitted && <time dateTime={submitted}>{dateFormat.format(new Date(submitted))}</time>}
          <ArrowRight aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

export function EmployerCandidatesPage() {
  const { state } = usePrototype();
  const person = currentPerson(state)!;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const own = state.applications.filter((item) => item.companyId === person.companyId);
  const search = query.toLocaleLowerCase("pl");
  const visible = own.filter(
    (item) =>
      matches(filter, item.stage) &&
      `${item.candidateName} ${item.jobTitle}`.toLocaleLowerCase("pl").includes(search),
  );
  const jobs = state.jobs.filter((job) => visible.some((item) => item.jobId === job.id));
  const count = (value: Filter) => own.filter((item) => matches(value, item.stage)).length;

  return (
    <div className="candidates-page">
      <PageTitle>Kandydaci</PageTitle>

      <div className="candidates-toolbar">
        <div className="candidates-filters" role="group" aria-label="Filtruj po etapie">
          {(Object.keys(filterLabels) as Filter[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              data-tone={value === "waiting" ? "accent" : undefined}
              onClick={() => setFilter(value)}
            >
              {filterLabels[value]}
              <span>{count(value)}</span>
            </button>
          ))}
        </div>
        <label className="candidates-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Szukaj kandydata lub oferty</span>
          <Input
            value={query}
            placeholder="Szukaj kandydata lub oferty"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      {jobs.length > 0 ? (
        jobs.map((job) => {
          const items = visible.filter((item) => item.jobId === job.id);
          const waiting = items.filter((item) => filterStages.waiting.includes(item.stage)).length;
          return (
            <section key={job.id} className="candidates-group" aria-labelledby={`job-${job.id}`}>
              <header className="candidates-group__head">
                <div>
                  <h2 id={`job-${job.id}`}>{job.title}</h2>
                  <p>
                    {items.length} {applicationsLabel(items.length)}
                    {waiting > 0 && ` · ${waiting} czeka na decyzję`}
                  </p>
                </div>
                <Link to={candidateOverviewPath(job.id)} className="candidates-group__link">
                  {candidateOverviewTitle} <ArrowRight aria-hidden="true" />
                </Link>
              </header>
              <div className="candidates-columns" aria-hidden="true">
                <span>Kandydat</span>
                <span>Materiały a wymagania</span>
                <span>Dopasowanie tekstu</span>
                <span>Etap</span>
                <span>Złożona</span>
              </div>
              <ul className="candidates-rows">
                {items.map((item) => (
                  <CandidateRow key={item.id} application={item} />
                ))}
              </ul>
            </section>
          );
        })
      ) : (
        <p className="candidates-empty">Brak aplikacji spełniających kryteria.</p>
      )}
      <div className="candidates-footnote">
        <ul className="candidates-legend" aria-label="Legenda kropek">
          <li>
            <span className="candidates-row__dots" aria-hidden="true">
              <span data-evidence="potwierdzone" />
            </span>
            potwierdzone
          </li>
          <li>
            <span className="candidates-row__dots" aria-hidden="true">
              <span data-evidence="niepewne" />
            </span>
            niepewne
          </li>
          <li>
            <span className="candidates-row__dots" aria-hidden="true">
              <span data-evidence="brak dowodu" />
            </span>
            brak dowodu
          </li>
        </ul>
        <p>
          Każda kropka to jedno zaakceptowane pytanie z oferty i to, co potwierdzają materiały
          kandydata – to nie jest ocena osoby. Match Score to dopasowanie tekstu i nie służy do
          oceny kompetencji.
        </p>
      </div>
    </div>
  );
}
