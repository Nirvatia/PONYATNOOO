import { readAttempts, type Attempt } from "./proofCourse";
import { migrateRewrite } from "./rewriteMigration";
import { units } from "./functions";
import type { Review } from "./study";
export interface AnswerRecord {
  attempts: number;
  correct: number;
  lastCorrect: boolean;
  lastAt: string;
}

export interface RewriteRecord {
  active: string;
  completed: string[];
  drafts: Record<string, string>;
}

export const goals = [3, 5, 10, 15, 20];
export const emptyActivity = () => ({
  exercises: 0,
  correct: 0,
  lessons: 0,
  reading: 0,
  reviews: 0,
  writing: 0,
});
export type Activity = ReturnType<typeof emptyActivity>;
export function volume(a: Activity) {
  return a.exercises + a.lessons + a.reading + a.reviews + a.writing;
}
function readActivity(value: unknown): Record<string, Activity> {
  const result: Record<string, Activity> = {};
  if (value && typeof value === "object")
    for (const [date, entry] of Object.entries(value)) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !entry ||
        typeof entry !== "object"
      )
        continue;
      const a = emptyActivity();
      for (const key of Object.keys(a) as (keyof Activity)[]) {
        if (Number.isSafeInteger(entry[key]) && entry[key] > 0)
          a[key] = entry[key];
      }
      a.correct = Math.min(a.correct, a.exercises);
      if (volume(a)) result[date] = a;
    }
  return result;
}
export interface Progress {
  goal: number;
  activity: Record<string, Activity>;
  version: 1;
  proofs: Record<string, Attempt>;
  course: { current: string; done: string[] };
  reviews: Record<number, Review>;
  drafts: Record<number, string>;
  lastTicket: number;
  answers: Record<string, AnswerRecord>;
  exams: Record<number, AnswerRecord>;
  read: number[];
  days: string[];
  rewrites: Record<number, RewriteRecord>;
  rewriteTicket: number;
}

export const STORAGE_KEY = "logic-study-v1";
export const emptyProgress = (): Progress => ({
  version: 1,
  goal: 5,
  activity: {},
  proofs: {},
  course: { current: units[0].id, done: [] },
  reviews: {},
  drafts: {},
  lastTicket: 0,
  answers: {},
  exams: {},
  read: [],
  days: [],
  rewrites: {},
  rewriteTicket: 1,
});

export const emptyRewrite = (): RewriteRecord => ({
  active: "",
  completed: [],
  drafts: {},
});

function readRewriteRecords(value: unknown): Record<number, RewriteRecord> {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, candidate]) => {
      const id = Number(key);
      if (
        !Number.isInteger(id) ||
        id < 1 ||
        id > 21 ||
        !candidate ||
        typeof candidate !== "object"
      )
        return [];
      const record = candidate as RewriteRecord;
      return [
        [
          id,
          migrateRewrite(id, {
            active: typeof record.active === "string" ? record.active : "",
            completed: Array.isArray(record.completed)
              ? [
                  ...new Set(
                    record.completed.filter((part) => typeof part === "string"),
                  ),
                ]
              : [],
            drafts:
              record.drafts && typeof record.drafts === "object"
                ? Object.fromEntries(
                    Object.entries(record.drafts).filter(
                      ([, draft]) => typeof draft === "string",
                    ),
                  )
                : {},
          }),
        ],
      ];
    }),
  );
}

function validRecord(value: unknown): value is AnswerRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as AnswerRecord;
  return (
    Number.isInteger(record.attempts) &&
    record.attempts >= 1 &&
    Number.isInteger(record.correct) &&
    record.correct >= 0 &&
    record.correct <= record.attempts &&
    typeof record.lastCorrect === "boolean" &&
    typeof record.lastAt === "string"
  );
}

export function loadProgress(raw: string | null): Progress {
  if (!raw) return emptyProgress();
  try {
    const data = JSON.parse(raw) as Progress;
    if (data.version !== 1) return emptyProgress();
    return {
      version: 1,
      goal: goals.includes(data.goal) ? data.goal : 5,
      activity: readActivity(data.activity),
      proofs: readAttempts(data.proofs),
      course: {
        current:
          units.find((u) => u.id === data.course?.current)?.id ?? units[0].id,
        done: units
          .filter(
            (u) =>
              Array.isArray(data.course?.done) &&
              data.course.done.includes(u.id),
          )
          .map((u) => u.id),
      },
      lastTicket:
        Number.isInteger(data.lastTicket) &&
        data.lastTicket >= 1 &&
        data.lastTicket <= 21
          ? data.lastTicket
          : 0,
      reviews: Object.fromEntries(
        Object.entries(data.reviews ?? {}).filter(
          ([id, r]) =>
            Number(id) >= 1 &&
            Number(id) <= 21 &&
            r &&
            Number.isInteger(r.level) &&
            r.level >= 0 &&
            r.level <= 5 &&
            /^\d{4}-\d\d-\d\d$/.test(r.due) &&
            typeof r.last === "string",
        ),
      ),
      drafts: Object.fromEntries(
        Object.entries(data.drafts ?? {}).filter(
          ([, v]) => typeof v === "string",
        ),
      ),
      rewrites: readRewriteRecords(data.rewrites),
      rewriteTicket:
        Number.isInteger(data.rewriteTicket) &&
        data.rewriteTicket >= 1 &&
        data.rewriteTicket <= 21
          ? data.rewriteTicket
          : 1,
      answers: Object.fromEntries(
        Object.entries(data.answers ?? {}).filter(([, record]) =>
          validRecord(record),
        ),
      ),
      exams: Object.fromEntries(
        Object.entries(data.exams ?? {}).filter(([, record]) =>
          validRecord(record),
        ),
      ),
      read: Array.isArray(data.read)
        ? [
            ...new Set(
              data.read.filter(
                (id) => Number.isInteger(id) && id >= 1 && id <= 21,
              ),
            ),
          ]
        : [],
      days: Array.isArray(data.days)
        ? [
            ...new Set(
              data.days.filter(
                (day) =>
                  typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day),
              ),
            ),
          ]
        : [],
    };
  } catch {
    return emptyProgress();
  }
}

export function localDay(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function recordAttempt(
  previous: AnswerRecord | undefined,
  correct: boolean,
): AnswerRecord {
  return {
    attempts: (previous?.attempts ?? 0) + 1,
    correct: (previous?.correct ?? 0) + Number(correct),
    lastCorrect: correct,
    lastAt: new Date().toISOString(),
  };
}

export function streak(days: string[]): number {
  const set = new Set(days);
  const date = new Date();
  if (!set.has(localDay(date))) date.setDate(date.getDate() - 1);
  let count = 0;
  while (set.has(localDay(date))) {
    count++;
    date.setDate(date.getDate() - 1);
  }
  return count;
}
