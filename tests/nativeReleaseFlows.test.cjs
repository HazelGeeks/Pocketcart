const test = require("node:test");
const assert = require("node:assert/strict");
const { hookHarness } = require("./helpers/hookHarness.cjs");
const { sourceModule } = require("./helpers/sourceModule.cjs");

const email = "shopper@example.test";
const signedIn = { id: "one", email };
const noop = () => {};

function feed() {
  return hookHarness(react => {
    const useEditor = sourceModule("src/hooks/useFeedEditor.ts", { react }).default;
    return ({ id = null, email = null, pending = null, auth = false } = {}) =>
      useEditor(id, email, pending, auth, noop);
  });
}

for (const post of [null, { id: "post" }]) {
  test(`guest ${post ? "comment" : "composer"} survives signup only for the matching account`, async () => {
    const h = feed();
    (await h.render()).open(post);
    (await h.render()).signIn();
    await h.render({ auth: true });
    await h.render({ auth: true, pending: email });
    const verifying = await h.render({ auth: true, ...signedIn });
    assert.equal(verifying.composerOpen, !post);
    assert.equal(verifying.comments, post);
    const resumed = await h.render(signedIn);
    assert.equal(resumed.composerOpen, !post);
    assert.equal(resumed.comments, post);
    const switched = await h.render({ id: "two", email: "other@example.test" });
    assert.equal(switched.composerOpen, false);
    assert.equal(switched.comments, null);
    h.unmount();
  });
}

test("a guest draft cannot be claimed by an unrelated login or a different verification email", async () => {
  for (const flow of ["unrelated", "cancelled", "different"]) {
    const h = feed();
    (await h.render()).open(null);
    if (flow !== "unrelated") {
      (await h.render()).signIn();
      await h.render({ auth: true, pending: flow === "different" ? "other@example.test" : null });
      assert.equal((await h.render()).composerOpen, true);
    }
    assert.equal((await h.render(signedIn)).composerOpen, false);
    h.unmount();
  }
});

test("the same composer keeps text, photo and anonymity through signup until Post is tapped", async () => {
  const posted = [];
  let opened = 0;
  const h = hookHarness(react => {
    const state = react.useState;
    react.useState = v => state(typeof v === "function" ? v() : v);
    react.createElement = (type, props, ...children) => ({ type, ...props, children: children.flat() });
    const { FeedComposer } = sourceModule("src/components/nativeApp/feed/FeedComposer.tsx", {
      react, "react-native": { Platform: { OS: "ios" }, StyleSheet: { create: styles => styles }, Pressable: "Button" },
      "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 59, bottom: 34 }) }, "expo-crypto": { randomUUID: () => "demo" },
      "expo-image-picker": { launchImageLibraryAsync: async () => ({ canceled: false, assets: [{ uri: "demo" }] }) },
      "expo-image-manipulator": {
        SaveFormat: {}, ImageManipulator: { manipulate: () => ({
          release: noop, renderAsync: async () => ({
            release: noop, saveAsync: async () => ({ uri: "local-photo", base64: "mock" }),
          }),
        }) },
      },
      "../../../services/communityFeed": {
        FEED_CAPTION_LIMIT: 255, publishPost: async (owner, draft) => posted.push({ owner, draft }),
        validateDraft: draft => draft.caption ? null : "Add text",
      },
      "lucide-react-native/icons/camera": {}, "../../../shared/design/palette": { marketingPalette: {} },
      "../../../screens/nativeAppStyles/fonts": { F: {} }, "../../../screens/nativeAppStyles": { st: {} },
      "../receipts/receiptStyles": { rs: {} },
    });
    return (props = {}) => {
      const tree = FeedComposer({ userId: null, onSignIn: () => opened++, onPublished: noop, ...props });
      assert.equal(tree.children[0].style[1].paddingTop, 59);
      const nodes = [];
      function visit(node, parent) {
        if (!node?.children) return;
        nodes.push(node);
        for (const child of node.children) {
          if (typeof child === "string" && parent?.type === "Button") parent.label = child;
          visit(child, node.type === "Button" ? node : parent);
        }
      }
      visit(tree);
      return { visible: tree.visible, find: label => nodes.find(n => n.accessibilityLabel === label || n.label === label) };
    };
  });
  (await h.render()).find("Post text").onChangeText("Fresh fruit");
  (await h.render()).find("Post anonymously").onPress();
  (await h.render()).find("Add photo").onPress();
  await new Promise(resolve => setImmediate(resolve));
  (await h.render()).find("Sign in to post").onPress();
  assert.equal(opened, 1);
  assert.equal((await h.render({ authOpen: true })).visible, false);
  const restored = await h.render({ userId: "one", authOpen: false });
  assert.equal(restored.find("Post text").value, "Fresh fruit");
  assert.equal(restored.find("Selected photo").source.uri, "local-photo");
  assert.equal(posted.length, 0);
  restored.find("Post").onPress();
  assert.equal(posted[0].owner, "one");
  assert.equal(posted[0].draft.anonymous, true);
  assert.equal(posted[0].draft.photo.base64, "mock");
  h.unmount();
});

test("a freezer connection failure keeps confirmed personal inventory read-only and isolates account changes", async () => {
  let family = { userId: "one", ready: true, lastConfirmed: true, family: null };
  const h = hookHarness(react => {
    const deps = {
      react, "react-native": { AppState: { addEventListener: () => ({ remove: noop }) } },
      "../contexts/FamilyContext": { useFamily: () => family },
      "../services/myFreezer": { listMyFreezerItems: async () => ({ data: [{ id: "milk" }] }) },
      "../services/freezerStorage": { listFreezerStorage: async () => ({ data: [{ id: "fridge" }] }) },
      "../services/freezerNotifications": {},
    };
    const globals = { setInterval: noop, clearInterval: noop };
    const foods = sourceModule("src/hooks/useMyFreezer.ts", deps, globals).default;
    const units = sourceModule("src/hooks/useFreezerStorage.ts", deps, globals).default;
    return () => [foods(family.userId), units(family.userId)];
  });
  await h.render();
  family.ready = false;
  const [foods, storage] = await h.render();
  assert.equal(foods.items[0].id, "milk");
  assert.equal(storage.units[0].id, "fridge");
  assert.equal(await foods.save({}), false);
  assert.equal(await foods.remove("milk"), false);
  assert.equal(await storage.remove({ id: "fridge" }), false);
  family = { ...family, userId: "two", lastConfirmed: false };
  const [other, units] = await h.render();
  assert.equal(other.items.length, 0);
  assert.equal(units.units.length, 0);
  h.unmount();
});

test("receipt money, weighted groceries and freezer quantities accept Canadian French decimal commas", () => {
  const money = sourceModule("src/utils/receipts.ts", {});
  const receipts = sourceModule("src/utils/receiptDraft.ts", { "./receipts": money });
  const freezer = sourceModule("src/utils/freezerItem.ts", {});
  for (const separator of [",", "."]) {
    const draft = receipts.receiptDraft();
    draft.total = "3" + separator + "49";
    draft.items[0].quantity = "0" + separator + "725";
    draft.items[0].unitPrice = "4" + separator + "81";
    draft.items[0].lineTotal = draft.total;
    const receipt = receipts.receiptDraftValues(draft);
    assert.equal(receipt.total_cents, 349);
    assert.equal(receipt.items[0].quantity, 0.725);
    assert.equal(receipt.items[0].unitPriceCents, 481);
    assert.equal(receipt.items[0].lineTotalCents, 349);
    const food = freezer.validateFreezerItemDraft({
      ...freezer.emptyFreezerItemDraft(), name: "Milk", quantity: "0" + separator + "75",
    });
    assert.equal(food.value.quantity, 0.75);
  }
  for (const text of ["1,2.3", "3,490", "1,2,3"]) {
    assert.equal(money.parseReceiptMoney(text), null);
    assert.equal(freezer.validateFreezerItemDraft({
      ...freezer.emptyFreezerItemDraft(), name: "Milk", quantity: text,
    }).ok, false);
  }
});

test("resend uses the native signup callback without submitting preferences or creating another account", async () => {
  const sent = [];
  const redirect = "pocketcart://auth/callback";
  const users = sourceModule("src/services/userProfile.ts", {
    "../utils/authCallback": {},
    "./supabaseClient": { hasSupabaseEnv: true, supabase: { auth: {
      resend: async options => { sent.push(options); return { error: null }; },
    } } },
  }, { process: { env: { EXPO_PUBLIC_AUTH_REDIRECT_URL: redirect } } });
  assert.equal((await users.resendSignUpVerification(" " + email)).error, null);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].email, email);
  assert.equal(sent[0].type, "signup");
  assert.equal(sent[0].options.emailRedirectTo, redirect);
});

test("saving a receipt from another month reveals the result even if a store filter hid it", async () => {
  const data = sourceModule("src/utils/receipts.ts", {});
  const saved = { id: "1", store_name: "Market", items: [], purchased_on: "2030-01-02", total_cents: 349, currency: "CAD" };
  let receipts = [];
  const h = hookHarness(react => {
    const state = react.useState;
    react.useState = v => state(typeof v === "function" ? v() : v);
    react.createElement = (type, props, ...children) => ({ type, ...props, children: children.flat() });
    const { NativeReceiptsTab } = sourceModule("src/components/nativeApp/receipts/NativeReceiptsTab.tsx", {
      react, "react-native": { TextInput: "Search", Pressable: "Pressable", Text: "Text", View: "View" },
      "../../../hooks/useScopedState": sourceModule("src/hooks/useScopedState.ts", { react }),
      "../../../hooks/useReceipts": () => ({ receipts, refresh: () => { receipts = [saved]; } }),
      "../../../utils/receipts": data, "../../icons/AppIcon": { AppIcon: "Icon" },
      "./ReceiptControls": { ReceiptButton: "Button" }, "./ReceiptEditor": { ReceiptEditor: "Editor" },
      "./ReceiptDetail": { ReceiptDetail: "Detail" }, "./receiptStyles": { rs: {} },
    });
    const { type } = NativeReceiptsTab({ userId: "one" });
    return () => {
      const nodes = [];
      function visit(node) {
        if (!node?.children) return;
        nodes.push(node);
        node.children.forEach(visit);
      }
      visit(type({ userId: "one" }));
      return nodes;
    };
  });
  const find = async test => (await h.render()).find(test);
  (await find(node => node.accessibilityLabel === "Previous month")).onPress();
  (await find(node => node.type === "Search")).onChangeText("missing store");
  (await find(node => node.label === "Enter receipt manually")).onPress();
  (await find(node => node.type === "Editor")).onSaved(saved);
  assert.equal((await find(node => node.type === "Search")).value, "");
  assert.ok(await find(node => node.accessibilityLabel?.startsWith("Market, 2030-01-02")));
  (await find(node => node.label === "View saved receipt")).onPress();
  assert.equal((await find(node => node.type === "Detail")).receipt.id, saved.id);
  h.unmount();
});
