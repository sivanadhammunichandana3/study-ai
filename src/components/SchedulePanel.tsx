"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  NoteRecord,
  PerformanceAnalytics,
  StudyPlanItemRecord,
  StudyPlanWithItems,
} from "@/types/study";

interface SchedulePanelProps {
  notes: NoteRecord[];
  analytics: PerformanceAnalytics;
  schedule: StudyPlanWithItems | null;
  todayIso: string;
  isGenerating: boolean;
  onGenerateSchedule: (examDate: string, hoursPerDay: number) => Promise<void>;
  onToggleItem: (itemId: number, completed: boolean) => Promise<void>;
  onClearSchedule: () => Promise<void>;
  onJumpToNote: (
    noteId: number,
    targetTab: "notes" | "flashcards" | "quiz"
  ) => void;
  onGoToAddNotes: () => void;
}

function addDaysIso(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return dt.toISOString().slice(0, 10);
}

function formatReadableDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

function formatTileDate(isoDate: string): { weekday: string; day: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { weekday: "", day: isoDate };
  }
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }).format(dt),
    day: String(d),
  };
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
}

export default function SchedulePanel({
  notes,
  analytics,
  schedule,
  todayIso,
  isGenerating,
  onGenerateSchedule,
  onToggleItem,
  onClearSchedule,
  onJumpToNote,
  onGoToAddNotes,
}: SchedulePanelProps) {
  const minExamDate = addDaysIso(todayIso, 1);
  const defaultExamDate = schedule?.exam_date ?? addDaysIso(todayIso, 7);

  const [examDate, setExamDate] = useState(defaultExamDate);
  const [hoursPerDay, setHoursPerDay] = useState<string>(
    String(schedule?.hours_per_day ?? 2)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  if (notes.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm">
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
          <CalendarDays className="h-6 w-6" />
        </div>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1.5">
          Add Study Notes to Build Your Schedule
        </h2>
        <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
          Upload a PDF or paste lecture notes first. Then enter your exam date
          and daily hours to generate a day-by-day timeline prioritizing weak
          topics.
        </p>
        <button
          type="button"
          onClick={onGoToAddNotes}
          className="inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-4 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
        >
          <BookOpen className="h-4 w-4" />
          Go to Notes &amp; Summary
        </button>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!examDate) {
      setFormError("Please choose your exam date.");
      return;
    }

    if (examDate < minExamDate) {
      setFormError("Choose an exam date at least 1 day after today.");
      return;
    }

    const parsedHours = Number(hoursPerDay);
    if (!Number.isFinite(parsedHours) || parsedHours < 0.5 || parsedHours > 12) {
      setFormError("Enter study hours per day between 0.5 and 12.");
      return;
    }

    await onGenerateSchedule(examDate, parsedHours);
  }

  async function handleCheckboxToggle(item: StudyPlanItemRecord) {
    setTogglingId(item.id);
    try {
      await onToggleItem(item.id, !item.completed);
    } finally {
      setTogglingId(null);
    }
  }

  const groupedDays: Array<{
    dayNumber: number;
    studyDate: string;
    isRevisionDay: boolean;
    totalMinutes: number;
    items: StudyPlanItemRecord[];
  }> = [];

  if (schedule) {
    const byDay = new Map<number, (typeof groupedDays)[number]>();
    for (const item of schedule.items) {
      let group = byDay.get(item.day_number);
      if (!group) {
        group = {
          dayNumber: item.day_number,
          studyDate: item.study_date,
          isRevisionDay: item.is_revision_day,
          totalMinutes: 0,
          items: [],
        };
        byDay.set(item.day_number, group);
        groupedDays.push(group);
      }
      group.totalMinutes += item.minutes;
      group.items.push(item);
    }
  }

  const totalBlocks = schedule?.items.length ?? 0;
  const completedBlocks =
    schedule?.items.filter((i) => i.completed).length ?? 0;
  const weakMinutesTotal =
    schedule?.items
      .filter((i) => i.priority === "high")
      .reduce((sum, i) => sum + i.minutes, 0) ?? 0;

  // Week calendar strip: show up to 7 upcoming days (or first 7 if all past)
  const upcomingWindow = groupedDays.filter((d) => d.studyDate >= todayIso);
  const calendarStripDays = (
    upcomingWindow.length > 0 ? upcomingWindow : groupedDays
  ).slice(0, 7);

  return (
    <div className="flex flex-col gap-6">
      {/* Configuration Form Card */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Plan your exam countdown
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Calculated locally from your saved notes and quiz scores. Updates
              automatically after every new quiz submission.
            </p>
          </div>
          {schedule && (
            <button
              type="button"
              onClick={() => void onClearSchedule()}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error dark:focus-visible:ring-dark-error"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Schedule
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-end"
        >
          <div className="sm:col-span-4">
            <label
              htmlFor="exam-date"
              className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
            >
              Exam Date
            </label>
            <input
              id="exam-date"
              type="date"
              min={minExamDate}
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-accent-violet focus:outline-none focus:ring-1 focus:ring-accent-violet"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="hours-per-day"
              className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
            >
              Study Hours Per Day (0.5 – 12)
            </label>
            <input
              id="hours-per-day"
              type="number"
              step="0.5"
              min="0.5"
              max="12"
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(e.target.value)}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-accent-violet focus:outline-none focus:ring-1 focus:ring-accent-violet"
            />
          </div>

          <div className="sm:col-span-4">
            <button
              type="submit"
              disabled={isGenerating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-4 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Building plan...
                </>
              ) : schedule ? (
                <>
                  <Sparkles className="h-4 w-4" />
                  Rebuild Study Plan
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Build Study Plan
                </>
              )}
            </button>
          </div>
        </form>

        {formError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-md border border-light-error/30 dark:border-dark-error/30 bg-light-error-container dark:bg-dark-error-container px-3.5 py-2.5 font-body text-body-md text-light-on-error-container dark:text-dark-on-error-container"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {notes.length} saved note{notes.length === 1 ? "" : "s"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-label-sm ${
              analytics.weak_topics.length > 0
                ? "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                : "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
            }`}
          >
            {analytics.weak_topics.length > 0
              ? `${analytics.weak_topics.length} weak topic${
                  analytics.weak_topics.length === 1 ? "" : "s"
                } (<60%) prioritized`
              : "No weak topics (<60%) yet — balanced plan"}
          </span>
        </div>
      </section>

      {/* Active Schedule Overview & Timeline */}
      {schedule ? (
        <>
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 shadow-sm">
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Exam date
              </p>
              <p className="mt-1.5 font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {formatReadableDate(schedule.exam_date)}
              </p>
            </section>

            <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 shadow-sm">
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Study days planned
              </p>
              <p className="mt-1.5 font-title text-title-md text-light-primary dark:text-dark-primary tabular-nums">
                {groupedDays.length} day{groupedDays.length === 1 ? "" : "s"} (
                {schedule.hours_per_day} hr/day)
              </p>
            </section>

            <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 shadow-sm">
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Weak-topic focus
              </p>
              <p className="mt-1.5 font-title text-title-md text-light-error dark:text-dark-error tabular-nums">
                {weakMinutesTotal > 0
                  ? formatDuration(weakMinutesTotal)
                  : "0 min"}
              </p>
            </section>

            <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 shadow-sm">
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Completed blocks
              </p>
              <p className="mt-1.5 font-title text-title-md text-light-success dark:text-dark-success tabular-nums">
                {completedBlocks} / {totalBlocks}
              </p>
            </section>
          </div>

          {/* Calendar Date Tiles Strip */}
          {calendarStripDays.length > 0 && (
            <section
              aria-label="Upcoming study days"
              className="grid grid-cols-4 sm:grid-cols-7 gap-2.5"
            >
              {calendarStripDays.map((day) => {
                const tile = formatTileDate(day.studyDate);
                const isToday = day.studyDate === todayIso;
                return (
                  <div
                    key={day.dayNumber}
                    className={`rounded-lg p-3 flex flex-col items-center gap-1 text-center ${
                      isToday
                        ? "bg-gradient-to-br from-accent-violet to-light-secondary text-light-on-primary shadow-sm"
                        : day.isRevisionDay
                          ? "bg-light-warning-container dark:bg-dark-warning-container border border-light-warning dark:border-dark-warning text-light-on-warning-container dark:text-dark-on-warning-container"
                          : "bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface"
                    }`}
                  >
                    <span
                      className={`font-label text-label-sm ${
                        isToday
                          ? "opacity-90"
                          : day.isRevisionDay
                            ? ""
                            : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      }`}
                    >
                      {tile.weekday}
                    </span>
                    <span className="font-headline text-headline-md tabular-nums">
                      {tile.day}
                    </span>
                  </div>
                );
              })}
            </section>
          )}

          {/* Vertical Timeline */}
          <section className="flex flex-col gap-6 relative pl-6 border-l border-light-outline-variant dark:border-dark-outline-variant ml-3">
            {groupedDays.map((day) => {
              const isToday = day.studyDate === todayIso;
              const dayCompletedCount = day.items.filter(
                (i) => i.completed
              ).length;
              const isDayDone =
                day.items.length > 0 && dayCompletedCount === day.items.length;

              const dotColor = day.isRevisionDay
                ? "bg-light-warning dark:bg-dark-warning"
                : isToday
                  ? "bg-accent-violet"
                  : isDayDone
                    ? "bg-light-success dark:bg-dark-success"
                    : "bg-light-outline dark:bg-dark-outline";

              return (
                <div key={day.dayNumber} className="flex flex-col gap-3">
                  {/* Day Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 -ml-[31px]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`w-3 h-3 rounded-full ring-4 ring-light-surface dark:ring-dark-surface ${dotColor}`}
                      />
                      <h3
                        className={`font-title text-title-md tabular-nums ${
                          day.isRevisionDay
                            ? "text-light-warning dark:text-dark-warning"
                            : "text-light-on-surface dark:text-dark-on-surface"
                        }`}
                      >
                        {isToday ? "Today · " : `Day ${day.dayNumber} · `}
                        {formatReadableDate(day.studyDate)}
                        {day.isRevisionDay ? " · Revision Day" : ""}
                      </h3>
                      {day.isRevisionDay && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container border border-light-warning dark:border-dark-warning font-label text-label-sm">
                          <Sparkles className="h-3 w-3" />
                          Day Before Exam
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      <span>
                        {dayCompletedCount}/{day.items.length} done
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-light-on-surface dark:text-dark-on-surface">
                        <Clock className="h-3.5 w-3.5 text-light-primary dark:text-dark-primary" />
                        {formatDuration(day.totalMinutes)}
                      </span>
                    </div>
                  </div>

                  {/* Study Blocks for Day */}
                  <div className="flex flex-col gap-3">
                    {day.items.map((item) => {
                      const isWeak = item.priority === "high";
                      const isRevisionItem = day.isRevisionDay;

                      const blockSurface = item.completed
                        ? "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant opacity-80"
                        : isRevisionItem
                          ? "bg-light-warning-container dark:bg-dark-warning-container border-light-warning dark:border-dark-warning text-light-on-warning-container dark:text-dark-on-warning-container"
                          : isWeak
                            ? "bg-light-surface-container-low dark:bg-dark-surface-container border-light-error dark:border-dark-error shadow-sm"
                            : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-violet";

                      return (
                        <div
                          key={item.id}
                          className={`rounded-lg border p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between transition-colors ${blockSurface}`}
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={item.completed}
                              disabled={togglingId === item.id}
                              onChange={() => void handleCheckboxToggle(item)}
                              aria-label={`Mark ${item.topic} on Day ${day.dayNumber} complete`}
                              className="mt-1 w-4 h-4 rounded-sm border-light-outline dark:border-dark-outline accent-accent-violet bg-transparent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                            />

                            <div className="min-w-0 flex flex-col gap-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {isRevisionItem && !item.completed && (
                                  <Sparkles className="h-4 w-4 shrink-0" />
                                )}
                                {isWeak && !isRevisionItem && !item.completed && (
                                  <Flame className="h-4 w-4 text-light-error dark:text-dark-error shrink-0" />
                                )}
                                <p
                                  className={`font-title text-title-md ${
                                    item.completed
                                      ? "line-through opacity-75 text-light-on-surface dark:text-dark-on-surface"
                                      : isRevisionItem
                                        ? ""
                                        : "text-light-on-surface dark:text-dark-on-surface"
                                  }`}
                                >
                                  {item.topic}
                                </p>

                                {isWeak && !isRevisionItem && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm tabular-nums">
                                    Weak topic
                                    {item.accuracy_percent !== null
                                      ? ` · ${item.accuracy_percent}%`
                                      : ""}
                                  </span>
                                )}

                                {!isWeak &&
                                  !isRevisionItem &&
                                  item.priority === "medium" && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm tabular-nums">
                                      Medium priority
                                      {item.accuracy_percent !== null
                                        ? ` · ${item.accuracy_percent}%`
                                        : ""}
                                    </span>
                                  )}

                                {!isWeak &&
                                  !isRevisionItem &&
                                  item.priority === "normal" &&
                                  item.accuracy_percent !== null && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-label-sm tabular-nums">
                                      {item.accuracy_percent}%
                                    </span>
                                  )}
                              </div>

                              <p
                                className={`font-body text-body-md ${
                                  isRevisionItem && !item.completed
                                    ? "opacity-90"
                                    : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                                }`}
                              >
                                {item.task_description}
                              </p>

                              {item.note_title && (
                                <p
                                  className={`font-label text-label-sm ${
                                    isRevisionItem && !item.completed
                                      ? "opacity-80"
                                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                                  }`}
                                >
                                  Note: {item.note_title}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-label text-label-sm tabular-nums ${
                                  item.completed
                                    ? "text-light-success dark:text-dark-success"
                                    : isWeak && !isRevisionItem
                                      ? "text-light-error dark:text-dark-error"
                                      : isRevisionItem
                                        ? ""
                                        : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                                }`}
                              >
                                {item.completed
                                  ? "Completed"
                                  : isRevisionItem
                                    ? "Revision Day"
                                    : isWeak
                                      ? "High priority"
                                      : "Scheduled"}
                              </span>
                              <span className="rounded-full bg-light-primary-container dark:bg-dark-primary-container px-2.5 py-0.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
                                {formatDuration(item.minutes)}
                              </span>
                            </div>

                            {item.note_id && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onJumpToNote(item.note_id!, "notes")
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-2.5 py-1 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                                >
                                  <BookOpen className="h-3 w-3" />
                                  Summary
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onJumpToNote(item.note_id!, "flashcards")
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-2.5 py-1 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                                >
                                  <Layers className="h-3 w-3" />
                                  Cards
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onJumpToNote(item.note_id!, "quiz")
                                  }
                                  className="inline-flex items-center gap-1 rounded-md bg-light-primary-container dark:bg-dark-primary-container px-2.5 py-1 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Quiz
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-8 text-center shadow-sm">
          <CalendarDays className="h-7 w-7 mx-auto text-light-primary dark:text-dark-primary mb-2.5" />
          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
            No Active Study Schedule Yet
          </h3>
          <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pick your exam date and daily study hours above, then click{" "}
            <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
              Build Study Plan
            </span>{" "}
            to generate your day-by-day schedule in SQLite.
          </p>
        </div>
      )}
    </div>
  );
}
