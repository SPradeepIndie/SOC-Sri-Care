# API Gateway (`api-gateway`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `8080`

## 1. Scope
The **API Gateway** is the single unified entry point for all Sri-Care client channels (Web Portal, iOS, Android). Downstream microservices are never exposed directly to end-user clients in production; all external REST and WebSocket traffic passes through this perimeter.

## 2. Business & Functional Requirements
- **Omni-Channel Routing:** Proxies `/api/v1/auth/*`, `/api/v1/services/*`, `/api/v1/bills/*`, `/api/v1/payments/*`, and `/api/v1/notifications/*` to the appropriate internal microservice.
- **Centralized JWT Authentication:** Verifies Bearer JWTs on protected routes and injects trusted identity headers (`X-User-Id`, `X-MSISDN`) for downstream services.
- **Public Route Whitelist:** Allows unauthenticated access only to `/health`, `/api/v1/auth/register`, `/api/v1/auth/verify-otp`, `/api/v1/auth/login`, `/api/v1/auth/forgot-password`, and `/api/v1/payments/webhook` (which uses HMAC signature verification).
- **Rate Limiting & CORS:** Protects backend services from brute-force login/OTP abuse and enforces allowed origin policies for the Web Portal.
