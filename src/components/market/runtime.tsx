"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, type Me } from "@/lib/api";
import type { Listing } from "@/server/services/listings";

type Ask = { id: string; method: "getProfile" | "getWalletAddress" };
const needs = { getProfile: "identity", getWalletAddress: "wallet_address" } as const;

/** Runs an app in a sandboxed frame and answers a small, fixed set of messages. */
export function Runtime({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const granted = useRef(new Set<string>());
  const [ask, setAsk] = useState<Ask | null>(null);
  const [note, setNote] = useState("");
  const builtin = listing.url.startsWith("/play/");
  // A built-in game has no same-origin rights, so its origin is "null".
  const origin = builtin ? "null" : new URL(listing.url).origin;

  function reply(id: string, result: unknown, error?: string) {
    frame.current?.contentWindow?.postMessage({ source: "drop-host", id, result, error }, builtin ? "*" : origin);
  }

  async function answer(a: Ask) {
    const { user } = await api<Me>("me");
    if (!user) return reply(a.id, null, "Player is not signed in.");
    reply(a.id, a.method === "getProfile" ? { id: user.userId, name: user.name } : { address: user.address });
  }

  useEffect(() => {
    async function onMessage(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow || event.origin !== origin) return;
      const m = event.data;
      if (m?.source !== "drop-sdk" || typeof m.id !== "string") return;
      if (m.method === "submitScore" && listing.kind === "game" && Number.isSafeInteger(m.params?.score)) {
        try {
          await api(`listings/${listing.slug}`, { body: { action: "score", score: m.params.score } });
          reply(m.id, { saved: true }); setNote(`Score ${m.params.score} submitted`);
        } catch (e) { reply(m.id, null, (e as Error).message); setNote("Sign in to save scores"); }
      } else if (m.method === "getProfile" || m.method === "getWalletAddress") {
        const method = m.method as Ask["method"];
        if (!listing.permissions.includes(needs[method])) return reply(m.id, null, "Permission not approved for this app.");
        if (granted.current.has(method)) return answer({ id: m.id, method });
        setAsk({ id: m.id, method });
      } else {
        reply(m.id, null, "Unsupported method.");
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-label={listing.name}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <div><p className="font-extrabold">{listing.name}</p><p className="text-xs text-muted">{note || (builtin ? "Built in" : new URL(listing.url).host)}</p></div>
        <button type="button" aria-label="Close" onClick={onClose} className="grid size-10 place-items-center rounded-full border border-line"><X className="size-5" /></button>
      </div>
      <iframe ref={frame} src={listing.url} title={listing.name} className="w-full flex-1 border-0" referrerPolicy="no-referrer"
        sandbox={builtin ? "allow-scripts" : "allow-scripts allow-same-origin allow-forms"} allow="" />
      {ask && (
        <div className="absolute inset-x-0 bottom-0 space-y-3 rounded-t-3xl border-t border-line bg-surface p-5">
          <p className="font-bold">{listing.name} wants your {ask.method === "getProfile" ? "player name and ID" : "wallet address"}.</p>
          <p className="text-sm text-muted">It cannot sign or send anything.</p>
          <Button className="w-full" onClick={() => { granted.current.add(ask.method); answer(ask); setAsk(null); }}>Allow</Button>
          <Button className="w-full" variant="secondary" onClick={() => { reply(ask.id, null, "Denied by user."); setAsk(null); }}>Deny</Button>
        </div>
      )}
    </div>
  );
}
