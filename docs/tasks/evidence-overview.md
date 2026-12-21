# Offer candidate overview

## Intent

Let the offer owner compare what applicants’ materials support for each accepted verification question. Use the selected Poster People matrix with a separate detail card below the whole table. The workspace keeps its existing recruiting flows.

## Acceptance criteria

- The offer owner can open the same overview from the offer list and the existing offer editor. Candidate profiles and other companies cannot open it.
- Offer list actions use compact C01 links with labels and decorative icons. The typography, contrast and focus treatment use host tokens. The behavior register was reviewed and the navigation behavior stays as documented.
- The matrix includes accepted questions, including employer questions accepted on add, and all the offer’s applications. Questions awaiting acceptance appear below the matrix with a link to offer editing. Each row links to the current application and shows its saved stage. Only confirmed evidence from visible questions contributes to row order, with alphabetical surname order for ties. Show the ordering note only when the matrix is present.
- The candidate overview uses the new hash route and redirects the old overview address. Short headers fit the four prepared columns at a 1280 px viewport. Tooltips and cell details expose the full question, while the candidate column stays pinned on horizontal scroll. Generated cells carry an AI label.
- Selecting a cell exposes the evidence, its source and two follow-up questions. The matrix remains intact. Keyboard users can move to the detail and return to the same cell. The table scrolls within the page on narrow screens.
- Prepared responses apply only to the matching synthetic application materials. Edited and added questions use results saved by the existing local generation flow. Missing outputs are distinct from no evidence. An invalid provider quote is excluded and the result becomes no evidence without a source or quote.
- Document the behavior register entry and verify lint, types, unit tests, quote validation and static build without the Node version gate. Record the browser checks that ran and any limitations.

## Verification

- Formatting, lint, type checking, 44 unit tests, quote validation, baseline packet validation and static build passed without the Node version gate. Rollup reported the existing dependency annotation and large bundle warnings.
- The in-app browser verified entry from both offer screens, the assessment disclosure, a literal quote with its source and two follow-up questions, keyboard focus in and out of the card, contained horizontal scrolling at 375 px, the missing-response state, a newly saved recruiting stage on returning from its detail and hidden matrices for candidate and other-company roles.
- The provider contract used mocked responses. All three new Playwright journeys were registered; the managed Chromium binary was unavailable to run them.
- Candidate overview follow-up: formatting, lint, type checking, 45 unit tests, quote validation, baseline packet validation and static build passed without the Node version gate. In the browser, four accepted questions fit in the 954 px table space at a 1280 px viewport. At 375 px the table scrolls within the page with a pinned candidate column. Checked the legacy redirect, the pending list, the empty state, keyboard tooltip, assessment disclosure and Paweł’s literal weak evidence entry. The 1280 × 900 screenshot used a separate local scenario.
