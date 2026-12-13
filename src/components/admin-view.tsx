"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, PageTitle, Select } from "@/components/ui/field";
import { api, useApi } from "@/lib/api";

type Admin = {
  stats: Record<string, number>;
  rules: { gm_amount: number; star_per_gm: number | null; streak_every: number | null; streak_bonus_gm: number };
  pending: { id: string; developer: string; data: { name: string; kind: string; url: string; version: string; description: string; permissions: string[] } }[];
  reports: { id: string; reason: string; name: string; listing_id: string }[];
  listings: { id: string; name: string; kind: string; live: boolean; featured: boolean }[];
  missions: { id: string; title: string; period: string; active: boolean }[];
  content: { id: string; section: string; title: string; active: boolean }[];
  users: { id: string; name: string | null; address: string; banned: boolean; gm: number }[];
  ledger: { user_id: string; currency: string; amount: number; reason: string }[];
  audit: { admin_address: string; action: string; created_at: string }[];
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <details className="rounded-3xl border border-line bg-surface p-4"><summary className="cursor-pointer font-extrabold">{title}</summary><div className="mt-3 space-y-3">{children}</div></details>
);
const num = (v: FormDataEntryValue | null) => (v === "" || v === null ? null : Number(v));

export function AdminView() {
  const { data, error, reload } = useApi<Admin>("admin");
  const [message, setMessage] = useState("");

  async function run(body: object) {
    setMessage("");
    try { await api("admin", { body }); setMessage("Saved."); reload(); return true; } catch (e) { setMessage((e as Error).message); return false; }
  }
  function form(build: (f: FormData) => object) {
    return async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const el = e.currentTarget;
      if (await run(build(new FormData(el)))) el.reset();
    };
  }
  const flip = (target: string, id: string, value: boolean, label: string) => <Button variant="secondary" className="h-9" onClick={() => run({ action: "set", target, id, value })}>{label}</Button>;

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p className="text-muted">Loading…</p>;

  return (
    <div className="space-y-4">
      <PageTitle title="Admin" />
      {message && <Notice>{message}</Notice>}
      <Card className="grid grid-cols-2 gap-2 text-sm">{Object.entries(data.stats).map(([k, v]) => <p key={k}><b>{v}</b> {k.replace(/_/g, " ")}</p>)}</Card>

      <h2 className="font-extrabold">Review queue ({data.pending.length})</h2>
      {data.pending.map((p) => (
        <Card key={p.id} className="space-y-2 text-sm">
          <p className="font-extrabold">{p.data.name} · {p.data.kind} · v{p.data.version}</p>
          <p className="text-muted">by {p.developer}. Permissions: {p.data.permissions.join(", ") || "none"}</p>
          <p>{p.data.description}</p>
          <a className="break-all text-brand" href={p.data.url} target="_blank" rel="noreferrer noopener">{p.data.url}</a>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => run({ action: "review", versionId: p.id, approve: true })}>Approve</Button>
            <Button variant="secondary" onClick={() => run({ action: "review", versionId: p.id, approve: false, note: window.prompt("Reason for rejection") ?? "" })}>Reject</Button>
          </div>
        </Card>
      ))}

      <Section title="Reward rules">
        <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
          await run({ action: "rules", gm_amount: Number(f.get("gm")), star_per_gm: num(f.get("star")), streak_every: num(f.get("every")), streak_bonus_gm: Number(f.get("bonus")) }); }}>
          <label className="block text-sm">GM per check-in<Input name="gm" type="number" defaultValue={data.rules.gm_amount} required /></label>
          <label className="block text-sm">STAR per GM (empty = off)<Input name="star" type="number" step="any" defaultValue={data.rules.star_per_gm ?? ""} /></label>
          <label className="block text-sm">Streak bonus every N days (empty = off)<Input name="every" type="number" defaultValue={data.rules.streak_every ?? ""} /></label>
          <label className="block text-sm">Streak bonus GM<Input name="bonus" type="number" defaultValue={data.rules.streak_bonus_gm} required /></label>
          <Button>Save rules</Button>
        </form>
      </Section>

      <Section title="Missions">
        {data.missions.map((m) => <div key={m.id} className="flex items-center justify-between gap-2 text-sm"><span>{m.title} ({m.period})</span>{flip("mission.active", m.id, !m.active, m.active ? "Disable" : "Enable")}</div>)}
        <form className="space-y-2" onSubmit={form((f) => ({ action: "mission", title: f.get("title"), description: f.get("description"), period: f.get("period"), metric: f.get("metric"), target: Number(f.get("target")), currency: f.get("currency"), amount: Number(f.get("amount")) }))}>
          <Input name="title" placeholder="Title" required /><Input name="description" placeholder="Description" />
          <Select name="period" aria-label="Period">{["daily", "weekly", "monthly", "once"].map((v) => <option key={v}>{v}</option>)}</Select>
          <Select name="metric" aria-label="Metric">{["gm_checkins", "games_played", "reviews_written", "upvotes_given", "referrals"].map((v) => <option key={v}>{v}</option>)}</Select>
          <Input name="target" type="number" min={1} placeholder="Target" required />
          <Select name="currency" aria-label="Currency"><option>GM</option><option>STAR</option></Select>
          <Input name="amount" type="number" min={1} placeholder="Reward amount" required />
          <Button>Create mission</Button>
        </form>
      </Section>

      <Section title="Campaigns and announcements">
        {data.content.map((c) => <div key={c.id} className="flex items-center justify-between gap-2 text-sm"><span>{c.title} ({c.section})</span>{flip("content.active", c.id, !c.active, c.active ? "Hide" : "Show")}</div>)}
        <form className="space-y-2" onSubmit={form((f) => ({ action: "content", section: f.get("section"), title: f.get("title"), subtitle: f.get("subtitle"), href: f.get("href") }))}>
          <Select name="section" aria-label="Section"><option value="campaigns">Campaign</option><option value="announcements">Announcement</option></Select>
          <Input name="title" placeholder="Title" required /><Input name="subtitle" placeholder="Subtitle" /><Input name="href" placeholder="Link, e.g. /missions" required />
          <Button>Publish</Button>
        </form>
      </Section>

      <Section title={`Apps and reports (${data.reports.length} open)`}>
        {data.reports.map((r) => <div key={r.id} className="space-y-1 text-sm"><p><b>{r.name}</b>: {r.reason}</p><div className="flex gap-2">{flip("listing.live", r.listing_id, false, "Unpublish")}{flip("report.resolved", r.id, true, "Resolve")}</div></div>)}
        {data.listings.map((l) => <div key={l.id} className="flex items-center justify-between gap-2 text-sm"><span>{l.name}</span><span className="flex gap-1">{flip("listing.featured", l.id, !l.featured, l.featured ? "Unfeature" : "Feature")}{flip("listing.live", l.id, !l.live, l.live ? "Unpublish" : "Publish")}</span></div>)}
      </Section>

      <Section title="Users">
        {data.users.map((u) => <div key={u.id} className="flex items-center justify-between gap-2 text-sm"><span>{u.name ?? u.address?.slice(0, 10)} · {u.gm} GM</span>{flip("user.banned", u.id, !u.banned, u.banned ? "Unban" : "Ban")}</div>)}
      </Section>
      <Section title="Reward ledger">{data.ledger.map((l, i) => <p key={i} className="text-xs">{l.user_id.slice(0, 8)} +{l.amount} {l.currency} · {l.reason}</p>)}</Section>
      <Section title="Audit log">{data.audit.map((a, i) => <p key={i} className="text-xs">{a.created_at.slice(0, 16)} · {a.admin_address.slice(0, 10)} · {a.action}</p>)}</Section>
    </div>
  );
}
