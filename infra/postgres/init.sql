\set ON_ERROR_STOP on
-- Run only on first initialization of the PostgreSQL volume.
-- Service logins have DML access only; the bootstrap administrator owns the objects.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database()) \gexec

\getenv role_password IDENTITY_DB_PASSWORD
CREATE ROLE "identity-service" LOGIN PASSWORD :'role_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), 'identity-service') \gexec
CREATE SCHEMA identity;
REVOKE ALL ON SCHEMA identity FROM PUBLIC;
GRANT USAGE ON SCHEMA identity TO "identity-service";
ALTER ROLE "identity-service" SET search_path = identity;
ALTER DEFAULT PRIVILEGES IN SCHEMA identity GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "identity-service";
ALTER DEFAULT PRIVILEGES IN SCHEMA identity GRANT USAGE, SELECT ON SEQUENCES TO "identity-service";
CREATE TABLE identity.outbox (
 id uuid PRIMARY KEY, payload jsonb NOT NULL, sent boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);

\getenv role_password PROVISIONING_DB_PASSWORD
CREATE ROLE "provisioning-service" LOGIN PASSWORD :'role_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), 'provisioning-service') \gexec
CREATE SCHEMA provisioning;
REVOKE ALL ON SCHEMA provisioning FROM PUBLIC;
GRANT USAGE ON SCHEMA provisioning TO "provisioning-service";
ALTER ROLE "provisioning-service" SET search_path = provisioning;
ALTER DEFAULT PRIVILEGES IN SCHEMA provisioning GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "provisioning-service";
ALTER DEFAULT PRIVILEGES IN SCHEMA provisioning GRANT USAGE, SELECT ON SEQUENCES TO "provisioning-service";
CREATE TABLE provisioning.outbox (
 id uuid PRIMARY KEY, payload jsonb NOT NULL, sent boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);

\getenv role_password BILLING_DB_PASSWORD
CREATE ROLE "billing-service" LOGIN PASSWORD :'role_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), 'billing-service') \gexec
CREATE SCHEMA billing;
REVOKE ALL ON SCHEMA billing FROM PUBLIC;
GRANT USAGE ON SCHEMA billing TO "billing-service";
ALTER ROLE "billing-service" SET search_path = billing;
ALTER DEFAULT PRIVILEGES IN SCHEMA billing GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "billing-service";
ALTER DEFAULT PRIVILEGES IN SCHEMA billing GRANT USAGE, SELECT ON SEQUENCES TO "billing-service";
CREATE TABLE billing.outbox (
 id uuid PRIMARY KEY, payload jsonb NOT NULL, sent boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);

\getenv role_password PAYMENT_DB_PASSWORD
CREATE ROLE "payment-service" LOGIN PASSWORD :'role_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), 'payment-service') \gexec
CREATE SCHEMA payments;
REVOKE ALL ON SCHEMA payments FROM PUBLIC;
GRANT USAGE ON SCHEMA payments TO "payment-service";
ALTER ROLE "payment-service" SET search_path = payments;
ALTER DEFAULT PRIVILEGES IN SCHEMA payments GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "payment-service";
ALTER DEFAULT PRIVILEGES IN SCHEMA payments GRANT USAGE, SELECT ON SEQUENCES TO "payment-service";
CREATE TABLE payments.outbox (
 id uuid PRIMARY KEY, payload jsonb NOT NULL, sent boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);

\getenv role_password NOTIFICATION_DB_PASSWORD
CREATE ROLE "notification-service" LOGIN PASSWORD :'role_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), 'notification-service') \gexec
CREATE SCHEMA notifications;
REVOKE ALL ON SCHEMA notifications FROM PUBLIC;
GRANT USAGE ON SCHEMA notifications TO "notification-service";
ALTER ROLE "notification-service" SET search_path = notifications;
ALTER DEFAULT PRIVILEGES IN SCHEMA notifications GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "notification-service";
ALTER DEFAULT PRIVILEGES IN SCHEMA notifications GRANT USAGE, SELECT ON SEQUENCES TO "notification-service";
CREATE TABLE notifications.outbox (
 id uuid PRIMARY KEY, payload jsonb NOT NULL, sent boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE identity.subscribers (
 msisdn text PRIMARY KEY, account_reference text NOT NULL, name text NOT NULL
);
CREATE TABLE identity.accounts (
 msisdn text PRIMARY KEY REFERENCES identity.subscribers(msisdn),
 password_hash text NOT NULL, active boolean NOT NULL DEFAULT false
);
CREATE TABLE provisioning.catalog (
 code text PRIMARY KEY, name text NOT NULL, price numeric(12,2) NOT NULL
);
CREATE TABLE provisioning.subscriptions (
 msisdn text NOT NULL, code text REFERENCES provisioning.catalog(code),
 active boolean NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(msisdn,code)
);
CREATE TABLE provisioning.operations (
 id text PRIMARY KEY, msisdn text NOT NULL, code text NOT NULL,
 action text NOT NULL, result jsonb NOT NULL
);
CREATE TABLE billing.invoices (
 number text PRIMARY KEY, msisdn text NOT NULL, amount numeric(12,2) NOT NULL CHECK(amount>0),
 status text NOT NULL CHECK(status IN ('UNPAID','PAID','OVERDUE')),
 due_date date NOT NULL, risk boolean NOT NULL DEFAULT false,
 payment_id text UNIQUE, paid_at timestamptz
);
CREATE TABLE payments.transactions (
 id uuid PRIMARY KEY, request_key text NOT NULL, invoice text NOT NULL,
 msisdn text NOT NULL, amount numeric(12,2) NOT NULL, method text NOT NULL,
 status text NOT NULL DEFAULT 'PROCESSING',
 gateway_id text, settled boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(msisdn,request_key)
);
CREATE UNIQUE INDEX one_live_payment ON payments.transactions(invoice) WHERE status IN ('PROCESSING','CAPTURED');
CREATE TABLE notifications.deliveries (
 id uuid PRIMARY KEY, msisdn text NOT NULL, kind text NOT NULL, message text NOT NULL,
 channel text NOT NULL DEFAULT 'SMS', status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO identity.subscribers VALUES
 ('0770000001','STL-1001','Demo Customer One'),
 ('0770000002','STL-1002','Demo Customer Two'),
 ('0770000003','STL-1003','Acceptance Customer'),
 ('0770000004','STL-1004','Demo Customer Four'),
 ('0770000005','STL-1005','Demo Customer Five'),
 ('0770000006','STL-1006','Demo Customer Six'),
 ('0770000007','STL-1007','Demo Customer Seven'),
 ('0770000008','STL-1008','Demo Customer Eight'),
 ('0770000009','STL-1009','Demo Customer Nine'),
 ('0770000010','STL-1010','Demo Customer Ten');
INSERT INTO provisioning.catalog VALUES
 ('SRV_ROAMING_GLOBAL','International roaming',1500),
 ('SRV_RING_IN_TONE','Ring-in tone',150),
 ('SRV_DATA_TOPUP_5GB','5GB data pack',650);
INSERT INTO billing.invoices(number,msisdn,amount,status,due_date,risk)
SELECT 'INV-'||n||'-CURRENT', '07700000'||lpad(n::text,2,'0'), 2850, 'UNPAID', current_date+7,false FROM generate_series(1,10) n;
INSERT INTO billing.invoices(number,msisdn,amount,status,due_date,risk)
SELECT 'INV-'||n||'-PAST', '07700000'||lpad(n::text,2,'0'),2400,'PAID',current_date-30,false FROM generate_series(1,10) n;
