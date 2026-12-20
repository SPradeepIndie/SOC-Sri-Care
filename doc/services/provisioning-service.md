# Telco Provisioning Service (`provisioning-service`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `3002` | **DB Schema:** `provisioning`

## 1. Scope
Manages subscriber Value Added Services (VAS) and telco feature configurations by orchestrating requests with STL's external Vendor Provisioning System.

## 2. Business & Functional Requirements
- **Catalogue:** `GET /api/v1/services/catalog` returns roaming, ring-in tone and a 5GB data-pack offering.
- **Customer state:** `GET /api/v1/services/my` returns the authenticated subscriber's current activation state.
- **Update:** `POST /api/v1/services/toggle` accepts `serviceCode` and `action` (ACTIVATE/DEACTIVATE), plus an `Idempotency-Key` header. Reuse the same key for retries of the same operation.
- **Integration:** Call the vendor mock with an API key and subscriber-scoped idempotency key. Persist confirmed subscription state, the request result and notification event together. Requests for one subscriber are serialized with a database advisory lock.
- **Failures:** Unknown services/actions are rejected; timeouts return an error. A repeated key with different input returns a conflict.
- **Scope:** The data pack is represented as an activation state in this prototype; metered consumption, charging and expiry are not implemented. No real network switching occurs.
- **Data:** PostgreSQL user `provisioning-service` accesses only `provisioning`.
- **Rate limiting:** Uses `express-rate-limit` (600 requests/minute) for defense-in-depth behind the gateway's 150 requests/minute limit.
