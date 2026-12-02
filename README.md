# AJOSH Music Agent v0.5.0

**Private by AJOSH.**

AJOSH is a Windows desktop music assistant and offline player. Import YouTube and YouTube Music watch history, classify tracks with local Ollama inference, and save recordings you have permission to download. Explore your library, favorites, playlists and listening insights without a cloud account for the core features.

## Install or upgrade

1. Extract the complete ZIP to a permanent folder.
2. For an upgrade, quit your old copy from the system tray and back up `%APPDATA%\music-agent\library.json`. Follow [UPGRADE-README.txt](UPGRADE-README.txt) to reuse the prior runtime and download cache.
3. In `AJOSH-MusicAgent`, run `Setup-AJOSH.exe` and choose **Install and launch**.
4. Open **Guided setup**. Returning listeners can also open their existing library from Home.

The included unsigned EXE launches the existing graphical PowerShell setup. Setup smoke-tests the renderer in a disposable profile and reuses a compatible Electron 45.5.0 runtime. A fresh setup can fetch that runtime from Electron’s official release. No npm installation is required for regular Windows setup. The archive ships the complete source, launcher and setup scripts. [START-HERE.txt](START-HERE.txt)

## Guided setup

| Step | What you do |
| --- | --- |
| 1. Welcome | Review CPU, memory, storage, graphics and detected local tools. |
| 2. Listening history | Import Takeout JSON or continue with history already on disk. |
| 3. Local AI | Reuse or install Ollama and a compatible Qwen model. AJOSH verifies a real inference response. |
| 4. Performance | Apply Eco, Balanced or Turbo. Advanced limits control the number of tracks per request and in-flight requests. |
| 5. Classification test | Test up to ten tracks and review usable, unresolved and failed results. |
| 6. Audio tools | Verify yt-dlp, FFmpeg and FFprobe, choose storage, and optionally test a permitted recording. |
| 7. Music selection | Set plays, language, genre, uncertainty, original audio quality, storage cap and scheduling preferences. |
| 8. History automation | Confirm acquisition scope and choose **Analyze & download my music**. |
| 9. Browser sync | Pair the optional Chrome or Edge extension and verify a playback event, or skip the step. |
| 10. Setup complete | Review readiness and open the music library. |

In Google Takeout, select **YouTube and YouTube Music**, include history, choose JSON, and download and extract the export. Select `watch-history.json` in AJOSH. Import deduplicates the same video and timestamp. Counts reflect recorded watch events. [Google Takeout](https://takeout.google.com/)

## Save and play music

**Approved sources only** is the default bulk scope. Add an explicitly authorized direct HTTPS audio link in a track’s details or import a manifest with an `authorized: true` field for each matching title and artist. Jamendo discovery is optional and requires a client ID. A recognized title remains cataloged when AJOSH cannot find an approved source. The separate YouTube scope requires your confirmation for the entire eligible selection. For a single recording, use **Download with permission** and confirm permission for that item.

The quality setting selects an original stream where supported. A direct source keeps the original bytes provided. Compact YouTube acquisition can report an unavailable format if there is no matching low-bitrate stream. Enhancement writes a separate FLAC copy, with original and enhanced playback available from **Now playing**. You can seek, change volume, shuffle, repeat, reorder the playback queue, or organize saved recordings in custom playlists.

Open **Activity** above the persistent player to view live work, failures and available pause or cancel controls. **Resume** continues pending history work from stored classifications and queue entries. Use **Downloads** for failed or pending retrievals and **Diagnostics** for classification retries and local AI details.

## Browser sync

1. In Guided setup, open the extension folder and copy the pairing code.
2. In Chrome open `chrome://extensions`. In Edge open `edge://extensions`. Enable Developer mode, choose **Load unpacked**, and select the opened extension folder.
3. In the extension toolbar popup paste the code and select **Pair browser**. Keep AJOSH open or in the system tray.
4. Play a YouTube or YouTube Music video for 30 seconds. **Check connection** distinguishes authenticated pairing from receipt of a playback event.
5. If desired, enable future acquisition only for recordings you are authorized to save. Scheduled AI and approved-source acquisition can also be enabled through music selection.

An existing unpacked extension can be reloaded from its browser extension page after an in-place upgrade. When upgrading to a new folder, load the copy from that folder and pair it. The app retains the existing pairing code. [Chrome extension development guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)

## Development and verification

- `npm test` runs Node tests using local fixtures. A real FFmpeg test probes WAV audio and makes a playable FLAC copy when FFmpeg is installed.
- `node test/browser-check.cjs /optional/screenshots` runs the repeatable Playwright fixture checks when Playwright and Chromium are installed. Set `AJOSH_CHROMIUM` to the Chromium executable if needed.
- `npm install`, `npm run install:electron` and `npm start` are the developer workflow. `npm run dist:win` is the optional x64 NSIS packaging command. See the verification record for the packaged launcher’s scope.
- [TEST-RESULTS.txt](TEST-RESULTS.txt) records the release’s actual runs. [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md) lists the Windows checks still due. [HANDOVER-v0.5.0.md](HANDOVER-v0.5.0.md) covers internals and upgrade details.

The application uses local JSON under `%APPDATA%\music-agent`, the user’s chosen music folder, a loopback Ollama API, and a token-protected loopback extension receiver. AJOSH needs Internet access when installing missing software or acquiring authorized network sources. Offline playback of saved files runs locally.
