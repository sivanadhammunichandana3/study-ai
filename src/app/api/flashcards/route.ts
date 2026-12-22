import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  getNoteById,
  listAllFlashcards,
  listFlashcardsByNote,
  replaceFlashcardsForNote,
} from "@/lib/db";
import { GeminiError, generateFlashcards } from "@/lib/gemini";

function parsePositiveId(value: unknown): number | null {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export const maxDuration = 60;

/**
 * GET /api/flashcards
 * Lists saved flashcards, optionally filtered by ?noteId=<id>.
 */
export async function GET(request: NextRequest) {
  await connection();
  const noteIdParam = request.nextUrl.searchParams.get("noteId");

  if (noteIdParam === null) {
    const flashcards = await listAllFlashcards();
    return NextResponse.json({ flashcards });
  }

  const noteId = parsePositiveId(noteIdParam);
  if (!noteId) {
    return NextResponse.json({ error: "Invalid noteId." }, { status: 400 });
  }

  const note = await getNoteById(noteId);
  if (!note) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  const flashcards = await listFlashcardsByNote(noteId);
  return NextResponse.json({ flashcards });
}

/**
 * POST /api/flashcards
 * Generates flip flashcards for a saved note with Gemini and saves them in SQLite.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      noteId?: unknown;
      count?: unknown;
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

    const requestedCount =
      typeof body?.count === "number" ? body.count : undefined;

    const generated = await generateFlashcards({
      title: note.title,
      content: note.content,
      count: requestedCount,
    });

    const flashcards = await replaceFlashcardsForNote(noteId, generated);
    return NextResponse.json({ flashcards }, { status: 201 });
  } catch (error) {
    if (error instanceof GeminiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error("POST /api/flashcards error:", error);
    const rawMessage = error instanceof Error ? error.message.trim() : "";
    const message =
      rawMessage && !rawMessage.includes("{")
        ? rawMessage
        : "Something went wrong while generating flashcards. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
