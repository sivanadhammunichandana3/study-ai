export type NoteSourceType = "text" | "pdf";

export interface NoteRecord {
  id: number;
  title: string;
  source_type: NoteSourceType;
  file_name: string | null;
  content: string;
  summary: string;
  created_at: string;
}

export interface FlashcardRecord {
  id: number;
  note_id: number;
  front: string;
  back: string;
  topic: string;
  created_at: string;
}

export interface QuizQuestionRecord {
  id: number;
  quiz_id: number;
  question_order: number;
  topic: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface QuizAnswerRecord {
  id: number;
  attempt_id: number;
  question_id: number;
  topic: string;
  selected_index: number;
  is_correct: boolean;
}

export interface QuizAttemptRecord {
  id: number;
  quiz_id: number;
  note_id: number;
  score: number;
  total_questions: number;
  submitted_at: string;
  answers: QuizAnswerRecord[];
}

export interface QuizWithDetails {
  id: number;
  note_id: number;
  title: string;
  created_at: string;
  questions: QuizQuestionRecord[];
  latest_attempt: QuizAttemptRecord | null;
}

export interface TopicAccuracyStat {
  topic: string;
  correct_count: number;
  total_count: number;
  accuracy_percent: number;
  is_weak: boolean;
  note_id: number | null;
  note_title: string | null;
}

export interface AttemptSummaryRecord {
  id: number;
  quiz_id: number;
  note_id: number;
  note_title: string;
  score: number;
  total_questions: number;
  score_percent: number;
  submitted_at: string;
}

export interface PerformanceAnalytics {
  total_quizzes_taken: number;
  average_score_percent: number;
  total_correct_answers: number;
  total_questions_answered: number;
  topic_stats: TopicAccuracyStat[];
  weak_topics: TopicAccuracyStat[];
  recent_attempts: AttemptSummaryRecord[];
}

export type StudyPriority = "high" | "medium" | "normal";

export interface StudyPlanItemRecord {
  id: number;
  plan_id: number;
  day_number: number;
  study_date: string;
  is_revision_day: boolean;
  note_id: number | null;
  note_title: string;
  topic: string;
  minutes: number;
  priority: StudyPriority;
  accuracy_percent: number | null;
  task_description: string;
  completed: boolean;
}

export interface StudyPlanWithItems {
  id: number;
  exam_date: string;
  start_date: string;
  hours_per_day: number;
  created_at: string;
  updated_at: string;
  items: StudyPlanItemRecord[];
}
