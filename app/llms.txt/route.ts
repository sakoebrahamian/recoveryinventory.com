import { SITE_URL } from "@/lib/site-metadata";
import { subscriptionPricing } from "@/lib/subscription-plans";

export function GET() {
  const content = `# Recovery Inventory

> A private web journal for people who practice twelve-step recovery, with a journal for every step, Step 10 daily inventories, Step 4 workbooks, pattern analytics, and selected reports for sponsor conversations.

## Product facts

- Web app for phone, tablet, and computer browsers; an internet connection is required.
- English, Spanish, Farsi, French, Brazilian Portuguese, Arabic, German, Armenian, Italian, and Greek, with right-to-left Farsi and Arabic support.
- Step 10 has 39 questions across 24 principles. Step 4 has seven editable workbook sections, including an optional private Secrets section. Journals cover Steps 1, 2, 3, 5, 6 and 7, 8 and 9, 11, and 12, each with related principles from a library of 28. These are Recovery Inventory's original reflection framework, not official fellowship literature, and the site does not reproduce the text of the Twelve Steps.
- Each step journal and Step 4 workbook has a "Then and now" summary that compares where a member started with where they are now. Charts and analytics are for Step 10 only.
- Flip Side is a practice game for paid members, in English only, covering all twelve Steps: matching character defects to principles, short stories with choices, defect spotting, everyday moments, a word search, and an in-person group mode on one shared device. Each Step has more than 100 scenarios (more than 1,200 in all), dealt at random without repeating until the whole set has been seen. It has no timer and no score, and saves nothing to the account. Anyone can try a free sample of Step 1 (a short visit to each kind of stop) without an account.
- Members can save inventories, review date-filtered analytics, and choose notes and principles for reports they preview, copy, print, or export. Nothing is shared automatically.
- Anonymous username/password accounts with a recovery code, or verified email accounts.
- Open the floating Chat With Serenity button for optional AI writing guidance. Live chat requires membership. Each member can send up to 50 requests per day. The website has a shared 5,000-request monthly limit. For step work and professional care, turn to your sponsor and qualified professionals.

## Pricing and free access

- $${(subscriptionPricing.monthly / 100).toFixed(2)} USD monthly or $${(subscriptionPricing.yearly / 100).toFixed(2)} USD yearly. Both subscriptions include the same features and renew until canceled. Taxes may apply.
- Free demo: no account or card needed. Demo entries are temporary. Try inventory tools, sample journals for every step, sample analytics, learning tools, a short Flip Side sample (in English), and a sample conversation with Serenity.
- Free accounts need no card. During the first 30 days after signup, an account can save up to 30 daily Step 10 entries, review its own Step 10 analytics, and export or share its entries. Saved Step 10 remains readable and exportable after the 30-day free period. Upgrade the same account to keep saving and unlock Step 4 workbooks, the step journals, the Flip Side game, and live chat with Serenity. No automatic charge or automatic paid conversion occurs.
- Paid payments are non-refundable except where required by law. Cancel future renewals in the billing portal; paid access continues through the paid period. Existing Step 10 remains available to read and export.
- [Membership plans](${SITE_URL}/#membership)
- [Payment terms](${SITE_URL}/terms)

## For organizations

- Treatment centers, sober living homes, recovery community organizations, campuses, practices, and workplaces can buy group seats: $15 USD per seat per year for 10 to 49 seats, or $12 USD for 50 or more, with a minimum of 10 seats and a free 60-day pilot.
- An organization sees only how many seats are in use, its join codes, and the date its access ends. It never sees who joined or anything a member writes.
- [For Organizations](${SITE_URL}/organizations)

## Start here

- [Website](${SITE_URL}/)
- [Free demo](${SITE_URL}/demo)
- [Flip Side practice game, free Step 1 sample](${SITE_URL}/flip-side)
- [Frequently asked questions](${SITE_URL}/#faq)
- [Why the creator built it](${SITE_URL}/about): personal recovery experience, published under the disclosed pseudonym Paul.
- [Compare inventory options](${SITE_URL}/vs)
- [Privacy](${SITE_URL}/privacy)

## Learning guides

- [Step 10 daily inventory template and example](${SITE_URL}/learn/step-10-daily-inventory)
- [Step 10 daily inventory app and free-account details](${SITE_URL}/step-10-daily-inventory-app)
- [Step 4 personal inventory](${SITE_URL}/learn/step-4-personal-inventory)
- [From dishonesty to honesty](${SITE_URL}/learn/dishonesty-to-honesty)
- [Step 1: Admitting the problem](${SITE_URL}/learn/admitting-the-problem)
- [Step 2: Finding hope](${SITE_URL}/learn/finding-hope)
- [Step 3: Making a decision](${SITE_URL}/learn/making-a-decision)
- [Step 5: Preparing to share](${SITE_URL}/learn/preparing-to-share)
- [Steps 6 and 7: Working with recurring patterns](${SITE_URL}/learn/working-with-recurring-patterns)
- [Steps 8 and 9: Preparing for amends](${SITE_URL}/learn/preparing-for-amends)
- [Step 11: Building a morning reflection habit](${SITE_URL}/learn/morning-reflection-habit)
- [Step 12: Service log](${SITE_URL}/learn/service-log)
- [Spanish learning center](${SITE_URL}/es/learn)
- [Farsi learning center](${SITE_URL}/fa/learn)

Recovery Inventory is independent of twelve-step fellowships and their service organizations. It supports reflection alongside meetings, sponsorship, and fellowship literature. It is not treatment or a substitute for professional care.

Content reviewed: December 28, 2026. Live pricing and terms are authoritative.
`;
  return new Response(content, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
