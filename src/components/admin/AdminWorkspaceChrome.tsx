import type { AdminStyles } from "../../screens/adminScreenStyles";
import { Pressable, Text, View } from "react-native";
import type { AdminMenuKey } from "../../state/adminStore";
import { useState } from "react";
import Menu from "lucide-react-native/icons/menu";
import X from "lucide-react-native/icons/x";
import RefreshCw from "lucide-react-native/icons/refresh-cw";

type SectionMenuItem = {
  key: AdminMenuKey;
  label: string;
  badge?: number;
};

type AdminHeaderProps = {
  title: string;
  refreshing: boolean;
  mobileMenu?: AdminMobileMenuProps;
  styles: AdminStyles;
  onRefresh: () => void;
};

type AdminMobileMenuProps = {
  activeMenu: AdminMenuKey;
  sectionMenu: SectionMenuItem[];
  onSelectMenu: (menu: AdminMenuKey) => void;
};

export function AdminHeader({
  title,
  refreshing,
  mobileMenu,
  styles: st,
  onRefresh,
}: AdminHeaderProps) {
  const [expanded, setExpanded] = useState(false);
  const MenuIcon = expanded ? X : Menu;
  return (
    <View style={st.header}>
      <View style={st.headerRow}>
        {mobileMenu && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? "Close navigation" : "Open navigation"}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded(!expanded)}
            style={[st.btn, st.btnGhost, st.refreshButton]}
          >
            <MenuIcon size={19} color={st.btnGhostText.color} aria-hidden />
          </Pressable>
        )}
        <Text
          accessibilityRole="header"
          aria-level={1}
          style={[st.pageTitle, mobileMenu && st.mobileTitle]}
        >
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={refreshing ? "Refreshing" : "Refresh"}
          accessibilityState={{ busy: refreshing, disabled: refreshing }}
          onPress={onRefresh}
          style={[st.btn, st.btnGhost, st.refreshButton, refreshing && st.btnDisabled]}
          disabled={refreshing}
        >
          <RefreshCw size={mobileMenu ? 18 : 15} color={st.btnGhostText.color} aria-hidden />
          {!mobileMenu && (
            <Text style={st.btnGhostText}>{refreshing ? "Refreshing…" : "Refresh"}</Text>
          )}
        </Pressable>
      </View>
      {mobileMenu && expanded && (
        <AdminMobileMenu
          {...mobileMenu}
          styles={st}
          onSelectMenu={(key) => {
            setExpanded(false);
            mobileMenu.onSelectMenu(key);
          }}
        />
      )}
    </View>
  );
}

function AdminMobileMenu({
  activeMenu,
  sectionMenu,
  styles: st,
  onSelectMenu,
}: AdminMobileMenuProps & { styles: AdminStyles }) {
  return (
    <View style={st.mobileMenuRow}>
      {sectionMenu.map((item) => {
        const active = activeMenu === item.key;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelectMenu(item.key)}
            style={[st.mobileMenuBtn, active && st.mobileMenuBtnActive]}
          >
            <Text style={[st.mobileMenuText, active && st.mobileMenuTextActive]}>{item.label}</Text>
            {typeof item.badge === "number" ? (
              <View style={[st.mobileMenuBadge, active && st.menuBadgeActive]}>
                <Text style={[st.mobileMenuBadgeText, active && st.menuBadgeTextActive]}>
                  {item.badge}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
