import type { Metadata } from "next";
import { MissionsView } from "@/components/missions-view";

export const metadata: Metadata = { title: "Missions" };

export default function Page() {
  return <MissionsView />;
}
