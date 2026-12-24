export const marketingPalette = {
  primary: "#0F7A42",
  primaryDark: "#0A6A37",
  primaryDeep: "#075E31",
  primaryLight: "#9ef0bc",
  primaryPale: "#dffbea",
  primaryGhost: "#edf8f0",
  bg: "#f5f8f4",
  white: "#FFFFFF",
  dark: "#071f12",
  text: "#102918",
  textSoft: "#365944",
  textMuted: "#4F6F5A",
  line: "rgba(15,122,66,0.22)",
  badgeBg: "#082414",
  glass: "rgba(245,248,244,0.88)",
} as const;

export const adminPalette = {
  ...marketingPalette,
  canvas: "#f5f6ef",
  heading: "#143c2c",
  action: "#193f2d",
  border: "#dce4d8",
  surface: "#f5f7f1",
  badge: "#edf2e8",
  highlight: "#d5eea7",
} as const;

export const appPalette = {
  brick: "#B3472F",
  brickDark: "#8B3524",
  brickFaint: "#F2E1DB",
  bg: "#FFF8F5",
  white: "#FFFFFF",
  ink: "#2A1812",
  text: "#41281F",
  muted: "#6F4A40",
  textSoft: "#6F4A40",
  line: "#E5C9C0",
  glass: "rgba(255,248,245,0.92)",
  ok: "#1E7B4D",
  okBg: "#E8F6EE",
  err: "#A83939",
  errBg: "#FBEAEA",
} as const;

export const semanticPalette = {
  success: "#16a34a",
  priceDecrease: "#2563EB",
  priceIncrease: "#A83939",
} as const;
