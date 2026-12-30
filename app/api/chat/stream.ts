import { createModelCallToUIChunkTransform, type ModelCallStreamPart } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import { getRun } from "workflow/api";

export function chatStream(id: string, uiStartIndex = 0) {
  // A model event can produce several UI chunks. Skip only after conversion.
  const stream = getRun(id).getReadable<ModelCallStreamPart>().pipeThrough(
    createModelCallToUIChunkTransform({
      uiStartIndex,
      onError: () => "The assistant is unavailable. Please try again.",
    }),
  );

  return createUIMessageStreamResponse({
    stream,
    headers: { "x-workflow-run-id": id, "Cache-Control": "no-store" },
  });
}

export async function resumeChat(request: Request, id: string, flow: "chatFlow" | "adminChatFlow") {
  const index = Number(new URL(request.url).searchParams.get("startIndex"));

  if (!Number.isSafeInteger(index) || index < 0 || !/^wrun_[\w-]+$/.test(id)) {
    return new Response("Invalid stream request", { status: 400 });
  }

  const name = await getRun(id).workflowName.catch(() => null);
  if (!name?.endsWith("//" + flow)) return new Response("Stream not found", { status: 404 });
  return chatStream(id, index);
}
