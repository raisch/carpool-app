# Carpool Application Testing Regimen

## 1. Recommendation

Use a layered testing regimen built around:

1. **Vitest** for domain, service, repository-boundary, and route tests.
2. **Vitest browser mode** for focused Svelte component behavior.
3. **Playwright** for browser-level workflows, authorization, accessibility, and visual regression.
4. **Docker Compose** for real PostgreSQL, Directus, Carpool, and WordPress integration infrastructure.
5. **Node-based live integration scripts** for Directus migrations and protocol-level flows.
6. **PHPUnit/WordPress test tooling** for the real WordPress plugin, in addition to static checks.
7. **k6 or equivalent** for concurrency and capacity-conflict testing.
8. **OWASP ZAP or a focused security test suite** before production.

The application is a mixed server-rendered web application with Svelte UI,
server routes, Directus/PostgreSQL persistence, and a WordPress integration
boundary. Playwright is therefore required for release validation, not
optional.

The verified local environment has Docker, Node.js `v26.13.0`, and pnpm
`12.9.1` available. Playwright browser binaries must be installed and verified
separately in CI and on developer machines.

## 2. Current testing assets

The repository already has a strong testing foundation:

- Vitest tests for domain validation, services, repositories, sessions, provisioning, and route handlers.
- Svelte browser tests for `TransportationStatusForm`.
- Playwright route and visual tests.
- Dockerized PostgreSQL, Directus, Carpool, and a WordPress simulator.
- Live Directus tests for migration, transportation, administration, and exports.
- WordPress contract, plugin static, release configuration, and integration scripts.
- A release gate in [milestone6-release-test.mjs](../scripts/milestone6-release-test.mjs).
- Existing acceptance mapping in [release-verification.md](../docs/release-verification.md).

The primary weakness is that current browser coverage is relatively narrow.
The existing Playwright tests focus mainly on landing/error states and visual
snapshots. The production requirements and
[use-cases.md](./use-cases.md) require substantially more role-specific and
end-to-end coverage.

## 3. Test tiers

### 3.1 Static and build validation

Run on every pull request:

```sh
pnpm check
pnpm lint
pnpm build
```

These checks should cover:

- TypeScript and Svelte diagnostics.
- ESLint and Prettier.
- Production build success.
- Invalid route/module imports.
- Svelte accessibility warnings.
- Accidental client exposure of server-only imports or Directus credentials.

The production build is a required gate, not merely a deployment step.

### 3.2 Domain and service unit tests

Use Vitest with deterministic fixtures and mocked repository interfaces.

Cover:

- Event date validation.
- Event/trip lifecycle filtering.
- Positive vehicle capacity validation.
- Capacity reduction below current rider count.
- One ride per user per direction.
- Explicit `ride` versus `opt_out`.
- Incomplete two-direction submissions.
- Duplicate rider assignments.
- Stale update detection.
- Role checks.
- Driver ownership checks.
- Admin-only operations.
- Export field filtering and stable column names.
- Error mapping to `400`, `401`, `403`, `404`, `409`, `500`, and `502`.

The existing service tests are the correct foundation. Add focused cases for
every rule in the business-rule table in [use-cases.md](./use-cases.md).

### 3.3 Server route and handler tests

Continue using Vitest against SvelteKit server handlers.

Every state-changing route should have positive and negative tests:

| Route area | Required coverage |
|---|---|
| Event routes | Admin CRUD, published filtering, draft/archive behavior, unauthorized access |
| Transportation | Complete two-direction save, opt-out, stale update, capacity conflict, atomic failure |
| Trips | Admin-only CRUD, lifecycle changes, vehicle assignment |
| Vehicles | Admin CRUD, driver-owned edit, ownership rejection, capacity validation |
| Trip riders | Admin global management, driver-scoped management, duplicate and capacity conflicts |
| Users | Admin-only role/status changes, session invalidation after deactivation |
| Export/print | Admin-only access, event scoping, restricted-field redaction |
| Logout | Valid CSRF, invalid CSRF, session revocation |
| WordPress provisioning | JWT validation, replay, profile validation, inactive-user rejection |

For each protected route, test:

- Rider.
- Driver with ownership.
- Driver without ownership.
- Admin.
- Unauthenticated request.

Do not rely only on hidden UI controls. Route tests must demonstrate that
direct requests receive the correct authorization response.

### 3.4 Svelte component and accessibility tests

Use the existing Vitest browser project for focused component behavior:

- `TransportationStatusForm`.
- Vehicle forms.
- Admin event/trip forms.
- Rider management.
- Role navigation.
- Empty and error states.
- Confirmation dialogs.
- Loading and mutation states.

Test:

- Keyboard-only operation.
- Visible labels and accessible names.
- Selected, unavailable, full, opted-out, and undecided states.
- Error messages associated with fields.
- `aria-live` success/error announcements.
- Focus restoration after save, error, and dialog close.
- Responsive layout behavior at mobile and desktop widths.

Add `@axe-core/playwright` or an equivalent accessibility engine for automated
WCAG checks. Automated checks do not replace keyboard and screen-reader
oriented tests.

### 3.5 Directus/PostgreSQL integration tests

Use the existing Docker Compose stack as the default integration environment:

- PostgreSQL 16.
- Directus.
- Carpool.
- Directus extensions.

The current `directus:test`, `directus:test:m3`, `directus:test:m4`, and
`directus:test:m5` scripts should remain the canonical live integration checks.

Verify:

- Migrations are idempotent.
- PostgreSQL constraints match domain rules.
- Directus collection and field allowlists work.
- CMS collections are inaccessible.
- User writes and restricted user fields are rejected.
- Event-scoped queries cannot cross event boundaries.
- Assignment cleanup is correct.
- Capacity and uniqueness constraints hold against real persistence.
- Directus outages produce explicit application errors.
- Test data is removed even when a test fails.

Use unique test prefixes or UUIDs for every run. Do not rely on demo data
remaining unchanged. Each test should register created records and clean them
up in a `finally` path.

The database integration tier is mandatory for merge and release testing.
SQLite or mocked Directus must not be the primary substitute because the
application depends on PostgreSQL constraints and Directus behavior.

### 3.6 WordPress integration and contract tests

The production requirements specify a local Dockerized WordPress integration
site. The Node simulator is useful for protocol testing, but it is not
sufficient as the only production gate.

#### Protocol-level integration

Keep the existing Node simulator and scripts for fast validation:

```sh
pnpm wordpress:contract:test
pnpm wordpress:plugin:test
pnpm wordpress:integration:test
pnpm wordpress:release:test
```

These should cover:

- JWT signing and verification.
- Nonce rejection.
- Provisioning request shape.
- Launch-code exchange.
- Replay rejection.
- Key rotation.
- Profile refresh.
- Deactivation behavior.
- Cookie and URL cleanup.
- Production configuration fail-closed behavior.

#### Real WordPress integration

Add a Dockerized WordPress/PHP environment with:

- WordPress.
- MariaDB or MySQL.
- PHP/OpenSSL.
- The built plugin including `vendor/`.
- A trusted configuration or mu-plugin.
- Test RSA keys.
- A Carpool endpoint reachable from the WordPress container.
- A browser route reachable from the Playwright host.

Use PHPUnit or the WordPress PHPUnit test framework for plugin-level tests
covering:

- Logged-out access.
- Logged-in access.
- WordPress nonce validation.
- Menu-item rewriting.
- Required profile fields.
- HTTPS and TLS behavior.
- Bounded outbound request timeouts.
- Generic error handling.
- Response envelope validation.
- Redaction of private keys, JWTs, launch codes, and profile data.

Then use Playwright to exercise the actual browser flow:

```text
WordPress login
→ Resources / Carpools
→ plugin launch action
→ Carpool provisioning
→ /launch?code=...
→ clean Carpool redirect
→ authenticated event page
```

This is a release requirement because it validates the real PHP plugin,
WordPress lifecycle, browser navigation, cookies, and Carpool integration
together.

### 3.7 Playwright end-to-end tests

Use Playwright against the running application and Dockerized WordPress
environment.

#### Rider journeys

1. Unauthenticated user sees the identity notice and no event data.
2. Rider opens the event list.
3. Rider views event transportation options.
4. Rider selects outbound and return rides.
5. Rider selects one ride and opts out of the other direction.
6. Rider changes a decision.
7. Rider clears a decision.
8. Rider receives a conflict when the final seat is taken.
9. Rider cannot access admin, vehicle-management, rider-management, or export routes.

#### Driver journeys

1. Driver sees driver-scoped navigation.
2. Driver views their own vehicle.
3. Driver edits permitted vehicle fields.
4. Driver cannot edit primary driver or trip assignment.
5. Driver views riders on an assigned trip ride.
6. Driver adds and removes a rider.
7. Driver moves a rider between rides on their own vehicle.
8. Driver cannot access another driver’s vehicle.
9. Driver cannot perform global admin operations.

#### Admin journeys

1. Admin creates and publishes an event.
2. Admin creates outbound and return trips.
3. Admin creates a vehicle.
4. Admin assigns a vehicle to a trip.
5. Admin manages riders globally.
6. Admin changes event/trip lifecycle.
7. Admin archives or safely deletes content.
8. Admin prints an event rider list.
9. Admin exports an event CSV.
10. Admin changes a user’s role/status and verifies session consequences.

#### Security journeys

1. Invalid WordPress nonce is rejected.
2. Invalid, expired, malformed, wrong-audience, wrong-issuer, wrong-key, and unsupported-algorithm JWTs are rejected.
3. Replayed JWT `jti` values are rejected.
4. Replayed launch codes are rejected.
5. Launch codes disappear from the URL after exchange.
6. Session cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, and scoped to `/`.
7. Tokens and profile data do not appear in URLs, logs, or client bundles.
8. Forged state-changing browser requests are rejected by CSRF protection.
9. Logout invalidates the session.
10. Deactivation invalidates the user’s active session.

The current Playwright configuration runs Chromium, Firefox, and WebKit. Keep
all three for core functional flows, but consider limiting visual snapshot
tests to Chromium and one WebKit/mobile project to reduce snapshot maintenance.

Install browsers as a CI setup step rather than repeating installation for
every test invocation:

```sh
pnpm exec playwright install --with-deps chromium firefox webkit
pnpm exec playwright test
```

### 3.8 Restart and singleton-session tests

Because deployment is intentionally singleton, test the approved restart policy:

1. Log in through the WordPress flow.
2. Verify authenticated access.
3. Stop and restart the Carpool process.
4. Reuse the old Carpool cookie.
5. Verify the old session is rejected.
6. Launch again through WordPress.
7. Verify a new session works.

Separately test provisioning durability:

1. Create a valid provisioning request.
2. Restart the Carpool process before launch-code exchange.
3. Verify the launch code remains valid if the durable provisioning store is intended to preserve it.
4. Replay the original JWT and verify rejection.
5. Consume the launch code twice and verify only the first attempt succeeds.

These tests distinguish intentionally restart-invalidated sessions from the
provisioning store, which must remain durable and shared.

### 3.9 Concurrency and load tests

Use k6 or a Node-based concurrency harness for targeted load tests rather than
broad load testing initially.

Prioritize:

- Two users reserving the final seat.
- Multiple users updating the same event.
- Concurrent rider moves.
- Concurrent admin vehicle assignments.
- Concurrent provisioning requests with duplicate `jti` values.
- Launch-code consumption races.
- Session invalidation during requests.

Required invariants:

- No negative capacity.
- No over-capacity vehicle.
- No duplicate rider assignment.
- No duplicate vehicle-to-trip assignment.
- Only one successful consumption of a launch code.
- Replay identifiers are reserved exactly once.

Run these tests against Dockerized PostgreSQL/Directus and the real application
process. Mock-only concurrency tests are insufficient.

### 3.10 Security and privacy testing

Use automated tests and manual review.

#### Automated checks

- OWASP ZAP baseline scan against the staging Carpool endpoint.
- npm and Composer dependency audits.
- Secret scanning with GitHub secret scanning or gitleaks.
- Client-bundle scan for Directus tokens, private keys, JWTs, and test secrets.
- Header assertions for CSP, `Cache-Control`, HSTS, and cookie attributes.
- Route authorization matrix tests.
- CSRF positive and negative tests.
- Rate-limit and replay tests.

#### Manual review

- Verify WordPress private keys are outside the plugin directory and web root.
- Verify Directus tokens are server-only.
- Confirm logs contain correlation IDs but no tokens or unnecessary profile data.
- Confirm exports and print views obey contact-field privacy rules.
- Confirm browser history and referrers do not contain reusable credentials.
- Confirm production configuration rejects local identity and simulator settings.

## 4. Test data strategy

Use layered fixtures:

- **Unit fixtures:** plain domain objects with no external dependencies.
- **Integration fixtures:** generated UUID/prefix per test run, seeded through Directus or the application boundary.
- **Browser fixtures:** dedicated rider, driver, admin, inactive user, and multi-user capacity-conflict identities.
- **WordPress fixtures:** isolated WordPress users and test RSA key pairs.
- **Production smoke fixtures:** one dedicated non-personal test account only.

Every test run should:

1. Generate a unique run ID.
2. Seed only the records it needs.
3. Record created IDs.
4. Run the test.
5. Clean up in a `finally` path.
6. Verify cleanup when possible.

Never use real personal data or production credentials in integration tests.

## 5. Recommended command groups

### Fast developer feedback

```sh
pnpm check
pnpm lint
pnpm test:unit -- --run
```

### Application browser checks

```sh
pnpm exec playwright install --with-deps chromium firefox webkit
pnpm exec playwright test
```

### Docker integration checks

```sh
pnpm docker:up
pnpm directus:migrate
pnpm directus:test
pnpm directus:test:m3
pnpm directus:test:m4
pnpm directus:test:m5
```

### WordPress checks

```sh
pnpm wordpress:contract:test
pnpm wordpress:plugin:test
pnpm wordpress:integration:test
pnpm wordpress:release:test
```

### Release gate

```sh
pnpm release:verify
```

The release gate should eventually include the real Dockerized WordPress
integration test, not only the Node simulator and static plugin checks.

## 6. CI regimen

### Pull request gate

Run:

```text
typecheck
lint
unit/service/route tests
Svelte browser component tests
production build
Playwright smoke tests
Directus migration and contract tests
WordPress contract/plugin static tests
```

### Main branch gate

Run everything in the pull-request gate plus:

```text
full Playwright Chromium/Firefox/WebKit suite
Dockerized Directus/PostgreSQL integration suite
Dockerized WordPress integration suite
accessibility checks
client bundle and secret scans
```

### Nightly or pre-release

Run:

```text
full release:verify
multi-user concurrency tests
OWASP ZAP baseline
dependency and Composer audits
key-rotation tests
restart/session invalidation tests
backup/restore verification
```

### Production smoke test

After deployment and before enabling the WordPress menu item:

1. Log in using the dedicated test WordPress account.
2. Complete the full launch flow.
3. Verify the event list and one read-only event view.
4. Verify session cookie attributes.
5. Verify logout.
6. Confirm no sensitive values appear in logs.
7. Disable or tightly restrict the test account after verification.

## 7. Release exit criteria

A release is ready only when:

- `pnpm check`, `pnpm lint`, `pnpm build`, and the unit suite pass.
- Directus migration and live integration tests pass against real PostgreSQL.
- The real Dockerized WordPress plugin flow passes.
- Playwright covers rider, driver, admin, unauthenticated, and failure paths.
- CSRF, cookie, replay, JWT, privacy, and authorization tests pass.
- Restart invalidation behaves as documented for singleton sessions.
- Durable provisioning state survives application restart and rejects replay.
- Concurrency tests preserve capacity and assignment invariants.
- No high-severity security, authorization, privacy, or data-integrity issue remains.
- Test evidence includes commands, exit codes, pass/fail counts, environment, and known gaps.

## 8. Implementation gaps to address

Before relying on this regimen as a production gate, address these gaps:

1. **Real WordPress container:** The current Compose file includes a Node
   `wordpress-simulator`, not a real WordPress/PHP site. Add a Dockerized
   WordPress and database service for the production integration gate.
2. **Durable provisioning adapter:** The application currently fails closed for
   `WORDPRESS_PROVISIONING_STORE=external`. Implement and test the approved
   PostgreSQL/Redis adapter.
3. **CSRF coverage:** Complete the approved CSRF strategy and add negative tests
   for every browser state-changing route.
4. **Session restart policy:** Add an explicit restart-invalidation test and
   document the process-local session behavior.
5. **Release gate coverage:** Add the real WordPress integration test,
   accessibility checks, security scans, and concurrency tests to
   [milestone6-release-test.mjs](../scripts/milestone6-release-test.mjs).
6. **Browser setup:** Install Playwright browsers in CI setup and record the
   installed browser versions as test evidence.
7. **Failure evidence:** Ensure each test tier records exit code, pass/fail
   counts, environment, and known gaps in the release report.

This regimen aligns the application’s existing test structure with the
production requirements and the detailed actor journeys in
[use-cases.md](./use-cases.md).
