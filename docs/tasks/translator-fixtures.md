# Competency Translator sample data

## Intent

Prepare synthetic candidate evidence for one AI role so a recruiter can compare a clearly evidenced contribution, a team-level claim with unclear ownership, and a profile with no described work. Keep the change in fixtures and state only; do not build screens or imply a live AI assessment.

## Acceptance criteria

- Select one marketplace AI offer and record why its responsibilities support evidence-based questions.
- Seed three fictional candidate profiles and submitted applications for that offer, each explicitly labelled as prototype example data.
- Store four offer-derived questions, transparent assessment criteria, candidate-by-question evaluations, exact source quotes, candidate-level known/unknown summaries, and eight prepared recruiter-panel prompts with an answer for each candidate.
- Keep response rating separate from evidence status; use “Brak odpowiedzi” with “brak dowodu” when the topic is absent, and label any nearest fragment as non-evidence.
- Add and run a quote-literalness check against candidate materials.
- Bump the browser-local storage key so the new baseline state loads in existing browsers.
- Update the behavior register. Do not change product screens.

## Review notes

Offer selected: AI Operations Specialist. Its description asks for process mapping with exceptions, small automations and result checks, a manual error path, and adoption support. These duties make it possible to distinguish an evidenced contribution and quality check from a collective implementation claim or a list of tools.
