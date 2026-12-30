import { convertToModelMessages, safeValidateUIMessages, type ToolSet } from "ai";
import { z } from "zod";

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

export async function readChat(request: Request, tools: ToolSet) {
  const input = chatRequest.safeParse(await request.json().catch(() => null));
  if (!input.success) return null;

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
    return null;
  }

  const history = await safeValidateUIMessages({ messages, tools });

  if (!history.success) return null;

  return convertToModelMessages(history.data);
}
