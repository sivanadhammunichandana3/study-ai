import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  deleteNote,
  getNoteById,
  recalculateActiveStudyPlan,
  updateNoteSummary,
} from "@/lib/db";
import { GeminiError, generateStudySummary } from "@/lib/gemini";

function parseId(rawId: string): number | null {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const maxDuration = 60;

/**
 * GET /api/notes/[id]
 * Returns a single saved note by ID.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  await connection();
  const { id: rawId } = await params;
  const id = parseId(rawId);

  if (!id) {
    return NextResponse.json({ error: "Invalid note ID." }, { status: 400 });
  }

  const note = await getNoteById(id);
  if (!note) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  return NextResponse.json({ note });
}

/**
 * POST /api/notes/[id]
 * Regenerates the concise Gemini summary for an existing note.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawId } = await params;
    const id = parseId(rawId);

    if (!id) {
      return NextResponse.json({ error: "Invalid note ID." }, { status: 400 });
    }

    const existing = await getNoteById(id);
    if (!existing) {
      return NextResponse.json({ error: "Note not found." }, { status: 404 });
    }

    const result = await generateStudySummary({
      title: existing.title,
      content: existing.content,
      fileName: existing.file_name,
    });

    const updated = await updateNoteSummary(id, result.summary);
    return NextResponse.json({ note: updated });
  } catch (error) {
    if (error instanceof GeminiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error("POST /api/notes/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to regenerate summary." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/notes/[id]
 * Deletes a saved note from SQLite.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await params;
  const id = parseId(rawId);

  if (!id) {
    return NextResponse.json({ error: "Invalid note ID." }, { status: 400 });
  }

  const removed = await deleteNote(id);
  if (!removed) {
    return NextResponse.json({ error: "Note not found." }, { status: 404 });
  }

  const updatedSchedule = await recalculateActiveStudyPlan();
  return NextResponse.json({ deleted: true, schedule: updatedSchedule });
}
