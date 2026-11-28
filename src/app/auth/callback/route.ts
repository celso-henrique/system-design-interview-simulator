import { finishChatgpt } from "@/lib/auth/chatgpt";
import { settingsRedirect } from "@/lib/auth/pkce";
export async function GET(request: Request) {
  const error = await finishChatgpt(request);
  return settingsRedirect(request, error ? "error" : "connected", error ?? "chatgpt");
}
