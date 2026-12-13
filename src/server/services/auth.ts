import "server-only";
import { randomBytes } from "node:crypto";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { isValidSuiAddress, normalizeSuiAddress } from "@mysten/sui/utils";
import { verifyPersonalMessageSignature } from "@mysten/sui/verify";
import type { Db } from "../db";
import { ApiError } from "../errors";
import { SUI_GRPC_URL } from "@/lib/sui";

function address(input: string) {
  const a = normalizeSuiAddress(input);
  if (!isValidSuiAddress(a)) throw new ApiError(400, "Invalid Sui address.");
  return a;
}

export async function createChallenge(db: Db, rawAddress: string, host: string) {
  const addr = address(rawAddress);
  const nonce = randomBytes(16).toString("hex");
  const expires = new Date(Date.now() + 5 * 60_000);
  const message = `Sign in to Drop App\nSite: ${host}\nAddress: ${addr}\nNonce: ${nonce}\nExpires: ${expires.toISOString()}\nThis does not send a transaction.`;
  await db.q("DELETE FROM auth_nonces WHERE expires_at < now()");
  await db.q("INSERT INTO auth_nonces (nonce, address, message, expires_at) VALUES ($1,$2,$3,$4)", [nonce, addr, message, expires]);
  return { nonce, message };
}

type Verify = (message: Uint8Array, signature: string, addr: string) => Promise<unknown>;

const verifyOnChain: Verify = (message, signature, addr) =>
  verifyPersonalMessageSignature(message, signature, { address: addr, client: new SuiGrpcClient({ network: "testnet", baseUrl: SUI_GRPC_URL }) });

/**
 * Proves wallet ownership. With `currentUserId` the wallet is linked to that account,
 * otherwise it signs in to (or creates) the account that owns the wallet.
 */
export async function verifyChallenge(
  db: Db,
  input: { nonce: string; signature: string; currentUserId?: string | null; referralCode?: string },
  verify: Verify = verifyOnChain,
) {
  // Deleting first makes every nonce single use, even when verification fails.
  const [challenge] = await db.q<{ address: string; message: string }>(
    "DELETE FROM auth_nonces WHERE nonce=$1 AND expires_at > now() RETURNING address, message", [input.nonce]);
  if (!challenge) throw new ApiError(401, "Sign-in request expired. Try again.");
  try {
    await verify(new TextEncoder().encode(challenge.message), input.signature, challenge.address);
  } catch (error) {
    console.error("signature verification failed", error instanceof Error ? error.message : error);
    throw new ApiError(401, "Signature could not be verified. Try again in a moment.");
  }
  return db.tx(async (q) => {
    const [wallet] = await q<{ user_id: string }>("SELECT user_id FROM wallets WHERE address=$1", [challenge.address]);
    if (wallet) {
      if (input.currentUserId && wallet.user_id !== input.currentUserId) throw new ApiError(409, "That wallet belongs to another account.");
      return { userId: wallet.user_id, address: challenge.address };
    }
    let userId = input.currentUserId;
    if (!userId) {
      const [referrer] = input.referralCode ? await q<{ id: string }>("SELECT id FROM users WHERE referral_code=$1", [input.referralCode]) : [];
      [{ id: userId }] = await q<{ id: string }>("INSERT INTO users (referred_by) VALUES ($1) RETURNING id", [referrer?.id ?? null]);
    }
    await q("INSERT INTO wallets (address, user_id) VALUES ($1,$2)", [challenge.address, userId]);
    return { userId: userId!, address: challenge.address };
  });
}
