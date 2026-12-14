"use client";

// Google, email and X login with an embedded Sui wallet (Privy), exposed as a
// standard Sui wallet so sign-in, send, swap and mint work unchanged.
// Privy signs raw hashes with no prompt of its own, so every signature is
// confirmed by the user here first.
import { useEffect, useRef, useState } from "react";
import { PrivyProvider, useLogin, usePrivy, type User } from "@privy-io/react-auth";
import { useCreateWallet, useSignRawHash } from "@privy-io/react-auth/extended-chains";
import { Ed25519PublicKey } from "@mysten/sui/keypairs/ed25519";
import { bcs } from "@mysten/sui/bcs";
import { Transaction } from "@mysten/sui/transactions";
import { fromBase64, toBase64, toHex } from "@mysten/sui/utils";
import { registerWallet, ReadonlyWalletAccount, SUI_TESTNET_CHAIN, type Wallet } from "@mysten/wallet-standard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { SuiGrpcClient } from "@mysten/sui/grpc";
import { chosenSocialMethods, SOCIAL_WALLET_NAME } from "./social-choice";
import { publicKeyFor, signWithHash } from "@/lib/social-key";

type Pending = { title: string; detail: string; resolve: (ok: boolean) => void };
type Deps = {
  ready: boolean; authenticated: boolean; user: User | null;
  login: () => Promise<User>;
  logout: () => Promise<void>;
  createSuiWallet: () => Promise<User>;
  signHash: (address: string, hash: `0x${string}`) => Promise<`0x${string}`>;
  confirm: (title: string, detail: string) => Promise<boolean>;
};

const ICON = `data:image/svg+xml;base64,${typeof btoa === "function" ? btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#2563eb"/></svg>') : ""}` as const;

const suiAccount = (user: User | null) =>
  user?.linkedAccounts.find((a) => a.type === "wallet" && (a.chainType as string) === "sui" && "publicKey" in a) as
    { address: string; publicKey?: string } | undefined;

function createSocialWallet(deps: { current: Deps }, client: SuiGrpcClient): Wallet {
  let account: ReadonlyWalletAccount | null = null;
  const listeners = new Set<(p: { accounts: readonly ReadonlyWalletAccount[] }) => void>();
  const emit = () => listeners.forEach((l) => l({ accounts: account ? [account] : [] }));

  async function connect({ silent }: { silent?: boolean } = {}) {
    for (let i = 0; !deps.current.ready && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
    if (!deps.current.ready) throw new Error("Social login is still loading. Try again.");
    let user = deps.current.authenticated ? deps.current.user : null;
    if (!user) {
      if (silent) return { accounts: [] };
      user = await deps.current.login();
    }
    if (!suiAccount(user)) {
      if (silent) return { accounts: [] };
      user = await deps.current.createSuiWallet();
    }
    const found = suiAccount(user);
    if (!found?.publicKey) throw new Error("Could not set up a Sui wallet for this login.");
    const publicKey = publicKeyFor(found.publicKey, found.address);
    account = new ReadonlyWalletAccount({
      address: found.address, publicKey: publicKey.toRawBytes(), chains: [SUI_TESTNET_CHAIN],
      features: ["sui:signTransaction", "sui:signAndExecuteTransaction", "sui:signPersonalMessage"],
    });
    emit();
    return { accounts: [account] };
  }

  async function sign(bytes: Uint8Array, intent: "TransactionData" | "PersonalMessage") {
    if (!account) throw new Error("Wallet is not connected.");
    const { address, publicKey } = account;
    return signWithHash(bytes, intent, new Ed25519PublicKey(new Uint8Array(publicKey)), (hash) => deps.current.signHash(address, hash));
  }

  async function approve(title: string, detail: string) {
    if (!(await deps.current.confirm(title, detail))) throw new Error("You rejected the request.");
  }

  async function signTransaction(input: { transaction: { toJSON: () => Promise<string> }; chain: string }) {
    if (input.chain !== SUI_TESTNET_CHAIN) throw new Error("Only Sui Testnet is supported.");
    if (!account) throw new Error("Wallet is not connected.");
    const tx = Transaction.from(await input.transaction.toJSON());
    tx.setSenderIfNotSet(account.address);
    const bytes = await tx.build({ client });
    await approve("Approve transaction", describe(tx));
    return { bytes: toBase64(bytes), signature: await sign(bytes, "TransactionData") };
  }

  return {
    version: "1.0.0",
    name: SOCIAL_WALLET_NAME,
    icon: ICON,
    chains: [SUI_TESTNET_CHAIN],
    get accounts() { return account ? [account] : []; },
    features: {
      "standard:connect": { version: "1.0.0", connect },
      "standard:disconnect": {
        version: "1.0.0",
        disconnect: async () => { account = null; emit(); await deps.current.logout(); },
      },
      "standard:events": {
        version: "1.0.0",
        on: (_: "change", listener: (p: { accounts: readonly ReadonlyWalletAccount[] }) => void) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      },
      "sui:signPersonalMessage": {
        version: "1.1.0",
        signPersonalMessage: async ({ message }: { message: Uint8Array }) => {
          await approve("Sign message", new TextDecoder().decode(message));
          return {
            bytes: toBase64(message),
            signature: await sign(bcs.byteVector().serialize(message).toBytes(), "PersonalMessage"),
          };
        },
      },
      "sui:signTransaction": { version: "2.0.0", signTransaction },
      "sui:signAndExecuteTransaction": {
        version: "2.0.0",
        signAndExecuteTransaction: async (input: Parameters<typeof signTransaction>[0]) => {
          const { bytes, signature } = await signTransaction(input);
          const result = await client.core.executeTransaction({
            transaction: fromBase64(bytes), signatures: [signature], include: { effects: true },
          });
          const done = result.Transaction ?? result.FailedTransaction;
          return { bytes, signature, digest: done.digest, effects: toBase64(done.effects.bcs!) };
        },
      },
    },
  } as Wallet;
}

/** Plain summary of what will be signed, shown before approval. */
function describe(tx: Transaction) {
  const data = tx.getData();
  const lines = data.commands.map((c) => c.$kind === "MoveCall"
    ? `Call ${c.MoveCall.package}::${c.MoveCall.module}::${c.MoveCall.function}`
    : c.$kind);
  const inputs = data.inputs.flatMap((i) => {
    if (i.$kind !== "Pure") return [];
    const b = fromBase64(i.Pure.bytes);
    if (b.length === 8) return [`Amount (base units): ${bcs.u64().parse(b)}`];
    if (b.length === 32) return [`Address: 0x${toHex(b)}`];
    return [];
  });
  return [`Network: Sui Testnet`, ...lines, ...inputs].join("\n");
}

function Bridge({ client }: { client: SuiGrpcClient }) {
  const { ready, authenticated, user, logout } = usePrivy();
  const { createWallet } = useCreateWallet();
  const { signRawHash } = useSignRawHash();
  const waiting = useRef<{ ok: (u: User) => void; no: (e: Error) => void } | null>(null);
  const { login } = useLogin({
    onComplete: ({ user }) => { waiting.current?.ok(user); waiting.current = null; },
    onError: () => { waiting.current?.no(new Error("Login was not completed.")); waiting.current = null; },
  });
  const [pending, setPending] = useState<Pending | null>(null);
  const deps = useRef<Deps>(null as unknown as Deps);
  deps.current = {
    ready, authenticated, user,
    login: () => new Promise<User>((ok, no) => { waiting.current = { ok, no }; login({ loginMethods: chosenSocialMethods() }); }),
    logout,
    createSuiWallet: async () => (await createWallet({ chainType: "sui" })).user,
    signHash: async (address, hash) => (await signRawHash({ address, chainType: "sui", hash })).signature,
    confirm: (title, detail) => new Promise<boolean>((resolve) => setPending({ title, detail, resolve })),
  };

  const registered = useRef(false);
  useEffect(() => {
    if (!ready || registered.current) return;
    registered.current = true;
    registerWallet(createSocialWallet(deps, client));
  }, [ready, client]);

  if (!pending) return null;
  const answer = (ok: boolean) => { pending.resolve(ok); setPending(null); };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={pending.title}>
      <Card className="w-full max-w-md space-y-3">
        <h2 className="font-extrabold">{pending.title}</h2>
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all text-xs">{pending.detail}</pre>
        <Button className="w-full" onClick={() => answer(true)}>Approve</Button>
        <Button className="w-full" variant="secondary" onClick={() => answer(false)}>Reject</Button>
      </Card>
    </div>
  );
}

export default function SocialLogin({ appId, client }: { appId: string; client: SuiGrpcClient }) {
  return (
    <PrivyProvider appId={appId} config={{ loginMethods: ["google", "email", "twitter"] }}>
      <Bridge client={client} />
    </PrivyProvider>
  );
}
