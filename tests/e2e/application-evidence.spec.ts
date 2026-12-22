import { expect, test, type Page } from "@playwright/test";
import {
  missingVerificationAnswer,
  verificationEndpoint,
  verificationJobId,
  verificationMaterials,
} from "../../src/features/prototype/verification-questions";

const offer = `/#/app/oferty/${verificationJobId}`;
const anna = "application-anna-ai-operations";
const julia = "application-julia-ai-operations";
const pawel = "application-pawel-ai-operations";
const employerApplication = (id: string) => `/#/app/kandydaci/${id}`;
const panel = (page: Page) =>
  page.getByRole("region", { name: "Pytania weryfikacyjne", exact: true });
const highlights = (page: Page) =>
  panel(page).getByRole("region", { name: "Co wyróżnia kandydata w kontekście tej oferty" });

async function choose(page: Page, name = "Karolina Wiśniewska") {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: `Wejdź jako ${name}` }).click();
}

test("the employer reads open evidence, follows material citations and saves interview questions", async ({
  page,
}) => {
  await choose(page);
  await page.goto(offer);
  const accept = page.getByRole("button", { name: "Zaakceptuj", exact: true });
  await expect(accept).toHaveCount(4);
  for (let i = 0; i < 4; i++) await accept.first().click();
  await page.goto(employerApplication(anna));

  const evidence = panel(page);
  const questions = evidence.getByRole("region", { name: "Pytania z oferty", exact: true });
  await expect(evidence.getByText("Potwierdzone: 3 z 4 · Do dopytania: 1")).toBeVisible();
  await expect(questions.getByRole("heading", { name: "O co dopytać" })).toHaveCount(4);
  await expect(highlights(page).getByRole("heading", { level: 4 })).toHaveCount(2);
  await expect(
    page.getByText("Dopasowanie tekstu – nie służy do oceny kompetencji", { exact: false }),
  ).toBeVisible();
  await expect(evidence.getByText(/Match Score/)).toHaveCount(0);

  const quote = "Rozpisałam z użytkownikami kroki i wyjątki procesu obsługi zgłoszeń.";
  await questions.getByRole("button", { name: `„${quote}”`, exact: true }).press("Enter");
  const portfolio = page.getByRole("tabpanel", { name: "Portfolio", exact: true });
  await expect(portfolio.locator("mark")).toHaveText(quote);
  await expect(portfolio.locator("mark")).toBeFocused();
  await expect(portfolio.locator("mark")).toBeInViewport();

  const manual = "Odpowiedzi niepewne zostawialiśmy do ręcznej obsługi.";
  await highlights(page)
    .getByRole("button", { name: `„${manual}”`, exact: true })
    .click();
  const applicationAnswer = page.getByRole("tabpanel", { name: "Odpowiedź", exact: true });
  await expect(applicationAnswer.locator("mark")).toHaveText(manual);
  await expect(applicationAnswer.locator("mark")).toBeFocused();

  const note = page.getByRole("textbox", { name: "Notatka rekrutacyjna (widoczna pracodawcy)" });
  await note.fill("Pierwsza uwaga.");
  const interview =
    "Po czym rozpoznawaliście niepewną odpowiedź i kto przejmował wtedy zgłoszenie?";
  await highlights(page)
    .getByRole("button", { name: "Dodaj do notatki", exact: true })
    .first()
    .click();
  await expect(highlights(page).getByRole("button", { name: "Dodano do notatki" })).toBeDisabled();
  const followUp = "Jakie dwa wyjątki wymagały innej ścieżki niż standardowe zgłoszenie?";
  await questions.getByRole("button", { name: "Dodaj do notatki", exact: true }).first().click();
  await expect(note).toHaveValue(`Pierwsza uwaga.\n• ${interview}\n• ${followUp}`);

  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "W przeglądzie", exact: true }).click();
  await expect(page.locator(".process-timeline")).toContainText(interview);
  await expect(page.locator(".process-timeline")).toContainText(followUp);
  await expect(note).toHaveValue("");

  await evidence.getByRole("link", { name: "Następny kandydat" }).click();
  await expect(page).toHaveURL(employerApplication(julia));
  await expect(highlights(page).getByRole("heading", { level: 4 })).toHaveCount(1);
  await expect(evidence.getByRole("link", { name: "Poprzedni kandydat" })).toHaveAttribute(
    "href",
    employerApplication(anna).slice(1),
  );
  await evidence.getByRole("link", { name: "Następny kandydat" }).click();
  await expect(page).toHaveURL(employerApplication(pawel));
  await expect(evidence.getByRole("link", { name: "Następny kandydat" })).toHaveCount(0);
  await expect(highlights(page).getByText(/^W materiałach nie widać wyróżników/)).toBeVisible();
  await evidence.getByRole("link", { name: "Przegląd kandydatów", exact: true }).click();
  await expect(page).toHaveURL(`${offer}/przeglad-kandydatow`);
  await expect(page.getByRole("rowheader").filter({ hasText: "Anna Kowalska" })).toContainText(
    "W przeglądzie",
  );
  await expect(page.getByText("Instrukcja dla zespołu przy wdrożeniu")).toHaveCount(0);
});

test("the detail shows saved AI aspects, the CV citation and the unavailable fallback", async ({
  page,
}) => {
  const { candidateId, materials } = verificationMaterials[0];
  const quote = "Badania z 18 użytkownikami";
  expect(materials.cv.text).toContain(quote);
  let requests = 0;
  await page.route(`**${verificationEndpoint}`, async (route) => {
    requests++;
    if (requests === 2) {
      await route.fulfill({ status: 503, json: { code: "missing_configuration" } });
      return;
    }
    await route.fulfill({
      json: {
        answers: [
          {
            candidateId,
            rating: "Częściowa",
            evidence: "niepewne",
            rationale: "CV podaje liczbę osób, ale bez opisu doboru grupy.",
            quote,
            sourceField: "cv",
            followUpQuestions: ["Jak dobrano użytkowników?", "Co pokazały rozmowy?"],
            aspects: {
              ownContribution: "✗",
              outcome: "✗",
              context: "✓",
              verifiability: "✓",
              fit: "✓",
            },
          },
        ],
      },
    });
  });
  await choose(page);
  await page.goto(offer);
  await page.getByRole("button", { name: "Pokaż inne pytania" }).click();
  const input = page.getByRole("textbox", { name: "Lub wpisz własne pytanie" });
  await input.fill("Jak wybrano osoby do badań?");
  await page.getByRole("button", { name: "Dodaj własne pytanie" }).click();
  await expect(page.getByText("Część odpowiedzi jest dostępna")).toBeVisible();
  await input.fill("Jak zebrano informacje o błędach?");
  await page.getByRole("button", { name: "Dodaj własne pytanie" }).click();
  await expect.poll(() => requests).toBe(2);
  await page.goto(employerApplication(anna));

  const evidence = panel(page);
  await expect(
    evidence.getByRole("heading", { name: "Jak wybrano osoby do badań?" }),
  ).toBeVisible();
  await expect(evidence.getByRole("heading", { name: /^Jaki powtarzalny proces/ })).toHaveCount(0);
  await expect(evidence.getByText("AI", { exact: true })).toBeVisible();
  await expect(
    evidence.getByRole("list", { name: "Aspekty odpowiedzi" }).getByRole("listitem"),
  ).toHaveCount(5);
  await expect(evidence.getByText(missingVerificationAnswer)).toBeVisible();
  await evidence.getByRole("button", { name: `„${quote}”`, exact: true }).press("Enter");
  const cv = page.getByRole("tabpanel", { name: "CV", exact: true });
  await expect(cv.locator("mark")).toBeFocused();
  await expect(cv.locator("mark")).toHaveText(quote);
  await expect(cv.getByRole("link", { name: "Pobierz CV (PDF)" })).toBeVisible();
  expect(requests).toBe(2);
});

test("pending questions stay out of details and candidate routes omit employer evidence", async ({
  page,
}) => {
  await choose(page);
  await page.goto(employerApplication(anna));
  await expect(
    panel(page).getByRole("link", { name: "Zaakceptuj pytania w ofercie" }),
  ).toHaveAttribute("href", offer.slice(1));
  await expect(panel(page).getByText(/^Potwierdzone:/)).toHaveCount(0);

  await choose(page, "Anna Kowalska");
  await page.goto(`/#/app/aplikacje/${anna}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "AI Operations Specialist" }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Odpowiedź", exact: true })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Portfolio", exact: true })).toHaveCount(0);
  await page.goto(employerApplication(anna));
  await expect(panel(page)).toHaveCount(0);
});
