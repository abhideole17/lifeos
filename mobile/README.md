# LIFEOS for Android

A native React Native client for LIFEOS, built with Expo SDK 58, React Native 0.88 and TypeScript. Native views, Android date/time pickers and a bottom navigation bar replace the website interface. The existing Spring Boot/PostgreSQL backend remains the account and data source.

## Everyday use

Use the same email and password as the [LIFEOS website](https://lifeos-kya9.onrender.com). New accounts can also be created in the app. No financial records are seeded. The account's transactions, activities, goals and budgets are shared across devices.

- **Today:** balances, income/expenses, tracked time, current focus and recent progress.
- **Time:** start, pause, resume and stop server-persisted timers; log/correct past activities; paginated timeline.
- **Money:** bank/cash/savings/credit/investment accounts, exact decimal income/expenses/transfers, server-side search/filtering and paginated history.
- **Plan:** financial/personal/productivity goals, recorded progress/history and category/overall budgets.
- **Insights:** real financial totals, daily time chart, category breakdowns, planned/actual time and recurring expense patterns.
- **Profile:** timezone, currency, light/dark/system appearance, JSON export through Android sharing, sign-out and password-confirmed account deletion.

Pull down to refresh. Returning to the app resyncs the workspace and active timer. Timers live on the server, so closing Android does not stop them. The app needs a network connection for changes; it does not queue offline writes. The Free Render server can take a few minutes to wake after inactivity.

The website remains available for CSV import/export and its larger desktop reporting interface. This Android version does not add bank synchronization, AI, password recovery, notification scheduling or automatic recurring transactions.

Routes use Expo Router in `src/app/`; the shared native shell and form sheets live outside the route directory. Authentication gates the workspace, and Android Back returns from a section to Today.

## Develop

Use Node.js 24+, Android Studio's current JDK, Android SDK Platform 37, Build Tools 37.0.0, NDK 28.2.13676358 and CMake 3.31.6. The native build configuration pins its NDK and bounds CMake object paths for Windows. Generated `android/` and `ios/` directories are ignored; Expo prebuild recreates them from app config and plugins.

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run export:android
npm run android
```

`EXPO_PUBLIC_API_URL` can select another HTTPS LIFEOS origin at build time. It is a public URL, never a place for passwords or database keys. The default is `https://lifeos-kya9.onrender.com`. Rebuild the APK to change it. The app rejects plaintext HTTP, origin credentials and redirected API responses.

## Build an installable APK on Windows

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
# A short physical directory avoids Windows C++ path limits. Choose a drive with free space.
.\scripts\Build-Android.ps1 -BuildDirectory 'D:\Codex-LIFEOS\work\mobile'
```

The script stages source outside the repository, installs locked dependencies, generates Android, builds a release with the embedded Hermes bundle, re-signs it with a dedicated local key and verifies the signature. The default APK includes ARM64 for phones and x86_64 for emulators. It runs without Metro or Expo Go. Android 7.0/API 24 or newer is required.

The output is `LIFEOS-android.apk` in the delivery `outputs` directory, with a SHA-256 sidecar. Copy the APK to an Android device and open it to install. App package: `com.lifeos.personal`, version 1.0.0 / code 1. A direct-install preview is separate from submitting an Android App Bundle to Google Play. `eas.json` provides optional APK/AAB cloud-build profiles; no EAS or Play account is required for the local build.

**Keep `mobile/.credentials` private and backed up.** It contains the generated preview signing key and password and is excluded from Git, staging and the source archive. Compatible APK updates must use the same signing key. Never upload this directory or the staging build cache to the repository.

## Session and data handling

The app uses the existing opaque database session and CSRF cookie protocol. Expo's Android fetch transport is configured with `credentials: omit`, disabling its ambient cookie jar; the app explicitly handles only `LIFEOS_SESSION` and `XSRF-TOKEN`. The cookies are stored in Android Keystore-backed Expo SecureStore, scoped to the configured HTTPS origin. Passwords are not persisted by the production client. Authentication expiry clears the encrypted session and all in-memory workspace data. Network mutations are never automatically retried; only an explicitly rejected CSRF request can refresh and retry once. Transaction request IDs remain stable across a manual retry.

Android backups are disabled. No camera, microphone, location or broad external-storage permission is requested. Exports are temporary cache files passed to the user-selected sharing destination and removed after sharing completes. Backend ownership validation remains authoritative.

## Validation

```sh
npm run lint
npm run typecheck
npm test
npm run smoke
```

The smoke script creates and removes its own disposable account against `BASE_URL` (default: the hosted LIFEOS origin). It checks auth/CSRF, exact `99.90` accounting, reports, budgets, goals/progress, the timer lifecycle, a restored client session, export and logout/login. Do not use a personal account for test fixtures.

A development-only Android transport/restart check is available with `EXPO_PUBLIC_NATIVE_SMOKE=1 npx expo run:android` on a disposable emulator (set the variable using your shell's syntax). Use a development build so its native modules match the locked dependencies. It uses separate encrypted QA keys and a disposable account. On the first launch it prepares a paused timer and exact balance, then opens the normal native UI for review. Restart the process to verify encrypted-session/timer recovery and remove the disposable account. The diagnostic entry point is gated by `__DEV__` and is disabled in release builds. Complete both launches to clean up its fixture.

Local logic tests cover CSRF rotation/retry, origin scoping, expiry, late-response session races, no network mutation retries, large decimal amounts, timezone boundaries, date validation and timer display. See the delivery validation document for the final observed APK/device results.
