"use client";

import { ChatWelcome } from "@/components/chat-welcome";
import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { ChatToolResult } from "@/components/chat-tool-result";
import type { ShoppingMessage } from "@/lib/agent";

const storageKey = "shopping-chat";
type SavedChat = { id?: string; messages: ShoppingMessage[] };

export function AgentChat() {
  const [input, setInput] = useState("");

  const [saved] = useState<SavedChat>(() => {
    return JSON.parse(sessionStorage.getItem(storageKey) ?? "null") ?? { messages: [] };
  });
  const { messages, sendMessage, status, error, regenerate } = useChat<ShoppingMessage>({
    id: saved.id,
    messages: saved.messages,
    resume: Boolean(saved.id),
    transport: new WorkflowChatTransport<ShoppingMessage>({
      api: "/api/chat",
      onChatSendMessage(response, { messages }) {
        const id = response.headers.get("x-workflow-run-id");
        sessionStorage.setItem(storageKey, JSON.stringify({ id, messages }));
      },
    }),
    onFinish({ messages, isAbort, isDisconnect, isError }) {
      if (!isAbort && !isDisconnect && !isError) {
        sessionStorage.setItem(storageKey, JSON.stringify({ messages }));
      }
    },
  });
  const busy = status === "submitted" || status === "streaming";

  const ask = (prompt: string) => {
    const text = prompt.trim();
    if (!text || busy) return;
    setInput("");
    void sendMessage({ text });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent className="min-h-full">
          {!messages.length && !busy && !error && (
            <ChatWelcome agent="shopping" onSelect={ask} />
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent className={message.role === "assistant" ? "w-full" : undefined}>
                {message.parts.map((part, index) =>
                  part.type === "text" ? (
                    <MessageResponse key={index}>{part.text}</MessageResponse>
                  ) : (
                    <ChatToolResult key={index} part={part} />
                  ),
                )}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && <p role="status">Thinking…</p>}
          {error && (
            <p role="alert">
              Couldn’t get a response.{" "}
              <button type="button" className="underline" onClick={() => void regenerate()}>
                Try again
              </button>
            </p>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t p-3">
        <PromptInput onSubmit={() => ask(input)}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the agent"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit status={status} disabled={busy || !input.trim()} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
