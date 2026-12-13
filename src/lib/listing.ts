import { z } from "zod";

export const categories = ["DeFi", "Gaming", "NFTs", "Social", "AI", "Tools", "Education", "Finance", "Community", "Arcade", "Puzzle"] as const;
export const permissions = ["identity", "wallet_address"] as const;

/** Third-party apps must live on a public HTTPS origin that is not this app's. */
export function isSafeAppUrl(value: string, ownHost?: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return url.protocol === "https:" && !url.username && !url.password && host.includes(".") && !host.endsWith(".") &&
    !/^[\d.]+$/.test(host) && !host.startsWith("[") && !host.endsWith(".local") && !host.endsWith(".localhost") &&
    host !== ownHost?.split(":")[0].toLowerCase();
}

const httpsUrl = z.url().max(300).refine((u) => u.startsWith("https://"), "Must be an https URL");

export const listingInput = z.object({
  kind: z.enum(["game", "mini_app"]),
  name: z.string().trim().min(2).max(40),
  category: z.enum(categories),
  description: z.string().trim().min(20).max(2000),
  url: httpsUrl,
  icon_url: httpsUrl.optional().or(z.literal("")),
  screenshots: z.array(httpsUrl).max(5).default([]),
  version: z.string().trim().regex(/^\d+\.\d+\.\d+$/, "Use a version like 1.0.0"),
  permissions: z.array(z.enum(permissions)).default([]),
});
export type ListingInput = z.infer<typeof listingInput>;
