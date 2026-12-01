# Sri-Care System Architecture

**Related Documents:** [Main README](../README.md) | [Platform & Docker Architecture](./platform.md) | [How to Start](./how-to-start.md)

---

## 1. Overview
**Sri-Care** is an omni-channel, service-oriented customer self-care platform for **Sri Tel Ltd (STL)**. It enables mobile subscribers to register without manual staff intervention, activate/deactivate Value Added Services (VAS), view and pay monthly bills online, receive high-volume notifications reliably, and access customer support—via a single shared RESTful API consumed by both the **Web Portal** and **iOS/Android mobile apps**.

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
  [Redis OTP ] |                           (queue.sms.billing / push.alerts)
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
| **API Gateway** | `8080` | [api-gateway.md](./services/api-gateway.md) | Single entry point, JWT verification, rate limiting, routing |
| **Identity Service** | `3001` | [identity-service.md](./services/identity-service.md) | Self-service registration, 6-digit OTP, login, password reset |
| **Provisioning Service** | `3002` | [provisioning-service.md](./services/provisioning-service.md) | VAS activation/deactivation (Roaming, Ring-in Tone, Data) |
| **Billing Service** | `3003` | [billing-service.md](./services/billing-service.md) | Current/past invoices, payment status updates, batch alerts |
| **Payment Service** | `3004` | [payment-service.md](./services/payment-service.md) | Tokenized card payments & HMAC-SHA256 gateway webhooks |
| **Notification Service** | `3005` | [notification-service.md](./services/notification-service.md) | Async RabbitMQ consumer for best-effort SMS/Email/Push |
| **Mock External Systems** | `4001`, `4002` | [mock-external-systems.md](./services/mock-external-systems.md) | Simulates Vendor HLR/HSS Provisioning & Commercial Bank Gateway |
| **Web Portal** | `5173` | [web-portal.md](./services/web-portal.md) | Thin-client React SPA demonstrating omni-channel consumption |

---

## 4. End-to-End Business Integration Flows

### 4.1 Zero-Touch Self-Service Onboarding & Authentication
1. Subscriber submits mobile number (`msisdn`), NIC/account reference, and password to `POST /api/v1/auth/register`.
2. **API Gateway** routes the public request to **Identity Service** (`:3001`).
3. **Identity Service** verifies the subscriber record in PostgreSQL, generates a 6-digit OTP stored in **Redis** with a 5-minute TTL, and publishes an `OTP_REQUESTED` event to **RabbitMQ**.
4. **Notification Service** (`:3005`) consumes the event and dispatches the SMS OTP (logged in prototype).
5. Subscriber verifies OTP via `POST /api/v1/auth/verify-otp` and logs in via `POST /api/v1/auth/login` to receive a signed **JWT**. Password recovery uses the same automated OTP flow (`POST /api/v1/auth/forgot-password`).

### 4.2 Telco VAS Provisioning (Idempotent REST Orchestration)
1. Authenticated subscriber toggles a service (e.g., `SRV_ROAMING_GLOBAL`) in the Web Portal (`POST /api/v1/services/toggle`).
2. **API Gateway** validates the JWT and forwards `X-User-Id` and `X-MSISDN` to **Provisioning Service** (`:3002`).
3. **Provisioning Service** attaches an `X-Idempotency-Key` and `X-API-Key`, then calls **Mock Vendor Provisioning** (`:4001`) at `POST /api/v1/provisioning/service-activation` (or `/service-deactivation`).
4. Upon `COMMITTED_TO_HLR_HSS` confirmation, **Provisioning Service** updates PostgreSQL and publishes a `SERVICE_PROVISIONED` event to **RabbitMQ** so the subscriber receives an instant confirmation alert.

### 4.3 Bill Viewing & Card Payment with Async Webhook
1. Subscriber views current and historical bills via `GET /api/v1/bills/current` and `GET /api/v1/bills/history` (**Billing Service** `:3003`).
2. Subscriber submits a tokenized card payment via `POST /api/v1/payments/pay` (**Payment Service** `:3004`).
3. **Payment Service** stores only masked card metadata (`cardLast4`, `cardBrand`) and calls **Mock Bank Payment Gateway** (`:4002`) at `POST /api/v1/payments/charge`.
4. To remain resilient if the user's browser disconnects mid-payment, the Bank Gateway asynchronously posts a signed callback (`X-STL-Signature: sha256=...`) to `POST /api/v1/payments/webhook`.
5. **Payment Service** verifies the HMAC-SHA256 signature, notifies **Billing Service** (`POST /internal/bills/:invoice/mark-paid`) to clear the invoice (and cancel any scheduled disconnection), and publishes `PAYMENT_CONFIRMED` to **RabbitMQ**.

### 4.4 High-Volume "Best-Effort" Monthly Billing Alerts
During monthly pre-paid/post-paid bill generation, tens of thousands of alerts are generated simultaneously:
1. **Billing Service** enqueues alert payloads into **RabbitMQ** (`queue.sms.billing`, `queue.push.alerts`) and immediately returns HTTP responses to clients—zero blocking on slow SMS/email gateways.
2. **Notification Service** (`:3005`) consumes queued messages at a controlled pace with **best-effort** delivery and dead-letter handling so primary services (payments, provisioning, login) remain 100% responsive.

### 4.5 Live Chat Module (Architectural Design)
Per the assignment specification, live chat implementation is optional while its architecture is formally defined:
- **API Gateway** proxies persistent WebSocket (`WSS`) upgrades authenticated via JWT.
- **Chat Service** instances subscribe to a **Redis Pub/Sub** backplane, allowing stateless horizontal scaling across multiple containers while maintaining long-lived customer–agent conversations.
