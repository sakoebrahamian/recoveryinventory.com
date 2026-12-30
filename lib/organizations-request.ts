/** Builds the owner's email from the "For Organizations" form. Kept within the contact service's limits. */
export function organizationRequestSubject(name: string): string {
  return `Free pilot request: ${name.replace(/[\p{Cc}\s]+/gu, " ").trim()}`.slice(0, 160).trim();
}

export function organizationRequestMessage(request: { name: string; type: string; seats: string; message: string }): string {
  return [
    `Organization: ${request.name}`,
    `Type: ${request.type}`,
    `Seats: about ${request.seats}`,
    ...(request.message ? ["", request.message] : []),
  ].join("\n");
}
