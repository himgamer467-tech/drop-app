"use client";

import { Card } from "@/components/ui/card";
import { useApi, type Me } from "@/lib/api";

export function HomeRewards() {
  const me = useApi<Me>("me");
  const gm = useApi<{ totals: { GM: number; STAR: number } }>(me.data?.user ? "gm" : null);
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["GM", "STAR"] as const).map((c) => (
        <Card key={c}>
          <p className="text-xs font-bold text-muted">{c === "GM" ? "GM" : "STAR Points"}</p>
          <p className="mt-1 text-2xl font-extrabold">{gm.data ? gm.data.totals[c] : "—"}</p>
          {!gm.data && <p className="text-xs text-muted">Sign in to earn</p>}
        </Card>
      ))}
    </div>
  );
}
