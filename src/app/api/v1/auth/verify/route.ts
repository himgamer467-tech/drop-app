import { z } from "zod";
import { body, route } from "@/server/http";
import { createSession, destroySession } from "@/server/session";
import { verifyChallenge } from "@/server/services/auth";

export const POST = route("public", async ({ req, db, session }) => {
  const input = await body(req, z.object({
    nonce: z.string().max(64), signature: z.string().max(5000), link: z.boolean().optional(), referralCode: z.string().max(20).optional(),
  }));
  const { userId, address } = await verifyChallenge(db, { ...input, currentUserId: input.link ? session?.userId : null });
  await destroySession();
  await createSession(db, userId, address);
});
