# PocketCart Store Assets

This folder contains store-submission copy and static assets that should stay in
source control. Do not commit certificates, App Store Connect API keys, Google
Play service account files, keystores, or private reviewer credentials.

## Files

- `creative/en-US/`: minimal English Header and Search Results artwork, generation
  prompt, exact upload formats, and preview verification from October 19, 2026.
- `metadata/en-US.json`: listing copy, URLs, data-safety baseline, and review
  note draft.
- `google-play/feature-graphic.svg`: editable source for the Google Play
  feature graphic.
- `google-play/feature-graphic.jpg`: upload-ready 1024 x 500 feature graphic.
- `screenshots/README.md`: capture provenance and dated upload evidence; two iOS
  screenshots are committed under `screenshots/ios-6.9/`.
- `app-privacy.md`: privacy questionnaire evidence and disclosure rationale.
- `app-review/`: review response drafts, recording checklist and dated device QA
  or crash evidence. Draft placeholders are not ready for submission.
- `app-review/submission-2026-10-19.md`: build 25 resubmission, latest rejection
  analysis, validation limits, and observed Waiting for Review status.
  The [October 19 reply](app-review/response-2026-10-19-build-25.txt) preserves
  the text submitted for build 25 and saved in `metadata/en-US.json` as `reviewNotes`.

Listing fields belong in `metadata/en-US.json`. For a build with the public Feed
tab, use the [2026-11-30 App Review draft](app-review/response-draft.txt) and the
[recording checklist](app-review/recording-checklist-ko.md). Match the feature
descriptions, footage and completed placeholders to the selected binary before
copying the reply or Notes into App Store Connect.

## Validate

```bash
npm run release:store-assets:check
```

The validator checks metadata length limits and basic image dimensions. It does
not enforce screenshot completeness, review placeholder removal, or consistency
with the selected submission build. A passing check is not final submission
approval. See the [operations guide](../docs/operations-guide.md) for the current
review and remaining maintenance work.
The [2026-10-03 build 21 record](../docs/archive/2026-10-03-app-review-build-21.md)
contains the original camera permission and donation rejection, fixes and QA evidence.
