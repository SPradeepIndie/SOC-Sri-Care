# API Gateway (`api-gateway`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `8080`

## 1. Scope
Provides the common HTTP entry point for the web portal and future mobile clients.

## 2. Business & Functional Requirements
- **Routing:** Preserve full API paths when forwarding auth, services, bills, payments and notifications to their services.
- **Authentication:** Validate HS256 JWT issuer, audience and expiry. Services independently verify the token and its Redis session version, and scope data to its subscriber.
- **Public routes:** Registration, OTP verification, login, forgot/reset password and the signed payment callback. The simulated SMS inbox is public only when `DEMO_MODE=true`.
- **Boundary:** Strip supplied identity/internal-key headers. Only the portal, gateway and RabbitMQ management interface bind to loopback host ports; backend ports remain on the Docker network.
- **Controls:** Restricted browser origin and a per-process 150 requests/minute/IP perimeter limit (`express-rate-limit`). Each backend service and mock adds a 600 requests/minute internal defense-in-depth limit, and Identity adds per-number login/OTP limits. TLS termination and shared gateway rate limits are future deployment work. WebSocket chat routing is proposed, not implemented.
