import { createAgentUIStreamResponse, safeValidateUIMessages } from "ai";
import { z } from "zod";
import { shoppingAgent } from "@/lib/agent";
import { MAX_USER_TEXT_LENGTH } from "@/lib/chat-limits";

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

const isValidUserMessage = ({ parts }: ChatMessage) =>
  parts.every((part) => part.type === "text") &&
  parts.reduce((length, part) => length + (part.text?.length ?? 0), 0) <= MAX_USER_TEXT_LENGTH;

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
    !messages.every((message) => message.role !== "user" || isValidUserMessage(message))
  ) {
    return invalidRequest();
  }

  const history = await safeValidateUIMessages({ messages });
  if (!history.success) return invalidRequest();

  return createAgentUIStreamResponse({
    agent: shoppingAgent,
    uiMessages: history.data,
    onError: () => "The shopping assistant is unavailable. Please try again.",
  });
}
