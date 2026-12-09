# GAH Bulk Research Credits — sandbox and controlled live candidate
The existing free archive, human browsing, search indexing, MCP, research APIs, media access, robots, Patreon and membership payment routes are unchanged. This optional authenticated service returns only ID/classification metadata already published in the public document finding aids. It does not expose OCR, original PDFs or private data, or grant membership.

## Pricing proposal
USD 0.001 per successfully returned metadata row. Prepaid packages: 1,000/$1; 10,000/$10; 100,000/$100; 1,000,000/$1,000. These are the proposed fixed package prices; listing them in a disabled catalog is not a live commercial offer. Consider a higher minimum purchase to cover fees before launch. No background or automatic billing.

## Sandbox setup
Create a dedicated D1 database and apply schema.sql using the D1 migrations facility. Bind it as GAH_BULK_DB in the staging Pages project (never MEMBERS_DB). Supply PAYPAL_SANDBOX_CLIENT_ID, PAYPAL_SANDBOX_CLIENT_SECRET and GAH_BULK_SANDBOX_MERCHANT_ID through secret bindings, not repository files. Set GAH_BULK_SANDBOX_ENABLED=true only in isolated staging. Sandbox always uses the sandbox PayPal host. Live requires a different database and a separate explicitly enabled configuration; production default is disabled.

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

## Controlled live checkout candidate
Bind a distinct, initially empty D1 database as GAH_BULK_LIVE_DB in the apex Pages project. Apply schema.sql followed by live-schema.sql. Reuse existing PAYPAL_LIVE_CLIENT_ID and PAYPAL_LIVE_CLIENT_SECRET there; do not export or copy those credentials. Configure the actual PayPal merchant ID as GAH_BULK_LIVE_MERCHANT_ID and a separately registered webhook ID as GAH_BULK_LIVE_WEBHOOK_ID. The live webhook endpoint is https://grokarchivehub.com/api/bulk/v1/webhook. Register refund, reversal, approval reversal and dispute events with the merchant app. Do not reuse a webhook ID registered to another endpoint.
The live order requires accept_price:true, amount_minor exactly equal to the selected package, and currency:USD. Every transaction requires buyer approval in PayPal and verified completed capture for the correct merchant and amount. No automatic debits from bank accounts, subscriptions, or retroactive charges for scraping. Refund/dispute events must be verified by PayPal; matching events freeze client access and prevent a held purchase from crediting. Manual reconciliation is required before any restoration; the system does not silently cancel or claw back past usage.
Before setting GAH_BULK_LIVE_ENABLED=true, confirm deployment of this exact code, a real sandbox buyer-approved capture, webhook registration and delivery, merchant identity, terms and refund handling, and owner-approved prices. Verify the published catalog accurately reflects active status. No ACP, AP2, MPP, UCP, or x402 claim is made by this candidate. Ordinary public browsing is unchanged. No automatic industrial crawler billing exists; that requires a separately verified enforcement and payment mechanism.
