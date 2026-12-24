import { StyleSheet } from "react-native";
import { marketingPalette as C, semanticPalette } from "../../shared/design/palette";
import { F } from "./fonts";

export const productHistoryStyles = StyleSheet.create({
  bestStoreRow: { backgroundColor: C.primaryGhost },
  storeChartCard: { borderRadius: 12, backgroundColor: C.primaryGhost, padding: 12, gap: 10 },
  storeChartRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  storeChartLabelWrap: { width: 82, gap: 2 },
  storeChartLabel: { color: C.text, fontSize: 11, fontFamily: F.extraBold },
  storeChartBest: { color: C.primaryDeep, fontSize: 10, fontFamily: F.extraBold },
  storeChartTrack: {
    flex: 1,
    height: 18,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: C.line,
  },
  storeChartBar: { height: "100%", borderRadius: 999, backgroundColor: C.textMuted },
  storeChartBarBest: { backgroundColor: C.primary },
  storeChartPrice: {
    minWidth: 54,
    textAlign: "right",
    color: C.text,
    fontSize: 11,
    fontFamily: F.extraBold,
  },
  storeCompareRow: {
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingHorizontal: 4,
    paddingVertical: 13,
  },
  storeCompareTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  storeCompareTitleBlock: { flex: 1, minWidth: 0, gap: 3 },
  storeCompareName: { color: C.text, fontSize: 15, fontFamily: F.extraBold },
  storeComparePriceBlock: { alignItems: "flex-end", gap: 3 },
  storeCompareLowest: { color: C.primaryDeep, fontSize: 12, fontFamily: F.extraBold },
  storeCompareMetaRow: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, gap: 3 },
  storeCompareTrendText: { color: C.textMuted, fontSize: 12, fontFamily: F.extraBold },

  historyPrice: { color: C.text, fontSize: 13, fontFamily: F.bold },
  historyDiffUp: { color: semanticPalette.priceIncrease },
  historyDiffDown: { color: semanticPalette.priceDecrease },
});
