import type { SiteCopy } from "./siteCopyTypes";

export const enSiteCopy: SiteCopy = {
    nav: {
      features: "Features",
      howItWorks: "How It Works",
      faq: "FAQ",
      blog: "Blog",
      getApp: "Get the App",
      language: "Language",
      english: "English",
      french: "French",
    },
    faq: {
      eyebrow: "FAQ",
      title: "Answers to common questions",
      items: [
        {
          q: "Do I need an account before I can compare prices?",
          a: "No. Browse prices in the app without an account. Sign in to save a watchlist and sync your shopping list.",
        },
        {
          q: "How often are prices refreshed?",
          a: "Prices follow the sale periods we collect from supported stores. Coverage varies, and updates are not real-time. Check the sale dates before you shop.",
        },
        {
          q: "Can I use PocketCart on both mobile and web?",
          a: "The shopping experience is built for iOS and Android. This website introduces the app and provides support; web price comparison is not currently available.",
        },
      ],
    },
    footer: {
      tagline: "Smart shopping habits, simplified.",
      copyright: "© 2026 PocketCart. All rights reserved.",
      groups: [
        {
          title: "Product",
          links: [
            { id: "features", label: "Features" },
            { id: "pricing", label: "Pricing" },
            { id: "faq", label: "FAQ" },
            { id: "roadmap", label: "Roadmap" },
          ],
        },
        {
          title: "Company",
          links: [
            { id: "about", label: "About" },
            { id: "blog", label: "Blog" },
          ],
        },
        {
          title: "Legal",
          links: [
            { id: "privacy", label: "Privacy" },
            { id: "terms", label: "Terms" },
            { id: "support", label: "Support" },
            { id: "delete-account", label: "Account deletion" },
          ],
        },
      ],
    },
    blog: {
      back: "Back to Home",
      backToBlog: "Back to Blog",
      readArticle: "Read article",
      featuredLabel: "Featured post",
      latestLabel: "Latest articles",
      relatedPosts: "Related posts",
      minutesRead: "min read",
    },
    legal: {
      backToHome: "Back to Home",
      englishOnly: "This legal page is currently available in English only.",
      privacyTitle: "Privacy Policy",
      termsTitle: "Terms of Service",
      lastUpdated: "Last updated",
    },
    mvp: {
      backToHome: "Back to Home",
      deletePage: {
        title: "Account Deletion",
        intro:
          "This page is the external deletion resource required " +
          "for Google Play account-based apps.",
        inAppTitle: "Delete inside the app",
        inAppBody:
          "Open Account > Account actions > Delete Account in the iOS or Android app.",
        webTitle: "Delete through web request",
        webBody:
          "If you cannot access the app, submit the deletion request form below " +
          "using your PocketCart account email address.",
        urlLabel: "Deletion URL",
        retainedTitle: "Data retained after deletion",
        retainedBody:
          "Account-linked profile, watchlist, and preference data are deleted " +
          "unless retention is required for security, fraud prevention, or law.",
        supportTitle: "Support",
        supportBody:
          "If deletion fails, use the deletion request form above and describe the issue " +
          "in Optional details. The support page provides account guidance.",
      },
    },
};
