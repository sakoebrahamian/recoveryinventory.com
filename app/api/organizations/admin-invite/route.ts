import { jsonError, requireAccount } from "@/lib/auth";
import { acceptAdminInvite, adminInviteProgram, type AdminInviteError } from "@/lib/organizations";

const statusFor = (error: AdminInviteError) => error === "invalid_invite" ? 404 : 410;

/** Names the program an admin invite is for. The token is the secret, so no sign-in is needed to see the name. */
export async function GET(request: Request) {
  try {
    const result = await adminInviteProgram(new URL(request.url).searchParams.get("token"), Math.floor(Date.now() / 1000));
    if (!result.ok) return Response.json({ code: result.error }, { status: statusFor(result.error), headers: { "cache-control": "no-store" } });
    return Response.json({ organizationName: result.name }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}

/** Accepts an admin invite for the signed-in account. Each invite works once. */
export async function POST(request: Request) {
  try {
    const account = await requireAccount(request);
    const body = await request.json().catch(() => null) as { token?: unknown } | null;
    const result = await acceptAdminInvite(body?.token, account.id, Math.floor(Date.now() / 1000));
    if (!result.ok) return Response.json({ code: result.error }, { status: statusFor(result.error) });
    return Response.json({ organizationName: result.name });
  } catch (error) {
    return jsonError(error);
  }
}
