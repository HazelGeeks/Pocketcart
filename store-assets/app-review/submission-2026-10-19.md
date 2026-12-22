# App Store resubmission — October 19, 2026

Observed directly in the authenticated App Store Connect UI, America/Vancouver.

## Review and submission

- Incoming status: iOS 1.0 Rejected, selected build 1.0.0 (21).
- Latest Apple message: October 8, Guideline 2.1(b), five business-model questions
  about paid subscriptions, purchase locations, prior purchases, non-IAP unlocks,
  and physical/digital bundles. This was an information request, not a new crash report.
- Existing October 8 owner reply stated no paid subscriptions in this release.
- Current Subscriptions page showed no subscription groups/products; In-App
  Purchases page showed no products. Source confirms the plan screen retains
  Restore/Manage/status controls without a purchase button.
- Latest TestFlight build: 1.0.0 (25), Ready to Submit, internal Group assigned,
  1 install and 4 sessions; crash column displayed a dash (not proof of no crashes).
- Selected build 25, Apple ID `a81a2ea7-4c3c-458e-8b2d-aa12837ba323`.
- Notes were replaced with `response-draft.txt` (3,473 characters excluding the
  trailing newline). Exact field text was compared before saving. The same text
  was entered into Reply to App Review; posting increased Messages from 5 to 6.
- Update Review and Resubmit to App Review completed at 4:08 PM PDT.
- Submission ID: `08c97faa-95f5-4f33-918f-baef4061053f`.
- Final observed submission and app-version item status: **Waiting for Review**.
- Manual release remains selected. Submission does not mean approval or release.

## Creative assets

English (U.S.) Header and Search Results each showed 1 of 1 asset. Both rendered
correctly in Device Preview, with the short phrase “Grocery shopping, simplified.”
See `../creative/en-US/README.md` for generation prompt and formats. The two
existing app screenshots were not refreshed; their older capture provenance is
recorded in `../screenshots/README.md`.

## Validation and limits

- `npm run verify`: typecheck, lint, 529 tests and web export passed.
- `npm run release:native:config-check`: passed, iOS build 25 synchronized.
- `npm run release:store-assets:live-check`: all five public URLs returned 200.
  Initial sandbox network failures were resolved by rerunning with network access.
- Store metadata validation after Notes synchronization: passed, 3473/4000 chars.
- Existing screenshot-capture warning remains; this task did not run a fresh
  physical-device camera, push, account-deletion or login test.
- No new native binary, backend deployment, or web deployment was needed or made.
- Existing build source/deployment provenance is recorded in
  `../../docs/archive/2026-10-09-cost-controls-build25-release.md`.

[Submission in App Store Connect](https://appstoreconnect.apple.com/apps/6809854257/distribution/reviewsubmissions/details/08c97faa-95f5-4f33-918f-baef4061053f)
