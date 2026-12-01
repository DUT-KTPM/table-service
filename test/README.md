# Verification

`npm test` runs Jest projects unit, integration and e2e. Select with `npm run test:unit`, `test:integration` or `test:e2e`.

Default tests require no database or running business services:

- Table creation, capacity/ownership invariants and state transitions.
- Actual RSA signing/verification: wrong keys/algorithms/issuer/audience/subject/time/lifetime, missing claims and tampering.
- Caller-bound credential verification and configuration validation.
- Real Nest validation/filter/guard pipelines: PATCH empty/null/unknown properties, invalid auth, caller allowlist and fail-closed User connection failure.
- Real AppModule in DB-free mode: liveness, health-only Swagger and normalized unknown-route errors.

Test-only probe controllers remain inside tests. They are never registered in AppModule. No fake User service, in-memory Table repository or auth bypass is installed. Generated test keys/tokens are ephemeral test credentials.

## Real PostgreSQL integration and E2E (explicit opt-in)

Use a separately authorized isolated **owned** Neon project/branch, database `neondb`, direct TLS endpoint. Never point these tests at runtime/shared team data. URL identity checks reject the configured runtime target even with changed credentials or pooler/direct aliases. The operator must still verify ownership/isolation; URL validation cannot establish cloud account ownership.

Set these locally, without committing or printing their values:

```powershell
$env:RUN_OWNED_DB_TESTS = 'true'
# Set TEST_DATABASE_URL securely to the authorized isolated direct endpoint.
npm run test:integration
npm run test:e2e
```

Tests apply migrations to that target and remove their created table rows afterward. They leave migration history/schema in place. They never drop a database/schema. Without opt-in, DB suites are explicitly skipped.

`postgres-table.spec.ts` exercises real mapper round-trip, duplicate names, one winner under concurrent occupy, idempotent retry without timestamp mutation, wrong-owner release, stale release after reoccupation and guarded activation/deactivation.

`tables.spec.ts` starts the actual application with the test DB and ephemeral internal credentials, exercises internal auth/occupy/release without User running and checks business Swagger schemas. It does not prove a real Order/Billing caller integration.

## Live integration acceptance still required

With the real User Service, use its real issued JWTs to verify Manager create; Staff create forbidden; both roles list/get/update/activate/deactivate; locked-account 403; changed current role enforcement; deleted/missing user 401; dependency timeout/malformed response 503. The repository does not replace User with a mock response to claim these passed.

With real Order/Billing, verify matching configured caller credentials, occupy after create and release after cancel/payment, including stale-owner release. Seed is optional real setup data; run `npm run seed` only against the approved Table database after migration, never as an automatic test fixture on team data.
