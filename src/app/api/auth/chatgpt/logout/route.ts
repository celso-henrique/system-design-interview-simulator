import { logoutChatgpt } from "@/lib/auth/chatgpt";
export async function POST() { return Response.json({ revoked: await logoutChatgpt() }); }
