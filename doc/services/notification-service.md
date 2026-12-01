# Notification Service (`notification-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3005` | **DB Schema:** `notifications` | **Broker:** RabbitMQ

## 1. Scope
Provides asynchronous, **best-effort** multi-channel notification delivery (SMS, Email, Push) decoupled from primary synchronous APIs.

## 2. Business & Functional Requirements
- **Non-Blocking Queue Consumption:**
  - Subscribes to RabbitMQ queues (`queue.sms.billing` and `queue.push.alerts`) populated by `identity-service`, `provisioning-service`, `billing-service`, and `payment-service`.
  - Ensures high-volume monthly bill generation bursts never slow down login, provisioning, or card payments.
- **Best-Effort Dispatch & Resilience:**
  - Processes alerts with configurable throughput and logs delivery attempts (`DELIVERED_SIMULATED` / `FAILED`) in PostgreSQL.
- **Notification Feed API (`GET /api/v1/notifications`):**
  - Allows the Web Portal (and mobile apps) to display recent alerts (OTP messages, roaming confirmations, bill due notices, payment receipts) for verification during demos.
