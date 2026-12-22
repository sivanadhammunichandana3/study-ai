import { NextResponse } from "next/server";
import { GeminiError } from "@/lib/gemini";

/**
 * Maps server errors to clean JSON responses without exposing raw JSON payloads.
 */
export function handleApiError(
  error: unknown,
  context: string,
  fallbackMessage: string
) {
  if (error instanceof GeminiError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }

  console.error(`${context}:`, error);
  const rawMessage = error instanceof Error ? error.message.trim() : "";
  const message =
    rawMessage && !rawMessage.includes("{") ? rawMessage : fallbackMessage;

  return NextResponse.json({ error: message }, { status: 500 });
}
