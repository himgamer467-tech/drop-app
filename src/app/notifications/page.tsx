import type { Metadata } from "next";
import { MyAlerts } from "@/components/my-alerts";
import { ContentSection } from "@/components/home/content-section";
import { PageTitle } from "@/components/ui/field";
import { getHomeContent } from "@/server/content";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const content = await getHomeContent();
  return (
    <div className="space-y-4">
      <PageTitle title="Notifications">Your rewards, review results and team announcements.</PageTitle>
      <MyAlerts />
      <ContentSection title="Announcements" href="/missions" empty="Nothing yet." items={content.announcements} />
      <ContentSection title="Campaigns" href="/missions" empty="No campaigns are live." items={content.campaigns} />
    </div>
  );
}
