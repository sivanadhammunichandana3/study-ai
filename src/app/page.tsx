import { Suspense } from "react";
import { connection } from "next/server";
import {
  getLatestStudyPlan,
  getPerformanceAnalytics,
  listAllFlashcards,
  listLatestQuizzesPerNote,
  listNotes,
} from "@/lib/db";
import { getTodayIso } from "@/lib/scheduler";
import StudyWorkspace from "@/components/StudyWorkspace";

async function WorkspaceWithNotes() {
  await connection();
  const initialNotes = listNotes();
  const initialFlashcards = listAllFlashcards();
  const initialQuizzes = listLatestQuizzesPerNote();
  const initialAnalytics = getPerformanceAnalytics();
  const initialSchedule = getLatestStudyPlan();
  const todayIso = getTodayIso();

  return (
    <StudyWorkspace
      initialNotes={initialNotes}
      initialFlashcards={initialFlashcards}
      initialQuizzes={initialQuizzes}
      initialAnalytics={initialAnalytics}
      initialSchedule={initialSchedule}
      todayIso={todayIso}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-light-surface dark:bg-dark-surface flex items-center justify-center text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Loading StudyAI workspace...
        </div>
      }
    >
      <WorkspaceWithNotes />
    </Suspense>
  );
}
