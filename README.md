# StudyAI

StudyAI is an AI-powered study companion that brings note summarization, flip flashcards, topic-tagged MCQ quizzes, weak-topic analytics, and adaptive study scheduling into one local dashboard — no login required.

Instead of switching between separate tools to summarize lectures, drill flashcards, practice quizzes, and figure out what to revise before an exam, StudyAI saves your study material locally in SQLite and highlights topics where quiz accuracy drops below **60%**.

## Features

- **Home Overview** — Time-of-day greeting, daily study progress ring, clickable weak-topic chips, today's scheduled study blocks, and quick **Upload PDF** / **Paste notes** actions.
- **Notes & Summary** — Upload a PDF (up to 15 MB) or paste raw lecture notes, generate structured summaries (Overview, Key Concepts, Key Terms, Exam Takeaways) with Gemini, copy or regenerate summaries, and inspect saved source text.
- **Flip Flashcards** — Generate 10 question-and-answer flashcards per note with 3D flip animation, keyboard navigation (`Space`/`Enter` to flip, `←`/`→` arrows), deck shuffle, and **Got it / Review again** self-tracking.
- **10-Question Topic-Tagged MCQ Quiz** — Generate 10 multiple-choice questions tagged by topic, step through or jump to any question, submit for instant grading with explanations, review topic breakdowns, and retake or generate new quizzes.
- **Performance Dashboard** — Computed directly from saved SQLite quiz attempts (no AI calls): total quizzes taken, average score gauge, accuracy-by-topic chart with a 60% readiness threshold, score trend chart, recent attempts, and weak topics (< 60%) with quick review links.
- **Adaptive Study Schedule** — Enter your exam date and daily study hours to generate a day-by-day plan in code (no AI calls) that allocates more time to weak topics, reserves a **Revision Day** before the exam, lets you check off completed blocks, and automatically updates when new quiz results are recorded.
- **Dark & Light Mode** — Dark-first interface with a persistent light/dark theme toggle and responsive mobile navigation.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling:** Tailwind CSS v4, `lucide-react`, `Inter` & `JetBrains Mono` (`next/font`)
- **Database:** SQLite (stored locally in `study-ai.db` via Node's built-in `node:sqlite`)
- **AI:** Google Gemini API (`@google/genai`) with automatic 503 retry + configurable backup model
- **PDF Extraction:** `unpdf`

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

   Open `.env.local` and add a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):

   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_BACKUP_MODEL=gemini-3.8-flash
   ```

   > `.env.local` is ignored by Git and used only on the server.

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser. The SQLite database (`study-ai.db`) is created automatically on first run.

## Project Structure

```text
├── .env.example                     # Environment variable template (safe to commit)
├── .gitignore                       # Ignores node_modules, .next, .env*, SQLite DBs, design/
├── next.config.ts                   # Next.js configuration
├── package.json
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── analytics/route.ts   # GET performance & weak-topic analytics from SQLite
    │   │   ├── flashcards/route.ts  # POST generate & save flashcards for a note
    │   │   ├── notes/
    │   │   │   ├── route.ts         # GET/POST notes + PDF/text summarization
    │   │   │   └── [id]/route.ts    # PATCH/DELETE note & regenerate summary
    │   │   ├── quizzes/
    │   │   │   ├── route.ts         # POST generate 10-question topic-tagged MCQ quiz
    │   │   │   └── [id]/submit/route.ts # POST grade quiz attempt & update schedule
    │   │   └── schedule/route.ts    # GET/POST/PATCH/DELETE adaptive study schedule
    │   ├── globals.css              # Tailwind v4 @theme design tokens & 3D flip styles
    │   ├── icon.svg                 # StudyAI app icon
    │   ├── layout.tsx               # Root layout, fonts, theme initialization
    │   └── page.tsx                 # Server entry point loading initial SQLite state
    ├── components/
    │   ├── AppSidebar.tsx           # Responsive left sidebar & mobile navigation drawer
    │   ├── DashboardPanel.tsx       # KPIs, accuracy-by-topic, score trend, weak topics
    │   ├── FlashcardsPanel.tsx      # 3D flip card deck & keyboard/self-check controls
    │   ├── HomePanel.tsx            # Daily overview, progress ring, weak topics, quick actions
    │   ├── QuizPanel.tsx            # Stepper, MCQ options, grading results & explanations
    │   ├── SchedulePanel.tsx        # Countdown form, week tiles, vertical study timeline
    │   ├── StudyWorkspace.tsx       # Client workspace coordinating state & API calls
    │   └── SummaryDisplay.tsx       # Markdown renderer for AI-generated study sheets
    ├── lib/
    │   ├── api-error.ts             # Friendly API error formatting helper
    │   ├── db.ts                    # SQLite schema & queries
    │   ├── gemini.ts                # Server-only Gemini client with retry & backup fallback
    │   ├── pdf.ts                   # PDF validation & text extraction
    │   └── scheduler.ts             # Deterministic weak-topic study schedule builder
    └── types/
        └── study.ts                 # Shared TypeScript interfaces
```
