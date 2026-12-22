"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  LayoutList,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type {
  NoteRecord,
  QuizAttemptRecord,
  QuizQuestionRecord,
  QuizWithDetails,
} from "@/types/study";

interface QuizPanelProps {
  note: NoteRecord | null;
  quiz: QuizWithDetails | null;
  isGenerating: boolean;
  isSubmitting: boolean;
  onGenerateQuiz: (noteId: number) => void;
  onSubmitQuiz: (
    quizId: number,
    answers: Array<{ questionId: number; selectedIndex: number }>
  ) => Promise<void>;
  onGoToAddNotes: () => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

function buildInitialSelections(
  attempt: QuizAttemptRecord | null
): Record<number, number> {
  if (!attempt) return {};
  const map: Record<number, number> = {};
  for (const ans of attempt.answers) {
    map[ans.question_id] = ans.selected_index;
  }
  return map;
}

export default function QuizPanel({
  note,
  quiz,
  isGenerating,
  isSubmitting,
  onGenerateQuiz,
  onSubmitQuiz,
  onGoToAddNotes,
}: QuizPanelProps) {
  const [attempt, setAttempt] = useState<QuizAttemptRecord | null>(
    quiz?.latest_attempt ?? null
  );
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >(() => buildInitialSelections(quiz?.latest_attempt ?? null));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAllInReview, setShowAllInReview] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!note) {
    return (
      <div className="rounded-lg border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm">
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
          <ClipboardCheck className="h-6 w-6" />
        </div>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1.5">
          Select or Add Study Notes First
        </h2>
        <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
          Paste your lecture notes or upload a PDF first, then generate a
          10-question topic-tagged MCQ quiz here.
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

  if (isGenerating) {
    return (
      <div
        aria-busy="true"
        aria-label="Generating 10-question quiz"
        className="space-y-5"
      >
        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm animate-pulse space-y-3">
          <div className="flex items-center gap-2 font-label text-label-sm text-light-primary dark:text-dark-primary">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              Creating 10 topic-tagged questions for {note.title}...
            </span>
          </div>
          <div className="h-5 w-1/2 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          <div className="h-2 w-full rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high" />
        </div>

        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 lg:p-8 shadow-sm space-y-4 animate-pulse">
          <div className="flex gap-2">
            <div className="h-5 w-24 rounded-full bg-light-primary-container dark:bg-dark-primary-container" />
            <div className="h-5 w-28 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          </div>
          <div className="h-6 w-11/12 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          <div className="space-y-3 pt-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-14 w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
        <span className="inline-flex items-center rounded-full bg-light-primary-container dark:bg-dark-primary-container px-3 py-1 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container mb-3">
          {note.title}
        </span>
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-2">
          10-Question Topic-Tagged MCQ Quiz
        </h2>
        <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
          Test your understanding with 10 multiple-choice questions tagged by
          topic. After submitting, see your score, the right answers, and short
          explanations — all saved in SQLite.
        </p>
        <button
          type="button"
          onClick={() => onGenerateQuiz(note.id)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
        >
          <Sparkles className="h-4 w-4" />
          Generate 10-Question Quiz
        </button>
      </div>
    );
  }

  const totalQuestions = quiz.questions.length;
  const safeIndex = Math.min(currentIndex, totalQuestions - 1);
  const currentQuestion = quiz.questions[safeIndex];
  const answeredCount = quiz.questions.filter(
    (q) => selectedAnswers[q.id] !== undefined
  ).length;

  const isReviewMode = attempt !== null;
  const scorePercent = attempt
    ? Math.round((attempt.score / attempt.total_questions) * 100)
    : 0;

  const circumference = 2 * Math.PI * 50;
  const scoreRingOffset = circumference - (scorePercent / 100) * circumference;

  // Build per-topic breakdown from the graded attempt
  const topicBreakdown = new Map<string, { correct: number; total: number }>();
  if (attempt) {
    for (const ans of attempt.answers) {
      const current = topicBreakdown.get(ans.topic) ?? { correct: 0, total: 0 };
      topicBreakdown.set(ans.topic, {
        correct: current.correct + (ans.is_correct ? 1 : 0),
        total: current.total + 1,
      });
    }
  }

  function handleSelectOption(questionId: number, optionIndex: number) {
    if (isReviewMode) return;
    setValidationError(null);
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  }

  function handleRetake() {
    setAttempt(null);
    setSelectedAnswers({});
    setCurrentIndex(0);
    setShowAllInReview(false);
    setValidationError(null);
  }

  async function handleSubmit() {
    if (!quiz) return;
    const firstMissingIdx = quiz.questions.findIndex(
      (q) => selectedAnswers[q.id] === undefined
    );

    if (firstMissingIdx !== -1) {
      const missingNumbers = quiz.questions
        .filter((q) => selectedAnswers[q.id] === undefined)
        .map((q) => `Q${q.question_order}`);

      setValidationError(
        `Please answer every question before submitting (missing: ${missingNumbers.join(", ")}).`
      );
      setCurrentIndex(firstMissingIdx);
      return;
    }

    setValidationError(null);
    const payload = quiz.questions.map((q) => ({
      questionId: q.id,
      selectedIndex: selectedAnswers[q.id],
    }));
    await onSubmitQuiz(quiz.id, payload);
  }

  function renderQuestionCard(question: QuizQuestionRecord) {
    const chosenIndex = selectedAnswers[question.id];
    const isQuestionCorrect =
      isReviewMode && chosenIndex === question.correct_index;

    return (
      <article
        key={question.id}
        className={`rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border p-6 lg:p-8 shadow-sm flex flex-col gap-6 ${
          isReviewMode
            ? isQuestionCorrect
              ? "border-light-success dark:border-dark-success"
              : "border-light-error dark:border-dark-error"
            : "border-light-outline-variant dark:border-dark-outline-variant dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
            {question.topic}
          </span>

          <div className="flex items-center gap-2">
            {isReviewMode && (
              <span
                className={`inline-flex items-center gap-1.5 font-label text-label-sm ${
                  isQuestionCorrect
                    ? "text-light-success dark:text-dark-success"
                    : "text-light-error dark:text-dark-error"
                }`}
              >
                {isQuestionCorrect ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <X className="h-4 w-4" />
                )}
                <span>{isQuestionCorrect ? "Correct" : "Incorrect"}</span>
              </span>
            )}
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Question {question.question_order} of {totalQuestions}
            </span>
          </div>
        </div>

        <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance">
          {question.question}
        </h3>

        <div
          className="flex flex-col gap-3"
          role="radiogroup"
          aria-label={`Answer options for question ${question.question_order}`}
        >
          {question.options.map((optionText, optIndex) => {
            const isSelected = chosenIndex === optIndex;
            const isCorrectOption = optIndex === question.correct_index;

            let cardStyle =
              "bg-light-surface-container dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-accent-violet dark:hover:border-accent-violet text-light-on-surface dark:text-dark-on-surface";
            let letterStyle =
              "bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface";

            if (!isReviewMode && isSelected) {
              cardStyle =
                "bg-light-primary-container dark:bg-dark-primary-container border-accent-violet dark:border-accent-violet text-light-on-primary-container dark:text-dark-on-primary-container";
              letterStyle =
                "bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary";
            } else if (isReviewMode && isCorrectOption) {
              cardStyle =
                "bg-light-success-container/60 dark:bg-dark-success-container/50 border-light-success dark:border-dark-success text-light-on-surface dark:text-dark-on-surface";
              letterStyle =
                "bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success";
            } else if (isReviewMode && isSelected && !isCorrectOption) {
              cardStyle =
                "bg-light-error-container/60 dark:bg-dark-error-container/50 border-light-error dark:border-dark-error text-light-on-surface dark:text-dark-on-surface";
              letterStyle =
                "bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error";
            } else if (isReviewMode) {
              cardStyle =
                "bg-light-surface-container/60 dark:bg-dark-surface-container-low/60 border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-80";
            }

            return (
              <button
                key={optIndex}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isReviewMode}
                onClick={() => handleSelectOption(question.id, optIndex)}
                className={`text-left rounded-lg border p-4 transition-colors duration-150 flex items-center justify-between gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                  isReviewMode ? "cursor-default" : "cursor-pointer"
                } ${cardStyle}`}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-md font-mono text-mono-sm flex items-center justify-center shrink-0 transition-colors ${letterStyle}`}
                  >
                    {OPTION_LETTERS[optIndex]}
                  </span>
                  <span className="font-body text-body-md leading-snug">
                    {optionText}
                  </span>
                </span>

                {isReviewMode && isCorrectOption && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-light-success-container dark:bg-dark-success-container px-2.5 py-0.5 font-label text-label-sm text-light-on-success-container dark:text-dark-on-success-container">
                    <Check className="h-3.5 w-3.5" />
                    Correct
                  </span>
                )}
                {isReviewMode && isSelected && !isCorrectOption && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-light-error-container dark:bg-dark-error-container px-2.5 py-0.5 font-label text-label-sm text-light-on-error-container dark:text-dark-on-error-container">
                    <X className="h-3.5 w-3.5" />
                    Your answer
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {isReviewMode && (
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low px-4 py-3 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="font-semibold text-light-on-surface dark:text-dark-on-surface">
              Explanation:{" "}
            </span>
            {question.explanation}
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Quiz Header & Actions */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-light-primary-container dark:bg-dark-primary-container px-2.5 py-0.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
                {totalQuestions} Questions
              </span>
              {isReviewMode ? (
                <span className="inline-flex items-center rounded-full bg-light-success-container dark:bg-dark-success-container px-2.5 py-0.5 font-label text-label-sm text-light-on-success-container dark:text-dark-on-success-container tabular-nums">
                  Submitted · {attempt.score}/{attempt.total_questions} (
                  {scorePercent}%)
                </span>
              ) : (
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Answered {answeredCount} of {totalQuestions}
                </span>
              )}
            </div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words mt-1">
              {note.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isReviewMode && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAllInReview((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  {showAllInReview ? "One at a time" : "View all 10"}
                </button>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retake Quiz
                </button>
              </>
            )}
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => onGenerateQuiz(note.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-primary-container dark:bg-dark-primary-container px-3 py-1.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate New Quiz
            </button>
          </div>
        </div>

        {/* Numbered Progress Stepper */}
        {(!isReviewMode || !showAllInReview) && (
          <div
            className="grid grid-cols-5 gap-2 sm:flex sm:items-center sm:justify-between sm:gap-1"
            aria-label="Quiz progress"
          >
            {quiz.questions.map((q, idx) => {
              const isCurrent = idx === safeIndex;
              const isAnswered = selectedAnswers[q.id] !== undefined;
              const isCorrect =
                isReviewMode && selectedAnswers[q.id] === q.correct_index;
              const hasNext = idx < totalQuestions - 1;

              let circleStyle =
                "bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-accent-violet";

              if (isCurrent) {
                circleStyle =
                  "bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary shadow-sm border border-transparent";
              } else if (isReviewMode) {
                circleStyle = isCorrect
                  ? "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container border border-light-success/40 dark:border-dark-success/40"
                  : "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/40 dark:border-dark-error/40";
              } else if (isAnswered) {
                circleStyle =
                  "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container border border-light-success/40 dark:border-dark-success/40";
              }

              const connectorColor = isReviewMode
                ? isCorrect
                  ? "bg-light-success dark:bg-dark-success"
                  : "bg-light-error dark:bg-dark-error"
                : isAnswered
                  ? "bg-light-success dark:bg-dark-success"
                  : isCurrent
                    ? "bg-accent-violet"
                    : "bg-light-outline-variant dark:bg-dark-outline-variant";

              return (
                <div
                  key={q.id}
                  className={`flex items-center ${hasNext ? "sm:flex-1 sm:gap-1" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Go to question ${q.question_order}`}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`w-full sm:w-7 sm:h-7 h-8 rounded-full font-label text-label-sm flex items-center justify-center tabular-nums shrink-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${circleStyle}`}
                  >
                    {q.question_order}
                  </button>
                  {hasNext && (
                    <div
                      className={`hidden sm:block h-0.5 flex-1 rounded-full ${connectorColor}`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Score Ring + Topic Breakdown (After Submit) */}
      {isReviewMode && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          <article className="md:col-span-5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col items-center justify-center text-center gap-3 h-full">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <svg
                className="w-32 h-32 -rotate-90"
                viewBox="0 0 120 120"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="quizScoreRingGrad"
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
                  stroke="url(#quizScoreRingGrad)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={scoreRingOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {scorePercent}%
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {attempt.score} / {attempt.total_questions}
                </span>
              </div>
            </div>
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {scorePercent >= 80
                ? "Strong session"
                : scorePercent >= 60
                  ? "Good progress"
                  : "Needs review"}
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {scorePercent >= 60
                ? "Above your 60% target threshold."
                : "Below your 60% target — review missed explanations."}
            </p>
          </article>

          <article className="md:col-span-7 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col justify-between gap-4 h-full">
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Topic breakdown
            </h3>
            <div className="flex flex-col gap-3.5">
              {Array.from(topicBreakdown.entries()).map(([topic, stats]) => {
                const pct = Math.round((stats.correct / stats.total) * 100);
                const isPassing = pct >= 60;
                return (
                  <div key={topic} className="flex flex-col gap-1.5">
                    <div className="flex justify-between gap-2 font-label text-label-sm">
                      <span className="text-light-on-surface dark:text-dark-on-surface truncate">
                        {topic}
                      </span>
                      <span
                        className={`tabular-nums shrink-0 ${
                          isPassing
                            ? "text-light-success dark:text-dark-success"
                            : "text-light-error dark:text-dark-error"
                        }`}
                      >
                        {pct}% ({stats.correct}/{stats.total})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isPassing
                            ? "bg-light-success dark:bg-dark-success"
                            : "bg-light-error dark:bg-dark-error"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        </div>
      )}

      {/* Question View: One at a time (or All 10 when toggled in review mode) */}
      {isReviewMode && showAllInReview ? (
        <div className="flex flex-col gap-4">
          {quiz.questions.map((question) => renderQuestionCard(question))}
        </div>
      ) : (
        renderQuestionCard(currentQuestion)
      )}

      {/* Navigation & Submit Bar */}
      {(!isReviewMode || !showAllInReview) && (
        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4 sm:p-5 shadow-sm flex flex-col gap-3">
          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-light-warning/30 dark:border-dark-warning/30 bg-light-warning-container dark:bg-dark-warning-container px-3.5 py-2.5 font-body text-body-md text-light-on-warning-container dark:text-dark-on-warning-container"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3.5 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </button>

              <button
                type="button"
                disabled={safeIndex >= totalQuestions - 1}
                onClick={() =>
                  setCurrentIndex((prev) =>
                    Math.min(totalQuestions - 1, prev + 1)
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3.5 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {!isReviewMode && (
              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
                <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {answeredCount === totalQuestions
                    ? "All questions answered!"
                    : `${totalQuestions - answeredCount} remaining`}
                </p>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving &amp; grading...
                    </>
                  ) : (
                    <>
                      <span>Submit Quiz &amp; Check Answers</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
