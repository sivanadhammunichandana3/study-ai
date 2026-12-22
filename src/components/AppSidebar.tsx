"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Calendar,
  FileText,
  HelpCircle,
  Home,
  Layers,
  Menu,
  Moon,
  Sun,
  X,
} from "lucide-react";

export type NavTab =
  | "home"
  | "notes"
  | "flashcards"
  | "quiz"
  | "dashboard"
  | "schedule";

interface AppSidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  notesCount: number;
  activeCardCount: number;
  quizBadge: string | null;
  weakTopicsCount: number;
  scheduleDate: string | null;
  isDark: boolean;
  onToggleDark: () => void;
}

function BrandMark() {
  return (
    <div className="w-8 h-8 rounded-md bg-gradient-to-br from-accent-violet to-accent-blue flex items-center justify-center text-light-on-primary shadow-sm shrink-0">
      <svg
        className="w-4 h-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z" />
        <path d="M12 12l8-4.5" />
        <path d="M12 12v9" />
        <path d="M12 12L4 7.5" />
      </svg>
    </div>
  );
}

export default function AppSidebar({
  activeTab,
  onSelectTab,
  notesCount,
  activeCardCount,
  quizBadge,
  weakTopicsCount,
  scheduleDate,
  isDark,
  onToggleDark,
}: AppSidebarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: string | null;
    badgeTone?: "default" | "rose";
  }> = [
    {
      id: "home",
      label: "Home",
      icon: Home,
      badge: null,
    },
    {
      id: "notes",
      label: "Notes",
      icon: FileText,
      badge: notesCount > 0 ? String(notesCount) : null,
    },
    {
      id: "flashcards",
      label: "Flashcards",
      icon: Layers,
      badge: activeCardCount > 0 ? String(activeCardCount) : null,
    },
    {
      id: "quiz",
      label: "Quiz",
      icon: HelpCircle,
      badge: quizBadge,
    },
    {
      id: "dashboard",
      label: "Dashboard",
      icon: BarChart3,
      badge: weakTopicsCount > 0 ? `${weakTopicsCount} weak` : null,
      badgeTone: "rose",
    },
    {
      id: "schedule",
      label: "Schedule",
      icon: Calendar,
      badge: scheduleDate ? scheduleDate.slice(5) : null,
    },
  ];

  function handleNavClick(tab: NavTab) {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  }

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md">
        <button
          type="button"
          onClick={() => handleNavClick("home")}
          className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet cursor-pointer"
        >
          <BrandMark />
          <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
            StudyAI
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            {isDark ? (
              <Moon className="w-4 h-4 text-dark-primary" />
            ) : (
              <Sun className="w-4 h-4 text-light-warning" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Collapsible Menu Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[61px] z-30 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4 shadow-lg">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-md font-label text-label-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                    isActive
                      ? "bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary shadow-sm"
                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-label-sm tabular-nums ${
                        isActive
                          ? "bg-white/20 text-white"
                          : item.badgeTone === "rose"
                            ? "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                            : "bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Main navigation"
        className="hidden lg:flex lg:w-60 shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col justify-between border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low p-4"
      >
        <div className="flex flex-col gap-6">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => handleNavClick("home")}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet cursor-pointer"
          >
            <BrandMark />
            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              StudyAI
            </span>
          </button>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md font-label text-label-lg transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet ${
                    isActive
                      ? "bg-gradient-to-r from-accent-violet to-light-secondary text-light-on-primary shadow-sm"
                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.badge && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                        isActive
                          ? "bg-white/20 text-white"
                          : item.badgeTone === "rose"
                            ? "bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
                            : "bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Dark/Light Toggle */}
        <div className="pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-violet"
          >
            <span className="flex items-center gap-2.5">
              {isDark ? (
                <Moon className="w-[18px] h-[18px] text-dark-primary" />
              ) : (
                <Sun className="w-[18px] h-[18px] text-light-warning" />
              )}
              <span className="font-label text-label-lg">
                {isDark ? "Dark mode" : "Light mode"}
              </span>
            </span>

            <span
              className={`w-8 h-4 rounded-full relative inline-flex items-center px-0.5 transition-colors duration-150 ${
                isDark
                  ? "bg-accent-violet"
                  : "bg-light-outline-variant"
              }`}
            >
              <span
                className={`w-3 h-3 rounded-full bg-light-surface-container-lowest transition-transform duration-150 ${
                  isDark ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
