"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  ClipboardPaste,
  Clock,
  FileUp,
  Flame,
  Play,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  NoteRecord,
  PerformanceAnalytics,
  StudyPlanItemRecord,
  StudyPlanWithItems,
} from "@/types/study";
import type { NavTab } from "@/components/AppSidebar";

interface HomePanelProps {
  notes: NoteRecord[];
  analytics: PerformanceAnalytics;
  schedule: StudyPlanWithItems | null;
  todayIso: string;
  onQuickAddNotes: (mode: "text" | "pdf") => void;
  onNavigate: (tab: NavTab) => void;
  onJumpToNote: (
    noteId: number,
    targetTab: "notes" | "flashcards" | "quiz"
  ) => void;
  onToggleScheduleItem: (itemId: number, completed: boolean) => Promise<void>;
}

function getTimeGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatTodayLabel(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function formatShortDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

function subscribeNoop() {
  return () => {};
}

function getGreetingSnapshot(): string {
  return getTimeGreeting(new Date().getHours());
}

function getGreetingServerSnapshot(): string {
  return getTimeGreeting(new Date().getHours());
}

export default function HomePanel({
  notes,
  analytics,
  schedule,
  todayIso,
  onQuickAddNotes,
  onNavigate,
  onJumpToNote,
  onToggleScheduleItem,
}: HomePanelProps) {
  const greeting = useSyncExternalStore(
    subscribeNoop,
    getGreetingSnapshot,
    getGreetingServerSnapshot
  );
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const todayItems = schedule
    ? schedule.items.filter((item) => item.study_date === todayIso)
    : [];

  // Fallback to the earliest upcoming scheduled day if today has no items
  const upcomingItems =
    schedule && todayItems.length === 0
      ? (() => {
          const nextItem = schedule.items.find(
            (item) => item.study_date >= todayIso
          );
          if (!nextItem) return [];
          return schedule.items.filter(
            (item) => item.study_date === nextItem.study_date
          );
        })()
      : [];

  const displayItems = todayItems.length > 0 ? todayItems : upcomingItems;
  const showingToday = todayItems.length > 0;

  // Ring progress: today's completed vs total study blocks (or overall if no blocks today)
  const ringItems =
    todayItems.length > 0 ? todayItems : (schedule?.items ?? []);
  const completedCount = ringItems.filter((i) => i.completed).length;
  const totalCount = ringItems.length;
  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const completedMinutes = ringItems
    .filter((i) => i.completed)
    .reduce((sum, i) => sum + i.minutes, 0);
  const totalMinutes = ringItems.reduce((sum, i) => sum + i.minutes, 0);

  const circumference = 2 * Math.PI * 50; // r = 50 -> 314.16
  const dashOffset = circumference - (progressPct / 100) * circumference;

  const firstPendingId =
    displayItems.find((item) => !item.completed)?.id ?? null;

  async function handleToggle(item: StudyPlanItemRecord) {
    setTogglingId(item.id);
    try {
      await onToggleScheduleItem(item.id, !item.completed);
    } finally {
      setTogglingId(null);
    }
  }

  const subtitleParts = [
    formatTodayLabel(todayIso),
    `${notes.length} ${notes.length === 1 ? "note" : "notes"} saved`,
    `${analytics.total_quizzes_taken} ${
      analytics.total_quizzes_taken === 1 ? "quiz" : "quizzes"
    } taken`,
  ];
  if (schedule) {
    subtitleParts.push(`Exam ${formatShortDate(schedule.exam_date)}`);
  }

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-8">
      {/* Header & Quick Actions */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1
            suppressHydrationWarning
            className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface"
          >
            {greeting}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {subtitleParts.join(" · ")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onQuickAddNotes("pdf")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            <FileUp className="w-[18px] h-[18px]" />
            <span>Upload PDF</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickAddNotes("text")}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            <ClipboardPaste className="w-[18px] h-[18px]" />
            <span>Paste notes</span>
          </button>
        </div>
      </header>

      {/* Top Grid: Daily Study Ring + Weak Topics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Circular Progress Ring Card */}
        <article className="lg:col-span-5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex items-center gap-6 h-full">
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <svg
              className="w-28 h-28 -rotate-90"
              viewBox="0 0 120 120"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="homeProgressRingGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#7C3AED" />
                  <stop offset="100%" stopColor="#3B82F6" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                className="text-light-surface-container-high dark:text-dark-surface-container-high"
              />
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="url(#homeProgressRingGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {progressPct}%
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 min-w-0">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {showingToday ? "Daily study goal" : "Study plan progress"}
            </h2>
            {totalCount > 0 ? (
              <>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {completedCount} of {totalCount} block
                  {totalCount === 1 ? "" : "s"} ({formatDuration(completedMinutes)}{" "}
                  of {formatDuration(totalMinutes)})
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <TrendingUp className="w-4 h-4 text-light-success dark:text-dark-success shrink-0" />
                  <span className="font-label text-label-sm text-light-success dark:text-dark-success tabular-nums">
                    {analytics.total_quizzes_taken > 0
                      ? `${analytics.average_score_percent}% avg quiz score`
                      : `${notes.length} ${notes.length === 1 ? "note" : "notes"} ready`}
                  </span>
                </div>
              </>
            ) : (
              <>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No study schedule set yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("schedule")}
                  className="self-start pt-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded"
                >
                  Create study schedule →
                </button>
              </>
            )}
          </div>
        </article>

        {/* Weak Topics Card */}
        <article className="lg:col-span-7 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col justify-between gap-4 h-full">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Weak topics to prioritize
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Topics below your 60% exam readiness target.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("dashboard")}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded"
            >
              View analytics
            </button>
          </header>

          {analytics.weak_topics.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {analytics.weak_topics.slice(0, 6).map((topic) => {
                const isCritical = topic.accuracy_percent < 50;
                return (
                  <button
                    key={topic.topic}
                    type="button"
                    onClick={() => {
                      if (topic.note_id) {
                        onJumpToNote(topic.note_id, "quiz");
                      } else {
                        onNavigate("dashboard");
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm hover:opacity-90 transition-opacity duration-150 tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                      isCritical
                        ? "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                        : "bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container"
                    }`}
                  >
                    {isCritical ? (
                      <Flame className="w-[15px] h-[15px] shrink-0" />
                    ) : (
                      <AlertTriangle className="w-[15px] h-[15px] shrink-0" />
                    )}
                    <span>
                      {topic.topic} · {topic.accuracy_percent}%
                    </span>
                  </button>
                );
              })}
            </div>
          ) : analytics.total_quizzes_taken > 0 ? (
            <div className="flex items-center gap-2.5 rounded-md bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container px-3.5 py-2.5 font-label text-label-sm">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                All tested topics are currently at or above 60% accuracy.
              </span>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-4 py-3">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Take a 10-question MCQ quiz to automatically identify weak
                topics.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("quiz")}
                className="shrink-0 px-3 py-1.5 rounded-md bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
              >
                Open Quiz
              </button>
            </div>
          )}
        </article>
      </section>

      {/* Today's Study Plan */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {showingToday
              ? "Today's study plan"
              : displayItems.length > 0
                ? `Next scheduled study day · ${formatShortDate(displayItems[0].study_date)}`
                : "Today's study plan"}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("schedule")}
            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded"
          >
            Full schedule
          </button>
        </div>

        {displayItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {displayItems.map((item) => {
              const isNextActive = item.id === firstPendingId;
              const isCompleted = item.completed;

              const actionTarget: "notes" | "flashcards" | "quiz" =
                isCompleted
                  ? "notes"
                  : item.priority === "high"
                    ? "quiz"
                    : "flashcards";
              const actionLabel = isCompleted
                ? "Revisit notes"
                : isNextActive
                  ? "Start session"
                  : item.priority === "high"
                    ? "Take quiz"
                    : "Practice";

              return (
                <article
                  key={item.id}
                  className={`rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 transition-colors ${
                    isNextActive
                      ? "border border-accent-violet dark:border-accent-violet shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.16)]"
                      : "border border-light-outline-variant dark:border-dark-outline-variant"
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => void handleToggle(item)}
                      aria-label={
                        isCompleted
                          ? `Mark ${item.topic} incomplete`
                          : `Mark ${item.topic} complete`
                      }
                      className={`w-6 h-6 mt-0.5 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                        isCompleted
                          ? "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
                          : isNextActive
                            ? "bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container"
                            : "bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-4 h-4" />
                      ) : isNextActive ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`font-title text-title-md text-light-on-surface dark:text-dark-on-surface ${
                            isCompleted ? "line-through opacity-75" : ""
                          }`}
                        >
                          {item.topic}
                        </h3>
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {item.minutes} min · {item.note_title}
                        </span>
                        {item.priority === "high" && !isCompleted && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm">
                            <Flame className="w-3 h-3" />
                            Weak
                          </span>
                        )}
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.task_description}
                      </p>
                    </div>
                  </div>

                  {item.note_id && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToNote(item.note_id!, actionTarget)
                      }
                      className={`shrink-0 text-center rounded-md transition-opacity duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                        isNextActive
                          ? "px-4 py-2 bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary font-label text-label-lg hover:opacity-95"
                          : "px-3.5 py-2 bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:opacity-90"
                      }`}
                    >
                      {actionLabel}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-dashed border-light-outline dark:border-dark-outline p-8 text-center flex flex-col items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="max-w-md space-y-1">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {notes.length === 0
                  ? "Add your first study notes to get started"
                  : schedule
                    ? "All scheduled study days are in the past"
                    : "No study schedule created yet"}
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {notes.length === 0
                  ? "Upload a lecture PDF or paste notes to generate a concise summary, flashcards, and quizzes."
                  : "Enter your exam date and daily hours to generate a day-by-day plan that prioritizes your weak topics."}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onNavigate(notes.length === 0 ? "notes" : "schedule")
              }
              className="mt-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary font-label text-label-lg shadow-sm hover:opacity-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {notes.length === 0
                  ? "Add Study Notes"
                  : "Build Study Schedule"}
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
