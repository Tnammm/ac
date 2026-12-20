# Dependencies for live testing
- SDVN #1 operator integration contract and authorized test server required. No verified RCON, log or plugin adapter. No production write requests.
- IslePilot /api/overlay/me returned 403. Direct Steam login confers no IslePilot entitlement.
- Steam identity verified. Profile name and avatar lookup requires STEAM_WEB_API_KEY in backend environment.
- Game client started after initial preflight. No dedicated process detected. No live stat or performance comparison possible yet.

Later preflight found a local dedicated process but no authorized connection to SDVN #1. Local log version detection succeeded.
