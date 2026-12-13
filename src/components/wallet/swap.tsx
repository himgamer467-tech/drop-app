"use client";

import { useEffect, useState } from "react";
import { useCurrentAccount, useDAppKit } from "@mysten/dapp-kit-react";
import { deepbook, testnetCoins, testnetPools } from "@mysten/deepbook-v3";
import { Transaction } from "@mysten/sui/transactions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, PageTitle, Select } from "@/components/ui/field";
import { formatAmount, parseAmount } from "@/lib/amounts";
import { explorerTx } from "@/lib/sui";
import { ConnectPanel } from "./connect";
import KitProvider, { dAppKit } from "./kit";
import { useSui } from "./use-sui";

// Pool and coin definitions come from the official DeepBook V3 SDK.
const POOLS = ["SUI_DBUSDC", "DEEP_SUI"] as const;
const coins = testnetCoins as Record<string, { type: string; scalar: number }>;
const pairs = POOLS.flatMap((key) => {
  const p = testnetPools[key];
  return [{ key, from: p.baseCoin, to: p.quoteCoin, base: true }, { key, from: p.quoteCoin, to: p.baseCoin, base: false }];
});

type Quote = { tx: Transaction; out: number; minOut: number; deep: number; impact: number; gas: bigint };

function Swap() {
  const account = useCurrentAccount();
  const kit = useDAppKit();
  const [pair, setPair] = useState(0);
  const [amount, setAmount] = useState("");
  const [slippage, setSlippage] = useState("1");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [digest, setDigest] = useState("");
  const { key, from, to, base } = pairs[pair];
  const decimals = Math.log10(coins[from].scalar);
  const balance = useSui(account ? `${account.address}|${from}` : undefined, async () =>
    (await dAppKit.getClient().getBalance({ owner: account!.address, coinType: coins[from].type })).balance.balance);

  useEffect(() => setQuote(null), [pair, amount, slippage, account?.address]);

  async function getQuote(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setDigest("");
    const units = parseAmount(amount, decimals);
    const slip = Number(slippage);
    if (!units) return setError("Enter an amount above zero.");
    if (balance.data !== undefined && units > BigInt(balance.data)) return setError(`Not enough ${from}.`);
    if (!(slip > 0 && slip <= 5)) return setError("Slippage must be above 0 and at most 5%.");
    setBusy(true);
    try {
      const value = Number(amount);
      const db = dAppKit.getClient().$extend(deepbook({ address: account!.address })).deepbook;
      const [q, mid] = await Promise.all([db.getQuantityOut(key, base ? value : 0, base ? 0 : value), db.midPrice(key)]);
      const out = base ? q.quoteOut : q.baseOut;
      if (!(out > 0)) throw new Error("No output. The amount may be below the pool minimum, or the pool lacks liquidity.");
      const minOut = out * (1 - slip / 100);
      const tx = new Transaction();
      tx.setSender(account!.address);
      const swap = base ? db.deepBook.swapExactBaseForQuote : db.deepBook.swapExactQuoteForBase;
      const [a, b, c] = swap({ poolKey: key, amount: value, deepAmount: q.deepRequired, minOut })(tx);
      tx.transferObjects([a, b, c], account!.address);
      const sim = await dAppKit.getClient().simulateTransaction({ transaction: tx, include: { effects: true } });
      const result = sim.$kind === "Transaction" ? sim.Transaction : sim.FailedTransaction;
      if (!result.status.success) throw new Error(result.status.error?.message ?? "This swap would fail.");
      const g = result.effects!.gasUsed;
      const atMid = base ? value * mid : value / mid;
      setQuote({ tx, out, minOut, deep: q.deepRequired, impact: (1 - out / atMid) * 100, gas: BigInt(g.computationCost) + BigInt(g.storageCost) - BigInt(g.storageRebate) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not get a quote.");
    }
    setBusy(false);
  }

  async function confirm() {
    setBusy(true); setError("");
    try {
      const result = await kit.signAndExecuteTransaction({ transaction: quote!.tx });
      if (result.FailedTransaction) throw new Error(result.FailedTransaction.status.error?.message ?? "Swap failed.");
      await dAppKit.getClient().waitForTransaction({ digest: result.Transaction.digest });
      setDigest(result.Transaction.digest);
      setQuote(null);
      balance.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap was not completed.");
    }
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <PageTitle title="Swap">Sui Testnet, through DeepBook V3.</PageTitle>
      {!account && <ConnectPanel />}
      {account && (
        <Card className="space-y-3">
          <form onSubmit={getQuote} className="space-y-3">
            <Select aria-label="Pair" value={pair} onChange={(e) => setPair(Number(e.target.value))}>
              {pairs.map((p, i) => <option key={i} value={i}>{p.from} to {p.to}</option>)}
            </Select>
            <Input aria-label="Amount" placeholder={`Amount of ${from}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <p className="text-xs text-muted">Balance: {balance.data === undefined ? "—" : formatAmount(balance.data, decimals)} {from}</p>
            <label className="block text-sm">Max slippage %<Input inputMode="decimal" value={slippage} onChange={(e) => setSlippage(e.target.value)} /></label>
            {!quote && <Button className="w-full" disabled={busy}>Get quote</Button>}
          </form>
          {quote && (
            <div className="space-y-1 rounded-2xl bg-surface-2 p-4 text-sm">
              <p>Estimated output: <b>{quote.out} {to}</b></p>
              <p>Minimum received: {quote.minOut.toFixed(6)} {to}</p>
              <p>Difference from mid price (with fees): {quote.impact.toFixed(2)}%</p>
              <p>Route: DeepBook {key.replace("_", "/")} (direct)</p>
              <p>DEEP fee: {quote.deep}</p>
              <p>Network fee (estimate): {formatAmount(quote.gas, 9)} SUI</p>
              <Button className="mt-2 w-full" disabled={busy} onClick={confirm}>Confirm in wallet</Button>
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          {digest && <Notice>Swap complete. <a className="font-bold text-brand" href={explorerTx(digest)} target="_blank" rel="noreferrer">View transaction</a></Notice>}
        </Card>
      )}
    </div>
  );
}

export default function SwapPage() {
  return <KitProvider><Swap /></KitProvider>;
}
