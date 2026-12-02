# AJOSH Music Agent v0.5.0 handover

**December 2, 2026**  
**Private by AJOSH.**

Continue from the full v0.5.0 Windows ZIP. Its source and packaged tests are the implementation reference. The prior handover and v0.4.0 records are useful for project history. The user reported a successful Windows history import and playback of an individually saved recording in v0.4.0. Those reports apply to that version.

## Product and user journey

AJOSH is a Windows-first, local-first assistant for turning retained YouTube listening history into an offline music collection. It imports Google Takeout, groups watches into tracks, uses heuristics and local Ollama classification, applies music selection preferences, and saves authorized recordings. Playback, favorites, custom and automatic playlists, music insights, diagnostics and optional Chromium extension sync are built in. The user’s existing history, configured model and downloads should be reused during upgrades.

A new library opens Guided setup. A library with existing events opens Home with a setup entry point. The ten steps are Welcome, Listening history, Local AI, Performance, Classification test, Audio tools, Music selection, History automation, Browser sync and Setup complete. Completion derives from persisted evidence and current tool availability. Session checks and render changes do not reset evidence. Changing the selected AI model invalidates dependent verification. Browser sync can be deferred. Finishing opens the library.

| Step | Backend evidence |
| --- | --- |
| Welcome | Real hardware, disk and tool detection has run. |
| Listening history | At least one valid event exists in the library. Reimport of identical video and timestamp is idempotent. |
| Local AI | The selected local model has returned a usable inference response. |
| Performance | The user applied a performance mode. |
| Classification test | At least one of up to ten attempted tracks returned a usable music/other classification. Failed or unresolved test tracks can be retried. |
| Audio tools | yt-dlp, FFmpeg and FFprobe return executable checks. The optional download test uses the verified acquisition path and the regular player. |
| Music selection | A validated selection has been saved. |
| History automation | The authorized guided pass reached an outcome and persisted its results. Issues remain visible in Activity and Downloads. |
| Browser sync | A fresh authenticated playback event was received, or the optional step was deferred. A pairing handshake has its own state. |
| Setup complete | The prior evidence is valid and the user chose to open the library. |

## Source map

| Files | Responsibilities |
| --- | --- |
| main.js | Application lifetime, JSON persistence, task integration, automation, queue operations, loopback extension receiver, narrow IPC handlers and audio protocol. |
| preload.js | Context-bridge API with explicit channel names. Snapshot and subscription callbacks expose data only. |
| index.html, style.css, renderer.js, assets/ | New application shell, listening views, guided setup, operation-local feedback, persistent activity and audio controls. Artwork is generated placeholder art. |
| wizard.js | Step order, validation, persistent evidence interpretation and navigation. |
| tasks.js | Stable task IDs, lifecycle, progress, exclusive work guard and cancellation. |
| selection.js, history-automation.js | Shared preferences, preview, acquisition matching, storage budget, grouping and queue eligibility. |
| core.js | Takeout parsing, video and event IDs, track grouping, metadata rules and direct HTTPS audio streaming. |
| ai.js, ai-engine.js | Local Ollama discovery, model reuse and setup, streamed model layers, inference verification, structured outputs, recoverable request splitting and guarded concurrency. |
| acquisition.js, upgrades.js, tools-windows.js | Permitted yt-dlp acquisition, staged FFprobe validation, unchanged originals, enhanced FLAC, Jamendo, WinGet refresh and schema defaults. |
| extension/ | Manifest V3 local listening capture, event spool, authenticated pairing and event handoff. |
| Setup-AJOSH.ps1, Setup-AJOSH.exe, launcher-source/ | WinForms setup, runtime download and validation, environment recovery, shortcuts, startup smoke test, and the existing unsigned graphical launcher. |
| startup-check.js, test/ | Startup navigation and protected API checks, Node tests, main-process test harness, Chromium fixture and browser runner. |

## Pipeline behavior

1. The wizard verifies local prerequisites and requests permissions for the selected scope. The default scope is approved direct sources and optional licensed discovery. The broader history acquisition scope requires affirmative permission for the selected eligible recordings.
2. The pipeline scans history, reuses existing classifications, and analyzes eligible unknown tracks. When language or genre filters need it, the AI can enrich otherwise identified tracks while preserving their existing title, artist, kind, and grouped track ID.
3. A shared criteria function applies plays and optional language and genre filters. Tracks whose classification is uncertain and have an approved direct source can be included when the user allows uncertainty. YouTube acquisition requires a track identified as music.
4. Direct and YouTube acquisition run inside the same task. Queue entries are keyed by video ID and checked again against stored downloads at transfer time. Intake and transfers are serialized with other exclusive workloads. Fast reads and settings can accompany the current task.
5. Direct downloads stream into a temporary file. yt-dlp writes resumable partial files into an artist-local staging directory. FFprobe validates an audio stream before registration. Existing recorded files keep their path and original format. The optional enhanced copy has its own path.
6. Valid AI results, downloads and queue transitions are checkpointed. Pausing or cancelling preserves completed work. Resume recalculates candidates and skips saved recordings. The persisted guided run flag supports interrupted sessions. Manual and scheduled retries remain bounded per video.
7. The primary status line favors the action started by the user. It displays real counts, transfer progress or stage text. Section messages appear immediately before the related action panel and survive route changes.

## Performance and Windows dependencies

Ollama uses loopback port 11434. AJOSH checks installed model tags and running model allocation. Auto mode prefers a compatible installed model and recommends a small Qwen according to RAM if one is missing. Explicit preferences remain possible. An HTTP response from a status endpoint alone cannot complete the inference step. Setup only installs missing requirements after confirmation.

Resource controls use current available memory, preset and user limits and observed Ollama model allocation. Two concurrent requests are an upper bound for Turbo on suitable systems. Ollama decides execution on its side. AJOSH does not force a GPU, change Ollama environment variables or guarantee a speedup. A previous alternate-port GPU demonstration does not establish the allocation used by the default runtime. Review the current model allocation under Diagnostics.

Windows tool detection checks the running PATH, WinGet links and package locations, and the common Ollama installation directory. WinGet return messages describe install attempts. Readiness always requires checking the executable or local service afterward. The installer keeps the runtime version and prior resumption, checksum, runtime locking and rollback logic.

## Privacy and upgrade safety

The shared state remains `%APPDATA%\music-agent\library.json`. Schema 2 persists and adds wizard and playlist fields. Existing events, manual overrides, favorites, metadata, audio paths, queues, tokens and settings are retained. The first upgrade that adds wizard state keeps a copy of the previous JSON as `library.json.v050-safety.bak`. The regular exported settings backup omits the browser code and Jamendo client ID.

The renderer uses a sandboxed Electron window with context isolation and no Node integration. Navigation and window creation are denied. Main-process IPC checks the registered window, top frame and packaged page URL. The local media protocol streams a previously registered recording and accepts byte-range requests. The extension receiver binds to loopback and verifies the bearer token for pairing and playback. No Google password or browser cookie is collected for capture. Explicit network acquisitions send the request to the selected provider, and model installation contacts its package provider.

Older folders and cached runtimes should be kept when upgrading until the new app is verified. Never use the prior test history or simulated screenshot counts as the user’s own data. [UPGRADE-README.txt](UPGRADE-README.txt)

## Support and handoff

Use the complete ZIP for subsequent engineering sessions, plus this handover. The browser fixture intentionally uses fictional titles and a generated waveform. The implementation status and test record distinguish source checks, simulated integration and real-device work. Current Windows sign-off needs fresh install and upgrade, runtime reuse/resume, live Ollama and actual allocation, one explicitly authorized download and offline playback, optional extension pairing on Chrome or Edge, and a permitted bulk run with pause, restart and retry. [IMPLEMENTATION-STATUS.md](IMPLEMENTATION-STATUS.md) · [TEST-RESULTS.txt](TEST-RESULTS.txt)

## Next-version TODO

- [ ] **Progress bar for each download.** Show a bar on each track’s download row or card with bytes transferred, percentage when the total is known, and the current stage. Show validation after transfer, then the actual saved, failed, or cancelled outcome.
- [ ] **Progress bar for the AI classification test.** In Guided setup step 5, show tracks processed out of the selected sample and separate usable, unresolved, and failed counts. While Ollama is loading, processing, or retrying a batch, show the current stage and elapsed time. Advance the track count as results are processed.
- [ ] **Progress bar for bulk downloads.** Show overall tracks processed out of the queued total, with separate saved, failed, and skipped counts. Keep an individual bar on each active track. During earlier scan, classification, and queue preparation stages, show progress for the current stage and update aggregate counts when the queue is established.

Use backend events for updates. Show an indeterminate bar when the total is unknown, retain progress when switching pages, and show the correct state after pause, retry, cancellation, or completion.

## Official references

- Electron security, isolation and sandbox guidance informed the desktop settings and frame validation. [Electron security](https://www.electronjs.org/docs/latest/tutorial/security)
- Ollama model pulls, allocations and classification output were checked against the maintained API. [Pull a model](https://docs.ollama.com/api/pull) · [Running models](https://docs.ollama.com/api/ps) · [Structured outputs](https://docs.ollama.com/capabilities/structured-outputs)
- Tool handling follows documented WinGet installation behavior, FFprobe stream inspection and yt-dlp command options. [Microsoft WinGet install](https://learn.microsoft.com/en-us/windows/package-manager/winget/install) · [FFprobe](https://ffmpeg.org/ffprobe.html) · [yt-dlp](https://github.com/yt-dlp/yt-dlp#usage-and-options)
- The sync setup uses browser development mode and an unpacked Manifest V3 extension. [Chrome extension getting started](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)
