import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createServer } from "vite";

const server = await createServer({ configFile: false, appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { "@": path.resolve(".") } } });
try {
  const [{ languages }, { organizationsCopy }, links, { organizationTypes }, request, contact, { pageFromPath }] = await Promise.all([
    "/lib/languages.ts", "/lib/organizations-content.ts", "/lib/organizations-page.ts", "/lib/organizations-types.ts", "/lib/organizations-request.ts", "/lib/contact.ts", "/lib/site-analytics-classify.ts",
  ].map((file) => server.ssrLoadModule(file)));

  // Shape, so no language is missing a card, step, question or option.
  const shape = (value) => Array.isArray(value) ? value.map(shape) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)])) : typeof value;
  const strings = (value) => typeof value === "string" ? [value] : Object.values(value).flatMap(strings);
  const latin = (text) => text.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
  for (const language of languages) {
    const copy = organizationsCopy[language];
    assert.deepEqual(shape(copy), shape(organizationsCopy.en), `${language}: different sections`);
    assert.equal(copy.form.types.length, organizationTypes.length);
    assert.ok(strings(copy).every((text) => text.trim() && !text.includes("—")), `${language}: empty text or em dash`);
    if (language !== "en") {
      const english = new Set(strings(organizationsCopy.en));
      assert.deepEqual(strings(copy).filter((text) => english.has(text)), [], `${language}: untranslated text`);
    }
    // The offer must be the same in every language.
    const [small, large] = copy.priceRows.map((row) => latin(row.join(" ")));
    for (const amount of ["10", "49", "15", "20", "300"]) assert.ok(small.includes(amount), `${language}: ${amount} missing from the first price row`);
    for (const amount of ["50", "12", "600"]) assert.ok(large.includes(amount), `${language}: ${amount} missing from the second price row`);
    for (const text of [copy.note, copy.description, links.organizationsLinkCopy[language].teaser]) assert.ok(latin(text).includes("60"), `${language}: pilot length`);
    assert.ok(latin(copy.priceNote).includes("10"), `${language}: seat minimum`);
    assert.ok(latin(copy.faq[3][1]).includes("988"), `${language}: crisis line`);
    assert.equal(pageFromPath(links.organizationsRoutes[language]).page, "organizations");
  }
  assert.equal(pageFromPath("/app/organization"), null, "seat management is never counted");

  // The longest request the form allows must still fit the contact service.
  assert.equal(request.organizationRequestSubject("  Oak\n House "), "Free pilot request: Oak House");
  assert.ok(request.organizationRequestSubject("x".repeat(120)).length <= contact.contactSubjectLimit);
  const longest = request.organizationRequestMessage({ name: "x".repeat(120), type: organizationTypes[5], seats: "10000", message: "x".repeat(3000) });
  assert.ok(longest.length <= contact.contactMessageLimit);
  assert.equal(request.organizationRequestMessage({ name: "Oak House", type: "Sober living home", seats: "12", message: "" }), "Organization: Oak House\nType: Sober living home\nSeats: about 12");

  // The page's full copy stays out of files loaded on every page.
  for (const file of ["site-header", "site-footer", "pricing", "contact-page", "organizations-request-form"]) {
    assert.doesNotMatch(fs.readFileSync(`components/recovery/${file}.tsx`, "utf8"), /organizations-content/, `${file}: must not load the full copy`);
  }
  console.log("For Organizations page checks passed: 10 languages, prices, pilot terms, request limits and visit counting.");
} finally { await server.close(); }
