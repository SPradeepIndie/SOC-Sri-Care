# Payment Processing Service (`payment-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3004` | **DB Schema:** `payments`

## 1. Scope
Implements simulated bill payment and retryable settlement through the existing mock gateway.

## 2. Business & Functional Requirements
- **Initiation:** `POST /api/v1/payments/pay` accepts `billInvoiceNumber`, a simulated `paymentMethodToken` (`demo-success` or `demo-decline`), and an `Idempotency-Key` header. Obtain the amount and customer from Billing; ignore any browser-supplied amount.
- **Persistence:** Record PROCESSING before contacting the mock bank. A background worker retries with the same payment ID. A partial unique index prevents concurrent active/captured payments for one invoice.
- **Callback:** Verify HMAC-SHA256 against the raw body and check invoice, amount, currency and status. Duplicate matching callbacks are accepted; conflicts are rejected.
- **Settlement:** CAPTURED payments remain pending reconciliation until Billing confirms its idempotent update. Billing writes the receipt event in its settlement transaction. Failed payments allow a new attempt.
- **History:** `GET /api/v1/payments/history` returns customer-scoped status and a `settled` flag.
- **Limits:** These are mock tokens, not real card tokenization. No PAN/CVV is collected, and no payment-compliance certification is claimed. Reconciliation retries do not provide a distributed ACID transaction.
- **Data:** PostgreSQL user `payment-service` accesses only `payments`; Billing data is accessed through its internal API.
- **Rate limiting:** Uses `express-rate-limit` (600 requests/minute) for defense-in-depth behind the gateway's 150 requests/minute limit.
