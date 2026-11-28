# Driver web beta

Run `node driver/server.mjs`; test with `node --test driver/server.test.mjs`.
Deploy the isolated `codex/driver-web-beta-20261128` branch with the same commands.

This is a new browser client, not a web build of the Android native app. It supports existing-account login/logout, read-only saved truck profiles, backend status and an opt-in browser GPS check. No native CoPilot map, guidance, rerouting, offline maps, truck edits, billing or license changes are exposed.

The server relays only five fixed routes to the existing SemiTraX API. Credentials are forwarded over HTTPS and are never stored or logged by this service. Tokens are kept only in browser memory; reload closes the local session. Explicit sign-out attempts to revoke that refresh session. No production secrets or database credentials are copied. Upstream authentication and ownership filtering remain authoritative. POSTs require the exact application Origin; redirects and arbitrary URLs are disallowed. Request and response sizes and timeouts are bounded. The free service can sleep.

Browser GPS stays local, requires an explicit button press, and stops/clears on hidden/page exit. It is not evidence of Android GPS or native guidance. The web client never calls Android APIs.

Automated server tests use synthetic upstream responses only. A real account login and native device tests require their separate observed verification; service health is not a substitute.
