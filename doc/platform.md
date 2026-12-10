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
Compose waits for PostgreSQL and RabbitMQ readiness before starting dependent services; Identity also waits for Redis. Services expose health endpoints and reconnecting Redis clients. Outbox and payment workers retry transient failures. Only loopback ports 5173, 8080 and 15672 are published. PostgreSQL, Redis, RabbitMQ data and mock decisions use named volumes.

### 1.3 Data Isolation in PostgreSQL
One PostgreSQL database contains five schemas, with distinct login roles:

| Login role | Schema | Permissions |
| :--- | :--- | :--- |
| identity-service | identity | CONNECT, schema USAGE, own-table SELECT/INSERT/UPDATE/DELETE, sequence USAGE/SELECT |
| provisioning-service | provisioning | Same permissions on provisioning only |
| billing-service | billing | Same permissions on billing only |
| payment-service | payments | Same permissions on payments only |
| notification-service | notifications | Same permissions on notifications only |

The bootstrap administrator owns schemas/tables. Service roles cannot create schemas, databases or roles, and receive no access to another service's schema. Search paths are set explicitly; isolation does not rely on a URL query parameter. Cross-service operations use APIs. Passwords are separately configurable in .env; local example values are not production secrets.

init.sql runs only when PostgreSQL initializes an empty volume. Changes to initialization SQL do not migrate an existing database. Preserve existing volumes and prepare a reviewed migration when necessary. Changing .env passwords alone does not rotate an existing PostgreSQL role.

---

## 2. Why Docker Compose Instead of Kubernetes (K8s)?

1. **Local scope:** Compose runs the twelve containers needed for this student prototype with a single configuration.
2. **Repeatable startup:** Docker images package dependencies and service-name discovery provides internal addresses.
3. **Inspection:** The gateway, portal and broker management UI are reachable on localhost; other components remain internal.
4. **Persistence:** Separate named volumes retain database records, Redis state, broker messages and mock transaction decisions.
5. **Limits:** One host is a shared failure point. Kubernetes deployment, multiple instances, TLS, secret management, backups and measured capacity would require further work. The mock JSON stores and local gateway limiter are intended for one instance.
