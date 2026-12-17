# Threat model

| Threat | Control | Limitation |
| --- | --- | --- |
| Duplicate charges | Unique local request key, canonical hash, one payment per order, stable provider key | Provider is a durable mock; external idempotency guarantees need provider-specific testing |
| Forged approval | Signed notification only triggers retrieval; amount, paid amount, currency, reference and ID must match | No financial settlement or ledger |
| Replay / reordering | Unique notification identity, guarded state, append-only transitions | Unknown unmatched events retained for bounded active period |
| Tampered price | Server fixed catalog and quantity bounds; integer cents | Single fictional product |
| Unauthorized mutations | Constant-time demo key comparison, localhost binding, rate/body limits | Single operator; not production identity management |
| Real payment confusion | Explicit simulation labels; non-payable demo QR; no actual Pix keys or external credentials | No live payer or bank integration |
| SSRF/dependency risks | Fixed provider URL contract, no live network mode, lockfile, audit in CI | Audit is point-in-time |
| Secrets / logs | Local .env excluded; fixture-only keys for isolated validation, sanitized errors | Full production observability is outside scope |
| Worker crash | Guarded lease, same mock provider key on recovery; no blind duplicate creation | No high availability |
| Missing notifications | Periodic reconciliation of waiting payments | Bounded local demo; no public deployment |

No real or personal payment data is used. The optional external sandbox must be independently authorized and configured before any network test.
