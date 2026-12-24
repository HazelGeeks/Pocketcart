import type { AdminStyles } from "../../screens/adminScreenStyles";
import { Pressable, Text, View } from "react-native";
import type { AdminMenuKey } from "../../state/adminStore";
import { useEffect, useRef, useState } from "react";
import Menu from "lucide-react-native/icons/menu";
import X from "lucide-react-native/icons/x";
import RefreshCw from "lucide-react-native/icons/refresh-cw";
import UserRound from "lucide-react-native/icons/user-round";
import LogOut from "lucide-react-native/icons/log-out";

type SectionMenuItem = {
  key: AdminMenuKey;
  label: string;
};

type AccountProps = {
  authUserLabel: string;
  authLoading: boolean;
  onSignOut: () => void;
  styles: AdminStyles;
};

type AdminHeaderProps = AccountProps & {
  title: string;
  refreshing: boolean;
  mobileMenu?: AdminMobileMenuProps;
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
  ...account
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
            style={[st.btn, st.btnGhost, st.headerActionButton]}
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
        <View style={st.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={refreshing ? "Refreshing" : "Refresh"}
            accessibilityState={{ busy: refreshing, disabled: refreshing }}
            onPress={onRefresh}
            style={[st.btn, st.btnGhost, st.headerActionButton, refreshing && st.btnDisabled]}
            disabled={refreshing}
          >
            <RefreshCw size={mobileMenu ? 18 : 15} color={st.btnGhostText.color} aria-hidden />
            {!mobileMenu && (
              <Text style={st.btnGhostText}>{refreshing ? "Refreshing…" : "Refresh"}</Text>
            )}
          </Pressable>
          <AdminAccount {...account} styles={st} onOpen={() => setExpanded(false)} />
        </View>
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

function AdminAccount({
  authUserLabel,
  authLoading,
  onSignOut,
  onOpen,
  styles: st,
}: AccountProps & { onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<View>(null);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = (event: Event) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={container} style={{ position: "relative" }}>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel="Admin account"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          if (!open) onOpen();
          setOpen(!open);
        }}
        style={[st.btn, st.btnGhost, st.headerActionButton, open && st.accountActive]}
        {...{ title: "Admin account" }}
      >
        <UserRound size={18} color={st.btnGhostText.color} aria-hidden />
      </Pressable>
      {open && (
        <View style={st.accountPanel}>
          <View>
            <Text style={st.accountRole}>Administrator</Text>
            <Text selectable style={st.accountLabel}>{authUserLabel}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onSignOut}
            disabled={authLoading}
            style={[st.btn, st.btnGhost, st.headerActionButton, authLoading && st.btnDisabled]}
          >
            <LogOut size={16} color={st.btnGhostText.color} aria-hidden />
            <Text style={st.btnGhostText}>Sign Out</Text>
          </Pressable>
        </View>
      )}
    </div>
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
          </Pressable>
        );
      })}
    </View>
  );
}
