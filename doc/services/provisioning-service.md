# Telco Provisioning Service (`provisioning-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3002` | **DB Schema:** `provisioning`

## 1. Scope
Manages subscriber Value Added Services (VAS) and telco feature configurations by orchestrating requests with STL's external Vendor Provisioning System.

## 2. Business & Functional Requirements
- **Service Catalog (`GET /api/v1/services/catalog`):**
  - Lists available VAS offerings (e.g., `SRV_ROAMING_GLOBAL`, `SRV_RING_IN_TONE`, `SRV_DATA_TOPUP_5GB`, `SRV_IDD_VOICE`).
- **Subscriber Active Services (`GET /api/v1/services/my`):**
  - Returns the current activation state of all services for the authenticated `msisdn`.
- **Service Activation & Deactivation (`POST /api/v1/services/toggle`):**
  - Accepts `serviceCode` and `action` (`ACTIVATE` / `DEACTIVATE`).
  - Generates a unique `X-Idempotency-Key` to prevent duplicate network provisioning on retries.
  - Calls the external Vendor Provisioning REST API (`mock-provisioning` `:4001`) using `X-API-Key` authentication.
  - Persists the updated state in PostgreSQL and publishes a `SERVICE_PROVISIONED` notification event to RabbitMQ.
