import { useId, useRef, useState, type RefObject } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  maxOwnVerificationQuestionLength,
  ownVerificationTextSchema,
  type NewQuestionSource,
} from "./verification-questions";

export function VerificationQuestionPicker({
  suggestions,
  remaining,
  editing,
  hasQuestions,
  focusRef,
  onAdd,
}: {
  suggestions: string[];
  remaining: number;
  editing: boolean;
  hasQuestions: boolean;
  focusRef: RefObject<HTMLElement | null>;
  onAdd: (question: string, source: NewQuestionSource) => boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const panelId = useId();
  const customId = useId();
  const customRef = useRef<HTMLTextAreaElement>(null);
  const suggestionRefs = useRef(new Map<string, HTMLButtonElement>());
  const disabled = editing || remaining <= 0;
  const open = !hasQuestions || expanded;
  const customText = ownVerificationTextSchema.safeParse(custom);

  function add(question: string, source: NewQuestionSource, nextSuggestion?: string) {
    if (disabled || !onAdd(question, source)) return;
    setExpanded(true);
    if (source === "employer") setCustom("");
    setMessage(`Dodano pytanie: ${question}`);
    requestAnimationFrame(() => {
      const next = nextSuggestion ? suggestionRefs.current.get(nextSuggestion) : null;
      const target = remaining > 1 ? (next ?? customRef.current) : focusRef.current;
      target?.focus({ preventScroll: true });
    });
  }

  return (
    <div className="verification-questions__picker">
      {hasQuestions && (
        <Button
          ref={(element) => {
            focusRef.current = element;
          }}
          type="button"
          variant="ghost"
          size="sm"
          className="verification-questions__toggle"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setExpanded(!open)}
        >
          {open ? "Ukryj inne pytania" : "Pokaż inne pytania"}
          <ChevronDown className={open ? "rotate-180" : undefined} aria-hidden="true" />
        </Button>
      )}
      {open && (
        <div id={panelId} className="verification-questions__picker-panel">
          <h3
            tabIndex={hasQuestions ? undefined : -1}
            ref={
              hasQuestions
                ? undefined
                : (element) => {
                    focusRef.current = element;
                  }
            }
          >
            Gotowe podpowiedzi
          </h3>
          {suggestions.length ? (
            <ul className="verification-questions__suggestions">
              {suggestions.map((question, index) => (
                <li key={question} className="verification-questions__suggestion">
                  <span>{question}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="verification-questions__add"
                    aria-label={`Dodaj pytanie: ${question}`}
                    ref={(button) => {
                      if (button) suggestionRefs.current.set(question, button);
                      else suggestionRefs.current.delete(question);
                    }}
                    disabled={disabled}
                    onClick={() =>
                      add(question, "suggestion", suggestions[index + 1] ?? suggestions[index - 1])
                    }
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Dodaj
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Wszystkie podpowiedzi są już na liście.</p>
          )}
          <div className="verification-questions__custom">
            <label htmlFor={customId}>Lub wpisz własne pytanie</label>
            <Textarea
              ref={customRef}
              id={customId}
              rows={2}
              className="min-h-16"
              maxLength={maxOwnVerificationQuestionLength}
              placeholder="Np. Z jakimi narzędziami do automatyzacji pracował(a) i jak długo?"
              value={custom}
              disabled={disabled}
              onChange={(event) => setCustom(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Dodaj własne pytanie"
              disabled={disabled || !customText.success}
              onClick={() => customText.success && add(customText.data, "employer")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Dodaj
            </Button>
          </div>
        </div>
      )}
      <p className="sr-only" role="status">
        {message}
      </p>
    </div>
  );
}
