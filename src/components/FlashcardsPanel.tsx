"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  RefreshCw,
  Repeat2,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import type { FlashcardRecord, NoteRecord } from "@/types/study";

interface FlashcardsPanelProps {
  note: NoteRecord | null;
  cards: FlashcardRecord[];
  isGenerating: boolean;
  onGenerate: (noteId: number) => void;
  onGoToAddNotes: () => void;
}

export default function FlashcardsPanel({
  note,
  cards,
  isGenerating,
  onGenerate,
  onGoToAddNotes,
}: FlashcardsPanelProps) {
  const [deck, setDeck] = useState<FlashcardRecord[]>(cards);
  const [isShuffled, setIsShuffled] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cardStatus, setCardStatus] = useState<
    Record<number, "known" | "review">
  >({});
  const [showAllCards, setShowAllCards] = useState(false);

  if (!note) {
    return (
      <div className="rounded-lg border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm">
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
          <Layers className="h-6 w-6" />
        </div>
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1.5">
          Select or Add Study Notes First
        </h2>
        <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
          Paste lecture notes or upload a PDF first, then generate interactive
          flip flashcards from them here.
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
        aria-label="Generating flip flashcards"
        className="space-y-5"
      >
        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-5 shadow-sm animate-pulse space-y-3">
          <div className="flex items-center gap-2 font-label text-label-sm text-light-primary dark:text-dark-primary">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Building 10 flip flashcards for {note.title}...</span>
          </div>
          <div className="h-5 w-1/2 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          <div className="h-2 w-full rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high" />
        </div>

        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-8 shadow-sm min-h-[340px] sm:min-h-[360px] flex flex-col justify-between animate-pulse">
          <div className="flex justify-between">
            <div className="h-4 w-28 rounded-full bg-light-primary-container dark:bg-dark-primary-container" />
            <div className="h-4 w-32 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          </div>
          <div className="space-y-3 max-w-md mx-auto w-full">
            <div className="h-6 w-full rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
            <div className="h-6 w-4/5 mx-auto rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          </div>
          <div className="flex justify-between">
            <div className="h-4 w-24 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
            <div className="h-4 w-28 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high" />
          </div>
        </div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-10 text-center shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)]">
        <span className="inline-flex items-center rounded-full bg-light-primary-container dark:bg-dark-primary-container px-3 py-1 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container mb-3">
          {note.title}
        </span>
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container">
          <Layers className="h-6 w-6" />
        </div>
        <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-2">
          Ready to Build Flip Flashcards
        </h2>
        <p className="mx-auto max-w-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-6">
          Generate a deck of 10 interactive question-and-answer flashcards from
          these notes. Cards are saved automatically in SQLite so you can
          revisit them anytime.
        </p>
        <button
          type="button"
          onClick={() => onGenerate(note.id)}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary px-5 py-2.5 font-label text-label-lg text-light-on-primary shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
        >
          <Sparkles className="h-4 w-4" />
          Generate Flip Flashcards
        </button>
      </div>
    );
  }

  const safeIndex = Math.min(currentIndex, deck.length - 1);
  const currentCard = deck[safeIndex];
  const currentMark = cardStatus[currentCard.id];
  const knownCount = deck.filter((c) => cardStatus[c.id] === "known").length;
  const reviewCount = deck.filter((c) => cardStatus[c.id] === "review").length;
  const progressPercent = Math.round(((safeIndex + 1) / deck.length) * 100);

  function goToCard(nextIndex: number) {
    const bounded = (nextIndex + deck.length) % deck.length;
    setCurrentIndex(bounded);
    setIsFlipped(false);
  }

  function handleShuffle() {
    const copy = [...deck];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setDeck(copy);
    setIsShuffled(true);
    setCurrentIndex(0);
    setIsFlipped(false);
  }

  function handleResetOrder() {
    setDeck(cards);
    setIsShuffled(false);
    setCurrentIndex(0);
    setIsFlipped(false);
  }

  function markCurrent(status: "known" | "review") {
    setCardStatus((prev) => ({
      ...prev,
      [currentCard.id]: status,
    }));
    if (safeIndex < deck.length - 1) {
      setCurrentIndex(safeIndex + 1);
      setIsFlipped(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      setIsFlipped((prev) => !prev);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      goToCard(safeIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToCard(safeIndex - 1);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Progress Bar */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-6 shadow-sm dark:shadow-[0_0_24px_-6px_rgba(124,58,237,0.12)] flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface break-words">
            {note.title}
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
            Card {safeIndex + 1} of {deck.length} · {progressPercent}%
          </span>
        </div>

        <div className="w-full h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-violet to-accent-blue transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Topic Tag, Status & Deck Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
              <Layers className="w-[14px] h-[14px] shrink-0" />
              <span>{currentCard.topic}</span>
            </span>

            {currentMark && (
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 font-label text-label-sm ${
                  currentMark === "known"
                    ? "bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container"
                    : "bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container"
                }`}
              >
                {currentMark === "known" ? "Got it" : "Review again"}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
            {isShuffled && (
              <button
                type="button"
                onClick={handleResetOrder}
                className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high px-3 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Original order
              </button>
            )}
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => onGenerate(note.id)}
              className="inline-flex items-center gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-primary-container dark:bg-dark-primary-container px-3 py-1.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate deck
            </button>
          </div>
        </div>
      </section>

      {/* Hint row */}
      <div className="flex items-center justify-between px-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <span>Click card or press Space to flip</span>
        <span>← / → arrow keys to navigate</span>
      </div>

      {/* Large Centered 3D Flip Card */}
      <div
        role="button"
        tabIndex={0}
        aria-label={
          isFlipped
            ? "Flashcard answer showing. Click or press Space to flip back to question."
            : "Flashcard question showing. Click or press Space to reveal answer."
        }
        onClick={() => setIsFlipped((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className="flashcard-scene block w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded-lg"
      >
        <div
          className={`flashcard-inner ${isFlipped ? "flashcard-flipped" : ""}`}
        >
          {/* Front Face */}
          <article className="flashcard-face rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-8 lg:p-10 shadow-sm dark:shadow-[0_0_28px_-6px_rgba(124,58,237,0.16)] flex flex-col justify-between overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Question
              </span>
              <Repeat2
                className="w-5 h-5 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                aria-hidden="true"
              />
            </div>

            <div className="my-auto py-4 text-center">
              <h3 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                {currentCard.front}
              </h3>
            </div>

            <div className="text-center">
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                Tap to reveal answer
              </span>
            </div>
          </article>

          {/* Back Face */}
          <article className="flashcard-face flashcard-face-back rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-accent-violet dark:border-accent-violet p-8 lg:p-10 shadow-sm dark:shadow-[0_0_28px_-6px_rgba(124,58,237,0.2)] flex flex-col justify-between overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                Answer
              </span>
              <Repeat2
                className="w-5 h-5 text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              />
            </div>

            <div className="my-auto py-4 text-center flex flex-col gap-3 items-center">
              <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface max-w-prose text-pretty">
                {currentCard.back}
              </p>
            </div>

            <div className="text-center">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Rate your recall below
              </span>
            </div>
          </article>
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Previous / Flip / Next — always on one row */}
        <div className="flex items-center gap-2 shrink-0 flex-nowrap">
          <button
            type="button"
            onClick={() => goToCard(safeIndex - 1)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>Previous</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFlipped((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary font-label text-label-sm shadow-sm hover:opacity-95 transition-opacity duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>{isFlipped ? "Show Question" : "Flip Card"}</span>
          </button>

          <button
            type="button"
            onClick={() => goToCard(safeIndex + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            <span>Next</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {/* Review again / Got it — paired cleanly, same row on desktop */}
        <div className="flex items-center gap-2 shrink-0 flex-nowrap">
          <button
            type="button"
            onClick={() => markCurrent("review")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm hover:opacity-90 transition-opacity duration-150 tabular-nums whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-warning dark:focus-visible:ring-dark-warning"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>Review again ({reviewCount})</span>
          </button>

          <button
            type="button"
            onClick={() => markCurrent("known")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-label-sm hover:opacity-90 transition-opacity duration-150 tabular-nums whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-success dark:focus-visible:ring-dark-success"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Got it ({knownCount})</span>
          </button>
        </div>
      </div>

      {/* Expandable Full Deck Overview */}
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-5 shadow-sm">
        <button
          type="button"
          onClick={() => setShowAllCards((prev) => !prev)}
          className="flex w-full items-center justify-between font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:opacity-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet rounded-sm"
        >
          <span>
            {showAllCards
              ? "Hide all flashcards"
              : `View all ${deck.length} flashcards in this deck`}
          </span>
          {showAllCards ? (
            <ChevronUp className="h-4 w-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          ) : (
            <ChevronDown className="h-4 w-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />
          )}
        </button>

        {showAllCards && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {deck.map((card, index) => {
              const isCurrent = index === safeIndex;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(index);
                    setIsFlipped(false);
                  }}
                  className={`rounded-md border p-4 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                    isCurrent
                      ? "border-accent-violet bg-light-primary-container/40 dark:bg-dark-primary-container/30"
                      : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low hover:border-light-outline dark:hover:border-dark-outline"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                      #{index + 1} · {card.topic}
                    </span>
                    {cardStatus[card.id] && (
                      <span
                        className={`font-label text-label-sm ${
                          cardStatus[card.id] === "known"
                            ? "text-light-success dark:text-dark-success"
                            : "text-light-warning dark:text-dark-warning"
                        }`}
                      >
                        {cardStatus[card.id] === "known" ? "Got it" : "Review"}
                      </span>
                    )}
                  </div>
                  <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface mb-1">
                    {card.front}
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                    {card.back}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
