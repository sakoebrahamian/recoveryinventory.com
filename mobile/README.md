# Recovery Inventory for phones and tablets

This preview includes an Android app for phones and tablets running Android 11 or later, and a universal app for iPhone and iPad running iOS or iPadOS 16 or later. Both packages bundle the actual React pages, styles and theme palettes from this repository. Changes to the website take effect in the apps on their next build. It opens locally and uses Java and Swift for sign-in sessions, device storage, app locking, reminders, printing and sharing.

## Try it

Choose **Explore the free demo** on Home. Use fictional writing. Change the date, enter a short reflection, then open the full inventory. Turn the device sideways and confirm the answer stays in place. The demo uses temporary data. It never submits entries.

The app opens on a short welcome screen with **Start my free month**, **Log in** and the demo. Signed-in members start in their workspace and switch sections with the tab bar at the bottom: Step 10, Steps, Analytics, Play Flip Side and Account. **Steps** lists all twelve steps in order; Step 4 and every journal open there, and Step 10 in that row returns to its own tab. **Learn**, the member inbox, language, color theme, Serenity and Sign out are in **Menu**. Each screen has one top bar. **Back** appears in it on every screen except the first one. **Home** is in the top bar on every screen. It takes signed-in members to Step 10, or back to the top when they are already there, and takes everyone else to the welcome screen. The logo does the same. On Android the system Back gesture closes an open panel, then returns to the previous page or section, and leaves the app from the first screen. The blog and external resources open in the system browser.

After logging in, the app offers once to turn on Face ID, Touch ID or fingerprint and face unlock. The same switch is at the top of Account. When it is on, the app asks right away each time it opens, and again after one minute or more away. A shorter trip to save a PDF, share or open a link does not lock it again. The lock screen also offers **Sign out and log in with password**.

Signing in or creating an account in the packaged app uses the real Recovery Inventory service. Existing accounts keep their current access. The server controls the 30-day Step 10 trial and member features. Signing up creates a real account. The app has no checkout, store purchases or billing credentials. Program join codes and program seats are also handled on the website; a member who joined a program sees that membership in the app.

## Features

- Username and password, one-time email or recovery code sign-in. New accounts can use a username and password or email verification.
- A quick daily check-in, the full Step 10 questionnaire, the calendar, analytics, workbook library, inbox and report previews. Review the selected report before sharing. Full reports can include written reflections.
- Tap the date above Step 10 to see saved days. A shaded day with a dot has a saved entry. An outline shows the selected day. The calendar checks for newly saved dates when opened, when the app resumes with the calendar open and when a connection returns. The dot appears only after a save is confirmed.
- Swipe horizontally within the Pattern map to change the dates in view. Category and principle names stay visible.
- Tap a one-page summary or Pattern map image to enlarge it. Zoom in, scroll the enlarged sheet or use Fit to screen. Close returns to the same report. Android Back does the same. Share opens the system chooser for the report PDF. Android provides temporary read access to the selected summary for up to five minutes.
- Step 4 workbooks, including Secrets, which stay out of shared summaries and prints unless included. Journals for Steps 1, 2, 3, 5, 6 and 7, 8 and 9, 11 and 12, with the principles related to each step.
- A **Then and now** summary on each step comparing the first and latest saved choices, built only from choices and dates, never written answers. Step 4 shows one per workbook beside the earlier workbook. Charts stay with Step 10.
- **Flip Side**, the practice game, in English. Members have all twelve Steps. Free accounts and the demo have the Step 1 sample. Each Step deals more than 100 scenarios at random. Its pictures and words are inside the app, and what a member has visited and seen stays on the device. Back closes the current stop first.
- The website's For Organizations page and site map. Program seats are still managed on the website.
- Optional Chat with Serenity when the account service enables it. Only the typed message, language, step and recent conversation are sent after consent.
- The site’s ten language choices and fifteen color themes. A few device prompts and status messages remain in English.
- Optional face, fingerprint or passcode unlock and a daily local reminder. Android accepts any fingerprint or face unlock the phone offers, with the screen lock as a fallback. The notification text contains no journal entries. The operating system can still display the app name. Android may delay delivery to save power.
- The status bar, the edges of the screen and the lock screen follow the chosen color theme. Android uses open-licensed look-alikes of the website's Avenir Next and Georgia (Nunito Sans and Gelasio), which iPhones already include. The Android icon adapts to every launcher shape.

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

The tests exercise the website pages at phone and tablet dimensions, including rotated screens and right-to-left text. They verify that each screen has one top bar, that Back appears everywhere except the first screen and that every tab can be tapped, even after scrolling to the bottom of Account. The iPhone and iPad simulator images in the temporary test artifacts show a fictional account. The scripts inject test data only after packaging the distributable builds.

The report tests use a locally fulfilled document with the same origin as the installed app. They check the short welcome screen, the generated sheet, zoom, return navigation, frozen labels and the file types passed to the native save and share actions. The in-memory member test also opens both image types through the paid workspace. These checks do not send reports to another person or a printer.

The mobile bundler reads website sources without editing them. Changes to platform-specific integration points in src/web.mjs fail the build if the matching website markup changes. The compiled UI includes no marketing analytics client or Stripe checkout. Native code handles file dialogs and sharing. An integration test creates one temporary account using the actual site handlers and an in-memory SQLite database. Tests use fictional records and no live payments, email, or AI requests.

### Android

Use JDK 21, Android SDK platform 36, Android build tools 36.0.0 and zip. Set ANDROID_HOME to the SDK directory and run `npm run android`. The output is `build/RecoveryInventory-test.apk`. Each CI run also attaches this file as **Android-phone-test-app**. Every CI run signs it with a new test key, so uninstall the previous test copy before installing a newer one. The build generates a local testing key. Keep that key out of version control. This package is for direct testing. An in-place Android update must use the same key and package identifier with a higher version code. A Google Play release requires a production app bundle, store setup and a separate release key.

For a separate Android test installation run `RI_SEPARATE_TEST=1 npm run android`. Install `build/RecoveryInventory-preview.apk` and open **Recovery Inventory Test**. It uses its own application ID, local draft storage, preferences and signing key in `build/android-preview/test.keystore`. Sign in to the same account to see server records. Finish syncing drafts on the original installation before editing the same day in the test copy. Keep the test key private for subsequent preview updates.

### Apple

On a Mac with Xcode 27 or later, run `npm run ios` for a simulator build. GitHub builds the Apple apps with the iOS 27 SDK; they still run on iOS and iPadOS 16 or later. For a physical device run `npm run build`, open `ios/RecoveryInventory.xcodeproj` in Xcode, choose the app owner's development team and select the target device. Signing requires a bundle identifier available to that team. The current identifier is `com.recoveryinventory.mobile`. Distribution through TestFlight requires a signed archive and App Store Connect. The unsigned device archive and simulator build produced by CI cannot be installed directly on an iPhone or iPad.

## Before public distribution

Test on physical devices with a designated test account, including face and fingerprint unlock, notifications, PDF, sign-out, keyboard and large text. Verify offline drafts across process termination and test concurrent edits. Review privacy disclosures and data retention. Configure and sandbox-test store products and server receipt verification before selling subscriptions in the apps. Keep existing web subscribers on their current plan and check for an active membership before offering any purchase. This branch contains no live deployment or store submission step.
