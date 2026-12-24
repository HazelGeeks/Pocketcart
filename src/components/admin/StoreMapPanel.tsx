import type { AdminStyles } from "../../screens/adminScreenStyles";
import React from "react";
import {
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import type { AdminStore } from "../../services/adminBackoffice";
import {
  getStoreBrandLogoKey,
  getStoreLogoBackground,
  type StoreBrandLogoKey,
} from "../../utils/storeBrandLogo";

type StoreLogoAsset = number | string | { uri?: string };

const WEB_STORE_MAP_IFRAME_STYLE: React.CSSProperties = {
  width: "100%",
  height: "100%",
  minHeight: 280,
  border: 0,
  display: "block",
};

const STORE_LOGO_ASSETS: Record<StoreBrandLogoKey, StoreLogoAsset> = {
  hMart: require("../../../assets/store-logos/h-mart.png"),
  hannamMart: require("../../../assets/store-logos/hannam-mart.png"),
  priceSmart: require("../../../assets/store-logos/pricesmart-foods.png"),
  marketRibbon: require("../../../assets/store-logos/market-ribbon.png"),
  tAndT: require("../../../assets/store-logos/t-and-t.png"),
  saveOnFoods: require("../../../assets/store-logos/save-on-foods.png"),
  walmart: require("../../../assets/store-logos/walmart.png"),
  safeway: require("../../../assets/store-logos/safeway.png"),
  realCanadianSuperstore: require("../../../assets/store-logos/real-canadian-superstore.png"),
};

function getStoreLogoUrl(store: AdminStore): string | null {
  const logoKey = getStoreBrandLogoKey(store);
  if (!logoKey) return null;
  const asset = STORE_LOGO_ASSETS[logoKey];
  if (typeof asset === "string") return asset;
  if (typeof asset === "object" && typeof asset.uri === "string") {
    return asset.uri;
  }
  return null;
}

function safeScriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function storeLeafletMapSrcDoc(
  stores: AdminStore[],
  selectedStore: AdminStore | null,
): string {
  const points = stores
    .map((store) => ({
      id: store.id,
      name: store.brand ? `${store.brand} - ${store.name}` : store.name,
      address: store.address || store.area,
      storeType: store.store_type,
      isActive: store.is_active,
      logoUrl: getStoreLogoUrl(store),
      isSaveOnFoods: getStoreBrandLogoKey(store) === "saveOnFoods",
      logoBackground: getStoreLogoBackground(store) ?? "#FFFFFF",
      latitude: Number(store.latitude),
      longitude: Number(store.longitude),
      selected: selectedStore?.id === store.id,
    }))
    .filter((store) => Number.isFinite(store.latitude) && Number.isFinite(store.longitude))
    .slice(0, 200);

  if (points.length === 0) return "";

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="/admin-assets/leaflet.css" />
  <link rel="stylesheet" href="/admin-assets/MarkerCluster.css" />
  <link rel="stylesheet" href="/admin-assets/MarkerCluster.Default.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .leaflet-popup-content { margin: 8px 10px; color: #2f3748; font-size: 12px; }
    .store-logo-marker {
      box-sizing: border-box;
      overflow: hidden;
      border: 3px solid #fff;
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.28);
    }
    .store-logo-marker.is-selected {
      border-color: #0b7d5a;
      box-shadow: 0 3px 10px rgba(11, 125, 90, 0.38);
    }
    .store-logo-marker img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .store-logo-marker.save-on-foods img { width: 80%; height: 80%; margin: 10%; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="/admin-assets/leaflet.js"></script>
  <script src="/admin-assets/leaflet.markercluster.js"></script>
  <script type="application/json" id="store-points">${safeScriptJson(points)}</script>
  <script src="/admin-store-map.js"></script>
</body>
</html>`;
}

type StoreMapPanelProps = {
  stores: AdminStore[];
  selectedStore: AdminStore | null;
  styles: AdminStyles;
  onOpenMap: (store: AdminStore) => void;
};

export default function StoreMapPanel({
  stores,
  selectedStore,
  styles: st,
  onOpenMap,
}: StoreMapPanelProps) {
  const srcDoc = React.useMemo(
    () => storeLeafletMapSrcDoc(stores, selectedStore),
    [stores, selectedStore],
  );

  return (
    <View style={st.storeMapPanel}>
      <View style={st.storeMapHeader}>
        <View style={st.listMain}>
          <Text style={st.fieldLabel}>Store Map</Text>
          <Text style={st.dataMuted}>
            {selectedStore
              ? `${selectedStore.brand ? `${selectedStore.brand} - ` : ""}${selectedStore.name}${selectedStore.address || selectedStore.area ? ` | ${selectedStore.address || selectedStore.area}` : ""}`
              : "No store selected"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => selectedStore && onOpenMap(selectedStore)}
          style={[st.btn, st.btnGhost, !selectedStore && st.btnDisabled]}
          disabled={!selectedStore}
        >
          <Text style={st.btnGhostText}>Open Map</Text>
        </Pressable>
      </View>
      {srcDoc && Platform.OS === "web" ? (
        <iframe
          title="Store map"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          style={WEB_STORE_MAP_IFRAME_STYLE}
          loading="lazy"
        />
      ) : (
        <View style={st.storeMapEmpty}>
          <Text style={st.dataMuted}>No valid coordinates to display.</Text>
        </View>
      )}
    </View>
  );
}
