import type { Metadata } from "next";
import { NftView } from "@/components/wallet/area";

export const metadata: Metadata = { title: "NFTs" };

export default function Page() {
  return <NftView />;
}
