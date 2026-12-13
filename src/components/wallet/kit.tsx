"use client";

import { createDAppKit, DAppKitProvider } from "@mysten/dapp-kit-react";
import { isEnokiWallet, registerEnokiWallets } from "@mysten/enoki";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { SUI_GRPC_URL } from "@/lib/sui";

export const dAppKit = createDAppKit({
  networks: ["testnet"],
  createClient: (network) => new SuiGrpcClient({ network, baseUrl: SUI_GRPC_URL }),
});

declare module "@mysten/dapp-kit-react" {
  interface Register {
    dAppKit: typeof dAppKit;
  }
}

const apiKey = process.env.NEXT_PUBLIC_ENOKI_API_KEY;
const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
export const googleConfigured = Boolean(apiKey && clientId);

// This module is only loaded in the browser (see WalletArea).
if (apiKey && clientId) {
  registerEnokiWallets({
    apiKey,
    providers: { google: { clientId, redirectUrl: `${window.location.origin}/wallet` } },
    client: dAppKit.getClient("testnet"),
    network: "testnet",
  });
}

export { isEnokiWallet };

export default function KitProvider({ children }: { children: React.ReactNode }) {
  return <DAppKitProvider dAppKit={dAppKit}>{children}</DAppKitProvider>;
}
