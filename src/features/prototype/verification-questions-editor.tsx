import { Toast } from "@base-ui/react/toast";
import { Tooltip } from "@base-ui/react/tooltip";
import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { Check, Pencil, Trash2, X, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { usePrototype } from "./store";
import { VerificationQuestionPicker } from "./verification-question-picker";
import {
  availableVerificationSuggestions,
  generatedAnswersSchema,
  maxVerificationQuestionLength,
  maxVerificationQuestions,
  missingVerificationAnswer,
  offerVerificationQuestions,
  verificationEndpoint,
  verificationJobId,
  verificationMaterials,
  verificationTextSchema,
  type NewQuestionSource,
  type RemovedVerificationQuestion,
} from "./verification-questions";
import "./verification-questions.css";

type Draft = { questionId: string; text: string };

function QuestionAction({
  label,
  icon: Icon,
  ...buttonProps
}: Pick<ComponentProps<typeof Button>, "disabled" | "onClick" | "ref"> & {
  label: string;
  icon: LucideIcon;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        disabled={buttonProps.disabled}
        render={
          <Button
            {...buttonProps}
            type="button"
            variant="ghost"
            size="icon-xs"
            className="pointer-coarse:size-10"
            aria-label={label}
          />
        }
      >
        <Icon className="size-4" aria-hidden="true" />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-50">
          <Tooltip.Popup className="rounded-[var(--gui-radius-xs)] bg-foreground px-2 py-1 text-[length:var(--gui-text-xs)] text-background">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function VerificationQuestionsEditor({ jobId }: { jobId: string }) {
  return (
    <Toast.Provider limit={1} timeout={0}>
      <VerificationQuestionsContent jobId={jobId} />
    </Toast.Provider>
  );
}

function VerificationQuestionsContent({ jobId }: { jobId: string }) {
  const { state, run } = usePrototype();
  const toast = Toast.useToastManager<RemovedVerificationQuestion>();
  const headingId = useId();
  const fieldId = useId();
  const questions = offerVerificationQuestions(state.verificationQuestions, jobId);
  const acceptedCount = questions.filter((question) => question.accepted).length;
  const sampleOffer = jobId === verificationJobId;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState<Record<string, string>>({});
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pickerFocusRef = useRef<HTMLElement>(null);
  const editRefs = useRef(new Map<string, HTMLButtonElement>());
  const hasDraft = draft !== null;

  useEffect(() => {
    if (hasDraft) inputRef.current?.focus();
  }, [hasDraft]);

  function focusOnQuestion(questionId: string | null) {
    requestAnimationFrame(() => {
      const target = questionId ? editRefs.current.get(questionId) : pickerFocusRef.current;
      (target ?? pickerFocusRef.current)?.focus();
    });
  }

  function closeDraft(questionId: string | null) {
    setDraft(null);
    focusOnQuestion(questionId);
  }

  async function generate(questionId: string, revision: string, question: string) {
    setPending((before) => ({ ...before, [questionId]: revision }));
    try {
      const response = await fetch(verificationEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, question }),
        signal: AbortSignal.timeout(27_000),
      });
      if (!response.ok) return;
      const data = await response.json();
      const parsed = generatedAnswersSchema.safeParse(data?.answers);
      if (parsed.success && parsed.data.length > 0) {
        run({
          type: "verification_question",
          jobId,
          change: { kind: "answers", questionId, revision, answers: parsed.data },
        });
      }
    } catch {
      // The saved question already represents the missing-answer state.
    } finally {
      setPending((before) => {
        if (before[questionId] !== revision) return before;
        const next = { ...before };
        delete next[questionId];
        return next;
      });
    }
  }

  function saveDraft() {
    if (!draft) return;
    const parsed = verificationTextSchema.safeParse(draft.text);
    if (!parsed.success) return;
    const original = questions.find((question) => question.id === draft.questionId);
    if (original?.text === parsed.data) {
      closeDraft(original.id);
      if (
        sampleOffer &&
        original.revision &&
        original.answers.length < verificationMaterials.length &&
        pending[original.id] !== original.revision
      ) {
        void generate(original.id, original.revision, original.text);
      }
      return;
    }
    const revision = crypto.randomUUID();
    const saved = run({
      type: "verification_question",
      jobId,
      change: { kind: "edit", questionId: draft.questionId, text: parsed.data, revision },
    });
    if (!saved) return;
    closeDraft(draft.questionId);
    if (sampleOffer) void generate(draft.questionId, revision, parsed.data);
  }

  function addQuestion(text: string, source: NewQuestionSource) {
    const revision = crypto.randomUUID();
    const saved = run({
      type: "verification_question",
      jobId,
      change: { kind: "add", text, source, revision },
    });
    if (saved && sampleOffer) void generate(revision, revision, text);
    return saved;
  }

  function remove(questionId: string, index: number) {
    const removed = {
      question: questions[index],
      index,
      beforeId: questions[index - 1]?.id,
      afterId: questions[index + 1]?.id,
    };
    if (run({ type: "verification_question", jobId, change: { kind: "remove", questionId } })) {
      toast.add({ id: "removed-verification-question", title: "Usunięto pytanie", data: removed });
      focusOnQuestion((questions[index + 1] ?? questions[index - 1])?.id ?? null);
    }
  }

  function restore(toastId: string, removed: RemovedVerificationQuestion) {
    if (run({ type: "verification_question", jobId, change: { kind: "restore", removed } })) {
      toast.close(toastId);
      focusOnQuestion(removed.question.id);
    }
  }

  function setAcceptance(questionId: string, accepted: boolean) {
    if (
      run({
        type: "verification_question",
        jobId,
        change: { kind: accepted ? "accept" : "unaccept", questionId },
      })
    )
      focusOnQuestion(questionId);
  }

  function renderEditor(current: Draft) {
    return (
      <div className="verification-questions__editor">
        <label className="sr-only" htmlFor={fieldId}>
          Treść pytania weryfikacyjnego
        </label>
        <Textarea
          id={fieldId}
          ref={inputRef}
          rows={2}
          className="min-h-20"
          value={current.text}
          maxLength={maxVerificationQuestionLength}
          onChange={(event) => setDraft({ ...current, text: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeDraft(current.questionId);
            }
          }}
        />
        <div className="verification-questions__actions">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => closeDraft(current.questionId)}
          >
            Anuluj
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!verificationTextSchema.safeParse(current.text).success}
            onClick={saveDraft}
          >
            Zapisz pytanie
          </Button>
        </div>
      </div>
    );
  }

  return (
    <section className="verification-questions" aria-labelledby={headingId}>
      <div className="verification-questions__layout">
        <div className="verification-questions__guide">
          <div className="verification-questions__heading">
            <h2 id={headingId}>Pytania weryfikacyjne</h2>
            <Badge variant="outline" className="border border-current" role="status">
              {acceptedCount} z {questions.length} zaakceptowane
            </Badge>
          </div>
          <p>
            Te pytania sprawdzimy w materiałach każdego kandydata. Ocena dotyczy tego, co
            potwierdzają materiały – nie jest oceną kompetencji ani decyzją rekrutacyjną.
          </p>
          <p className="verification-questions__notice">
            {sampleOffer
              ? "Wersja testowa – odpowiedzi na własne i zmienione pytania generuje AI wyłącznie na podstawie materiałów kandydata"
              : "Wersja testowa – odpowiedzi AI są dostępne dla oferty przykładowej"}
          </p>
        </div>
        <div className="verification-questions__content">
          {questions.length > 0 && (
            <ul className="verification-questions__list" aria-label="Pytania dodane do oferty">
              {questions.map((question, index) => {
                const textId = `${headingId}-pytanie-${index}`;
                const isEditing = draft?.questionId === question.id;
                const generationStatus = question.revision
                  ? pending[question.id] === question.revision
                    ? "Przygotowywanie odpowiedzi…"
                    : question.answers.length === verificationMaterials.length
                      ? "Odpowiedzi przygotowane"
                      : question.answers.length
                        ? "Część odpowiedzi jest dostępna"
                        : missingVerificationAnswer
                  : "";
                return (
                  <li key={question.id} className="verification-questions__row">
                    <div className="verification-questions__row-header">
                      <div className="verification-questions__row-label">
                        <h3>Pytanie {index + 1}</h3>
                        {question.accepted && <Badge>Zaakceptowane</Badge>}
                        {question.source === "employer" && (
                          <span className="verification-questions__origin">Twoje pytanie</span>
                        )}
                        {question.source === "suggestion" && (
                          <span className="verification-questions__origin">Z podpowiedzi</span>
                        )}
                      </div>
                      {!isEditing && (
                        <div
                          className="verification-questions__row-actions"
                          role="group"
                          aria-labelledby={textId}
                        >
                          <Tooltip.Provider delay={300}>
                            {question.accepted ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                aria-label="Cofnij akceptację"
                                disabled={hasDraft}
                                onClick={() => setAcceptance(question.id, false)}
                              >
                                Cofnij
                              </Button>
                            ) : (
                              <QuestionAction
                                label="Zaakceptuj"
                                icon={Check}
                                disabled={hasDraft}
                                onClick={() => setAcceptance(question.id, true)}
                              />
                            )}
                            <QuestionAction
                              label="Edytuj"
                              icon={Pencil}
                              disabled={hasDraft}
                              ref={(button) => {
                                if (button) editRefs.current.set(question.id, button);
                                else editRefs.current.delete(question.id);
                              }}
                              onClick={() =>
                                setDraft({ questionId: question.id, text: question.text })
                              }
                            />
                            <QuestionAction
                              label="Usuń"
                              icon={Trash2}
                              disabled={hasDraft}
                              onClick={() => remove(question.id, index)}
                            />
                          </Tooltip.Provider>
                        </div>
                      )}
                    </div>
                    {isEditing ? renderEditor(draft) : <p id={textId}>{question.text}</p>}
                    <div className="verification-questions__status" role="status">
                      {generationStatus}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <VerificationQuestionPicker
            suggestions={availableVerificationSuggestions(jobId, questions)}
            remaining={maxVerificationQuestions - questions.length}
            editing={hasDraft}
            hasQuestions={questions.length > 0}
            focusRef={pickerFocusRef}
            onAdd={addQuestion}
          />
          {questions.length >= maxVerificationQuestions && (
            <p>Osiągnięto limit {maxVerificationQuestions} pytań.</p>
          )}
        </div>
      </div>
      <Toast.Portal>
        <Toast.Viewport
          className="verification-questions__toast-viewport"
          aria-label="Powiadomienia o pytaniach"
        >
          {toast.toasts.map((item) => (
            <Toast.Root key={item.id} toast={item} className="verification-questions__toast">
              <Toast.Title render={<span />} />
              <Toast.Action
                render={<Button type="button" variant="outline" size="xs" />}
                disabled={!item.data}
                onClick={() => item.data && restore(item.id, item.data)}
              >
                Cofnij
              </Toast.Action>
              <Toast.Close
                aria-label="Zamknij powiadomienie"
                aria-hidden={false}
                render={<Button type="button" variant="outline" size="icon-xs" />}
              >
                <X aria-hidden="true" />
              </Toast.Close>
            </Toast.Root>
          ))}
        </Toast.Viewport>
      </Toast.Portal>
    </section>
  );
}
