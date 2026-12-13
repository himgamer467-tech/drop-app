"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, PageTitle, Select, Textarea } from "@/components/ui/field";
import { Runtime } from "@/components/market/runtime";
import { api, useApi, type Me } from "@/lib/api";
import { categories, isSafeAppUrl, permissions, type ListingInput } from "@/lib/listing";

type Row = { id: string; kind: "game" | "mini_app"; slug: string; name: string; live: boolean; status: string; review_note: string | null; data: ListingInput;
  launches: number; players: number; dau: number; returning: number };
type Dash = { profile: { name: string; bio: string; website: string | null } | null; listings: Row[] };

const blank = { kind: "game", name: "", category: "Gaming", description: "", url: "", icon_url: "", version: "1.0.0", screenshots: "", permissions: [] as string[] };

export function DeveloperView() {
  const me = useApi<Me>("me");
  const dash = useApi<Dash>(me.data?.user ? "developer" : null);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string>();
  const [profile, setProfile] = useState({ name: "", bio: "", website: "" });
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(false);

  async function send(body: object, done: string) {
    setMessage("");
    try { await api("developer", { body }); setMessage(done); dash.reload(); return true; } catch (e) { setMessage((e as Error).message); return false; }
  }

  const listing = () => ({ ...form, screenshots: form.screenshots.split("\n").map((s) => s.trim()).filter(Boolean) });
  const set = (k: string) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  if (me.data && !me.data.available) return <Notice>The developer portal needs a database, which is not configured here.</Notice>;
  if (me.data && !me.data.user) return <Notice><Link href="/wallet" className="font-bold text-brand">Sign in with your wallet</Link> to publish.</Notice>;
  if (!dash.data) return <p className="text-muted">{dash.error ?? "Loading…"}</p>;

  return (
    <div className="space-y-4">
      <PageTitle title="Developer portal">Host your game or app on your own HTTPS domain, then submit it for review.</PageTitle>
      {message && <Notice>{message}</Notice>}
      {!dash.data.profile ? (
        <Card className="space-y-3">
          <h2 className="font-extrabold">Create your developer profile</h2>
          <Input placeholder="Studio or developer name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          <Textarea placeholder="Short bio" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
          <Input placeholder="Website (https://, optional)" value={profile.website} onChange={(e) => setProfile({ ...profile, website: e.target.value })} />
          <Button onClick={() => send({ action: "profile", ...profile }, "Profile saved.")}>Register</Button>
        </Card>
      ) : (
        <>
          {dash.data.listings.map((r) => (
            <Card key={r.id} className="space-y-2">
              <div className="flex justify-between gap-2"><h2 className="font-extrabold">{r.name}</h2><span className="text-xs font-bold text-brand">{r.status}{r.live ? " · live" : ""}</span></div>
              {r.review_note && <p className="text-sm text-muted">Reviewer: {r.review_note}</p>}
              <p className="text-xs text-muted">Launches {r.launches} · Players {r.players} · Active today {r.dau} · Returned another day {r.returning}</p>
              <Button variant="secondary" onClick={() => { setEditing(r.id); setForm({ ...blank, ...r.data, icon_url: r.data.icon_url ?? "", screenshots: r.data.screenshots.join("\n") }); }}>Update</Button>
            </Card>
          ))}
          <Card className="space-y-3">
            <h2 className="font-extrabold">{editing ? "Submit an update" : "New submission"}</h2>
            <Select aria-label="Type" value={form.kind} disabled={!!editing} onChange={set("kind")}><option value="game">Game</option><option value="mini_app">Mini app</option></Select>
            <Input placeholder="Title" value={form.name} onChange={set("name")} />
            <Select aria-label="Category" value={form.category} onChange={set("category")}>{categories.map((c) => <option key={c}>{c}</option>)}</Select>
            <Textarea placeholder="Description (at least 20 characters)" value={form.description} onChange={set("description")} />
            <Input placeholder="App URL (https://)" value={form.url} onChange={set("url")} autoCapitalize="none" />
            <Input placeholder="Icon image URL (optional)" value={form.icon_url} onChange={set("icon_url")} autoCapitalize="none" />
            <Textarea placeholder="Screenshot URLs, one per line (max 5)" value={form.screenshots} onChange={set("screenshots")} />
            <Input placeholder="Version" value={form.version} onChange={set("version")} />
            {permissions.map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.permissions.includes(p)}
                onChange={(e) => setForm({ ...form, permissions: e.target.checked ? [...form.permissions, p] : form.permissions.filter((x) => x !== p) })} />Request {p.replace("_", " ")}</label>
            ))}
            <Button variant="secondary" className="w-full" onClick={() => isSafeAppUrl(form.url, window.location.host) ? setPreview(true) : setMessage("Enter a public HTTPS URL on your own domain.")}>Preview</Button>
            <Button className="w-full" onClick={async () => { if (await send({ action: "submit", listingId: editing, listing: listing() }, "Submitted for review.")) { setForm(blank); setEditing(undefined); } }}>Submit for review</Button>
            {editing && <Button variant="secondary" className="w-full" onClick={() => { setEditing(undefined); setForm(blank); }}>Cancel update</Button>}
          </Card>
          <Card><h2 className="font-extrabold">SDK</h2><p className="mt-1 text-sm text-muted">Add the script, then call <code>DropSDK.submitScore(n)</code>, <code>getProfile()</code> or <code>getWalletAddress()</code>.</p>
            <a href="/sdk/drop-sdk.js" className="text-sm font-bold text-brand">View drop-sdk.js</a></Card>
        </>
      )}
      {preview && <Runtime onClose={() => setPreview(false)} listing={{ id: "preview", kind: form.kind as "game", slug: "preview", name: form.name || "Preview", category: form.category, description: "", url: form.url,
        icon_url: null, screenshots: [], version: form.version, permissions: form.permissions, featured: false, developer: "", upvotes: 0, rating: null, recent_plays: 0 }} />}
    </div>
  );
}
