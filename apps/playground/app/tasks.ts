export const STATUSES = [
  "backlog",
  "todo",
  "in-progress",
  "done",
  "canceled",
] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;

export interface Task {
  id: string;
  title: string;
  status: (typeof STATUSES)[number];
  priority: (typeof PRIORITIES)[number];
  createdAt: Date;
  estimatedHours: number;
}

const VERBS = [
  "Fix",
  "Design",
  "Write",
  "Review",
  "Refactor",
  "Ship",
  "Test",
  "Document",
];
const NOUNS = [
  "login form",
  "billing page",
  "search index",
  "email digest",
  "dashboard",
  "API client",
  "onboarding",
  "export job",
];
const DAY = 86_400_000;

/** Seeded, so server and client render the same rows. */
export function makeTasks(count: number): Task[] {
  let seed = 42;
  const next = (max: number) => {
    seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return seed % max;
  };
  return Array.from({ length: count }, (_, i) => ({
    id: `TASK-${String(i + 1).padStart(3, "0")}`,
    title: `${VERBS[next(VERBS.length)]} ${NOUNS[next(NOUNS.length)]}`,
    status: STATUSES[next(STATUSES.length)]!,
    priority: PRIORITIES[next(PRIORITIES.length)]!,
    createdAt: new Date(Date.UTC(2026, 0, 1) + next(330) * DAY),
    estimatedHours: 1 + next(40),
  }));
}
