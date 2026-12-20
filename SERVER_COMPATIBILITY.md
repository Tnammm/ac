# Server compatibility
SDVN #1 public page returned online. Server build, engine, executable, plugin version and authenticated RCON features unknown. Client manifest 376210 reported evrima build 27525491. UE5-CL-0 is insufficient to identify a server version.
backend/bridge.mjs reads YDS_SERVER_MANIFEST when configured. No trusted registry entries. A build change clears samples and closes previous adapters. Require operator evidence of server identity, build, field units and command semantics before registering an adapter.
scripts/detect-version.ps1 matched a separate running SDVN launcher directory containing depot manifest 376212_7022929010820895867. Active Steam build unknown. The installed Steam manifest does not identify that running build.
Local dedicated 0.21.784 confirmed from LogNetVersion (network checksum 1531937975, engine network version 42), matching .version_lock.json. RCON disabled. No association with SDVN #1 established.
