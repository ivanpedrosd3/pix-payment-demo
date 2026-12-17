CREATE TABLE IF NOT EXISTS orders (
 id CHAR(36) PRIMARY KEY, sku VARCHAR(32) NOT NULL, quantity INT UNSIGNED NOT NULL,
 amount_cents INT UNSIGNED NOT NULL, currency CHAR(3) NOT NULL, created_at DATETIME(3) NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
 id CHAR(36) PRIMARY KEY, order_id CHAR(36) NOT NULL UNIQUE, mode VARCHAR(16) NOT NULL,
 provider_key CHAR(36) NOT NULL UNIQUE, provider_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
 status VARCHAR(16) NOT NULL, demo_code VARCHAR(180) NULL, expires_at DATETIME(3) NULL,
 created_at DATETIME(3) NOT NULL, updated_at DATETIME(3) NOT NULL,
 UNIQUE KEY provider_id_unique(mode,provider_id), FOREIGN KEY(order_id) REFERENCES orders(id)
);
CREATE TABLE IF NOT EXISTS checkout_keys (
 request_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, request_hash CHAR(64) NOT NULL,
 order_id CHAR(36) NOT NULL, FOREIGN KEY(order_id) REFERENCES orders(id)
);
CREATE TABLE IF NOT EXISTS payment_jobs (
 payment_id CHAR(36) PRIMARY KEY, phase VARCHAR(16) NOT NULL, state VARCHAR(16) NOT NULL,
 claim_token CHAR(36) NULL, lease_until DATETIME(3) NULL, next_run DATETIME(3) NOT NULL,
 attempts INT UNSIGNED NOT NULL DEFAULT 0, FOREIGN KEY(payment_id) REFERENCES payments(id),
 INDEX due_jobs(state,next_run)
);
CREATE TABLE IF NOT EXISTS mock_provider_payments (
 id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, provider_key CHAR(36) NOT NULL UNIQUE,
 reference_id CHAR(36) NOT NULL UNIQUE, amount_cents INT UNSIGNED NOT NULL, currency CHAR(3) NOT NULL,
 state VARCHAR(16) NOT NULL, paid_cents INT UNSIGNED NOT NULL DEFAULT 0,
 demo_code VARCHAR(180) NOT NULL, expires_at DATETIME(3) NOT NULL, updated_at DATETIME(3) NOT NULL
);
CREATE TABLE IF NOT EXISTS webhook_events (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, event_key CHAR(64) NOT NULL UNIQUE,
 provider_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, state VARCHAR(16) NOT NULL,
 received_at DATETIME(3) NOT NULL, INDEX event_pending(state,received_at)
);
CREATE TABLE IF NOT EXISTS payment_events (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, payment_id CHAR(36) NOT NULL, type VARCHAR(32) NOT NULL,
 recorded_at DATETIME(3) NOT NULL, metadata JSON NULL, FOREIGN KEY(payment_id) REFERENCES payments(id)
);
