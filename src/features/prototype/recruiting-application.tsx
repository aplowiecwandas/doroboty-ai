import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getApplicationEvidence } from "./application-evidence";
import {
  emptyInterviewState,
  EvidenceSummary,
  InterviewTab,
  VerificationTab,
  type InterviewState,
} from "./application-evidence-panel";
import { ApplicationRecord } from "./application-record";
import { nextStages, stageLabels, type Application } from "./model";
import { usePrototype } from "./store";

const maxNoteLength = 12_000;

export function RecruitingApplication({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const [note, setNote] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [interviewByApplication, setInterviewByApplication] = useState<
    Record<string, InterviewState>
  >({});
  const interviewState = interviewByApplication[application.id] ?? emptyInterviewState;
  const setInterviewState = (update: (state: InterviewState) => InterviewState) =>
    setInterviewByApplication((all) => ({
      ...all,
      [application.id]: update(all[application.id] ?? emptyInterviewState),
    }));
  const statusRef = useRef<HTMLSpanElement>(null);
  const pendingFocus = useRef(false);
  const company = state.companies.find((item) => item.id === application.companyId);
  const availableStages = nextStages[application.stage];
  const details = getApplicationEvidence(state, application);
  const noteItems = new Set(note.split("\n").map((line) => line.trim().replace(/^(?:• |- )/, "")));

  function addToNote(text: string) {
    if (!availableStages.length || noteItems.has(text)) return;
    const separator = note && !note.endsWith("\n") ? "\n" : "";
    const updated = `${note}${separator}• ${text}`;
    if (updated.length > maxNoteLength) {
      setAnnouncement("Skróć notatkę, aby dodać kolejne pytanie.");
      return;
    }
    setNote(updated);
    setAnnouncement("Dodano do notatki rekrutacyjnej.");
  }

  useLayoutEffect(() => {
    if (pendingFocus.current) {
      statusRef.current?.focus();
      pendingFocus.current = false;
    }
  }, [application.stage]);

  const noteActions = { canAdd: availableStages.length > 0, items: noteItems, add: addToNote };

  return (
    <>
      <ApplicationRecord
        key={application.id}
        application={application}
        companyName={company?.name ?? ""}
        audience="employer"
        history={application.events}
        statusRef={statusRef}
        evidence={
          details
            ? {
                portfolio: details.portfolio,
                summary: <EvidenceSummary details={details} />,
                verification: ({ showCitation, openTab }) => (
                  <VerificationTab
                    details={details}
                    showCitation={showCitation}
                    openTab={openTab}
                  />
                ),
                interview: () => (
                  <InterviewTab
                    details={details}
                    note={noteActions}
                    state={interviewState}
                    setState={setInterviewState}
                  />
                ),
              }
            : undefined
        }
        footer={
          availableStages.length > 0 ? (
            <>
              <p className="record-caption">Notatka zapisze się w historii po zmianie etapu.</p>
              <div className="record-actions">
                {availableStages.map((stage) => (
                  <Button
                    key={stage}
                    variant={stage === "rejected" ? "outline" : "default"}
                    onClick={() => {
                      if (run({ type: "stage", applicationId: application.id, stage, note })) {
                        setNote("");
                        setAnnouncement(`Zapisano etap: ${stageLabels[stage]}.`);
                        pendingFocus.current = true;
                      }
                    }}
                  >
                    {stageLabels[stage]}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="record-caption">
              {stageLabels[application.stage]}. Brak kolejnych działań w tym procesie.
            </p>
          )
        }
      >
        {availableStages.length > 0 ? (
          <>
            <h3>
              <label htmlFor="recruiting-note">Notatka rekrutacyjna</label>
            </h3>
            <p className="record-caption" id="recruiting-note-hint">
              Widoczna tylko pracodawcy w tym scenariuszu.
            </p>
            <Textarea
              id="recruiting-note"
              aria-label="Notatka rekrutacyjna (widoczna pracodawcy)"
              aria-describedby="recruiting-note-hint"
              maxLength={maxNoteLength}
              rows={5}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Co warto sprawdzić w rozmowie?"
            />
          </>
        ) : null}
      </ApplicationRecord>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
