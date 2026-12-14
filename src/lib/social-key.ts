import { Ed25519PublicKey } from "@mysten/sui/keypairs/ed25519";
import { messageWithIntent, toSerializedSignature } from "@mysten/sui/cryptography";
import { fromBase58, fromBase64, fromHex, toHex } from "@mysten/sui/utils";
import { blake2b } from "@noble/hashes/blake2.js";

/**
 * Parses the public key returned by the wallet provider. The encoding is not
 * trusted: the key is accepted only if it derives the wallet's own address.
 */
export function publicKeyFor(encoded: string, address: string): Ed25519PublicKey {
  for (const decode of [fromHex, fromBase64, fromBase58]) {
    try {
      const bytes = decode(encoded);
      // 33 bytes means a leading scheme flag.
      const key = new Ed25519PublicKey(bytes.length === 33 ? bytes.slice(1) : bytes);
      if (key.toSuiAddress() === address) return key;
    } catch {
      // try the next encoding
    }
  }
  throw new Error("The wallet's public key does not match its address.");
}

/** Builds a Sui signature from a provider that can only sign a 32 byte hash. */
export async function signWithHash(
  bytes: Uint8Array,
  intent: "TransactionData" | "PersonalMessage",
  publicKey: Ed25519PublicKey,
  signHash: (hash: `0x${string}`) => Promise<string>,
) {
  const digest = blake2b(messageWithIntent(intent, bytes), { dkLen: 32 });
  const raw = await signHash(`0x${toHex(digest)}`);
  return toSerializedSignature({ signature: fromHex(raw), signatureScheme: "ED25519", publicKey });
}
