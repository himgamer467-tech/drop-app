import type { Metadata } from "next";
import { WalletView } from "@/components/wallet/area";

export const metadata: Metadata = { title: "Wallet" };

export default function Page() {
  return <WalletView />;
}
