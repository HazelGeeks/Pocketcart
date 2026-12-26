import React from "react";
import { Pressable, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useShoppingProductSearch } from "../../hooks/useShoppingProductSearch";
import { st } from "../../screens/nativeAppStyles";
import type { MarketProduct } from "../../services/marketData";
import { marketingPalette as C } from "../../shared/design/palette";
import { productDisplayName } from "../../utils/productNames";
import { AppIcon } from "../icons/AppIcon";

type Props = {
  disabled: boolean;
  shared: boolean;
  signedIn: boolean;
  onAddProduct: (product: MarketProduct) => Promise<boolean>;
  onAddCustom: (name: string) => Promise<boolean>;
};

export function ShoppingListComposer({ disabled, shared, signedIn, onAddProduct, onAddCustom }: Props) {
  const { fontScale } = useWindowDimensions();
  const [query, setQuery] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const { products, loading, error } = useShoppingProductSearch(disabled ? "" : query);
  const [saving, setSaving] = React.useState(false);
  const submitting = React.useRef(false);
  const add = async (product?: MarketProduct) => {
    if (disabled || submitting.current || !query.trim()) return;
    submitting.current = true;
    setSaving(true);
    setNotice("");
    try {
      const saved = await (product ? onAddProduct(product) : onAddCustom(query.trim()));
      if (saved) {
        setQuery("");
        setNotice(`Added ${product ? productDisplayName(product) : query.trim()}`);
      }
    } catch {
      setNotice("Couldn’t add this item. Please retry.");
    } finally {
      setSaving(false);
      submitting.current = false;
    }
  };
  return (
    <View style={st.shoppingComposer}>
      <View style={st.shoppingSearchBox}>
        <AppIcon name="search" color={C.textSoft} size={20} />
        <TextInput accessibilityLabel="Search products or add a custom item" placeholder="Add an item…"
          placeholderTextColor={C.textMuted} value={query} editable={!disabled && !saving} maxLength={120}
          onChangeText={(text) => { setQuery(text); setNotice(""); }} style={st.shoppingSearchInput}
          returnKeyType="search" autoCorrect={false} />
        {query ? <Pressable accessibilityRole="button" accessibilityLabel="Clear item search"
          disabled={saving} onPress={() => setQuery("")} style={st.shoppingRemoveBtn}>
          <AppIcon name="close" color={C.textSoft} size={18} />
        </Pressable> : null}
      </View>
      {query.trim() && !disabled ? (
        <View key={fontScale} style={st.shoppingSearchResults}>
          {loading ? <Text style={st.shoppingBodyText}>Searching products…</Text> : null}
          {error ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{error}</Text> : null}
          {!loading && !error && query.trim().length >= 2 && products.length === 0 ?
            <Text style={st.shoppingBodyText}>No matching products</Text> : null}
          {products.map((product) => (
            <Pressable key={product.id} accessibilityRole="button"
              accessibilityLabel={`Add ${productDisplayName(product)} to shopping list`}
              disabled={saving} onPress={() => void add(product)} style={st.shoppingSearchResult}>
              <View style={st.shoppingItemCopy}>
                <Text style={st.shoppingProductName}>{productDisplayName(product)}</Text>
                <Text style={st.shoppingBodyText}>{[product.unit, product.category].filter(Boolean).join(" · ")}</Text>
              </View>
              <AppIcon name="add" color={C.primaryDeep} size={20} />
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => void add()} style={st.shoppingSearchResult}>
            <View style={st.shoppingItemCopy}>
              <Text style={st.shoppingRefreshText}>Add “{query.trim()}”</Text>
              <Text style={st.shoppingFootnote}>No tracked price · {shared ? "shared with your family" : signedIn ? "personal Cart on this device" : "saved on this device"}</Text>
            </View>
            <AppIcon name="add" color={C.primaryDeep} size={20} />
          </Pressable>
        </View>
      ) : null}
      {notice ? <Text key={fontScale} accessibilityLiveRegion="polite" style={st.shoppingRefreshText}>{notice}</Text> : null}
    </View>
  );
}
