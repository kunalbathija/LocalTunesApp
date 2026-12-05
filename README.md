# Local Tunes

An offline Android music player for audio stored on the phone. Favorites, the last listening position, and the System, Light, or Dark theme are saved on the phone.

Choose **New playlist**, enter a name, then use **Choose files** to select one or more audio files in Android Files. Touch and hold a file to start multi-select. Use **Edit playlist** to add or remove songs or change its name. The app stores references to the original audio. Existing playlists remain editable with their last saved tracks.

## Preview in Expo Go

To change a saved playlist's playback order, open it and tap **Reorder** or hold a song. In the sequence editor, hold and drag a row, or select a row and use **Move up** and **Move down**. Tap **Done** to save the order.

Run these from the project folder in a regular PowerShell terminal with network access:

```powershell
npm.cmd install
npm.cmd run typecheck
npm.cmd start
```

Open the QR code on the same Wi-Fi network in Expo Go for SDK 58. Use the preview for file selection and on-screen playback. Use the standalone APK to verify the Android media notification, lock-screen controls, and continuous background playback.

## Build the standalone Android APK with Expo

Use the same EAS cloud build workflow as CorpoRath. From PowerShell, run:

```powershell
npm.cmd run build:apk
```

On the first run, sign in to Expo if prompted, create a separate **Local Tunes** project, and let EAS generate an Android keystore if this is the first standalone APK. If you're updating an APK that's already installed, use its existing signing key. The preview build gives you an APK download link.

## Prepare a Google Play release

Run `eas.cmd build --platform android --profile production` to create a signed Android App Bundle. For a Play Store release, verify the build on a phone and complete the listing in Play Console. The store icon and feature graphic are in `assets/store`. Capture screenshots from the installed app.

## Build locally (optional)

Use Android Studio's SDK Manager to install the platform and build-tools versions required by the generated Android project. The first build needs internet access to download Gradle and dependencies.

```powershell
npm.cmd run build:apk:local
```

If the Android folder was generated with SDK 57, regenerate it once with `npx.cmd expo prebuild --clean --platform android` before building. This replaces the generated Android project.

If Java times out downloading Gradle 9.4.1, download `gradle-9.4.1-bin.zip` in a browser and pass its path to the build. The script verifies the official SHA-256 checksum. Keep the ZIP intact. The first build can still need internet access for Android and Gradle dependencies.

```powershell
$env:LOCAL_TUNES_GRADLE_ZIP = Join-Path $env:USERPROFILE 'Downloads\gradle-9.4.1-bin.zip'
npm.cmd run build:apk:local
```

The script uses the standard Windows Android Studio and Android SDK locations if JAVA_HOME and ANDROID_HOME are unset. The APK is written to dist/LocalTunes.apk. This local build uses Expo's generated debug signing configuration for private installation. For a distribution build with a managed signing key, the optional EAS preview profile also outputs an APK.

## Verify on the Android phone

1. Install the APK, name a playlist, and select several audio files in one pass. Try adding more files from a second folder, cancellation, duplicate picks, and Edit playlist.
2. Press Home or lock the screen. Confirm the Android media card shows the current title and playlist. Try play/pause and skip, and confirm the title updates across two automatic track transitions.
3. Test call interruptions and swiping the app from Recents separately. An Android Force stop ends playback.
4. Relaunch and reboot. Confirm the selected files can still be played and Continue listening restores the saved position.
5. Confirm that removing a playlist leaves the songs on the phone.
