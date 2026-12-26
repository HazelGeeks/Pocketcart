const test = require("node:test");
const assert = require("node:assert/strict");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");

function renderTree(react) {
  react.Fragment = "Fragment";
  react.createElement = (type, props, ...children) => {
    const node = { ...props, children: children.flat() };
    return typeof type === "function" ? type(node) : { type, ...node };
  };
  return {
    react,
    "react-native": { View: "View", Pressable: "Pressable", Text: "Text", TextInput: "TextInput" },
    "../../screens/nativeAppStyles": { st: {} },
  };
}
function flatten(node) {
  if (!node?.type) return [];
  return [node, ...node.children.flatMap(flatten)];
}

test("food forms focus the invalid field, keep other inputs and place a server failure next to retry", async () => {
  const food = require("../.tmp-tests/utils/freezerItem.js");
  let submitted = 0, focus = null;
  const h = hookHarness(react => {
    const form = sourceModule("src/components/nativeApp/MyFreezerItemForm.tsx", {
      ...renderTree(react), "../../utils/freezerItem": food,
      "./FreezerFoodNameField": { FreezerFoodNameField: "Name" },
      "./FreezerStoragePicker": { FreezerStoragePicker: "Storage" },
      "./BestBeforePicker": { BestBeforePicker: "Date" },
    }).MyFreezerItemForm;
    return props => flatten(form(props));
  });
  const draft = { ...food.emptyFreezerItemDraft(), quantity: "0", note: "Top shelf" };
  const props = { draft, saving: false, editing: false, storageUnits: [], onSubmit: () => submitted++ };
  let nodes = await h.render(props);
  nodes.find(n => n.type === "Name").inputRef.current = { focus: () => { focus = "name"; } };
  nodes.find(n => n.accessibilityLabel === "Quantity").ref.current = { focus: () => { focus = "quantity"; } };
  const press = () => nodes.find(n => n.type === "Pressable").onPress();
  press();
  assert.equal(focus, "name");
  props.draft = { ...draft, name: "Tea" };
  nodes = await h.render(props);
  press();
  assert.equal(submitted, 0);
  assert.equal(focus, "quantity");
  nodes = await h.render(props);
  const error = nodes.findIndex(n => n.accessibilityRole === "alert");
  assert.ok(error > nodes.findIndex(n => n.accessibilityLabel === "Quantity"));
  assert.ok(error < nodes.findIndex(n => n.type === "Date"));
  assert.match(nodes[error].children[0], /Quantity/);
  assert.equal(food.validateFreezerItemDraft({ ...props.draft, quantity: "0.001" }).field, "quantity");
  assert.equal(food.validateFreezerItemDraft({ ...props.draft, quantity: "0.01" }).ok, true);
  props.draft = { ...props.draft, quantity: "2" };
  nodes = await h.render(props);
  press();
  assert.equal(submitted, 1);
  nodes = await h.render({ ...props, saving: true });
  assert.equal(nodes.find(n => n.type === "Date").disabled, true);
  nodes = await h.render({ ...props, message: "Offline" });
  assert.equal(nodes.find(n => n.type === "Date").disabled, false);
  assert.equal(nodes.find(n => n.accessibilityLabel === "Food note").value, "Top shelf");
  assert.equal(nodes[nodes.findIndex(n => n.type === "Pressable") - 1].children[0], "Offline");
  h.unmount();
});

test("a save failure reveals the retry button after the sheet grows without moving other sheets", async () => {
  const platform = { OS: "ios" };
  const frames = [];
  const h = hookHarness(react => {
    const deps = renderTree(react);
    const { AppSheet } = sourceModule("src/components/nativeApp/AppSheet.tsx", {
      ...deps,
      "react-native": { ...deps["react-native"], Modal: "Modal", ScrollView: "ScrollView",
        KeyboardAvoidingView: "KeyboardAvoidingView", Platform: platform },
      "react-native-safe-area-context": { SafeAreaView: "SafeAreaView" },
      "../../shared/design/palette": { marketingPalette: {} },
      "../icons/AppIcon": { AppIcon: "AppIcon" },
    }, { requestAnimationFrame: fn => frames.push(fn) });
    return props => flatten(AppSheet(props)).find(n => n.type === "ScrollView");
  });
  const props = { title: "Add food", visible: true };
  const sheet = await h.render(props);
  let revealed = 0;
  sheet.ref.current = { scrollToEnd: () => revealed++ };
  assert.equal(sheet.onContentSizeChange, undefined);
  const failed = await h.render({ ...props, revealFooter: true });
  failed.onContentSizeChange(375, 802);
  assert.equal(revealed, 1);
  platform.OS = "android";
  (await h.render({ ...props, revealFooter: false })).onContentSizeChange(412, 770);
  assert.equal(frames.length, 0);
  (await h.render({ ...props, revealFooter: true })).onContentSizeChange(412, 802);
  assert.equal(revealed, 1);
  frames.shift()();
  assert.equal(revealed, 2);
  assert.equal((await h.render(props)).onContentSizeChange, undefined);
  h.unmount();
});

test("a failed alert removal offers retry in the open manager and clears the failure after success", async () => {
  let attempts = 0;
  const h = hookHarness(react => {
    const panel = sourceModule("src/components/nativeApp/AlertManager.tsx", {
      ...renderTree(react), "../../services/marketData": { listProducts: async () => ({ data: [] }) },
      "../../utils/productNames": {}, "./AppSheet": { AppSheet: "Sheet" },
      "./CartProductThumbnail": { CartProductThumbnail: "Thumbnail" },
    }).AlertManager;
    return props => flatten(panel(props));
  });
  const props = {
    items: [{ id: "a", name: "Peaches", product_id: "p1" }], removingId: null,
    onRemove: async () => ++attempts === 1 ? "Could not remove Peaches" : null,
  };
  let nodes = await h.render(props);
  nodes.find(n => n.type === "Pressable").onPress();
  nodes = await h.render(props);
  const remove = () => nodes.find(n => n.accessibilityLabel === "Remove alert for Peaches").onPress();
  remove();
  nodes = await h.render(props);
  const sheet = nodes.find(n => n.type === "Sheet");
  assert.equal(sheet.visible, true);
  assert.ok(flatten(sheet).some(n => n.accessibilityRole === "alert" && n.children.includes("Could not remove Peaches")));
  assert.ok(flatten(sheet).some(n => n.children.includes("Retry")));
  remove();
  nodes = await h.render(props);
  assert.equal(attempts, 2);
  assert.equal(nodes.some(n => n.accessibilityRole === "alert"), false);
  h.unmount();
});

test("logout tries to unlink this device first and warns if notifications could still arrive", async () => {
  const calls = [], noop = () => {};
  const h = hookHarness(react => sourceModule("src/hooks/useNativeProfileActions.ts", {
    react, "../services/userProfile": { signOutUser: async () => { calls.push("logout"); return {}; } },
    "../services/nativeSocialAuth": {},
  }).default);
  const actions = await h.render({
    setMoreLoading: noop, setProfile: noop, clearWatchlist: noop, setDeleteConfirming: noop,
    setPendingEmailVerification: noop, setAccountRoute: noop, setMoreMessage: noop, showToast: msg => calls.push(msg),
  });
  await actions.signOut(async () => { calls.push("disconnect"); throw Error("offline"); });
  assert.deepEqual(calls.slice(0, 2), ["disconnect", "logout"]);
  assert.match(calls[2], /Signed out.*may still arrive/);
  h.unmount();
});

test("logout and deletion failures have separate feedback and always release their busy controls", async () => {
  const h = hookHarness(react => sourceModule("src/hooks/useNativeProfileActions.ts", {
    react, "../services/userProfile": { signOutUser: async () => ({ error: "Sign-out failed" }) },
    "../services/nativeSocialAuth": { deleteNativeUserAccount: async () => { throw Error("Offline"); } },
  }).default);
  const busy = [];
  const props = { setMoreLoading: b => busy.push(b), setDeletingAccount: b => busy.push(b) };
  await (await h.render(props)).signOut();
  const failed = await h.render(props);
  assert.equal(failed.actionError.action, "logout");
  await failed.deleteAccount();
  const deletion = await h.render(props);
  assert.equal(deletion.actionError.action, "delete");
  deletion.clearActionError();
  assert.equal((await h.render(props)).actionError, null);
  assert.deepEqual(busy, [true, false, true, false]);
  h.unmount();
});
