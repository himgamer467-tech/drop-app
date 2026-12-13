import { z } from "zod";
import { body, rateLimit, route } from "@/server/http";
import { aiConfigured, complete } from "@/server/services/ai";

export async function GET() {
  return Response.json({ configured: aiConfigured() });
}

export const POST = route("user", async ({ req, db, session }) => {
  const { mode, messages } = await body(req, z.object({
    mode: z.enum(["assistant", "developer"]),
    messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) })).min(1).max(12),
  }));
  await rateLimit(db, `ai:${session.userId}`, 30, 86_400);
  return { reply: await complete(mode, messages) };
});
