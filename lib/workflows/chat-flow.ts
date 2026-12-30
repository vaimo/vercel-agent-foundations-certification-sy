import type { ModelMessage } from "ai";
import type { ModelCallStreamPart } from "@ai-sdk/workflow";
import { getWritable } from "workflow";
import { shoppingAgent } from "@/lib/agent";

export async function chatFlow(messages: ModelMessage[]) {
  "use workflow";

  await shoppingAgent.stream({
    messages,
    writable: getWritable<ModelCallStreamPart>(),
  });
}
