# Pix Payment Integration Demo

An independent, mock-first checkout application showcasing reliable payment creation, authenticated webhooks, idempotency, reconciliation and a responsive React interface.

**Simulation only.** No money is transferred. The QR code is a non-payable demonstration token, not a valid Pix payment code. The optional Mercado Pago adapter is contract-only and has not been connected to an external account.

**Status:** local candidate. The owner’s Docker validation passed 17 unit/HTTP tests, one MySQL integration test, lint, build and end-to-end mock reconciliation. The dependency audit reported zero vulnerabilities on 2026-12-17. Three independently decoded QR fixtures matched their non-payable tokens. Desktop checkout and simulated approval were confirmed by owner screenshots. An isolated Chrome smoke test passed four viewport widths (320, 390, 768 and 1160 px), keyboard login/checkout/approval and reconciliation with a withheld notification. Local mock-only baseline validation passed; the scoped WCAG 2.2 AA evaluation passed all executed automated checks (seven Axe states, zero detected violations and zero unreviewed incomplete nodes) and the owner reported passing manual VoiceOver, keyboard, and 200%/400% zoom checks. This is not a full or independent conformance certification. Source release includes reproducible local validation; the remote CI status is tracked by GitHub Actions.

## Highlights

- Fixed fictional catalog and integer-cent arithmetic.
- Checkout idempotency and transactional payment intent.
- Durable independent mock provider and guarded worker leases.
- Signed notifications; the provider snapshot—not notification body—establishes status.
- Recovery from a missed webhook and ambiguous creation.
- React checkout, non-payable QR, status, manual simulation controls and event history.
- New MOCK charges have a 24-hour automatic expiry window; manual expiry still demonstrates the terminal state.
- Docker, OpenAPI, automated tests and GitHub Actions workflow.

## Stack

Node.js 26, Express, Zod, MySQL 8.4, React, Vite, Docker Compose, ESLint, Node test runner and Supertest. The QR image is rendered from the pinned qrcode-terminal encoder matrix; project code is original. The third-party encoder retains its own license.

## Start the local demo

Run from the repository directory:

```sh
node scripts/setup.js
docker compose up --build
```

Open http://127.0.0.1:3001 in your browser. Enter the private local DEMO_API_KEY generated in .env (view locally; do not send it to anyone). Choose quantity and create a **simulated** payment. Use the mock controls to approve, expire or fail it. Uncheck "Emit signed notification" to demonstrate recovery by reconciliation. Stop with `docker compose down`.

The API is exposed only on host loopback. The database is not published to the host. Use `docker compose down -v` only to intentionally remove this project's disposable local data.

## Reproduce tests

```sh
npm ci --ignore-scripts
npm audit --audit-level=low
npm run check
npm run lint
npm run build
npm run test:unit
sh scripts/validate.sh
```

The isolated G2 harness starts a new Docker Compose project, uses a disposable MySQL schema and fixture-only credentials, builds the client, runs unit/HTTP and real MySQL tests, exercises the complete simulated flow, then cleans up its own containers/network. No host ports are published. Browser interaction and QR scan should be verified separately on the normal local demo.

## API

```http
POST /api/v1/checkout
Authorization: Bearer <generated-local-key>
Idempotency-Key: demo-order-001
Content-Type: application/json

{"sku":"demo-item","quantity":1}
```

The server creates a BRL 49.90 fictional order. Retrieve status from `GET /api/v1/orders/:id`. An asynchronous worker creates the mock payment and reconciles the independent provider state. The webhook handler verifies the raw-body HMAC before persisting the signal.

See [OpenAPI](docs/openapi.yaml), [architecture](docs/ARCHITECTURE.md), [threat model](docs/THREAT_MODEL.md), [verification](docs/VERIFICATION.md), [third-party notices](docs/THIRD_PARTY_NOTICES.md) and [accessibility evaluation](docs/ACCESSIBILITY_REPORT.md).

## Scope

No real Pix keys, financial transactions, bank credentials, customer data or public deployment. This is not a production payments system. A live test adapter would need separate verification and authorization.

## License

Original project code is released under the [MIT License](LICENSE). Third-party dependencies retain their own licenses; see [notices](docs/THIRD_PARTY_NOTICES.md). This repository is a source-code portfolio demonstration, not a published npm package or live payment service.
