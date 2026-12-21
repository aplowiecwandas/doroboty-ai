import { expect, test } from "@playwright/test";
import {
  verificationEndpoint,
  verificationJobId,
  verificationMaterials,
} from "../../src/features/prototype/verification-questions";

const offerPath = `/#/app/oferty/${verificationJobId}`;
const overviewPath = `${offerPath}/przeglad-kandydatow`;

test("the owner can compare evidence, inspect a cell and read the updated process stage", async ({
  page,
}) => {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  const offer = page
    .getByRole("article")
    .filter({ has: page.getByRole("link", { name: "AI Operations Specialist", exact: true }) });
  await offer.getByRole("link", { name: "Przegląd kandydatów" }).click();
  await expect(page).toHaveURL(overviewPath);
  await expect(page.getByRole("heading", { name: "Przegląd kandydatów" })).toBeVisible();
  const pending = page.getByRole("region", { name: "Pytania do akceptacji" });
  await expect(pending.getByRole("listitem")).toHaveCount(4);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText(/^Kolejność:/)).toHaveCount(0);
  await pending
    .getByRole("link", { name: /^Zaakceptuj w ofercie/ })
    .first()
    .click();
  const accept = page.getByRole("button", { name: "Zaakceptuj", exact: true });
  await expect(accept).toHaveCount(4);
  for (let i = 0; i < 4; i++) await accept.first().click();
  await page.goto(`${offerPath}/zestawienie`);
  await expect(page).toHaveURL(overviewPath);
  await expect(pending).toHaveCount(0);
  await expect(page.getByRole("columnheader")).toHaveCount(5);
  await expect(page.getByRole("rowheader")).toHaveCount(3);
  await page.setViewportSize({ width: 1280, height: 900 });
  const matrix = page.getByRole("region", { name: "Tabela przeglądu kandydatów" });
  expect(await matrix.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  const process = "Jaki powtarzalny proces rozpisano z użytkownikami, w tym kroki i wyjątki?";
  const processHeading = matrix.getByRole("button", { name: `Proces: ${process}`, exact: true });
  await expect(processHeading).toHaveText("Proces");
  await processHeading.hover();
  await expect(page.getByText(process, { exact: true })).toBeVisible();
  await expect(page.getByText(/Match\s*Score/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Zaproszenie na rozmowę" })).toHaveCount(0);
  await page.getByRole("button", { name: "Jak oceniamy?" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Etykiety dowodu" })).toBeVisible();
  const cell = page.getByRole("button", { name: "Anna Kowalska, pytanie 2. Mocna, potwierdzone" });
  await cell.press("Enter");
  const detail = page.getByRole("region", { name: "Anna Kowalska · Pytanie 2" });
  await expect(detail.getByRole("heading", { name: "Anna Kowalska · Pytanie 2" })).toBeFocused();
  await expect(
    detail.getByText(
      "Ja przeprowadziłam 18 rozmów i przygotowałam zestaw 40 przykładowych zgłoszeń",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(detail.getByText(/^Źródło: Portfolio:/)).toBeVisible();
  await expect(detail.getByRole("listitem")).toHaveCount(2);
  await detail.getByRole("button", { name: "Zamknij podgląd" }).press("Enter");
  await expect(cell).toBeFocused();
  await page.getByRole("link", { name: "Szczegóły aplikacji: Anna Kowalska" }).click();
  await page.getByRole("button", { name: "W przeglądzie", exact: true }).click();
  await page.goBack();
  await expect(page.getByRole("rowheader").filter({ hasText: "Anna Kowalska" })).toContainText(
    "W przeglądzie",
  );
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(
    await page
      .getByRole("region", { name: "Tabela przeglądu kandydatów" })
      .evaluate((element) => element.scrollWidth > element.clientWidth),
  ).toBe(true);
});

test("saved generated answers appear in the matrix without extra generation on view", async ({
  page,
}) => {
  const { candidateId, materials } = verificationMaterials[0];
  let requests = 0;
  await page.route(`**${verificationEndpoint}`, async (route) => {
    requests++;
    await route.fulfill({
      json: {
        answers: [
          {
            candidateId,
            rating: "Mocna",
            evidence: "potwierdzone",
            quote: materials.examplePortfolioDescription.text.split(".")[0],
            sourceField: "examplePortfolioDescription",
            rationale: "Materiały opisują kroki procesu.",
            followUpQuestions: ["Jak wyglądał proces?", "Co dało się sprawdzić?"],
          },
        ],
      },
    });
  });
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await page.goto(offerPath);
  await page.getByRole("button", { name: "Pokaż inne pytania" }).click();
  await page
    .getByRole("textbox", { name: "Lub wpisz własne pytanie" })
    .fill("Jak rozpisano kroki procesu?");
  await page.getByRole("button", { name: "Dodaj własne pytanie" }).click();
  await expect(page.getByText("Część odpowiedzi jest dostępna")).toBeVisible();
  await page.getByRole("link", { name: "Przegląd kandydatów" }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(2);
  await expect(page.getByRole("columnheader").last()).toContainText("Rozpisano kroki procesu");
  const generatedCell = page.getByRole("button", {
    name: "Anna Kowalska, pytanie 1. Mocna, potwierdzone, odpowiedź AI",
  });
  await expect(generatedCell.getByText("AI", { exact: true })).toBeVisible();
  await generatedCell.click();
  const detail = page.getByRole("region", { name: "Anna Kowalska · Pytanie 1" });
  await expect(detail.getByText("Jak rozpisano kroki procesu?", { exact: true })).toBeVisible();
  await expect(detail.getByText(/^Źródło: Portfolio:/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Paweł Mazur, pytanie 1\. Brak przygotowanej odpowiedzi/ }),
  ).toBeVisible();
  expect(requests).toBe(1);
});

test("candidate and other company routes do not show the offer overview", async ({ page }) => {
  for (const person of ["Anna Kowalska", "Tomasz Zieliński"]) {
    await page.goto("/#/auth/sign-in");
    await page.getByRole("button", { name: `Wejdź jako ${person}` }).click();
    await page.goto(overviewPath);
    await expect(page.getByRole("heading", { name: "Przegląd kandydatów" })).toHaveCount(0);
    await expect(page.getByRole("table")).toHaveCount(0);
  }
});
