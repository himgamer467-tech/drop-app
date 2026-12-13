"use client";

import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/field";
import { useApi, type Me } from "@/lib/api";

type Alert = { id: string; title: string; detail: string | null; created_at: string };

export function MyAlerts() {
  const me = useApi<Me>("me");
  const alerts = useApi<Alert[]>(me.data?.user ? "notifications" : null);
  if (me.data && !me.data.user) return <Notice><Link href="/wallet" className="font-bold text-brand">Sign in</Link> to see your alerts.</Notice>;
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-extrabold">For you</h2>
      {alerts.data?.length === 0 && <Notice>Nothing yet.</Notice>}
      {alerts.data?.map((a) => (
        <Card key={a.id} className="p-4">
          <p className="text-sm font-bold">{a.title}</p>
          <p className="text-xs text-muted">{a.created_at.slice(0, 10)}{a.detail ? ` · ${a.detail}` : ""}</p>
        </Card>
      ))}
    </section>
  );
}
