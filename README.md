# AJOSH Music Agent v0.6.0-beta.3

**Private by AJOSH.**

AJOSH is a Windows desktop music assistant and offline player. Import YouTube and YouTube Music watch history, classify tracks with local Ollama inference, and save recordings you have permission to download. Explore your library, favorites, playlists and listening insights without a cloud account for the core features.

## Install or upgrade

1. Extract the complete ZIP to a permanent folder.
2. For an upgrade, quit your old copy from the system tray and back up `%APPDATA%\music-agent\library.json`. Follow [UPGRADE-README.txt](UPGRADE-README.txt) to reuse the prior runtime and download cache.
3. In `AJOSH-MusicAgent`, run `Setup-AJOSH.exe` and choose **Install and launch**.
4. Open **Guided setup**. Returning listeners can also open their existing library from Home.

The unsigned EXE verifies the bundled setup script's SHA-256 fingerprint before launching it with a child-process-only PowerShell policy. This handles scripts marked as downloaded without changing stored execution policies or removing Internet-zone markers. Administrator Group Policy remains in force. Keep the EXE and its matching script together; rebuild the launcher after editing the script. Setup smoke-tests the renderer in a disposable profile and reuses a compatible Electron 45.5.0 runtime. A fresh setup can fetch that runtime from Electron’s official release. No npm installation is required for regular Windows setup. [START-HERE.txt](START-HERE.txt)

## Optional AI review

The Groq connection and Cloudflare Worker integration have been removed. Older Groq selections migrate to local rules with automatic AI turned off; tracks, downloads, playlists, and saved metadata are retained. ChatGPT, manual ChatGPT JSON, Ollama, and local rules remain available. No replacement cloud provider is selected automatically.

ChatGPT sign-in and model discovery do not prove that inference works. **Verify and use ChatGPT** must complete the sample classification before ChatGPT is selected. Responses requests use message-array input with `store: false` and `stream: true`. Failed requests show a bounded explanation, provider code/parameter, and request ID when available, with credentials and full request input redacted. Interrupted or failed streams never count as verification. See [OpenAI's plan-usage requirements](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) and [error handling guidance](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery).

Guided setup counts and groups clear tracks locally. Choose local rules only, or request optional review of unclear titles, missing artists, and ambiguous entries with Ollama or ChatGPT. The download preview shows ready, already offline, and source or retry counts before saving. Guided downloads and AI review run as separate actions. Continue with ChatGPT opens system-browser sign-in. Select an available model and verify it to classify eligible songs using the connected plan. The browser workflow copies a sample or a batch of up to 40 track titles and artist names, then imports the returned JSON. Classifications are saved as batches complete.

Music insights can generate recommendations using a verified ChatGPT connection or import suggestions from the ChatGPT browser. With a Jamendo client ID in Settings, select Save licensed audio to save a uniquely matching recording with explicit download permission. Guided setup and Downloads show progress for classification, active transfers, and the download batch.

## Guided setup

| Step | What you do |
| --- | --- |
| 1. Welcome | Review CPU, memory, storage, graphics and detected local tools. |
| 2. Listening history | Import Takeout JSON or continue with history already on disk. |
| 3. Local AI | Reuse or install Ollama and a compatible Qwen model. AJOSH verifies a real inference response. |
| 4. Performance | Apply Eco, Balanced or Turbo. Advanced limits control the number of tracks per request and in-flight requests. |
| 5. Track review | Test up to ten tracks and review usable, unresolved and failed results. |
| 6. Audio tools | Verify yt-dlp, FFmpeg and FFprobe, choose storage, and optionally test a permitted recording. |
| 7. Music selection | Set plays, language, genre, uncertainty, original audio quality, storage cap and scheduling preferences. |
| 8. History automation | Confirm acquisition scope and choose **Save selected music**. |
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
- On Windows with Go installed, `npm run test:launcher:win` tests script integrity and a harmless downloaded-script fixture. `npm run build:launcher:win` rebuilds `Setup-AJOSH.exe` with the current setup script fingerprint. `Setup-AJOSH.exe --check-integrity` checks the packaged pair without opening setup.
- `node test/browser-check.cjs /optional/screenshots` runs the repeatable Playwright fixture checks when Playwright and Chromium are installed. Set `AJOSH_CHROMIUM` to the Chromium executable if needed.
- `npm install`, `npm run install:electron` and `npm start` are the developer workflow. `npm run dist:win` is the optional x64 NSIS packaging command. See the verification record for the packaged launcher’s scope.
- [TEST-RESULTS.txt](TEST-RESULTS.txt) records the release’s actual runs. [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md) lists the Windows checks still due. [HANDOVER-v0.5.0.md](HANDOVER-v0.5.0.md) covers internals and upgrade details.

The application uses local JSON under `%APPDATA%\music-agent`, the user’s chosen music folder, a loopback Ollama API, and a token-protected loopback extension receiver. AJOSH needs Internet access when installing missing software or acquiring authorized network sources. Offline playback of saved files runs locally.
