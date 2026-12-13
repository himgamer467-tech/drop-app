import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { databaseConfigured, getDb, type Db } from "./db";

export const COOKIE = "drop_session";
const DAYS = 7;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type Session = { userId: string; address: string; name: string | null; isAdmin: boolean };

/** Admin rights come only from the server environment, checked against the signed-in wallet. */
export function isAdminAddress(address: string) {
  return (process.env.ADMIN_ADDRESSES ?? "").toLowerCase().split(",").map((a) => a.trim()).includes(address);
}

export async function createSession(db: Db, userId: string, address: string) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await db.q("INSERT INTO sessions (token_hash, user_id, address, expires_at) VALUES ($1,$2,$3,$4)", [hash(token), userId, address, expires]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.DROP_LOCAL_DB !== "1", path: "/", expires });
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !databaseConfigured()) return null;
  const db = await getDb();
  const [row] = await db.q<{ user_id: string; address: string; display_name: string | null }>(
    `SELECT s.user_id, s.address, u.display_name FROM sessions s JOIN users u ON u.id=s.user_id
     WHERE s.token_hash=$1 AND s.expires_at > now() AND NOT u.banned`, [hash(token)]);
  return row ? { userId: row.user_id, address: row.address, name: row.display_name, isAdmin: isAdminAddress(row.address) } : null;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token && databaseConfigured()) await (await getDb()).q("DELETE FROM sessions WHERE token_hash=$1", [hash(token)]);
  jar.delete(COOKIE);
}
