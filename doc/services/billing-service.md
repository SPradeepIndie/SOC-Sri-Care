# Billing & Invoicing Service (`billing-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3003` | **DB Schema:** `billing`

## 1. Scope
Owns subscriber billing records, current and past monthly invoices, disconnection risk flags, and triggers high-volume monthly bill notification batches.

## 2. Business & Functional Requirements
- **Current/history:** `GET /api/v1/bills/current` returns the latest invoice; `GET /api/v1/bills/history` lists the authenticated customer's seeded invoices, amount, due date and status. Detailed call/data usage rating is outside the prototype.
- **Internal lookup:** `GET /internal/bills/:invoice` provides the authoritative amount and owner to Payment, protected with an internal API key.
- **Settlement:** `POST /internal/bills/:invoice/mark-paid` locks the invoice, verifies customer and amount, records the payment ID, clears the risk flag, and writes the receipt event in one transaction. Repeated settlement by the same payment is safe; a different payment conflicts.
- **Batch alerts:** `POST /api/v1/bills/generate-batch` requires both a valid JWT and internal API key and is intended for internal administration. It writes due/disconnection-warning events for unpaid invoices; the public gateway strips internal credentials.
- **Demo test bill:** `POST /api/v1/bills/demo-generate` is enabled only when `DEMO_MODE=true`. Behind JWT auth, it lets the signed-in customer create a fresh `UNPAID` synthetic invoice (`INV-DEMO-...`) with a validated amount (`1`–`1,000,000` LKR) and due offset (`1`–`90` days) for repeatable payment testing, and queues a `BILL_DUE` notification event.
- **Scope:** Seeded invoices support the demonstration. There is no automated monthly rating engine or physical network disconnection scheduler.
- **Data:** PostgreSQL user `billing-service` accesses only `billing`.
- **Rate limiting:** Uses `express-rate-limit` (600 requests/minute) for defense-in-depth behind the gateway's 150 requests/minute limit.
