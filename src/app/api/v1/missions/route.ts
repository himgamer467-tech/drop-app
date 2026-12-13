import { z } from "zod";
import { body, route } from "@/server/http";
import { claimMission, leaderboard, listMissions } from "@/server/services/rewards";

export const GET = route("public", async ({ db, session }) => ({
  missions: await listMissions(db, session?.userId ?? null),
  leaders: { GM: await leaderboard(db, "GM"), STAR: await leaderboard(db, "STAR") },
}));

export const POST = route("user", async ({ req, db, session }) => {
  const { missionId } = await body(req, z.object({ missionId: z.uuid() }));
  return claimMission(db, session.userId, missionId);
});
