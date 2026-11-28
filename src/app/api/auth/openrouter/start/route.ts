import { startOpenrouter } from "@/lib/auth/openrouter";
import { canonicalRedirect, settingsRedirect } from "@/lib/auth/pkce";
export async function GET(request: Request) {
  try { return canonicalRedirect(request) ?? Response.redirect(startOpenrouter(request), 302); }
  catch { return settingsRedirect(request, "error", "openrouter_error"); }
}
