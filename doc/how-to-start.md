# How to Start Sri-Care (All Services at Once)

**Related Documents:** [System Architecture](./architecture.md) | [Platform & Docker Architecture](./platform.md) | [Main README](../README.md)

---

## 1. Prerequisites
- **Docker** (Engine 24+ on Ubuntu, or Docker Desktop on Windows 10/11)
- **Docker Compose v2** (`docker compose version`)
- Free loopback ports: `5173`, `8080`, `15672`. Other ports are internal to Docker.
- Node.js 20 or later is needed only to run the acceptance test directly on the host.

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

| Component | URL / access | Purpose |
| :--- | :--- | :--- |
| **Web Portal (UI)** | `http://localhost:5173` | Customer self-care and simulated handset |
| **API Gateway** | `http://localhost:8080/health` | HTTP entry point |
| **RabbitMQ Management** | `http://localhost:15672` | Queue inspection; credentials from .env |
| **Domain services** | Internal ports 3001–3005 | Access through the gateway |
| **External mocks** | Internal ports 4001–4002 | Called by their owning services |
| **Data stores** | Internal PostgreSQL, Redis and AMQP ports | No host ports published |

1. Register `0770000001` with account reference `STL-1001` and your chosen password (minimum ten characters).
2. Check the simulated SMS handset, enter its six-digit code, then log in. A second demo customer is `0770000002` / `STL-1002`.
3. Activate/deactivate roaming and refresh to inspect persisted state.
4. View the current invoice. Select a simulated decline first; refresh until FAILED appears. Then select approval and refresh until the bill is PAID. To repeat payment tests without resetting the database, use the **Generate test bill** tab (enabled in `DEMO_MODE=true`).
5. Inspect receipt and service-change notifications. Test password recovery/change; old access tokens become invalid.
6. **10 demo subscribers** are seeded (`0770000001`–`0770000010` / `STL-1001`–`STL-1010`, with `0770000003` / `STL-1003` reserved for automated tests). Run `node --test tests/acceptance.test.js` from the project root. On later runs the already-paid invoice is checked rather than charged again.

`DEMO_MODE=true` exposes an unauthenticated synthetic handset inbox. It is for this local demonstration only. Disabling it removes the inbox; real OTP delivery requires a provider adapter.

Database initialization runs only on the first use of a new volume. Do not remove volumes to apply SQL changes; review a migration instead. The same rule applies to password rotation. The startup scripts are retained; direct Compose commands are sufficient.

A service health endpoint checks its database and Redis connection; inspect broker queues and workflow results separately. A healthy HTTP response alone does not prove complete integration.
