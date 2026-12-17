# Carpool Production Milestones

This plan converts [PRODUCTION-REQUIRMENTS.md](./PRODUCTION-REQUIRMENTS.md) into an implementation and release sequence for making the Carpool application production-ready.

## Estimation assumptions

- Estimates are **developer-days**: one developer working for one focused day.
- Estimates include implementation, focused automated tests, and engineering documentation for the milestone.
- Estimates exclude waiting time for stakeholder approvals, DNS/TLS issuance, WordPress access, infrastructure provisioning by another team, and production change windows.
- The local application, WordPress plugin, simulator, protocol checks, and most application-level behavior already exist. Estimates cover production adapters, hardening, deployment, and verification rather than rebuilding those capabilities.
- Carpool is deployed as a **singleton application instance**. A process restart or redeploy may invalidate all active Carpool sessions. This is a deliberate deployment-policy decision and must be reflected in the production requirements before implementation begins.
- A developer-day is approximately 6 productive engineering hours. Actual elapsed time depends on access to PostgreSQL/Redis, the local Dockerized WordPress test site, secret management, and deployment environments.

## Summary

| Milestone | Outcome | Developer effort | Typical elapsed time |
|---|---|---:|---:|
| 1. Production contract and design decisions | Approved URLs, identity rules, security policy, topology, and operational owners | 2–4 days | 2–5 business days |
| 2. Durable provisioning store | Shared replay, launch-code, and rate-limit persistence | 5–8 days | 1–2 weeks |
| 3. Singleton Carpool session handling | Revocable, expiring sessions with documented restart invalidation | 3–5 days | 3–5 business days |
| 4. CSRF and browser security hardening | Approved CSRF strategy and production security headers/cookies | 4–6 days | 1 week |
| 5. Production infrastructure and data readiness | Staging-ready application, Directus, PostgreSQL, secrets, backups, and monitoring | 5–8 days | 1–2 weeks |
| 6. Dockerized WordPress integration environment | Real plugin built and configured against the local Carpool boundary | 2–4 days | 3–5 business days |
| 7. Integration and staging verification | Full acceptance, failure-mode, privacy, and singleton restart evidence using Dockerized WordPress | 5–8 days | 1–2 weeks |
| 8. Production rollout and operational handoff | Controlled launch, smoke test, monitoring, rollback, and support readiness | 3–5 days | 3–5 business days |
| **Total** | **Production-ready release** | **29–48 developer-days** | **Approximately 6–10 weeks with one developer** |

With two developers, Milestones 2–4 can overlap after Milestone 1, and Milestones 5–6 can overlap once the adapter contracts are stable. This can reduce elapsed time to approximately **4–6 weeks**, but does not reduce the total engineering effort or the approval and environment lead times.

## Milestone 1: Approve the production contract and design decisions

**Effort: 2–4 developer-days**

### Work

- Record the production WordPress origin, Carpool origin, and launch destination.
- Approve the WordPress issuer, audience, stable UID source, key IDs, and allowed profile fields.
- Decide whether telephone is needed for the first production workflow and define retention if it is.
- Choose the provisioning/session store technology and deployment topology.
- Approve session idle and absolute timeouts.
- Choose the CSRF strategy and define which state-changing operations it covers.
- Assign key ownership, rotation approval, incident response, and operational support contacts.
- Produce reviewed staging and production environment-variable manifests.

### Exit criteria

- The decisions are recorded in the integration contract.
- No identity, privacy, timeout, CSRF, or topology decision remains open.
- Staging and production configuration owners are identified.

### Dependencies

None. This milestone must close before production-specific implementation decisions are finalized.

## Milestone 2: Implement the durable provisioning store

**Effort: 5–8 developer-days**

### Work

- Define the adapter interface for replay reservations, launch credentials, rate limits, cleanup, and health reporting.
- Implement the approved transactional PostgreSQL, Redis, or equivalent adapter.
- Store hashes of `jti` values and launch codes rather than reusable credentials.
- Make replay reservation and launch-code creation/consumption atomic.
- Preserve the transaction boundary: no launch code is returned unless the identity upsert and credential reservation succeed.
- Add expiration cleanup, bounded retention, and metrics for replays, expired credentials, and storage failures.
- Return safe failures during store outages; never issue credentials when persistence cannot be confirmed.
- Add restart, concurrent-request, multi-instance, and adapter failure tests.
- Remove the production fail-closed limitation only after the adapter is verified.

### Exit criteria

- Two application instances share replay and launch-code state.
- Restarting an instance does not allow replay or unexpectedly destroy valid state.
- Concurrent requests cannot create conflicting reusable credentials.
- Production configuration accepts only the durable adapter.

### Dependencies

- Milestone 1 for the selected technology, topology, retention, and transaction decisions.

## Milestone 3: Implement singleton Carpool session handling

**Effort: 3–5 developer-days**

### Work

- Implement the session store for one active Carpool application instance.
- Use random opaque browser tokens and SHA-256-or-stronger hashes if session records are persisted.
- Support lookup, idle-time refresh, absolute expiration, logout revocation, and cleanup.
- Support invalidation by user ID when an administrator deactivates a user.
- Support role/status refresh or safe invalidation after administrative changes.
- Document and implement the policy that an application restart or redeploy invalidates all active sessions.
- Test concurrent requests within the singleton, logout, deactivation, expiration, and restart invalidation.
- Verify secure cookie behavior behind the production reverse proxy.
- Remove any assumption that a second application instance can resume the session state.

### Exit criteria

- Sessions behave consistently during the lifetime of the singleton instance.
- Deactivation and logout revoke access promptly.
- Expired and revoked sessions cannot access protected pages or APIs.
- A restart invalidates prior sessions and requires users to launch again.
- The browser cookie contains only the opaque session token and has the approved security attributes.

### Dependencies

- Milestone 1 for timeout, cookie, and topology decisions.
- Milestone 2 for the durable launch-code-to-session exchange path.

## Milestone 4: Complete CSRF and browser security hardening

**Effort: 4–6 developer-days**

### Work

- Implement the approved CSRF mechanism for all browser state-changing routes and API operations.
- Validate `Origin`/`Referer` where required by the approved policy.
- Preserve valid progressive-enhancement and fetch-based application flows.
- Add positive and negative CSRF tests for forms, fetch mutations, logout, and launch-related behavior.
- Verify `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/` cookie attributes.
- Configure production Content Security Policy and other approved security headers at the application or reverse-proxy boundary.
- Verify `Cache-Control: no-store` behavior for provisioning, launch, session-sensitive, and authenticated responses.
- Confirm credentials and profile data are absent from URLs, browser history, referrers, client bundles, and logs.

### Exit criteria

- Forged state-changing requests are rejected.
- Valid application requests continue to work.
- Security headers, cookie attributes, URL cleanup, and cache behavior are verified in staging.

### Dependencies

- Milestone 1 for the approved CSRF and header policy.
- Milestones 2–3 for the final provisioning and session behavior.

## Milestone 5: Prepare production infrastructure and data

**Effort: 5–8 developer-days**

### Work

- Provision staging Carpool, Directus, PostgreSQL, and the durable provisioning store. Do not provision a multi-instance session topology.
- Configure separate staging keys, URLs, audiences, key IDs, and secrets.
- Apply and verify Directus/PostgreSQL migrations `001` through `004`.
- Confirm unique source-identity constraints and least-privilege Directus permissions.
- Keep the Directus token server-only and restricted to approved carpool collections and fields.
- Deploy the Carpool application behind an HTTPS reverse proxy.
- Configure readiness/health checks for Carpool, Directus, PostgreSQL, and the durable provisioning store.
- Configure backups, tested restore procedures, monitoring, and alerting.
- Synchronize clocks and verify TLS certificate validation.
- Confirm staging rejects simulator, local identity, insecure cookie, and missing-key configuration. Confirm the singleton session policy is explicit and restart invalidation is accepted.
- Verify logs are redacted and operational metrics do not expose credentials or unnecessary profile data.

### Exit criteria

- Staging services are reachable over HTTPS with production-like topology.
- Migrations, least-privilege access, backups, and restores are demonstrated.
- Health checks, alerting, secret management, and redacted logging are active.
- Staging has no simulator or local identity configuration enabled.

### Dependencies

- Milestones 1–4 for configuration, storage adapters, security behavior, and required environment variables.

## Milestone 6: Configure the Dockerized WordPress integration environment

**Effort: 2–4 developer-days**

### Work

- Build the plugin with production Composer dependencies: `composer install --no-dev --prefer-dist --optimize-autoloader`.
- Deploy the plugin including its `vendor/` directory.
- Store the WordPress RSA private key outside the plugin directory and web root, using the approved secret-management approach.
- Start the local Dockerized WordPress site used for integration testing.
- Configure the Dockerized WordPress instance with the local provisioning URL, launch URL, issuer, audience, and test key ID.
- Verify the existing `Resources / Carpools` menu item and its login/nonce behavior.
- Verify WordPress server-to-Carpool connectivity, browser-to-Carpool connectivity, PHP/OpenSSL/TLS requirements, and bounded timeouts.
- Confirm generic retry-safe errors and correlation IDs work without exposing tokens or profile data.

### Exit criteria

- A real Dockerized WordPress user can invoke the menu item.
- The Dockerized WordPress server can reach the local provisioning endpoint.
- The browser can reach the local launch URL.
- The plugin is fail-closed when required production configuration is absent.
- The local integration environment does not use production keys or credentials.

### Dependencies

- Milestone 1 for approved WordPress configuration and key ownership.
- Milestones 2 and 5 for the reachable Carpool endpoint and durable store.

## Milestone 7: Run integration and staging end-to-end verification

**Effort: 5–8 developer-days**

### Work

- Run `pnpm release:verify` against the approved local Dockerized WordPress and Carpool configuration.
- Verify first launch, refresh, logout, return-to-WordPress navigation, and launch URL cleanup.
- Verify new identity provisioning, profile refresh, role preservation, and inactive-user behavior.
- Verify administrator role changes, deactivation, reactivation, and session invalidation.
- Verify expired/replayed JWTs and launch codes, invalid nonce, issuer, audience, key, signature, algorithm, and clock-skew failures.
- Test overlapping-key rotation and old-key removal after the validity window.
- Test session idle and absolute expiration.
- Test unauthenticated page/API access and server-side authorization boundaries.
- Test Directus outage, provisioning-store outage, WordPress timeout, retries, concurrent requests, and singleton restart behavior.
- Test browser privacy, accessibility, mobile behavior, logs, referrers, history, and client bundles.
- Archive the release evidence and record any residual risks.

### Exit criteria

- Every production acceptance scenario passes against the local Dockerized WordPress integration environment and the staging Carpool infrastructure.
- Singleton restart-invalidation, backup/restore, and failure-mode tests pass.
- No high-severity security, authorization, privacy, or data-integrity issue remains.
- The release candidate and verification report are approved.

### Dependencies

- Milestones 1–6.

## Milestone 8: Roll out to production and hand off operations

**Effort: 3–5 developer-days**

### Work

- Generate production RSA keys and install them through the approved secret systems.
- Configure production origins, audiences, key IDs, store endpoints, timeouts, and security settings.
- Deploy the application, durable provisioning store, Directus configuration, and WordPress plugin.
- Run a smoke test with a dedicated production test account.
- Enable the Carpools menu item for the intended audience only after the smoke test passes.
- Monitor first launches, provisioning failures, replay attempts, launch-code latency, session failures, Directus failures, and authorization errors.
- Exercise or review rollback, key-compromise, restore, and support runbooks.
- Schedule the post-release review and next restore test.

### Exit criteria

- A production test user completes the full launch flow.
- Unauthenticated users cannot access protected data.
- Role and resource boundaries are enforced.
- Operators can diagnose and recover from provisioning, session, and Directus failures without requesting user credentials or tokens.
- Application, WordPress, and operations owners approve the launch.

### Dependencies

- Milestone 7 approval.
- Production infrastructure, secret management, and change-window access.

## Recommended sequencing

For one developer, execute the milestones in order:

```text
1 → 2 → 3 → 4 → 5 → 6 → 7 → 8
```

For two developers, this is a safe parallelization option:

```text
1
├─ 2 ─┐
├─ 3 ─┼─ 5 ─┐
└─ 4 ─┘     ├─ 7 ─ 8
      6 ────┘
```

Milestone 7 remains the integration gate: all implementation and deployment work must be complete before the release candidate is accepted.

## Required requirements-document update

The current [PRODUCTION-REQUIRMENTS.md](./PRODUCTION-REQUIRMENTS.md) requires a “durable/shared Carpool session store” and lists multi-instance behavior in its tasks and acceptance checklist. That requirement does not match the singleton deployment policy used by this plan.

Before Milestone 3 begins, update and approve the requirements to state that:

- only one Carpool application instance is active at a time;
- session state need not be shared between application instances;
- an application restart or redeploy invalidates active sessions;
- session tokens remain opaque, revocable during the instance lifetime, and protected by the approved cookie attributes;
- the durable/shared provisioning store remains required because it protects the WordPress provisioning and launch-code exchange.

Until that update is approved, the original requirements document remains the authoritative stricter gate.

## Production readiness definition

The application is ready for production only when:

- all eight milestones have passed their exit criteria;
- the acceptance checklist in [PRODUCTION-REQUIRMENTS.md](./PRODUCTION-REQUIRMENTS.md) is complete;
- the staging release evidence is archived;
- production rollback, key rotation, restore, and support procedures are available;
- application, WordPress, and operations owners have approved enabling the Carpools menu item.

