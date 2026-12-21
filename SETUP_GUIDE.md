# RecoveryInventory.com — GitHub and Cloudflare setup

This guide is written for the repository:

`https://github.com/sakoebrahamian/recoveryinventory.com`

The website code is complete, but payments and private saved inventories cannot work until you connect your own Cloudflare D1 database and Stripe account. No password or secret belongs in GitHub.

## What you will need

- Your GitHub account
- Your Cloudflare account and the `recoveryinventory.com` domain
- A Stripe account
- Cloudflare Email Sending enabled for `recoveryinventory.com`
- A password manager or another secure place for one encryption key
- A working address such as `support@recoveryinventory.com`

You do **not** need Cloudflare WARP.

## 1. Put the source in GitHub

If the files have already been pushed to your repository, skip this section.

1. Download and unzip the source package.
2. Open your GitHub repository in a browser.
3. Select **Add file → Upload files**.
4. Drag the **contents** of the unzipped project into the upload area. Do not upload the ZIP itself and do not put everything inside an extra folder.
5. Commit the upload to the `main` branch.

The repository may be public or private. Public source is safe only because all real secrets are kept in Cloudflare and are excluded from the repository.

## 2. Create the Cloudflare D1 database

1. In Cloudflare, open **Storage & databases → D1 SQL database**.
2. Select **Create database**.
3. Name it `recovery-inventory`.
4. Open the new database and copy its **Database ID**. Keep this tab open.
5. Open the database **Console**.
6. Open the project file `cloudflare-d1-setup.sql`, copy all of it, paste it into the D1 Console, and run it once.

The script is safe to run again because it uses `IF NOT EXISTS`.

Optional command-line method:

```bash
pnpm exec wrangler d1 execute recovery-inventory --remote --file cloudflare-d1-setup.sql
```

## 3. Connect GitHub to Cloudflare Workers

1. In Cloudflare, open **Workers & Pages**.
2. Select **Create application** and choose the option to import or connect a Git repository.
3. Authorize the **Cloudflare Workers & Pages** GitHub app.
4. For the safest permission setting, choose **Only select repositories** and select only `recoveryinventory.com`.
5. Choose `sakoebrahamian/recoveryinventory.com` and the `main` branch.
6. Use these build settings:

| Setting | Value |
|---|---|
| Project/root directory | `/` or leave blank |
| Production branch | `main` |
| Build command | `pnpm build` |
| Deploy command | `pnpm run deploy:cloudflare` |
| Non-production deploy | `pnpm exec wrangler versions upload --config dist/server/wrangler.json` |

7. Add these **build variables** before retrying the build:

| Variable | Value |
|---|---|
| `CLOUDFLARE_D1_DATABASE_ID` | The Database ID copied in Step 2 |
| `CLOUDFLARE_D1_DATABASE_NAME` | `recovery-inventory` |
| `NODE_VERSION` | `22.16.0` |

The custom deployment command also transfers selected encrypted build secrets into the live Worker without writing their values to GitHub or build logs.

It also applies the idempotent email-account table setup before deploying the Worker. This preserves all existing anonymous accounts and inventories.

If Cloudflare starts the first build before it lets you add variables, let that build finish, open **Settings → Build**, add the variables, and select **Retry deployment**.

After a successful deployment, open the Worker’s **Settings → Bindings** and confirm there is a D1 binding named exactly `DB` connected to `recovery-inventory`.

Cloudflare’s Git integration will automatically rebuild and deploy after future pushes to `main`.

## 4. Generate the inventory encryption key

1. Download the repository or source ZIP to your computer.
2. Open `tools/generate-encryption-key.html` by double-clicking it. It works locally in your browser and sends nothing online.
3. Select **Generate a new key** and copy the result.
4. Save the key in your password manager.

This key is extremely important:

- Never put it in GitHub, email, chat, or website code.
- Do not casually replace or rotate it after launch.
- If it is lost, previously saved inventories cannot be decrypted.

## 5. Add the first Cloudflare runtime values

Open the Worker’s **Settings → Variables and Secrets** build section. Add:

| Name | Type | Value |
|---|---|---|
| `DATA_ENCRYPTION_KEY` | Secret/encrypted | The key created in Step 4 |
| `APP_ORIGIN` | Variable | `https://recoveryinventory.com` |

Save the changes, then retry the build. The `pnpm run deploy:cloudflare` command securely uploads both values as Worker runtime secrets. At this point anonymous account creation and encrypted database storage are configured, but paid activation still needs Stripe.

## 6. Configure Cloudflare Email Sending

1. In Cloudflare, open **Compute → Email Service → Email Sending**.
2. Select **Onboard Domain** and choose `recoveryinventory.com`.
3. Allow Cloudflare to add and verify the required DNS records.
4. Confirm that the domain shows as active.

The project deploys a native Worker binding named `EMAIL`. It sends requested verification and login codes from `login@recoveryinventory.com`, with replies directed to `support@recoveryinventory.com`. The binding does not require an API key in the repository or browser.

The same Worker checks for annual renewals hourly and posts a reminder in the private member inbox about 30 days before renewal. Members with verified email access receive the reminder by email as well. The message shows the date and annual price, and links to the signed-in cancellation flow. The normal billing webhook keeps renewal and cancellation status current. For earlier records with a known annual billing period and unconfirmed automatic renewal, the notice asks members to check their renewal setting.

The same binding delivers Contact Us submissions to `info@recoveryinventory.com` or `support@recoveryinventory.com` and sends the owner's replies. Make sure both addresses receive incoming mail. Existing incoming forwarding to Gmail can continue working.

Contact Us uses the existing `OPENAI_API_KEY` Worker secret to detect and translate the original message and the owner's reply. Open the email link and sign in with the verified owner account configured by `ANALYTICS_ADMIN_EMAIL` to read the original, see its English translation, and reply. If translation is temporarily unavailable, the selected mailbox still gets the original and the owner can retry translation on the message page.

Signed-in members receive replies in their **Member inbox**. Unread replies show a **New reply** button in the member header and a count on the dashboard until the member opens the message. Members with verified email access also get a short email notice that does not include the reply. Visitors can receive email replies or save an anonymous private reply link. The deployment command applies `cloudflare-d1-contact-setup.sql` for encrypted message storage. Contact messages on the site and their links expire after 30 days.

## 7. Configure Stripe in test mode first

Keep Stripe in **test mode** until the entire checklist at the end works.

### Create the monthly and yearly prices

1. In Stripe, create a product named `Recovery Inventory Annual Membership`.
2. Add a recurring price of **$25 USD every year**.
3. On the same product, add **$4.99 USD every month** and set its lookup key to `standard_monthly`. Both prices must be active, in USD, and billed once per period. Keep the yearly price as the product default.
4. Use a product name and description that cover both billing intervals, such as “Recovery Inventory Website Subscription.”
3. Copy the Price ID beginning with `price_`.
4. Copy your test secret API key beginning with `sk_test_`.

### Configure the customer billing portal

In Stripe’s Customer Portal settings:

- allow customers to update their payment method;
- allow customers to view invoices;
- allow customers to cancel subscriptions;
- set cancellation to the end of the paid billing period unless you want a different policy.

### Create the webhook

1. In Stripe, add a webhook endpoint:

   `https://recoveryinventory.com/api/billing/webhook`

2. Subscribe it to these events:

   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `checkout.session.async_payment_succeeded`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `charge.refunded`
   - `charge.dispute.created`
   - `radar.early_fraud_warning.created`

3. Copy the webhook signing secret beginning with `whsec_`.

### Add the Stripe secrets to Cloudflare

In the Worker’s **Settings → Variables and Secrets** build section, add each as an encrypted secret:

| Name | Value |
|---|---|
| `STRIPE_SECRET_KEY` | Your `sk_test_...` key |
| `STRIPE_PRICE_ID` | Your yearly `price_...` ID |
| `STRIPE_MONTHLY_PRICE_ID` (optional) | Your monthly `price_...` ID; otherwise the app resolves lookup key `standard_monthly` in the same Stripe account |
| `STRIPE_WEBHOOK_SECRET` | Your endpoint’s `whsec_...` secret |

Save the changes and retry the build. The deployment command transfers the values to the live Worker.

## 8. Connect recoveryinventory.com

1. Open your Worker in **Workers & Pages**.
2. Go to **Settings → Domains & Routes**.
3. Select **Add → Custom Domain**.
4. Enter `recoveryinventory.com` and confirm.
5. Optionally add `www.recoveryinventory.com` as a second custom domain.

Cloudflare creates the DNS record and certificate. You do not need to install a certificate manually.

If the hostname already has an A, AAAA, or CNAME record from an earlier attempt, remove the conflicting record before adding the Worker custom domain.

## 9. Test the complete experience

Use an incognito/private browser window and complete these checks:

- The landing page opens on desktop and phone.
- The language button switches the full interface among English, Farsi, and Spanish.
- The Step 10, reusable Step 4 workbook, analytics, and recovery learning demos work without an account.
- The create-account page clearly offers anonymous and verified-email account choices.
- Anonymous signup asks only for an alias, and its recovery code downloads or copies successfully.
- Email signup sends a six-digit verification code and creates the account after verification.
- After either account type is created, the promotion-code field appears before the membership activation button; users never need to enter Checkout and return to find it.
- Email login sends a new one-time code and opens the correct member account.
- An anonymous member can add a verified email from the member page and keep the same inventories, subscription, and history.
- Closing Stripe Checkout without payment leaves all Step 10, Step 4, analytics, learning, share, copy, and export tools locked.
- Stripe Checkout opens with $25/year when Yearly is selected and $4.99/month when Monthly is selected. The selected plan must survive signup and a canceled checkout.
- A partial-discount promotion code entered on the member page opens Stripe Checkout and requires payment for the remaining balance.
- A 100%-off **forever** promotion code entered on the member page activates membership without opening Checkout or requesting payment and billing details.
- Stripe test card `4242 4242 4242 4242`, any future expiration, and any CVC completes checkout.
- The account changes to **Membership active** after the webhook arrives.
- A Step 10 inventory saves, appears on the yearly calendar, and still appears after signing out and recovering the account.
- A Step 4 workbook saves independently from the daily calendar, can be reopened and edited, and can be marked complete.
- A second Step 4 workbook can be created without replacing the first, and previously saved date-based Step 4 data appears as workbooks after deployment.
- Step 4 warns before leaving or switching workbooks with unsaved changes; Step 10 reminds the member to save before changing dates.
- Each step journal (Steps 1, 2, 3, 5, 6 and 7, 8 and 9, 11, and 12) saves for a member and reopens by date. Steps 1, 2, 3, 5 and 12 use the `step_journals` table, which the deployment command creates from `cloudflare-d1-step-journals-setup.sql`. If you deploy another way, run that file once in the D1 Console first.
- Secrets in Step 4 stay out of share, copy, and print unless **Include Secrets** is checked.
- The learning center explains character defects, related shortcomings, corrective principles, and recovery actions in English, Farsi, and Spanish.
- Share/copy, print, and Save as PDF work.
- **Manage or cancel** opens the Stripe billing portal.
- A canceled subscription remains active through the paid test period and later becomes inactive through Stripe’s webhook.

In Stripe, review **Developers → Webhooks → Recent deliveries**. Every delivery should return an HTTP `200` response.

## 10. Switch from test payments to live payments

Only after testing:

1. Activate your Stripe account and complete Stripe’s identity/business requirements.
2. Create the same product with both $25/year and $4.99/month recurring prices in **live mode**, with lookup key `standard_monthly` on the monthly price.
3. Create a new live webhook endpoint with the same URL and events.
4. Replace the three Cloudflare Stripe secrets with the live `sk_live_...`, live `price_...`, and live `whsec_...` values.
5. Deploy and make one real purchase, then refund it from Stripe if appropriate.

Test-mode and live-mode IDs are different. Do not mix them.

## 11. Before announcing the site

- Set up forwarding for `support@recoveryinventory.com`; the privacy and terms pages use that address.
- Have the privacy policy, terms, cancellation language, and tax obligations reviewed for your business and location.
- Store the encryption key and Stripe recovery information in a secure password manager.
- Turn on two-factor authentication for GitHub, Cloudflare, and Stripe.
- Export or back up D1 periodically and learn Cloudflare’s recovery options.
- Consider Cloudflare Turnstile or rate-limiting rules if automated account creation becomes a problem.

## Program (group) access

Treatment programs, sober living homes and campuses can buy seats for their members. The deployment command creates the program tables from `cloudflare-d1-organizations-setup.sql`. If you deploy another way, run that file once in the D1 Console first.

1. After a program pays, sign in with the site owner's verified email and open `/app/organization`.
2. Under **Set up a program**, enter the program's name, its number of seats, the last day of access and, optionally, the username or email of the staff member who will manage it. The page shows the program's first join code.
3. Send the program its join link, which looks like `https://recoveryinventory.com/app/subscription?code=ABCD-EFGH-JKMN`. Members create a free account, open the link and press **Join program**. Their membership works until the program's last day of access.
4. The program's staff member signs in and opens `/app/organization` to see how many seats are in use, copy the join link, make new codes and turn old ones off. Staff never see who joined or anything a member writes.
5. To renew or add seats, change **Seats** or **Last day of access** for that program on the same page.

People who use a program seat do not pay in the website, the App Store or Google Play. When the program's access ends, paid features stop and they can choose their own subscription.

## Expected costs

- Your domain renews annually at the registrar’s listed price.
- GitHub can host this repository without a separate hosting bill.
- Cloudflare Workers and D1 can begin on free allowances; charges can occur if you exceed current limits or choose a paid plan.
- Stripe charges payment-processing fees on successful transactions. Optional Stripe products can add fees.
- The code itself does not create a $25/month Cloudflare charge.

Always check the current Cloudflare and Stripe pricing pages before launch because limits and fees can change.

## Troubleshooting

### Build says the D1 database ID is invalid

Confirm `CLOUDFLARE_D1_DATABASE_ID` is a **build variable**, not only a Worker runtime variable, then retry the build.

### Joining returns “Something went wrong”

Confirm the D1 schema was run, the binding is named `DB`, and `DATA_ENCRYPTION_KEY` exists.

### Checkout does not open

Confirm all three Stripe values are from the same mode—either all test or all live—and that the yearly Price is $25 USD every year. The monthly Price must be $4.99 USD every month on the same product; give it lookup key `standard_monthly` or configure `STRIPE_MONTHLY_PRICE_ID`.

### Payment succeeds but membership stays inactive

Check Stripe’s webhook delivery log. Confirm the endpoint URL, event list, and `STRIPE_WEBHOOK_SECRET` match that exact endpoint.

### Saved inventories can no longer be opened

Do not generate a replacement encryption key. Restore the original `DATA_ENCRYPTION_KEY` from your password manager.

## Official references

- Cloudflare Git integration: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/
- Cloudflare Workers Builds configuration: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- Cloudflare D1: https://developers.cloudflare.com/d1/get-started/
- Cloudflare Email Service: https://developers.cloudflare.com/email-service/get-started/send-emails/
- Cloudflare Worker secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- Cloudflare Custom Domains: https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- Stripe Checkout subscriptions: https://docs.stripe.com/payments/checkout/build-subscriptions
- Stripe Customer Portal: https://docs.stripe.com/customer-management/integrate-customer-portal
- Stripe webhooks: https://docs.stripe.com/webhooks

### Billing verification

Run `pnpm test:billing` and `node scripts/test-subscription-billing.mjs` before deploying billing changes. The server validates plan, amount, currency, billing interval, and shared product against Stripe. Customer Portal continues to manage cancellations and payment methods. Risk events reconcile current subscription state and are recorded in `billing_events` and Worker logs for owner review; they do not automatically refund or cancel.

### Renewal consent and notices

- Test both plans with Stripe test mode. Verify the price and renewal interval before payment, the receipt or acknowledgment after payment, and cancellation in the Customer Portal. Check that paid access continues through the period end and saved Step 10 entries remain readable and exportable afterward.
- In Stripe Billing settings, verify the renewal emails, customer address coverage, timing, and cancellation link for each plan and market. [Stripe’s renewal reminder documentation](https://docs.stripe.com/billing/revenue-recovery/customer-emails) describes the settings. California’s rules include an advance reminder for covered subscriptions with an initial term of one year or longer. Check coverage and timing against the [California Attorney General’s guidance](https://oag.ca.gov/node/608083).
- Record the submitted disclosure version, price, billing interval, language and acceptance time. The local consent ID also appears in Stripe Checkout and subscription metadata. Include those records in the retention schedule. For covered California contracts, review [Business and Professions Code section 17602](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=17602.) for the verification-of-consent retention rule.

### Process member deletion requests

1. Assign someone to check the deletion queue regularly and to handle requests sent to the support address. The email alert has no account details and the queue survives an email failure. For requests received through support, use the verified signed-in flow when possible and follow a proportionate account-verification process otherwise. A username alone does not establish ownership. Keep passwords, recovery codes, and one-time codes inside the site's sign-in form.
2. From a built checkout with Cloudflare access, run `node scripts/account-deletion.mjs list --remote`. Confirm the selected database is the site's active D1 database. The output contains private identifiers. Keep them within the restricted support workflow.
3. Look up the associated Stripe customer, subscriptions and any open Checkout Sessions, including sessions created before this update or without an existing customer. Use the account ID as the Checkout client reference where needed. Expire open sessions and confirm Stripe will not bill again before deletion. Coordinate cancellation and remaining paid access with the member and reconcile any lagging Stripe webhook. The deletion request itself leaves the subscription and access in place during review. Track and meet any applicable response deadline while handling billing.
4. Once verified, run `node scripts/account-deletion.mjs complete REQUEST_ID --billing-reviewed --remote` with the exact ID from the queue. The command refuses to remove an account with an active or unresolved local subscription, future paid access, or recent pending checkout activity. A completed request removes the account, journal rows and sessions from active D1 and updates the member's private receipt. Access the receipt only through the member's private status page. To test the commands with local fixtures, omit `--remote`.
5. Record the request date, completion date, whether billing and processors were addressed, and any records retained under an exception. Keep the minimum information needed and keep journal content and private credentials out of support logs. Review any copies in support mail, exported data and billing providers separately according to the applicable retention schedule.

[Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) keeps standard recovery history for 7 days on the Workers Free plan or 30 days on the Workers Paid plan. Confirm the production tier and inventory manual exports separately. Keep a restricted record of account IDs deleted within the recovery window, outside the database being backed up. If an earlier backup is restored, reapply those deletions before exposing it to traffic. Set and apply expiration schedules for exports and for the restore record.

### Finalize the legal disclosures before publication

- Confirm the public identity and contact details of the person or legal entity operating the service.
- The current marketing scope is the United States. Review the states where the service is available, including requirements for sensitive recovery information such as the [Washington My Health My Data Act](https://www.atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy). Review other countries’ privacy disclosures and transfer safeguards if the site begins targeting their residents or otherwise comes within their rules.
- Review any choice of law, venue, warranties, liability cap or assignment language for the applicable markets. Use the copyright contact for ordinary reports. Confirm any formal [DMCA agent designation](https://www.copyright.gov/dmca-directory/) separately.
- Verify the support deletion procedure, production renewal notices, backup and export schedule, and the AI provider's retention settings. Keep the disclosures aligned with those settings in all ten languages.
- Review web contact messages as well as Serenity when checking OpenAI settings. Both send text to the Responses API with storage disabled for the response object. Verify the applicable abuse-monitoring and regional processing settings separately. On-site support threads expire after 30 days and are cleaned up when the site saves new contact threads. Copies in the support mailbox have their own retention schedule.

## Publish blog articles from Penny

1. Create a separate hosted WordPress installation with HTTPS and working WordPress REST API endpoints. A host-provided address is sufficient. RecoveryInventory.com continues to display articles on its own `/blog` pages.
2. In WordPress, add a post category with slug `ri-blog-en`. Set it as the default category in Settings → Writing. In Penny's WordPress connection settings, select the same category. Articles display on RecoveryInventory.com after Penny publishes them to this category.
3. Connect Penny using a dedicated WordPress user and a revocable Application Password. A WordPress Author can publish its own posts and upload media. Test that role with Penny first. Keep the publishing credential in Marblism. RecoveryInventory.com reads only the public REST API.
4. RecoveryInventory.com's blog uses the public EasyWP address by default. A merge to `main` deploys it through the existing Workers Builds connection. If the WordPress installation moves later, set `WORDPRESS_BLOG_URL` as a Worker runtime value or as a Workers Builds variable when using `pnpm deploy:cloudflare`. Use the full HTTPS installation root, such as `https://cms.example.com`.
5. Publish a test post in `ri-blog-en`, then open `/blog` and its article URL on RecoveryInventory.com. Verify that editing the post updates the article and switching it back to Draft removes it. Once the blog is configured, `/robots.txt` also advertises `/blog/sitemap.xml`.

For a translated article, publish it separately in the matching language category: `ri-blog-es`, `ri-blog-fa`, `ri-blog-fr`, `ri-blog-pt-br`, `ri-blog-ar`, `ri-blog-de`, `ri-blog-hy`, `ri-blog-it`, or `ri-blog-el`. Assign each article to one blog language category. For example, `ri-blog-es` appears under `/es/blog`. You can set a translated article's category in WordPress if Penny's connection uses the English default. RecoveryInventory.com renders the supplied text in that language.

If the WordPress installation is used solely for the content feed, use WordPress's search visibility settings to discourage indexing of its duplicate pages. Keep the public REST API and uploaded image URLs readable so RecoveryInventory.com can display them.
