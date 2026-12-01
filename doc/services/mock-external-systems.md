# Mock External Systems (`mock-provisioning` & `mock-payment-gateway`)

**Parent:** [System Architecture](../architecture.md) | **Ports:** `4001` (Provisioning), `4002` (Payment Gateway)

## 1. Scope
Per the CSC4222 assignment specification, STL's vendor Provisioning System and external Commercial Bank Payment Gateway are mocked as independent RESTful services with realistic network latency (100–250 ms).

## 2. Business & Functional Requirements

### 2.1 Mock Vendor Provisioning System (`:4001`)
- **Service Activation (`POST /api/v1/provisioning/service-activation`):**
  - Verifies `X-API-Key` and tracks `X-Idempotency-Key`.
  - Simulates 100–250 ms carrier HLR/HSS commit latency and returns `COMMITTED_TO_HLR_HSS` with a generated `transactionId`.
- **Service Deactivation (`POST /api/v1/provisioning/service-deactivation`):**
  - Simulates immediate subscriber de-provisioning from the simulated HLR.

### 2.2 Mock Commercial Bank Payment Gateway (`:4002`)
- **Card Charge (`POST /api/v1/payments/charge`):**
  - Validates Bearer API key, simulates 150–250 ms bank authorization, and returns `CAPTURED` with `gatewayTransactionId` and `bankApprovalCode`.
- **Signed Async Webhook Callback:**
  - Shortly after capturing payment, asynchronously signs the settlement payload with `HMAC-SHA256` (`X-STL-Signature`) and POSTs it to `payment-service` (`/api/v1/payments/webhook`).
