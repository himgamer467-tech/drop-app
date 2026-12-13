/** Milliseconds until the next 00:00 UTC, when a new GM day begins. */
export function msUntilNextUtcDay(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

/** Calendar for the current UTC month, weeks starting Monday. */
export function utcMonth(now: Date) {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return {
    label: now.toLocaleString("en", { month: "long", year: "numeric", timeZone: "UTC" }),
    offset: (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7,
    days: Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m, i + 1)).toISOString().slice(0, 10)),
  };
}
