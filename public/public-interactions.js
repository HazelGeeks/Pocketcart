// Preserve old hash bookmarks while public pages now use ordinary document URLs.
const legacyRoute = window.location.hash.match(
  /^#\/(blog|privacy|terms|support|admin|delete-account)$/,
);
if (legacyRoute) window.location.replace(`/${legacyRoute[1]}${window.location.search}`);
try {
  window.localStorage.setItem("pocketcart_locale", document.documentElement.lang);
} catch {
  /* Language URLs work without storage. */
}

// Re-arm the examples only after they leave the viewport.
if (
  document.querySelector(".pc-hero") &&
  "IntersectionObserver" in window &&
  window.matchMedia("(prefers-reduced-motion: no-preference)").matches
) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle("pc-in-view", entry.isIntersecting);
    }
  });
  for (const example of document.querySelectorAll(
    ".pc-comparison, .pc-list-preview, .pc-notification, .pc-steps article, .pc-download-photo",
  )) {
    observer.observe(example);
  }
}

// Track the stationary scene, not the moving card inside it.
const scene = document.querySelector(".pc-preview-scene");
if (scene) {
  const canTilt = window.matchMedia(
    "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
  );
  let frame = 0;
  const resetTilt = () => {
    cancelAnimationFrame(frame);
    scene.style.removeProperty("--pc-x");
    scene.style.removeProperty("--pc-y");
  };
  scene.addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
    if (!canTilt.matches || pointerType === "touch") return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const rect = scene.getBoundingClientRect();
      scene.style.setProperty("--pc-x", (clientX - rect.left) / rect.width - 0.5);
      scene.style.setProperty("--pc-y", (clientY - rect.top) / rect.height - 0.5);
    });
  });
  scene.addEventListener("pointerleave", resetTilt);
  scene.addEventListener("pointercancel", resetTilt);
  canTilt.addEventListener("change", resetTilt);
}

// A small enhancement for the illustrative cart; navigation and FAQ work without JS.
document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  event.target.closest(".pc-public-menu a")?.closest("details")?.removeAttribute("open");
  const button = event.target.closest(".pc-preview-add");
  if (!button) return;
  const added = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(added));
  button.setAttribute(
    "aria-label",
    button.getAttribute(added ? "data-remove-label" : "data-add-label"),
  );
  const icon = button.querySelector("span");
  icon.textContent = added ? "✓" : "+";
  button.replaceChildren(icon, button.getAttribute(added ? "data-added-text" : "data-add-text"));
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const menu = document.querySelector(".pc-public-menu[open]");
  if (!menu) return;
  menu.removeAttribute("open");
  menu.querySelector("summary")?.focus();
});

const analyticsId = document.querySelector("script[data-ga-id]")?.getAttribute("data-ga-id");
if (analyticsId && /^G-[A-Z0-9]+$/.test(analyticsId) && !/X{4,}/.test(analyticsId)) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = (...args) => window.dataLayer.push(args);
  window.gtag("js", new Date());
  window.gtag("config", analyticsId, { send_page_view: false });
  window.gtag("event", "page_view", {
    page_title: document.title,
    page_location: window.location.href,
    page_path: window.location.pathname + window.location.search,
    language: document.documentElement.lang,
  });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${analyticsId}`;
  document.head.appendChild(script);
}
