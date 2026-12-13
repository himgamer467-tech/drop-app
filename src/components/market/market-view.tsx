"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowBigUp, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, PageTitle, Select } from "@/components/ui/field";
import { useApi } from "@/lib/api";
import { categories } from "@/lib/listing";
import type { Listing } from "@/server/services/listings";

export function AppIcon({ name, url }: { name: string; url: string | null }) {
  return url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={url} alt="" referrerPolicy="no-referrer" className="size-14 shrink-0 rounded-2xl object-cover" />
    : <span className="drop-gradient grid size-14 shrink-0 place-items-center rounded-2xl text-xl font-extrabold text-white">{name[0]}</span>;
}

const tabs = [["all", "All"], ["trending", "Trending"], ["new", "New"], ["featured", "Featured"], ["favorites", "Favourites"], ["recent", "Recent"]];

export function MarketView({ kind }: { kind: "game" | "mini_app" }) {
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const base = kind === "game" ? "/games" : "/mini-apps";

  useEffect(() => { const id = setTimeout(() => setSearch(q), 300); return () => clearTimeout(id); }, [q]);

  const params = new URLSearchParams({ kind, q: search, category, sort: tab === "all" ? "upvotes" : tab });
  if (tab === "favorites" || tab === "recent") params.set("mine", tab);
  const { data, error } = useApi<Listing[]>(`listings?${params}`);
  const featured = tab === "all" && !search && !category ? data?.filter((l) => l.featured) : [];

  return (
    <div className="space-y-4">
      <PageTitle title={kind === "game" ? "Games" : "Mini Apps"}>{kind === "game" ? "Play in your browser. No wallet needed." : "Apps from independent developers, reviewed before listing."}</PageTitle>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map(([id, label]) => <Button key={id} className="h-9 shrink-0" variant={tab === id ? "primary" : "secondary"} onClick={() => setTab(id)}>{label}</Button>)}
        <Button asChild className="h-9 shrink-0" variant="secondary"><Link href="/missions">Missions</Link></Button>
      </div>
      <Input aria-label="Search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {categories.map((c) => <option key={c}>{c}</option>)}
      </Select>
      {!!featured?.length && (
        <div className="flex snap-x gap-3 overflow-x-auto">
          {featured.map((l) => (
            <Link key={l.id} href={`${base}/${l.slug}`} className="drop-gradient w-72 shrink-0 snap-start rounded-3xl p-5 text-white">
              <p className="text-xs font-bold text-white/80">Featured</p><h2 className="text-xl font-extrabold">{l.name}</h2><p className="line-clamp-2 text-sm text-white/80">{l.description}</p>
            </Link>
          ))}
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {data?.length === 0 && <Notice>{tab === "favorites" || tab === "recent" ? "Nothing here yet. Sign in to keep favourites and recents." : "Nothing published yet."}</Notice>}
      {data?.map((l) => (
        <Link key={l.id} href={`${base}/${l.slug}`} className="block">
          <Card className="flex items-center gap-3 p-4">
            <AppIcon name={l.name} url={l.icon_url} />
            <div className="min-w-0 flex-1"><h2 className="truncate font-extrabold">{l.name}</h2><p className="truncate text-sm text-muted">{l.category} · {l.developer}</p></div>
            <div className="text-right text-xs font-bold text-muted">
              <p className="flex items-center justify-end gap-1"><ArrowBigUp className="size-4" />{l.upvotes}</p>
              {l.rating && <p className="flex items-center justify-end gap-1"><Star className="size-3.5" />{l.rating}</p>}
            </div>
          </Card>
        </Link>
      ))}
      <Button asChild variant="secondary" className="w-full"><Link href="/developer">Publish yours</Link></Button>
    </div>
  );
}
