# Recovery Inventory for phones and tablets

This preview includes an Android app for phones and tablets running Android 11 or later, and a universal app for iPhone and iPad running iOS or iPadOS 16 or later. The Android and iOS packages bundle a shared React interface. It opens locally and uses Java and Swift for sign-in sessions, device storage, app locking, reminders, printing and sharing.

## Try it

Choose **Try the demo** on the sign-in screen. Use fictional writing. Change the date, enter a short reflection, then open the full inventory. Turn the device sideways and confirm the answer stays in place. The demo keeps changes in memory until you leave it. It never submits entries.

Signing in or creating an account in the packaged app uses the real Recovery Inventory service. Existing accounts keep their current access. The server controls the 30-day Step 10 trial and member features. Signing up creates a real account. The app has no checkout, store purchases or billing credentials.

## Features

- Username and password, one-time email or recovery code sign-in. New accounts use a username and password.
- A quick daily check-in, the full Step 10 questionnaire, saved dates, search, progress charts and report preview. Sharing starts with counts only. Including all notes requires a separate selection.
- Step 4 workbooks, Steps 6 and 7, Steps 8 and 9, and morning reflection for Step 11.
- Optional Chat with Serenity when the account service enables it. Only the typed message, language, step and recent conversation are sent after consent.
- The site’s ten language choices and fifteen color themes. A few device prompts and status messages remain in English.
- Optional device authentication and a daily local reminder. The notification text contains no journal entries. The operating system can still display the app name. Android may delay delivery to save power.

## Data and recovery

The native clients allow only the listed Recovery Inventory API routes. The embedded interface has no network access of its own. Authenticated requests use HTTPS with the website’s existing session cookie. Android uses a Keystore key to encrypt the stored session and Step 10 draft. Apple stores the session in the device-only Keychain and the draft in a protected file excluded from backups. The apps do not retain a full local copy of account history.

One active Step 10 draft can be kept on the device. Choosing Save while offline queues that date. Reconnect and open the app to retry. Saving checks the account and compares the previous entry with the server before writing. A conflict leaves the draft available to review or export. Simultaneous edits can still race between the check and the write because the site does not yet offer conditional writes. Other journals require an internet connection to save. Sign out before sharing a device.

## Build from the repository

Run these commands in the mobile directory with Node 22.13 or later and npm.

```sh
npm ci
npx playwright install --with-deps chromium webkit
npm test
```

The tests exercise the shared interface at phone and tablet dimensions, including rotated screens and right-to-left text. An integration test creates one temporary account using the actual site handlers and an in-memory SQLite database. Tests use fictional records and no live payments, email, or AI requests.

### Android

Use JDK 21, Android SDK platform 36, Android build tools 36.0.0 and zip. Set ANDROID_HOME to the SDK directory and run `npm run android`. The output is `build/RecoveryInventory-test.apk`. The build generates a local testing key. Keep that key out of version control. This package is for direct testing. A Google Play release requires a production app bundle, store setup and a separate release key.

### Apple

On a Mac, run `npm run ios` for a simulator build. For a physical device run `npm run build`, open `ios/RecoveryInventory.xcodeproj` in Xcode, choose the app owner's development team and select the target device. Signing requires a bundle identifier available to that team. The current identifier is `com.recoveryinventory.mobile`. Distribution through TestFlight requires a signed archive and App Store Connect. The unsigned device archive and simulator build produced by CI cannot be installed directly on an iPhone or iPad.

## Before public distribution

Test on physical devices with a designated test account, including app lock, notifications, PDF, sign-out, keyboard and large text. Verify offline drafts across process termination and test concurrent edits. Review privacy disclosures and data retention. Configure and sandbox-test store products and server receipt verification before selling subscriptions in the apps. Keep existing web subscribers on their current plan and check for an active membership before offering any purchase. This branch contains no live deployment or store submission step.
