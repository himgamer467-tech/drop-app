import { z } from "zod";
import { listingInput } from "@/lib/listing";
import { body, hostOf, route } from "@/server/http";
import { developerDashboard, saveDeveloper, submitListing } from "@/server/services/listings";

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("profile"), name: z.string().trim().min(2).max(40), bio: z.string().trim().max(300), website: z.url().startsWith("https://").max(200).optional().or(z.literal("")) }),
  z.object({ action: z.literal("submit"), listingId: z.uuid().optional(), listing: listingInput }),
]);

export const GET = route("user", ({ db, session }) => developerDashboard(db, session.userId));

export const POST = route("user", async ({ req, db, session }) => {
  const data = await body(req, input);
  if (data.action === "profile") return saveDeveloper(db, session.userId, data);
  return submitListing(db, session.userId, data.listing, hostOf(req), data.listingId);
});
