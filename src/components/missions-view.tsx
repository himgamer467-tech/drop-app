"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice, PageTitle } from "@/components/ui/field";
import { GmBanner } from "@/components/home/gm-banner";
import { api, useApi, type Me } from "@/lib/api";
import { utcMonth } from "@/lib/time";

type Gm = { checkedInToday: boolean; streak: number; days: string[]; totals: { GM: number; STAR: number };
  ledger: { currency: string; amount: number; reason: string; created_at: string }[];
  rules: { gm_amount: number; star_per_gm: number | null; streak_every: number | null; streak_bonus_gm: number } };
type Missions = { missions: { id: string; title: string; description: string; period: string; target: number; progress: number; claimed: boolean; amount: number; currency: string }[];
  leaders: Record<"GM" | "STAR", { name: string; total: number }[]> };

export function MissionsView() {
  const me = useApi<Me>("me");
  const user = me.data?.user;
  const gm = useApi<Gm>(user ? "gm" : null);
  const missions = useApi<Missions>(me.data?.available ? "missions" : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [board, setBoard] = useState<"GM" | "STAR">("GM");

  async function act(path: string, body: unknown) {
    setBusy(true); setError("");
    try { await api(path, { body }); gm.reload(); missions.reload(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <PageTitle title="Missions">One GM per UTC day. Rewards are checked on the server.</PageTitle>
      {me.data && !me.data.available && <Notice>Rewards need a database, which is not configured on this deployment.</Notice>}
      {me.data?.available && !user && <Notice><Link href="/wallet" className="font-bold text-brand">Sign in with your wallet</Link> to check in and claim.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {user && gm.data ? (
        <Card className="space-y-4">
          <div className="flex justify-between">
            <div><p className="text-xs font-bold text-muted">GM</p><p className="text-2xl font-extrabold">{gm.data.totals.GM}</p></div>
            <div><p className="text-xs font-bold text-muted">STAR Points</p><p className="text-2xl font-extrabold">{gm.data.totals.STAR}</p></div>
            <div><p className="text-xs font-bold text-muted">Streak</p><p className="text-2xl font-extrabold">{gm.data.streak}</p></div>
          </div>
          <Button className="w-full" disabled={busy || gm.data.checkedInToday} onClick={() => act("gm", {})}>
            {gm.data.checkedInToday ? "Checked in today" : `Say GM (+${gm.data.rules.gm_amount} GM)`}
          </Button>
          <div>
            <p className="mb-2 text-sm font-bold">{utcMonth(new Date()).label} (UTC)</p>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: utcMonth(new Date()).offset }, (_, i) => <span key={`x${i}`} />)}
              {utcMonth(new Date()).days.map((d) => (
                <span key={d} title={d} className={`grid aspect-square place-items-center rounded-lg text-[11px] font-bold ${gm.data!.days.includes(d) ? "drop-gradient text-white" : "bg-surface-2 text-muted"}`}>{Number(d.slice(8))}</span>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{gm.data.days.filter((d) => Date.now() - Date.parse(d) < 7 * 86_400_000).length} check-ins in the last 7 days</p>
          </div>
          {gm.data.rules.streak_every && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-2"><div className="drop-gradient h-full" style={{ width: `${((gm.data.streak % gm.data.rules.streak_every) / gm.data.rules.streak_every) * 100}%` }} /></div>
              <p className="mt-1 text-xs text-muted">Every {gm.data.rules.streak_every} days: +{gm.data.rules.streak_bonus_gm} GM bonus</p>
            </div>
          )}
          <p className="text-xs text-muted">{gm.data.rules.star_per_gm ? `Each GM earns ${gm.data.rules.star_per_gm} STAR Points.` : "STAR conversion has not been set yet."}</p>
        </Card>
      ) : <GmBanner />}

      <h2 className="text-lg font-extrabold">Missions and campaigns</h2>
      {missions.data?.missions.length === 0 && <Notice>No missions are live yet.</Notice>}
      {missions.data?.missions.map((m) => (
        <Card key={m.id} className="space-y-2">
          <div className="flex justify-between gap-3"><h3 className="font-bold">{m.title}</h3><span className="text-sm font-bold text-brand">+{m.amount} {m.currency}</span></div>
          <p className="text-sm text-muted">{m.description}</p>
          <p className="text-xs font-bold text-muted">{m.period} · {m.progress}/{m.target}</p>
          {user && <Button variant="secondary" disabled={busy || m.claimed || m.progress < m.target} onClick={() => act("missions", { missionId: m.id })}>{m.claimed ? "Claimed" : "Claim"}</Button>}
        </Card>
      ))}

      {user && (
        <Card><h2 className="font-extrabold">Invite friends</h2>
          <p className="mt-1 text-sm text-muted">Your link (counts after a friend signs in and checks in):</p>
          <p className="mt-2 break-all font-mono text-xs">{typeof window !== "undefined" && `${window.location.origin}/?ref=${user.referralCode}`}</p>
        </Card>
      )}

      <Card className="space-y-2">
        <h2 className="font-extrabold">Leaderboard</h2>
        <div className="flex gap-2">{(["GM", "STAR"] as const).map((c) => <Button key={c} variant={board === c ? "primary" : "secondary"} className="h-9" onClick={() => setBoard(c)}>{c}</Button>)}</div>
        {!missions.data?.leaders[board].length && <p className="text-sm text-muted">No entries yet.</p>}
        <ol className="space-y-1">{missions.data?.leaders[board].map((l, i) => <li key={i} className="flex justify-between text-sm"><span>{i + 1}. {l.name}</span><b>{l.total}</b></li>)}</ol>
      </Card>

      {user && !!gm.data?.ledger.length && (
        <Card><h2 className="font-extrabold">Reward ledger</h2>
          <ul className="mt-2 space-y-1">{gm.data.ledger.map((l, i) => <li key={i} className="flex justify-between gap-3 text-sm"><span>{l.reason}<span className="ml-2 text-muted">{l.created_at.slice(0, 10)}</span></span><b>+{l.amount} {l.currency}</b></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
