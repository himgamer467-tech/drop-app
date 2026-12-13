"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, PageTitle } from "@/components/ui/field";
import { api, useApi, type Me } from "@/lib/api";

export function ProfileView() {
  const me = useApi<Me>("me");
  const user = me.data?.user;
  const gm = useApi<{ streak: number; totals: { GM: number; STAR: number }; days: string[] }>(user ? "gm" : null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const badges = gm.data ? [["First GM", gm.data.totals.GM > 0], ["7-day streak", gm.data.streak >= 7], ["30-day streak", gm.data.streak >= 30], ["100 GM", gm.data.totals.GM >= 100]] as const : [];

  return (
    <div className="space-y-4">
      <PageTitle title="Profile">{user ? (user.name ?? "Unnamed player") : "Browsing as a guest."}</PageTitle>
      {!user && <Button asChild className="w-full"><Link href="/wallet">Connect and sign in</Link></Button>}
      {user && (
        <>
          <Card className="space-y-3">
            <Input aria-label="Display name" placeholder="Display name" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
            <Button variant="secondary" onClick={async () => { try { await api("me", { method: "PATCH", body: { name } }); setMessage("Saved."); me.reload(); } catch (e) { setMessage((e as Error).message); } }}>Save name</Button>
            {message && <Notice>{message}</Notice>}
          </Card>
          <Card><h2 className="font-extrabold">Linked wallets</h2>{user.wallets.map((w) => <p key={w} className="mt-2 break-all font-mono text-xs">{w}</p>)}
            <p className="mt-2 text-xs text-muted">To link another, connect it on the Wallet page and sign.</p></Card>
          <Card><h2 className="font-extrabold">Achievements</h2><ul className="mt-2 space-y-1 text-sm">{badges.map(([label, done]) => <li key={label} className={done ? "font-bold" : "text-muted"}>{done ? "✓" : "○"} {label}</li>)}</ul></Card>
          <Button variant="secondary" className="w-full" onClick={async () => { await api("me", { method: "DELETE" }); location.reload(); }}>Sign out</Button>
        </>
      )}
      <Button asChild variant="secondary" className="w-full"><Link href="/developer">Developer portal</Link></Button>
      {user?.isAdmin && <Button asChild variant="secondary" className="w-full"><Link href="/admin">Admin</Link></Button>}
    </div>
  );
}
