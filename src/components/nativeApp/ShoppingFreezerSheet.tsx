import React from "react";
import useFreezerStorage from "../../hooks/useFreezerStorage";
import { useFamily } from "../../contexts/FamilyContext";
import { randomUUID } from "expo-crypto";
import { Text } from "react-native";
import { AppSheet } from "./AppSheet";
import type { ShoppingListItem } from "../../hooks/useShoppingList";
import { saveMyFreezerItem } from "../../services/myFreezer";
import { refreshFreezerReminders } from "../../services/freezerNotifications";
import { shoppingItemFreezerDraft } from "../../utils/shoppingFreezer";
import { st } from "../../screens/nativeAppStyles";
import { MyFreezerItemForm } from "./MyFreezerItemForm";

type Props = { item: ShoppingListItem; userId: string; onClose: () => void;
  onSaved: (productId: string, freezerId: string, warning: string | null) => void };
export function ShoppingFreezerSheet({ item, userId, onClose, onSaved }: Props) {
  const family = useFamily();
  const storage = useFreezerStorage(userId);
  const [expectedFamilyId] = React.useState(family.family?.id ?? null);
  const [draft, setDraft] = React.useState(() => shoppingItemFreezerDraft(item));
  const [creationId] = React.useState(() => randomUUID());
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const submitting = React.useRef(false);
  const alive = React.useRef(true);
  React.useEffect(() => () => { alive.current = false; }, []);
  const save = async () => {
    if (submitting.current || storage.loading) return;
    submitting.current = true; setSaving(true); setMessage(null);
    try {
      const result = await saveMyFreezerItem({ userId, creationId, draft, expectedFamilyId });
      if (!alive.current) return;
      if (result.error || !result.data) { setMessage(result.error ?? "Food could not be saved. Please try again."); return; }
      const warning = await refreshFreezerReminders(userId);
      if (alive.current) onSaved(item.productId, result.data.id, warning);
    } catch { if (alive.current) setMessage("Food could not be saved. Please try again."); }
    finally { submitting.current = false; if (alive.current) setSaving(false); }
  };
  return (
    <AppSheet title="Add to My Freezer" visible busy={saving} revealFooter={Boolean(message)} onClose={() => { if (!submitting.current) onClose(); }}>
      <Text style={st.shoppingFootnote}>Check storage and best-before date. Your purchased item stays in Cart.</Text>
      {storage.error ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{storage.error}</Text> : null}
      {storage.loading ? <Text style={st.shoppingFootnote}>Loading storage locations…</Text> : null}
      <MyFreezerItemForm storageUnits={storage.units} draft={draft} editing={false} saving={saving || storage.loading}
        message={message} onChange={value => { setMessage(null); setDraft(value); }} onSubmit={() => void save()} />
    </AppSheet>
  );
}
