import type { Metadata } from "next";
import { AiView } from "@/components/ai-view";

export const metadata: Metadata = { title: "AI Assistant" };

export default function Page() {
  return <AiView />;
}
