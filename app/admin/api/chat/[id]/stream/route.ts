import { resumeChat } from "@/app/api/chat/stream";
import { isAdmin } from "@/lib/admin-session";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });

  return resumeChat(request, (await params).id, "adminChatFlow");
}
