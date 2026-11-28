import { finishOpenrouter } from "@/lib/auth/openrouter";
import { settingsRedirect } from "@/lib/auth/pkce";
export async function GET(request: Request) {
  const error = await finishOpenrouter(request);
  return settingsRedirect(request, error ? "error" : "connected", error ?? "openrouter");
}
