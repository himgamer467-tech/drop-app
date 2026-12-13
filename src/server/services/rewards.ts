import "server-only";
import type { Db, Query } from "../db";
import { ApiError } from "../errors";
import { periodKey, periodStart, type Period } from "@/lib/periods";

export type Rules = { gm_amount: number; star_per_gm: number | null; streak_every: number | null; streak_bonus_gm: number };

export async function getRules(q: Query): Promise<Rules> {
  const [r] = await q<Rules>("SELECT gm_amount, star_per_gm, streak_every, streak_bonus_gm FROM reward_rules WHERE id = 1");
  return { ...r, star_per_gm: r.star_per_gm === null ? null : Number(r.star_per_gm) };
}

async function credit(q: Query, userId: string, currency: "GM" | "STAR", amount: number, reason: string, ref: string) {
  if (amount <= 0) return;
  await q("INSERT INTO points_ledger (user_id, currency, amount, reason, ref) VALUES ($1,$2,$3,$4,$5)", [userId, currency, amount, reason, ref]);
}

const dayOf = (d: Date) => d.toISOString().slice(0, 10);

/** One check-in per user per UTC day. The primary key makes duplicates impossible. */
export async function checkIn(db: Db, userId: string, now = new Date()) {
  const today = dayOf(now);
  const yesterday = dayOf(new Date(now.getTime() - 86_400_000));
  return db.tx(async (q) => {
    const [prev] = await q<{ streak: number }>("SELECT streak FROM gm_checkins WHERE user_id=$1 AND day=$2", [userId, yesterday]);
    const streak = (prev?.streak ?? 0) + 1;
    const inserted = await q("INSERT INTO gm_checkins (user_id, day, streak) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING day", [userId, today, streak]);
    if (inserted.length === 0) throw new ApiError(409, "Already checked in today (UTC).");

    const rules = await getRules(q);
    const bonus = rules.streak_every && streak % rules.streak_every === 0 ? rules.streak_bonus_gm : 0;
    await credit(q, userId, "GM", rules.gm_amount, "Daily GM", `gm:${today}`);
    await credit(q, userId, "GM", bonus, `${streak}-day streak bonus`, `streak:${today}`);
    const gm = rules.gm_amount + bonus;
    const star = rules.star_per_gm ? Math.floor(gm * rules.star_per_gm) : 0;
    await credit(q, userId, "STAR", star, "GM conversion", `gmstar:${today}`);
    return { streak, gm, star };
  });
}

export async function gmStatus(db: Db, userId: string, now = new Date()) {
  const history = await db.q<{ day: string; streak: number }>(
    "SELECT to_char(day,'YYYY-MM-DD') AS day, streak FROM gm_checkins WHERE user_id=$1 AND day > $2::date - 35 ORDER BY day DESC", [userId, dayOf(now)]);
  const totals = await db.q<{ currency: string; total: string }>("SELECT currency, sum(amount) AS total FROM points_ledger WHERE user_id=$1 GROUP BY currency", [userId]);
  const ledger = await db.q("SELECT currency, amount, reason, created_at FROM points_ledger WHERE user_id=$1 ORDER BY id DESC LIMIT 20", [userId]);
  const yesterday = dayOf(new Date(now.getTime() - 86_400_000));
  const last = history[0];
  const rules = await getRules(db.q);
  return {
    checkedInToday: last?.day === dayOf(now),
    streak: last && (last.day === dayOf(now) || last.day === yesterday) ? last.streak : 0,
    days: history.map((h) => h.day),
    totals: { GM: 0, STAR: 0, ...Object.fromEntries(totals.map((t) => [t.currency, Number(t.total)])) },
    ledger,
    rules,
  };
}

type Mission = { id: string; title: string; description: string; period: Period; metric: string; target: number; currency: "GM" | "STAR"; amount: number };

const metricSql: Record<string, string> = {
  gm_checkins: "SELECT count(*) AS n FROM gm_checkins WHERE user_id=$1 AND created_at >= $2",
  games_played: "SELECT count(DISTINCT p.listing_id) AS n FROM plays p JOIN listings l ON l.id=p.listing_id AND l.kind='game' WHERE p.user_id=$1 AND p.created_at >= $2",
  reviews_written: "SELECT count(*) AS n FROM reviews WHERE user_id=$1 AND created_at >= $2",
  upvotes_given: "SELECT count(*) AS n FROM upvotes WHERE user_id=$1 AND created_at >= $2",
  // A referral counts only once the invited account has checked in.
  referrals: "SELECT count(*) AS n FROM users u WHERE u.referred_by=$1 AND u.created_at >= $2 AND EXISTS (SELECT 1 FROM gm_checkins g WHERE g.user_id=u.id)",
};

const LIVE = "active AND (starts_at IS NULL OR starts_at <= $1) AND (ends_at IS NULL OR ends_at > $1)";

async function progress(q: Query, userId: string, mission: Mission, now: Date) {
  const [row] = await q<{ n: string }>(metricSql[mission.metric], [userId, periodStart(mission.period, now)]);
  return Number(row.n);
}

export async function listMissions(db: Db, userId: string | null, now = new Date()) {
  const missions = await db.q<Mission>(`SELECT * FROM missions WHERE ${LIVE} ORDER BY period, title`, [now]);
  return Promise.all(missions.map(async (m) => {
    if (!userId) return { ...m, progress: 0, claimed: false };
    const claimed = await db.q("SELECT 1 FROM mission_claims WHERE mission_id=$1 AND user_id=$2 AND period_key=$3", [m.id, userId, periodKey(m.period, now)]);
    return { ...m, progress: Math.min(await progress(db.q, userId, m, now), m.target), claimed: claimed.length > 0 };
  }));
}

export async function claimMission(db: Db, userId: string, missionId: string, now = new Date()) {
  return db.tx(async (q) => {
    const [mission] = await q<Mission>(`SELECT * FROM missions WHERE id=$2 AND ${LIVE}`, [now, missionId]);
    if (!mission) throw new ApiError(404, "Mission is not active.");
    if ((await progress(q, userId, mission, now)) < mission.target) throw new ApiError(400, "Mission is not complete yet.");
    const key = periodKey(mission.period, now);
    const claim = await q("INSERT INTO mission_claims (mission_id, user_id, period_key) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING 1", [missionId, userId, key]);
    if (claim.length === 0) throw new ApiError(409, "Already claimed.");
    await credit(q, userId, mission.currency, mission.amount, `Mission: ${mission.title}`, `mission:${missionId}:${key}`);
    return { currency: mission.currency, amount: mission.amount };
  });
}

export async function leaderboard(db: Db, currency: "GM" | "STAR") {
  return db.q(
    `SELECT coalesce(u.display_name, 'Drop ' || substr(u.id::text,1,6)) AS name, sum(p.amount)::int AS total
     FROM points_ledger p JOIN users u ON u.id=p.user_id WHERE p.currency=$1 AND NOT u.banned
     GROUP BY u.id ORDER BY total DESC LIMIT 25`, [currency]);
}
