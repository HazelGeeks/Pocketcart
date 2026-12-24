import { StyleSheet } from "react-native";
import { baseStyles } from "./baseStyles";
import { footerStyles } from "./footerStyles";
import { navStyles } from "./navStyles";

const s = StyleSheet.create({
  ...baseStyles,
  ...navStyles,
  ...footerStyles,
});

export default s;
