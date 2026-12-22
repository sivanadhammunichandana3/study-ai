import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  createNote,
  listNotes,
  recalculateActiveStudyPlan,
} from "@/lib/db";
import { GeminiError, generateStudySummary } from "@/lib/gemini";
import { extractTextFromPdf, MAX_PDF_BYTES } from "@/lib/pdf";

const MIN_TEXT_CHARS = 15;
const MAX_TEXT_CHARS = 100_000;

export const maxDuration = 60;

/**
 * GET /api/notes
 * Returns all saved study notes and their summaries, newest first.
 */
export async function GET() {
  await connection();
  const notes = await listNotes();
  return NextResponse.json({ notes });
}

/**
 * POST /api/notes
 * Accepts either pasted text (JSON or FormData) or an uploaded PDF (FormData),
 * extracts text, generates a concise Gemini summary, and saves everything in SQLite.
 */
export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    let customTitle = "";
    let pastedText = "";
    let pdfFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawTitle = formData.get("title");
      const rawContent = formData.get("content");
      const rawFile = formData.get("file");

      customTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
      pastedText = typeof rawContent === "string" ? rawContent.trim() : "";
      if (rawFile instanceof File && rawFile.size > 0) {
        pdfFile = rawFile;
      }
    } else {
      const body = (await request.json().catch(() => null)) as {
        title?: unknown;
        content?: unknown;
      } | null;

      customTitle =
        typeof body?.title === "string" ? body.title.trim() : "";
      pastedText =
        typeof body?.content === "string" ? body.content.trim() : "";
    }

    if (pdfFile) {
      const isPdf =
        pdfFile.type === "application/pdf" ||
        pdfFile.name.toLowerCase().endsWith(".pdf");

      if (!isPdf) {
        return NextResponse.json(
          { error: "Please upload a valid .pdf file." },
          { status: 400 }
        );
      }

      if (pdfFile.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { error: "PDF is too large. Please upload a file under 15 MB." },
          { status: 400 }
        );
      }

      const arrayBuffer = await pdfFile.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      const extracted = await extractTextFromPdf(bytes);

      let result;
      if (extracted.isLowText) {
        const pdfBase64 = Buffer.from(bytes).toString("base64");
        result = await generateStudySummary({
          title: customTitle,
          pdfBase64,
          fileName: pdfFile.name,
        });
      } else {
        result = await generateStudySummary({
          title: customTitle,
          content: extracted.text,
          fileName: pdfFile.name,
        });
      }

      const savedContent =
        extracted.text ||
        result.extractedNotes ||
        `[Uploaded PDF: ${pdfFile.name} (${extracted.pageCount} pages)]`;

      const note = await createNote({
        title: customTitle || result.title,
        source_type: "pdf",
        file_name: pdfFile.name,
        content: savedContent,
        summary: result.summary,
      });

      const updatedSchedule = await recalculateActiveStudyPlan();
      return NextResponse.json(
        { note, schedule: updatedSchedule },
        { status: 201 }
      );
    }

    if (!pastedText || pastedText.length < MIN_TEXT_CHARS) {
      return NextResponse.json(
        {
          error: `Please paste at least ${MIN_TEXT_CHARS} characters of study notes or upload a PDF.`,
        },
        { status: 400 }
      );
    }

    if (pastedText.length > MAX_TEXT_CHARS) {
      return NextResponse.json(
        {
          error: `Notes are too long (limit ${MAX_TEXT_CHARS.toLocaleString()} characters).`,
        },
        { status: 400 }
      );
    }

    const result = await generateStudySummary({
      title: customTitle,
      content: pastedText,
    });

    const note = await createNote({
      title: customTitle || result.title,
      source_type: "text",
      file_name: null,
      content: pastedText,
      summary: result.summary,
    });

    const updatedSchedule = await recalculateActiveStudyPlan();
    return NextResponse.json(
      { note, schedule: updatedSchedule },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof GeminiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    console.error("POST /api/notes error:", error);
    const rawMessage =
      error instanceof Error ? error.message.trim() : "";
    const message =
      rawMessage && !rawMessage.includes("{")
        ? rawMessage
        : "Something went wrong while summarizing your notes. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
