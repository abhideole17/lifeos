# Android delivery

Date: 6 December 2026, Asia/Kolkata.

The Android client is a React Native application with Expo SDK 58, Expo Router and native views. It connects to the existing HTTPS LIFEOS backend and uses the same accounts and stored records as the website. No additional hosted services were created.

## Observed validation

| Check | Result |
|---|---|
| Expo lint | Passed, no errors or warnings |
| TypeScript | `tsc --noEmit` passed |
| Logic tests | 8 passed: session/CSRF rotation and retry, expiry, origin scoping, late-response race, no network mutation retry, exact money, timezone/date validation and timer display |
| GitHub mobile CI | Passed on Ubuntu / Node 24: locked install, lint, typecheck, eight tests and Android export for final app commit ec1b147 |
| Full GitHub workflow | Java, frontend, Docker smoke and browser tests also passed for ec1b147 after pinning the browser job to Ubuntu 24.04 |
| Production bundle | Android Hermes export passed with Expo Router |
| Live API smoke | Passed using the new client API class: registration, exact 99.90 balance after a 0.10 expense, reports, budget, goal/progress, timer start/pause/resume/stop, session restoration, export and logout/login |
| Android native protocol | Passed on Android 16/API 36 using Expo Go: HTTPS, explicit cookies, CSRF, encrypted SecureStore, exact accounting and paused-timer recovery after force-stopping and restarting the process |
| Signed release build | Passed: 18m 8s, 547 Gradle tasks (434 executed / 113 up-to-date) |
| APK integrity | APK v2/v3 signature verification and 16 KB ZIP alignment check passed |
| Package metadata | com.lifeos.personal, version 1.0.0 / code 1, minimum API 24, target API 36, ARM64 + x86_64 |
| Release settings | Backups and cleartext HTTP disabled; release is not debuggable |
| Signed APK install/launch | Installed successfully on the API 36 emulator; cold activity launch returned OK in 1.62 s, LIFEOS was the resumed activity, and its native welcome UI rendered with no app AndroidRuntime/ReactNativeJS fatal errors |
| Native fixture cleanup | Both phases completed; the disposable account and encrypted QA checkpoint were removed |

The locked dependency audit reports three moderate findings in inherited Expo build tooling; no high or critical findings were reported.

The final emulator displayed an unrelated Android System UI ANR dialog over the rendered LIFEOS welcome screen. This limits clean visual review on this host; it was not a LIFEOS crash. Physical-device and broader manual navigation/accessibility testing remain to be done.

The device checks use a separate development-only QA session key. The production client never stores a password. Logic/API checks are not a substitute for manual accessibility testing and checking a range of physical phones. No iOS binary or Play Store submission is included. Existing backend/web test evidence in VALIDATION.md retains its original dates.

## Install and use

Download `LIFEOS-android.apk`, transfer it to an ARM64 Android 7.0+ phone, open it and allow installation from the app used to open the file when Android requests it. Sign in with your LIFEOS email/password, or register in the app. The APK also includes x86_64 for emulators. It includes the production JavaScript bundle and does not require Expo Go, Metro or a developer computer.

An internet connection is required for data operations. Render Free can take a few minutes to wake after inactivity. Timers are persisted by the server and continue while Android is closed. CSV import/export remains available on the web; Android provides JSON export through the native share sheet. No bank sync, notification schedule, password-recovery service or offline write queue is included.

See [mobile/README.md](../mobile/README.md) for source, build prerequisites, secure session handling and the Windows APK build script. The private signing key is local in the ignored `mobile/.credentials` directory; preserve it for compatible future updates and never publish it.

## Release artifact

- File: `LIFEOS-android.apk`, 55,147,741 bytes (about 52.6 MiB).
- APK SHA-256: `3d799d784699b2c79f28aed90448c5c2444ebba70fd6af26589540ad4586e3d8`.
- Signing certificate SHA-256: `c1993c140b795d62fdd5f4c5c42ee4a6a6178b09eb78097a057edb18efeebf2a`.
- Local Windows builds regenerate the native-module discovery cache and bound CMake paths for both the app and native libraries. These changes live in the build script/config plugin; generated Android source is not edited by hand.
