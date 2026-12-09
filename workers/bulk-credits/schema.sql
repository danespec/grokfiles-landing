-- Dedicated D1 database. Never run against MEMBERS_DB.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS bulk_clients(
 id TEXT PRIMARY KEY, key_hash TEXT NOT NULL UNIQUE,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0), request_minute INTEGER NOT NULL DEFAULT 0,
 request_count INTEGER NOT NULL DEFAULT 0 CHECK(request_count>=0), created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bulk_orders(
 id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES bulk_clients(id),
 units INTEGER NOT NULL CHECK(units IN (1000,10000,100000,1000000)),
 cents INTEGER NOT NULL CHECK(cents=units/10),
 provider_order TEXT UNIQUE, capture_id TEXT UNIQUE,
 state TEXT NOT NULL DEFAULT 'created' CHECK(state IN ('created','credited')),
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bulk_ledger(
 event_id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES bulk_clients(id),
 delta INTEGER NOT NULL CHECK(delta<>0),
 kind TEXT NOT NULL CHECK(kind IN ('purchase','retrieval')),
 reference TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
 CHECK((kind='purchase' AND delta>0) OR (kind='retrieval' AND delta<0))
);
CREATE TRIGGER IF NOT EXISTS bulk_ledger_apply AFTER INSERT ON bulk_ledger
BEGIN
 UPDATE bulk_clients SET balance=balance+NEW.delta WHERE id=NEW.client_id;
END;
CREATE TABLE IF NOT EXISTS bulk_usage(
 client_id TEXT NOT NULL REFERENCES bulk_clients(id), request_id TEXT NOT NULL,
 page INTEGER NOT NULL, units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 100),
 response_json TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(client_id,request_id)
);
CREATE TRIGGER IF NOT EXISTS bulk_usage_debit AFTER INSERT ON bulk_usage
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM bulk_clients WHERE id=NEW.client_id AND enabled=1 AND balance>=NEW.units) THEN RAISE(ABORT,'insufficient_credits') END;
 INSERT INTO bulk_ledger VALUES('usage:'||NEW.client_id||':'||NEW.request_id,NEW.client_id,-NEW.units,'retrieval','usage:'||NEW.client_id||':'||NEW.request_id,NEW.created_at);
END;
CREATE TRIGGER IF NOT EXISTS bulk_order_credit AFTER UPDATE OF state ON bulk_orders
WHEN OLD.state='created' AND NEW.state='credited'
BEGIN
 SELECT CASE WHEN NEW.capture_id IS NULL OR NEW.provider_order IS NULL THEN RAISE(ABORT,'unverified_capture') END;
 INSERT INTO bulk_ledger VALUES('order:'||NEW.id,NEW.client_id,NEW.units,'purchase','capture:'||NEW.capture_id,NEW.created_at);
END;
