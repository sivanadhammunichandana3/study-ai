import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getPerformanceAnalytics } from "@/lib/db";

/**
 * GET /api/analytics
 * Computes performance stats, per-topic accuracy, and weak topics (<60%)
 * directly from SQLite quiz history without calling Gemini.
 */
export async function GET() {
  await connection();
  const analytics = await getPerformanceAnalytics();
  return NextResponse.json({ analytics });
}
