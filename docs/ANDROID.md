# Android delivery

Date: 6 December 2026, Asia/Kolkata.

The Android client is a React Native application with Expo SDK 58, Expo Router and native views. It connects to the existing HTTPS LIFEOS backend and uses the same accounts and stored records as the website. No additional hosted services were created.

## Observed validation

| Check | Result |
|---|---|
| Expo lint | Passed, no errors or warnings |
| TypeScript | `tsc --noEmit` passed |
| Logic tests | 8 passed: session/CSRF rotation and retry, expiry, origin scoping, late-response race, no network mutation retry, exact money, timezone/date validation and timer display |
| Production bundle | Android Hermes export passed with Expo Router |
| Live API smoke | Passed using the new client API class: registration, exact 99.90 balance after a 0.10 expense, reports, budget, goal/progress, timer start/pause/resume/stop, session restoration, export and logout/login |
| Android native protocol | Passed on Android 16/API 36 using Expo Go: HTTPS, explicit cookies, CSRF, encrypted SecureStore, exact accounting and paused-timer recovery after force-stopping and restarting the process |
| Native fixture cleanup | Both phases completed; the disposable account and encrypted QA checkpoint were removed |

The device checks use a separate development-only QA session key. The production client never stores a password. Logic/API checks are not a substitute for manual accessibility testing and checking a range of physical phones. No iOS binary or Play Store submission is included. Existing backend/web test evidence in VALIDATION.md retains its original dates.

## Install and use

Download `LIFEOS-android.apk`, transfer it to an ARM64 Android 7.0+ phone, open it and allow installation from the app used to open the file when Android requests it. Sign in with your LIFEOS email/password, or register in the app. The APK also includes x86_64 for emulators. It includes the production JavaScript bundle and does not require Expo Go, Metro or a developer computer.

An internet connection is required for data operations. Render Free can take a few minutes to wake after inactivity. Timers are persisted by the server and continue while Android is closed. CSV import/export remains available on the web; Android provides JSON export through the native share sheet. No bank sync, notification schedule, password-recovery service or offline write queue is included.

See [mobile/README.md](../mobile/README.md) for source, build prerequisites, secure session handling and the Windows APK build script. The private signing key is local in the ignored `mobile/.credentials` directory; preserve it for compatible future updates and never publish it.
