# Notification Service (`notification-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3005` | **DB Schema:** `notifications` | **Broker:** RabbitMQ

## 1. Scope
Implements asynchronous simulated alerts, isolated from the customer request path.

## 2. Business & Functional Requirements
- **Queues:** Consume durable `sricare.otp` and `sricare.alerts` queues bound to topic exchange `sricare.events`. Separate channels/prefetch prevent an alert backlog from occupying the OTP worker.
- **Publication:** Domain services store events in their own outboxes; background publishers use broker confirmations. Redelivery is possible and delivery records deduplicate by event ID.
- **Delivery:** SMS/email/push are simulated channel labels. Ordinary alerts are stored as DELIVERED_SIMULATED. Failed processing is retried up to three attempts, then sent to `sricare.dead` for inspection. Delivery is best effort; throughput and availability are not guaranteed.
- **Feed:** `GET /api/v1/notifications` requires authentication and returns only the customer's non-OTP messages.
- **Demo handset:** `GET /api/v1/notifications/demo-inbox?msisdn=...` exposes temporary synthetic OTP messages only in local DEMO_MODE. This endpoint simulates possession of a handset and must never be enabled for real subscribers.
- **Data:** PostgreSQL user `notification-service` accesses only `notifications`. Redis stores the temporary simulated handset inbox.
- **Rate limiting:** Uses `express-rate-limit` (600 requests/minute) for defense-in-depth behind the gateway's 150 requests/minute limit.
