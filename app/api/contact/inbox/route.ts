import { getAccount } from "@/lib/auth";
import { isContactVisitorToken } from "@/lib/contact";
import { contactResponse } from "@/lib/contact-server";
import { getMemberThread, listMemberThreads } from "@/lib/contact-store";

export async function GET(request: Request) {
  try {
    const account = await getAccount(request);
    if (!account) return contactResponse({ error: "sign_in" }, 401);
    const params = new URL(request.url).searchParams;
    const id = params.get("thread");
    if (id !== null) {
      const thread = isContactVisitorToken(id) ? await getMemberThread(account.id, id) : null;
      return thread ? contactResponse(thread) : contactResponse({ error: "invalid" }, 404);
    }
    return contactResponse(await listMemberThreads(account.id, params.get("before")));
  } catch {
    console.error("Member contact inbox could not be loaded.");
    return contactResponse({ error: "unavailable" }, 502);
  }
}
