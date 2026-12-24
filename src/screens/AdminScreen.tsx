import { Pressable, ScrollView, Text, View } from "react-native";
import AdminAuthPanels from "../components/admin/AdminAuthPanels";
import AdminSidebar from "../components/admin/AdminSidebar";
import { AdminNoticePanel } from "../components/admin/AdminStatusPanels";
import { AdminHeader } from "../components/admin/AdminWorkspaceChrome";
import AdminWorkspaceModals from "../components/admin/AdminWorkspaceModals";
import AdminWorkspacePanels from "../components/admin/AdminWorkspacePanels";
import useAdminSession from "../hooks/useAdminSession";
import useAdminWorkspaceActions from "../hooks/useAdminWorkspaceActions";
import useAdminWorkspaceData from "../hooks/useAdminWorkspaceData";
import { st } from "./adminScreenStyles";

export default function AdminScreen({ onBack }: { onBack: () => void }) {
  const session = useAdminSession();
  if (session.locked) return <main role="status">Signing out…</main>;
  return <AdminWorkspace session={session} onBack={onBack} />;
}

function AdminWorkspace({
  session,
  onBack,
}: {
  session: ReturnType<typeof useAdminSession>;
  onBack: () => void;
}) {
  const data = useAdminWorkspaceData();
  const actions = useAdminWorkspaceActions(data);
  const { state, backend, isLg } = data;
  const { adminUi, status } = state;

  if (!backend.authUser || !backend.hasAdminAccess) {
    return (
      <AdminAuthPanels
        backend={backend}
        actions={{ handleSignIn: actions.handleSignIn, handleSignOut: session.lock }}
        onBack={onBack}
      />
    );
  }

  return (
    <View style={st.root}>
      {session.expiring && (
        <View role="alert" style={st.noticeCard}>
          <Text style={st.noticeText}>
            Your session will end in less than 2 minutes. Click or press a key to stay signed in.
          </Text>
        </View>
      )}
      <View
        style={[
          st.workspace,
          !isLg && st.workspaceStack,
          { paddingHorizontal: isLg ? 0 : 10, paddingVertical: isLg ? 0 : 12 },
        ]}
      >
        {!isLg || !adminUi.sidebarCollapsed ? (
          <AdminSidebar
            isLg={isLg}
            sectionMenu={data.sectionMenu}
            activeMenu={adminUi.activeMenu}
            hasProductReviews={backend.reviews.length > 0}
            styles={st}
            onSelectMenu={adminUi.setActiveMenu}
            onCollapse={() => adminUi.setSidebarCollapsed(true)}
          />
        ) : null}
        {isLg && adminUi.sidebarCollapsed ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Expand sidebar"
            accessibilityHint="Opens the admin navigation"
            onPress={() => adminUi.setSidebarCollapsed(false)}
            style={st.sidebarCollapsedToggle}
            {...{ title: "Expand sidebar" }}
          >
            <Text style={st.sidebarCollapsedToggleIcon}>›</Text>
          </Pressable>
        ) : null}

        <View style={[st.mainPanel, !isLg && { padding: 0 }]}>
          <ScrollView
            role="main"
            style={st.scroll}
            contentContainerStyle={st.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <AdminHeader
              title={data.panelTitle}
              authUserLabel={backend.authUser.email || backend.authUser.id}
              authLoading={backend.loading.auth}
              onSignOut={session.lock}
              mobileMenu={
                isLg
                  ? undefined
                  : {
                      activeMenu: adminUi.activeMenu,
                      sectionMenu: data.sectionMenu,
                      onSelectMenu: adminUi.setActiveMenu,
                    }
              }
              refreshing={status.refreshing}
              styles={st}
              onRefresh={() => void backend.handleRefresh()}
            />
            {status.notice ? (
              <AdminNoticePanel
                notice={status.notice}
                styles={st}
                onDismiss={() => status.setNotice(null)}
              />
            ) : null}
            <AdminWorkspacePanels data={data} actions={actions} />
          </ScrollView>
        </View>
      </View>
      <AdminWorkspaceModals data={data} actions={actions} />
    </View>
  );
}
