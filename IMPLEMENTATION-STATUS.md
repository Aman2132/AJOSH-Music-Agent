# AJOSH v0.6.0-beta.3 implementation status

Beta.3 removes Groq, corrects the ChatGPT Responses input contract, surfaces
redacted provider diagnostics, and rebuilds the Windows launcher with a setup
script fingerprint and child-process-only execution policy. The native launcher,
Electron startup, Chromium workflow, and 47 Node tests pass on Windows.
Live ChatGPT verification still requires signing in and testing the beta app;
the isolated diagnostic did not have access to the saved protected credentials.

| Area | Delivered | Verification |
| --- | --- | --- |
| Guided setup | Ten persistent steps, evidence-based gating, contextual instructions, retries, optional browser sync | Node wizard tests and Chromium fixture |
| Listening app | Redesigned Home, Library, Favorites, Playlists, Now playing, Downloads, Insights, Automation, Settings and Diagnostics | Screenshot inspection and Chromium navigation |
| Activity and buttons | Stable task state, measured progress, foreground priority, concurrent read task handling, pause/resume, contextual panel messages | Task tests, Chromium regression and main-process harness |
| Local AI | Detected or reused Ollama and Qwen, setup consent, streamed layer bytes, usable inference check, real classification test controls, memory-aware dispatch | Mocked Ollama and existing AI engine tests |
| Audio acquisition | Approved scopes, tool discovery, storage and original-format selection, staged validation, queue retries, preservation of originals | Mocked provider runs and real FFprobe/FFmpeg fixtures |
| History automation | One task from history scan through selection, queueing, downloads and validated playback registration | Main-process handler test with controlled AI and downloads |
| Optional event sync | Authenticated pairing, independent receipt verification and future playback queue settings | Real loopback HTTP call against simulated desktop |
| Upgrade | Shared state paths, backup before wizard-state migration, prior runtime and cache reuse, runtime smoke fixture | Data preservation tests and installer source assertions |
| Windows package | Complete source ZIP with existing WinForms installer and its original unsigned EXE launcher | Archive verification and source regression checks |

## Prior issues

| Issue | Current behavior |
| --- | --- |
| Electron timeout or partial archive loss | Installer retains partial downloads for retry and verifies SHA-256 before extraction. |
| Windows executable locking and rollback | Runtime promotion uses the final folder before the smoke launch. Directory move retries and rollback are retained. |
| File association and partial patch launches | The existing GUI launcher and all required source files ship together. Setup checks for the redesigned files before proceeding. |
| WinGet already-installed and stale PATH | Installation checks known links and package folders again and treats verified executable availability as the outcome. |
| Ollama HTTP 500, malformed JSON or truncation | Existing error taxonomy, structured output validation, work isolation and adaptive dispatch retained. Systemic errors pause the cycle. |
| Misleading completions and disabled buttons | Real terminal states, retry recovery and inline feedback replace global page banners. |
| Imported history never queued | The wizard runs the batch and applicable queues under one history activity. Previously saved recordings are skipped. |

## Outstanding Windows checks

1. Run a clean Windows install and an upgrade using an existing Electron 45.5.0 runtime and cache. Verify Start menu/Desktop shortcuts and inspect the real installer smoke result.
2. Observe real Ollama verification, classification quality, memory pressure and allocation on each target configuration. Benchmark before assuming Turbo improvement.
3. Verify WinGet recovery on a machine with one or more missing tools. Run a fully authorized direct source or YouTube acquisition, FFprobe validation and offline playback after network disconnect.
4. Pair the unpacked extension on Chrome and Edge and confirm a real browser playback event.
5. Run a permitted full history pass on Windows, including failed acquisition, interruption and resume. Verify music storage limits and behavior at Windows display scaling.

A new standalone NSIS installer was unavailable for Windows build and verification in this environment. Setup-AJOSH.exe launches the existing graphical script, which can obtain the pinned runtime on first use. The browser screenshots use demonstration data. Approved sources only is the default bulk scope, so an identified song can remain unsaved when it lacks an approved source. [TEST-RESULTS.txt](TEST-RESULTS.txt)
