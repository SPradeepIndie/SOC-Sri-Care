# Mock External Systems (`mock-provisioning` & `mock-payment-gateway`)

**Parent:** [System Architecture](../architecture.md) | **Ports:** `4001` (Provisioning), `4002` (Payment Gateway)

## 1. Scope
Independent REST services simulate the vendor provisioning system and payment gateway. Named volumes persist idempotency results across container restarts. No real telecom or banking systems are contacted.

## 2. Business & Functional Requirements

### 2.1 Mock Vendor Provisioning System (`:4001`)
- Activation/deactivation requires X-API-Key and Idempotency-Key.
- Persist the request fingerprint and decision. Matching repeats return the same transaction; conflicting input returns HTTP 409.
- The mock returns an activation flag and transaction ID. It does not simulate radio/network elements or usage metering.

### 2.2 Mock Commercial Bank Payment Gateway (`:4002`)
- Charge requires X-API-Key, a stable Idempotency-Key, payment ID, invoice, positive amount and LKR currency.
- demo-success produces CAPTURED; demo-decline produces FAILED. No actual card processing occurs.
- Persist the decision, sign its callback with HMAC-SHA256 and retry until the Payment service acknowledges it.
- JSON persistence is for a single mock instance and is not a production transaction store.
- **Rate limiting:** Both mocks apply `express-rate-limit` (600 requests/minute) for defense-in-depth behind their calling services.
