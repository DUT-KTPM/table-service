# table-service

CSMS Table Service, NestJS 11 / TypeORM / PostgreSQL, port **3003**. Implements FR-T01–T06, UC-T01–T04 and BR-T01–T07. Domain/Application are plain TypeScript. No fake service, in-memory repository, auth bypass or cross-service SQL.

## Install and configure

Use Node.js **24.21.0** and npm **11.19.0**, then:

```powershell
npm ci
Copy-Item .env.example .env
```

Configure `.env` locally. Do not commit credentials or send them in chat/logs.

| Setting | Meaning |
|---|---|
| `DATABASE_ENABLED` | `true` enables all business routes. `false` exposes health/Swagger only, without connecting to DB. |
| `DATABASE_URL` | Runtime TLS URL of Table's own Neon Project, database `neondb`. |
| `DIRECT_DATABASE_URL` | Direct endpoint on the same owned project/database, used by migration and seed commands. |
| `JWT_PUBLIC_KEY` | User Service's RSA public key, at least 2048 bits; PEM with literal `\n` accepted. Never put the private key here. |
| `USER_SERVICE_URL` | User's internal HTTP origin, e.g. `http://user-service:3001`; no credentials/path/query. |
| `USER_SERVICE_TIMEOUT_MS` | Optional, defaults to 3000, range 1–30000. |
| `TABLE_TO_USER_SERVICE_TOKEN` | Outgoing credential registered for caller `table` at User Service. |
| `ORDER_SERVICE_TOKEN` | Incoming credential for caller `order` at Table. |
| `BILLING_SERVICE_TOKEN` | Incoming credential for caller `billing` at Table. |

All three service tokens must be distinct. With business routes enabled, missing/invalid security configuration fails startup. URLs/secrets are not printed. Shared Nginx/Compose/frontend configuration stays in the infrastructure/frontend repositories.

## Create schema, seed and run

Verify both database URLs point to **your owned Table project**, then explicitly run:

```powershell
npm run migration:run
npm run seed
npm run start:dev
```

Neither application startup nor seed automatically runs migrations. `synchronize:false`, `migrationsRun:false` and verified TLS remain enforced. Migration creates only the business table `tables` (TypeORM also maintains its standard migration history). No foreign key to Order.

Seed creates **Bàn 01–Bàn 10**, capacity 4, AVAILABLE, no current owner. It inserts into the real database and uses `ON CONFLICT (name) DO NOTHING`; retries preserve existing rows, IDs and active orders. It does not create users/orders. It is optional setup data, not runtime fallback data. Migration and seed commands require matching runtime/direct project hosts and never print connection strings. There is no automatic destructive rollback command.

```powershell
npm run build
npm run start:prod
curl.exe http://localhost:3003/health
```

Health is process liveness only: `{"data":{"status":"ok","service":"table-service"}}`. Swagger is `/docs`, OpenAPI `/docs-json`. DB-free mode documents only health; enabled mode also documents the implemented business APIs.

## APIs and callers

| Method | Route | Allowed actor/caller |
|---|---|---|
| GET | `/api/tables` | MANAGER, STAFF |
| GET | `/api/tables/{id}` | MANAGER, STAFF |
| POST | `/api/tables` | MANAGER |
| PATCH | `/api/tables/{id}` | MANAGER, STAFF |
| POST | `/api/tables/{id}/activate` | MANAGER, STAFF |
| POST | `/api/tables/{id}/deactivate` | MANAGER, STAFF |
| GET | `/internal/tables/{id}` | order, billing |
| POST | `/internal/tables/{id}/occupy` | order |
| POST | `/internal/tables/{id}/release` | order, billing |

Public requests require `Authorization: Bearer ...`. Table verifies RS256 signature, issuer `csms-user-service`, audience `csms-api`, UUID subject, issued/expiry times and 1800-second validity, then calls User's `/internal/users/{id}/auth-status`. The current account must be ACTIVE and have the exact permitted role. Locked accounts return 403; missing users return 401; an unavailable/invalid User dependency returns 503. There is no auth-status cache or fallback identity. User Service supplies tokens; Table has no login endpoint.

Internal requests require **both** `X-Service-Name` (`order` or `billing`) and that caller's `X-Service-Token`. They do not call User. Order/Billing can use Table before User is running once valid startup security configuration is supplied. Billing cannot occupy. Keep internal endpoints off the public Gateway. Table never calls Order/Billing or checks their databases.

Create body: `{"name":"Bàn 11","capacity":4}`. PATCH accepts name and/or capacity; `{}`, null fields and unknown fields are rejected. No arbitrary status/owner assignment. Occupy/release body: `{"orderId":"<valid-uuid>"}`. GET list is unpaginated per the current Table contract.

Success is `{data:...}`. Occupy returns `{data:{id,status:"OCCUPIED",currentOrderId}}`. Release returns `{data:{released,status,currentOrderId}}`. Errors use `{error:{code,message,details}}`; callers should read `code`, not parse message. SQL, driver errors, stack traces and secrets are not returned.

## Ownership and concurrency

Repository transactions lock one table row and use conditional SQL updates for transitions/occupation/release. No transaction spans HTTP. Repeated occupy by the same owner returns success without changing the row. Wrong-owner release returns `released:false` without changing state/timestamps. Deactivate is only AVAILABLE → INACTIVE; activate is only INACTIVE → AVAILABLE. Name and current-order uniqueness plus a status/owner CHECK protect persistence. An order ID already occupying another table is rejected as TABLE_OCCUPIED.

This provides local atomic ownership, not distributed recovery. Order owns the partial unique OPEN/table invariant in its own DB. Process crashes, partial failure or delayed requests can still require manual reconciliation. No worker, broker, recovery table or automatic completion is introduced.

## Architecture

| Directory | Responsibility |
|---|---|
| `src/domain` | Table invariants/status/errors and repository interface |
| `src/application` | Table operations, authorization policy, plain outputs and external ports |
| `src/infrastructure` | TypeORM entity/mapper/repository, migration/seed, HTTP User gateway, JWT/token adapters, configuration |
| `src/presentation` | Public/internal controllers, request/response DTOs, guards, validation and exception filter |
| `src/app.module.ts`, `create-application.ts`, `main.ts` | Composition Root, factories/DI and bootstrap |

Interfaces describe real adapters. Domain/Application import no NestJS/TypeORM/HTTP DTOs. Controllers invoke Application; persistence details stay in Infrastructure. Technical identity is injected at Composition Root.

## Verify and deploy

```powershell
npm run build
npm run lint
npm run format:check
npm test
docker build -t csms-table-service .
docker run --rm --env-file .env -p 3003:3003 csms-table-service
```

The example port mapping is for local development. Shared deployment/network isolation belongs to infrastructure. Docker uses a non-root runtime and the pinned Node/npm versions. Migration/seed can also be run explicitly in the built image by overriding its command with `node dist/infrastructure/persistence/database-command.js migrate` or `seed`, using the owned environment.

See [test/README.md](test/README.md) for opt-in real database tests and remaining live integration checks. Passing DB-free tests is not proof of Neon/concurrency/full-stack integration. No automatic commit or push.

Canonical design: [../infrastructure/docs](../infrastructure/docs/project_structure.md). Read-only provenance snapshot: [docs/reference/SOURCE.md](docs/reference/SOURCE.md). The approved implementation uses the existing wire contract; copied contracts were not independently edited.
