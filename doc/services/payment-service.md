# Payment Processing Service (`payment-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3004` | **DB Schema:** `payments`

## 1. Scope
Handles online credit/debit card bill payments, integrates with the external Commercial Bank Payment Gateway, and guarantees reliable invoice settlement via signed asynchronous webhooks.

## 2. Business & Functional Requirements
- **Initiate Card Payment (`POST /api/v1/payments/pay`):**
  - Accepts `billInvoiceNumber`, `amount`, `currency` (`LKR`), and tokenized card reference (`paymentMethodToken`)—never storing raw PAN/CVV numbers (PCI-DSS alignment).
  - Enforces `idempotencyKey` to prevent double-charging on network retries.
  - Dispatches charge request to `mock-payment-gateway` (`:4002`).
- **Asynchronous Webhook Receiver (`POST /api/v1/payments/webhook`):**
  - Validates the `X-STL-Signature` (`HMAC-SHA256`) header from the Bank Gateway.
  - Records transaction settlement (`CAPTURED`), calls `billing-service` to mark the invoice `PAID`, and publishes a `PAYMENT_CONFIRMED` event to RabbitMQ.
- **Payment History (`GET /api/v1/payments/history`):**
  - Lists past card transactions with masked `cardLast4`, `cardBrand`, and `bankApprovalCode`.
