import React from "react";
import { Pressable, Text, View } from "react-native";
import type { WatchlistItem } from "../../services/watchlist";
import { listProducts, type MarketProduct } from "../../services/marketData";
import { productDisplayName } from "../../utils/productNames";
import { st } from "../../screens/nativeAppStyles";
import { AppSheet } from "./AppSheet";
import { CartProductThumbnail } from "./CartProductThumbnail";

export function AlertManager({ items, removingId, onRemove, onOpenProduct }: {
  items: WatchlistItem[]; removingId: string | null;
  onRemove: (id: string) => Promise<string | null>; onOpenProduct: (id: string, isCurrent?: () => boolean, storeId?: string | null) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [failure, setFailure] = React.useState<{ id: string; message: string } | null>(null);
  const remove = async (id: string) => {
    setFailure(null);
    const message = await onRemove(id);
    if (message) setFailure({ id, message });
  };
  const [products, setProducts] = React.useState<MarketProduct[]>([]);
  const key = items.map(item => item.product_id).filter(Boolean).sort().join("|");
  React.useEffect(() => {
    if (!open || !key) return;
    let active = true;
    void listProducts({ productIds: key.split("|"), onSaleOnly: false, includePriceSummaries: false })
      .then(({ data }) => { if (active) setProducts(data); }).catch(() => {});
    return () => { active = false; };
  }, [open, key]);
  if (items.length === 0 && !open) return null;
  return <>
    {items.length > 0 ? <Pressable accessibilityRole="button" onPress={() => { setFailure(null); setOpen(true); }} style={[st.shoppingAddButton, { alignSelf: "flex-start" }]}>
      <Text style={st.shoppingRefreshText}>Manage alerts</Text>
    </Pressable> : null}
    <AppSheet title="Product alerts" visible={open} busy={Boolean(removingId)} onClose={() => setOpen(false)}>
      <Text style={st.shoppingFootnote}>Product alerts are free. No subscription required.</Text>
      {!items.length ? <Text style={st.shoppingBodyText}>Enable alerts from a product's details.</Text> : null}
      {items.map(item => {
        const product = products.find(value => value.id === item.product_id);
        const name = product ? productDisplayName(product) : item.name;
        return <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#dce8df" }}>
          <CartProductThumbnail uri={product?.thumbnail_url} name={name} category={product?.category ?? undefined} />
          <View style={{ flex: 1, gap: 4 }}>
            <Pressable accessibilityRole="button" disabled={!item.product_id || Boolean(removingId)} onPress={() => {
              if (item.product_id) { setOpen(false); onOpenProduct(item.product_id, undefined, item.store_id); }
            }}>
              <Text style={st.shoppingProductName}>{name}</Text>
              <Text style={st.shoppingFootnote}>{item.store_id ? item.store : "All stores"}</Text>
            </Pressable>
            {failure?.id === item.id ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{failure.message}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove alert for ${name}`} disabled={Boolean(removingId)} onPress={() => void remove(item.id)} style={st.shoppingAddButton}>
            <Text style={st.shoppingRefreshText}>{removingId === item.id ? "Removing…" : failure?.id === item.id ? "Retry" : "Remove"}</Text>
          </Pressable>
        </View>;
      })}
    </AppSheet>
  </>;
}
