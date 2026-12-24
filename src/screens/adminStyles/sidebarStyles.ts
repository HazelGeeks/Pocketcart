import { webViewStyle } from "../../shared/design/webViewStyle";
import { Platform } from "react-native";
import { adminPalette as C } from "../../shared/design/palette";

export const adminSidebarStyles = {
  sidebar: {
    width: 248,
    minHeight: 0,
    height: "100%",
    borderRightWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    padding: 14,
    gap: 14,
    ...(Platform.OS === "web" ? (webViewStyle({ overflowY: "auto" })) : {}),
  },
  sidebarMobile: {
    width: "100%",
    minHeight: 0,
    height: "auto",
    borderRadius: 12,
    borderWidth: 1,
    position: "relative",
    padding: 10,
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  sidebarHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 12,
    gap: 10,
  },
  sidebarHeaderMobile: {
    flex: 1,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  sidebarLogo: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  sidebarBrand: {
    color: C.heading,
    fontSize: 18,
    fontWeight: "800",
  },
  sidebarSub: {
    color: C.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  menuGroup: {
    gap: 4,
  },
  menuBtn: {
    minHeight: 46,
    borderRadius: 10,
    paddingHorizontal: 11,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  menuBtnActive: {
    backgroundColor: C.action,
  },
  menuText: {
    flex: 1,
    color: C.textSoft,
    fontSize: 13,
    fontWeight: "700",
  },
  menuTextActive: {
    color: C.white,
  },
  menuBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 999,
    backgroundColor: C.badge,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  menuBadgeActive: {
    backgroundColor: C.highlight,
  },
  menuBadgeText: {
    color: C.textSoft,
    fontSize: 11,
    fontWeight: "800",
  },
  menuBadgeTextActive: {
    color: C.primaryDeep,
  },
  sidebarReviewAlert: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e9b65f",
    backgroundColor: "#fff8e8",
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 2,
    marginTop: -3,
  },
  sidebarReviewAlertTitle: {
    color: "#815400",
    fontSize: 12,
    fontWeight: "800",
  },
  sidebarReviewAlertBody: {
    color: "#906d2c",
    fontSize: 10,
    lineHeight: 14,
  },
  sidebarFooter: {
    marginTop: "auto",
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 12,
    gap: 7,
  },
  sidebarFooterMobile: {
    flex: 0,
    minWidth: 0,
    marginTop: 0,
    borderTopWidth: 0,
    paddingTop: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  sidebarUserBlock: {
    gap: 3,
    marginBottom: 6,
    minWidth: 0,
  },
  sidebarUser: {
    color: C.heading,
    fontSize: 13,
    fontWeight: "700",
  },
  sidebarRole: {
    color: C.textMuted,
    fontSize: 12,
  },
  sidebarCollapsedToggle: {
    width: 54,
    height: 54,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? (webViewStyle({ position: "fixed", left: 12, bottom: 12, zIndex: 40, boxShadow: "0 8px 20px rgba(24,34,52,0.18)" }))
      : (webViewStyle({ position: "absolute", left: 12, bottom: 12 }))),
  },
  sidebarCollapsedToggleIcon: {
    color: C.primaryDeep,
    fontSize: 28,
    fontWeight: "900",
    marginTop: -2,
  },
} as const;
