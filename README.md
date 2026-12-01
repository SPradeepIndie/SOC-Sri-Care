# Sri-Care — Omni-Channel Telecom Customer Self-Care Platform

**CSC4222 Service Oriented Computing | Assignment 4 Prototype (`docker-nodejs-sol`)**

Sri-Care is a containerized, event-driven microservices platform built for **Sri Tel Ltd (STL)** to modernize subscriber self-care across Web, iOS, and Android channels.

---

## 1. Business Value & Problem Solved

| Customer Pain Point at STL | Sri-Care Architectural Solution | Business Value Delivered |
| :--- | :--- | :--- |
| Manual, slow account onboarding requiring call-center staff | Zero-touch self-registration with automated 6-digit SMS OTP & password recovery | **Reduces support call volume** and enables 24/7 instant customer onboarding |
| Frustrating delays activating Roaming, Ring-in Tones, or Data | Headless REST orchestration to Vendor HLR/HSS Provisioning with idempotency | **Drives higher VAS revenue** with instant, error-free self-service activation |
| Uninformed service disconnections & difficult bill payments | Real-time bill history + tokenized card payment + signed async bank webhooks | **Accelerates cash collection** and prevents unexpected subscriber churn |
| Monthly billing alert spikes slowing down core systems | Decoupled **RabbitMQ** pub-sub queues for best-effort SMS/Email/Push alerts | **Protects core uptime** during peak monthly billing bursts |
| Duplicated business logic across Web, iOS, and Android | Single unified **API Gateway** + shared domain microservices | **Lowers maintenance cost** and guarantees consistent behavior across channels |

---

## 2. Simple Entity-Relationship (ER) / Domain Model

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
        string card_last4
        string status "CAPTURED | FAILED"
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
