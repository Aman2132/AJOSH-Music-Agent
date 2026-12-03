AJOSH MUSIC AGENT v0.6.0-beta.2 UPGRADE
Private by AJOSH.

1. Quit the previous version from the system tray. A closed window may
   still be running in the tray.
2. Copy %APPDATA%\music-agent\library.json to a safe location and retain
   the old application directory. Keep local music and Ollama files.
3. Extract the full v0.6.0-beta.2 ZIP to a new permanent location. Keep the
   archive's AJOSH-MusicAgent directory intact.
4. If the prior install used Electron 45.5.0, copy its full runtime and
   runtime-downloads directories into the new app folder. You may also
   copy a verified runtime-downloads cache on its own.
5. Open Setup-AJOSH.exe and select Install and launch. Verify v0.6.0-beta.2
   under Diagnostics. Confirm the library counts and an existing song.
6. Open Guided setup. A ready history step can be advanced immediately.
   The local model and audio tools are verified using the new guide.

AJOSH retains its shared AppData location. It writes
library.json.v050-safety.bak from the prior library on the first upgrade
that adds wizard state. The copy preserves sensitive local pairing and
provider configuration. Keep it private. The regular Settings backup
omits the pairing code and Jamendo client ID.

To roll back the app, quit v0.6.0-beta.2 from the tray and open the previous
application folder or shortcut. Keep a separate copy of the current
library before trying an earlier version. Earlier builds may ignore
the new wizard and playlist fields. Restore your verified backup only
if you intend to discard data added after the backup.

Setup retains partial Electron archives for retry in runtime-downloads,
checks SHA-256 and uses directory retries and rollback around runtime
replacement. If setup fails, use Open log or inspect
%LOCALAPPDATA%\AJOSH\SetupLogs. Keep the full app folder, runtime and cache.
