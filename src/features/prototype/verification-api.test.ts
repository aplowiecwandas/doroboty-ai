import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import {
  generateVerificationAnswers,
  readLocalOpenRouterConfig,
} from "../../../server/verification-api";
import { verificationMaterials } from "./verification-questions";

it("loads the provider key exclusively from the project .env.local file", () => {
  const root = mkdtempSync(join(tmpdir(), "verification-config-"));
  const fixture = crypto.randomUUID();
  try {
    vi.stubEnv("OPENROUTER_API_KEY", fixture);
    writeFileSync(join(root, ".env"), `OPENROUTER_API_KEY=${fixture}\n`);
    writeFileSync(join(root, ".env.development.local"), `OPENROUTER_API_KEY=${fixture}\n`);
    expect(readLocalOpenRouterConfig(root).apiKey).toBeUndefined();
    writeFileSync(join(root, ".env.local"), `OPENROUTER_API_KEY="${fixture}"\n`);
    expect(readLocalOpenRouterConfig(root).apiKey === fixture).toBe(true);
  } finally {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  }
});

it("uses one structured request with fixture materials and turns a fabricated quote into no evidence", async () => {
  const answers = verificationMaterials.map(({ candidateId }, index) => ({
    candidateId,
    rating: index === 1 ? "Mocna" : "Brak odpowiedzi",
    evidence: index === 1 ? "potwierdzone" : "brak dowodu",
    rationale: "W materiałach nie ma informacji o efekcie testu.",
    quote: index === 1 ? "Wymyślony cytat przypisany Julii." : null,
    sourceField: index === 1 ? "cv" : null,
    followUpQuestions: ["Jaką próbę wybrano?", "Co porównano?"],
    aspects: {
      ownContribution: "✗",
      outcome: index === 1 ? "✓" : "✗",
      context: "✗",
      verifiability: "✗",
      fit: "✗",
    },
  }));
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ choices: [{ message: { content: JSON.stringify({ answers }) } }] }),
    );
  const question = "Co sprawdzono w pilotażu?";
  const output = await generateVerificationAnswers(question, { apiKey: "test-key" }, request);
  expect(output.map((answer) => answer.candidateId)).toEqual([
    answers[0].candidateId,
    answers[1].candidateId,
    answers[2].candidateId,
  ]);
  expect(output[1]).toMatchObject({
    rating: "Brak odpowiedzi",
    evidence: "brak dowodu",
    quote: null,
    sourceField: null,
    aspects: { outcome: "✗" },
  });
  expect(output[1].followUpQuestions).toHaveLength(2);
  expect(JSON.stringify(output)).not.toContain(answers[1].quote);
  expect(request).toHaveBeenCalledTimes(1);
  const [url, options] = request.mock.calls[0];
  expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
  const payload = JSON.parse(String(options?.body));
  expect(payload.model).toBe("anthropic/claude-haiku-5.5");
  expect(payload.response_format.type).toBe("json_schema");
  expect(payload.response_format.json_schema.schema.properties.answers.items.required).toContain(
    "aspects",
  );
  expect(JSON.stringify(payload.response_format.json_schema.schema)).not.toMatch(
    /minLength|maxLength|minItems|maxItems/,
  );
  const context = JSON.parse(payload.messages[1].content);
  expect(context.question).toBe(question);
  expect(
    context.candidates.map((candidate: { candidateId: string }) => candidate.candidateId),
  ).toEqual(verificationMaterials.map((candidate) => candidate.candidateId));
  expect(context.candidates[0]).toEqual({
    candidateId: verificationMaterials[0].candidateId,
    cv: verificationMaterials[0].materials.cv.text,
    exampleApplicationAnswer: verificationMaterials[0].materials.exampleApplicationAnswer.text,
    examplePortfolioDescription:
      verificationMaterials[0].materials.examplePortfolioDescription.text,
  });
  expect(options?.headers).toMatchObject({ Authorization: "Bearer test-key" });
});

it("keeps a literal quote and omits the candidate whose output is missing", async () => {
  const { candidateId, materials } = verificationMaterials[0];
  const quote = materials.examplePortfolioDescription.text.split(".")[0];
  const answer = {
    candidateId,
    rating: "Mocna",
    evidence: "potwierdzone",
    rationale: "Materiały wskazują konkretne działanie.",
    quote,
    sourceField: "examplePortfolioDescription",
    followUpQuestions: ["Jak wyglądał proces?", "Co dało się sprawdzić?"],
    aspects: { ownContribution: "✓", outcome: "✗", context: "✓", verifiability: "✗", fit: "✓" },
  };
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ choices: [{ message: { content: JSON.stringify({ answers: [answer] }) } }] }),
    );
  await expect(
    generateVerificationAnswers("Jak przebiegał proces?", { apiKey: "test-key" }, request),
  ).resolves.toEqual([answer]);
});

it("fails generation if the provider is unavailable or responds with an invalid contract", async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({}, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "{}" } }] }));
  for (let i = 0; i < 2; i++) {
    await expect(
      generateVerificationAnswers("Jak zmierzono wynik?", { apiKey: "test-key" }, request),
    ).rejects.toThrow();
  }
});
