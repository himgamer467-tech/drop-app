"use client";

import { useState } from "react";
import { useCurrentAccount, useDAppKit, useWallets } from "@mysten/dapp-kit-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/field";
import { api, useApi, type Me } from "@/lib/api";
import { isEnokiWallet, socialConfigured } from "./kit";
import { chooseSocialMethod, SOCIAL_METHODS, SOCIAL_WALLET_NAME } from "./social-choice";

export function ConnectPanel() {
  const account = useCurrentAccount();
  const kit = useDAppKit();
  const allWallets = useWallets();
  // The social wallet gets its own buttons; Enoki already provides Google when configured.
  const social = allWallets.find((w) => w.name === SOCIAL_WALLET_NAME);
  const wallets = allWallets.filter((w) => w !== social);
  const socialMethods = SOCIAL_METHODS.filter((m) => !(m.id === "google" && allWallets.some(isEnokiWallet)));
  const { data: me, reload } = useApi<Me>("me");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const user = me?.user;
  const signedInHere = account && user?.wallets.includes(account.address);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    setBusy(false);
  }

  const signIn = (link: boolean) => run(async () => {
    const { nonce, message } = await api<{ nonce: string; message: string }>("auth/nonce", { body: { address: account!.address } });
    const { signature } = await kit.signPersonalMessage({ message: new TextEncoder().encode(message) });
    let referralCode: string | undefined;
    try { referralCode = localStorage.getItem("drop-ref") ?? undefined; } catch {}
    await api("auth/verify", { body: { nonce, signature, link, referralCode } });
    reload();
    window.dispatchEvent(new Event("drop-session"));
  });

  return (
    <Card className="space-y-3">
      {!account ? (
        <>
          <h2 className="font-extrabold">Log in to get your wallet</h2>
          {socialMethods.map((m) => (
            <Button key={m.id} className="w-full" disabled={busy || !social}
              onClick={() => run(() => { chooseSocialMethod(m.id); return kit.connectWallet({ wallet: social! }); })}>
              {m.label}
            </Button>
          ))}
          {!socialConfigured && <Notice>Google, email and X login are not switched on yet: the app owner still has to add a Privy App ID. Use a wallet below for now.</Notice>}
          <p className="pt-1 text-xs font-bold text-muted">Or use a wallet</p>
          {wallets.map((w) => (
            <Button key={w.name} className="w-full" variant="secondary" disabled={busy} onClick={() => run(() => kit.connectWallet({ wallet: w }))}>
              {isEnokiWallet(w) ? "Continue with Google" : w.name === "Slush" ? "Slush wallet (Google or Apple login)" : w.name}
            </Button>
          ))}
          {wallets.some((w) => w.name === "Slush") && <p className="text-xs text-muted">No wallet yet? Choose Slush and sign in with Google or Apple. Slush creates and manages the wallet.</p>}
          {!wallets.length && <Notice>No Sui wallet found. Open this site inside a Sui wallet&apos;s browser, or install a wallet extension.</Notice>}
        </>
      ) : (
        <>
          <p className="text-xs font-bold text-muted">Connected on Sui Testnet</p>
          <p className="break-all font-mono text-sm">{account.address}</p>
          {me && !me.available && <Notice>Accounts and rewards need a database, which is not configured here. Wallet features still work.</Notice>}
          {me?.available && !signedInHere && (
            <>
              <Button className="w-full" disabled={busy} onClick={() => signIn(false)}>Sign in with this wallet</Button>
              {user && <Button className="w-full" variant="secondary" disabled={busy} onClick={() => signIn(true)}>Link to my current account</Button>}
              <p className="text-xs text-muted">You sign a message to prove ownership. No transaction or fee.</p>
            </>
          )}
          {signedInHere && <p className="text-sm font-bold text-brand">Signed in</p>}
          <Button className="w-full" variant="secondary" disabled={busy}
            onClick={() => run(async () => { await api("me", { method: "DELETE" }).catch(() => {}); await kit.disconnectWallet(); reload(); })}>
            Disconnect and sign out
          </Button>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </Card>
  );
}
