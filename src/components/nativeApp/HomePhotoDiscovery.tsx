import { ImageBackground, Text, View } from "react-native";
import { st } from "../../screens/nativeAppStyles";

const groceryPhoto = require("../../../assets/photos/fresh-grocery-basket.jpg");

export function HomePhotoBanner() {
  return (
    <ImageBackground
      source={groceryPhoto}
      resizeMode="cover"
      style={st.homePhotoBanner}
      imageStyle={st.homePhotoBannerImage}
      accessibilityLabel="Basket filled with fresh vegetables"
    >
      <View style={st.homePhotoBannerShade} />
      <View style={st.homePhotoBannerCopy}>
        <View style={st.homePhotoBannerEyebrowWrap}>
          <Text style={st.homePhotoBannerEyebrow}>GROCERY GUIDE</Text>
        </View>
        <Text style={st.homePhotoBannerTitle}>Plan your grocery list.</Text>
        <Text style={st.homePhotoBannerBody}>
          Check active sales and past prices as you shop.
        </Text>
      </View>
    </ImageBackground>
  );
}
