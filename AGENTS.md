# Standing Release Rule ("update" / "push update")
Whenever the user says "update", "push update", "release", or asks to publish changes to users, ALWAYS execute the full dual-platform release pipeline automatically without pausing for confirmation:
1. **Version Bump:** Read `android/app/build.gradle`, increment `versionCode` by +1, bump the patch version of `versionName`, and sync `CURRENT_APP_VERSION` in `src/utils/appUpdater.ts` to match.
2. **Verify & Build Web/PWA:** Run `npx tsc -b --noEmit` (0 errors) and `npm run build` (0 errors). Confirm `dist/` contains the manifest, service worker, and `apple-touch-icon.png`.
3. **Update iPhone PWA (Git Push):** Stage and commit all changes (`Release v<NEW_VERSION>`) and push to `origin main` so the live iPhone PWA auto-updates.
4. **Update Android APK (Signed Release + GitHub Releases):**
   - Run `npx cap sync android` and `.\gradlew.bat assembleRelease --no-daemon --offline` inside `android/` (signed with `deengym-release.jks`).
   - Copy `android/app/build/outputs/apk/release/app-release.apk` to `releases/DeenGym-v<NEW_VERSION>-release.apk` and Desktop.
   - Publish `v<NEW_VERSION>` to `mohammedshezin07-netizen/deengym` via `gh release create` with the signed APK attached.
5. **Report:** Print the new version number, APK size, git push status (live iPhone PWA URL), and live GitHub Release URL (Android).
