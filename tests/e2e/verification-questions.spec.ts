import { expect, test } from "@playwright/test";
import {
  verificationEndpoint,
  verificationJobId,
} from "../../src/features/prototype/verification-questions";

const editor = `/#/app/oferty/${verificationJobId}`;

test("the offer owner can manage questions and keep them after reload and publication", async ({
  page,
}) => {
  const generated: string[] = [];
  await page.route(`**${verificationEndpoint}`, async (route) => {
    generated.push(route.request().postDataJSON().question);
    await route.fulfill({ status: 503, json: { code: "missing_configuration" } });
  });
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await page.goto(editor);
  const section = page.getByRole("region", { name: "Pytania weryfikacyjne" });
  const rows = section
    .getByRole("list", { name: "Pytania dodane do oferty" })
    .getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(section.getByText("0 z 4 zaakceptowane", { exact: true })).toBeVisible();
  const first = rows.first();
  await first.getByRole("button", { name: "Zaakceptuj" }).press("Enter");
  await expect(first.getByText("Zaakceptowane", { exact: true })).toBeVisible();
  await expect(section.getByText("1 z 4 zaakceptowane", { exact: true })).toBeVisible();
  await first.getByRole("button", { name: "Cofnij akceptację" }).press("Enter");
  await expect(section.getByText("0 z 4 zaakceptowane", { exact: true })).toBeVisible();
  await first.getByRole("button", { name: "Zaakceptuj" }).press("Enter");
  await expect(first.getByRole("button", { name: "Edytuj" })).toBeFocused();
  await first.getByRole("button", { name: "Edytuj" }).press("Enter");
  const input = section.getByRole("textbox", { name: "Treść pytania weryfikacyjnego" });
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(first.getByRole("button", { name: "Edytuj" })).toBeFocused();
  await first.getByRole("button", { name: "Edytuj" }).click();
  await input.fill("Jak rozpisano wyjątki ze zgłoszeń?");
  await section.getByRole("button", { name: "Zapisz pytanie" }).click();
  await expect(first.getByText("Jak rozpisano wyjątki ze zgłoszeń?")).toBeVisible();
  await expect(
    first.getByText("Brak przygotowanej odpowiedzi – sprawdzisz na rozmowie"),
  ).toBeVisible();
  await rows.nth(1).getByRole("button", { name: "Usuń" }).click();
  await expect(rows).toHaveCount(3);
  await expect(page.getByText("Usunięto pytanie", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cofnij", exact: true }).press("Enter");
  await expect(rows).toHaveCount(4);
  await expect(
    rows.nth(1).getByText("Co kandydat zrobił osobiście, a co należało do zespołu lub narzędzi?"),
  ).toBeVisible();
  await rows.nth(1).getByRole("button", { name: "Usuń" }).click();
  await page.getByRole("button", { name: "Zamknij powiadomienie" }).click();
  const reveal = section.getByRole("button", { name: "Pokaż inne pytania" });
  await expect(reveal).toHaveAttribute("aria-expanded", "false");
  await reveal.press("Enter");
  const suggestion = "Jakie dane były potrzebne do automatyzacji i skąd je pozyskano?";
  const addSuggestion = section.getByRole("button", {
    name: `Dodaj pytanie: ${suggestion}`,
    exact: true,
  });
  await addSuggestion.press("Enter");
  await expect(addSuggestion).toHaveCount(0);
  await expect(rows.nth(3).getByText("Z podpowiedzi")).toBeVisible();
  const ownQuestion = section.getByRole("textbox", { name: "Lub wpisz własne pytanie" });
  await expect(ownQuestion).toHaveAttribute("maxlength", "200");
  await expect(ownQuestion).toHaveAttribute(
    "placeholder",
    "Np. Z jakimi narzędziami do automatyzacji pracował(a) i jak długo?",
  );
  await ownQuestion.fill("Jak udokumentowano zmianę procesu?");
  await section.getByRole("button", { name: "Dodaj własne pytanie" }).click();
  await expect
    .poll(() => generated)
    .toEqual([
      "Jak rozpisano wyjątki ze zgłoszeń?",
      suggestion,
      "Jak udokumentowano zmianę procesu?",
    ]);
  await expect(rows.last().getByText("Twoje pytanie")).toBeVisible();
  await expect(rows.last().getByRole("button", { name: "Zaakceptuj" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Opublikuj ofertę" })).toBeDisabled();
  await page.reload();
  await expect(rows).toHaveCount(5);
  await expect(reveal).toHaveAttribute("aria-expanded", "false");
  await expect(first.getByText("Zaakceptowane", { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await section.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
    true,
  );
  await page.getByRole("checkbox", { name: "Zatwierdzam treść oferty" }).check();
  await page.getByRole("button", { name: "Opublikuj ofertę" }).click();
  await page.getByRole("link", { name: "AI Operations Specialist", exact: true }).click();
  await expect(rows.last().getByText("Jak udokumentowano zmianę procesu?")).toBeVisible();
});

test("candidate routes do not show verification questions", async ({ page }) => {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Anna Kowalska" }).click();
  await page.goto(editor);
  await expect(page.getByRole("heading", { name: "Pytania weryfikacyjne" })).toHaveCount(0);
  await page.goto("/#/oferty/ai-operations-specialist");
  await expect(
    page.getByRole("heading", { name: "AI Operations Specialist", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pytania weryfikacyjne" })).toHaveCount(0);
});

test("an offer without questions shows the picker immediately and keeps it open on first add", async ({
  page,
}) => {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Karolina Wiśniewska" }).click();
  await page.getByRole("link", { name: "AI Product Manager", exact: true }).click();
  const section = page.getByRole("region", { name: "Pytania weryfikacyjne" });
  await expect(section.getByRole("heading", { name: "Gotowe podpowiedzi" })).toBeVisible();
  await expect(section.getByRole("textbox", { name: "Lub wpisz własne pytanie" })).toBeVisible();
  await expect(section.getByRole("button", { name: /^(Pokaż|Ukryj) inne pytania$/ })).toHaveCount(
    0,
  );
  await section
    .getByRole("button", { name: /^Dodaj pytanie:/ })
    .first()
    .press("Enter");
  await expect(section.getByRole("heading", { name: "Pytanie 1", exact: true })).toBeVisible();
  await expect(section.getByRole("button", { name: "Ukryj inne pytania" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await section.getByRole("button", { name: "Ukryj inne pytania" }).press("Enter");
  await section.getByRole("button", { name: "Usuń", exact: true }).press("Enter");
  await expect(section.getByRole("heading", { name: "Gotowe podpowiedzi" })).toBeFocused();
  await expect(section.getByRole("button", { name: /^(Pokaż|Ukryj) inne pytania$/ })).toHaveCount(
    0,
  );
});
