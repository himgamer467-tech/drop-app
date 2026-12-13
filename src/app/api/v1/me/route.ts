import { z } from "zod";
import { databaseConfigured, getDb } from "@/server/db";
import { body, route } from "@/server/http";
import { destroySession, getSession } from "@/server/session";

export async function GET() {
  if (!databaseConfigured()) return Response.json({ available: false, user: null });
  try {
    const session = await getSession();
    if (!session) return Response.json({ available: true, user: null });
    const db = await getDb();
    const wallets = await db.q<{ address: string }>("SELECT address FROM wallets WHERE user_id=$1", [session.userId]);
    const [me] = await db.q<{ referral_code: string }>("SELECT referral_code FROM users WHERE id=$1", [session.userId]);
    return Response.json({ available: true, user: { ...session, wallets: wallets.map((w) => w.address), referralCode: me.referral_code } });
  } catch (error) {
    console.error(error);
    return Response.json({ available: false, user: null });
  }
}

export const PATCH = route("user", async ({ req, db, session }) => {
  const { name } = await body(req, z.object({ name: z.string().trim().min(2).max(24).regex(/^[\p{L}\p{N} _.-]+$/u, "Letters and numbers only") }));
  await db.q("UPDATE users SET display_name=$2 WHERE id=$1", [session.userId, name]);
});

export const DELETE = route("public", async () => destroySession());
