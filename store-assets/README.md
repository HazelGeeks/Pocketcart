# PocketCart Store Assets

## iOS 1.0.3 (29) · English (U.S.)

- Use [App Review Notes](app-review/response-draft.txt) for the review team.
  The text matches `reviewNotes` in [the English listing](metadata/en-US.json).
  Use `whatsNew` for the public What's New field.
- Upload the [three iPhone screenshots](screenshots/README.md) in filename order.
  They show the same product in the catalog, on its detail page and in Cart.
- For the build 29 advertising question, use the [reply to App Review](app-review/response-2026-12-23-build-29.txt)
  with the updated Notes. The owner confirmed no paid promotions or affiliate
  commissions. Keep Advertising set to No for this build. Recheck the answer
  before introducing paid placements.
- Select build 29 in App Store Connect. Check that the dedicated review account
  works and enter credentials only in the sign-in fields under App Review
  Information. Verify the notification history before relying on existing
  examples. A new alert may take time to arrive.
- Use the [recording checklist](app-review/recording-checklist-ko.md) if Apple
  asks for a demonstration. Record upload and submission status separately.

Keep reviewer credentials, certificates, API keys, Google Play service account
files and keystores out of source control.

## Reference material

- [Creative assets](creative/en-US/README.md) document the English Header and
  Search Results artwork and its October 19, 2026 preview.
- [Privacy disclosures](app-privacy.md) record the questionnaire evidence.
- `google-play/feature-graphic.svg` is the editable source for the 1024 × 500
  `google-play/feature-graphic.jpg`.
- The [October 19 reply](app-review/response-2026-10-19-build-25.txt) and
  [submission record](app-review/submission-2026-10-19.md) document build 25.
  The [October 3 record](../docs/archive/2026-10-03-app-review-build-21.md)
  covers the earlier camera permission and donation review.

## Validation

Run `npm run release:store-assets:check` to check listing lengths, review note
consistency and byte limit, image dimensions and iPhone screenshot count.
Run `npm run release:store-assets:live-check` to also check public URLs.
Verify the selected binary, visual content, account access and upload status
in App Store Connect before submission. See the
[operations guide](../docs/operations-guide.md) for release procedures.
