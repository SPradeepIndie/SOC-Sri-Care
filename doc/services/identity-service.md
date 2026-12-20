# Identity & Onboarding Service (`identity-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3001` | **DB Schema:** `identity` | **Cache:** Redis

## 1. Scope
Manages subscriber onboarding, authentication, OTP verification, and self-service password recovery—eliminating manual STL customer-care staff involvement during account creation.

## 2. Business & Functional Requirements
- **Registration:** `POST /api/v1/auth/register` accepts `msisdn`, `accountReference`, and `password`. Match an existing seeded subscriber; store a salted scrypt password hash and a pending account.
- **Verification:** `POST /api/v1/auth/verify-otp` consumes a six-digit code atomically. Codes expire after five minutes, allow five failed attempts, and have a 30-second resend cooldown. Redis stores code hashes.
- **Login:** `POST /api/v1/auth/login` issues a 30-minute signed JWT. Ten login attempts per number per minute are allowed.
- **Recovery/change:** Forgot-password issues a separate-purpose code; reset-password consumes it. Change-password requires the current password and a valid token. Both increment the Redis session version to invalidate previous tokens.
- **Delivery:** An outbox publisher forwards OTP events to the dedicated `sricare.otp` queue. The local demo simulates a handset inbox; real SMS transport is not implemented. Codes are excluded from the customer's normal notification feed.
- **Data:** PostgreSQL user `identity-service` accesses only `identity`. Redis holds temporary challenges and session versions. Demo subscribers are 0770000001–0770000003 with references STL-1001–STL-1003.
- **Rate limiting:** Uses `express-rate-limit` (600 requests/minute) for defense-in-depth behind the gateway's 150 requests/minute limit, alongside per-number Redis login/OTP limits.
