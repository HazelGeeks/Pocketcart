import React from "react";
import useFreezerStorage from "../../hooks/useFreezerStorage";
import { useFamily } from "../../contexts/FamilyContext";
import { Text } from "react-native";
import { AppSheet } from "./AppSheet";
import type { ShoppingListItem } from "../../hooks/useShoppingList";
import { saveMyFreezerItem } from "../../services/myFreezer";
import { refreshFreezerReminders } from "../../services/freezerNotifications";
import { shoppingItemFreezerDraft } from "../../utils/shoppingFreezer";
import { st } from "../../screens/nativeAppStyles";
import { MyFreezerItemForm } from "./MyFreezerItemForm";

type Props = { item: ShoppingListItem; userId: string; onClose: () => void;
  onReserve: (item: ShoppingListItem) => Promise<string | null>;
  onStored: (productId: string, freezerId: string) => Promise<boolean>;
  onSaved: (warning: string | null) => void };
export function ShoppingFreezerSheet({ item, userId, onClose, onReserve, onStored, onSaved }: Props) {
  const family = useFamily();
  const storage = useFreezerStorage(userId);
  const [expectedFamilyId] = React.useState(family.family?.id ?? null);
  const [draft, setDraft] = React.useState(() => shoppingItemFreezerDraft(item));
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const submitting = React.useRef(false);
  const alive = React.useRef(true);
  React.useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const save = async () => {
    if (submitting.current || storage.loading) return;
    submitting.current = true; setSaving(true); setMessage(null);
    try {
      const creationId = await onReserve(item);
      if (!alive.current) return;
      if (!creationId) {
        setMessage("Couldn’t confirm this purchase. Close and check your Cart before trying again.");
        return;
      }
      const result = await saveMyFreezerItem({ userId, creationId, draft, expectedFamilyId });
      if (!alive.current) return;
      if (result.error || !result.data) { setMessage(result.error ?? "Food could not be saved. Please try again."); return; }
      const linked = await onStored(item.productId, result.data.id);
      const warning = await refreshFreezerReminders(userId);
      if (alive.current) onSaved([
        result.alreadyStored ? "This purchase was already saved. Its original details were kept." : null,
        linked ? null : "Couldn’t update the Cart status. Check My Freezer before retrying.",
        warning,
      ].filter(Boolean).join(" ") || null);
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
