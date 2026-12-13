import Link from "next/link";
import { HomeBalance } from "@/components/wallet/area";
import { HomeRewards } from "@/components/home/rewards";
import { ContentSection } from "@/components/home/content-section";
import { GmBanner } from "@/components/home/gm-banner";
import { secondaryNav } from "@/config/navigation";
import { getHomeContent } from "@/server/content";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const content = await getHomeContent();

  return (
    <div className="rise space-y-6">
      <h1 className="sr-only">Drop App Home</h1>
      <p className="text-sm font-bold text-muted">Everything Web3. One Drop.</p>
      <div className="!mt-3"><HomeBalance /></div>

      <nav aria-label="Explore">
        <ul className="grid grid-cols-3 gap-3">
          {secondaryNav.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface py-4 text-xs font-bold">
                <Icon className="size-6 text-brand" />{label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <GmBanner />
      <HomeRewards />

      <ContentSection title="Featured campaigns" href="/missions" empty="No campaigns are live yet." items={content.campaigns} />
      <ContentSection title="Featured mini apps" href="/mini-apps" empty="No mini apps have been published yet." items={content.miniApps} />
      <ContentSection title="Trending games" href="/games" empty="Trending appears once games are published and played." items={content.games} />
      <ContentSection title="Monthly missions" href="/missions" empty="No missions this month yet." items={content.missions} />
      <ContentSection title="Reward announcements" href="/notifications" empty="No announcements." items={content.announcements} />
    </div>
  );
}
