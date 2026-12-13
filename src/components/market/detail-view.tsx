"use client";

import { useState } from "react";
import { ArrowBigUp, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, Select } from "@/components/ui/field";
import { api, useApi } from "@/lib/api";
import type { Listing } from "@/server/services/listings";
import { AppIcon } from "./market-view";
import { Runtime } from "./runtime";

type Detail = { listing: Listing; reviews: { name: string; rating: number; body: string }[]; scores: { name: string; score: number }[]; mine: { upvoted: boolean; favorite: boolean } };

export function DetailView({ slug }: { slug: string }) {
  const { data, error, reload } = useApi<Detail>(`listings/${encodeURIComponent(slug)}`);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  async function act(body: object, done = "") {
    setMessage("");
    try { await api(`listings/${slug}`, { body }); setMessage(done); reload(); } catch (e) { setMessage((e as Error).message); }
  }

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!data) return <p className="text-muted">Loading…</p>;
  const { listing: l, mine } = data;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4"><AppIcon name={l.name} url={l.icon_url} /><div><h1 className="text-2xl font-extrabold">{l.name}</h1><p className="text-sm text-muted">{l.developer} · {l.category} · v{l.version}</p></div></div>
      <Button className="w-full" onClick={() => { setOpen(true); api(`listings/${slug}`, { body: { action: "play" } }).catch(() => {}); }}>Open</Button>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" aria-pressed={mine.upvoted} onClick={() => act({ action: "upvote" })}><ArrowBigUp className={`size-5 ${mine.upvoted ? "fill-brand text-brand" : ""}`} />{l.upvotes}</Button>
        <Button variant="secondary" aria-pressed={mine.favorite} onClick={() => act({ action: "favorite" })}><Heart className={`size-5 ${mine.favorite ? "fill-brand text-brand" : ""}`} />{mine.favorite ? "Pinned" : "Pin"}</Button>
      </div>
      {message && <Notice>{message}</Notice>}
      <Card><p className="whitespace-pre-wrap text-sm">{l.description}</p></Card>
      {!!l.screenshots.length && <div className="flex gap-3 overflow-x-auto">{l.screenshots.map((s) => /* eslint-disable-next-line @next/next/no-img-element */ <img key={s} src={s} alt="Screenshot" referrerPolicy="no-referrer" className="h-72 rounded-2xl border border-line" />)}</div>}
      <Card><h2 className="font-extrabold">Permissions</h2><p className="mt-1 text-sm text-muted">{l.permissions.length ? `May ask for: ${l.permissions.join(", ").replace("_", " ")}` : "None requested."}</p></Card>
      {l.kind === "game" && (
        <Card><h2 className="font-extrabold">Leaderboard</h2><p className="text-xs text-muted">Scores are reported by the game and are not used for rewards.</p>
          {!data.scores.length && <p className="mt-2 text-sm text-muted">No scores yet.</p>}
          <ol className="mt-2">{data.scores.map((s, i) => <li key={i} className="flex justify-between text-sm"><span>{i + 1}. {s.name}</span><b>{s.score}</b></li>)}</ol>
        </Card>
      )}
      <Card className="space-y-3">
        <h2 className="font-extrabold">Reviews {l.rating ? `· ${l.rating}/5` : ""}</h2>
        {data.reviews.map((r, i) => <p key={i} className="text-sm"><b>{r.name}</b> · {r.rating}/5<br /><span className="text-muted">{r.body}</span></p>)}
        <Select aria-label="Rating" value={rating} onChange={(e) => setRating(Number(e.target.value))}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</Select>
        <Input aria-label="Review" placeholder="Write a review" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
        <Button variant="secondary" onClick={() => act({ action: "review", rating, body: text }, "Review saved.")}>Post review</Button>
      </Card>
      <details className="rounded-3xl border border-line p-4">
        <summary className="cursor-pointer font-bold">Report this app</summary>
        <div className="mt-3 space-y-2"><Input aria-label="Reason" placeholder="What is wrong?" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="secondary" onClick={() => act({ action: "report", reason }, "Report sent.")}>Send report</Button></div>
      </details>
      {open && <Runtime listing={l} onClose={() => { setOpen(false); reload(); }} />}
    </div>
  );
}
