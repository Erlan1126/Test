import { endSession } from "@/lib/auth.ts";
import { handle, preflight } from "@/lib/http.ts";

export const OPTIONS = preflight;
export const POST = handle(async () => { await endSession(); });
