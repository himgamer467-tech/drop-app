import { z } from "zod";
import { body, hostOf, route } from "@/server/http";
import { createChallenge } from "@/server/services/auth";

export const POST = route("public", async ({ req, db }) => {
  const { address } = await body(req, z.object({ address: z.string().max(80) }));
  return createChallenge(db, address, hostOf(req));
});
