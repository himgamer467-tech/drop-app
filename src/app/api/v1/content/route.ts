import { getHomeContent } from "@/server/content";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await getHomeContent());
}
