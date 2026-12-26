const test = require("node:test");
const assert = require("node:assert/strict");
const { sourceModule } = require("./helpers/sourceModule.cjs");
const { cleanSearch, normalizeRecentSearches, searchSuggestions } = sourceModule("src/utils/catalogSearch.ts", {});

test("recent searches normalize whitespace, deduplicate newest-first and cap history", () => {
  assert.deepEqual(Array.from(normalizeRecentSearches([" Juice ", "juice", null, "", "Green   onion"])), ["Juice", "Green onion"]);
  assert.deepEqual(Array.from(normalizeRecentSearches({ invalid: true })), []);
  assert.equal(normalizeRecentSearches(Array.from({ length: 20 }, (_, i) => `search ${i}`)).length, 10);
  assert.equal(cleanSearch("x".repeat(100)).length, 80);
});

test("related words come from actual product names including words within a name", () => {
  const results = searchSuggestions(["Orange Juice", "Apple Juice Boxes", "Juicy Jumbo", "Milk"], "jui");
  assert.ok(results.includes("Juice"));
  assert.ok(results.includes("Juice Boxes"));
  assert.ok(results.includes("Juicy Jumbo"));
  assert.ok(!results.includes("Juicer"));
  assert.ok(!results.includes("Milk"));
  assert.equal(results.filter((value) => value.toLowerCase() === "juice").length, 1);
});

test("suggestions handle multiword input, blank queries and an eight-result limit", () => {
  assert.ok(searchSuggestions(["Fresh Green Onion Bunch"], "green on").includes("Green Onion"));
  assert.equal(searchSuggestions(["Milk"], "").length, 0);
  assert.equal(searchSuggestions(["Milk"], "xyz").length, 0);
  assert.ok(searchSuggestions(Array.from({ length: 30 }, (_, i) => `Apple ${i}`), "app").length <= 8);
});

test("suggestions preserve package sizes, Korean names and reversed two-word matches", () => {
  const names = ["Coconut Milk (400 ml)", "Banana Milk (200 ml x 6)", "Milk 200 ml", "Milk (200ml x 6PK)"];
  const suggestions = searchSuggestions(names, "milk");
  for (const name of names) assert.ok(suggestions.includes(name));
  assert.ok(!suggestions.some(label => /Milk \(?\d+(ml)?$/.test(label)));
  assert.ok(searchSuggestions(["우유 (1 L)"], "우유").includes("우유 (1 L)"));
  assert.ok(searchSuggestions(["Peeled Garlic (5 lb)"], "garlic peeled").includes("Peeled Garlic (5 lb)"));
});
