import { z } from "zod";
import people from "./data/people.json" with { type: "json" };
import translator from "./data/translator.json" with { type: "json" };

export const verificationJobId = translator.job.id;
export const verificationExampleDataLabel = translator.exampleDataLabel;
export const verificationAssessmentNotice = translator.uiText.assessmentNotice;
export const candidateOverviewTitle = translator.uiText.candidateOverviewTitle;
export const candidateOverviewTestNotice = translator.uiText.candidateOverviewTestNotice;
export const verificationRatingScale = translator.ratingScale;
export const verificationEvidenceScale = {
  potwierdzone: "Materiały wprost potwierdzają odpowiedź na pytanie.",
  niepewne: "Materiały odnoszą się do pytania, ale pozostawiają istotną lukę.",
  "brak dowodu": "Nie ma fragmentu materiałów, który można pokazać jako dowód.",
};
export const verificationEndpoint = "/api/prototype/verification-answers";
export const missingVerificationAnswer = "Brak przygotowanej odpowiedzi – sprawdzisz na rozmowie";
export const maxVerificationQuestions = 20;
export const maxVerificationQuestionLength = 400;
export const verificationTextSchema = z.string().trim().min(1).max(maxVerificationQuestionLength);
export const maxOwnVerificationQuestionLength = 200;
export const ownVerificationTextSchema = verificationTextSchema.max(
  maxOwnVerificationQuestionLength,
);

export const verificationRequestSchema = z.strictObject({
  jobId: z.literal(verificationJobId),
  question: verificationTextSchema,
});

export const verificationSourceField = z.enum([
  "cv",
  "exampleApplicationAnswer",
  "examplePortfolioDescription",
]);
export type VerificationCitation = {
  sourceField: z.infer<typeof verificationSourceField>;
  quote: string;
};
export const verificationMaterials = translator.candidates.map(({ candidateId }) => {
  const person = people.find((item) => item.id === candidateId)!;
  return {
    candidateId,
    materials: {
      cv: { source: "CV", text: person.cv },
      exampleApplicationAnswer: {
        source: "Odpowiedź w aplikacji",
        text: person.exampleApplicationAnswer!,
      },
      examplePortfolioDescription: {
        title: person.examplePortfolioTitle!,
        source: `Portfolio: ${person.examplePortfolioTitle}`,
        text: person.examplePortfolioDescription!,
      },
    },
  };
});

export const verificationAspectLabels = {
  ownContribution: "Własny wkład",
  outcome: "Rezultat",
  context: "Kontekst",
  verifiability: "Weryfikowalność",
  fit: "Dopasowanie do oferty",
};
const aspectMark = z.enum(["✓", "✗"]);
const verificationAspects = z.strictObject({
  ownContribution: aspectMark,
  outcome: aspectMark,
  context: aspectMark,
  verifiability: aspectMark,
  fit: aspectMark,
});

const generatedAnswerSchema = z.strictObject({
  candidateId: z.string().min(1).max(100),
  rating: z.enum(["Mocna", "Częściowa", "Słaba", "Brak odpowiedzi"]),
  evidence: z.enum(["potwierdzone", "niepewne", "brak dowodu"]),
  rationale: z.string().trim().min(1).max(500),
  quote: z.string().min(1).max(500).nullable(),
  sourceField: verificationSourceField.nullable(),
  followUpQuestions: z.array(verificationTextSchema).length(2),
  // Saved v2 answers created before this field was introduced remain readable.
  aspects: verificationAspects.optional(),
});
const providerAnswerSchema = generatedAnswerSchema.required({ aspects: true });
export const verificationProviderSchema = z.strictObject({
  answers: z.array(providerAnswerSchema).length(verificationMaterials.length),
});
export type GeneratedVerificationAnswer = z.infer<typeof generatedAnswerSchema>;

const rejectedQuoteRationale = "Nie udało się potwierdzić cytatu w podanym materiale.";
const citedAnswerSchema = z.object({
  evidence: z.enum(["potwierdzone", "niepewne"]),
  quote: z.string().nullable(),
  sourceField: z.string().nullable(),
});

function hasLiteralQuote(
  materials: (typeof verificationMaterials)[number]["materials"],
  sourceField: string | null,
  quote: string | null,
) {
  const field = verificationSourceField.safeParse(sourceField);
  return field.success && !!quote && !!quote.trim() && materials[field.data].text.includes(quote);
}

function isGrounded(answer: GeneratedVerificationAnswer) {
  const candidate = verificationMaterials.find((item) => item.candidateId === answer.candidateId);
  if (!candidate) return false;
  if (answer.evidence === "brak dowodu") {
    return (
      answer.rating === "Brak odpowiedzi" &&
      answer.quote === null &&
      answer.sourceField === null &&
      !Object.values(answer.aspects ?? {}).includes("✓") &&
      (answer.rationale.startsWith("W materiałach nie ma informacji o") ||
        answer.rationale === rejectedQuoteRationale)
    );
  }
  return (
    answer.rating !== "Brak odpowiedzi" &&
    hasLiteralQuote(candidate.materials, answer.sourceField, answer.quote)
  );
}

export const generatedAnswersSchema = z
  .array(generatedAnswerSchema)
  .max(verificationMaterials.length)
  .refine((answers) => new Set(answers.map((answer) => answer.candidateId)).size === answers.length)
  .refine((answers) => answers.every(isGrounded));

export function groundedVerificationAnswers(answers: unknown[]): GeneratedVerificationAnswer[] {
  return verificationMaterials.flatMap(({ candidateId, materials }) => {
    const matches = answers.filter(
      (answer) =>
        answer !== null &&
        typeof answer === "object" &&
        "candidateId" in answer &&
        answer.candidateId === candidateId,
    );
    if (matches.length !== 1) return [];
    const parsed = providerAnswerSchema.safeParse(matches[0]);
    if (parsed.success && isGrounded(parsed.data)) return [parsed.data];

    const claim = citedAnswerSchema.safeParse(matches[0]);
    if (!claim.success || hasLiteralQuote(materials, claim.data.sourceField, claim.data.quote))
      return [];
    return [
      {
        candidateId,
        rating: "Brak odpowiedzi",
        evidence: "brak dowodu",
        rationale: rejectedQuoteRationale,
        aspects: {
          ownContribution: "✗",
          outcome: "✗",
          context: "✗",
          verifiability: "✗",
          fit: "✗",
        },
        quote: null,
        sourceField: null,
        followUpQuestions: [
          "Który fragment materiałów odnosi się do tego pytania?",
          "Jaki konkretny przykład możesz opisać podczas rozmowy?",
        ],
      },
    ];
  });
}

const verificationQuestionSchema = z
  .object({
    id: z.string().min(1).max(100),
    text: verificationTextSchema,
    source: z.enum(["ai", "employer", "suggestion"]),
    accepted: z.boolean(),
    revision: z.uuid().nullable(),
    answers: generatedAnswersSchema,
  })
  .refine(
    (question) =>
      question.revision !== null ||
      (question.source === "ai" &&
        question.answers.length === 0 &&
        translator.questions.some(
          (item) => item.id === question.id && item.question === question.text,
        )),
  );
export const verificationQuestionsSchema = z
  .array(verificationQuestionSchema)
  .max(maxVerificationQuestions)
  .refine(
    (questions) => new Set(questions.map((question) => question.id)).size === questions.length,
  );
export type VerificationQuestion = z.infer<typeof verificationQuestionSchema>;
export type NewQuestionSource = Exclude<VerificationQuestion["source"], "ai">;

export function verificationQuestionHeading(question: VerificationQuestion) {
  if (question.revision === null) {
    const prepared = translator.questions.find((item) => item.id === question.id);
    if (prepared) return prepared.shortLabel;
  }
  const text = question.text
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/[.!?…]+$/u, "");
  const phrase = text.replace(/^(?:w jaki sposób|w jakim stopniu|jak|czy|co|kto|ile)\s+/iu, "");
  const label = phrase || text || "Pytanie";
  const capitalized = label[0].toLocaleUpperCase("pl") + label.slice(1);
  if (capitalized.length <= 26) return capitalized;
  const shortened = capitalized.slice(0, 25);
  const wordBreak = capitalized[25] === " " ? 25 : shortened.lastIndexOf(" ");
  return `${wordBreak > 0 ? shortened.slice(0, wordBreak) : shortened}…`;
}
export type RemovedVerificationQuestion = {
  question: VerificationQuestion;
  index: number;
  beforeId?: string;
  afterId?: string;
};

const generalSuggestions = [
  "Za którą część opisanego projektu kandydat odpowiadał od początku do końca?",
  "Jak sprawdzono, czy rozwiązanie spełniło potrzeby użytkowników?",
  "Co zmieniono po zebraniu uwag od osób korzystających z rozwiązania?",
];

export function availableVerificationSuggestions(jobId: string, questions: VerificationQuestion[]) {
  const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl");
  const existing = new Set(questions.map((question) => normalize(question.text)));
  const suggestions =
    jobId === verificationJobId ? translator.additionalQuestions : generalSuggestions;
  return suggestions.filter((text) => !existing.has(normalize(text)));
}

export function offerVerificationQuestions(
  byOffer: Record<string, VerificationQuestion[]>,
  jobId: string,
): VerificationQuestion[] {
  if (Object.hasOwn(byOffer, jobId)) return byOffer[jobId];
  if (jobId !== verificationJobId) return [];
  return translator.questions.map((question) => ({
    id: question.id,
    text: question.question,
    source: "ai",
    accepted: false,
    revision: null,
    answers: [],
  }));
}

export const unavailableVerificationAnswer = {
  status: "unavailable",
  message: missingVerificationAnswer,
} as const;

export function resolveVerificationAnswer(question: VerificationQuestion, candidateId: string) {
  if (question.revision === null) {
    const response = translator.questions
      .find((item) => item.id === question.id)
      ?.evaluations.find((item) => item.candidateId === candidateId);
    if (response) return { status: "prepared", response } as const;
  } else {
    const answer = question.answers.find((item) => item.candidateId === candidateId);
    const materials = verificationMaterials.find((item) => item.candidateId === candidateId);
    if (answer && materials) {
      const source = answer.sourceField && materials.materials[answer.sourceField].source;
      return { status: "generated", response: { ...answer, source } } as const;
    }
  }
  return unavailableVerificationAnswer;
}
