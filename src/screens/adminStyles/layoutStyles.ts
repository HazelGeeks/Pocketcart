import { webViewStyle } from "../../shared/design/webViewStyle";
import { Platform } from "react-native";
import { adminPalette as C } from "../../shared/design/palette";

export const adminLayoutStyles = {
  root: {
    flex: 1,
    backgroundColor: C.canvas,
    ...(Platform.OS === "web" ? (webViewStyle({ minHeight: "100vh", height: "100vh", width: "100%" })) : {}),
  },
  workspace: {
    flex: 1,
    flexDirection: "row",
    gap: 0,
  },
  workspaceStack: {
    flexDirection: "column",
    gap: 12,
  },
  mainPanel: {
    flex: 1,
    minWidth: 0,
    padding: 22,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 56,
    gap: 16,
  },
  header: {
    gap: 12,
    zIndex: 10,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  pageTitle: {
    color: C.heading,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.9,
  },
  mobileTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 22,
    letterSpacing: -0.6,
  },
  headerActions: {
    flexDirection: "row",
    gap: 8,
  },
  accountActive: {
    backgroundColor: C.badge,
    borderColor: C.action,
  },
  accountPanel: {
    position: "absolute",
    top: "100%",
    right: 0,
    marginTop: 8,
    width: 264,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    backgroundColor: C.white,
    padding: 14,
    gap: 14,
    ...webViewStyle({
      maxWidth: "calc(100vw - 32px)",
      boxShadow: "0 8px 24px rgba(20, 60, 44, 0.12)",
    }),
  },
  accountRole: {
    color: C.textMuted,
    fontSize: 12,
    marginBottom: 4,
  },
  accountLabel: {
    color: C.heading,
    fontSize: 14,
    fontWeight: "700",
    ...webViewStyle({ overflowWrap: "anywhere" }),
  },
  headerActionButton: {
    flexDirection: "row",
    minHeight: 44,
    gap: 8,
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    padding: 16,
    gap: 6,
  },
  infoTitle: {
    color: C.heading,
    fontSize: 20,
    fontWeight: "800",
  },
  infoBody: {
    color: C.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  noticeCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.badge,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  noticeText: {
    flex: 1,
    color: C.textSoft,
    fontSize: 13,
    lineHeight: 18,
  },
  noticeDismissButton: {
    width: 36,
    minHeight: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  noticeDismissText: {
    color: C.textSoft,
    fontSize: 22,
    lineHeight: 24,
    fontWeight: "700",
  },
  mobileMenuRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  mobileMenuBtn: {
    minHeight: 44,
    flexGrow: 1,
    flexBasis: "46%",
    justifyContent: "center",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    paddingHorizontal: 11,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
  },
  mobileMenuBtnActive: {
    borderColor: C.action,
    backgroundColor: C.action,
  },
  mobileMenuText: {
    flexShrink: 1,
    color: C.textSoft,
    fontSize: 12,
    fontWeight: "700",
  },
  mobileMenuTextActive: {
    color: C.white,
  },
} as const;
