# Store screenshots

Use real device or simulator captures from a release build. Keep the UI and
data as captured. Exclude personal information, mockups and overlays.

## iPhone 1.0.3 (29) · English (U.S.) · December 22, 2026

These three unedited portrait JPEGs are prepared for the 6.9-inch iPhone
display set. Each is 1320 × 2868 pixels with no alpha channel. Upload in order.

1. [Discover](ios-6.9/01-discover.jpg) shows grocery prices and recent changes
   in the live catalog, sorted by Biggest drop.
2. [Product details](ios-6.9/02-price-details.jpg) shows Peeled Garlic (5 lb),
   the current price, the alert action and price history.
3. [Cart](ios-6.9/03-cart.jpg) shows the same garlic alongside three more
   items and the estimated total.

The app was built locally in Release configuration using the application
source at `5e036fc` and captured on an iPhone 17 Pro Max simulator running iOS
26.5. The simulator used arm64, `ONLY_ACTIVE_ARCH=YES` and an iOS 15.1
deployment target for Pods. These overrides applied only to the local build.
The guest session used the live catalog with location and notifications
skipped. The simulator status bar was set to 9:41 before capture with
`simctl status_bar`. Each file came directly from
`simctl io screenshot --type=jpeg`.

These files are prepared locally. Record App Store Connect upload status after
checking the English (U.S.) screenshot set.

## Previous submission

On September 25, 2026, two iPhone screenshots from version 1.0.0 (17), source
`a2d6621`, reached `COMPLETE` in App Store Connect. The original Discover and
Product Details files are available in Git at `e5c5e1c` under the same paths.

## Other platforms

This submission targets iPhone. Refresh Android screenshots from a signed
release or internal testing install before a Google Play submission.
