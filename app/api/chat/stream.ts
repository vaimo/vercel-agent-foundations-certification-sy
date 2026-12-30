import { createModelCallToUIChunkTransform, type ModelCallStreamPart } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import { getRun } from "workflow/api";

export function chatStream(id: string, uiStartIndex = 0) {
  // A model event can produce several UI chunks. Skip only after conversion.
  const stream = getRun(id).getReadable<ModelCallStreamPart>().pipeThrough(
    createModelCallToUIChunkTransform({
      uiStartIndex,
      onError: () => "The shopping assistant is unavailable. Please try again.",
    }),
  );

  return createUIMessageStreamResponse({
    stream,
    headers: { "x-workflow-run-id": id, "Cache-Control": "no-store" },
  });
}
