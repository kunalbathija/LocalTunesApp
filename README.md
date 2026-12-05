# Local Tunes

Local Tunes is an offline Android player for music already on your phone. Create playlists, save favorites, and pick up where you left off. The app stores playlists, listening history, your optional display name, and your appearance setting locally.

## Play your music

1. Choose **New playlist**, name it, and tap **Choose files**. Touch and hold a song in Android Files to select several at once. The app saves references to the original files. Removing a playlist leaves the audio on the phone.
2. Open a playlist to play, search, or favorite a track. Use **Edit playlist** to add or remove songs. Use **Reorder** or hold a track to open the sequence editor. Long-press and drag, or use **Move up** and **Move down**, then tap **Done**. Start the playlist again to play in its new order.
3. In **Now Playing**, swipe between square cover art and the spinning vinyl when the track has embedded artwork. Long titles, artists, and albums scroll inside their own labels. Tracks without available artwork show the vinyl. The app follows the device's Reduce Motion preference for decorative animations.
4. Under **Settings → Profile**, add or edit a display name. It appears on Home and on your top-song card in **Listening Stats**. Settings also offers System, Light, and Dark appearance.

## How Listening Stats works

- Listening time estimates the time actually spent playing music from playback progress. Paused time and jumps caused by seeking do not count. A qualifying play is counted once per pass after 30 seconds or half the track length, whichever comes first. A loop starts a new pass. Resuming from a bookmark starts measuring from the resumed position.
- A song is identified by its file URI, so the same selected file can appear in multiple playlists without creating multiple stats entries. A separate copy can have a separate entry.
- History is saved by the phone's local calendar day. **7 days** and **30 days** include today. **All time** includes all saved days, with the daily chart showing the latest 30. Use **By time** or **By plays** to change the song ranking. Stats and resume data are saved periodically, so a force stop may lose recent progress.

## Run the app

From PowerShell in the project folder, use a compatible Expo Go build for SDK 58 to preview the screens, file picker, and in-app playback.

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd start
```

Open the QR code on a phone on the same Wi-Fi. Use a standalone APK for background playback, the Android media notification, and lock-screen controls. The media card uses the track's embedded artwork when available. Android controls how it lays out the card.

## Build for Android

### Installable APK

Run the EAS preview build to generate a signed APK for direct installation. Sign in to the configured Local Tunes Expo project if prompted. Keep the original signing key when building an update to an already installed distribution build.

```powershell
npm.cmd run build:apk
```

### Local APK for device testing

Install Android Studio and the required SDK and build tools. The script checks the standard Android Studio Java and Android SDK locations when `JAVA_HOME` and `ANDROID_HOME` are unset. It generates the native Android project and writes `dist/LocalTunes.apk`. The generated debug signing is intended for private testing.

```powershell
npm.cmd run build:apk:local
```

If the Gradle 9.4.1 download times out, point the build to the intact binary ZIP. The script checks its SHA-256 before using it. Gradle may still need internet access for Android dependencies.

```powershell
$env:LOCAL_TUNES_GRADLE_ZIP = Join-Path $env:USERPROFILE 'Downloads\gradle-9.4.1-bin.zip'
npm.cmd run build:apk:local
```

### Google Play App Bundle

Build the signed AAB for Play Console. The package ID is `com.kb.localtunes`. For an update, check that `android.versionCode` in `app.json` is higher than the highest code already uploaded to Play Console, and use the current upload key.

```powershell
eas.cmd build --platform android --profile production
```

The store listing icon is `assets/store/app-icon.png` (512 × 512). The feature graphic is `assets/store/feature-graphic.png` (1024 × 500 RGB). Capture phone screenshots from the standalone build. [Google Play preview asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151)

## Standalone APK checks before distribution

1. Install the exact build you plan to distribute. Check the app icon on the home screen with regular and themed icons if supported. Import songs from two folders, cancel a pick, retry a duplicate, edit and reorder a playlist, and verify the files still play after reopening the app and rebooting.
2. Play tracks with distinct covers and a track with no cover. Compare the square covers in the playlist, mini player, Now Playing, and Stats. Swipe the Now Playing artwork, test a long title, switch Stats date ranges and rankings quickly, and repeat with Reduce Motion enabled.
3. While playing, open the notification shade and lock the phone. Check title, artist, and artwork, and use play/pause and next/previous where shown. Confirm the cover changes across two automatic track transitions and clears on the track without artwork. Keep the app in the background for several minutes, then verify playback and history. Test an interruption and swiping Recents separately. Android Force stop ends playback.
4. In Stats, test at least 30 seconds of uninterrupted playback on a song over a minute, a short track reaching half its duration, a pause, a seek, and Repeat one. Confirm that seeking ahead does not add listening time, repeated passes can count separately, and listening history survives reopening the app.
5. Add a name, change appearance, favorite a song, and pause halfway through. Relaunch to confirm that preferences and favorites persist and **Continue listening** resumes near the saved position.
