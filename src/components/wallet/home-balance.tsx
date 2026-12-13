"use client";

import Link from "next/link";
import { useCurrentAccount } from "@mysten/dapp-kit-react";
import { ArrowDownLeft, ArrowUpRight, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAmount } from "@/lib/amounts";
import { SUI_TYPE } from "@/lib/sui";
import KitProvider, { dAppKit } from "./kit";
import { useSui } from "./use-sui";

const actions = [
  { href: "/wallet", label: "Send", icon: ArrowUpRight },
  { href: "/wallet#receive", label: "Receive", icon: ArrowDownLeft },
  { href: "/swap", label: "Swap", icon: Repeat },
];

function Balance() {
  const account = useCurrentAccount();
  const { data, error } = useSui(account?.address, async (owner) => (await dAppKit.getClient().getBalance({ owner, coinType: SUI_TYPE })).balance.balance);

  return (
    <section className="drop-gradient rounded-[28px] p-5 text-white">
      <p className="text-sm font-semibold text-white/80">SUI balance · Testnet</p>
      <p className="mt-1 text-4xl font-extrabold tracking-tight">{data ? `${formatAmount(data, 9)} SUI` : "—"}</p>
      <p className="mt-1 text-sm text-white/80">
        {!account ? "No wallet connected. You can explore without one." : error ? "Could not reach Sui Testnet." : "Testnet tokens have no cash value."}
      </p>
      <Button asChild variant="onBrand" className="mt-4 h-10"><Link href="/wallet">{account ? "Open wallet" : "Connect wallet"}</Link></Button>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {actions.map(({ href, label, icon: Icon }) => (
          <Link key={label} href={href} className="flex flex-col items-center gap-1 rounded-2xl bg-white/15 py-3 text-xs font-bold"><Icon className="size-5" />{label}</Link>
        ))}
      </div>
    </section>
  );
}

export default function HomeBalance() {
  return <KitProvider><Balance /></KitProvider>;
}
