import "server-only";
import { databaseConfigured, getDb } from "./db";
import { searchListings } from "./services/listings";

export type FeaturedItem = { id: string; title: string; subtitle: string; href: string };
export type HomeContent = Record<"campaigns" | "miniApps" | "games" | "missions" | "announcements", FeaturedItem[]>;

const empty: HomeContent = { campaigns: [], miniApps: [], games: [], missions: [], announcements: [] };

/** Admin-managed Home content, read live from the database. */
export async function getHomeContent(): Promise<HomeContent> {
  if (!databaseConfigured()) return empty;
  try {
    const db = await getDb();
    const items = (section: string) => db.q<FeaturedItem>(
      "SELECT id, title, subtitle, href FROM content_items WHERE section=$1 AND active ORDER BY created_at DESC LIMIT 6", [section]);
    const listings = async (kind: string, sort: string) => (await searchListings(db, { kind, sort })).slice(0, 6).map((l) => ({
      id: l.id, title: l.name, subtitle: `${l.category} · ${l.developer}`, href: `/${kind === "game" ? "games" : "mini-apps"}/${l.slug}`,
    }));
    const missions = await db.q<FeaturedItem>(
      `SELECT id, title, amount || ' ' || currency AS subtitle, '/missions' AS href FROM missions
       WHERE active AND period='monthly' AND (starts_at IS NULL OR starts_at<=now()) AND (ends_at IS NULL OR ends_at>now()) LIMIT 6`);
    return {
      campaigns: await items("campaigns"), announcements: await items("announcements"),
      miniApps: await listings("mini_app", "featured"), games: await listings("game", "trending"), missions,
    };
  } catch (error) {
    console.error("home content", error);
    return empty;
  }
}
