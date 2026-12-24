const points = JSON.parse(document.getElementById("store-points").textContent);
const selected = points.find((point) => point.selected);
const selectedPoint = selected ?? points[0];
const hasSelectedPoint = Boolean(selected);
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const map = L.map("map", { scrollWheelZoom: false }).setView(
  [selectedPoint.latitude, selectedPoint.longitude],
  points.length > 1 ? 11 : 14,
);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);
const bounds = [];
const markerLayer = L.markerClusterGroup({
  showCoverageOnHover: false,
  maxClusterRadius: 36,
});
points.forEach((point) => {
  const markerSize = point.selected ? 54 : 46;
  const logoIcon = point.logoUrl
    ? L.divIcon({
        className:
          "store-logo-marker" +
          (point.selected ? " is-selected" : "") +
          (point.isSaveOnFoods ? " save-on-foods" : ""),
        html:
          '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:' +
          escapeHtml(point.logoBackground) +
          '"><img src="' +
          escapeHtml(point.logoUrl) +
          '" alt="" /></div>',
        iconSize: [markerSize, markerSize],
        iconAnchor: [markerSize / 2, markerSize / 2],
        popupAnchor: [0, -(markerSize / 2)],
      })
    : null;
  const marker = L.marker(
    [point.latitude, point.longitude],
    logoIcon
      ? { icon: logoIcon, zIndexOffset: point.selected ? 1000 : 0 }
      : { zIndexOffset: point.selected ? 1000 : 0 },
  );
  marker.bindPopup(
    "<strong>" +
      escapeHtml(point.name) +
      "</strong><br />" +
      escapeHtml(point.address) +
      "<br />" +
      point.latitude.toFixed(6) +
      ", " +
      point.longitude.toFixed(6) +
      "<br />" +
      escapeHtml(point.storeType) +
      " · " +
      (point.isActive ? "Active" : "Inactive"),
  );
  if (point.selected) marker.openPopup();
  markerLayer.addLayer(marker);
  bounds.push([point.latitude, point.longitude]);
});
map.addLayer(markerLayer);
if (hasSelectedPoint) {
  map.setView([selectedPoint.latitude, selectedPoint.longitude], 16);
} else if (bounds.length > 1) {
  map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
}
