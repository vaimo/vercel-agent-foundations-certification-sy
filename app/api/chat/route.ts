import { readChat } from "@/lib/chat-request";
import { start } from "workflow/api";
import { shoppingTools } from "@/lib/tools";
import { chatFlow } from "@/lib/workflows/chat-flow";
import { chatStream } from "./stream";

export async function POST(request: Request) {
  const messages = await readChat(request, shoppingTools);

  if (!messages) {
    return new Response("Invalid chat request", { status: 400 });
  }

  const run = await start(chatFlow, [messages]);

  return chatStream(run.runId);
}
