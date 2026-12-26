import useScopedState from "../../hooks/useScopedState";
import { useFamily } from "../../contexts/FamilyContext";
import { ShoppingFreezerSheet } from "./ShoppingFreezerSheet";
import { Alert, Pressable, Text, useWindowDimensions, View } from "react-native";
import type { ShoppingListItem } from "../../hooks/useShoppingList";
import { PersonalCartImport } from "./PersonalCartImport";
import { CartSummary } from "./CartSummary";
import { st } from "../../screens/nativeAppStyles";
import type { MarketProduct } from "../../services/marketData";
import type { ShoppingRecommendation } from "../../utils/shoppingOptimizer";
import { ShoppingListComposer } from "./ShoppingListComposer";
import { ShoppingListGroups } from "./ShoppingListGroups";

type ShoppingListPanelProps = {
  horizontalPad: number;
  familyName: string | null;
  userId: string | null;
  onSignIn: () => void;
  onStored: (productId: string, freezerId: string) => Promise<boolean>;
  onReservePurchase: (item: ShoppingListItem) => Promise<string | null>;
  readOnly: boolean;
  onRetry: () => void;
  personalItems: ShoppingListItem[];
  onImportPersonal: (ids: string[]) => Promise<boolean>;
  items: ShoppingListItem[];
  loading: boolean;
  listLoading: boolean;
  message: string | null;
  recommendation: ShoppingRecommendation;
  onAddProduct: (product: MarketProduct) => Promise<boolean>;
  onAddCustom: (name: string) => Promise<boolean>;
  onToggleCompleted: (id: string) => void;
  onBrowseDeals: () => void;
  onChangeQuantity: (productId: string, delta: number) => void;
  onClear: () => void;
  onRemove: (productId: string) => void;
};

export function ShoppingListPanel(props: ShoppingListPanelProps) {
  const family = useFamily();
  const scope = JSON.stringify([props.userId, family.family?.id]);
  const { items, listLoading, loading, recommendation } = props;
  const { width, fontScale } = useWindowDimensions();
  // Reserve the thumbnail and two gaps, then room for both the product name and price.
  const stacked = width - 2 * props.horizontalPad < 56 + 2 * 8 + 210 * fontScale;
  const [transferItem, setTransferItem] = useScopedState<ShoppingListItem | null>(scope, null);
  const [transferMessage, setTransferMessage] = useScopedState<string | null>(scope, null);

  const addToFreezer = (item: ShoppingListItem) => {
    if (!props.userId) {
      Alert.alert("Sign in to use My Freezer", "Your items will stay in your personal Cart. If you have a family Cart, choose which items to share.", [
        { text: "Cancel", style: "cancel" }, { text: "Sign in", onPress: props.onSignIn },
      ]);
      return;
    }
    setTransferMessage(null); setTransferItem(item);
  };
  const pending = items.filter((item) => !item.completed);
  const plan = loading ? null : recommendation.recommended;
  const confirmClear = () => Alert.alert(
    "Clear Cart?",
    `Remove all ${items.length} products from your Cart?`,
    [{ text: "Cancel", style: "cancel" }, { text: "Clear", style: "destructive", onPress: props.onClear }],
  );

  return (
    <View style={st.shoppingPage}>
      {transferItem && props.userId && !props.readOnly ? <ShoppingFreezerSheet key={`${props.userId}:${transferItem.productId}`} item={transferItem} userId={props.userId}
        onReserve={props.onReservePurchase} onStored={props.onStored}
        onClose={() => setTransferItem(null)} onSaved={warning => {
          setTransferItem(null);
          setTransferMessage(warning ? `Saved to My Freezer. ${warning}` : "Added to My Freezer.");
        }} /> : null}
      {transferMessage ? <Text accessibilityLiveRegion="polite" style={st.shoppingRefreshText}>{transferMessage}</Text> : null}
      {/* iOS can retain the old label bounds when Dynamic Type changes on this screen. */}
      <CartSummary key={`summary-${fontScale}`} stacked={stacked} itemCount={items.length} familyName={props.familyName} pendingCount={pending.length} total={plan?.total ?? null}
        unpricedCount={recommendation.unpricedProductIds.length} loading={loading} listLoading={listLoading} />
      {props.message ? <Text accessibilityRole="alert" style={st.shoppingWarningText}>{props.message}</Text> : null}
      {props.message && props.message !== "Saving to your family Cart…" && props.message !== "Loading your Cart…" ?
        <Pressable accessibilityRole="button" onPress={props.onRetry} style={st.shoppingAddButton}>
          <Text style={st.shoppingRefreshText}>Retry</Text>
        </Pressable> : null}
      {props.familyName && props.personalItems.length && !listLoading ?
        <PersonalCartImport key={scope} familyName={props.familyName} personalItems={props.personalItems}
          sharedItems={items} onImport={props.onImportPersonal} /> : null}
      {!props.readOnly ? <ShoppingListComposer key={scope} disabled={listLoading} shared={Boolean(props.familyName)}
        signedIn={Boolean(props.userId)} onAddProduct={props.onAddProduct} onAddCustom={props.onAddCustom} /> : null}
      {listLoading ? null : props.readOnly ? (
        <View style={st.shoppingItemsCard}>
          {!items.length ? <Text style={st.shoppingFootnote}>No saved personal items on this device.</Text> : null}
          {items.map(item => <View key={item.productId} style={{ padding: 12 }}>
            <Text style={st.shoppingProductName}>{item.name} ×{item.quantity}</Text>
            <Text style={st.shoppingFootnote}>{[item.unit, item.completed ? "Purchased" : "To buy"].filter(Boolean).join(" · ")}</Text>
          </View>)}
        </View>
      ) : items.length === 0 ? (
        <View style={st.shoppingEmptyCard}>
          <Text style={st.shoppingSectionTitle}>Your next grocery run</Text>
          <Text style={st.shoppingBodyText}>Add your first item above.</Text>
          <Pressable accessibilityRole="button" onPress={props.onBrowseDeals} style={st.shoppingEmptyAction}>
            <Text style={st.shoppingEmptyActionText}>Browse deals</Text>
          </Pressable>
        </View>
      ) : <ShoppingListGroups key={`items-${fontScale}`} stacked={stacked} horizontalPad={props.horizontalPad} onAddToFreezer={addToFreezer} items={items} loading={loading} plan={plan}
        onChangeQuantity={props.onChangeQuantity} onRemove={props.onRemove} onToggleCompleted={props.onToggleCompleted} />}
      {!props.readOnly && !listLoading && items.length > 0 ? <Pressable accessibilityRole="button" accessibilityLabel="Clear Cart" onPress={confirmClear} style={[st.shoppingClearBtn, { alignSelf: "center" }]}><Text key={fontScale} style={st.shoppingClearText}>Clear</Text></Pressable> : null}
    </View>
  );
}
