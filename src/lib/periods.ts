export type Period = "daily" | "weekly" | "monthly" | "once";

/** All periods are UTC. Weeks start on Monday. */
export function periodStart(period: Period, now: Date): Date {
  if (period === "once") return new Date(0);
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), d = now.getUTCDate();
  if (period === "monthly") return new Date(Date.UTC(y, m, 1));
  const back = period === "weekly" ? (now.getUTCDay() + 6) % 7 : 0;
  return new Date(Date.UTC(y, m, d - back));
}

export function periodKey(period: Period, now: Date): string {
  return period === "once" ? "once" : `${period}:${periodStart(period, now).toISOString().slice(0, 10)}`;
}
