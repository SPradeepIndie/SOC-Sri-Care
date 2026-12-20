# Sri-Care System Architecture

**Related Documents:** [Main README](../README.md) | [Platform & Docker Architecture](./platform.md) | [How to Start](./how-to-start.md)

---

## 1. Overview
**Sri-Care** is an omni-channel, service-oriented customer self-care platform for **Sri Tel Ltd (STL)**. The implementation provides a React web portal and shared REST APIs for subscriber accounts, service activation, invoices, simulated payments and queued alerts. Native mobile clients and live chat remain future clients of the architecture. Local operation uses HTTP; HTTPS/WSS in the diagram describe a deployment requirement.

---

## 2. Four-Layer Architecture

```text
+-------------------------------------------------------------------------+
| Layer 1: Omni-Channel Presentation                                      |
|   [ Web Portal (React SPA) ]   [ iOS App ]   [ Android App ]            |
+------------------------------------+------------------------------------+
                                     | HTTPS / REST (+ WSS for Chat)
                                     v
+-------------------------------------------------------------------------+
| Layer 2: Unified API Gateway & Security Perimeter (Port 8080)           |
|   JWT Validation  |  CORS  |  Rate Limiting  |  Request Routing         |
+---+-------------+-------------+-------------+-------------+-------------+
    |             |             |             |             |
    v             v             v             v             v
+-------------------------------------------------------------------------+
| Layer 3: Core Domain Microservices (Node.js / Express)                  |
|  [Identity]  [Provisioning]  [Billing]  [Payment]  [Notification]       |
|   (:3001)       (:3002)       (:3003)    (:3004)      (:3005)           |
+------+-------------+-------------+----------+------------+--------------+
       |             |             |          |            ^
       |       +-----+             |          |            | (AMQP Pub/Sub)
       v       |                   v          v            |
  [PostgreSQL] |             [PostgreSQL]  [RabbitMQ Broker]
  [Redis OTP ] |                           (sricare.otp / sricare.alerts)
               |                              |
               v                              v
+-------------------------------------------------------------------------+
| Layer 4: External Systems & Telecom Infrastructure (Mocked for Demo)    |
|  [Mock Vendor Provisioning (:4001)]   [Mock Bank Payment Gateway (:4002)]|
+-------------------------------------------------------------------------+
```

---

## 3. Service Inventory & Responsibilities

| Service | Port | Detailed Specification | Core Role |
| :--- | :---: | :--- | :--- |
| **API Gateway** | `8080` | [api-gateway.md](./services/api-gateway.md) | Single entry point, JWT verification, rate limiting (`150/min`), routing |
| **Identity Service** | `3001` | [identity-service.md](./services/identity-service.md) | Self-service registration, 6-digit OTP, login, password reset |
| **Provisioning Service** | `3002` | [provisioning-service.md](./services/provisioning-service.md) | VAS activation/deactivation (Roaming, Ring-in Tone, Data) |
| **Billing Service** | `3003` | [billing-service.md](./services/billing-service.md) | Current/past invoices, payment status updates, batch alerts |
| **Payment Service** | `3004` | [payment-service.md](./services/payment-service.md) | Tokenized card payments & HMAC-SHA256 gateway webhooks |
| **Notification Service** | `3005` | [notification-service.md](./services/notification-service.md) | Async RabbitMQ consumer for best-effort SMS/Email/Push |
| **Mock External Systems** | `4001`, `4002` | [mock-external-systems.md](./services/mock-external-systems.md) | Simulates Vendor HLR/HSS Provisioning & Commercial Bank Gateway |
| **Web Portal** | `5173` | [web-portal.md](./services/web-portal.md) | Thin-client React SPA demonstrating omni-channel consumption |

All five backend microservices and both mocks also apply `express-rate-limit` (`600 requests/minute`) internally for defense-in-depth behind the gateway's `150 requests/minute` perimeter limit.

---

## 4. End-to-End Business Integration Flows

### 4.1 Zero-Touch Self-Service Onboarding & Authentication
1. Register with an existing synthetic mobile number, account reference and password.
2. Identity stores a scrypt hash, creates a five-minute OTP challenge in Redis and records an OTP outbox event.
3. A background publisher sends the event to RabbitMQ's dedicated OTP queue. Notification simulates SMS delivery to a temporary handset inbox.
4. Successful single-use OTP verification activates the account. Login returns a 30-minute JWT; every domain service verifies the token, session version and customer scope.
5. Recovery uses a separate-purpose OTP. Password changes/reset invalidate old tokens. The public demo handset endpoint is restricted to local DEMO_MODE and synthetic subscribers.

### 4.2 Telco VAS Provisioning (Idempotent REST Orchestration)
1. The client submits service code, action and a stable Idempotency-Key.
2. Gateway forwards the JWT; Provisioning determines the customer from the verified token.
3. Provisioning calls the vendor mock with API-key authentication and the same subscriber-scoped operation key.
4. Confirmed service state, operation result and notification outbox record are committed together. Replays return the prior result; changed input under the same key conflicts.

### 4.3 Bill Viewing & Card Payment with Async Webhook
1. Billing returns only the logged-in customer's invoices.
2. Payment verifies invoice ownership and gets its amount from Billing. The client selects demo-success or demo-decline instead of entering card details.
3. A durable PROCESSING record is created before the background worker contacts the bank mock. A stable payment ID prevents repeated charging.
4. The mock persists its decision and retries an HMAC-signed callback until acknowledged. Payment validates the signature and matching amount, currency and invoice.
5. Captured payments are reconciled with Billing until settlement succeeds. Billing updates the invoice and records the receipt event atomically; duplicate settlement is safe. This is eventual consistency, with no cross-service database writes.

### 4.4 High-Volume "Best-Effort" Monthly Billing Alerts
1. An internal, authenticated batch endpoint writes due/disconnection-warning events for unpaid invoices.
2. Outbox publishers deliver to durable RabbitMQ queues with publisher confirmation. Customers do not wait for the simulated notification provider.
3. Separate OTP and alert consumers use bounded prefetch, acknowledge completed records, deduplicate by event ID, and send repeatedly failed messages to sricare.dead after three attempts.
4. This decouples delivery from core requests. No measured peak throughput or availability guarantee is claimed. SMS/email/push provider delivery is simulated, and automatic monthly rating/disconnection is not implemented.

### 4.5 Live Chat Module (Architectural Design)
Chat implementation is optional under the assignment and remains proposed:
- Authenticate a persistent WebSocket connection and authorise each customer-agent conversation.
- A future Chat Service routes messages; Redis Pub/Sub relays live messages between instances.
- Store conversation history separately so reconnecting clients can recover messages. Redis Pub/Sub alone does not retain missed messages.
- Gateway WebSocket routing, agent assignment and the chat UI are not implemented.
