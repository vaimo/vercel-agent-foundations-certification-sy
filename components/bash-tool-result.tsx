import type { InferUITools, UIMessage } from "ai";
import type { adminTools } from "@/lib/admin-tools";

export type AdminMessage = UIMessage<never, never, InferUITools<typeof adminTools>>;
type BashPart = Extract<AdminMessage["parts"][number], { type: "tool-bash" }>;

export function BashToolResult({ part }: { part: BashPart }) {
  const output = part.state === "output-available" ? part.output : undefined;
  const failed = part.state === "output-error" || (output && ("error" in output || output.exitCode !== 0));
  const text = output && ("error" in output ? output.error : output.stdout + output.stderr);

  return (
    <div className="w-full overflow-hidden rounded-lg border text-xs">
      <p role="status" className="border-b px-3 py-2 font-medium">
        {failed ? "Command failed" : output ? "Command finished" : "Running command…"}
      </p>
      <pre className="max-h-32 overflow-auto px-3 py-2">{part.input?.command}</pre>
      {text && <pre className="max-h-48 overflow-auto border-t bg-muted px-3 py-2">{text}</pre>}
    </div>
  );
}
