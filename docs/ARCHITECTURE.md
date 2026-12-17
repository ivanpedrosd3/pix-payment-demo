# Architecture

The checkout API validates a fixed catalog SKU and quantity and computes the amount in integer cents. The transaction persists an order, payment intent, canonical idempotency record and worker job atomically. A single payment is allowed for each order. The worker claims jobs with a bounded lease and guarded completion, and uses the persisted provider key across retries.

```mermaid
flowchart LR
    UI[React checkout] --> API[Authenticated API]
    API --> DB[(MySQL)]
    DB --> W[Creation/reconciliation worker]
    W --> P[Independent mock provider]
    P --> H[Signed notification ingress]
    H --> DB
    P --> W
    W --> DB
    API --> UI
```

The provider has its own durable state in mock_provider_payments. Simulation changes that state, not the local payment projection. Notifications are authenticated signals; they are deduplicated and wake a waiting reconciliation job. The worker reads the independent provider snapshot, checks identity, amount, paid amount and currency, and writes a guarded transition. An omitted notification does not prevent eventual reconciliation. Early unmatched events are retained for a bounded period and marked UNMATCHED after an hour.

The optional Mercado Pago adapter is contract-only: no runtime config enables it, and only a fixture token and injected transport are accepted. Its status mapping is deliberately narrow. Unknown statuses cannot approve a payment.

The mock QR encodes a non-payable ASCII token, using a pinned open-source QR matrix encoder. The browser never sees payment-provider credentials. The local demo API key is entered by the user and held in transient UI state.
