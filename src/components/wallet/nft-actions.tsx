"use client";

import { useState } from "react";
import { useDAppKit } from "@mysten/dapp-kit-react";
import { Transaction } from "@mysten/sui/transactions";
import { isValidSuiAddress } from "@mysten/sui/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice } from "@/components/ui/field";
import { explorerTx } from "@/lib/sui";

const packageId = process.env.NEXT_PUBLIC_PACKAGE_ID;

/** Signs with the user's wallet, which shows its own approval screen. */
function useSign(onDone: () => void) {
  const kit = useDAppKit();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [digest, setDigest] = useState("");
  async function sign(build: (tx: Transaction) => void) {
    setBusy(true); setError(""); setDigest("");
    try {
      const tx = new Transaction();
      build(tx);
      const result = await kit.signAndExecuteTransaction({ transaction: tx });
      if (result.FailedTransaction) throw new Error(result.FailedTransaction.status.error?.message ?? "Transaction failed.");
      await kit.getClient().waitForTransaction({ digest: result.Transaction.digest });
      setDigest(result.Transaction.digest);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction was not completed.");
    }
    setBusy(false);
  }
  const status = (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      {digest && <Notice><a className="font-bold text-brand" href={explorerTx(digest)} target="_blank" rel="noreferrer">Done. View transaction</a></Notice>}
    </>
  );
  return { sign, busy, status };
}

export function SouvenirMint({ onDone }: { onDone: () => void }) {
  const { sign, busy, status } = useSign(onDone);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  if (!packageId) return <Notice>Minting opens after the Drop App contract is published on Testnet.</Notice>;
  return (
    <Card className="space-y-2">
      <h2 className="font-extrabold">Mint a souvenir</h2>
      <p className="text-xs text-muted">Unofficial collectible, minted to your own wallet. You pay the Testnet gas.</p>
      <Input aria-label="Name" placeholder="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <Input aria-label="Image URL" placeholder="Image URL (https://)" value={image} onChange={(e) => setImage(e.target.value)} />
      <Button className="w-full" disabled={busy || !name.trim() || !image.startsWith("https://")}
        onClick={() => sign((tx) => tx.moveCall({ target: `${packageId}::collectibles::mint_souvenir`, arguments: [tx.pure.string(name.trim()), tx.pure.string(image)] }))}>
        Mint
      </Button>
      {status}
    </Card>
  );
}

export function NftSend({ id, onDone }: { id: string; onDone: () => void }) {
  const { sign, busy, status } = useSign(onDone);
  const [to, setTo] = useState("");
  const valid = to.startsWith("0x") && to.length === 66 && isValidSuiAddress(to);
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-bold">Transfer</summary>
      <div className="mt-2 space-y-2">
        <Input aria-label="Recipient" placeholder="0x… (full address)" value={to} onChange={(e) => setTo(e.target.value.trim())} autoCapitalize="none" />
        <Button className="w-full" variant="secondary" disabled={busy || !valid} onClick={() => sign((tx) => tx.transferObjects([tx.object(id)], to))}>Send NFT</Button>
        {status}
      </div>
    </details>
  );
}
