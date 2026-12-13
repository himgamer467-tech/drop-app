import "server-only";
import { randomBytes } from "node:crypto";
import type { Db } from "../db";
import { ApiError } from "../errors";
import { isSafeAppUrl, type ListingInput } from "@/lib/listing";

const SELECT = `SELECT l.id, l.kind, l.slug, l.name, l.category, l.description, l.url, l.icon_url, l.screenshots, l.version, l.permissions, l.featured,
  coalesce(d.name, 'Drop App') AS developer,
  (SELECT count(*)::int FROM upvotes u WHERE u.listing_id=l.id) AS upvotes,
  (SELECT round(avg(rating),1)::float FROM reviews r WHERE r.listing_id=l.id) AS rating,
  (SELECT count(*)::int FROM plays p WHERE p.listing_id=l.id AND p.created_at > now() - interval '7 days') AS recent_plays
  FROM listings l LEFT JOIN developers d ON d.user_id=l.developer_id WHERE l.live`;

export type Listing = {
  id: string; kind: "game" | "mini_app"; slug: string; name: string; category: string; description: string; url: string;
  icon_url: string | null; screenshots: string[]; version: string; permissions: string[]; featured: boolean;
  developer: string; upvotes: number; rating: number | null; recent_plays: number;
};

const orders = { trending: "recent_plays DESC, upvotes DESC", upvotes: "upvotes DESC", new: "l.created_at DESC", featured: "l.featured DESC, upvotes DESC" };

export async function searchListings(db: Db, f: { kind: string; q?: string; category?: string; sort?: string; mine?: "favorites" | "recent"; userId?: string | null }) {
  const params: unknown[] = [f.kind];
  let sql = `${SELECT} AND l.kind=$1`;
  const add = (value: unknown) => `$${params.push(value)}`;
  if (f.q) sql += ` AND (strpos(lower(l.name), lower(${add(f.q)})) > 0 OR strpos(lower(l.description), lower($${params.length})) > 0)`;
  if (f.category) sql += ` AND l.category=${add(f.category)}`;
  if (f.mine) {
    if (!f.userId) return [];
    const table = f.mine === "favorites" ? "favorites" : "plays";
    sql += ` AND EXISTS (SELECT 1 FROM ${table} x WHERE x.listing_id=l.id AND x.user_id=${add(f.userId)})`;
  }
  return db.q<Listing>(`${sql} ORDER BY ${orders[f.sort as keyof typeof orders] ?? orders.featured}, l.name LIMIT 60`, params);
}

export async function getListing(db: Db, slug: string, userId: string | null) {
  const [listing] = await db.q<Listing>(`${SELECT} AND l.slug=$1`, [slug]);
  if (!listing) throw new ApiError(404, "Not found.");
  const reviews = await db.q(
    `SELECT r.rating, r.body, coalesce(u.display_name,'Drop ' || substr(u.id::text,1,6)) AS name FROM reviews r JOIN users u ON u.id=r.user_id
     WHERE r.listing_id=$1 ORDER BY r.created_at DESC LIMIT 30`, [listing.id]);
  const scores = await db.q(
    `SELECT coalesce(u.display_name,'Drop ' || substr(u.id::text,1,6)) AS name, s.score::int FROM scores s JOIN users u ON u.id=s.user_id
     WHERE s.listing_id=$1 AND NOT u.banned ORDER BY s.score DESC LIMIT 10`, [listing.id]);
  const mine = userId ? (await db.q<{ upvoted: boolean; favorite: boolean }>(
    `SELECT EXISTS(SELECT 1 FROM upvotes WHERE listing_id=$1 AND user_id=$2) AS upvoted,
            EXISTS(SELECT 1 FROM favorites WHERE listing_id=$1 AND user_id=$2) AS favorite`, [listing.id, userId]))[0] : { upvoted: false, favorite: false };
  return { listing, reviews, scores, mine };
}

async function liveId(db: Db, slug: string) {
  const [row] = await db.q<{ id: string }>("SELECT id FROM listings WHERE slug=$1 AND live", [slug]);
  if (!row) throw new ApiError(404, "Not found.");
  return row.id;
}

async function refuseOwn(db: Db, id: string, userId: string) {
  const own = await db.q("SELECT 1 FROM listings WHERE id=$1 AND developer_id=$2", [id, userId]);
  if (own.length) throw new ApiError(403, "You cannot vote on or review your own app.");
}

export async function toggle(db: Db, table: "upvotes" | "favorites", slug: string, userId: string) {
  const id = await liveId(db, slug);
  if (table === "upvotes") await refuseOwn(db, id, userId);
  const removed = await db.q(`DELETE FROM ${table} WHERE listing_id=$1 AND user_id=$2 RETURNING 1`, [id, userId]);
  if (!removed.length) await db.q(`INSERT INTO ${table} (listing_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, userId]);
  return { on: !removed.length };
}

export async function review(db: Db, slug: string, userId: string, rating: number, body: string) {
  const id = await liveId(db, slug);
  await refuseOwn(db, id, userId);
  await db.q(
    `INSERT INTO reviews (listing_id, user_id, rating, body) VALUES ($1,$2,$3,$4)
     ON CONFLICT (listing_id, user_id) DO UPDATE SET rating=$3, body=$4`, [id, userId, rating, body]);
}

export async function report(db: Db, slug: string, userId: string, reason: string) {
  await db.q("INSERT INTO reports (listing_id, user_id, reason) VALUES ($1,$2,$3)", [await liveId(db, slug), userId, reason]);
}

export async function recordPlay(db: Db, slug: string, userId: string | null, visitor: string) {
  await db.q("INSERT INTO plays (listing_id, user_id, visitor) VALUES ($1,$2,$3)", [await liveId(db, slug), userId, visitor]);
}

/** Scores come from the player's browser, so they rank players but never pay rewards. */
export async function submitScore(db: Db, slug: string, userId: string, score: number) {
  await db.q(
    `INSERT INTO scores (listing_id, user_id, score) VALUES ($1,$2,$3)
     ON CONFLICT (listing_id, user_id) DO UPDATE SET score=GREATEST(scores.score, $3)`, [await liveId(db, slug), userId, score]);
}

export async function saveDeveloper(db: Db, userId: string, p: { name: string; bio: string; website?: string }) {
  await db.q(
    `INSERT INTO developers (user_id, name, bio, website) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id) DO UPDATE SET name=$2, bio=$3, website=$4`, [userId, p.name, p.bio, p.website || null]);
}

/** New listings and updates both become a pending version. Nothing goes live without review. */
export async function submitListing(db: Db, userId: string, data: ListingInput, host: string, listingId?: string) {
  if (!isSafeAppUrl(data.url, host)) throw new ApiError(400, "Use a public HTTPS URL on your own domain.");
  return db.tx(async (q) => {
    const [dev] = await q("SELECT 1 FROM developers WHERE user_id=$1", [userId]);
    if (!dev) throw new ApiError(400, "Create a developer profile first.");
    let id = listingId;
    if (id) {
      const [own] = await q<{ kind: string }>("SELECT kind FROM listings WHERE id=$1 AND developer_id=$2", [id, userId]);
      if (!own) throw new ApiError(404, "Listing not found.");
      if (own.kind !== data.kind) throw new ApiError(400, "The type of a listing cannot change.");
      await q("DELETE FROM listing_versions WHERE listing_id=$1 AND status='pending'", [id]);
    } else {
      const [{ n }] = await q<{ n: number }>("SELECT count(*)::int AS n FROM listings WHERE developer_id=$1", [userId]);
      if (n >= 20) throw new ApiError(429, "Listing limit reached.");
      const base = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "app";
      [{ id }] = await q<{ id: string }>(
        `INSERT INTO listings (kind, developer_id, slug, name, category, description, url, version) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [data.kind, userId, `${base}-${randomBytes(3).toString("hex")}`, data.name, data.category, data.description, data.url, data.version]);
    }
    await q("INSERT INTO listing_versions (listing_id, data) VALUES ($1,$2)", [id, JSON.stringify(data)]);
    return { id };
  });
}

export async function developerDashboard(db: Db, userId: string) {
  const [profile] = await db.q("SELECT name, bio, website FROM developers WHERE user_id=$1", [userId]);
  const listings = await db.q(
    `SELECT l.id, l.kind, l.slug, l.name, l.live, v.status, v.review_note, v.data,
       s.launches, s.players, s.dau, s.returning
     FROM listings l
     LEFT JOIN LATERAL (SELECT status, review_note, data FROM listing_versions WHERE listing_id=l.id ORDER BY created_at DESC LIMIT 1) v ON true
     LEFT JOIN LATERAL (
       SELECT count(*)::int AS launches, count(DISTINCT visitor)::int AS players,
         count(DISTINCT visitor) FILTER (WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'utc') AT TIME ZONE 'utc')::int AS dau,
         (SELECT count(*)::int FROM (SELECT visitor FROM plays WHERE listing_id=l.id GROUP BY visitor
            HAVING count(DISTINCT (created_at AT TIME ZONE 'utc')::date) > 1) r) AS returning
       FROM plays WHERE listing_id=l.id) s ON true
     WHERE l.developer_id=$1 ORDER BY l.created_at DESC`, [userId]);
  return { profile: profile ?? null, listings };
}

export async function reviewVersion(db: Db, versionId: string, approve: boolean, note: string) {
  return db.tx(async (q) => {
    const [v] = await q<{ listing_id: string; data: ListingInput }>(
      "UPDATE listing_versions SET status=$2, review_note=$3 WHERE id=$1 AND status='pending' RETURNING listing_id, data",
      [versionId, approve ? "approved" : "rejected", note || null]);
    if (!v) throw new ApiError(404, "No pending submission with that id.");
    if (approve) {
      const d = v.data;
      await q(
        `UPDATE listings SET live=true, name=$2, category=$3, description=$4, url=$5, icon_url=$6, screenshots=$7, version=$8, permissions=$9 WHERE id=$1`,
        [v.listing_id, d.name, d.category, d.description, d.url, d.icon_url || null, JSON.stringify(d.screenshots), d.version, JSON.stringify(d.permissions)]);
    }
  });
}
