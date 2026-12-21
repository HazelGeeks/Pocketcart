import { GroceryPhoto } from "../components/marketing/ProductPreview";
import { marketingCopy } from "../components/marketing/marketingCopy";
import { useSiteI18n } from "../i18n/siteI18n";

export default function CtaSection() {
  const { locale } = useSiteI18n();
  const c = marketingCopy[locale];
  return (
    <section id="download" className="pc-marketing pc-download" aria-labelledby="pc-download-title">
      <div className="pc-container pc-download-grid">
        <div>
          <p className="pc-eyebrow">{c.ctaEyebrow}</p>
          <h2 id="pc-download-title">{c.ctaTitle}</h2>
          <p className="pc-download-description">{c.ctaBody}</p>
          <div className="pc-platforms">
            <a href="https://apps.apple.com/ca/app/pocketcart-grocery-savings/id6809854257">
              <img src={`/app-store-${locale}.svg`} height="48" alt={c.appStore} />
            </a>
            <span className="pc-play-status">
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2 1.8 12.2 12 2 22.2Z M3.2 1.2 16.1 8.5 13 11.2Z M13.8 12 17.1 9.1 21.4 11.5Q22.2 12 21.4 12.5L17.1 14.9Z M13 12.8 16.1 15.5 3.2 22.8Z" />
              </svg>
              <span>
                <small>{c.comingSoon}</small>
                Google Play
              </span>
            </span>
          </div>
        </div>
        <div className="pc-download-photo">
          <GroceryPhoto />
          <span>
            PocketCart<span aria-hidden="true">↗</span>
          </span>
        </div>
      </div>
    </section>
  );
}
