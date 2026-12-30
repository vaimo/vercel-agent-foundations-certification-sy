import { resumeChat } from "../../stream";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return resumeChat(request, (await params).id, "chatFlow");
}
