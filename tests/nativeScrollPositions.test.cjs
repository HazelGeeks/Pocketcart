const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function scrollHarness() {
  let cursor = 0; const refs = [];
  const react = { useRef(v) { const index = cursor++; refs[index] ??= { current: v }; return refs[index]; }, useCallback(fn) { return fn; } };
  const mod = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/hooks/useNativeDetailScroll.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, { exports: mod.exports, require: () => react });
  return key => { cursor = 0; return mod.exports.default(key); };
}
test('route scroll positions are isolated and restored without cross-page leakage', () => {
  const render = scrollHarness();
  render('home:query').recordOffset(750);
  assert.equal(render('detail:1').initialOffset, 0);
  render('detail:1').recordOffset(300);
  assert.equal(render('shopping').initialOffset, 0);
  render('shopping').recordOffset(-30);
  assert.equal(render('shopping').initialOffset, 0);
  assert.equal(render('home:query').initialOffset, 750);
  assert.equal(render('home:new-filter').initialOffset, 0);
  assert.equal(render('detail:1').initialOffset, 300);
});

test('reopening a survey starts at the first question and preserves the underlying page', () => {
  for (const [page, survey] of [['detail:1', 'more:personalize'], ['more:settings', 'more:editPreferences']]) {
    const render = scrollHarness();
    render(page).recordOffset(320);
    render(survey).recordOffset(900);
    assert.equal(render(page).initialOffset, 320);
    assert.equal(render(survey).initialOffset, 0);
  }
});
