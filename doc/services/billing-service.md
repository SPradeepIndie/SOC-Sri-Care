# Billing & Invoicing Service (`billing-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3003` | **DB Schema:** `billing`

## 1. Scope
Owns subscriber billing records, current and past monthly invoices, disconnection risk flags, and triggers high-volume monthly bill notification batches.

## 2. Business & Functional Requirements
- **View Current Bill (`GET /api/v1/bills/current`):**
  - Returns the subscriber's latest unpaid or active monthly invoice with itemized usage charges and due date.
- **View Past Bills (`GET /api/v1/bills/history`):**
  - Returns historical monthly statements and payment statuses (`PAID`, `UNPAID`, `OVERDUE`).
- **Invoice Settlement Hook (`POST /internal/bills/:invoiceNumber/mark-paid`):**
  - Internal endpoint called by `payment-service` after verified payment webhook confirmation; updates invoice status to `PAID` and clears pending disconnection flags.
- **Monthly Alert Batch Trigger (`POST /api/v1/bills/generate-batch`):**
  - Publishes high-volume bill & overdue disconnection alerts to RabbitMQ (`queue.sms.billing`, `queue.push.alerts`) for non-blocking, best-effort delivery.
