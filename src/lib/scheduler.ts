import type {
  NoteRecord,
  PerformanceAnalytics,
  StudyPriority,
} from "@/types/study";

export interface GeneratedStudyItem {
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
}

interface StudyUnit {
  noteId: number | null;
  noteTitle: string;
  topic: string;
  priority: StudyPriority;
  accuracyPercent: number | null;
  weight: number;
}

const MAX_SCHEDULE_DAYS = 90;

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function addDaysIso(isoDate: string, daysToAdd: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysToAdd));
  return dt.toISOString().slice(0, 10);
}

export function diffDaysIso(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / (24 * 60 * 60 * 1000));
}

export function getTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildStudyUnits(
  notes: NoteRecord[],
  analytics: PerformanceAnalytics
): StudyUnit[] {
  const units: StudyUnit[] = [];
  const coveredNoteIds = new Set<number>();

  // 1. Add all quizzed topics from SQLite analytics, giving weak topics (<60%) higher weights
  for (const stat of analytics.topic_stats) {
    if (stat.note_id !== null) {
      coveredNoteIds.add(stat.note_id);
    }

    let priority: StudyPriority = "normal";
    let weight = 1.0;

    if (stat.accuracy_percent < 40) {
      priority = "high";
      weight = 3.2;
    } else if (stat.accuracy_percent < 60) {
      priority = "high";
      weight = 2.5;
    } else if (stat.accuracy_percent < 80) {
      priority = "medium";
      weight = 1.5;
    }

    units.push({
      noteId: stat.note_id,
      noteTitle: stat.note_title ?? "Study Notes",
      topic: stat.topic,
      priority,
      accuracyPercent: stat.accuracy_percent,
      weight,
    });
  }

  // 2. Include saved notes that don't have quiz results yet
  for (const note of notes) {
    if (coveredNoteIds.has(note.id)) continue;
    units.push({
      noteId: note.id,
      noteTitle: note.title,
      topic: note.title,
      priority: "medium",
      accuracyPercent: null,
      weight: 1.4,
    });
  }

  // Sort high-priority weak topics first, then medium, then strong
  units.sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.topic.localeCompare(b.topic);
  });

  return units;
}

function describeRegularTask(unit: StudyUnit): string {
  if (unit.priority === "high") {
    return `Weak topic (${unit.accuracyPercent}% quiz accuracy): review summary, drill flip flashcards, and retake quiz questions.`;
  }
  if (unit.accuracyPercent === null) {
    return "New study note: read the concise summary, practice flashcards, and take a 10-question quiz.";
  }
  if (unit.priority === "medium") {
    return `Moderate topic (${unit.accuracyPercent}% accuracy): review missed quiz explanations and key concepts.`;
  }
  return `Strong topic (${unit.accuracyPercent}% accuracy): quick recall pass over core takeaways.`;
}

function describeRevisionTask(unit: StudyUnit): string {
  if (unit.priority === "high") {
    return `Final revision priority (${unit.accuracyPercent}% accuracy): re-check weak concepts and test recall without notes.`;
  }
  if (unit.accuracyPercent === null) {
    return "Final pre-exam scan: review key terms and exam takeaways from summary.";
  }
  return `Final pre-exam recap (${unit.accuracyPercent}% accuracy): quick confidence check on main points.`;
}

/**
 * Allocates `totalMinutes` across units proportionally to `weight`,
 * rounding to clean 5-minute blocks while ensuring every day's sum matches `totalMinutes`.
 */
function allocateMinutesByWeight(
  units: StudyUnit[],
  totalMinutes: number
): number[] {
  if (units.length === 0 || totalMinutes <= 0) return [];
  const totalWeight = units.reduce((sum, u) => sum + u.weight, 0);

  const raw = units.map((u) => (u.weight / totalWeight) * totalMinutes);
  const rounded = raw.map((val) => Math.max(5, Math.round(val / 5) * 5));

  // Rebalance difference onto the highest-weight unit(s) so exact daily total matches
  let currentSum = rounded.reduce((a, b) => a + b, 0);

  while (currentSum > totalMinutes) {
    let adjusted = false;
    for (let i = rounded.length - 1; i >= 0 && currentSum > totalMinutes; i--) {
      if (rounded[i] > 5) {
        rounded[i] -= 5;
        currentSum -= 5;
        adjusted = true;
      }
    }
    if (!adjusted) {
      for (let i = rounded.length - 1; i >= 0 && currentSum > totalMinutes; i--) {
        if (rounded[i] > 0) {
          const drop = Math.min(rounded[i], currentSum - totalMinutes);
          rounded[i] -= drop;
          currentSum -= drop;
          adjusted = true;
        }
      }
    }
    if (!adjusted) break;
  }

  while (currentSum < totalMinutes) {
    rounded[0] += Math.min(5, totalMinutes - currentSum);
    currentSum = rounded.reduce((a, b) => a + b, 0);
  }

  return rounded;
}

/**
 * Deterministically builds a day-by-day study schedule from `startDate` through
 * the day before `examDate` without calling Gemini:
 * - Weak topics (<60%) receive significantly more study minutes.
 * - The final day before the exam is always reserved as a Revision Day.
 */
export function buildStudySchedule({
  startDate,
  examDate,
  hoursPerDay,
  notes,
  analytics,
}: {
  startDate: string;
  examDate: string;
  hoursPerDay: number;
  notes: NoteRecord[];
  analytics: PerformanceAnalytics;
}): GeneratedStudyItem[] {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(examDate)) {
    throw new Error("Please enter a valid exam date.");
  }

  const totalDaysBeforeExam = diffDaysIso(startDate, examDate);
  if (totalDaysBeforeExam < 1) {
    throw new Error(
      "Choose an exam date at least 1 day after today so there is time before the exam."
    );
  }

  if (totalDaysBeforeExam > MAX_SCHEDULE_DAYS) {
    throw new Error(
      `Please choose an exam date within the next ${MAX_SCHEDULE_DAYS} days.`
    );
  }

  if (notes.length === 0) {
    throw new Error(
      "Add at least one study note or PDF before creating a study schedule."
    );
  }

  const dailyMinutes = Math.round(hoursPerDay * 60);
  if (dailyMinutes < 30 || dailyMinutes > 720) {
    throw new Error("Study hours per day must be between 0.5 and 12.");
  }

  const units = buildStudyUnits(notes, analytics);
  const items: GeneratedStudyItem[] = [];

  // 1. Regular study days: Day 1 .. Day (totalDaysBeforeExam - 1)
  const regularDaysCount = Math.max(0, totalDaysBeforeExam - 1);
  if (regularDaysCount > 0) {
    const totalRegularMinutes = regularDaysCount * dailyMinutes;
    const allocatedMinutes = allocateMinutesByWeight(
      units,
      totalRegularMinutes
    );

    // Queue of remaining minutes per unit (highest priority weak topics first)
    const remaining = units.map((unit, idx) => ({
      unit,
      minutesLeft: allocatedMinutes[idx],
    }));

    let unitCursor = 0;

    for (let dayIdx = 0; dayIdx < regularDaysCount; dayIdx++) {
      const dayNumber = dayIdx + 1;
      const studyDate = addDaysIso(startDate, dayIdx);
      let dayMinutesLeft = dailyMinutes;
      const dayMap = new Map<
        string,
        { unit: StudyUnit; minutes: number }
      >();

      // Fill this day's hours using balanced chunks so multiple topics rotate naturally
      const maxChunk = Math.max(30, Math.min(90, Math.round(dailyMinutes / 2 / 5) * 5 || dailyMinutes));

      let guard = 0;
      while (dayMinutesLeft > 0 && guard < 100) {
        guard++;
        // Find next unit with remaining minutes
        let pickedIndex = -1;
        for (let offset = 0; offset < remaining.length; offset++) {
          const idx = (unitCursor + offset) % remaining.length;
          if (remaining[idx].minutesLeft > 0) {
            pickedIndex = idx;
            break;
          }
        }
        if (pickedIndex === -1) break;

        const entry = remaining[pickedIndex];
        const sliceTarget =
          entry.unit.priority === "high"
            ? Math.min(dayMinutesLeft, Math.max(maxChunk, 45))
            : Math.min(dayMinutesLeft, maxChunk);
        const take = Math.min(entry.minutesLeft, sliceTarget);

        // Avoid leaving tiny 5-10 min scraps if we can absorb them into this block
        const finalTake =
          entry.minutesLeft - take > 0 &&
          entry.minutesLeft - take <= 15 &&
          take + (entry.minutesLeft - take) <= dayMinutesLeft
            ? entry.minutesLeft
            : take;

        entry.minutesLeft -= finalTake;
        dayMinutesLeft -= finalTake;

        const key = `${entry.unit.noteId ?? "x"}::${entry.unit.topic.toLowerCase()}`;
        const existing = dayMap.get(key);
        if (existing) {
          existing.minutes += finalTake;
        } else {
          dayMap.set(key, { unit: entry.unit, minutes: finalTake });
        }

        unitCursor = (pickedIndex + 1) % remaining.length;
      }

      for (const { unit, minutes } of dayMap.values()) {
        items.push({
          day_number: dayNumber,
          study_date: studyDate,
          is_revision_day: false,
          note_id: unit.noteId,
          note_title: unit.noteTitle,
          topic: unit.topic,
          minutes,
          priority: unit.priority,
          accuracy_percent: unit.accuracyPercent,
          task_description: describeRegularTask(unit),
        });
      }
    }
  }

  // 2. Final day right before exam: Revision Day!
  const revisionDayNumber = totalDaysBeforeExam;
  const revisionDate = addDaysIso(startDate, totalDaysBeforeExam - 1);

  // Pick up to top 5 highest-priority units so revision day stays focused and realistic
  const maxRevisionUnits = Math.max(
    1,
    Math.min(units.length, Math.floor(dailyMinutes / 20), 6)
  );
  const revisionUnits = units.slice(0, maxRevisionUnits);
  const revisionMinutes = allocateMinutesByWeight(revisionUnits, dailyMinutes);

  revisionUnits.forEach((unit, idx) => {
    const minutes = revisionMinutes[idx];
    if (minutes <= 0) return;
    items.push({
      day_number: revisionDayNumber,
      study_date: revisionDate,
      is_revision_day: true,
      note_id: unit.noteId,
      note_title: unit.noteTitle,
      topic: unit.topic,
      minutes,
      priority: unit.priority,
      accuracy_percent: unit.accuracyPercent,
      task_description: describeRevisionTask(unit),
    });
  });

  return items;
}
