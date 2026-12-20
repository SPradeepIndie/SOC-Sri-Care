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
- **Data:** PostgreSQL user `identity-service` accesses only `identity`. Redis holds temporary challenges and session versions. Demo subscribers are 0770000001–0770000010 with references STL-1001–STL-1010 (`0770000003` / `STL-1003` is reserved for acceptance tests).
- **Rate limiting:** Uses `express-rate-limit` (600 requests/minute) for defense-in-depth behind the gateway's 150 requests/minute limit, alongside per-number Redis login/OTP limits.

## 3. Seeding Demo Subscribers
- **First run (fresh/empty PostgreSQL volume):** `infra/postgres/init.sql` automatically seeds **10 demo subscribers** (`0770000001`–`0770000010` / `STL-1001`–`STL-1010`) along with one `UNPAID` (`INV-<n>-CURRENT`, LKR 2,850) and one `PAID` (`INV-<n>-PAST`, LKR 2,400) invoice each. Keep `0770000003` / `STL-1003` reserved for `tests/acceptance.test.js`.
- **Already deployed (existing PostgreSQL volume):** `init.sql` does not re-run on an existing volume. Run the idempotent command below from the `SOC-Sri-Care/` directory to safely add subscribers `0770000004`–`0770000010` and their initial invoices without deleting existing data (adjust the rows and `generate_series` range if you need even more users):

```bash
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-sricare}" -d "${POSTGRES_DB:-sricare_db}"' <<'EOF'
INSERT INTO identity.subscribers (msisdn, account_reference, name) VALUES
  ('0770000004','STL-1004','Demo Customer Four'),
  ('0770000005','STL-1005','Demo Customer Five'),
  ('0770000006','STL-1006','Demo Customer Six'),
  ('0770000007','STL-1007','Demo Customer Seven'),
  ('0770000008','STL-1008','Demo Customer Eight'),
  ('0770000009','STL-1009','Demo Customer Nine'),
  ('0770000010','STL-1010','Demo Customer Ten')
ON CONFLICT (msisdn) DO NOTHING;

INSERT INTO billing.invoices (number, msisdn, amount, status, due_date, risk)
SELECT 'INV-'||n||'-CURRENT', '07700000'||lpad(n::text,2,'0'), 2850, 'UNPAID', current_date+7, false
FROM generate_series(4,10) n
ON CONFLICT (number) DO NOTHING;

INSERT INTO billing.invoices (number, msisdn, amount, status, due_date, risk)
SELECT 'INV-'||n||'-PAST', '07700000'||lpad(n::text,2,'0'), 2400, 'PAID', current_date-30, false
FROM generate_series(4,10) n
ON CONFLICT (number) DO NOTHING;
EOF
```
