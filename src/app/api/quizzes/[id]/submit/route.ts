import { NextRequest, NextResponse } from "next/server";
import {
  getQuizById,
  recalculateActiveStudyPlan,
  saveQuizAttempt,
  type SubmitQuizAnswerInput,
} from "@/lib/db";
import { handleApiError } from "@/lib/api-error";

function parsePositiveId(value: unknown): number | null {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * POST /api/quizzes/[id]/submit
 * Grades the submitted MCQ answers on the server and saves the attempt +
 * topic-tagged answers in SQLite for Phase 4 weak-topic analytics.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const quizId = parsePositiveId(rawId);

    if (!quizId) {
      return NextResponse.json({ error: "Invalid quiz ID." }, { status: 400 });
    }

    const quiz = await getQuizById(quizId);
    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
    }

    const body = (await request.json().catch(() => null)) as {
      answers?: unknown;
    } | null;

    if (!Array.isArray(body?.answers)) {
      return NextResponse.json(
        { error: "Invalid quiz submission payload." },
        { status: 400 }
      );
    }

    const parsedAnswers: SubmitQuizAnswerInput[] = [];
    for (const item of body.answers) {
      if (!item || typeof item !== "object") continue;
      const record = item as Record<string, unknown>;
      const questionId = parsePositiveId(record.questionId);
      const selectedIndex =
        typeof record.selectedIndex === "number" &&
        Number.isInteger(record.selectedIndex) &&
        record.selectedIndex >= 0 &&
        record.selectedIndex <= 3
          ? record.selectedIndex
          : null;

      if (questionId !== null && selectedIndex !== null) {
        parsedAnswers.push({ questionId, selectedIndex });
      }
    }

    const questionIds = new Set(quiz.questions.map((q) => q.id));
    const answeredIds = new Set(
      parsedAnswers
        .filter((a) => questionIds.has(a.questionId))
        .map((a) => a.questionId)
    );

    if (answeredIds.size < quiz.questions.length) {
      return NextResponse.json(
        {
          error: `Please answer all ${quiz.questions.length} questions before submitting.`,
        },
        { status: 400 }
      );
    }

    const attempt = await saveQuizAttempt(quizId, parsedAnswers);
    const updatedSchedule = await recalculateActiveStudyPlan();
    return NextResponse.json(
      { attempt, schedule: updatedSchedule },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(
      error,
      "POST /api/quizzes/[id]/submit",
      "Something went wrong while saving your quiz answers. Please try again."
    );
  }
}
