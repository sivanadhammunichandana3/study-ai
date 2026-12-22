"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  FlashcardRecord,
  NoteRecord,
  PerformanceAnalytics,
  QuizAttemptRecord,
  QuizWithDetails,
  StudyPlanWithItems,
} from "@/types/study";
import AppSidebar, { type NavTab } from "@/components/AppSidebar";
import HomePanel from "@/components/HomePanel";
import SummaryDisplay from "@/components/SummaryDisplay";
import FlashcardsPanel from "@/components/FlashcardsPanel";
import QuizPanel from "@/components/QuizPanel";
import DashboardPanel from "@/components/DashboardPanel";
import SchedulePanel from "@/components/SchedulePanel";

const SAMPLE_TITLE = "Operating Systems — CPU Scheduling";
const SAMPLE_NOTES = `CPU Scheduling determines which ready process runs on the CPU next.
Main goals: maximize CPU utilization and throughput while minimizing turnaround time, waiting time, and response time.
Turnaround time = Completion time - Arrival time.
Waiting time = Turnaround time - Burst time.

Common algorithms:
1. First-Come, First-Served (FCFS): non-preemptive, simple queue, but suffers from the convoy effect where short processes wait behind one long CPU-bound process.
2. Shortest Job First (SJF): picks the process with the smallest next CPU burst. Optimal for minimizing average waiting time, though burst times must be estimated and long jobs can starve.
3. Round Robin (RR): preemptive scheduling built for time-sharing systems. Each process gets a fixed time quantum (q). Large q behaves like FCFS; tiny q increases context-switch overhead.
4. Priority Scheduling: assigns CPU to highest-priority process; solved against starvation using aging (gradually increasing priority of waiting processes).`;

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function toFriendlyError(message: string | undefined, fallback: string): string {
  const trimmed = message?.trim();
  if (!trimmed || trimmed.startsWith("{") || trimmed.startsWith("<")) {
    return fallback;
  }
  return trimmed;
}

const THEME_STORAGE_KEY = "studyai-theme";

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("studyai-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("studyai-theme-change", callback);
  };
}

function getThemeSnapshot(): boolean {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) !== "light";
  } catch {
    return true;
  }
}

function getThemeServerSnapshot(): boolean {
  return true;
}

const TAB_META: Record<
  Exclude<NavTab, "home">,
  { title: string; subtitle: string }
> = {
  notes: {
    title: "Notes & Summary",
    subtitle: "Upload lecture slides or paste raw notes to generate structured exam summaries.",
  },
  flashcards: {
    title: "Flashcards",
    subtitle: "Active-recall flashcards generated from your saved notes.",
  },
  quiz: {
    title: "Practice Quiz",
    subtitle: "10 topic-tagged questions with instant grading and explanations.",
  },
  dashboard: {
    title: "Performance Dashboard",
    subtitle: "Track quiz accuracy, topic mastery, and weak areas across your courses.",
  },
  schedule: {
    title: "Study Schedule",
    subtitle: "Adaptive plan prioritizing weak topics before your pre-exam Revision Day.",
  },
};

export default function StudyWorkspace({
  initialNotes,
  initialFlashcards,
  initialQuizzes,
  initialAnalytics,
  initialSchedule,
  todayIso,
}: {
  initialNotes: NoteRecord[];
  initialFlashcards: FlashcardRecord[];
  initialQuizzes: QuizWithDetails[];
  initialAnalytics: PerformanceAnalytics;
  initialSchedule: StudyPlanWithItems | null;
  todayIso: string;
}) {
  const [notes, setNotes] = useState<NoteRecord[]>(initialNotes);
  const [flashcards, setFlashcards] =
    useState<FlashcardRecord[]>(initialFlashcards);
  const [quizzes, setQuizzes] = useState<QuizWithDetails[]>(initialQuizzes);
  const [analytics, setAnalytics] =
    useState<PerformanceAnalytics>(initialAnalytics);
  const [schedule, setSchedule] = useState<StudyPlanWithItems | null>(
    initialSchedule
  );

  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(
    initialNotes[0]?.id ?? null
  );

  const [inputMode, setInputMode] = useState<"text" | "pdf">("text");
  const [title, setTitle] = useState("");
  const [pastedContent, setPastedContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isGeneratingCards, setIsGeneratingCards] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);
  const [isGeneratingSchedule, setIsGeneratingSchedule] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showSourceNotes, setShowSourceNotes] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeNote =
    notes.find((note) => note.id === selectedNoteId) ?? notes[0] ?? null;

  const activeNoteCards = activeNote
    ? flashcards.filter((card) => card.note_id === activeNote.id)
    : [];

  const activeQuiz = activeNote
    ? quizzes.find((quiz) => quiz.note_id === activeNote.id) ?? null
    : null;

  function cardCountForNote(noteId: number): number {
    return flashcards.filter((card) => card.note_id === noteId).length;
  }

  function quizForNote(noteId: number): QuizWithDetails | null {
    return quizzes.find((quiz) => quiz.note_id === noteId) ?? null;
  }

  function handleLoadSample() {
    setActiveTab("notes");
    setInputMode("text");
    setTitle(SAMPLE_TITLE);
    setPastedContent(SAMPLE_NOTES);
    setErrorMessage(null);
  }

  function handleFilePicked(file: File | null) {
    setErrorMessage(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setErrorMessage("Please select a valid .pdf file.");
      return;
    }

    setSelectedFile(file);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (inputMode === "text" && pastedContent.trim().length < 15) {
      setErrorMessage(
        "Please paste at least 15 characters of notes before summarizing."
      );
      return;
    }

    if (inputMode === "pdf" && !selectedFile) {
      setErrorMessage("Please choose a PDF file to upload.");
      return;
    }

    setIsSubmitting(true);

    try {
      let response: Response;

      if (inputMode === "pdf" && selectedFile) {
        const formData = new FormData();
        formData.append("title", title.trim());
        formData.append("file", selectedFile);
        response = await fetch("/api/notes", {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            content: pastedContent.trim(),
          }),
        });
      }

      const data = (await response.json().catch(() => null)) as {
        note?: NoteRecord;
        schedule?: StudyPlanWithItems | null;
        error?: string;
      } | null;

      if (!response.ok || !data?.note) {
        setErrorMessage(
          toFriendlyError(
            data?.error,
            "Could not generate summary right now. Please try again."
          )
        );
        return;
      }

      const savedNote = data.note;
      setNotes((prev) => [savedNote, ...prev]);
      setSelectedNoteId(savedNote.id);
      setShowSourceNotes(false);
      if (data.schedule !== undefined) {
        setSchedule(data.schedule);
      }

      setTitle("");
      setPastedContent("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch {
      setErrorMessage(
        "Network error while contacting the server. Make sure `npm run dev` is running."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRegenerate(note: NoteRecord) {
    setErrorMessage(null);
    setIsRegenerating(true);
    try {
      const response = await fetch(`/api/notes/${note.id}`, {
        method: "POST",
      });
      const data = (await response.json().catch(() => null)) as {
        note?: NoteRecord;
        error?: string;
      } | null;
      if (!response.ok || !data?.note) {
        setErrorMessage(
          toFriendlyError(
            data?.error,
            "Could not regenerate summary right now. Please try again."
          )
        );
        return;
      }
      const updated = data.note;
      setNotes((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch {
      setErrorMessage("Network error while regenerating summary.");
    } finally {
      setIsRegenerating(false);
    }
  }

  async function handleGenerateFlashcards(noteId: number) {
    setErrorMessage(null);
    setIsGeneratingCards(true);
    try {
      const response = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId, count: 10 }),
      });
      const data = (await response.json().catch(() => null)) as {
        flashcards?: FlashcardRecord[];
        error?: string;
      } | null;

      if (!response.ok || !data?.flashcards) {
        setErrorMessage(
          toFriendlyError(
            data?.error,
            "Could not generate flashcards right now. Please try again."
          )
        );
        return;
      }

      const nextCards = data.flashcards;
      setFlashcards((prev) => [
        ...prev.filter((card) => card.note_id !== noteId),
        ...nextCards,
      ]);
      setActiveTab("flashcards");
    } catch {
      setErrorMessage("Network error while generating flashcards.");
    } finally {
      setIsGeneratingCards(false);
    }
  }

  async function handleGenerateQuiz(noteId: number) {
    setErrorMessage(null);
    setIsGeneratingQuiz(true);
    try {
      const response = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId }),
      });
      const data = (await response.json().catch(() => null)) as {
        quiz?: QuizWithDetails;
        error?: string;
      } | null;

      if (!response.ok || !data?.quiz) {
        setErrorMessage(
          toFriendlyError(
            data?.error,
            "Could not generate quiz right now. Please try again."
          )
        );
        return;
      }

      const createdQuiz = data.quiz;
      setQuizzes((prev) => [
        createdQuiz,
        ...prev.filter((q) => q.note_id !== noteId),
      ]);
      setActiveTab("quiz");
    } catch {
      setErrorMessage("Network error while generating quiz.");
    } finally {
      setIsGeneratingQuiz(false);
    }
  }

  async function handleSubmitQuiz(
    quizId: number,
    answers: Array<{ questionId: number; selectedIndex: number }>
  ) {
    setErrorMessage(null);
    setIsSubmittingQuiz(true);
    try {
      const response = await fetch(`/api/quizzes/${quizId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = (await response.json().catch(() => null)) as {
        attempt?: QuizAttemptRecord;
        schedule?: StudyPlanWithItems | null;
        error?: string;
      } | null;

      if (!response.ok || !data?.attempt) {
        setErrorMessage(
          toFriendlyError(
            data?.error,
            "Could not save your quiz answers right now. Please try again."
          )
        );
        return;
      }

      const savedAttempt = data.attempt;
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quizId ? { ...q, latest_attempt: savedAttempt } : q
        )
      );
      if (data.schedule !== undefined) {
        setSchedule(data.schedule);
      }
      await refreshAnalytics();
    } catch {
      setErrorMessage("Network error while submitting quiz.");
    } finally {
      setIsSubmittingQuiz(false);
    }
  }

  async function handleDelete(id: number) {
    setErrorMessage(null);
    setDeletingId(id);
    try {
      const response = await fetch(`/api/notes/${id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => null)) as {
        deleted?: boolean;
        schedule?: StudyPlanWithItems | null;
        error?: string;
      } | null;

      if (!response.ok) {
        setErrorMessage(
          toFriendlyError(data?.error, "Could not delete note right now.")
        );
        return;
      }

      const remaining = notes.filter((note) => note.id !== id);
      setNotes(remaining);
      setFlashcards((prev) => prev.filter((card) => card.note_id !== id));
      setQuizzes((prev) => prev.filter((quiz) => quiz.note_id !== id));
      if (selectedNoteId === id) {
        setSelectedNoteId(remaining[0]?.id ?? null);
      }
      if (data?.schedule !== undefined) {
        setSchedule(data.schedule);
      }
      await refreshAnalytics();
    } catch {
      setErrorMessage("Network error while deleting note.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopySummary(note: NoteRecord) {
    try {
      await navigator.clipboard.writeText(note.summary);
      setCopiedId(note.id);
      setTimeout(() => {
        setCopiedId((current) => (current === note.id ? null : current));
      }, 2000);
    } catch {
      setErrorMessage("Clipboard access was blocked by the browser.");
    }
  }

  function handleOpenFlashcardsFromSummary(note: NoteRecord) {
    setErrorMessage(null);
    setActiveTab("flashcards");
    if (cardCountForNote(note.id) === 0 && !isGeneratingCards) {
      void handleGenerateFlashcards(note.id);
    }
  }

  async function refreshAnalytics() {
    try {
      const response = await fetch("/api/analytics");
      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as {
        analytics?: PerformanceAnalytics;
      } | null;
      if (data?.analytics) {
        setAnalytics(data.analytics);
      }
    } catch {
      // Non-blocking refresh; SSR and next tab load will still read SQLite
    }
  }

  async function refreshSchedule() {
    try {
      const response = await fetch("/api/schedule");
      if (!response.ok) return;
      const data = (await response.json().catch(() => null)) as {
        schedule?: StudyPlanWithItems | null;
      } | null;
      if (data && "schedule" in data) {
        setSchedule(data.schedule ?? null);
      }
    } catch {
      // Non-blocking refresh
    }
  }

  async function handleGenerateSchedule(
    examDate: string,
    hoursPerDay: number
  ) {
    setErrorMessage(null);
    setIsGeneratingSchedule(true);
    try {
      const response = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ examDate, hoursPerDay }),
      });
      const data = (await response.json().catch(() => null)) as {
        schedule?: StudyPlanWithItems;
        error?: string;
      } | null;

      if (!response.ok || !data?.schedule) {
        setErrorMessage(
          toFriendlyError(
            data?.error,
            "Could not build study schedule right now."
          )
        );
        return;
      }
      setSchedule(data.schedule);
    } catch {
      setErrorMessage("Network error while creating study schedule.");
    } finally {
      setIsGeneratingSchedule(false);
    }
  }

  async function handleToggleScheduleItem(itemId: number, completed: boolean) {
    try {
      const response = await fetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, completed }),
      });
      const data = (await response.json().catch(() => null)) as {
        schedule?: StudyPlanWithItems;
      } | null;
      if (response.ok && data?.schedule) {
        setSchedule(data.schedule);
      }
    } catch {
      // Ignore transient toggle error
    }
  }

  async function handleClearSchedule() {
    try {
      const response = await fetch("/api/schedule", { method: "DELETE" });
      if (response.ok) {
        setSchedule(null);
      }
    } catch {
      // Ignore transient delete error
    }
  }

  function handleJumpToNote(
    noteId: number,
    targetTab: "notes" | "flashcards" | "quiz"
  ) {
    setErrorMessage(null);
    setSelectedNoteId(noteId);
    setActiveTab(targetTab);
  }

  function handleOpenQuizFromSummary(note: NoteRecord) {
    setErrorMessage(null);
    setActiveTab("quiz");
    if (!quizForNote(note.id) && !isGeneratingQuiz) {
      void handleGenerateQuiz(note.id);
    }
  }

  const isDark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  function handleToggleDark() {
    const next = !isDark;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
      window.dispatchEvent(new Event("studyai-theme-change"));
    } catch {
      document.documentElement.classList.toggle("dark", next);
    }
  }

  function handleQuickAddNotes(mode: "text" | "pdf") {
    setErrorMessage(null);
    setInputMode(mode);
    setActiveTab("notes");
  }

  function handleSelectTab(tab: NavTab) {
    setActiveTab(tab);
    setErrorMessage(null);
    if (tab === "dashboard") {
      void refreshAnalytics();
    } else if (tab === "schedule") {
      void refreshSchedule();
    }
  }

  const quizBadge = activeQuiz?.latest_attempt
    ? `${activeQuiz.latest_attempt.score}/${activeQuiz.latest_attempt.total_questions}`
    : activeQuiz
      ? `${activeQuiz.questions.length} Qs`
      : null;

  const currentTabMeta =
    activeTab === "home" ? null : TAB_META[activeTab];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <AppSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        notesCount={notes.length}
        activeCardCount={activeNoteCards.length}
        quizBadge={quizBadge}
        weakTopicsCount={analytics.weak_topics.length}
        scheduleDate={schedule?.exam_date ?? null}
        isDark={isDark}
        onToggleDark={handleToggleDark}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {currentTabMeta && (
          <div className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/80 dark:bg-dark-surface-container-low/80 backdrop-blur-md px-6 lg:px-8 py-4">
            <div className="mx-auto max-w-6xl flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                  {currentTabMeta.title}
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {currentTabMeta.subtitle}
                </p>
              </div>

              {activeNote &&
                (activeTab === "notes" ||
                  activeTab === "flashcards" ||
                  activeTab === "quiz") && (
                  <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container px-3 py-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-accent-violet" />
                    <span className="truncate font-medium">
                      {activeNote.title}
                    </span>
                  </div>
                )}
            </div>
          </div>
        )}

        <main className="w-full flex-1 p-6 lg:p-8">
        {activeTab === "home" ? (
          <HomePanel
            notes={notes}
            analytics={analytics}
            schedule={schedule}
            todayIso={todayIso}
            onQuickAddNotes={handleQuickAddNotes}
            onNavigate={handleSelectTab}
            onJumpToNote={handleJumpToNote}
            onToggleScheduleItem={handleToggleScheduleItem}
          />
        ) : (
          <div className="mx-auto max-w-6xl">
          {activeTab === "dashboard" ? (
            <DashboardPanel
              analytics={analytics}
              onJumpToNote={handleJumpToNote}
              onGoToQuiz={() => setActiveTab("quiz")}
            />
          ) : activeTab === "schedule" ? (
            <SchedulePanel
              notes={notes}
              analytics={analytics}
              schedule={schedule}
              todayIso={todayIso}
              isGenerating={isGeneratingSchedule}
              onGenerateSchedule={handleGenerateSchedule}
              onToggleItem={handleToggleScheduleItem}
              onClearSchedule={handleClearSchedule}
              onJumpToNote={handleJumpToNote}
              onGoToAddNotes={() => setActiveTab("notes")}
            />
          ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-5">
            {activeTab === "notes" ? (
              <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Source material
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                      Paste notes or upload a PDF for an instant summary.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-2.5 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-light-primary dark:text-dark-primary" />
                    Try sample
                  </button>
                </div>

                {/* Mode Tabs */}
                <div className="grid grid-cols-2 rounded-md bg-light-surface-container dark:bg-dark-surface-container-low p-1 mb-4 border border-light-outline-variant dark:border-dark-outline-variant">
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("text");
                      setErrorMessage(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-sm py-2 font-label text-label-sm sm:text-label-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                      inputMode === "text"
                        ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-xs"
                        : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Paste Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputMode("pdf");
                      setErrorMessage(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-sm py-2 font-label text-label-sm sm:text-label-lg transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                      inputMode === "pdf"
                        ? "bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-xs"
                        : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    }`}
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    Upload PDF
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="note-title"
                      className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
                    >
                      Title{" "}
                      <span className="font-normal opacity-75">
                        (optional — AI names it if blank)
                      </span>
                    </label>
                    <input
                      id="note-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Chapter 4: Cell Respiration"
                      maxLength={120}
                      className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:border-accent-violet focus:outline-none focus:ring-1 focus:ring-accent-violet transition-colors"
                    />
                  </div>

                  {inputMode === "text" ? (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="note-content"
                          className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          Lecture notes
                        </label>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {pastedContent.trim().length.toLocaleString()} chars
                        </span>
                      </div>
                      <textarea
                        id="note-content"
                        rows={8}
                        value={pastedContent}
                        onChange={(e) => setPastedContent(e.target.value)}
                        placeholder="Paste raw lecture transcript, syllabus outline, or textbook excerpt..."
                        className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low p-3 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 focus:border-accent-violet focus:outline-none focus:ring-1 focus:ring-accent-violet resize-y transition-colors"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
                        PDF Document (max 15 MB)
                      </label>
                      <button
                        type="button"
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          const dropped = e.dataTransfer.files?.[0] ?? null;
                          handleFilePicked(dropped);
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`w-full flex flex-col items-center justify-center rounded-md border border-dashed px-4 py-7 text-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                          isDragging
                            ? "border-accent-violet bg-light-primary-container/40 dark:bg-dark-primary-container/30"
                            : "border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container-low hover:border-accent-violet dark:hover:border-accent-violet"
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={(e) =>
                            handleFilePicked(e.target.files?.[0] ?? null)
                          }
                          className="hidden"
                        />
                        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                          <FileUp className="h-5 w-5" />
                        </div>
                        <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                          Drop lecture PDF here
                        </p>
                        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          or click to browse · max 15 MB
                        </p>
                      </button>

                      {selectedFile && (
                        <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-[18px] h-[18px] text-light-primary dark:text-dark-primary shrink-0" />
                            <div className="min-w-0">
                              <p className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                                {selectedFile.name}
                              </p>
                              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {formatFileSize(selectedFile.size)}
                              </p>
                            </div>
                          </div>
                          <CheckCircle2 className="w-[18px] h-[18px] text-light-success dark:text-dark-success shrink-0" />
                        </div>
                      )}
                    </div>
                  )}

                  {errorMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-light-error/30 dark:border-dark-error/30 bg-light-error-container dark:bg-dark-error-container px-3.5 py-2.5 font-body text-body-md text-light-on-error-container dark:text-dark-on-error-container"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Generating concise summary...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Summarize notes
                      </>
                    )}
                  </button>
                </form>
              </section>
            ) : (
              <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  {activeTab === "flashcards"
                    ? "Flashcards Deck"
                    : "Topic-Tagged MCQ Quiz"}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-4">
                  {activeTab === "flashcards"
                    ? "Choose any saved note below to study or regenerate its flip flashcards."
                    : "Choose any saved note below to take or generate a 10-question MCQ quiz."}
                </p>
                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-3 flex items-start gap-2 rounded-md border border-light-error/30 dark:border-dark-error/30 bg-light-error-container dark:bg-dark-error-container px-3.5 py-2.5 font-body text-body-md text-light-on-error-container dark:text-dark-on-error-container"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("notes");
                    setErrorMessage(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3.5 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add New Notes or PDF
                </button>
              </section>
            )}

            {/* Saved Notes Library */}
            <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Saved Notes
                </h2>
                <span className="rounded-full bg-light-surface-container dark:bg-dark-surface-container-high px-2.5 py-0.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {notes.length}
                </span>
              </div>

              {notes.length === 0 ? (
                <div className="rounded-md border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container dark:bg-dark-surface-container-low px-4 py-7 text-center">
                  <BookOpen className="h-6 w-6 mx-auto text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2" />
                  <p className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                    No saved notes yet
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                    Upload a PDF or paste notes above to create your first
                    summary.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {notes.map((note) => {
                    const isSelected = activeNote?.id === note.id;
                    const noteCardCount = cardCountForNote(note.id);
                    const noteQuiz = quizForNote(note.id);
                    return (
                      <li key={note.id}>
                        <div
                          className={`group flex items-start justify-between gap-2 rounded-md border p-3 transition-all ${
                            isSelected
                              ? "border-accent-violet dark:border-accent-violet bg-light-primary-container/40 dark:bg-dark-primary-container/30"
                              : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low hover:border-light-outline dark:hover:border-dark-outline"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNoteId(note.id);
                              setShowSourceNotes(false);
                              setErrorMessage(null);
                            }}
                            className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded-sm"
                          >
                            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  note.source_type === "pdf"
                                    ? "bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container"
                                    : "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
                                }`}
                              >
                                {note.source_type === "pdf" ? "PDF" : "Notes"}
                              </span>
                              {noteCardCount > 0 && (
                                <span className="inline-flex items-center rounded-full bg-light-primary-container dark:bg-dark-primary-container px-2 py-0.5 text-[11px] font-medium text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
                                  {noteCardCount} cards
                                </span>
                              )}
                              {noteQuiz && (
                                <span className="inline-flex items-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high px-2 py-0.5 text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                  {noteQuiz.latest_attempt
                                    ? `Quiz ${noteQuiz.latest_attempt.score}/${noteQuiz.latest_attempt.total_questions}`
                                    : "Quiz ready"}
                                </span>
                              )}
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {formatDate(note.created_at)}
                              </span>
                            </div>
                            <p className="truncate font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                              {note.title}
                            </p>
                            {note.file_name && (
                              <p className="truncate font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                                {note.file_name}
                              </p>
                            )}
                          </button>

                          <button
                            type="button"
                            aria-label={`Delete ${note.title}`}
                            disabled={deletingId === note.id}
                            onClick={() => handleDelete(note.id)}
                            className="shrink-0 rounded-md p-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error dark:focus-visible:ring-dark-error"
                            title="Delete note"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-7">
            {activeTab === "flashcards" ? (
              <FlashcardsPanel
                key={`${activeNote?.id ?? "none"}-${activeNoteCards[0]?.id ?? 0}-${activeNoteCards.length}`}
                note={activeNote}
                cards={activeNoteCards}
                isGenerating={isGeneratingCards}
                onGenerate={handleGenerateFlashcards}
                onGoToAddNotes={() => setActiveTab("notes")}
              />
            ) : activeTab === "quiz" ? (
              <QuizPanel
                key={`${activeNote?.id ?? "none"}-${activeQuiz?.id ?? 0}-${activeQuiz?.latest_attempt?.id ?? 0}`}
                note={activeNote}
                quiz={activeQuiz}
                isGenerating={isGeneratingQuiz}
                isSubmitting={isSubmittingQuiz}
                onGenerateQuiz={handleGenerateQuiz}
                onSubmitQuiz={handleSubmitQuiz}
                onGoToAddNotes={() => setActiveTab("notes")}
              />
            ) : isSubmitting || isRegenerating ? (
              <div
                aria-busy="true"
                aria-label="Generating study summary"
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 lg:p-8 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] space-y-5 animate-pulse"
              >
                <div className="space-y-3 border-b border-light-outline-variant dark:border-dark-outline-variant pb-5">
                  <div className="h-7 w-3/4 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="flex gap-2">
                    <div className="h-5 w-24 rounded-full bg-light-primary-container dark:bg-dark-primary-container" />
                    <div className="h-5 w-20 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-5 w-24 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <div className="h-8 w-32 rounded-md bg-light-primary-container dark:bg-dark-primary-container" />
                    <div className="h-8 w-28 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                    <div className="h-8 w-20 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-label text-label-sm text-light-primary dark:text-dark-primary">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      {isRegenerating
                        ? "Refreshing your concise summary with Gemini..."
                        : "Reading your notes and crafting a concise study sheet..."}
                    </span>
                  </div>
                  <div className="h-4 w-full rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="h-4 w-11/12 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="h-4 w-4/5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="pt-3 h-5 w-40 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high" />
                  <div className="h-4 w-full rounded bg-light-surface-container dark:bg-dark-surface-container-low" />
                  <div className="h-4 w-5/6 rounded bg-light-surface-container dark:bg-dark-surface-container-low" />
                  <div className="h-4 w-3/4 rounded bg-light-surface-container dark:bg-dark-surface-container-low" />
                </div>
              </div>
            ) : activeNote ? (
              <article className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 lg:p-8 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
                {/* Summary Header: 1) Full-width title row, 2) Badges & metadata row, 3) Wrapping action buttons row */}
                <header className="border-b border-light-outline-variant dark:border-dark-outline-variant pb-5 mb-6">
                  <div className="mb-2.5 flex flex-wrap items-center gap-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <span className="inline-flex items-center rounded-full bg-light-primary-container dark:bg-dark-primary-container px-2.5 py-0.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container">
                      {activeNote.source_type === "pdf"
                        ? "PDF Summary"
                        : "Notes Summary"}
                    </span>
                    <span>{formatDate(activeNote.created_at)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {countWords(activeNote.content).toLocaleString()} source
                      words
                    </span>
                    {activeNote.file_name && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-xs">
                          File: {activeNote.file_name}
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="w-full font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface leading-snug break-words">
                    {activeNote.title}
                  </h2>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenFlashcardsFromSummary(activeNote)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-3.5 py-2 font-label text-label-sm text-light-on-primary shadow-sm hover:opacity-95 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      {activeNoteCards.length > 0
                        ? `Flip Flashcards (${activeNoteCards.length})`
                        : "Make Flashcards"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenQuizFromSummary(activeNote)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3.5 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-light-primary dark:text-dark-primary" />
                      {activeQuiz ? "Open MCQ Quiz" : "Make MCQ Quiz"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopySummary(activeNote)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                    >
                      {copiedId === activeNote.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-light-success dark:text-dark-success" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isRegenerating}
                      onClick={() => handleRegenerate(activeNote)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-2 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${isRegenerating ? "animate-spin" : ""}`}
                      />
                      {isRegenerating ? "Regenerating..." : "Regenerate"}
                    </button>
                  </div>
                </header>

                <SummaryDisplay markdown={activeNote.summary} />

                {/* Expandable Original Notes */}
                <div className="mt-6 border-t border-light-outline-variant dark:border-dark-outline-variant pt-4">
                  <button
                    type="button"
                    onClick={() => setShowSourceNotes((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded-sm"
                  >
                    {showSourceNotes ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {showSourceNotes
                        ? "Hide source notes"
                        : "View saved source notes"}
                    </span>
                    <span className="font-normal opacity-75">
                      ({countWords(activeNote.content).toLocaleString()} words)
                    </span>
                  </button>

                  {showSourceNotes && (
                    <pre className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low p-4 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {activeNote.content}
                    </pre>
                  )}
                </div>
              </article>
            ) : (
              <div className="rounded-lg border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm">
                <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1.5">
                  Your StudyAI Summary Appears Here
                </h2>
                <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
                  Paste your notes or upload a PDF on the left, then click{" "}
                  <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
                    Summarize notes
                  </span>{" "}
                  to get a clean, structured study sheet saved locally.
                </p>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-2 rounded-md bg-light-primary-container dark:bg-dark-primary-container px-4 py-2.5 font-label text-label-lg text-light-on-primary-container dark:text-dark-on-primary-container hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
                >
                  <Sparkles className="h-4 w-4" />
                  Load sample OS notes to test
                </button>
              </div>
            )}
          </div>
        </div>
          )}
          </div>
        )}
        </main>
      </div>
    </div>
  );
}
