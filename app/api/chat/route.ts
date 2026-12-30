import { convertToModelMessages, safeValidateUIMessages } from "ai";
import { z } from "zod";
import { start } from "workflow/api";
import { shoppingTools } from "@/lib/tools";
import { chatFlow } from "@/lib/workflows/chat-flow";
import { chatStream } from "./stream";

// Only the envelope is checked here; `safeValidateUIMessages` checks the parts.
const chatRequest = z.object({
  messages: z.array(z.looseObject({
    role: z.enum(["user", "assistant"]),
    parts: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })),
  })).min(1),
});

type ChatMessage = z.infer<typeof chatRequest>["messages"][number];

const hasContent = ({ parts }: ChatMessage) =>
  parts.some((part) => part.type.startsWith("tool-") || (part.type === "text" && part.text?.trim()));

const isTextOnly = ({ parts }: ChatMessage) => parts.every((part) => part.type === "text");

const invalidRequest = () => new Response("Invalid chat request", { status: 400 });

export async function POST(request: Request) {
  const input = chatRequest.safeParse(await request.json().catch(() => null));
  if (!input.success) return invalidRequest();

  // A failed reply can leave an empty assistant message in the history.
  const messages = input.data.messages.filter(
    (message) => message.role === "user" || hasContent(message),
  );
  const last = messages.at(-1);
  if (
    last?.role !== "user" ||
    !hasContent(last) ||
    !messages.every((message) => message.role !== "user" || isTextOnly(message))
  ) {
    return invalidRequest();
  }

  const history = await safeValidateUIMessages({ messages, tools: shoppingTools });
  if (!history.success) return invalidRequest();

  const run = await start(chatFlow, [await convertToModelMessages(history.data)]);
  return chatStream(run.runId);
}
