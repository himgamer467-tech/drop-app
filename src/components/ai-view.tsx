"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice, PageTitle, Textarea } from "@/components/ui/field";
import { api, useApi, type Me } from "@/lib/api";
import type { Message } from "@/server/services/ai";

const ideas = {
  assistant: ["Explain how Sui transactions work", "What are the main DeFi risks?", "How do GM and STAR Points work here?"],
  developer: ["Make a basic HTML5 game that uses DropSDK", "Explain a common Sui Move ownership error", "Help me write my game listing"],
};

export function AiView() {
  const me = useApi<Me>("me");
  const status = useApi<{ configured: boolean }>("ai");
  const [mode, setMode] = useState<"assistant" | "developer">("assistant");
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = status.data?.configured && me.data?.user;

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const next: Message[] = [...messages, { role: "user", content: text.trim() }];
    setBusy(true); setError("");
    try {
      const { reply } = await api<{ reply: string }>("ai", { body: { mode, messages: next.slice(-11).map((m) => ({ ...m, content: m.content.slice(0, 4000) })) } });
      setMessages([...next, { role: "assistant", content: reply }]);
      setText("");
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <PageTitle title="AI Assistant">It can explain and draft. It cannot sign or spend.</PageTitle>
      <div className="flex gap-2">{(["assistant", "developer"] as const).map((m) => <Button key={m} variant={mode === m ? "primary" : "secondary"} className="h-9 capitalize" onClick={() => { setMode(m); setMessages([]); }}>{m}</Button>)}</div>
      {status.data && !status.data.configured && <Notice>AI is not configured on this deployment. The owner needs to set AI_PROVIDER, AI_API_KEY and AI_MODEL.</Notice>}
      {status.data?.configured && me.data && !me.data.user && <Notice><Link href="/wallet" className="font-bold text-brand">Sign in</Link> to use the assistant.</Notice>}
      {messages.map((m, i) => <Card key={i} className={m.role === "user" ? "ml-8 bg-surface-2" : "mr-4"}><p className="whitespace-pre-wrap break-words text-sm">{m.content}</p></Card>)}
      {!messages.length && <div className="space-y-2">{ideas[mode].map((i) => <button key={i} type="button" onClick={() => setText(i)} className="block w-full rounded-2xl border border-line p-3 text-left text-sm">{i}</button>)}</div>}
      {error && <Notice tone="error">{error}</Notice>}
      <form onSubmit={ask} className="space-y-2">
        <Textarea aria-label="Message" placeholder="Ask something. Paste a transaction or error to have it explained. Never paste keys." maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
        <Button className="w-full" disabled={!ready || busy}>{busy ? "Thinking…" : "Send"}</Button>
      </form>
    </div>
  );
}
