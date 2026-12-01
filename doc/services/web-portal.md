# Sri-Care Web Portal (`web-portal`)

**Parent:** [System Architecture](../architecture.md) | **Port:** `5173` | **Tech:** React + Vite

## 1. Scope
Provides a minimal, functional thin-client Web Portal consuming the exact same headless REST API behind `api-gateway` (`:8080`) that native iOS and Android apps would consume.

## 2. Business & Functional Requirements
- **Self-Service Onboarding & Auth:** Registration form, OTP verification, login, and password recovery views.
- **Telco Services Dashboard:** Toggle switches to activate/deactivate International Roaming, Ring-in Tone, and Data Top-ups.
- **Billing & Payment Screen:** View current/past bills and submit credit/debit card payments.
- **Notifications Feed:** Live view of best-effort SMS/Email/Push alerts processed via RabbitMQ.
- **Functional Focus:** Per the assignment rubric, prioritizes clean end-to-end API integration over heavy UX/UI polish.
