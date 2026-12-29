# Isai Flow for Android

A [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity):
it opens https://www.isaiflow.in full screen in the phone's own browser. There is
no app code, so website changes reach the app straight away. A new release is
needed only for the icon, name, splash screen or Google's yearly target-version rule.

- Package name: `in.isaiflow.app` (permanent once published)
- Android 8 and later; full screen needs an up-to-date browser that supports
  Trusted Web Activities, such as Chrome. Others show the site with an address bar.

## Build

Needs JDK 17 or later and the Android SDK (platform 36), with `ANDROID_HOME` set.

```bash
cd android
./gradlew bundleRelease lintRelease
```

The bundle for Google Play is `app/build/outputs/bundle/release/app-release.aab`.
For each new upload, raise `versionCode` in `app/build.gradle`.

## Signing key

Release builds are signed with the upload key in `~/isaiflow-signing/`
(`upload.jks` and `keystore.properties`), which is not in git. Without it,
release builds come out unsigned. **Back up that folder somewhere private.**

## First release

1. In `app/privacy/page.tsx`, set `CONTACT_EMAIL` to an address you're happy to
   show publicly. Merge and deploy, then check that these open:
   - https://www.isaiflow.in/privacy
   - https://www.isaiflow.in/.well-known/assetlinks.json
2. Create a developer account at https://play.google.com/console ($25, once) and
   finish Google's identity check. A new personal account also has to be
   [verified on a real phone](https://support.google.com/googleplay/android-developer/answer/14316361)
   with the Play Console app: Android 10 or later, not rooted. A borrowed one is fine.
3. Create the app, then fill in the listing and forms from `store/listing.md`.
4. In **Testing > Closed testing**, upload `app-release.aab` and accept Play App Signing.
5. **Link the site to Google's key.** Google re-signs the app, so its key must be
   listed too, or an address bar shows. In Play Console, search for "App signing",
   copy the **App signing key certificate** SHA-256, and add it next to the
   existing one in `public/.well-known/assetlinks.json`. Merge and deploy.
6. New personal accounts need
   [12 testers opted in for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465).
   Then apply for production access.

Ask at least one tester to check on a real phone: no address bar, playing with
the screen locked for 30 minutes, a phone call, Bluetooth, and moving between
Wi-Fi and mobile data.
