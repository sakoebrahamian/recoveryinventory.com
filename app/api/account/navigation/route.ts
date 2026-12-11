import { getAccount, hasActiveMembership, jsonError } from "@/lib/auth";
import { supportedLanguage } from "@/lib/languages";

const headers = { "cache-control": "private, no-store" };

// Public pages need only the appropriate links, never the profile or journal history.
export async function GET(request: Request) {
  try {
    const account = await getAccount(request);
    const url = new URL(request.url);
    const to = url.searchParams.get("to");
    // A tap before the page finishes checking the session must also work.
    if (to === "recover" || to === "join") {
      const lang = supportedLanguage(url.searchParams.get("lang"));
      const path = account ? "/app" : "/" + to;
      const location = path + (lang ? "?lang=" + lang : "");
      return new Response(null, { status: 303, headers: { ...headers, location } });
    }
    return Response.json({
      signedIn: Boolean(account),
      showSubscribe: !account || !hasActiveMembership(account),
    }, { headers });
  } catch (error) {
    const response = jsonError(error);
    response.headers.set("cache-control", headers["cache-control"]);
    return response;
  }
}
