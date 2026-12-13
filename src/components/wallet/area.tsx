"use client";

import dynamic from "next/dynamic";

const loading = () => <div className="h-32 animate-pulse rounded-3xl bg-surface-2" />;

// Wallet code needs the browser, so none of it renders on the server.
export const WalletView = dynamic(() => import("./view"), { ssr: false, loading });
export const HomeBalance = dynamic(() => import("./home-balance"), { ssr: false, loading });
export const NftView = dynamic(() => import("./nfts"), { ssr: false, loading });
export const SwapView = dynamic(() => import("./swap"), { ssr: false, loading });
