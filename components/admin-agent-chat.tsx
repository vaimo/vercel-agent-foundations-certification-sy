"use client";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { useState } from "react";
import { BashToolResult, type AdminMessage } from "@/components/bash-tool-result";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";

const SUGGESTIONS = [
  "Show me low-stock items",
  "What were yesterday's top sellers?",
  "Summarize this week's revenue",
];

export function AdminAgentChat() {
  const [input, setInput] = useState("");

  const { messages, setMessages, clearError, sendMessage, status, error, regenerate } = useChat<AdminMessage>({
    transport: new WorkflowChatTransport<AdminMessage>({ api: "/admin/api/chat" }),
  });
  const busy = status === "submitted" || status === "streaming";

  function ask(text: string) {
    if (busy || !text.trim()) return;
    setInput("");
    void sendMessage({ text: text.trim() });
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Conversation className="flex-1">
        <ConversationContent>
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <MessageContent>
                {message.parts.map((part, index) =>
                  part.type === "text" ? <MessageResponse key={index}>{part.text}</MessageResponse>
                  : part.type === "tool-bash" ? <BashToolResult key={index} part={part} />
                  : null
                )}
              </MessageContent>
            </Message>
          ))}
          {busy && <p role="status" className="text-sm text-muted-foreground">Checking store data…</p>}
          {error && (
            <p role="alert">
              Couldn’t load the answer.{" "}
              <button className="underline" onClick={() => void regenerate()}>Try again</button>
            </p>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex flex-col gap-3 border-t p-3">
        <Suggestions>
          {messages.length > 0 && (
            <Suggestion
              suggestion="New chat"
              disabled={busy}
              onClick={() => {
                setMessages([]);
                setInput("");
                clearError();
              }}
            />
          )}
          {SUGGESTIONS.map((s) => (
            <Suggestion key={s} suggestion={s} onClick={ask} disabled={busy} />
          ))}
        </Suggestions>
        <PromptInput onSubmit={() => ask(input)}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the admin agent…"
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
