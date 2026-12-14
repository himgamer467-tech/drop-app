import { describe, expect, it } from "vitest";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { toBase64, toHex } from "@mysten/sui/utils";
import { verifyPersonalMessageSignature } from "@mysten/sui/verify";
import { bcs } from "@mysten/sui/bcs";
import { fromHex } from "@mysten/sui/utils";
import { publicKeyFor, signWithHash } from "../src/lib/social-key";

describe("publicKeyFor", () => {
  const key = new Ed25519Keypair().getPublicKey();
  const flagged = new Uint8Array([0, ...key.toRawBytes()]);

  it("accepts hex and base64, with or without the scheme flag", () => {
    for (const text of [toHex(key.toRawBytes()), `0x${toHex(flagged)}`, toBase64(key.toRawBytes()), toBase64(flagged)]) {
      expect(publicKeyFor(text, key.toSuiAddress()).toSuiAddress()).toBe(key.toSuiAddress());
    }
  });

  it("rejects a key for another address", () => {
    const other = new Ed25519Keypair().getPublicKey().toSuiAddress();
    expect(() => publicKeyFor(toHex(key.toRawBytes()), other)).toThrow();
  });
});

describe("signWithHash", () => {
  it("produces a signature that sign-in can verify", async () => {
    const pair = new Ed25519Keypair();
    const message = new TextEncoder().encode("Sign in to Drop");
    const signature = await signWithHash(bcs.byteVector().serialize(message).toBytes(), "PersonalMessage", pair.getPublicKey(),
      async (hash) => toHex(await pair.sign(fromHex(hash))));
    const signer = await verifyPersonalMessageSignature(message, signature, { offline: true });
    expect(signer.toSuiAddress()).toBe(pair.getPublicKey().toSuiAddress());
  });
});
