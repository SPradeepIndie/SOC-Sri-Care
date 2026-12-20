# Sri-Care Web Portal (`web-portal`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `5173` | **Tech:** React + Vite

## 1. Scope
Provides a minimal, functional thin-client Web Portal consuming the exact same headless REST API behind `api-gateway` (`:8080`) that native iOS and Android apps would consume.

## 2. Business & Functional Requirements
- **Account screens:** Registration, OTP verification, login, forgot/reset password and authenticated password changes.
- **Dashboard:** Activate/deactivate services, view invoices, submit a simulated approval/decline, inspect payment settlement and read notifications. A **Generate test bill** tab (local `DEMO_MODE`) creates fresh unpaid invoices for repeatable payment tests.
- **Refresh:** Payment completion is asynchronous; use Refresh status after a few seconds. The UI displays failures instead of assuming success.
- **Demo:** A clearly labelled simulated handset exposes OTPs for the synthetic subscriber selected on the registration screen. No real card information is requested.
- **Client boundary:** Store the access token in sessionStorage for this local prototype; authoritative validation, permissions, amounts and business decisions remain on the server. Native mobile clients are not included.
- **Scope:** Functional responsive UI, with no claim of production session hardening or a completed live-chat client.
