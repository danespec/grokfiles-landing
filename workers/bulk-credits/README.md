# GAH Bulk Research Credits — sandbox pilot
The existing free archive, human browsing, search indexing, MCP, research APIs, media access, robots, Patreon and membership payment routes are unchanged. This optional authenticated service returns only ID/classification metadata already published in the public document finding aids. It does not expose OCR, original PDFs or private data, or grant membership.

## Pricing proposal
USD 0.001 per successfully returned metadata row. Prepaid packages: 1,000/$1; 10,000/$10; 100,000/$100; 1,000,000/$1,000. These are test package prices, not a live commercial offer. Consider a higher minimum purchase to cover fees before launch. No background or automatic billing.

## Sandbox setup
Create a dedicated D1 database and apply schema.sql using the D1 migrations facility. Bind it as GAH_BULK_DB in the staging Pages project (never MEMBERS_DB). Supply PAYPAL_SANDBOX_CLIENT_ID, PAYPAL_SANDBOX_CLIENT_SECRET and GAH_BULK_SANDBOX_MERCHANT_ID through secret bindings, not repository files. Set GAH_BULK_SANDBOX_ENABLED=true only in isolated staging. The implementation hardcodes the sandbox PayPal host; it cannot collect live funds. Production default is disabled.

## API
GET /api/bulk/v1/catalog: package and activation status.
POST /api/bulk/v1/operator/client: existing operator bearer authorization; returns a one-time random client API key. Store securely. Only its SHA256 digest is persisted.
POST /api/bulk/v1/operator/revoke: operator bearer; JSON client_id.
GET /api/bulk/v1/balance: client bearer.
POST /api/bulk/v1/orders: client bearer; JSON request_id (UUID), units (fixed package). The caller must approve the order at the returned sandbox PayPal URL.
POST /api/bulk/v1/capture: client bearer; JSON order_id (original request UUID). Server retrieves PayPal order, verifies merchant, amount, currency, client association and final completed capture, and applies credit once.
POST /api/bulk/v1/retrieve: client bearer; JSON request_id (UUID), page (existing public finding-aid page number). Returns up to 100 public metadata records; one credit per returned row. A successful request ID is idempotent for its original page. Insufficient balance returns 402, invalid/failed source requests do not consume credits, repeated requests are rate-limited per client.

No live payment support is advertised in ACP, UCP, AP2, MPP, x402 or OpenAPI. Native Pay Per Crawl approval remains independent. This pilot does not automatically charge unauthenticated crawlers or block public access.

## Release gates
Run node tests/test_bulk_credits.mjs (Node 22, in-memory SQLite and mock provider responses). Confirm staging D1 migration, actual sandbox merchant/buyer order approval and capture, concurrent debit behavior, payment retries and failure handling. Before adding a live payment host: review refund/dispute and credit revocation, webhook signatures and replay protection, merchant verification, checkout/terms/privacy/tax disclosures, cost and price calibration, key rotation and monitoring, and operator-approved live activation. A separate metering/rate-limit observation phase is required before restricting industrial public-route traffic; preserve verified search engines and user-directed research. Never bill anonymous scrapers retroactively.
