import type { Metadata } from "next";
import { MarketView } from "@/components/market/market-view";

export const metadata: Metadata = { title: "Mini Apps" };

export default function Page() {
  return <MarketView kind="mini_app" />;
}
