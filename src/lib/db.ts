import "server-only";
import { createClient, type Client, type Row } from "@libsql/client";
import type {
  AttemptSummaryRecord,
  FlashcardRecord,
  NoteRecord,
  NoteSourceType,
  PerformanceAnalytics,
  QuizAnswerRecord,
  QuizAttemptRecord,
  QuizQuestionRecord,
  QuizWithDetails,
  StudyPlanItemRecord,
  StudyPlanWithItems,
  StudyPriority,
  TopicAccuracyStat,
} from "@/types/study";
import {
  buildStudySchedule,
  diffDaysIso,
  getTodayIso,
  type GeneratedStudyItem,
} from "@/lib/scheduler";

const LOCAL_DB_URL = "file:study-ai.db";

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('text', 'pdf')),
    file_name TEXT,
    content TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT 'General',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_flashcards_note_id ON flashcards(note_id);

  CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_quizzes_note_id ON quizzes(note_id);

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    question_order INTEGER NOT NULL,
    topic TEXT NOT NULL DEFAULT 'General',
    question TEXT NOT NULL,
    options_json TEXT NOT NULL,
    correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
    explanation TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON quiz_questions(quiz_id);

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    submitted_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_quiz_attempts_note_id ON quiz_attempts(note_id);
  CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON quiz_attempts(quiz_id);

  CREATE TABLE IF NOT EXISTS quiz_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    attempt_id INTEGER NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES quiz_questions(id) ON DELETE CASCADE,
    topic TEXT NOT NULL,
    selected_index INTEGER NOT NULL CHECK (selected_index BETWEEN 0 AND 3),
    is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1))
  );

  CREATE INDEX IF NOT EXISTS idx_quiz_answers_attempt_id ON quiz_answers(attempt_id);
  CREATE INDEX IF NOT EXISTS idx_quiz_answers_topic ON quiz_answers(topic);

  CREATE TABLE IF NOT EXISTS study_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exam_date TEXT NOT NULL,
    start_date TEXT NOT NULL,
    hours_per_day REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS study_plan_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id INTEGER NOT NULL REFERENCES study_plans(id) ON DELETE CASCADE,
    day_number INTEGER NOT NULL,
    study_date TEXT NOT NULL,
    is_revision_day INTEGER NOT NULL CHECK (is_revision_day IN (0, 1)),
    note_id INTEGER REFERENCES notes(id) ON DELETE SET NULL,
    note_title TEXT NOT NULL,
    topic TEXT NOT NULL,
    minutes INTEGER NOT NULL,
    priority TEXT NOT NULL CHECK (priority IN ('high', 'medium', 'normal')),
    accuracy_percent INTEGER,
    task_description TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1))
  );

  CREATE INDEX IF NOT EXISTS idx_study_plan_items_plan_id ON study_plan_items(plan_id);
`;

declare global {
  var __studyAiDbClient: Client | undefined;
  var __studyAiDbReady: Promise<void> | undefined;
}

function createLibsqlClient(): Client {
  const configuredUrl = process.env.TURSO_DATABASE_URL?.trim();
  const url = configuredUrl || LOCAL_DB_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
  const isLocalFile = url.startsWith("file:");

  return createClient({
    url,
    ...(authToken && !isLocalFile ? { authToken } : {}),
    timeout: 5000,
  });
}

/**
 * Returns the shared libSQL client and ensures tables exist on first run.
 */
export async function getDb(): Promise<Client> {
  if (!globalThis.__studyAiDbClient) {
    globalThis.__studyAiDbClient = createLibsqlClient();
  }
  const client = globalThis.__studyAiDbClient;

  if (!globalThis.__studyAiDbReady) {
    globalThis.__studyAiDbReady = (async () => {
      const configuredUrl = process.env.TURSO_DATABASE_URL?.trim();
      const isLocalFile = !configuredUrl || configuredUrl.startsWith("file:");
      if (isLocalFile) {
        await client.execute("PRAGMA journal_mode = WAL");
        await client.execute("PRAGMA foreign_keys = ON");
      }
      await client.executeMultiple(SCHEMA_SQL);
    })().catch((error) => {
      globalThis.__studyAiDbReady = undefined;
      throw error;
    });
  }

  await globalThis.__studyAiDbReady;
  return client;
}

export interface CreateNoteInput {
  title: string;
  source_type: NoteSourceType;
  file_name?: string | null;
  content: string;
  summary: string;
}

export interface CreateFlashcardInput {
  front: string;
  back: string;
  topic: string;
}

export interface CreateQuizQuestionInput {
  topic: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface SubmitQuizAnswerInput {
  questionId: number;
  selectedIndex: number;
}

function mapRowToNote(row: Row): NoteRecord {
  return {
    id: Number(row.id),
    title: String(row.title),
    source_type: row.source_type === "pdf" ? "pdf" : "text",
    file_name: row.file_name ? String(row.file_name) : null,
    content: String(row.content),
    summary: String(row.summary),
    created_at: String(row.created_at),
  };
}

function mapRowToFlashcard(row: Row): FlashcardRecord {
  return {
    id: Number(row.id),
    note_id: Number(row.note_id),
    front: String(row.front),
    back: String(row.back),
    topic: row.topic ? String(row.topic) : "General",
    created_at: String(row.created_at),
  };
}

function mapRowToQuizQuestion(row: Row): QuizQuestionRecord {
  let options: string[] = [];
  try {
    const parsed = JSON.parse(String(row.options_json));
    if (Array.isArray(parsed)) {
      options = parsed.map((opt) => String(opt));
    }
  } catch {
    options = [];
  }

  return {
    id: Number(row.id),
    quiz_id: Number(row.quiz_id),
    question_order: Number(row.question_order),
    topic: row.topic ? String(row.topic) : "General",
    question: String(row.question),
    options,
    correct_index: Number(row.correct_index),
    explanation: String(row.explanation),
  };
}

function mapRowToQuizAnswer(row: Row): QuizAnswerRecord {
  return {
    id: Number(row.id),
    attempt_id: Number(row.attempt_id),
    question_id: Number(row.question_id),
    topic: row.topic ? String(row.topic) : "General",
    selected_index: Number(row.selected_index),
    is_correct: Number(row.is_correct) === 1,
  };
}

/**
 * Fetches all saved study notes, newest first.
 */
export async function listNotes(): Promise<NoteRecord[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT id, title, source_type, file_name, content, summary, created_at
     FROM notes
     ORDER BY created_at DESC, id DESC`
  );

  return result.rows.map((row) => mapRowToNote(row));
}

/**
 * Fetches a single saved note by ID, or returns null if not found.
 */
export async function getNoteById(id: number): Promise<NoteRecord | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT id, title, source_type, file_name, content, summary, created_at
          FROM notes
          WHERE id = ?`,
    args: [id],
  });

  const row = result.rows[0];
  return row ? mapRowToNote(row) : null;
}

/**
 * Inserts a new note and its generated summary into the database.
 */
export async function createNote(input: CreateNoteInput): Promise<NoteRecord> {
  const db = await getDb();
  const result = await db.execute({
    sql: `INSERT INTO notes (title, source_type, file_name, content, summary)
          VALUES (?, ?, ?, ?, ?)`,
    args: [
      input.title,
      input.source_type,
      input.file_name ?? null,
      input.content,
      input.summary,
    ],
  });

  const inserted = await getNoteById(Number(result.lastInsertRowid));
  if (!inserted) {
    throw new Error("Failed to load note after saving to database.");
  }
  return inserted;
}

/**
 * Updates the summary of an existing note (used when regenerating summaries).
 */
export async function updateNoteSummary(
  id: number,
  summary: string
): Promise<NoteRecord | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `UPDATE notes SET summary = ? WHERE id = ?`,
    args: [summary, id],
  });

  if (result.rowsAffected === 0) {
    return null;
  }
  return getNoteById(id);
}

/**
 * Deletes a note by ID (and cascades to flashcards, quizzes, and schedule links).
 */
export async function deleteNote(id: number): Promise<boolean> {
  const db = await getDb();
  const tx = await db.transaction("write");
  let deleted = false;

  try {
    await tx.execute({
      sql: `UPDATE study_plan_items SET note_id = NULL WHERE note_id = ?`,
      args: [id],
    });
    await tx.execute({
      sql: `DELETE FROM flashcards WHERE note_id = ?`,
      args: [id],
    });
    await tx.execute({
      sql: `DELETE FROM quiz_answers WHERE attempt_id IN (SELECT id FROM quiz_attempts WHERE note_id = ?)`,
      args: [id],
    });
    await tx.execute({
      sql: `DELETE FROM quiz_attempts WHERE note_id = ?`,
      args: [id],
    });
    await tx.execute({
      sql: `DELETE FROM quiz_questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE note_id = ?)`,
      args: [id],
    });
    await tx.execute({
      sql: `DELETE FROM quizzes WHERE note_id = ?`,
      args: [id],
    });

    const result = await tx.execute({
      sql: `DELETE FROM notes WHERE id = ?`,
      args: [id],
    });
    deleted = result.rowsAffected > 0;

    await tx.commit();
  } finally {
    tx.close();
  }

  return deleted;
}

/**
 * Fetches all saved flashcards across all notes.
 */
export async function listAllFlashcards(): Promise<FlashcardRecord[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT id, note_id, front, back, topic, created_at
     FROM flashcards
     ORDER BY id ASC`
  );

  return result.rows.map((row) => mapRowToFlashcard(row));
}

/**
 * Fetches saved flashcards for a single note, in creation order.
 */
export async function listFlashcardsByNote(
  noteId: number
): Promise<FlashcardRecord[]> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT id, note_id, front, back, topic, created_at
          FROM flashcards
          WHERE note_id = ?
          ORDER BY id ASC`,
    args: [noteId],
  });

  return result.rows.map((row) => mapRowToFlashcard(row));
}

/**
 * Replaces the flashcard deck for a note inside a transaction.
 */
export async function replaceFlashcardsForNote(
  noteId: number,
  cards: CreateFlashcardInput[]
): Promise<FlashcardRecord[]> {
  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    await tx.execute({
      sql: `DELETE FROM flashcards WHERE note_id = ?`,
      args: [noteId],
    });
    for (const card of cards) {
      await tx.execute({
        sql: `INSERT INTO flashcards (note_id, front, back, topic)
              VALUES (?, ?, ?, ?)`,
        args: [noteId, card.front, card.back, card.topic || "General"],
      });
    }
    await tx.commit();
  } finally {
    tx.close();
  }

  return listFlashcardsByNote(noteId);
}

async function hydrateQuizRow(
  db: Client,
  row: Row
): Promise<QuizWithDetails> {
  const quizId = Number(row.id);

  const questionsResult = await db.execute({
    sql: `SELECT id, quiz_id, question_order, topic, question, options_json, correct_index, explanation
          FROM quiz_questions
          WHERE quiz_id = ?
          ORDER BY question_order ASC, id ASC`,
    args: [quizId],
  });

  const attemptResult = await db.execute({
    sql: `SELECT id, quiz_id, note_id, score, total_questions, submitted_at
          FROM quiz_attempts
          WHERE quiz_id = ?
          ORDER BY id DESC
          LIMIT 1`,
    args: [quizId],
  });

  const attemptRow = attemptResult.rows[0];
  let latestAttempt: QuizAttemptRecord | null = null;
  if (attemptRow) {
    const attemptId = Number(attemptRow.id);
    const answersResult = await db.execute({
      sql: `SELECT id, attempt_id, question_id, topic, selected_index, is_correct
            FROM quiz_answers
            WHERE attempt_id = ?
            ORDER BY id ASC`,
      args: [attemptId],
    });

    latestAttempt = {
      id: attemptId,
      quiz_id: Number(attemptRow.quiz_id),
      note_id: Number(attemptRow.note_id),
      score: Number(attemptRow.score),
      total_questions: Number(attemptRow.total_questions),
      submitted_at: String(attemptRow.submitted_at),
      answers: answersResult.rows.map((ans) => mapRowToQuizAnswer(ans)),
    };
  }

  return {
    id: quizId,
    note_id: Number(row.note_id),
    title: String(row.title),
    created_at: String(row.created_at),
    questions: questionsResult.rows.map((q) => mapRowToQuizQuestion(q)),
    latest_attempt: latestAttempt,
  };
}

/**
 * Fetches a single quiz with its questions and latest attempt, if any.
 */
export async function getQuizById(
  quizId: number
): Promise<QuizWithDetails | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT id, note_id, title, created_at
          FROM quizzes
          WHERE id = ?`,
    args: [quizId],
  });

  const row = result.rows[0];
  return row ? hydrateQuizRow(db, row) : null;
}

/**
 * Fetches the latest quiz for a specific note, or null if none exists yet.
 */
export async function getLatestQuizForNote(
  noteId: number
): Promise<QuizWithDetails | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT id, note_id, title, created_at
          FROM quizzes
          WHERE note_id = ?
          ORDER BY id DESC
          LIMIT 1`,
    args: [noteId],
  });

  const row = result.rows[0];
  return row ? hydrateQuizRow(db, row) : null;
}

/**
 * Fetches the latest quiz for each note that has at least one quiz.
 */
export async function listLatestQuizzesPerNote(): Promise<QuizWithDetails[]> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT q.id, q.note_id, q.title, q.created_at
     FROM quizzes q
     INNER JOIN (
       SELECT note_id, MAX(id) AS max_id
       FROM quizzes
       GROUP BY note_id
     ) latest ON q.id = latest.max_id
     ORDER BY q.id DESC`
  );

  return Promise.all(result.rows.map((row) => hydrateQuizRow(db, row)));
}

/**
 * Creates a new quiz and all of its topic-tagged MCQ questions in the database.
 * Older quizzes and attempts for the note are preserved for score history.
 */
export async function createQuizWithQuestions(
  noteId: number,
  title: string,
  questions: CreateQuizQuestionInput[]
): Promise<QuizWithDetails> {
  const db = await getDb();
  const tx = await db.transaction("write");
  let quizId = 0;

  try {
    const res = await tx.execute({
      sql: `INSERT INTO quizzes (note_id, title) VALUES (?, ?)`,
      args: [noteId, title],
    });
    quizId = Number(res.lastInsertRowid);

    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
      await tx.execute({
        sql: `INSERT INTO quiz_questions (quiz_id, question_order, topic, question, options_json, correct_index, explanation)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          quizId,
          idx + 1,
          q.topic || "General",
          q.question,
          JSON.stringify(q.options),
          q.correct_index,
          q.explanation,
        ],
      });
    }

    await tx.commit();
  } finally {
    tx.close();
  }

  const created = await getQuizById(quizId);
  if (!created) {
    throw new Error("Failed to load quiz after saving to database.");
  }
  return created;
}

/**
 * Grades a student's submitted quiz answers against saved questions and stores
 * the attempt score and per-question topic results in the database.
 */
export async function saveQuizAttempt(
  quizId: number,
  submittedAnswers: SubmitQuizAnswerInput[]
): Promise<QuizAttemptRecord> {
  const quiz = await getQuizById(quizId);
  if (!quiz) {
    throw new Error("Quiz not found.");
  }

  const answerMap = new Map<number, number>();
  for (const ans of submittedAnswers) {
    answerMap.set(ans.questionId, ans.selectedIndex);
  }

  let score = 0;
  const gradedRows = quiz.questions.map((question) => {
    const selected = answerMap.get(question.id);
    if (selected === undefined || selected < 0 || selected > 3) {
      throw new Error("Please answer every question before submitting.");
    }
    const isCorrect = selected === question.correct_index;
    if (isCorrect) {
      score += 1;
    }
    return {
      questionId: question.id,
      topic: question.topic,
      selectedIndex: selected,
      isCorrect,
    };
  });

  const db = await getDb();
  const tx = await db.transaction("write");
  let attemptId = 0;

  try {
    const res = await tx.execute({
      sql: `INSERT INTO quiz_attempts (quiz_id, note_id, score, total_questions)
            VALUES (?, ?, ?, ?)`,
      args: [quiz.id, quiz.note_id, score, quiz.questions.length],
    });
    attemptId = Number(res.lastInsertRowid);

    for (const row of gradedRows) {
      await tx.execute({
        sql: `INSERT INTO quiz_answers (attempt_id, question_id, topic, selected_index, is_correct)
              VALUES (?, ?, ?, ?, ?)`,
        args: [
          attemptId,
          row.questionId,
          row.topic,
          row.selectedIndex,
          row.isCorrect ? 1 : 0,
        ],
      });
    }

    await tx.commit();
  } finally {
    tx.close();
  }

  const savedAttemptResult = await db.execute({
    sql: `SELECT id, quiz_id, note_id, score, total_questions, submitted_at
          FROM quiz_attempts
          WHERE id = ?`,
    args: [attemptId],
  });
  const savedAttemptRow = savedAttemptResult.rows[0];

  const savedAnswersResult = await db.execute({
    sql: `SELECT id, attempt_id, question_id, topic, selected_index, is_correct
          FROM quiz_answers
          WHERE attempt_id = ?
          ORDER BY id ASC`,
    args: [attemptId],
  });

  return {
    id: attemptId,
    quiz_id: quiz.id,
    note_id: quiz.note_id,
    score: Number(savedAttemptRow?.score ?? score),
    total_questions: Number(
      savedAttemptRow?.total_questions ?? quiz.questions.length
    ),
    submitted_at: String(savedAttemptRow?.submitted_at ?? ""),
    answers: savedAnswersResult.rows.map((row) => mapRowToQuizAnswer(row)),
  };
}

/**
 * Computes quiz performance stats, per-topic accuracy, and weak topics (<60%)
 * strictly from saved quiz attempts and answers (no Gemini call).
 */
export async function getPerformanceAnalytics(): Promise<PerformanceAnalytics> {
  const db = await getDb();

  const summaryResult = await db.execute(
    `SELECT
       COUNT(*) AS total_quizzes,
       COALESCE(AVG(CASE WHEN total_questions > 0 THEN (score * 100.0) / total_questions END), 0) AS avg_percent,
       COALESCE(SUM(score), 0) AS total_correct,
       COALESCE(SUM(total_questions), 0) AS total_questions
     FROM quiz_attempts`
  );
  const summaryRow = summaryResult.rows[0];

  const totalQuizzesTaken = Number(summaryRow?.total_quizzes ?? 0);
  const averageScorePercent =
    totalQuizzesTaken > 0 ? Math.round(Number(summaryRow?.avg_percent ?? 0)) : 0;

  const noteResult = await db.execute(`SELECT id, title FROM notes`);
  const noteTitleById = new Map<number, string>();
  for (const row of noteResult.rows) {
    noteTitleById.set(Number(row.id), String(row.title));
  }

  const topicResult = await db.execute(
    `SELECT
       MIN(qa.topic) AS topic,
       SUM(qa.is_correct) AS correct_count,
       COUNT(*) AS total_count,
       MAX(att.note_id) AS note_id
     FROM quiz_answers qa
     INNER JOIN quiz_attempts att ON qa.attempt_id = att.id
     GROUP BY LOWER(TRIM(qa.topic))
     ORDER BY (SUM(qa.is_correct) * 1.0 / COUNT(*)) ASC, COUNT(*) DESC, MIN(qa.topic) ASC`
  );

  const topicStats: TopicAccuracyStat[] = topicResult.rows.map((row) => {
    const correctCount = Number(row.correct_count ?? 0);
    const totalCount = Number(row.total_count ?? 0);
    const accuracyPercent =
      totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    const noteId =
      row.note_id !== null && row.note_id !== undefined
        ? Number(row.note_id)
        : null;

    return {
      topic: String(row.topic ?? "General"),
      correct_count: correctCount,
      total_count: totalCount,
      accuracy_percent: accuracyPercent,
      is_weak: accuracyPercent < 60,
      note_id: noteId,
      note_title: noteId ? (noteTitleById.get(noteId) ?? null) : null,
    };
  });

  const weakTopics = topicStats.filter((item) => item.is_weak);

  const attemptResult = await db.execute(
    `SELECT
       att.id,
       att.quiz_id,
       att.note_id,
       COALESCE(n.title, 'Study Notes') AS note_title,
       att.score,
       att.total_questions,
       att.submitted_at
     FROM quiz_attempts att
     LEFT JOIN notes n ON n.id = att.note_id
     ORDER BY att.submitted_at DESC, att.id DESC
     LIMIT 20`
  );

  const recentAttempts: AttemptSummaryRecord[] = attemptResult.rows.map(
    (row) => {
      const score = Number(row.score ?? 0);
      const totalQuestions = Number(row.total_questions ?? 0);
      const scorePercent =
        totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;

      return {
        id: Number(row.id),
        quiz_id: Number(row.quiz_id),
        note_id: Number(row.note_id),
        note_title: String(row.note_title),
        score,
        total_questions: totalQuestions,
        score_percent: scorePercent,
        submitted_at: String(row.submitted_at),
      };
    }
  );

  return {
    total_quizzes_taken: totalQuizzesTaken,
    average_score_percent: averageScorePercent,
    total_correct_answers: Number(summaryRow?.total_correct ?? 0),
    total_questions_answered: Number(summaryRow?.total_questions ?? 0),
    topic_stats: topicStats,
    weak_topics: weakTopics,
    recent_attempts: recentAttempts,
  };
}

function mapRowToStudyPlanItem(row: Row): StudyPlanItemRecord {
  const priorityRaw = String(row.priority);
  const priority: StudyPriority =
    priorityRaw === "high" || priorityRaw === "medium"
      ? priorityRaw
      : "normal";

  return {
    id: Number(row.id),
    plan_id: Number(row.plan_id),
    day_number: Number(row.day_number),
    study_date: String(row.study_date),
    is_revision_day: Number(row.is_revision_day) === 1,
    note_id:
      row.note_id !== null && row.note_id !== undefined
        ? Number(row.note_id)
        : null,
    note_title: String(row.note_title),
    topic: String(row.topic),
    minutes: Number(row.minutes),
    priority,
    accuracy_percent:
      row.accuracy_percent !== null && row.accuracy_percent !== undefined
        ? Number(row.accuracy_percent)
        : null,
    task_description: String(row.task_description),
    completed: Number(row.completed) === 1,
  };
}

async function hydrateStudyPlan(
  db: Client,
  planRow: Row
): Promise<StudyPlanWithItems> {
  const planId = Number(planRow.id);
  const itemsResult = await db.execute({
    sql: `SELECT id, plan_id, day_number, study_date, is_revision_day, note_id, note_title, topic, minutes, priority, accuracy_percent, task_description, completed
          FROM study_plan_items
          WHERE plan_id = ?
          ORDER BY day_number ASC, is_revision_day ASC, CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC, id ASC`,
    args: [planId],
  });

  return {
    id: planId,
    exam_date: String(planRow.exam_date),
    start_date: String(planRow.start_date),
    hours_per_day: Number(planRow.hours_per_day),
    created_at: String(planRow.created_at),
    updated_at: String(planRow.updated_at),
    items: itemsResult.rows.map((row) => mapRowToStudyPlanItem(row)),
  };
}

/**
 * Fetches the active saved study schedule from the database, or null if none exists.
 */
export async function getLatestStudyPlan(): Promise<StudyPlanWithItems | null> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT id, exam_date, start_date, hours_per_day, created_at, updated_at
     FROM study_plans
     ORDER BY id DESC
     LIMIT 1`
  );

  const row = result.rows[0];
  return row ? hydrateStudyPlan(db, row) : null;
}

/**
 * Saves a newly generated day-by-day study schedule, replacing any prior
 * schedule so one clean active plan stays stored.
 */
export async function saveStudyPlan({
  examDate,
  startDate,
  hoursPerDay,
  items,
}: {
  examDate: string;
  startDate: string;
  hoursPerDay: number;
  items: GeneratedStudyItem[];
}): Promise<StudyPlanWithItems> {
  const db = await getDb();
  const tx = await db.transaction("write");

  try {
    await tx.execute(`DELETE FROM study_plans`);
    const res = await tx.execute({
      sql: `INSERT INTO study_plans (exam_date, start_date, hours_per_day)
            VALUES (?, ?, ?)`,
      args: [examDate, startDate, hoursPerDay],
    });
    const newPlanId = Number(res.lastInsertRowid);

    for (const item of items) {
      await tx.execute({
        sql: `INSERT INTO study_plan_items
                (plan_id, day_number, study_date, is_revision_day, note_id, note_title, topic, minutes, priority, accuracy_percent, task_description, completed)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        args: [
          newPlanId,
          item.day_number,
          item.study_date,
          item.is_revision_day ? 1 : 0,
          item.note_id,
          item.note_title,
          item.topic,
          item.minutes,
          item.priority,
          item.accuracy_percent,
          item.task_description,
        ],
      });
    }

    await tx.commit();
  } finally {
    tx.close();
  }

  const saved = await getLatestStudyPlan();
  if (!saved) {
    throw new Error("Failed to load study schedule after saving to database.");
  }
  return saved;
}

/**
 * Recalculates an existing saved study schedule using the latest quiz
 * results and saved notes (without calling Gemini).
 */
export async function recalculateActiveStudyPlan(
  todayIso = getTodayIso()
): Promise<StudyPlanWithItems | null> {
  const existing = await getLatestStudyPlan();
  if (!existing) return null;

  const notes = await listNotes();
  if (notes.length === 0) {
    await deleteStudyPlans();
    return null;
  }

  const effectiveStartDate =
    todayIso > existing.start_date && todayIso < existing.exam_date
      ? todayIso
      : existing.start_date;

  if (diffDaysIso(effectiveStartDate, existing.exam_date) < 1) {
    return existing;
  }

  const analytics = await getPerformanceAnalytics();
  const items = buildStudySchedule({
    startDate: effectiveStartDate,
    examDate: existing.exam_date,
    hoursPerDay: existing.hours_per_day,
    notes,
    analytics,
  });

  const db = await getDb();
  const tx = await db.transaction("write");

  try {
    await tx.execute({
      sql: `UPDATE study_plans SET start_date = ?, updated_at = datetime('now') WHERE id = ?`,
      args: [effectiveStartDate, existing.id],
    });
    await tx.execute({
      sql: `DELETE FROM study_plan_items WHERE plan_id = ?`,
      args: [existing.id],
    });

    for (const item of items) {
      await tx.execute({
        sql: `INSERT INTO study_plan_items
                (plan_id, day_number, study_date, is_revision_day, note_id, note_title, topic, minutes, priority, accuracy_percent, task_description, completed)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        args: [
          existing.id,
          item.day_number,
          item.study_date,
          item.is_revision_day ? 1 : 0,
          item.note_id,
          item.note_title,
          item.topic,
          item.minutes,
          item.priority,
          item.accuracy_percent,
          item.task_description,
        ],
      });
    }

    await tx.commit();
  } finally {
    tx.close();
  }

  return getLatestStudyPlan();
}

/**
 * Marks a single study block in the saved schedule as completed or not completed.
 */
export async function toggleStudyPlanItem(
  itemId: number,
  completed: boolean
): Promise<StudyPlanWithItems | null> {
  const db = await getDb();
  const result = await db.execute({
    sql: `UPDATE study_plan_items SET completed = ? WHERE id = ?`,
    args: [completed ? 1 : 0, itemId],
  });

  if (result.rowsAffected === 0) {
    return null;
  }
  return getLatestStudyPlan();
}

/**
 * Removes any saved study schedules from the database.
 */
export async function deleteStudyPlans(): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM study_plans`);
}
