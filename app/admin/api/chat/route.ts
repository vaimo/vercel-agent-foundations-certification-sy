import { start } from "workflow/api";
import { chatStream } from "@/app/api/chat/stream";
import { isAdmin } from "@/lib/admin-session";
import { adminTools } from "@/lib/admin-tools";
import { readChat } from "@/lib/chat-request";
import { adminChatFlow } from "@/lib/workflows/admin-chat-flow";

export async function POST(request: Request) {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const messages = await readChat(request, adminTools);
  if (!messages) return new Response("Invalid chat request", { status: 400 });
  const run = await start(adminChatFlow, [messages]);
  return chatStream(run.runId);
}
