# Windows evidence
2026-12-20 19:12 +07 · Windows 10.0.26300 · candidate 1.6.0, dirty base 89c589c · client manifest 27525491, server build unknown. Local operations.log in %LOCALAPPDATA%\YoungDaSickPlayer. No game operation ID.
Preflight expected running game, verified bridge and overlay. BLOCKED. Game and dedicated processes absent. Public server reported online, database v1 reachable. Steam form returned HTTP 200 at /openid/loginform/. node tests/connection.mjs passed authenticated REST/WS snapshot and unauthenticated denial checks. Backup integrity passed. These are integration observations only.

| Live ID | Expected evidence | Actual |
|---|---|---|
| 1 | Steam callback and verified session | PASS · local identity |
| 2 | Join with matching identity | BLOCKED · no live evidence |
| 3 | Health comparison | BLOCKED · no live evidence |
| 4 | Hunger delta | BLOCKED · no live evidence |
| 5 | Thirst delta | BLOCKED · no live evidence |
| 6 | Growth delta | BLOCKED · no live evidence |
| 7 | Prime and Elder state | BLOCKED · no live evidence |
| 8 | Three verified bone percentages | BLOCKED · no live evidence |
| 9 | Three diet groups | BLOCKED · no live evidence |
| 10 | Save and validate snapshot | BLOCKED · no live evidence |
| 11 | Load and compare restored state | BLOCKED · no live evidence |
| 12 | Retired | Out of scope |
| 13 | In-game hotkeys | PARTIALLY_SUPPORTED |
| 14 | Reconnect and refresh | BLOCKED · no live evidence |
| 15 | Garage persistence after restart | BLOCKED · no live evidence |
| 16 | Cross-account isolation | BLOCKED · no live evidence |
| 17 | FPS and hardware comparison | BLOCKED · no live evidence |
| 18 | Build change invalidation | BLOCKED · no live evidence |

For each live run append time, environment, build IDs, commit, expected and observed results, PASS/FAIL, redacted log path, operation ID and limitations.
2026-12-20 19:16:19 +07 · Windows 10.0.26300 · 1.6.0 dirty base 89c589c · installer a3dd9251ea11b98792e74659f7ead00059636eff37e662750b4a387942ea0a54 · active game build unknown, SDVN local depot 376212_7022929010820895867, server build unknown. Test 01 PASS for local Steam identity. Browser sign-in initiated from overlay. Backend verified assertion, SQLite audit_logs steam.verified at 1797768979364 and one active session. Profile displayed SteamID64, no display name or avatar verified. No server authorization implied. Test 13 PARTIALLY_SUPPORTED: game and overlay processes responding, F10 opened Garage, F9 toggled interaction with overlay focused. Game focus and F8 not verified. Operation ID not applicable. Local log operations.log and SQLite audit_logs.

2026-12-20 19:20:45 +07 · same 1.6.0 installer and dirty base · test 18 partial. Local dedicated process now present with log version 0.21.784, network version 42 and checksum 1531937975. Steam session present, game and overlay running. Preflight exited 2 because the SDVN bridge was unavailable. Local process does not establish SDVN identity. See operations.log.
