import "server-only";
import { ApiError, GoogleGenAI, type ContentListUnion } from "@google/genai";
import type {
  CreateFlashcardInput,
  CreateQuizQuestionInput,
} from "@/lib/db";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_BACKUP_MODEL = "gemini-3.8-flash";
const MAX_SOURCE_CHARS = 80_000;
const MAX_503_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 800;

export class GeminiError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "GeminiError";
    this.status = status;
  }
}

interface SummaryRequest {
  title?: string;
  content?: string;
  pdfBase64?: string;
  fileName?: string | null;
}

export interface SummaryResult {
  title: string;
  summary: string;
  extractedNotes?: string;
}

interface FlashcardsRequest {
  title: string;
  content: string;
  count?: number;
}

interface QuizRequest {
  title: string;
  content: string;
  questionCount?: number;
}

interface ParsedApiErrorDetails {
  code?: number;
  statusText?: string;
  detail?: string;
}

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const primaryModel =
    process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const rawBackup = process.env.GEMINI_BACKUP_MODEL?.trim();
  const backupModel =
    rawBackup && rawBackup !== primaryModel
      ? rawBackup
      : primaryModel !== DEFAULT_BACKUP_MODEL && rawBackup === undefined
        ? DEFAULT_BACKUP_MODEL
        : null;

  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new GeminiError(
      "Missing GEMINI_API_KEY. Add your free Google AI Studio key to .env.local and restart the server.",
      503
    );
  }

  return { apiKey, primaryModel, backupModel };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clipSourceContent(content: string | undefined): string {
  const trimmed = content?.trim() ?? "";
  return trimmed.length > MAX_SOURCE_CHARS
    ? `${trimmed.slice(0, MAX_SOURCE_CHARS)}\n\n[Note truncated for length]`
    : trimmed;
}

function buildFallbackTitle(
  customTitle: string | undefined,
  fileName: string | null | undefined,
  content: string | undefined
): string {
  if (customTitle && customTitle.trim()) {
    return customTitle.trim();
  }
  if (fileName) {
    return fileName.replace(/\.pdf$/i, "").trim() || "PDF Study Notes";
  }
  const firstLine = content
    ?.split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (firstLine) {
    return firstLine.length > 60 ? `${firstLine.slice(0, 57)}...` : firstLine;
  }
  return "Study Notes";
}

function parseJsonObject(rawText: string): Record<string, unknown> | null {
  const trimmed = rawText.trim();
  const unwrapped = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    const parsed = JSON.parse(unwrapped);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Extracts a clean message from @google/genai ApiError strings, which often
 * embed raw JSON like {"error":{"code":503,"message":"...","status":"UNAVAILABLE"}}.
 */
function parseApiErrorDetails(error: unknown): ParsedApiErrorDetails {
  const statusFromProp =
    error instanceof ApiError
      ? error.status
      : typeof (error as { status?: unknown })?.status === "number"
        ? (error as { status: number }).status
        : undefined;

  const rawMessage = error instanceof Error ? error.message.trim() : "";

  const jsonStart = rawMessage.indexOf("{");
  const jsonEnd = rawMessage.lastIndexOf("}");
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    const maybeJson = rawMessage.slice(jsonStart, jsonEnd + 1);
    try {
      const parsed = JSON.parse(maybeJson) as {
        error?: { code?: unknown; message?: unknown; status?: unknown };
        message?: unknown;
      };
      const nested = parsed.error ?? parsed;
      const code =
        typeof (nested as { code?: unknown }).code === "number"
          ? (nested as { code: number }).code
          : statusFromProp;
      const statusText =
        typeof (nested as { status?: unknown }).status === "string"
          ? (nested as { status: string }).status
          : undefined;
      const detail =
        typeof nested.message === "string" ? nested.message.trim() : undefined;

      return { code, statusText, detail };
    } catch {
      // Fall through to plain-text handling
    }
  }

  return {
    code: statusFromProp,
    detail: rawMessage || undefined,
  };
}

function isServiceUnavailable503(error: unknown): boolean {
  const details = parseApiErrorDetails(error);
  if (details.code === 503) {
    return true;
  }

  const combined = `${details.statusText ?? ""} ${details.detail ?? ""}`.toLowerCase();
  return (
    combined.includes("503") ||
    combined.includes("unavailable") ||
    combined.includes("overloaded") ||
    combined.includes("high demand")
  );
}

function mapGeminiError(
  error: unknown,
  model: string,
  triedBackup: boolean
): GeminiError {
  if (error instanceof GeminiError) {
    return error;
  }

  const details = parseApiErrorDetails(error);
  const code = details.code;
  const combined = `${details.statusText ?? ""} ${details.detail ?? ""}`.toLowerCase();

  if (isServiceUnavailable503(error)) {
    return new GeminiError(
      triedBackup
        ? "Gemini is temporarily busy right now (503). We retried 3 times and also tried your backup model, but both are overloaded. Please wait a few seconds and try again."
        : "Gemini is temporarily busy right now (503). We retried 3 times, but the model is still overloaded. Set GEMINI_BACKUP_MODEL in .env.local or try again in a few seconds.",
      503
    );
  }

  if (
    code === 429 ||
    combined.includes("429") ||
    combined.includes("quota") ||
    combined.includes("resource_exhausted") ||
    combined.includes("rate limit")
  ) {
    return new GeminiError(
      "Gemini free-tier rate limit reached. Wait a moment and try again, or switch GEMINI_MODEL in .env.local.",
      429
    );
  }

  if (
    code === 401 ||
    code === 403 ||
    combined.includes("api_key_invalid") ||
    combined.includes("api key not valid") ||
    combined.includes("permission_denied")
  ) {
    return new GeminiError(
      "Your GEMINI_API_KEY in .env.local looks invalid or unauthorized. Double-check your key from Google AI Studio.",
      401
    );
  }

  if (code === 404 || combined.includes("not found")) {
    return new GeminiError(
      `Model "${model}" was not found or is unsupported. Update GEMINI_MODEL or GEMINI_BACKUP_MODEL in .env.local.`,
      400
    );
  }

  const detailWithoutJson = details.detail?.replace(/\{[\s\S]*\}/g, "").trim();
  const safeDetail =
    detailWithoutJson && detailWithoutJson.length > 0
      ? detailWithoutJson
      : "Please try again in a moment.";

  return new GeminiError(
    `Gemini could not complete the request right now. ${safeDetail}`,
    502
  );
}

export interface GeminiExecutionDeps {
  generateWithModel: (model: string) => Promise<string>;
  wait?: (ms: number) => Promise<void>;
}

/**
 * Calls the primary model (retrying up to 3 times on 503), then falls back
 * to the configured backup model if the primary still fails with 503.
 */
export async function executeWithRetryAndBackup(
  primaryModel: string,
  backupModel: string | null,
  deps: GeminiExecutionDeps
): Promise<{ text: string; usedModel: string }> {
  const wait = deps.wait ?? sleep;
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_503_RETRIES; attempt++) {
    try {
      const text = await deps.generateWithModel(primaryModel);
      return { text, usedModel: primaryModel };
    } catch (error) {
      lastError = error;

      if (!isServiceUnavailable503(error)) {
        throw mapGeminiError(error, primaryModel, false);
      }

      if (attempt < MAX_503_RETRIES) {
        console.warn(
          `[StudyAI] Gemini 503 on ${primaryModel}; retry ${attempt + 1}/${MAX_503_RETRIES}...`
        );
        await wait(RETRY_BASE_DELAY_MS * (attempt + 1));
      }
    }
  }

  if (backupModel && backupModel !== primaryModel) {
    console.warn(
      `[StudyAI] ${primaryModel} stayed 503 after ${MAX_503_RETRIES} retries; switching to backup model ${backupModel}.`
    );
    try {
      const text = await deps.generateWithModel(backupModel);
      return { text, usedModel: backupModel };
    } catch (backupError) {
      throw mapGeminiError(backupError, backupModel, true);
    }
  }

  throw mapGeminiError(lastError, primaryModel, false);
}

async function runGeminiJsonPrompt(
  contents: ContentListUnion,
  temperature = 0.3
): Promise<string> {
  const { apiKey, primaryModel, backupModel } = getGeminiConfig();
  const ai = new GoogleGenAI({ apiKey });

  const { text: rawText } = await executeWithRetryAndBackup(
    primaryModel,
    backupModel,
    {
      generateWithModel: async (model) => {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            temperature,
            responseMimeType: "application/json",
          },
        });
        return response.text?.trim() ?? "";
      },
    }
  );

  if (!rawText) {
    throw new GeminiError(
      "Gemini returned an empty response. Please try again.",
      502
    );
  }

  return rawText;
}

/**
 * Generates a concise, structured study summary using Gemini on the server.
 */
export async function generateStudySummary({
  title,
  content,
  pdfBase64,
  fileName,
}: SummaryRequest): Promise<SummaryResult> {
  const trimmedContent = content?.trim() ?? "";
  const isPdfFallback = Boolean(pdfBase64 && trimmedContent.length < 40);
  const clippedContent = clipSourceContent(trimmedContent);

  const instructions = `You are StudyAI, a helpful study assistant for college students.
Create a concise, high-yield study summary from the provided study material.

Return ONLY valid JSON with these keys:
- "title": a short, clear topic title (3 to 8 words).
- "summary": concise Markdown text structured with:
  ## Overview
  (2-3 crisp sentences summarizing the main idea)

  ## Key Concepts
  - **Concept Name**: short explanation
  (4 to 8 clear bullet points)

  ## Key Terms
  - **Term**: brief definition
  (only include important terms from the notes)

  ## Quick Exam Takeaways
  - 2 to 3 short takeaways to remember before an exam
${
  isPdfFallback
    ? '- "extractedNotes": plain-text transcription of the main study notes and concepts visible in the PDF so they can be saved for quizzes and flashcards.'
    : ""
}

Keep the summary concise, accurate to the provided notes, and easy for a student to review quickly.`;

  const contents: ContentListUnion = isPdfFallback
    ? [
        {
          inlineData: {
            mimeType: "application/pdf",
            data: pdfBase64!,
          },
        },
        {
          text: `${instructions}\n\nFilename: ${fileName ?? "uploaded.pdf"}`,
        },
      ]
    : `${instructions}\n\nStudy Material:\n${clippedContent}`;

  const rawText = await runGeminiJsonPrompt(contents, 0.3);
  const parsed = parseJsonObject(rawText);

  const parsedTitle =
    typeof parsed?.title === "string" ? parsed.title.trim() : undefined;
  const parsedSummary =
    typeof parsed?.summary === "string" ? parsed.summary.trim() : undefined;
  const parsedNotes =
    typeof parsed?.extractedNotes === "string"
      ? parsed.extractedNotes.trim()
      : undefined;

  return {
    title:
      title?.trim() ||
      parsedTitle ||
      buildFallbackTitle(title, fileName, trimmedContent),
    summary: parsedSummary || rawText,
    extractedNotes: parsedNotes,
  };
}

/**
 * Generates flip flashcards from a saved study note using the shared Gemini
 * retry + backup model pipeline.
 */
export async function generateFlashcards({
  title,
  content,
  count = 10,
}: FlashcardsRequest): Promise<CreateFlashcardInput[]> {
  const cardCount = Math.min(15, Math.max(5, Math.round(count)));
  const clippedContent = clipSourceContent(content);

  const prompt = `You are StudyAI, a study assistant for college students.
Generate ${cardCount} high-yield flip flashcards based strictly on the study notes below.

Return ONLY valid JSON with this structure:
{
  "flashcards": [
    {
      "front": "Clear, focused question or key term prompt",
      "back": "Concise, accurate answer in 1 to 3 clear sentences",
      "topic": "Short 2-4 word subtopic label"
    }
  ]
}

Guidelines:
- Cover the most important concepts, formulas, comparisons, and definitions.
- Keep "front" short enough to read at a glance, and "back" direct and memorable.
- Return exactly ${cardCount} cards if the notes support it.

Title: ${title}

Study Notes:
${clippedContent}`;

  const rawText = await runGeminiJsonPrompt(prompt, 0.4);
  const parsed = parseJsonObject(rawText);
  const rawCards = Array.isArray(parsed?.flashcards) ? parsed.flashcards : [];

  const cards: CreateFlashcardInput[] = [];
  for (const item of rawCards) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const front = typeof record.front === "string" ? record.front.trim() : "";
    const back = typeof record.back === "string" ? record.back.trim() : "";
    const topic =
      typeof record.topic === "string" && record.topic.trim()
        ? record.topic.trim()
        : "General";

    if (front && back) {
      cards.push({ front, back, topic });
    }
  }

  if (cards.length === 0) {
    throw new GeminiError(
      "Gemini could not build flashcards from these notes. Please try again.",
      502
    );
  }

  return cards.slice(0, cardCount);
}

function normalizeCorrectIndex(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3) {
    return value;
  }
  if (typeof value === "string") {
    const clean = value.trim().toUpperCase();
    if (clean === "0" || clean === "A") return 0;
    if (clean === "1" || clean === "B") return 1;
    if (clean === "2" || clean === "C") return 2;
    if (clean === "3" || clean === "D") return 3;
  }
  return null;
}

/**
 * Generates a 10-question topic-tagged MCQ quiz from saved study notes using
 * the shared Gemini retry + backup model pipeline.
 */
export async function generateMcqQuiz({
  title,
  content,
  questionCount = 10,
}: QuizRequest): Promise<CreateQuizQuestionInput[]> {
  const targetCount = Math.min(10, Math.max(5, Math.round(questionCount)));
  const clippedContent = clipSourceContent(content);

  const prompt = `You are StudyAI, a study assistant for college students.
Create a ${targetCount}-question multiple-choice quiz strictly based on the study notes below.

Return ONLY valid JSON with this exact structure:
{
  "questions": [
    {
      "topic": "Short 2-4 word topic tag (group related questions under the same topic name)",
      "question": "Clear multiple-choice question testing understanding",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Short 1-2 sentence explanation of why the correct option is right."
    }
  ]
}

Guidelines:
- Generate EXACTLY ${targetCount} questions covering the key concepts in the notes.
- Reuse consistent, clear "topic" tags across questions from the same subtopic (for example: "CPU Scheduling", "Round Robin", "Memory Paging") so weak topics can be identified later.
- Each question MUST have exactly 4 distinct options in "options", and "correctIndex" MUST be 0, 1, 2, or 3.
- Vary "correctIndex" across questions so answers are not all the same letter.
- Keep "explanation" concise, accurate, and helpful for studying.

Title: ${title}

Study Notes:
${clippedContent}`;

  const rawText = await runGeminiJsonPrompt(prompt, 0.35);
  const parsed = parseJsonObject(rawText);
  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];

  const questions: CreateQuizQuestionInput[] = [];
  for (const item of rawQuestions) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;

    const questionText =
      typeof record.question === "string" ? record.question.trim() : "";
    const topic =
      typeof record.topic === "string" && record.topic.trim()
        ? record.topic.trim()
        : "General";
    const explanation =
      typeof record.explanation === "string" && record.explanation.trim()
        ? record.explanation.trim()
        : "Review this concept in your saved notes.";
    const rawOptions = Array.isArray(record.options)
      ? record.options
          .map((opt) => (typeof opt === "string" ? opt.trim() : ""))
          .filter(Boolean)
      : [];
    const correctIndex = normalizeCorrectIndex(record.correctIndex);

    if (
      questionText &&
      rawOptions.length >= 4 &&
      correctIndex !== null
    ) {
      questions.push({
        topic,
        question: questionText,
        options: rawOptions.slice(0, 4),
        correct_index: correctIndex,
        explanation,
      });
    }
  }

  if (questions.length === 0) {
    throw new GeminiError(
      "Gemini could not build a multiple-choice quiz from these notes. Please try again.",
      502
    );
  }

  return questions.slice(0, targetCount);
}
