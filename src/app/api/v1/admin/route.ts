import { z } from "zod";
import { body, route } from "@/server/http";
import { reviewVersion } from "@/server/services/listings";
import { getRules } from "@/server/services/rewards";

export const GET = route("admin", async ({ db }) => ({
  stats: (await db.q(`SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM wallets) AS wallets,
    (SELECT count(*)::int FROM listings WHERE live) AS live_listings, (SELECT count(*)::int FROM developers) AS developers,
    (SELECT count(*)::int FROM gm_checkins WHERE day=(now() AT TIME ZONE 'utc')::date) AS gm_today`))[0],
  rules: await getRules(db.q),
  pending: await db.q(`SELECT v.id, v.data, d.name AS developer FROM listing_versions v JOIN listings l ON l.id=v.listing_id
    LEFT JOIN developers d ON d.user_id=l.developer_id WHERE v.status='pending' ORDER BY v.created_at LIMIT 50`),
  reports: await db.q(`SELECT r.id, r.reason, l.name, l.slug, l.id AS listing_id FROM reports r JOIN listings l ON l.id=r.listing_id WHERE NOT r.resolved ORDER BY r.created_at LIMIT 50`),
  listings: await db.q("SELECT id, name, kind, live, featured FROM listings ORDER BY created_at DESC LIMIT 50"),
  missions: await db.q("SELECT id, title, period, metric, target, amount, currency, active FROM missions ORDER BY title"),
  content: await db.q("SELECT id, section, title, active FROM content_items ORDER BY created_at DESC LIMIT 50"),
  users: await db.q(`SELECT u.id, u.display_name AS name, u.banned, (SELECT address FROM wallets w WHERE w.user_id=u.id LIMIT 1) AS address,
    (SELECT coalesce(sum(amount),0)::int FROM points_ledger p WHERE p.user_id=u.id AND currency='GM') AS gm FROM users u ORDER BY u.created_at DESC LIMIT 50`),
  ledger: await db.q("SELECT user_id, currency, amount, reason, created_at FROM points_ledger ORDER BY id DESC LIMIT 30"),
  audit: await db.q("SELECT admin_address, action, created_at FROM audit_logs ORDER BY id DESC LIMIT 30"),
}));

const internalOrHttps = z.string().max(300).regex(/^(\/(?!\/)[\w\-/?=&.]*|https:\/\/\S+)$/, "Use a /path or https URL");

const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("review"), versionId: z.uuid(), approve: z.boolean(), note: z.string().max(300).default("") }),
  z.object({ action: z.literal("rules"), gm_amount: z.number().int().min(0).max(100000), star_per_gm: z.number().min(0).max(1000).nullable(),
    streak_every: z.number().int().min(2).max(365).nullable(), streak_bonus_gm: z.number().int().min(0).max(100000) }),
  z.object({ action: z.literal("mission"), title: z.string().trim().min(3).max(60), description: z.string().max(200).default(""),
    period: z.enum(["daily", "weekly", "monthly", "once"]), metric: z.enum(["gm_checkins", "games_played", "reviews_written", "upvotes_given", "referrals"]),
    target: z.number().int().min(1).max(1000), currency: z.enum(["GM", "STAR"]), amount: z.number().int().min(1).max(100000) }),
  z.object({ action: z.literal("content"), section: z.enum(["campaigns", "announcements"]), title: z.string().trim().min(3).max(60), subtitle: z.string().max(120).default(""), href: internalOrHttps }),
  z.object({ action: z.literal("set"), target: z.enum(["mission.active", "content.active", "listing.featured", "listing.live", "user.banned", "report.resolved"]), id: z.uuid(), value: z.boolean() }),
]);

const targets = {
  "mission.active": "UPDATE missions SET active=$2 WHERE id=$1",
  "content.active": "UPDATE content_items SET active=$2 WHERE id=$1",
  "listing.featured": "UPDATE listings SET featured=$2 WHERE id=$1",
  "listing.live": "UPDATE listings SET live=$2 WHERE id=$1",
  "user.banned": "UPDATE users SET banned=$2 WHERE id=$1",
  "report.resolved": "UPDATE reports SET resolved=$2 WHERE id=$1",
};

export const POST = route("admin", async ({ req, db, session }) => {
  const c = await body(req, command);
  if (c.action === "review") await reviewVersion(db, c.versionId, c.approve, c.note);
  else if (c.action === "rules") await db.q("UPDATE reward_rules SET gm_amount=$1, star_per_gm=$2, streak_every=$3, streak_bonus_gm=$4 WHERE id=1", [c.gm_amount, c.star_per_gm, c.streak_every, c.streak_bonus_gm]);
  else if (c.action === "mission") await db.q("INSERT INTO missions (title, description, period, metric, target, currency, amount) VALUES ($1,$2,$3,$4,$5,$6,$7)", [c.title, c.description, c.period, c.metric, c.target, c.currency, c.amount]);
  else if (c.action === "content") await db.q("INSERT INTO content_items (section, title, subtitle, href) VALUES ($1,$2,$3,$4)", [c.section, c.title, c.subtitle, c.href]);
  else await db.q(targets[c.target], [c.id, c.value]);
  await db.q("INSERT INTO audit_logs (admin_address, action, detail) VALUES ($1,$2,$3)", [session.address, c.action === "set" ? `set ${c.target}=${c.value}` : c.action, JSON.stringify(c)]);
});
