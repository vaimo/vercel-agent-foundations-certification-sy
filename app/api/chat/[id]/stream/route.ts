import { chatStream } from "../../stream";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const index = Number(new URL(request.url).searchParams.get("startIndex"));

  if (!Number.isSafeInteger(index) || index < 0 || !/^wrun_[\w-]+$/.test(id)) {
    return new Response("Invalid stream request", { status: 400 });
  }

  return chatStream(id, index);
}
