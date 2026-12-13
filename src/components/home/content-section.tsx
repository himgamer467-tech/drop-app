import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { FeaturedItem } from "@/server/content";
import { Card } from "@/components/ui/card";

export function ContentSection({ title, href, empty, items }: { title: string; href: string; empty: string; items: FeaturedItem[] }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold">{title}</h2>
        <Link href={href} className="flex items-center text-sm font-bold text-brand">View<ChevronRight className="size-4" /></Link>
      </div>
      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-5 text-sm text-muted">{empty}</p>
      ) : (
        <div className="flex snap-x gap-3 overflow-x-auto">
          {items.map((item) => (
            <Link key={item.id} href={item.href} className="w-64 shrink-0 snap-start">
              <Card><h3 className="font-bold">{item.title}</h3><p className="text-sm text-muted">{item.subtitle}</p></Card>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
