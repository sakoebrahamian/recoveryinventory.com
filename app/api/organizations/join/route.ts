import { jsonError, requireAccount } from "@/lib/auth";
import { joinOrganization, leaveOrganization, type JoinError } from "@/lib/organizations";

const joinErrors: Record<JoinError, { message: string; status: number }> = {
  invalid_code: { message: "That program code was not recognized. Check it and try again.", status: 400 },
  expired: { message: "This program's access has ended. Ask your program for a new code.", status: 409 },
  full: { message: "All of this program's seats are in use. Ask your program to add seats.", status: 409 },
  other_program: { message: "Your account is already linked to another program. Leave it first, then try again.", status: 409 },
};

export async function POST(request: Request) {
  try {
    const account = await requireAccount(request);
    const body = await request.json().catch(() => null) as { code?: unknown } | null;
    const result = await joinOrganization(account.id, body?.code, Math.floor(Date.now() / 1000));
    if (!result.ok) {
      const { message, status } = joinErrors[result.error];
      return Response.json({ error: message, code: result.error }, { status });
    }
    return Response.json({ organizationName: result.name, organizationAccessEndsAt: result.accessEndsAt });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const account = await requireAccount(request);
    return Response.json({ left: await leaveOrganization(account.id) });
  } catch (error) {
    return jsonError(error);
  }
}
