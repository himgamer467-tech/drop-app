"use client";

import { useCurrentAccount } from "@mysten/dapp-kit-react";
import { NftSend, SouvenirMint } from "./nft-actions";
import { Card } from "@/components/ui/card";
import { Notice, PageTitle } from "@/components/ui/field";
import { ConnectPanel } from "./connect";
import KitProvider, { dAppKit } from "./kit";
import { useSui } from "./use-sui";

function imageUrl(value: unknown) {
  if (typeof value !== "string") return null;
  if (value.startsWith("ipfs://")) return `https://ipfs.io/ipfs/${value.slice(7)}`;
  return value.startsWith("https://") ? value : null;
}

async function loadNfts(owner: string) {
  const { objects, hasNextPage } = await dAppKit.getClient().listOwnedObjects({ owner, limit: 50, include: { display: true } });
  const items = objects.flatMap((o) => {
    const d = o.display?.output as Record<string, unknown> | undefined;
    return d?.name ? [{ id: o.objectId, type: o.type, name: String(d.name), description: String(d.description ?? ""), image: imageUrl(d.image_url) }] : [];
  });
  return { items, hasNextPage };
}

function Nfts() {
  const account = useCurrentAccount();
  const { data, error, reload } = useSui(account?.address, loadNfts);
  return (
    <div className="space-y-4">
      <PageTitle title="NFTs">Collectibles owned by your Testnet wallet.</PageTitle>
      {!account && <ConnectPanel />}
      {error && <Notice tone="error">Could not load NFTs: {error}</Notice>}
      {account && data?.items.length === 0 && <Notice>No NFTs with display metadata found.</Notice>}
      {account && <SouvenirMint onDone={reload} />}
      <div className="grid grid-cols-2 gap-3">
        {data?.items.map((n) => (
          <Card key={n.id} className="p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {n.image && <img src={n.image} alt="" referrerPolicy="no-referrer" className="aspect-square w-full rounded-2xl object-cover" />}
            <h2 className="mt-2 truncate font-bold">{n.name}</h2>
            <p className="line-clamp-2 text-xs text-muted">{n.description}</p>
            <a className="text-xs font-bold text-brand" href={`https://suiscan.xyz/testnet/object/${n.id}`} target="_blank" rel="noreferrer">Details</a>
            <NftSend id={n.id} onDone={reload} />
          </Card>
        ))}
      </div>
      {data?.hasNextPage && <p className="text-xs text-muted">Only the first 50 objects are checked.</p>}
    </div>
  );
}

export default function NftPage() {
  return <KitProvider><Nfts /></KitProvider>;
}
