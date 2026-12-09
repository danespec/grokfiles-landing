-- Apply AFTER schema.sql to an EMPTY dedicated LIVE database, never to sandbox or MEMBERS_DB.
CREATE TABLE IF NOT EXISTS bulk_environment(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), mode TEXT NOT NULL CHECK(mode='live')
);
INSERT OR IGNORE INTO bulk_environment VALUES(1,'live');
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
