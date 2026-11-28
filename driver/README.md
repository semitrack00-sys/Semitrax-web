# Driver web beta

Run `node driver/server.mjs`; test with `node --test driver/*.test.mjs`.
Deploy the isolated `codex/driver-web-beta-20261128` branch with the same commands.

This is a new browser client, not a web build of the Android native app. It supports existing-account login/logout, read-only saved truck profiles, backend status, an opt-in browser GPS check and Trimble route planning with manually entered coordinates. No native CoPilot map, guidance, rerouting, offline maps, truck edits, billing or license changes are exposed.

The server relays only fixed routes to the existing SemiTraX API. Credentials are forwarded over HTTPS and are never stored or logged by this service. Tokens are kept only in browser memory; reload closes the local session. Explicit sign-out attempts to revoke that refresh session. No production secrets or database credentials are copied. Upstream authentication and ownership filtering remain authoritative. POSTs require the exact application Origin; redirects and arbitrary URLs are disallowed. Request and response sizes and timeouts are bounded. The free service can sleep.

Browser GPS stays local, requires an explicit button press, and stops/clears on hidden/page exit. It is not evidence of Android GPS or native guidance. The web client never calls Android APIs.

Automated server tests use synthetic upstream responses only. A real account login and native device tests require their separate observed verification; service health is not a substitute.


## Route planning

The web planner uses `/routing/truck-route` with the account's verified default profile and its revision. All routing fields are copied without alteration. It requires explicit coordinate-sharing consent and offers the existing standard axle preset only with explicit acceptance and eligibility. Missing axle-group weight remains optional, is never invented, and is disclosed as unverified. Unsupported highway/residential/dirt preferences block by default; explicit per-request acceptance allows a planning estimate with persistent warnings, without altering saved preferences. Unknown or unaccepted provider warnings still block. The backend remains authoritative for ownership, dimensions, restrictions and provider response validation. The browser rechecks the saved profile after calculation and rejects stale requests, unverified/passenger routes and unsupported preference responses. Only a schematic route overview and ETA/distance estimate are displayed, never live driving directions. Real provider route success remains unverified until an authorized actual route request completes.
