# Identity & Onboarding Service (`identity-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3001` | **DB Schema:** `identity` | **Cache:** Redis

## 1. Scope
Manages subscriber onboarding, authentication, OTP verification, and self-service password recovery—eliminating manual STL customer-care staff involvement during account creation.

## 2. Business & Functional Requirements
- **Zero-Touch Account Registration (`POST /api/v1/auth/register`):**
  - Validates that the provided mobile number (`msisdn`) belongs to an active STL subscriber.
  - Hashes passwords securely (`bcrypt`/`argon2`) and stores the account in `PENDING_VERIFICATION` state.
  - Generates a 6-digit single-use OTP stored in Redis (5-minute TTL) and publishes an `OTP_REQUESTED` event to RabbitMQ.
- **OTP Verification (`POST /api/v1/auth/verify-otp`):**
  - Validates the 6-digit OTP and activates the subscriber account without staff assistance.
- **JWT Login (`POST /api/v1/auth/login`):**
  - Issues signed JWT access tokens consumed identically by Web, iOS, and Android clients.
- **Password Recovery & Change (`POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/change-password`):**
  - Supports automated OTP-verified password reset and authenticated password updates.
