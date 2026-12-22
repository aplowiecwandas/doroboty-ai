import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowRight, Table2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { FormSelect } from "@/components/ui/form-select";
import { cn } from "@/lib/utils";
import {
  categoryLabels,
  functionLabels,
  remoteLabels,
  seniorityLabels,
  contractLabels,
} from "@/features/jobs/presentation";
import { currentPerson, jobSchema } from "./model";
import { usePrototype } from "./store";
import { Field } from "./workspace";
import { Empty, NotFound, PageTitle } from "./shell";
import { candidateOverviewPath } from "./evidence-overview";
import { candidateOverviewTitle } from "./verification-questions";
import { VerificationQuestionsEditor } from "./verification-questions-editor";
import "./offer-editor.css";

const offerListAction = cn(
  buttonVariants({ variant: "outline", size: "xs" }),
  "min-h-9 rounded-full px-3 pointer-coarse:min-h-10",
);

function EvidenceOverviewLink({ jobId, compact = false }: { jobId: string; compact?: boolean }) {
  return (
    <Link
      to={candidateOverviewPath(jobId)}
      className={
        compact
          ? cn(
              offerListAction,
              "bg-[var(--gui-color-1-transparent)] [--control-hover-bg:var(--gui-color-1)]",
            )
          : buttonVariants({ variant: "outline", size: "sm" })
      }
    >
      {compact && <Table2 className="size-3.5" aria-hidden="true" />}
      {candidateOverviewTitle}
    </Link>
  );
}

export function EmployerJobs() {
  const { state } = usePrototype();
  const person = currentPerson(state)!;
  const jobs = state.jobs.filter((x) => x.companyId === person.companyId);
  return (
    <>
      <PageTitle
        action={
          <Link to="/app/oferty/nowa" className={buttonVariants()}>
            Dodaj ofertę
          </Link>
        }
      >
        Moje oferty
      </PageTitle>
      <div className="space-y-4">
        {jobs.length ? (
          jobs.map((job) => (
            <article key={job.id} className="prototype-panel">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div>
                  <Link
                    className="text-xl font-semibold text-[var(--gui-link)]"
                    to={`/app/oferty/${job.id}`}
                  >
                    {job.title}
                  </Link>
                  <p className="mt-3 text-muted-foreground">
                    {state.applications.filter((x) => x.jobId === job.id).length} aplikacji ·{" "}
                    {job.publicationStatus === "published" ? "Opublikowana" : "Szkic"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <EvidenceOverviewLink jobId={job.id} compact />
                  <Link to={`/oferty/${job.slug}`} className={offerListAction}>
                    Zobacz ofertę <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))
        ) : (
          <Empty>Nie masz jeszcze ofert. Dodaj pierwszą ofertę.</Empty>
        )}
      </div>
    </>
  );
}
export function EmployerJobEditor() {
  const { id } = useParams();
  const { state, run } = usePrototype();
  const person = currentPerson(state)!;
  const navigate = useNavigate();
  const existing = state.jobs.find((x) => x.id === id && x.companyId === person.companyId);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [source, setSource] = useState(existing?.sourceBrief ?? "");
  const [generated, setGenerated] = useState(existing?.generatedDescription ?? "");
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");
  if (id !== "nowa" && !existing) return <NotFound />;
  function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!approved) {
      setError("Zatwierdź opis przed publikacją.");
      return;
    }
    const data = new FormData(e.currentTarget);
    const newId = existing?.id ?? crypto.randomUUID();
    const parsed = jobSchema.safeParse({
      id: newId,
      slug: existing?.slug ?? `oferta-${newId}`,
      companyId: person.companyId,
      title,
      summary,
      description,
      sourceBrief: source,
      generatedDescription: generated,
      category: data.get("category"),
      function: data.get("function"),
      remoteStatus: data.get("remoteStatus"),
      locations: [String(data.get("location")).trim()],
      seniority: data.get("seniority"),
      contract: data.get("contract"),
      salaryMin: data.get("salaryMin") ? Number(data.get("salaryMin")) : undefined,
      salaryMax: data.get("salaryMax") ? Number(data.get("salaryMax")) : undefined,
      salaryCurrency: existing?.salaryCurrency ?? "PLN",
      salaryPeriod: existing?.salaryPeriod ?? "month",
      salaryKind: existing?.salaryKind ?? "gross",
      coordinates: (
        {
          warszawa: { latitude: 52.2297, longitude: 21.0122 },
          kraków: { latitude: 50.0647, longitude: 19.945 },
          wrocław: { latitude: 51.1079, longitude: 17.0385 },
          gdańsk: { latitude: 54.352, longitude: 18.6466 },
          poznań: { latitude: 52.4064, longitude: 16.9252 },
        } as Record<string, { latitude: number; longitude: number }>
      )[String(data.get("location")).trim().toLocaleLowerCase("pl")],
      publicationStatus: "published",
      publishedAt: existing?.publishedAt ?? new Date().toISOString(),
      expiryAt: existing?.expiryAt ?? "2099-12-31T23:59:59.000Z",
      verificationStatus: "employer_verified",
    });
    if (
      !parsed.success ||
      (parsed.data.salaryMin !== undefined &&
        parsed.data.salaryMax !== undefined &&
        parsed.data.salaryMin > parsed.data.salaryMax)
    ) {
      setError(
        "Sprawdź formularz: tytuł, lokalizacja, podsumowanie (min. 10 znaków), opis (min. 30 znaków) i widełki wynagrodzenia.",
      );
      return;
    }
    if (run({ type: "publish", job: parsed.data })) navigate("/app/oferty");
  }
  const conditions = [
    ["category", "Kategoria", categoryLabels, existing?.category ?? "build"],
    ["function", "Funkcja", functionLabels, existing?.function ?? "engineering"],
    ["remoteStatus", "Tryb pracy", remoteLabels, existing?.remoteStatus ?? "hybrid"],
    ["seniority", "Poziom", seniorityLabels, existing?.seniority ?? "mid"],
    ["contract", "Umowa", contractLabels, existing?.contract ?? "employment"],
  ] as const;
  return (
    <>
      <PageTitle action={existing && <EvidenceOverviewLink jobId={existing.id} />}>
        {existing ? "Edytuj ofertę" : "Nowa oferta"}
      </PageTitle>
      <form className="offer-editor" onSubmit={publish}>
        <div className="offer-editor__main">
          <section className="form-card" aria-labelledby="offer-content-heading">
            <header className="form-card__header">
              <h2 id="offer-content-heading">Treść oferty</h2>
              <p>To zobaczą kandydaci. Na tej podstawie przygotujemy też pytania weryfikacyjne.</p>
            </header>
            <div className="form-row">
              <label className="form-row__label" htmlFor="offer-title">
                Nazwa stanowiska
              </label>
              <Input
                id="offer-title"
                required
                maxLength={200}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setApproved(false);
                }}
              />
            </div>
            <div className="form-row">
              <div className="form-row__label">
                <label htmlFor="offer-brief">Brief</label>
                <span>Kogo szukasz i do jakiego zadania? AI przygotuje z tego opis.</span>
              </div>
              <div className="form-row__value">
                <Textarea
                  id="offer-brief"
                  aria-label="Brief — kogo szukasz i do jakiego zadania?"
                  maxLength={12000}
                  value={source}
                  placeholder="Np. Szukamy osoby, która usprawni obsługę zgłoszeń…"
                  onChange={(e) => {
                    setSource(e.target.value);
                    setGenerated("");
                    setApproved(false);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="form-row__inline-action"
                  disabled={source.trim().length < 20 || title.trim().length < 3}
                  onClick={() => {
                    setGenerated(
                      `${title}\n\nO roli\n${source.trim().slice(0, 10000)}\n\nJak pracujemy\nŁączymy potrzeby użytkowników, odpowiedzialne wykorzystanie AI i mierzalne efekty.\n\nProces rekrutacji\nPrześlij aplikację i opowiedz o projekcie, w którym Twoje decyzje wpłynęły na wynik.`,
                    );
                    setApproved(false);
                  }}
                >
                  Przygotuj opis z AI
                </Button>
                {generated && (
                  <div className="form-proposal">
                    <p className="form-proposal__label">Propozycja opisu</p>
                    <p className="form-proposal__text">{generated}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDescription(generated);
                        if (!summary) setSummary(source.slice(0, 180));
                        setApproved(false);
                      }}
                    >
                      Użyj propozycji
                    </Button>
                  </div>
                )}
              </div>
            </div>
            <div className="form-row">
              <div className="form-row__label">
                <label htmlFor="offer-summary">Krótkie podsumowanie</label>
                <span>Jedno, dwa zdania na liście ofert.</span>
              </div>
              <Textarea
                id="offer-summary"
                required
                minLength={10}
                maxLength={12000}
                rows={2}
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  setApproved(false);
                }}
              />
            </div>
            <div className="form-row">
              <div className="form-row__label">
                <label htmlFor="offer-description">Opis oferty</label>
                <span>Pełna treść widoczna na stronie oferty.</span>
              </div>
              <Textarea
                id="offer-description"
                className="form-row__long"
                required
                minLength={30}
                maxLength={12000}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setApproved(false);
                }}
              />
            </div>
          </section>

          {existing && <VerificationQuestionsEditor key={existing.id} jobId={existing.id} />}

          <section className="form-card" aria-labelledby="offer-conditions-heading">
            <header className="form-card__header">
              <h2 id="offer-conditions-heading">Warunki</h2>
              <p>Filtry i informacje widoczne przy ofercie.</p>
            </header>
            <div className="form-grid">
              {conditions.map(([name, label, values, value]) => (
                <div key={name} className="form-grid__field">
                  <span className="form-grid__label">{label}</span>
                  <FormSelect
                    name={name}
                    ariaLabel={label}
                    defaultValue={value}
                    options={Object.entries(values).map(([value, label]) => ({ value, label }))}
                  />
                </div>
              ))}
              <div className="form-grid__field">
                <label className="form-grid__label" htmlFor="offer-location">
                  Lokalizacja
                </label>
                <Input
                  id="offer-location"
                  name="location"
                  required
                  maxLength={200}
                  defaultValue={existing?.locations.join(" / ") ?? "Warszawa"}
                />
              </div>
              <div className="form-grid__field">
                <label className="form-grid__label" htmlFor="offer-salary-min">
                  Wynagrodzenie od (PLN brutto / mies.)
                </label>
                <Input
                  id="offer-salary-min"
                  name="salaryMin"
                  type="number"
                  min="0"
                  defaultValue={existing?.salaryMin}
                />
              </div>
              <div className="form-grid__field">
                <label className="form-grid__label" htmlFor="offer-salary-max">
                  Wynagrodzenie do (PLN brutto / mies.)
                </label>
                <Input
                  id="offer-salary-max"
                  name="salaryMax"
                  type="number"
                  min="0"
                  defaultValue={existing?.salaryMax}
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="offer-editor__aside" aria-label="Publikacja">
          <section className="form-card form-card--aside" aria-labelledby="offer-publish-heading">
            <h2 id="offer-publish-heading">Publikacja</h2>
            <p className="form-card__muted">
              {existing
                ? "Oferta jest opublikowana. Zmiany zapiszą się po ponownej publikacji."
                : "Sprawdź treść i opublikuj ofertę."}
            </p>
            <label className="offer-editor__approve">
              <Checkbox
                checked={approved}
                onCheckedChange={setApproved}
                aria-label="Zatwierdzam treść oferty"
              />
              <span>Zatwierdzam treść oferty do publikacji.</span>
            </label>
            {error && (
              <p role="alert" className="error-message">
                {error}
              </p>
            )}
            <Button type="submit" disabled={!approved}>
              Opublikuj ofertę
            </Button>
          </section>
        </aside>
      </form>
    </>
  );
}

export function CompanyEditor() {
  const { state, run } = usePrototype();
  const person = currentPerson(state)!;
  const company = state.companies.find((x) => x.id === person.companyId)!;
  const [message, setMessage] = useState("");
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (
      run({
        type: "company",
        name: String(data.get("name")),
        description: String(data.get("description")),
      })
    )
      setMessage("Dane firmy zostały zapisane.");
  }
  return (
    <>
      <PageTitle>Twoja organizacja</PageTitle>
      <form className="prototype-panel prototype-form" onSubmit={save}>
        <Field label="Nazwa firmy">
          <Input name="name" required maxLength={200} defaultValue={company.name} />
        </Field>
        <Field label="Opis firmy">
          <Textarea name="description" maxLength={12000} defaultValue={company.description} />
        </Field>
        <Button type="submit">Zapisz dane firmy</Button>
        {message && <p role="status">{message}</p>}
        <Link className="text-[var(--gui-link)]" to={`/firmy/${company.slug}`}>
          Zobacz profil firmy
        </Link>
      </form>
    </>
  );
}
