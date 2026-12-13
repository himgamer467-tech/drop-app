import { route } from "@/server/http";
import { searchListings } from "@/server/services/listings";

export const GET = route("public", async ({ req, db, session }) => {
  const p = new URL(req.url).searchParams;
  const mine = p.get("mine");
  return searchListings(db, {
    kind: p.get("kind") === "game" ? "game" : "mini_app",
    q: p.get("q")?.slice(0, 60) || undefined,
    category: p.get("category") || undefined,
    sort: p.get("sort") || undefined,
    mine: mine === "favorites" || mine === "recent" ? mine : undefined,
    userId: session?.userId,
  });
});
