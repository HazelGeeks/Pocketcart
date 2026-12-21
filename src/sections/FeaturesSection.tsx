import { AppIcon } from "../components/icons/AppIcon";
import { marketingCopy } from "../components/marketing/marketingCopy";
import { useSiteI18n } from "../i18n/siteI18n";

export default function FeaturesSection() {
  const { locale } = useSiteI18n();
  const c = marketingCopy[locale];
  const prices = [199, 249, 279];
  const lowest = Math.min(...prices);
  const money = (cents: number) => {
    const amount = (cents / 100).toFixed(2);
    return locale === "fr" ? `${amount.replace(".", ",")} $` : `$${amount}`;
  };
  return (
    <section id="features" className="pc-marketing pc-features" aria-labelledby="pc-features-title">
      <div className="pc-container">
        <div className="pc-section-heading">
          <div>
            <p className="pc-eyebrow">{c.featureEyebrow}</p>
            <h2 id="pc-features-title">{c.featureTitle}</h2>
          </div>
          <p>{c.featureIntro}</p>
        </div>
        <div className="pc-feature-grid">
          <article className="pc-compare-card">
            <span className="pc-feature-icon">
              <AppIcon name="map" size={23} color="#cdee93" />
            </span>
            <h3>{c.compare}</h3>
            <p>{c.compareBody}</p>
            <div className="pc-comparison">
              <div className="pc-comparison-heading">
                <span>{c.compareLabel}</span>
                <strong>
                  {c.product} · {c.unit}
                </strong>
              </div>
              {c.stores.map((store, i) => (
                <label className={`pc-store-row ${prices[i] === lowest ? "pc-store-best" : ""}`} key={store}>
                  <input type="radio" name="preview-store" value={store} defaultChecked={prices[i] === lowest} />
                  <span className="pc-store-letter" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                  <span>{store}</span>
                  <small>{prices[i] === lowest ? c.best : `+${money(prices[i] - lowest)}`}</small>
                  <strong>{money(prices[i])}</strong>
                </label>
              ))}
            </div>
            <small className="pc-example-note">{c.example}</small>
          </article>
          <article className="pc-list-card">
            <span className="pc-feature-icon">
              <AppIcon name="list" size={23} color="#28533a" />
            </span>
            <h3>{c.listTitle}</h3>
            <p>{c.listBody}</p>
            <div className="pc-list-preview">
              <strong>{c.list}</strong>
              {c.listItems.map((item, i) => (
                <label key={item}>
                  <input type="checkbox" className="pc-check" defaultChecked={i === 0} />
                  <span>{item}</span>
                  <small>× 1</small>
                </label>
              ))}
              <span className="pc-list-caption" aria-live="polite">
                <span>{c.listHint}</span>
                <strong>{c.listComplete}</strong>
              </span>
            </div>
          </article>
          <article className="pc-alert-card">
            <div>
              <span className="pc-eyebrow">{c.alert}</span>
              <h3>{c.alertTitle}</h3>
              <p>{c.alertDescription}</p>
            </div>
            <div className="pc-notification">
              <span className="pc-feature-icon">
                <AppIcon name="bell" size={22} color="#28533a" />
              </span>
              <div>
                <strong>PocketCart</strong>
                <span>{c.alertSample}</span>
              </div>
              <span aria-hidden="true">↗</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
