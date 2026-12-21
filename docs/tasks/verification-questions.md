# Offer verification questions

## Intent

Let an employer decide which questions will be used to review the materials for an offer. Use the selected split layout from the third Poster People concept. The guidance column comes first on small screens. Compose the panel with the host surface treatment, C01 buttons, C02 text input treatment and non-interactive labels.

## Acceptance criteria

- The offer owner can accept, edit in place, remove and add questions independently of publishing the offer. Only the sample AI offer starts with four suggestions. Employer questions are active immediately.
- Questions and valid answers survive reload and scenario export/import under the existing storage key. Older saves receive the sample suggestions. Removing the last question does not restore the defaults.
- Original questions use prepared material. Saving a new or edited question on the sample offer requests answers for the three synthetic profiles through an optional local Node endpoint. The bundled materials are the only candidate context sent. Retain the saved question if generation is unavailable, and reject quotes that do not appear in the named material.
- Questions appear only in the employer offer editor. The existing publication form and candidate journey retain their controls and behavior.
- Use numbered question headings in place of the recurring proposal and pending labels. Keep accept, edit and remove compact beside the heading with named icon buttons, tooltips and larger hit areas on touch screens. The behavior register was reviewed and the existing action descriptions still apply.
- The “Pokaż inne pytania” disclosure offers prepared questions and a field for an employer question. Both add to the list through a single plus button without publishing. Adding a prepared suggestion makes it active and hides it from the available options. The sample offer generates candidate responses for added questions through its existing optional endpoint.
- Show an accepted count and a Poster People badge, and let employers undo acceptance. Removing an item shows a C19 toast with an undo action that restores the complete local question. Limit the custom question field to 200 characters. Read provider credentials only from the ignored `.env.local` file in the Node development server.
- An empty offer shows prepared suggestions and the custom field directly, without a disclosure button. After the first question is added, the picker remains open.
- Run lint, type checking, tests, quote validation and the static build with Node 26. Record the browser and provider checks that actually ran.

## Verification

- Node 26.7.0: lint, type check, 34 unit tests, quote checker, static build and baseline package generation passed. The build reported Rollup warnings for dependency annotations and a large bundle.
- In-app browser: checked the desktop split, narrow single column, keyboard focus, local answer fallback, reload persistence and candidate visibility. See the [design review](../../design-qa.md). The added Playwright journeys were not executed because the project Chromium binary is unavailable here.
- The local API returned 503 with `missing_configuration`. Provider contract tests used mocked responses. No OpenRouter key was configured, so a live provider request was not exercised. The static distribution contains neither the provider URL nor the key environment variable name.
- Picker follow-up: lint, type check, 35 unit tests, quote validation and static build passed on Node 26. The in-app browser showed the expanded panel at 721 px without overflow. Keyboard activation added a prepared suggestion in one action, hid it from the picker and saved it alongside a typed question across reload.
- Acceptance and empty-offer follow-up: lint, type check, 39 unit tests, quote validation and static build passed. The in-app browser confirmed the expanded empty state, acceptance count, deletion undo with restored focus, dismissible toast and the exact missing-answer copy. The local configuration file was absent, so the provider path was checked with mocks and the no-key UI. All three Playwright journeys were registered; the managed Chromium binary was unavailable to run them.
