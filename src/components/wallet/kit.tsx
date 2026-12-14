"use client";

import dynamic from "next/dynamic";
import { Component } from "react";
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

const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
export const socialConfigured = Boolean(privyAppId);
// Loaded only when configured, so other deployments don't ship the SDK.
const SocialLogin = privyAppId ? dynamic(() => import("./social"), { ssr: false }) : null;

// A wrong App ID makes the SDK throw while rendering; keep the rest of the wallet working.
class Optional extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function KitProvider({ children }: { children: React.ReactNode }) {
  return (
    <DAppKitProvider dAppKit={dAppKit}>
      {children}
      {SocialLogin && <Optional><SocialLogin appId={privyAppId!} client={dAppKit.getClient("testnet")} /></Optional>}
    </DAppKitProvider>
  );
}
