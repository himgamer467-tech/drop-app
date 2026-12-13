import { databaseConfigured } from "@/server/db";
import { aiConfigured } from "@/server/services/ai";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok", service: "drop-app", network: "testnet", database: databaseConfigured(), ai: aiConfigured(), time: new Date().toISOString() });
}
