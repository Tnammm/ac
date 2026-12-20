# Windows x64
Install Node.js 26 x64 under Program Files. The installer contains the JS backend and ws dependency. Allow localhost port 17863. The release starts its backend when needed. Exit from the tray. For building, install Rust MSVC, Visual Studio C++ tools, Windows SDK, PowerShell 7 and WebView2.

~~~powershell
pwsh -File scripts/setup.ps1
pwsh -File scripts/build-production.ps1
pwsh -File scripts/start-all.ps1
pwsh -File scripts/health-check.ps1
node tests/connection.mjs
pwsh -File scripts/live-test.ps1
pwsh -File scripts/backup.ps1
pwsh -File scripts/stop-all.ps1
~~~

Use start-backend.ps1 and start-overlay.ps1 separately as needed. health-check and live-test return 2 for missing prerequisites. Live preflight does not perform writes to SDVN. Logs and database reside in %LOCALAPPDATA%\YoungDaSickPlayer. Only restore while stopped with pwsh -File scripts/restore.ps1 -Source <absolute-backup-path>. A previous copy is retained. Sign in again. Never upload the database, backups or desktop.bin.
Run pwsh -File scripts/detect-version.ps1 for active launcher and depot metadata. Optional YDS_SERVER_ROOT and YDS_SERVER_MANIFEST point to a permitted local dedicated installation and its Steam manifest.
