import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  deleteStudyPlans,
  getLatestStudyPlan,
  getPerformanceAnalytics,
  listNotes,
  saveStudyPlan,
  toggleStudyPlanItem,
} from "@/lib/db";
import {
  buildStudySchedule,
  getTodayIso,
  isValidIsoDate,
} from "@/lib/scheduler";
import { handleApiError } from "@/lib/api-error";

/**
 * GET /api/schedule
 * Returns the saved day-by-day study schedule from SQLite.
 */
export async function GET() {
  await connection();
  const schedule = await getLatestStudyPlan();
  return NextResponse.json({ schedule });
}

/**
 * POST /api/schedule
 * Calculates a day-by-day study schedule from saved notes and quiz performance
 * strictly in code (no Gemini calls) and persists it in SQLite.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      examDate?: unknown;
      hoursPerDay?: unknown;
      startDate?: unknown;
    } | null;

    const examDate =
      typeof body?.examDate === "string" ? body.examDate.trim() : "";
    const hoursPerDay = Number(body?.hoursPerDay);
    const startDate =
      typeof body?.startDate === "string" && isValidIsoDate(body.startDate.trim())
        ? body.startDate.trim()
        : getTodayIso();

    if (!isValidIsoDate(examDate)) {
      return NextResponse.json(
        { error: "Please select a valid exam date." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(hoursPerDay) || hoursPerDay < 0.5 || hoursPerDay > 12) {
      return NextResponse.json(
        { error: "Study hours per day must be between 0.5 and 12." },
        { status: 400 }
      );
    }

    const [notes, analytics] = await Promise.all([
      listNotes(),
      getPerformanceAnalytics(),
    ]);

    let items;
    try {
      items = buildStudySchedule({
        startDate,
        examDate,
        hoursPerDay,
        notes,
        analytics,
      });
    } catch (validationError) {
      const message =
        validationError instanceof Error
          ? validationError.message
          : "Could not create study schedule.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const schedule = await saveStudyPlan({
      examDate,
      startDate,
      hoursPerDay,
      items,
    });

    return NextResponse.json({ schedule }, { status: 201 });
  } catch (error) {
    return handleApiError(
      error,
      "POST /api/schedule",
      "Something went wrong while creating your study schedule."
    );
  }
}

/**
 * PATCH /api/schedule
 * Toggles completion status for a scheduled study block in SQLite.
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      itemId?: unknown;
      completed?: unknown;
    } | null;

    const itemId = Number(body?.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0 || typeof body?.completed !== "boolean") {
      return NextResponse.json(
        { error: "Invalid schedule item update." },
        { status: 400 }
      );
    }

    const schedule = await toggleStudyPlanItem(itemId, body.completed);
    if (!schedule) {
      return NextResponse.json(
        { error: "Schedule item not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ schedule });
  } catch (error) {
    return handleApiError(
      error,
      "PATCH /api/schedule",
      "Could not update study block."
    );
  }
}

/**
 * DELETE /api/schedule
 * Clears the saved study schedule from SQLite.
 */
export async function DELETE() {
  await deleteStudyPlans();
  return NextResponse.json({ cleared: true });
}
