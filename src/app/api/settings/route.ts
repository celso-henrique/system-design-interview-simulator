import { SettingsSchema, getSettings, saveSettings } from "@/lib/store/settings";
import { dataDir } from "@/lib/store/paths";
import { toUserMessage } from "@/lib/errors";
export async function GET() {
  try { return Response.json({ settings: await getSettings(), dataDir: dataDir() }); }
  catch (error) { return Response.json({ error: toUserMessage(error) }, { status: 500 }); }
}
export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = SettingsSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.message }, { status: 400 });
  try { return Response.json({ settings: await saveSettings(parsed.data), dataDir: dataDir() }); }
  catch (error) { return Response.json({ error: toUserMessage(error) }, { status: 500 }); }
}
