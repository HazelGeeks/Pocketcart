import React from "react";
import { Pressable, Text, View } from "react-native";
import type { ShoppingListItem } from "../../hooks/useShoppingList";
import { st } from "../../screens/nativeAppStyles";
import { CART_PRODUCT_LIMIT } from "../../utils/shoppingListState";
import { AppSheet } from "./AppSheet";

type Props = {
  familyName: string;
  personalItems: ShoppingListItem[];
  sharedItems: ShoppingListItem[];
  onImport: (selected: string[]) => Promise<boolean>;
};

export function PersonalCartImport({ familyName, personalItems, sharedItems, onImport }: Props) {
  const [open, setOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [message, setMessage] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const busy = React.useRef(false);
  const existing = new Set(sharedItems.map(item => item.productId));
  const ids = personalItems.map(item => item.productId).filter(id => selected.includes(id) && !existing.has(id));
  const full = sharedItems.length + ids.length > CART_PRODUCT_LIMIT;
  const submit = async () => {
    if (!ids.length || full || busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      if (await onImport(ids)) {
        setOpen(false);
        setMessage("Selected items are in your family Cart.");
      } else setMessage("Couldn’t share these items. Check your family Cart and try again.");
    } finally {
      setSaving(false);
      busy.current = false;
    }
  };
  return (
    <View>
      <Pressable accessibilityRole="button" style={st.shoppingAddButton}
        onPress={() => { setMessage(""); setSelected([]); setOpen(true); }}>
        <Text style={st.shoppingRefreshText}>Review personal Cart ({personalItems.length})</Text>
      </Pressable>
      {!open && message ? <Text accessibilityLiveRegion="polite" style={st.shoppingFootnote}>{message}</Text> : null}
      <AppSheet title="Personal Cart" visible={open} busy={saving} onClose={() => { setOpen(false); setMessage(""); }}>
        <Text style={st.shoppingBodyText}>Choose items to copy to {familyName}. Everyone in your family can see and edit shared items. Your personal Cart stays private.</Text>
        {personalItems.map(item => {
          const id = item.productId;
          const shared = existing.has(id);
          const checked = ids.includes(id);
          return (
            <Pressable key={id} accessibilityRole="checkbox" disabled={saving || shared}
              accessibilityState={{ checked, disabled: saving || shared }} style={st.shoppingSearchResult}
              onPress={() => setSelected(current => checked ? current.filter(value => value !== id) : [...current, id])}>
              <View style={st.shoppingItemCopy}>
                <Text style={st.shoppingProductName}>{item.name} ×{item.quantity}</Text>
                <Text style={st.shoppingFootnote}>{shared ? "Already in family Cart" : item.completed ? "Purchased" : "To buy"}</Text>
              </View>
              {!shared ? <Text style={st.shoppingRefreshText}>{checked ? "✓ Selected" : "Select"}</Text> : null}
            </Pressable>
          );
        })}
        {full || message ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>
          {full ? "This would exceed 10 products. Select fewer items or make room in your family Cart." : message}
        </Text> : null}
        <Pressable accessibilityRole="button" disabled={!ids.length || saving || full}
          style={[st.shoppingEmptyAction, (!ids.length || saving || full) && st.shoppingControlDisabled]}
          onPress={() => void submit()}>
          <Text style={st.shoppingEmptyActionText}>{saving ? "Sharing…" : `Share selected (${ids.length})`}</Text>
        </Pressable>
      </AppSheet>
    </View>
  );
}
