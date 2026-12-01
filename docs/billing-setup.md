# Product alerts and existing subscriptions (code reviewed 2026-11-30)

Product sale alerts are free, with no product-count limit or Plus requirement.
Cart is separate and permits adding up to ten different products. My Freezer
storage and expiry reminders remain free. Receipts is a preview in Account Features.

## Application behavior

The alert manager displays the active count without a five-product quota. All saved
alert records remain eligible for generation and delivery; RevenueCat availability
cannot pause product alerts. Authentication and account ownership checks remain.

The subscription screen does not offer new purchases. Existing customers can still
restore purchases, refresh status and open store subscription management. This code
change does not cancel or refund existing store subscriptions. Any future paid
benefits require a separate product decision and verified store configuration.

## Backend rollout

1. Apply `supabase/migrations/20260924010000_free_product_alerts.sql`. It removes the
   old quota trigger and replaces the service-only save RPC without deleting rows.
   Its legacy `p_plus` parameter is accepted for compatibility but no longer gates saves.
2. Deploy `watchlist-access`, `sync-sale-alerts` and `send-sale-alert-push` together.
   The shared eligibility helper now includes all saved products without billing calls.
3. Release the updated app. UI changes alone do not remove an old production DB quota.

The manual `Supabase Backend Release` workflow uses
`scripts/supabase-release.mjs`; select migration `20260924010000`, the affected
functions, and the `alerts` smoke test. Follow [backend deployment](backend-deployment.md)
to verify prerequisites and adopt existing migration history before applying SQL.
It must not replay the obsolete five-product migration as the final policy.
`billing-status` remains for managing existing subscriptions, not alert eligibility.

## Verification

`npm run release:native:check` covers the app and endpoint/unit tests. Run the
isolated DB check with `PGLITE_MODULE=/absolute/path/to/@electric-sql/pglite/dist/index.js
node scripts/test-watchlist-plan-db.mjs`. It verifies the legacy-to-free migration,
more than ten alerts, duplicate updates and service-only permissions.

`scripts/test-live-alert-plan.mjs` creates and deletes a disposable account; run only
as part of an authorized backend rollout. It does not send push notifications.

### Restore an existing subscription

Use a store sandbox purchase and two test PocketCart accounts. The intended
restore behavior keeps the purchase with the original PocketCart account.
Confirm the test project's RevenueCat transfer setting before starting. The SDK
identifies each account by its Supabase user ID. Configure the platform's public
SDK key in the test build and use a sandbox-enabled test backend for entitlement
verification.

1. Reinstall the app, sign in to the original PocketCart account, and open
   **Account → My account → Pocketcart Plus**. Select **Restore purchases**,
   then **Refresh status**. Check that an active purchase appears for that account.
2. Switch to the second account on the same device. Check that the first account's
   status clears. Restore again and compare the result with the project's transfer
   setting. Record which account holds the entitlement.
3. Return to the entitled account. Open **Manage subscription**, return to the
   app, and check the refreshed status. Product alerts stay available to both accounts.

See the [billing client](../src/services/billingClient.ts) for SDK identity and
the [billing hook](../src/hooks/useBilling.ts) for account changes and status refresh.
