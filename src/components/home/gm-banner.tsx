"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sun } from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatDuration, msUntilNextUtcDay } from "@/lib/time";

export function GmBanner() {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setLeft(msUntilNextUtcDay(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <Link href="/missions" className="block">
      <Card className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-brand"><Sun className="size-6" /></span>
        <div className="min-w-0">
          <h2 className="font-extrabold">Daily GM</h2>
          <p className="text-sm text-muted">One check-in per day</p>
        </div>
        <div className="ml-auto text-right">
          <p className="font-extrabold tabular-nums">{left === null ? "--:--:--" : formatDuration(left)}</p>
          <p className="text-[11px] font-bold text-muted">to next UTC day</p>
        </div>
      </Card>
    </Link>
  );
}
