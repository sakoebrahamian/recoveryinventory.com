/** Program join codes, shared by the server and the browser. */

// No 0/O, 1/I/L: codes are read aloud and typed from paper.
export const JOIN_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const JOIN_CODE_LENGTH = 12;

export function normalizeJoinCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.normalize("NFKC").toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== JOIN_CODE_LENGTH) return null;
  return [...code].every((character) => JOIN_CODE_ALPHABET.includes(character)) ? code : null;
}

export function formatJoinCode(code: string): string {
  return code.match(/.{1,4}/g)?.join("-") ?? code;
}

/** Where to send someone who arrived with a program code, once they are signed in. */
export function programJoinPath(code: string, language: string): string {
  return `/app/subscription?code=${encodeURIComponent(formatJoinCode(code))}&lang=${encodeURIComponent(language)}`;
}

/** Admin invite links carry a random 32-character token. */
export function normalizeAdminInvite(input: unknown): string | null {
  return typeof input === "string" && /^[A-Za-z0-9_-]{32}$/.test(input) ? input : null;
}

/** Where to send someone who arrived with an admin invite, once they are signed in. */
export function adminInvitePath(token: string, language: string): string {
  return `/app/organization?invite=${encodeURIComponent(token)}&lang=${encodeURIComponent(language)}`;
}
