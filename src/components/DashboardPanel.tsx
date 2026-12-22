"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  Layers,
  TrendingUp,
} from "lucide-react";
import type { PerformanceAnalytics } from "@/types/study";

interface DashboardPanelProps {
  analytics: PerformanceAnalytics;
  onJumpToNote: (
    noteId: number,
    targetTab: "notes" | "flashcards" | "quiz"
  ) => void;
  onGoToQuiz: () => void;
}

function formatDate(sqliteDate: string): string {
  const iso = sqliteDate.includes("T")
    ? sqliteDate
    : `${sqliteDate.replace(" ", "T")}Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return sqliteDate;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function formatShortDate(sqliteDate: string): string {
  const iso = sqliteDate.includes("T")
    ? sqliteDate
    : `${sqliteDate.replace(" ", "T")}Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return sqliteDate;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

/**
 * Simple SVG circular accuracy gauge (no external chart library).
 */
function ScoreRingChart({ percent }: { percent: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient
            id="dashScoreRingGrad"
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
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          className="text-light-surface-container-high dark:text-dark-surface-container-high"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="url(#dashScoreRingGrad)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute font-label text-label-sm font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}

export default function DashboardPanel({
  analytics,
  onJumpToNote,
  onGoToQuiz,
}: DashboardPanelProps) {
  if (analytics.total_quizzes_taken === 0) {
    return (
      <div className="rounded-lg border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm">
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
          <BarChart3 className="h-6 w-6" />
        </div>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1.5">
          No Quiz Scores Recorded Yet
        </h2>
        <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
          Complete at least one 10-question MCQ quiz to unlock your performance
          charts, topic accuracy breakdown, and weak topics below 60%.
        </p>
        <button
          type="button"
          onClick={onGoToQuiz}
          className="inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-4 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
        >
          <CheckCircle2 className="h-4 w-4" />
          Go to MCQ Quiz
        </button>
      </div>
    );
  }

  // Chronological slice (up to 10 most recent attempts) for real SVG trend line
  const trendAttempts = [...analytics.recent_attempts].slice(0, 10).reverse();

  // Compute SVG polyline coordinates in viewBox 320x140 (plot x: 16..304, y: 18..122)
  const plotLeft = 16;
  const plotRight = 304;
  const plotTop = 18;
  const plotBottom = 122;
  const plotHeight = plotBottom - plotTop;
  const target60Y = Math.round(plotBottom - 0.6 * plotHeight);

  const trendPoints = trendAttempts.map((att, idx) => {
    const x =
      trendAttempts.length === 1
        ? Math.round((plotLeft + plotRight) / 2)
        : Math.round(
            plotLeft +
              (idx / (trendAttempts.length - 1)) * (plotRight - plotLeft)
          );
    const clampedPct = Math.max(0, Math.min(100, att.score_percent));
    const y = Math.round(plotBottom - (clampedPct / 100) * plotHeight);
    return { x, y, att };
  });

  const linePath =
    trendPoints.length > 0
      ? trendPoints
          .map((pt, idx) => `${idx === 0 ? "M" : "L"}${pt.x} ${pt.y}`)
          .join(" ")
      : "";

  const areaPath =
    trendPoints.length >= 2
      ? `${linePath} L${trendPoints[trendPoints.length - 1].x} ${plotBottom} L${trendPoints[0].x} ${plotBottom} Z`
      : "";

  const firstTrendPct = trendAttempts[0]?.score_percent ?? 0;
  const lastTrendPct =
    trendAttempts[trendAttempts.length - 1]?.score_percent ?? 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Top 3 KPI Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex items-center justify-between gap-4 h-full">
          <div className="flex flex-col justify-between gap-2 min-w-0">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total quizzes taken
            </span>
            <div className="flex items-baseline gap-3">
              <span className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {analytics.total_quizzes_taken}
              </span>
            </div>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {analytics.total_questions_answered} questions answered
            </span>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
            <ClipboardCheck className="h-6 w-6" />
          </div>
        </article>

        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex items-center justify-between gap-4 h-full">
          <div className="flex flex-col justify-between gap-2 min-w-0">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Average score
            </span>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {analytics.average_score_percent}%
              </span>
            </div>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {analytics.total_correct_answers} /{" "}
              {analytics.total_questions_answered} correct overall
            </span>
          </div>
          <ScoreRingChart percent={analytics.average_score_percent} />
        </article>

        <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex items-center justify-between gap-4 h-full">
          <div className="flex flex-col justify-between gap-2 min-w-0">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Weak topics (&lt; 60%)
            </span>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-display text-display-lg-mobile tabular-nums ${
                  analytics.weak_topics.length > 0
                    ? "text-light-error dark:text-dark-error"
                    : "text-light-success dark:text-dark-success"
                }`}
              >
                {analytics.weak_topics.length}
              </span>
            </div>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {analytics.weak_topics.length > 0
                ? "Need extra focus & review"
                : "All tested topics ≥ 60%"}
            </span>
          </div>
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
              analytics.weak_topics.length > 0
                ? "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                : "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
            }`}
          >
            {analytics.weak_topics.length > 0 ? (
              <AlertTriangle className="h-6 w-6" />
            ) : (
              <Award className="h-6 w-6" />
            )}
          </div>
        </article>
      </section>

      {/* Charts Row: Accuracy by Topic + Score Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Accuracy by Topic Bar Chart */}
        <article className="lg:col-span-7 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col justify-between gap-5 h-full">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Accuracy by topic
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Target marker indicates 60% exam readiness threshold.
              </p>
            </div>
            <span className="font-label text-label-sm text-light-warning dark:text-dark-warning tabular-nums">
              Target: 60%
            </span>
          </header>

          <div className="flex flex-col gap-4">
            {analytics.topic_stats.map((item) => {
              const isCritical = item.accuracy_percent < 50;
              const isWarning =
                item.accuracy_percent >= 50 && item.accuracy_percent < 60;

              const barClass = isCritical
                ? "bg-light-error dark:bg-dark-error"
                : isWarning
                  ? "bg-light-warning dark:bg-dark-warning"
                  : "bg-gradient-to-r from-accent-violet to-accent-blue";

              const pctTextClass = isCritical
                ? "text-light-error dark:text-dark-error"
                : isWarning
                  ? "text-light-warning dark:text-dark-warning"
                  : "text-light-success dark:text-dark-success";

              return (
                <div key={item.topic} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 font-label text-label-sm">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.topic}
                      </span>
                      {item.is_weak && (
                        <span className="shrink-0 rounded-full bg-light-error-container dark:bg-dark-error-container px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-light-on-error-container dark:text-dark-on-error-container">
                          Weak
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 flex items-center gap-2 tabular-nums">
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.correct_count}/{item.total_count}
                      </span>
                      <span className={pctTextClass}>
                        {item.accuracy_percent}%
                      </span>
                    </div>
                  </div>

                  <div className="relative w-full h-3 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                      style={{ width: `${item.accuracy_percent}%` }}
                    />
                    <div
                      aria-hidden="true"
                      title="60% Target"
                      className="absolute top-0 bottom-0 left-[60%] w-0.5 bg-light-warning dark:bg-dark-warning"
                    />
                  </div>
                </div>
              );
            })}

            <div className="relative pt-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex justify-between select-none">
              <span>0%</span>
              <span className="absolute left-[60%] -translate-x-1/2 text-light-warning dark:text-dark-warning">
                60% target
              </span>
              <span>100%</span>
            </div>
          </div>
        </article>

        {/* Score Trend SVG Chart */}
        <article className="lg:col-span-5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col justify-between gap-4 h-full">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Score trend
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Last {trendAttempts.length} quiz session
                {trendAttempts.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex items-center gap-1.5 font-label text-label-sm tabular-nums">
              <TrendingUp className="h-4 w-4 text-light-primary dark:text-dark-primary" />
              <span
                className={
                  lastTrendPct >= 60
                    ? "text-light-success dark:text-dark-success"
                    : "text-light-error dark:text-dark-error"
                }
              >
                {trendAttempts.length > 1
                  ? `${firstTrendPct}% → ${lastTrendPct}%`
                  : `${lastTrendPct}%`}
              </span>
            </div>
          </header>

          <svg
            viewBox="0 0 320 140"
            className="w-full h-36 overflow-visible"
            role="img"
            aria-label={`Score trend across last ${trendAttempts.length} quiz attempts`}
          >
            <defs>
              <linearGradient
                id="dashTrendLineGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#3B82F6" />
              </linearGradient>
              <linearGradient
                id="dashTrendFillGrad"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* 60% Target Reference Line */}
            <line
              x1="10"
              y1={target60Y}
              x2="310"
              y2={target60Y}
              stroke="currentColor"
              strokeDasharray="4 4"
              strokeWidth="1"
              className="text-light-outline dark:text-dark-outline"
            />

            {areaPath && (
              <path d={areaPath} fill="url(#dashTrendFillGrad)" />
            )}

            {trendPoints.length >= 2 && (
              <path
                d={linePath}
                fill="none"
                stroke="url(#dashTrendLineGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {trendPoints.map((pt, idx) => (
              <g key={pt.att.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === trendPoints.length - 1 ? 5 : 4}
                  fill={
                    idx === trendPoints.length - 1 ? "#3B82F6" : "#7C3AED"
                  }
                >
                  <title>
                    {pt.att.note_title}: {pt.att.score}/
                    {pt.att.total_questions} ({pt.att.score_percent}%)
                  </title>
                </circle>
              </g>
            ))}
          </svg>

          <div className="flex justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            <span>{formatShortDate(trendAttempts[0].submitted_at)}</span>
            {trendAttempts.length > 2 && (
              <span>
                {formatShortDate(
                  trendAttempts[Math.floor(trendAttempts.length / 2)]
                    .submitted_at
                )}
              </span>
            )}
            <span>
              {formatShortDate(
                trendAttempts[trendAttempts.length - 1].submitted_at
              )}
            </span>
          </div>
        </article>
      </section>

      {/* Bottom Row: Weak Topics + Recent Attempts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Weak Topics (< 60%) */}
        <article className="lg:col-span-6 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col gap-4 h-full">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Weak topics
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Topics below 60% prioritized in your study schedule.
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-label text-label-sm tabular-nums ${
                analytics.weak_topics.length > 0
                  ? "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                  : "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
              }`}
            >
              {analytics.weak_topics.length}
            </span>
          </div>

          {analytics.weak_topics.length === 0 ? (
            <div className="rounded-md bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container p-4 font-body text-body-md">
              Great work! None of your tested topics are below 60% right now.
              Take another quiz anytime to keep tracking your progress.
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {analytics.weak_topics.map((item) => {
                const isCritical = item.accuracy_percent < 50;
                return (
                  <li
                    key={item.topic}
                    className="flex flex-col gap-3 p-4 rounded-md bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isCritical ? (
                          <Flame className="w-[18px] h-[18px] text-light-error dark:text-dark-error shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-[18px] h-[18px] text-light-warning dark:text-dark-warning shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                            {item.topic}
                          </p>
                          <p
                            className={`font-label text-label-sm tabular-nums ${
                              isCritical
                                ? "text-light-error dark:text-dark-error"
                                : "text-light-warning dark:text-dark-warning"
                            }`}
                          >
                            {item.accuracy_percent}% accuracy (
                            {item.correct_count}/{item.total_count})
                            {item.note_title ? ` · ${item.note_title}` : ""}
                          </p>
                        </div>
                      </div>

                      {item.note_id && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onJumpToNote(item.note_id!, "notes")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onJumpToNote(item.note_id!, "flashcards")
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary font-label text-label-sm hover:opacity-95 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                          >
                            <Layers className="h-3.5 w-3.5" />
                            Practice
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isCritical
                            ? "bg-light-error dark:bg-dark-error"
                            : "bg-light-warning dark:bg-dark-warning"
                        }`}
                        style={{ width: `${item.accuracy_percent}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        {/* Recent Attempts */}
        <article className="lg:col-span-6 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col gap-4 h-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Recent attempts
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Latest saved quiz scores across your notes.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToQuiz}
              className="inline-flex items-center gap-1.5 rounded-md bg-light-primary-container dark:bg-dark-primary-container px-3 py-1.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              Take Another Quiz
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {analytics.recent_attempts.map((attempt) => {
              const isPassing = attempt.score_percent >= 60;
              return (
                <div
                  key={attempt.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                      {attempt.note_title}
                    </p>
                    <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {formatDate(attempt.submitted_at)} · {attempt.score} /{" "}
                      {attempt.total_questions} questions
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-full font-label text-label-sm tabular-nums ${
                        isPassing
                          ? "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
                          : "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                      }`}
                    >
                      {attempt.score_percent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToNote(attempt.note_id, "quiz")}
                      className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded"
                    >
                      Open
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>
    </div>
  );
}
