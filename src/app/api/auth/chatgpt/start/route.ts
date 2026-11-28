import { startChatgpt } from "@/lib/auth/chatgpt";
import { canonicalRedirect, settingsRedirect } from "@/lib/auth/pkce";
export async function GET(request: Request) {
  try { return canonicalRedirect(request) ?? Response.redirect(await startChatgpt(request), 302); }
  catch { return settingsRedirect(request, "error", "chatgpt_error"); }
}
