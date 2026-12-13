import { route } from "@/server/http";
import { checkIn, gmStatus } from "@/server/services/rewards";

export const GET = route("user", ({ db, session }) => gmStatus(db, session.userId));
export const POST = route("user", ({ db, session }) => checkIn(db, session.userId));
