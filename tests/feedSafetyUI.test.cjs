const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { sourceModule } = require("./helpers/sourceModule.cjs");

function renderScreen(name, props, data) {
  const layout = ({ children }) => React.createElement("div", null, children);
  const screen = sourceModule("src/components/nativeApp/feed/FeedSafety.tsx", {
    react: React,
    "react-native": {
      Modal: layout,
      ScrollView: layout,
      View: layout,
      Text: layout,
      Pressable: ({ disabled, children }) => React.createElement("button", { disabled }, children),
      Image: () => React.createElement("img", { alt: "review" }),
      StyleSheet: { create: (styles) => styles },
    },
    "react-native-safe-area-context": { SafeAreaView: layout },
    "@tanstack/react-query": { useQuery: () => ({ data }) },
    "../../../shared/design/palette": { marketingPalette: {}, semanticPalette: {} },
    "../../../screens/nativeAppStyles/fonts": { F: {} },
    "../../../services/communityFeed": { reportReasons: { spam: "Spam or scam" } },
  });
  return renderToStaticMarkup(React.createElement(screen[name], props));
}

test("report needs a reason, while an independent block explains its signed-in scope", () => {
  const target = { kind: "comment", id: "c" };
  const report = renderScreen("SafetyForm", { target, mode: "report" });
  assert.match(report, /Report comment/);
  assert.match(report, /Spam or scam/);
  assert.match(report, /Also block this user/);
  assert.match(report, /<button disabled=""><div>Send report/);
  const block = renderScreen("SafetyForm", { target, mode: "block" });
  assert.match(block, /while signed in/);
  assert.doesNotMatch(block, /Send report/);
});

test("only moderators get review actions and approval requires a loaded image", () => {
  const data = {
    blocks: [{ id: "1", label: "Anonymous", created: "2026-12-01" }],
    pending: [],
    queue: null,
  };
  const normal = renderScreen("SafetyCenter", {}, data);
  assert.match(normal, /Unblock/);
  assert.doesNotMatch(normal, /Moderator queue|Suspend author/);
  const review = renderScreen(
    "SafetyCenter",
    {},
    {
      ...data,
      queue: [
        { kind: "post", id: "p", photo: "not-loaded.jpg", reasons: [], submitted: "2026-12-01" },
      ],
    },
  );
  assert.match(review, /Photo unavailable/);
  assert.match(review, /Suspend author/);
  assert.match(review, /<button disabled=""><div>Approve/);
});
