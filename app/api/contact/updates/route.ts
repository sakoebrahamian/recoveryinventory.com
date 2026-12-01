import { env } from "cloudflare:workers";
import { isContactVisitorToken } from "@/lib/contact";
import { contactResponse, readContactRequest } from "@/lib/contact-server";
import { getVisitorThread } from "@/lib/contact-store";

export async function POST(request: Request) {
  const input = await readContactRequest(request);
  if (!input || typeof input !== "object" || !("token" in input) || typeof input.token !== "string" || !isContactVisitorToken(input.token)) {
    return contactResponse({ error: "invalid" }, 404);
  }
  try {
    const ip = request.headers.get("cf-connecting-ip") ?? "local";
    const { success } = await env.CONTACT_RATE_LIMITER.limit({ key: `contact-updates:${ip}` });
    if (!success) return contactResponse({ error: "limited" }, 429);
    const thread = await getVisitorThread(input.token);
    return thread ? contactResponse(thread) : contactResponse({ error: "invalid" }, 404);
  } catch {
    console.error("Contact update could not be loaded.");
    return contactResponse({ error: "unavailable" }, 502);
  }
}
