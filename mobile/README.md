# Recovery Inventory for phones and tablets

This preview includes an Android app for phones and tablets running Android 11 or later, and a universal app for iPhone and iPad running iOS or iPadOS 16 or later. Both packages bundle the actual React pages, styles and theme palettes from this repository. Changes to the website take effect in the apps on their next build. It opens locally and uses Java and Swift for sign-in sessions, device storage, app locking, reminders, printing and sharing.

## Try it

Choose **Explore the free demo** on Home. Use fictional writing. Change the date, enter a short reflection, then open the full inventory. Turn the device sideways and confirm the answer stays in place. The demo uses temporary data. It never submits entries.

Open **Log in** to reach the website’s account form. Signed-in members start in their workspace. **Back** returns to the previous page or workspace tab. **Home** and the RI logo return to the landing page without signing out. From there, choose **My workspace**. On Android the system Back gesture dismisses an open panel before leaving the page. Account includes app lock and local reminders. The blog and external resources open in the system browser.

Signing in or creating an account in the packaged app uses the real Recovery Inventory service. Existing accounts keep their current access. The server controls the 30-day Step 10 trial and member features. Signing up creates a real account. The app has no checkout, store purchases or billing credentials.

## Features

- Username and password, one-time email or recovery code sign-in. New accounts can use a username and password or email verification.
- A quick daily check-in, the full Step 10 questionnaire, the calendar, analytics, workbook library, inbox and report previews. Review the selected report before sharing. Full reports can include written reflections.
- Tap the date above Step 10 to see saved days. A shaded day with a dot has a saved entry. An outline shows the selected day. The calendar checks for newly saved dates when opened, when the app resumes with the calendar open and when a connection returns. The dot appears only after a save is confirmed.
- On long pages, the arrow buttons jump to the top or bottom. Swipe horizontally within the Pattern map to change the dates in view. Category and principle names stay visible.
- Tap a one-page summary or Pattern map image to enlarge it. Zoom in, scroll the enlarged sheet or use Fit to screen. Close returns to the same report. Android Back does the same. Share opens the system chooser for the report PDF. Android provides temporary read access to the selected summary for up to five minutes.
- Step 4 workbooks, Steps 6 and 7, Steps 8 and 9, and morning reflection for Step 11.
- Optional Chat with Serenity when the account service enables it. Only the typed message, language, step and recent conversation are sent after consent.
- The site’s ten language choices and fifteen color themes. A few device prompts and status messages remain in English.
- Optional device authentication and a daily local reminder. The notification text contains no journal entries. The operating system can still display the app name. Android may delay delivery to save power.

## Data and recovery

The native clients allow only the listed Recovery Inventory API routes. The embedded interface has no network access of its own. Authenticated requests use HTTPS with the website’s existing session cookie. Android uses a Keystore key to encrypt the stored session and Step 10 draft. Apple stores the session in the device-only Keychain and the draft in a protected file excluded from backups. The apps do not retain a full local copy of account history.

Protected Step 10 drafts are separated by account and date. The update reads the first preview’s existing draft before writing the new format. Choosing Save while offline queues that date. Reconnect and open the app to retry. Saving checks the account and compares the previous entry with the server before writing. A conflict leaves the draft available to review or export. Simultaneous edits can still race between the check and the write because the site does not yet offer conditional writes. Other journals require an internet connection to save. Sign out before sharing a device.

## Build from the repository

Run these commands in the mobile directory with Node 22.13 or later and npm.

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm test
```

The tests exercise the website pages at phone and tablet dimensions, including rotated screens and right-to-left text. They verify that the visible Back and Home controls can be tapped even after scrolling to the bottom of Account. The iPhone and iPad simulator images in the temporary test artifacts show a fictional account. The scripts inject test data only after packaging the distributable builds.

The report tests use a locally fulfilled document with the same origin as the installed app. They check the generated sheet, zoom, return navigation, frozen labels, jump buttons and the file types passed to the native save and share actions. The in-memory member test also opens both image types through the paid workspace. These checks do not send reports to another person or a printer.

The mobile bundler reads website sources without editing them. Changes to platform-specific integration points in src/web.mjs fail the build if the matching website markup changes. The compiled UI includes no marketing analytics client or Stripe checkout. Native code handles file dialogs and sharing. An integration test creates one temporary account using the actual site handlers and an in-memory SQLite database. Tests use fictional records and no live payments, email, or AI requests.

### Android

Use JDK 21, Android SDK platform 36, Android build tools 36.0.0 and zip. Set ANDROID_HOME to the SDK directory and run `npm run android`. The output is `build/RecoveryInventory-test.apk`. The build generates a local testing key. Keep that key out of version control. This package is for direct testing. An in-place Android update must use the same key and package identifier with a higher version code. A Google Play release requires a production app bundle, store setup and a separate release key.

For a separate Android test installation run `RI_SEPARATE_TEST=1 npm run android`. Install `build/RecoveryInventory-preview.apk` and open **Recovery Inventory Test**. It uses its own application ID, local draft storage, preferences and signing key in `build/android-preview/test.keystore`. Sign in to the same account to see server records. Finish syncing drafts on the original installation before editing the same day in the test copy. Keep the test key private for subsequent preview updates.

### Apple

On a Mac, run `npm run ios` for a simulator build. For a physical device run `npm run build`, open `ios/RecoveryInventory.xcodeproj` in Xcode, choose the app owner's development team and select the target device. Signing requires a bundle identifier available to that team. The current identifier is `com.recoveryinventory.mobile`. Distribution through TestFlight requires a signed archive and App Store Connect. The unsigned device archive and simulator build produced by CI cannot be installed directly on an iPhone or iPad.

## Before public distribution

Test on physical devices with a designated test account, including app lock, notifications, PDF, sign-out, keyboard and large text. Verify offline drafts across process termination and test concurrent edits. Review privacy disclosures and data retention. Configure and sandbox-test store products and server receipt verification before selling subscriptions in the apps. Keep existing web subscribers on their current plan and check for an active membership before offering any purchase. This branch contains no live deployment or store submission step.
