import { StyleSheet, Text, View } from "react-native";
import { money } from "../../screens/nativeAppData";
import { st } from "../../screens/nativeAppStyles";
import { marketingPalette as C } from "../../shared/design/palette";

type Props = {
  stacked: boolean;
  familyName: string | null;
  itemCount: number;
  pendingCount: number;
  total: number | null;
  unpricedCount: number;
  loading: boolean;
  listLoading: boolean;
};

export function CartSummary(props: Props) {
  const empty = !props.listLoading && props.itemCount === 0;
  return (
    <View style={props.stacked ? styles.stacked : styles.summary}>
      <View style={props.stacked ? styles.stackedTitle : styles.title}>
        <Text style={st.shoppingRefreshText}>{props.familyName ? `${props.familyName} · Shared` : "My Cart"}</Text>
        <Text style={st.shoppingFootnote}>{props.listLoading ? "Loading…" : empty ? "No items yet" : `${props.pendingCount} to buy`}</Text>
      </View>
      {!empty && <View style={!props.stacked && styles.estimate}>
        <Text style={[styles.total, props.total === null && styles.unavailable]}>{props.listLoading || props.loading ? "…" : props.pendingCount === 0 ? "All set" : props.total === null ? "No current prices" : money.format(props.total)}</Text>
        <Text style={st.shoppingFootnote}>{props.loading ? "Updating…" : props.pendingCount === 0 ? "" : props.total === null ? "Estimate unavailable" : props.unpricedCount > 0 ? `Subtotal · ${props.unpricedCount} unpriced` : "Estimated"}</Text>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  stacked: { gap: 6 },
  stackedTitle: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  summary: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { flex: 1, minWidth: 0, gap: 2 },
  estimate: { alignItems: "flex-end", flexShrink: 1 },
  unavailable: { fontSize: 16 },
  total: { fontSize: 22, fontWeight: "700", color: C.text },
});
