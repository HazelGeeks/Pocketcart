import useAdminDashboardData from "./useAdminDashboardData";
import useAdminWorkspaceQueries from "./useAdminWorkspaceQueries";
import useAdminWorkspaceState from "./useAdminWorkspaceState";
import useLayout from "./useLayout";

const sectionMenu = [
  { key: "overview" as const, label: "Dashboard" },
  { key: "users" as const, label: "Users" },
  { key: "products" as const, label: "Products" },
  { key: "stores" as const, label: "Branches" },
  { key: "flyer" as const, label: "Flyer" },
  { key: "notifications" as const, label: "Notifications" },
  { key: "blog" as const, label: "Blog" },
];

export default function useAdminWorkspaceData() {
  const { isLg } = useLayout();
  const state = useAdminWorkspaceState();
  const backend = useAdminWorkspaceQueries(state);
  const { adminUi } = state;
  const dashboard = useAdminDashboardData({
    products: backend.products,
    stores: backend.stores,
    prices: backend.prices,
    auditLogs: backend.auditLogs,
    storeSearchQuery: state.store.storeSearchQuery,
    storeBrandFilter: state.store.storeBrandFilter,
    storeStatusFilter: state.store.storeStatusFilter,
    storeTypeFilter: state.store.storeTypeFilter,
    selectedStoreMapId: state.store.selectedStoreMapId,
    productSearchQuery: adminUi.productSearchQuery,
    productCategoryFilter: adminUi.productCategoryFilter,
    productBrandFilter: adminUi.productBrandFilter,
    productSaleDateFilter: adminUi.productSaleDateFilter,
    productOnSaleOnly: adminUi.productOnSaleOnly,
    productSort: adminUi.productSort,
    flyerSelectedRows: adminUi.flyerRows.filter((row) => row.selected).length,
  });

  const panelTitle =
    adminUi.activeMenu === "overview"
      ? "Dashboard"
      : adminUi.activeMenu === "users"
        ? "Users"
        : adminUi.activeMenu === "products"
          ? "Products"
          : adminUi.activeMenu === "stores"
            ? "Retailer Branches"
            : adminUi.activeMenu === "blog"
              ? "Blog"
              : adminUi.activeMenu === "notifications"
                ? "Notifications"
                : "Flyer";

  return { isLg, state, backend, dashboard, sectionMenu, panelTitle };
}

export type AdminWorkspaceData = ReturnType<typeof useAdminWorkspaceData>;
