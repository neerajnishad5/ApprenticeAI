export type ActivityDay = {
  day: string;
  seconds: number;
  activityCount: number;
  flashcardsReviewed: number;
  quizzesTaken: number;
};

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function calculateStreaks(days: string[], now = new Date()) {
  const daySet = new Set(days);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const todayKey = dayKey(today);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const current = daySet.has(todayKey) ? today : yesterday;
  let currentStreak = 0;
  while (daySet.has(dayKey(current))) {
    currentStreak += 1;
    current.setUTCDate(current.getUTCDate() - 1);
  }

  const sortedDays = [...daySet].sort();
  let longestStreak = 0;
  let streak = 0;
  let previous: Date | null = null;
  for (const key of sortedDays) {
    const date = new Date(`${key}T00:00:00.000Z`);
    const isConsecutive =
      previous !== null &&
      date.getTime() - previous.getTime() === 86_400_000;
    streak = isConsecutive ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = date;
  }

  return { currentStreak, longestStreak };
}

export function buildWeeklyActivity(days: ActivityDay[], now = new Date()) {
  const byDay = new Map(days.map((day) => [day.day, day]));
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - 6);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = dayKey(date);
    const activity = byDay.get(key);
    return {
      day: key,
      label: date.toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }),
      minutes: Math.round((activity?.seconds ?? 0) / 60),
      activities: activity?.activityCount ?? 0,
      flashcardsReviewed: activity?.flashcardsReviewed ?? 0,
      quizzesTaken: activity?.quizzesTaken ?? 0,
    };
  });
}
