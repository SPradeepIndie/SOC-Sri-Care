# Sri-Care — Omni-Channel Telecom Customer Self-Care Platform

**CSC4222 Service Oriented Computing | Assignment 4 Prototype (`docker-nodejs-sol`)**

Sri-Care is a local microservices prototype for **Sri Tel Ltd (STL)**. The implemented React portal uses shared REST APIs that future iOS and Android clients can reuse. Provisioning, payments and notification delivery use clearly labelled local simulations.

---

## 1. Business Value & Problem Solved

| Customer Pain Point at STL | Sri-Care Architectural Solution | Intended Business Value |
| :--- | :--- | :--- |
| Manual, slow account onboarding requiring call-center staff | Zero-touch self-registration with automated 6-digit SMS OTP & password recovery | Supports automated onboarding without staff intervention |
| Frustrating delays activating Roaming, Ring-in Tones, or Data | Headless REST orchestration to Vendor HLR/HSS Provisioning with idempotency | Enables self-service activation with duplicate-request handling |
| Uninformed service disconnections & difficult bill payments | Stored invoice history + simulated payment tokens + signed callbacks | Makes bill and payment status visible to customers |
| Monthly billing alert spikes slowing down core systems | Decoupled **RabbitMQ** pub-sub queues for best-effort SMS/Email/Push alerts | Separates alert delivery from customer requests |
| Duplicated business logic across Web, iOS, and Android | Single unified **API Gateway** + shared domain microservices | Keeps business rules in reusable backend APIs |

---

## 2. Simple Entity-Relationship (ER) / Domain Model

This diagram is the conceptual domain model. Relationships across services are logical references, not cross-schema foreign keys. The implementation uses subscriber mobile numbers as identifiers; account credentials are held separately in Identity. The SQL initializer is the authoritative physical schema.

```mermaid
erDiagram
    SUBSCRIBER ||--o{ SUBSCRIPTION : "configures"
    TELCO_SERVICE ||--o{ SUBSCRIPTION : "defines"
    SUBSCRIBER ||--o{ BILL_INVOICE : "receives"
    BILL_INVOICE ||--o{ PAYMENT_TRANSACTION : "settled_by"
    SUBSCRIBER ||--o{ NOTIFICATION_LOG : "notified_via"

    SUBSCRIBER {
        uuid id PK
        string msisdn UK
        string full_name
        string status "PENDING | ACTIVE"
        string password_hash
    }
    TELCO_SERVICE {
        string service_code PK
        string name
        decimal monthly_fee
    }
    SUBSCRIPTION {
        uuid id PK
        string msisdn FK
        string service_code FK
        string status "ACTIVE | INACTIVE"
        timestamp updated_at
    }
    BILL_INVOICE {
        string invoice_number PK
        string msisdn FK
        decimal amount_lkr
        string status "UNPAID | PAID | OVERDUE"
        date due_date
    }
    PAYMENT_TRANSACTION {
        uuid id PK
        string invoice_number FK
        string gateway_tx_id
        string method "demo-success | demo-decline"
        string status "PROCESSING | CAPTURED | FAILED"
    }
    NOTIFICATION_LOG {
        uuid id PK
        string msisdn FK
        string channel "SMS | EMAIL | PUSH"
        string message
        string delivery_status
    }
```

---

## 3. Documentation Index

Run `docker compose up --build -d`, then open `http://localhost:5173`. **10 demo subscribers** are seeded (`0770000001`–`0770000010` / `STL-1001`–`STL-1010`, with `0770000003` / `STL-1003` reserved for automated acceptance tests). Register `0770000001` / `STL-1001` (or any other demo subscriber except `0770000003`), choose a password of at least ten characters, and use the simulated SMS handset to verify it. To test additional payments after paying the seeded bill, open the **Generate test bill** tab (`DEMO_MODE=true`). No real money or messages are sent.

One PostgreSQL database contains five schemas with separate, restricted service logins. `docker-compose.yml` documents all roles and permissions. Preserve named volumes; initialization SQL does not migrate an existing database. On a first run, all **10 demo subscribers** are added automatically; if you have already deployed the stack and need to add more users, see [Seeding Demo Subscribers in `identity-service.md`](./doc/services/identity-service.md#3-seeding-demo-subscribers).

The acceptance test is `node --test tests/acceptance.test.js` after the stack is ready. It uses subscriber `0770000003` and records synthetic transactions. Native mobile apps, real notification providers, live chat, production TLS, and capacity validation remain outside the prototype.

- **[System Architecture](./doc/architecture.md)** — Overall 4-layer architecture, service integration, and end-to-end business flows.
- **[Platform & Docker Compose](./doc/platform.md)** — Container wiring, PostgreSQL schema isolation, and **why Docker Compose was chosen over Kubernetes**.
- **[How to Start](./doc/how-to-start.md)** — One-command startup guide for Ubuntu & Windows (`scripts/`), plus port map and healthchecks.

### Microservice Specifications (`doc/services/`)
- [API Gateway](./doc/services/api-gateway.md) (`:8080`)
- [Identity & Onboarding Service](./doc/services/identity-service.md) (`:3001`)
- [Telco Provisioning Service](./doc/services/provisioning-service.md) (`:3002`)
- [Billing & Invoicing Service](./doc/services/billing-service.md) (`:3003`)
- [Payment Processing Service](./doc/services/payment-service.md) (`:3004`)
- [Notification Service](./doc/services/notification-service.md) (`:3005`)
- [Mock External Systems (Provisioning & Bank Gateway)](./doc/services/mock-external-systems.md) (`:4001`, `:4002`)
- [Web Portal (React SPA)](./doc/services/web-portal.md) (`:5173`)
