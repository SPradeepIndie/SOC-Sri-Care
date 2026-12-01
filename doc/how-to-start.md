# How to Start Sri-Care (All Services at Once)

**Related Documents:** [System Architecture](./architecture.md) | [Platform & Docker Architecture](./platform.md) | [Main README](../README.md)

---

## 1. Prerequisites
- **Docker** (Engine 24+ on Ubuntu, or Docker Desktop on Windows 10/11)
- **Docker Compose v2** (`docker compose version`)
- Free local ports: `5173`, `8080`, `3001`–`3005`, `4001`–`4002`, `5432`, `5672`, `15672`, `6379`

---

## 2. Quick Start Using Platform Scripts

Startup scripts are provided in [`scripts/`](../scripts/) to automatically verify Docker, create `.env` from `.env.example` if missing, and launch all services together.

### Ubuntu / Linux
Run with `bash` (no executable permission change needed):
```bash
bash scripts/start-ubuntu.sh
```
Script location: [`scripts/start-ubuntu.sh`](../scripts/start-ubuntu.sh)

### Windows (PowerShell)
Open PowerShell in the repository root and run:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-windows.ps1
```
Script location: [`scripts/start-windows.ps1`](../scripts/start-windows.ps1)

---

## 3. Manual Start (Any OS)
If you prefer running Docker Compose directly:
```bash
cp -n .env.example .env 2>/dev/null || true
docker compose up --build -d
```

To view live logs across all microservices:
```bash
docker compose logs -f
```

To stop and clean up containers:
```bash
docker compose down
```

---

## 4. Service Endpoints & Verification

Once started, verify the system using these endpoints:

| Component | URL | Purpose |
| :--- | :--- | :--- |
| **Web Portal (UI)** | `http://localhost:5173` | Customer Care React SPA |
| **API Gateway** | `http://localhost:8080/health` | Unified REST entry point |
| **RabbitMQ Management** | `http://localhost:15672` | Queue inspection (`guest` / `guest`) |
| **Identity Service** | `http://localhost:3001/health` | Registration, OTP, Login |
| **Provisioning Service** | `http://localhost:3002/health` | VAS Activation / Deactivation |
| **Billing Service** | `http://localhost:3003/health` | Invoices & Billing History |
| **Payment Service** | `http://localhost:3004/health` | Card Payments & Webhooks |
| **Notification Service** | `http://localhost:3005/health` | Async RabbitMQ Consumer |
| **Mock Provisioning** | `http://localhost:4001/health` | Simulated Vendor HLR/HSS API |
| **Mock Payment Gateway** | `http://localhost:4002/health` | Simulated Bank Card API |
