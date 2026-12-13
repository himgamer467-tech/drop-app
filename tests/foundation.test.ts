import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { primaryNav, secondaryNav } from "@/config/navigation";
import { formatDuration, msUntilNextUtcDay, utcMonth } from "@/lib/time";

describe("UTC day", () => {
  it("counts down to the next UTC midnight, across years and offsets", () => {
    expect(msUntilNextUtcDay(new Date("2026-12-13T23:59:59Z"))).toBe(1000);
    expect(msUntilNextUtcDay(new Date("2027-01-01T04:30:00+05:30"))).toBe(3_600_000);
    expect(formatDuration(3_661_000)).toBe("01:01:01");
  });
  it("builds a month calendar", () => {
    const m = utcMonth(new Date("2027-02-10T00:00:00Z"));
    expect([m.offset, m.days.length]).toEqual([0, 28]);
  });
});

describe("navigation", () => {
  it("keeps the bottom bar order and every link has a page", () => {
    expect(primaryNav.map((i) => i.label)).toEqual(["Home", "Card", "Swap", "Earn", "Mini Apps"]);
    for (const { href } of [...primaryNav, ...secondaryNav]) expect(existsSync(`src/app${href === "/" ? "" : href}/page.tsx`), href).toBe(true);
  });
});
