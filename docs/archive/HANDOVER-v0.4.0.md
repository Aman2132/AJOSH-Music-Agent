# AJOSH Music Agent — v0.4.0 developer handover
**2026-12-01 · Private by AJOSH**

## Ground truth
v0.4.0 source was created **from the full user-supplied v0.3.1 Windows ZIP**, not from scratch. This release adds `ai-engine.js` and `acquisition.js`, modifies `ai.js`, `main.js`, `core.js`, `upgrades.js`, `preload.js`, `renderer.js`, `index.html`, `package.json`, and adds tests/docs. The full prior v0.3.1 project handover remains relevant for the earlier history and product goals. This file records **new changes**, not a claim of full Windows proof.

### Implemented in this source package
1. An internal AI dispatcher supports actual multi-item structured prompts, exact ID mapping, per-item accepted commits, recursive split/single fallbacks, bounded retries, systemic HTTP failure circuit breaking, resource-memory-based policy, and cancellable Eco/Balanced/Turbo modes. The default is Balanced (batch 8, concurrency 1); Turbo is batch 12 with at most two concurrent requests when RAM permits. More aggressive parallelism is intentionally deferred until measured on the actual user's AMD Ryzen 7 5700U integrated GPU laptop.
2. Ollama API requests now distinguish HTTP, network, malformed inner/outer JSON, truncated generation, invalid fields/IDs, and cancelled calls. Small failures are retried or queued; systemic failures pause the AI queue and preserve committed classifications. Persistent `aiFailures` and `aiStats` supplement existing schema 2 data.
3. **AI agent > Run small AI batch** limits the work to a configurable count (default 10, up to 100), separate from full automation. True progress and failure statuses are displayed. This prevents the old mislabeled unbounded "Run batch" behavior.
4. Setup & tools now includes a seven-step guided wizard whose progress is saved in settings. It reuses model/FFmpeg, guides Chrome/Edge extension pairing, can check/install yt-dlp through Winget, guides a one-song playback/acquisition test and enables automation last.
5. Optional `yt-dlp` acquisition uses a video ID, `bestaudio`, a fixed URL, `--ignore-config`, no playlist, original encoding and per-artist storage. The browser bridge queues *new* playback after 30 seconds only if enabled and permission is acknowledged. Unknown content can be identified first; non-music is skipped. A persistent `youtubeQueue` keyed by original video ID and `videoDownloads` prevent AI relabeling from breaking downloaded file associations. Automatic acquisition of past imported watch history is intentionally not enabled.
6. Existing premium 11-page UI, local player, private bridge, settings, scheduled direct authorized/Jamendo downloading, FFmpeg, and installation smoke test retained. New extensions are optional and do not need API subscriptions.
7. On normal startup, the first read of existing `library.json` produces a backup `library.json.v031-safety.bak` before migration/save. The existing `%APPDATA%\music-agent` path is not changed; previous user-generated files are not bundled in the ZIP.

### Verification performed outside Windows
- Automated test suite **27 passed / 0 failed** (existing 15 + new 12), including mocked external yt-dlp executable and mixed-failure batch inference.
- Chromium renderer simulation (protected desktop API replaced with sample mock) loaded v0.4.0, rendered 5 sample events and navigated AI/Downloads/Automation/Setup without JS exceptions.
- All edited JavaScript files passed Node syntax checks. ZIP integrity is checked before delivery.

### Do not claim verified until user reports
- Successful native Windows setup on the actual laptop; real Ollama JSON Schema responses; actual GPU allocation at port 11434; successful yt-dlp retrieval from an authorized YouTube video; real Chrome/Edge extension pairing; offline audio playback; true measured CPU/GPU throughput; signed EXE. Universal downloading of any YouTube song is **not a guarantee**.

### Windows continuation steps
1. Quit v0.3.1 from tray, manually back up real `library.json` and leave old version intact.
2. Extract full new ZIP to a new permanent folder. Copy complete compatible `runtime` + `runtime-downloads` if wanted; no reinstall of Ollama/Qwen.
3. Launch `Setup-AJOSH.vbs` > Install and launch; verify sidebar v0.4.0, historical events and original music.
4. Follow guided Setup 1–7. Test a 10-track Balanced batch. Capture Activity log if an Ollama request fails, noting that only mock tests were run here.
5. If desired, explicitly enable permitted YouTube acquisition. Check/install yt-dlp, verify extension pairing, play a permitted song for 30+ seconds and review queue, saved format and player. Do not confuse successful import or queueing with successful download.
6. Benchmark Balanced vs Turbo on the same sample, with only one Ollama server at default 11434, measuring RAM/CPU/GPU, correctly validated tracks/minute and actual listening responsiveness.

### Known limits
- The source installer remains unsigned and Windows runtime isn't bundled. Existing GUI setup may download Electron 45.5.0 if no compatible runtime is present.
- `yt-dlp` is an external executable and YouTube can change access/delivery mechanisms. Retrieval uses no cookies, no DRM bypass and no guarantee of access. The optional feature is restricted to media you may download.
- CPU load, battery and temperature monitoring are not yet implemented; RAM-based guards are conservative. GPU config setting and actual offload must be verified outside AJOSH, although `/api/ps` allocation info is displayed after **Check runtime**.
- The app reuses a local JSON database; bounded batch commits reduce but do not eliminate full-file serialization. SQLite migration, rich artwork, automatic lawful multi-provider commercial sources, visualizer and advanced audio restoration remain future work.

For precise installation, see `UPGRADE-README.txt`; for full implementation status, see `IMPLEMENTATION-STATUS.md`.
