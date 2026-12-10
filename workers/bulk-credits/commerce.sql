CREATE TABLE IF NOT EXISTS bulk_payment_holds(
 event_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('capture','order')),
 reference TEXT NOT NULL,event_type TEXT NOT NULL,created_at TEXT NOT NULL,
 PRIMARY KEY(event_id,kind,reference)
);
CREATE INDEX IF NOT EXISTS bulk_holds_reference ON bulk_payment_holds(kind,reference);
CREATE TRIGGER IF NOT EXISTS bulk_hold_freeze AFTER INSERT ON bulk_payment_holds
BEGIN
 UPDATE bulk_clients SET enabled=0 WHERE id IN (
 SELECT client_id FROM bulk_orders WHERE (NEW.kind='capture' AND capture_id=NEW.reference) OR (NEW.kind='order' AND provider_order=NEW.reference)
 );
END;
CREATE TRIGGER IF NOT EXISTS bulk_hold_prevent_credit BEFORE UPDATE OF state ON bulk_orders
WHEN OLD.state='created' AND NEW.state='credited'
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM bulk_payment_holds WHERE (kind='capture' AND reference=NEW.capture_id) OR (kind='order' AND reference=NEW.provider_order)) THEN RAISE(ABORT,'payment_held') END;
END;
CREATE TABLE IF NOT EXISTS bulk_registrations(client_id TEXT PRIMARY KEY REFERENCES bulk_clients(id),bucket TEXT NOT NULL,day TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS bulk_reg_day ON bulk_registrations(day,bucket);
CREATE TRIGGER IF NOT EXISTS bulk_registration_limit BEFORE INSERT ON bulk_registrations
BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM bulk_registrations WHERE day=NEW.day AND bucket=NEW.bucket)>=4 OR (SELECT count(*) FROM bulk_registrations WHERE day=NEW.day)>=2000 THEN RAISE(ABORT,'registration_limit') END;
END;
CREATE INDEX IF NOT EXISTS bulk_order_customer_time ON bulk_orders(client_id,created_at);
CREATE TRIGGER IF NOT EXISTS bulk_order_limit BEFORE INSERT ON bulk_orders
WHEN NOT EXISTS(SELECT 1 FROM bulk_orders WHERE id=NEW.id)
BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM bulk_orders WHERE client_id=NEW.client_id AND created_at>=strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hour'))>=12 THEN RAISE(ABORT,'order_limit') END;
END;
CREATE TABLE IF NOT EXISTS bulk_receipts(order_id TEXT PRIMARY KEY REFERENCES bulk_orders(id),fee_cents INTEGER,net_cents INTEGER,paid_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bulk_alerts(kind TEXT PRIMARY KEY,order_id TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS bulk_first_payment AFTER INSERT ON bulk_receipts
WHEN EXISTS(SELECT 1 FROM bulk_registrations r JOIN bulk_orders o ON o.client_id=r.client_id WHERE o.id=NEW.order_id)
BEGIN
 INSERT OR IGNORE INTO bulk_alerts VALUES('first_customer_payment',NEW.order_id,NEW.paid_at);
END;
CREATE TABLE IF NOT EXISTS bulk_daily_traffic(day TEXT PRIMARY KEY,authenticated_requests INTEGER NOT NULL);
CREATE TRIGGER IF NOT EXISTS bulk_count_authenticated AFTER UPDATE OF request_count ON bulk_clients
BEGIN
 INSERT INTO bulk_daily_traffic VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET authenticated_requests=authenticated_requests+1;
END;
CREATE TABLE IF NOT EXISTS bulk_refunds(refund_id TEXT PRIMARY KEY, capture_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bulk_notice_delivery(kind TEXT PRIMARY KEY,delivered_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bulk_crawler_observations(window_end TEXT PRIMARY KEY,window_start TEXT NOT NULL,pattern TEXT NOT NULL,requests INTEGER NOT NULL,blocked INTEGER NOT NULL,source TEXT NOT NULL);
