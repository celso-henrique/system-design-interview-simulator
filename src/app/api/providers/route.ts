import { listStatuses } from "@/lib/llm/registry";
import { toUserMessage } from "@/lib/errors";
export async function GET() {
  try { return Response.json(await listStatuses()); }
  catch (error) { return Response.json({ error: toUserMessage(error) }, { status: 500 }); }
}
