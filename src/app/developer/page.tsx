import type { Metadata } from "next";
import { DeveloperView } from "@/components/developer-view";

export const metadata: Metadata = { title: "Developer portal" };

export default function Page() {
  return <DeveloperView />;
}
