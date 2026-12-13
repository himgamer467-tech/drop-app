import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

import { readFileSync } from "node:fs";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { verifyPersonalMessageSignature } from "@mysten/sui/verify";
import { formatAmount, parseAmount } from "@/lib/amounts";
import { coinLabel, isNativeSui } from "@/lib/coins";
import { isSafeAppUrl, listingInput } from "@/lib/listing";
import { periodKey, periodStart } from "@/lib/periods";
import { embedded, type Db } from "@/server/db";
import { rateLimit } from "@/server/http";
import { complete } from "@/server/services/ai";
import { createChallenge, verifyChallenge } from "@/server/services/auth";
import { getListing, reviewVersion, saveDeveloper, searchListings, submitListing, submitScore, toggle } from "@/server/services/listings";
import { checkIn, claimMission, gmStatus, leaderboard, listMissions } from "@/server/services/rewards";

const schema = readFileSync("db/schema.sql", "utf8");
// Schema inserts are idempotent; re-running restores the built-in game after TRUNCATE CASCADE.
const builtin = schema.slice(schema.indexOf("INSERT INTO listings (kind, slug"), schema.indexOf("-- Supabase exposes"));
let db: Db;
beforeAll(async () => { db = await embedded(); }, 60_000);
beforeEach(async () => {
  await db.q("TRUNCATE users, missions, rate_limits, auth_nonces CASCADE");
  await db.q("UPDATE reward_rules SET gm_amount=10, star_per_gm=NULL, streak_every=NULL, streak_bonus_gm=0");
  await db.q(builtin);
});

const newUser = async () => (await db.q<{ id: string }>("INSERT INTO users DEFAULT VALUES RETURNING id"))[0].id;
const at = (day: string) => new Date(`${day}T12:00:00Z`);

describe("wallet sign-in", () => {
  // Real Ed25519 signatures, verified offline.
  const verify = (message: Uint8Array, signature: string, address: string) => verifyPersonalMessageSignature(message, signature, { address, offline: true });
  const sign = async (key: Ed25519Keypair, message: string) => (await key.signPersonalMessage(new TextEncoder().encode(message))).signature;

  it("creates one account, rejects replay and another key's signature", async () => {
    const key = new Ed25519Keypair();
    const address = key.getPublicKey().toSuiAddress();
    const first = await createChallenge(db, address, "drop.example");
    const signature = await sign(key, first.message);
    const session = await verifyChallenge(db, { nonce: first.nonce, signature }, verify);
    expect(session.address).toBe(address);
    await expect(verifyChallenge(db, { nonce: first.nonce, signature }, verify)).rejects.toThrow(/expired/);

    const second = await createChallenge(db, address, "drop.example");
    await expect(verifyChallenge(db, { nonce: second.nonce, signature: await sign(new Ed25519Keypair(), second.message) }, verify)).rejects.toThrow(/verified/);

    const third = await createChallenge(db, address, "drop.example");
    expect((await verifyChallenge(db, { nonce: third.nonce, signature: await sign(key, third.message) }, verify)).userId).toBe(session.userId);
  });

  it("links a second wallet only with proof, and never takes over another account", async () => {
    const login = async (key: Ed25519Keypair, currentUserId?: string) => {
      const c = await createChallenge(db, key.getPublicKey().toSuiAddress(), "drop.example");
      return verifyChallenge(db, { nonce: c.nonce, signature: await sign(key, c.message), currentUserId }, verify);
    };
    const a = new Ed25519Keypair(), b = new Ed25519Keypair(), c = new Ed25519Keypair();
    const one = await login(a);
    expect((await login(b, one.userId)).userId).toBe(one.userId);
    const other = await login(c);
    await expect(login(c, one.userId)).rejects.toThrow(/another account/);
    expect(other.userId).not.toBe(one.userId);
  });
});

describe("daily GM", () => {
  it("awards once per UTC day, even when requests race", async () => {
    const user = await newUser();
    const results = await Promise.allSettled([checkIn(db, user, at("2027-03-01")), checkIn(db, user, at("2027-03-01"))]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await gmStatus(db, user, at("2027-03-01"))).totals).toEqual({ GM: 10, STAR: 0 });
  });

  it("tracks streaks, resets after a gap, and applies configured rules", async () => {
    await db.q("UPDATE reward_rules SET star_per_gm=0.5, streak_every=2, streak_bonus_gm=4");
    const user = await newUser();
    expect(await checkIn(db, user, at("2027-03-01"))).toEqual({ streak: 1, gm: 10, star: 5 });
    expect(await checkIn(db, user, at("2027-03-02"))).toEqual({ streak: 2, gm: 14, star: 7 });
    expect((await checkIn(db, user, at("2027-03-04"))).streak).toBe(1);
    expect((await leaderboard(db, "GM"))[0]).toMatchObject({ total: 34 });
  });
});

describe("missions", () => {
  it("pays only when complete, once per period", async () => {
    const user = await newUser();
    const [{ id }] = await db.q<{ id: string }>("INSERT INTO missions (title, period, metric, target, currency, amount) VALUES ('GM twice','monthly','gm_checkins',2,'STAR',50) RETURNING id");
    const now = new Date();
    await checkIn(db, user, new Date(now.getTime() - 86_400_000));
    await db.q("UPDATE gm_checkins SET created_at=$1", [now]);
    await expect(claimMission(db, user, id, now)).rejects.toThrow(/not complete/);
    await checkIn(db, user, now);
    expect(await claimMission(db, user, id, now)).toEqual({ currency: "STAR", amount: 50 });
    await expect(claimMission(db, user, id, now)).rejects.toThrow(/Already claimed/);
    expect((await listMissions(db, user, now))[0]).toMatchObject({ claimed: true, progress: 2 });
  });
  it("uses UTC period boundaries with Monday weeks", () => {
    expect(periodStart("weekly", new Date("2026-12-13T23:00:00Z")).toISOString().slice(0, 10)).toBe("2026-12-07");
    expect(periodKey("monthly", new Date("2026-12-31T23:59:59Z"))).toBe("monthly:2026-12-01");
  });
});

describe("marketplace", () => {
  const data = listingInput.parse({ kind: "mini_app", name: "Tip Jar", category: "Tools", description: "A small app used by the tests only.", url: "https://apps.example.com/tip", version: "1.0.0" });

  it("publishes only after approval and keeps the live version during an update", async () => {
    const user = await newUser();
    await expect(submitListing(db, user, data, "drop.example")).rejects.toThrow(/developer profile/);
    await saveDeveloper(db, user, { name: "Tester", bio: "" });
    const { id } = await submitListing(db, user, data, "drop.example");
    expect(await searchListings(db, { kind: "mini_app" })).toHaveLength(0);
    const pending = async () => (await db.q<{ id: string }>("SELECT id FROM listing_versions WHERE listing_id=$1 AND status='pending'", [id]))[0].id;
    await reviewVersion(db, await pending(), true, "");
    const [live] = await searchListings(db, { kind: "mini_app", q: "tip" });
    expect(live.version).toBe("1.0.0");

    await submitListing(db, user, { ...data, version: "1.1.0" }, "drop.example", id);
    expect((await getListing(db, live.slug, null)).listing.version).toBe("1.0.0");
    await reviewVersion(db, await pending(), false, "no");
    expect((await getListing(db, live.slug, null)).listing.version).toBe("1.0.0");

    await expect(toggle(db, "upvotes", live.slug, user)).rejects.toThrow(/your own/);

    const other = await newUser();
    await saveDeveloper(db, other, { name: "Other", bio: "" });
    await expect(submitListing(db, other, data, "drop.example", id)).rejects.toThrow(/not found/);
    expect(await toggle(db, "upvotes", live.slug, other)).toEqual({ on: true });
    expect(await toggle(db, "upvotes", live.slug, other)).toEqual({ on: false });
  });

  it("keeps a player's best score on the built-in game", async () => {
    const user = await newUser();
    await submitScore(db, "drop-catch", user, 12);
    await submitScore(db, "drop-catch", user, 5);
    expect((await getListing(db, "drop-catch", user)).scores).toMatchObject([{ score: 12 }]);
  });

  it("refuses unsafe app URLs", () => {
    for (const bad of ["http://a.com", "https://localhost", "https://127.0.0.1", "https://[::1]/", "https://user:p@a.com", "https://drop.example/x", "https://drop.example./x", "javascript:alert(1)"])
      expect(isSafeAppUrl(bad, "drop.example"), bad).toBe(false);
    expect(isSafeAppUrl("https://game.example.org/play", "drop.example")).toBe(true);
  });
});

describe("guards", () => {
  it("does not mistake a look-alike coin for SUI", () => {
    const fake = `0x${"a".repeat(64)}::sui::SUI`;
    expect(isNativeSui(`0x${"0".repeat(63)}2::sui::SUI`)).toBe(true);
    expect(isNativeSui(fake)).toBe(false);
    expect(coinLabel(fake, "SUI")).toBe("SUI (0xaaaa…aaaa)");
  });
  it("limits request rates", async () => {
    await rateLimit(db, "k", 2, 3600);
    await rateLimit(db, "k", 2, 3600);
    await expect(rateLimit(db, "k", 2, 3600)).rejects.toThrow(/Too many/);
  });
  it("parses token amounts exactly", () => {
    expect(parseAmount("1.000000001", 9)).toBe(1_000_000_001n);
    expect(parseAmount("0.0000000001", 9)).toBeNull();
    expect(parseAmount("-1", 9)).toBeNull();
    expect(parseAmount("1e3", 9)).toBeNull();
    expect(formatAmount(-1_500_000_000n, 9)).toBe("-1.5");
    expect(formatAmount("7", 0)).toBe("7");
  });
  it("keeps the AI key server side and refuses when unconfigured", async () => {
    await expect(complete("assistant", [{ role: "user", content: "hi" }])).rejects.toThrow(/not configured/);
    vi.stubEnv("AI_PROVIDER", "anthropic"); vi.stubEnv("AI_API_KEY", "test-key"); vi.stubEnv("AI_MODEL", "test-model");
    const fetcher = vi.fn(async () => Response.json({ content: [{ type: "text", text: "hello" }] }));
    expect(await complete("assistant", [{ role: "user", content: "hi" }], fetcher as never)).toBe("hello");
    vi.unstubAllEnvs();
  });
});
