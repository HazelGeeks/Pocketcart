import type { Locale } from "./types";

type FaqItem = {
  q: string;
  a: string;
};

type FooterLink = {
  id: string;
  label: string;
};

type FooterGroup = {
  title: string;
  links: FooterLink[];
};

export type SiteCopy = {
  nav: {
    features: string;
    howItWorks: string;
    faq: string;
    blog: string;
    getApp: string;
    language: string;
    english: string;
    french: string;
  };
  faq: {
    eyebrow: string;
    title: string;
    items: FaqItem[];
  };
  footer: {
    tagline: string;
    copyright: string;
    groups: FooterGroup[];
  };
  blog: {
    back: string;
    backToBlog: string;
    readArticle: string;
    featuredLabel: string;
    latestLabel: string;
    relatedPosts: string;
    minutesRead: string;
  };
  legal: {
    backToHome: string;
    englishOnly: string;
    privacyTitle: string;
    termsTitle: string;
    lastUpdated: string;
  };
  mvp: {
    backToHome: string;
    deletePage: {
      title: string;
      intro: string;
      inAppTitle: string;
      inAppBody: string;
      webTitle: string;
      webBody: string;
      urlLabel: string;
      retainedTitle: string;
      retainedBody: string;
      supportTitle: string;
      supportBody: string;
    };
  };
};

export type SiteCopyMap = Record<Locale, SiteCopy>;
