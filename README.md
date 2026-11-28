# BEEPURE V0.5 — sandbox
Existing V0.4: run migration-v05.sql once in Supabase SQL Editor. New project: schema.sql, seed.sql, migration-v03.sql, migration-v04.sql, migration-v05.sql in order. Preserve config.js public URL and publishable key. Deploy HTML/CSS/JS/images only; do not deploy SQL or README.

Test orders now deduct stock transactionally. Staff cancellation restores stock once; completed/cancelled orders cannot be reopened. Existing orders are not treated as reserved. Discount codes apply to merchandise only, are verified on submission and are visible in order history. Staff create inactive codes and activate them. No expiration UI yet. Honey Passport pages and admin section are deferred; prior database batch records remain untouched.

Test: use fictional details, create test customer, verify duplicate item lines cannot oversell, invalid codes roll back stock, cancel and verify exact restoration, repeat cancellation, check discount total and customer isolation. Test stock must be reset before production. No payment, fulfilment, automated expiry or real order handling. Custom jar stock uses base honey only, not nut inventory. SQL not tested on live Supabase.
