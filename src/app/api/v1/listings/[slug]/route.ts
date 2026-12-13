import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
import { body, rateLimit, route } from "@/server/http";
import { ApiError } from "@/server/errors";
import { getListing, recordPlay, report, review, submitScore, toggle } from "@/server/services/listings";

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("upvote") }),
  z.object({ action: z.literal("favorite") }),
  z.object({ action: z.literal("play") }),
  z.object({ action: z.literal("review"), rating: z.number().int().min(1).max(5), body: z.string().trim().max(500) }),
  z.object({ action: z.literal("report"), reason: z.string().trim().min(5).max(500) }),
  z.object({ action: z.literal("score"), score: z.number().int().min(0).max(1_000_000_000) }),
]);

const slugOf = (req: Request) => decodeURIComponent(new URL(req.url).pathname.split("/").pop()!);

export const GET = route("public", ({ req, db, session }) => getListing(db, slugOf(req), session?.userId ?? null));

export const POST = route("public", async ({ req, db, session }) => {
  const input = await body(req, action);
  const slug = slugOf(req);
  if (input.action === "play") {
    const jar = await cookies();
    let visitor = jar.get("drop_visitor")?.value;
    if (!visitor || visitor.length > 40) {
      visitor = randomUUID();
      jar.set("drop_visitor", visitor, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 31_536_000 });
    }
    return recordPlay(db, slug, session?.userId ?? null, session?.userId ?? visitor);
  }
  if (!session) throw new ApiError(401, "Sign in with your wallet first.");
  await rateLimit(db, `user:${session.userId}:${input.action}`, 20, 60);
  switch (input.action) {
    case "upvote": return toggle(db, "upvotes", slug, session.userId);
    case "favorite": return toggle(db, "favorites", slug, session.userId);
    case "review": return review(db, slug, session.userId, input.rating, input.body);
    case "report": return report(db, slug, session.userId, input.reason);
    case "score": return submitScore(db, slug, session.userId, input.score);
  }
});
