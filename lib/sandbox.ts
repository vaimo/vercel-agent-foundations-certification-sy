import { Sandbox } from "@vercel/sandbox";
import { getWorkflowMetadata } from "workflow";

export function getSandbox() {
  return Sandbox.getOrCreate({
    name: `ship-shop-admin-${process.env.VERCEL_ENV || "development"}`,
    persistent: true,
    networkPolicy: "deny-all",
  });
}

function runDirectory() {
  return `data/${getWorkflowMetadata().workflowRunId}`;
}

export class SandboxWriteError extends Error {}

export async function saveData(id: string, data: unknown) {
  const path = `${runDirectory()}/${encodeURIComponent(id)}.json`;
  try {
    const sandbox = await getSandbox();
    await sandbox.writeFiles([{ path, content: Buffer.from(JSON.stringify(data)) }]);
    return path;
  } catch {
    throw new SandboxWriteError("Could not save data for analysis.");
  }
}

export async function clearAnalysisData() {
  "use step";
  const sandbox = await getSandbox();
  await sandbox.fs.rm(runDirectory(), { recursive: true, force: true });
}

// Shared by the store's admin conversations, outside the per-run data directory.
const memoryFile = "admin-memory.jsonl";

export async function readAdminMemory() {
  "use step";

  const sandbox = await getSandbox();
  const file = await sandbox.readFileToBuffer({ path: memoryFile });
  const notes = new Map<string, string>();

  for (const line of (file?.toString("utf8") ?? "").split("\n")) {
    if (!line.trim()) continue;
    const { key, value } = JSON.parse(line);
    if (typeof key === "string" && typeof value === "string") notes.set(key, value);
  }

  return Object.fromEntries(notes);
}

export async function saveAdminMemory(key: string, value: string) {
  const sandbox = await getSandbox();
  await sandbox.fs.appendFile(memoryFile, JSON.stringify({ key, value }) + "\n");
}
