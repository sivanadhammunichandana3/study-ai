import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  createQuizWithQuestions,
  getLatestQuizForNote,
  getNoteById,
  listLatestQuizzesPerNote,
} from "@/lib/db";
import { generateMcqQuiz } from "@/lib/gemini";
import { handleApiError } from "@/lib/api-error";

function parsePositiveId(value: unknown): number | null {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export const maxDuration = 60;

/**
 * GET /api/quizzes
 * Returns the latest saved quiz for ?noteId=<id>, or the latest quiz per note.
 */
export async function GET(request: NextRequest) {
  await connection();
  const noteIdParam = request.nextUrl.searchParams.get("noteId");

  if (noteIdParam === null) {
    const quizzes = await listLatestQuizzesPerNote();
    return NextResponse.json({ quizzes });
  }

  const noteId = parsePositiveId(noteIdParam);
  if (!noteId) {
    return NextResponse.json({ error: "Invalid noteId." }, { status: 400 });
  }

  const note = await getNoteById(noteId);
  if (!note) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  const quiz = await getLatestQuizForNote(noteId);
  return NextResponse.json({ quiz });
}

/**
 * POST /api/quizzes
 * Generates a 10-question topic-tagged MCQ quiz with Gemini and saves it in SQLite.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      noteId?: unknown;
    } | null;

    const noteId = parsePositiveId(body?.noteId);
    if (!noteId) {
      return NextResponse.json(
        { error: "Please select a valid saved note first." },
        { status: 400 }
      );
    }

    const note = await getNoteById(noteId);
    if (!note) {
      return NextResponse.json(
        { error: "Selected note was not found." },
        { status: 404 }
      );
    }

    const questions = await generateMcqQuiz({
      title: note.title,
      content: note.content,
      questionCount: 10,
    });

    const quiz = await createQuizWithQuestions(noteId, note.title, questions);
    return NextResponse.json({ quiz }, { status: 201 });
  } catch (error) {
    return handleApiError(
      error,
      "POST /api/quizzes",
      "Something went wrong while generating the quiz. Please try again."
    );
  }
}
