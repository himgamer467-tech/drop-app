import "server-only";
import { z } from "zod";
import { getDb, type Db } from "./db";
import { ApiError } from "./errors";
import { getSession, type Session } from "./session";

export async function rateLimit(db: Db, key: string, limit: number, seconds: number) {
  const window = Math.floor(Date.now() / 1000 / seconds);
  const [row] = await db.q<{ count: number }>(
    `INSERT INTO rate_limits (key, window_start, count) VALUES ($1,$2,1)
     ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`, [`${key}:${seconds}`, window]);
  if (row.count > limit) throw new ApiError(429, "Too many requests. Try again later.");
}

/** Behind Vercel the first forwarded address is set by the platform. Other hosts must overwrite this header. */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

export function hostOf(req: Request) {
  return req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
}

function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== hostOf(req)) throw new ApiError(403, "Cross-origin request refused.");
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const text = await req.text();
  if (text.length > 40_000) throw new ApiError(413, "Request is too large.");
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid JSON.");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ApiError(400, `${issue.path.join(".") || "input"}: ${issue.message}`);
  }
  return result.data;
}

type Ctx = { req: Request; db: Db; session: Session | null };

/** Shared wrapper: same-origin check on writes, rate limit, auth level and error shape. */
export function route(auth: "public" | "user" | "admin", fn: (ctx: Ctx & { session: Session }) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      const write = req.method !== "GET";
      if (write) assertSameOrigin(req);
      const db = await getDb();
      if (write) await rateLimit(db, `ip:${clientIp(req)}`, 60, 60);
      const session = await getSession();
      if (auth !== "public" && !session) throw new ApiError(401, "Sign in with your wallet first.");
      if (auth === "admin" && !session?.isAdmin) throw new ApiError(403, "Admins only.");
      return Response.json((await fn({ req, db, session: session! })) ?? { ok: true });
    } catch (error) {
      if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
      console.error(error);
      return Response.json({ error: "Something went wrong." }, { status: 500 });
    }
  };
}
