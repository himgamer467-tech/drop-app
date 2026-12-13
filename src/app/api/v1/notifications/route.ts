import { route } from "@/server/http";

/** Derived from the reward ledger and review results, so nothing extra has to be stored. */
export const GET = route("user", ({ db, session }) => db.q(
  `SELECT 'p' || id AS id, '+' || amount || ' ' || currency AS title, reason AS detail, created_at FROM points_ledger WHERE user_id=$1
   UNION ALL
   SELECT 'v' || v.id, l.name || ': ' || v.status, v.review_note, v.created_at FROM listing_versions v
     JOIN listings l ON l.id=v.listing_id WHERE l.developer_id=$1 AND v.status <> 'pending'
   ORDER BY created_at DESC LIMIT 30`, [session.userId]));
