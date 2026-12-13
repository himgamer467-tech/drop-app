"use client";

import { useEffect, useState } from "react";
import { useCurrentAccount, useDAppKit } from "@mysten/dapp-kit-react";
import { coinWithBalance, Transaction } from "@mysten/sui/transactions";
import { isValidSuiAddress, normalizeSuiAddress } from "@mysten/sui/utils";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Notice, PageTitle, Select } from "@/components/ui/field";
import { formatAmount, parseAmount } from "@/lib/amounts";
import { coinLabel, isNativeSui } from "@/lib/coins";
import { explorerTx, SUI_TYPE } from "@/lib/sui";
import { ConnectPanel } from "./connect";
import KitProvider, { dAppKit } from "./kit";
import { useSui } from "./use-sui";

type Token = { coinType: string; balance: string; symbol: string; decimals: number };

async function loadTokens(owner: string): Promise<Token[]> {
  const client = dAppKit.getClient();
  const { balances } = await client.listBalances({ owner });
  return Promise.all(balances.map(async (b) => {
    const { coinMetadata } = await client.getCoinMetadata({ coinType: b.coinType });
    // Without metadata the decimals are unknown, so raw units are shown.
    return { coinType: b.coinType, balance: b.balance, symbol: coinMetadata?.symbol ?? b.coinType.split("::").pop()!, decimals: coinMetadata?.decimals ?? 0 };
  }));
}

async function loadHistory(owner: string) {
  const { transactions } = await dAppKit.getClient().listTransactions({
    filter: { affectedAddress: owner }, order: "descending", limit: 15, include: { balanceChanges: true },
  });
  return transactions.map((r) => (r.$kind === "Transaction" ? r.Transaction : r.FailedTransaction));
}

type Draft = { tx: Transaction; to: string; amount: string; symbol: string; gas: bigint };

function Send({ tokens, address, onSent }: { tokens: Token[]; address: string; onSent: () => void }) {
  const kit = useDAppKit();
  const [coinType, setCoinType] = useState(SUI_TYPE);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [digest, setDigest] = useState("");
  const token = tokens.find((t) => (coinType === SUI_TYPE ? isNativeSui(t.coinType) : t.coinType === coinType));

  useEffect(() => setDraft(null), [coinType, to, amount, address]);

  async function preview(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setDigest("");
    const recipient = to.trim();
    const units = token && parseAmount(amount, token.decimals);
    if (!recipient.startsWith("0x") || !isValidSuiAddress(normalizeSuiAddress(recipient))) return setError("Enter a valid Sui address.");
    if (!token || !units) return setError("Enter an amount greater than zero.");
    if (units > BigInt(token.balance)) return setError("Not enough balance.");
    setBusy(true);
    try {
      const tx = new Transaction();
      tx.setSender(address);
      tx.transferObjects([coinWithBalance({ balance: units, type: token.coinType })], normalizeSuiAddress(recipient));
      const sim = await dAppKit.getClient().simulateTransaction({ transaction: tx, include: { effects: true } });
      const result = sim.$kind === "Transaction" ? sim.Transaction : sim.FailedTransaction;
      if (!result.status.success) throw new Error(result.status.error?.message ?? "This transaction would fail.");
      const g = result.effects!.gasUsed;
      setDraft({ tx, to: normalizeSuiAddress(recipient), amount, symbol: coinLabel(token.coinType, token.symbol), gas: BigInt(g.computationCost) + BigInt(g.storageCost) - BigInt(g.storageRebate) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not estimate the transaction.");
    }
    setBusy(false);
  }

  async function confirm() {
    setBusy(true); setError("");
    try {
      const result = await kit.signAndExecuteTransaction({ transaction: draft!.tx });
      if (result.FailedTransaction) throw new Error(result.FailedTransaction.status.error?.message ?? "Transaction failed.");
      await dAppKit.getClient().waitForTransaction({ digest: result.Transaction.digest });
      setDigest(result.Transaction.digest);
      setDraft(null); setAmount("");
      onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaction was not completed.");
    }
    setBusy(false);
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-extrabold">Send</h2>
      <form onSubmit={preview} className="space-y-3">
        <Select aria-label="Token" value={coinType} onChange={(e) => setCoinType(e.target.value)}>
          {tokens.map((t) => <option key={t.coinType} value={isNativeSui(t.coinType) ? SUI_TYPE : t.coinType}>{coinLabel(t.coinType, t.symbol)}</option>)}
        </Select>
        <Input aria-label="Recipient address" placeholder="Recipient address (0x…)" value={to} onChange={(e) => setTo(e.target.value)} autoCapitalize="none" autoCorrect="off" />
        <Input aria-label="Amount" placeholder="Amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        {!draft && <Button className="w-full" disabled={busy || !tokens.length}>Review</Button>}
      </form>
      {draft && (
        <div className="space-y-2 rounded-2xl bg-surface-2 p-4 text-sm">
          <p><b>Send</b> {draft.amount} {draft.symbol} on Testnet</p>
          <p className="break-all"><b>To</b> {draft.to}</p>
          <p><b>Estimated network fee</b> {formatAmount(draft.gas, 9)} SUI</p>
          <Button className="w-full" disabled={busy} onClick={confirm}>Confirm in wallet</Button>
          <Button className="w-full" variant="secondary" disabled={busy} onClick={() => setDraft(null)}>Cancel</Button>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {digest && <Notice>Sent. <a className="font-bold text-brand" href={explorerTx(digest)} target="_blank" rel="noreferrer">View transaction</a></Notice>}
    </Card>
  );
}

function Receive({ address }: { address: string }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { QRCode.toDataURL(address, { margin: 1, width: 440 }).then(setQr); }, [address]);
  return (
    <Card className="space-y-3 text-center">
      <h2 id="receive" className="scroll-mt-20 text-left font-extrabold">Receive</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <img src={qr} alt="QR code of your wallet address" className="mx-auto size-52 rounded-2xl" />}
      <p className="break-all font-mono text-xs">{address}</p>
      <Button variant="secondary" onClick={() => navigator.clipboard.writeText(address).then(() => setCopied(true))}>{copied ? "Copied" : "Copy address"}</Button>
      <p className="text-xs text-muted">Sui Testnet only. Free test SUI: <a className="text-brand" href="https://faucet.sui.io/" target="_blank" rel="noreferrer">faucet.sui.io</a></p>
    </Card>
  );
}

function Wallet() {
  const account = useCurrentAccount();
  const tokens = useSui(account?.address, loadTokens);
  const history = useSui(account?.address, loadHistory);
  const [search, setSearch] = useState("");
  const shown = tokens.data?.filter((t) => `${t.symbol} ${t.coinType}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-4">
      <PageTitle title="Wallet">Sui Testnet. Your keys stay in your wallet.</PageTitle>
      <ConnectPanel />
      {account && (
        <>
          <Card className="space-y-3">
            <h2 className="font-extrabold">Tokens</h2>
            <Input aria-label="Search tokens" placeholder="Search tokens" value={search} onChange={(e) => setSearch(e.target.value)} />
            {tokens.error && <Notice tone="error">Could not load balances: {tokens.error}</Notice>}
            {!tokens.data && !tokens.error && <p className="text-sm text-muted">Loading…</p>}
            {shown?.length === 0 && <p className="text-sm text-muted">No tokens found.</p>}
            {shown?.map((t) => (
              <div key={t.coinType} className="flex justify-between gap-3 text-sm"><b>{coinLabel(t.coinType, t.symbol)}</b><span className="tabular-nums">{formatAmount(t.balance, t.decimals)}</span></div>
            ))}
          </Card>
          <Send tokens={tokens.data ?? []} address={account.address} onSent={() => { tokens.reload(); history.reload(); }} />
          <Receive address={account.address} />
          <Card className="space-y-3">
            <h2 className="font-extrabold">History</h2>
            {history.error && <Notice tone="error">Could not load history: {history.error}</Notice>}
            {history.data?.length === 0 && <p className="text-sm text-muted">No transactions yet.</p>}
            {history.data?.map((t) => (
              <details key={t.digest} className="rounded-2xl border border-line p-3 text-sm">
                <summary className="cursor-pointer font-bold">{t.digest.slice(0, 12)}… {t.status.success ? "" : "(failed)"}</summary>
                {t.balanceChanges?.filter((c) => c.address === account.address).map((c, i) => {
                  const token = tokens.data?.find((k) => k.coinType === c.coinType);
                  return <p key={i} className="mt-1">{token ? `${formatAmount(c.amount, token.decimals)} ${coinLabel(token.coinType, token.symbol)}` : `${c.amount} ${c.coinType.split("::").pop()} (base units)`}</p>;
                })}
                <a className="mt-1 inline-block font-bold text-brand" href={explorerTx(t.digest)} target="_blank" rel="noreferrer">Details on Suiscan</a>
              </details>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}

export default function WalletPage() {
  return <KitProvider><Wallet /></KitProvider>;
}
