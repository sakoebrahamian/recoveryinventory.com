import { isAnalyticsOwner, jsonError, requireAccount, type Account } from "@/lib/auth";
import {
  accessEndFromDate, accountForAdmin, addJoinCode, canManageOrganization, createAdminInvite, createOrganization,
  managedOrganizations, removeAdmin, revokeJoinCode, updateOrganization, validProgramName, validSeatLimit,
} from "@/lib/organizations";

/** Program admin view. It returns seat counts and join codes: never members or entries. Only the site owner also sees each program's admin usernames. */
async function overview(account: Account) {
  const owner = isAnalyticsOwner(account);
  return { owner, organizations: await managedOrganizations(account.id, owner) };
}

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

export async function GET(request: Request) {
  try {
    const account = await requireAccount(request);
    return Response.json(await overview(account), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const account = await requireAccount(request);
    const owner = isAnalyticsOwner(account);
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) return failure("Invalid request.", 400);
    const now = Math.floor(Date.now() / 1000);

    if (body.action === "createCode" || body.action === "revokeCode") {
      if (!await canManageOrganization(account.id, owner, body.organizationId)) return failure("You cannot manage this program.", 403);
      const organizationId = body.organizationId as string;
      if (body.action === "createCode") {
        const code = await addJoinCode(organizationId, now);
        return Response.json({ ...await overview(account), code });
      }
      if (!await revokeJoinCode(organizationId, body.code, now)) return failure("That code was not found.", 404);
      return Response.json(await overview(account));
    }

    if (body.action === "removeAdmin") {
      if (!owner) return failure("Only the site owner can remove program admins.", 403);
      if (!await removeAdmin(body.organizationId, body.userId)) return failure("That admin was not found.", 404);
      return Response.json(await overview(account));
    }

    if (body.action === "createAdminInvite") {
      if (!owner) return failure("Only the site owner can invite program admins.", 403);
      if (!await canManageOrganization(account.id, owner, body.organizationId)) return failure("That program was not found.", 404);
      const invite = await createAdminInvite(body.organizationId as string, now);
      return Response.json({ ...await overview(account), invite });
    }

    if (body.action === "createOrganization" || body.action === "updateOrganization") {
      if (!owner) return failure("Only the site owner can set up programs.", 403);
      const seatLimit = validSeatLimit(body.seatLimit);
      if (!seatLimit) return failure("Enter a number of seats from 1 to 10,000.", 400);
      const accessEndsAt = accessEndFromDate(body.accessThrough);
      if (!accessEndsAt) return failure("Enter the last day of access as a date.", 400);
      const adminIdentifier = typeof body.admin === "string" ? body.admin.trim() : "";
      const adminUserId = adminIdentifier ? await accountForAdmin(adminIdentifier) : null;
      if (adminIdentifier && !adminUserId) return failure("No account uses that username or email.", 404);

      if (body.action === "createOrganization") {
        const name = validProgramName(body.name);
        if (!name) return failure("Enter the program's name (up to 120 characters).", 400);
        const created = await createOrganization({ name, seatLimit, accessEndsAt, adminUserId }, now);
        return Response.json({ ...await overview(account), code: created.code });
      }
      if (typeof body.organizationId !== "string" || !await updateOrganization(body.organizationId, { seatLimit, accessEndsAt, adminUserId }, now)) {
        return failure("That program was not found.", 404);
      }
      return Response.json(await overview(account));
    }

    return failure("Unknown action.", 400);
  } catch (error) {
    return jsonError(error);
  }
}
