# Employer application evidence

## Intent

Let the recruiter inspect the evidence for one application and collect interview questions in the existing note. Use the approved open reading layout in the Poster People record sheet.

## Acceptance criteria

- The employer sees a confirmed/to-follow-up count, offer-specific differentiators, open assessments for accepted questions, and same-offer navigation between the materials and note. Questions, answers and navigation order agree with the overview.
- Differentiators cite the offer and the submitted fictional materials. Each supported quote opens and highlights its source. Interview questions append to the existing note with its current save behavior and stage actions.
- Saved generated answers keep the AI marker, literal quote validation and unavailable fallback. Older local saves still load. The candidate view omits employer evidence and notes.
- Verify desktop and mobile reflow, keyboard focus, literal quotations, role boundaries and the standard local checks.

## Verification

- Formatting, lint, types, 45 unit tests, quote checks, baseline verification and the static build passed on Node 26. The aggregate command stopped at the reference kit's Node 24 requirement. Reference integrity, syntax, links and renderer tests passed when run separately without that requirement.
- All 43 browser journeys passed using the already installed Playwright Chromium headless shell. The new journeys cover open answers, all three source tabs, notes and stage history, same-offer navigation, candidate visibility and modeled AI responses. Provider requests were mocked.
- The rendered panel fit at 1280 and 375 pixels. An axe check of the panel found no serious or critical violations at either width.

## Reading hierarchy follow-up

- Highlight each verification question in a rounded Poster People fact surface. The box contains the question text and wraps on narrow screens. Evidence labels and supporting material follow below it.
- The behavior register was reviewed. This styling change does not alter the recorded behavior.
