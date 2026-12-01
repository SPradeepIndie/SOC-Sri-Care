# Platform & Containerization Architecture (Docker Compose)

**Related Documents:** [System Architecture](./architecture.md) | [How to Start](./how-to-start.md) | [Main README](../README.md)

---

## 1. How Services Are Bound Together
All Sri-Care services, data stores, and mock external systems are orchestrated as isolated containers inside a single **`docker-compose.yml`** file on a shared Docker bridge network (`sri-care-net`).

### 1.1 Internal Service Discovery
Docker Compose provides built-in DNS resolution on `sri-care-net`. Every microservice communicates using container service names instead of hardcoded IP addresses:
- `api-gateway:8080` → routes to `identity-service:3001`, `provisioning-service:3002`, `billing-service:3003`, `payment-service:3004`, `notification-service:3005`
- `provisioning-service:3002` → `http://mock-provisioning:4001`
- `payment-service:3004` → `http://mock-payment-gateway:4002`
- `mock-payment-gateway:4002` → webhook callback to `http://payment-service:3004/api/v1/payments/webhook`
- All core services → `postgres:5432`, `rabbitmq:5672`, `redis:6379`

### 1.2 Startup Ordering & Healthchecks
`docker-compose.yml` uses `depends_on` with `condition: service_healthy` so application containers wait until **PostgreSQL**, **RabbitMQ**, and **Redis** pass their readiness probes before booting.

### 1.3 Data Isolation in PostgreSQL
To preserve microservice **database-per-service** boundaries without running five separate database servers on a student laptop, a single PostgreSQL container runs [`infra/postgres/init.sql`](../infra/postgres/init.sql) at startup to create isolated schemas:
- `identity` (Identity Service)
- `provisioning` (Provisioning Service)
- `billing` (Billing Service)
- `payments` (Payment Service)
- `notifications` (Notification Service)

Each service only reads and writes within its own schema, making future physical database splitting trivial.

---

## 2. Why Docker Compose Instead of Kubernetes (K8s)?

While our conceptual production architecture targets a Kubernetes cluster for Sri Tel Ltd (STL), **Docker Compose** was intentionally selected for this prototype and team development workflow for five practical engineering reasons:

1. **Zero Control-Plane Overhead on Developer Machines:** Running Kubernetes locally (e.g., Minikube, Kind, or k3s) consumes 2–4 GB of RAM just for the control plane (`kube-apiserver`, `etcd`, `kubelet`, `coredns`). Docker Compose runs all 12 Sri-Care containers directly on the host Docker engine, keeping memory usage lean on 8 GB–16 GB student laptops.
2. **One-Command Reproducibility for Team & Evaluators:** Group members on Ubuntu and Windows (Docker Desktop) can boot the entire distributed system—including Postgres, RabbitMQ Management UI, mocks, gateway, and React UI—with a single `docker compose up --build` command, without installing `kubectl`, `helm`, or ingress controllers.
3. **Deterministic Local Networking & Debugging:** Docker Compose's bridge DNS and direct host port mappings (`8080`, `5173`, `15672`) simplify live screencast demos, `curl`/Postman testing, and log inspection (`docker compose logs -f`).
4. **No Premature Complexity:** For a 2–3 person, 6-week academic prototype, writing Kubernetes Deployments, Services, ConfigMaps, Secrets, and Ingress manifests adds boilerplate without improving functional validation of the REST/AMQP/Webhook patterns.
5. **K8s-Ready Portability:** Every microservice already has its own stateless `Dockerfile`, `/health` endpoint, and 12-factor environment configuration (`.env`), meaning the exact same container images can be promoted to Kubernetes manifests or Helm charts in production without changing application code.
