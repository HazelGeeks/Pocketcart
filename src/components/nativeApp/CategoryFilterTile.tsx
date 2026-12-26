import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { st } from "../../screens/nativeAppStyles";
import { categoryToIconVariant } from "../../utils/categoryIcon";
import { CategoryPlaceholderIcon } from "./CategoryPlaceholderIcon";

type Props = {
  active: boolean;
  label: string;
  onPress: () => void;
};

export function CategoryFilterTile({ active, label, onPress }: Props) {
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Show ${label} products`}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[st.categoryTile, { width: 76 * Math.max(1, fontScale) }]}
    >
      <View style={[st.categoryTileImageFrame, active && st.categoryTileImageFrameActive]}>
        <CategoryPlaceholderIcon variant={categoryToIconVariant(label)} />
      </View>
      <Text
        style={[st.categoryTileLabel, active && st.categoryTileLabelActive]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
