'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { deriveRule } = require('../../scripts/derive-cmb-redeem-rules.cjs');

test('从名称中解析持有天数', () => {
  assert.equal(deriveRule('招银理财招睿添金14天持有期8号'), '持有14天后每日可赎');
  assert.equal(deriveRule('招银理财招睿丰和7天滚动持有1号'), '持有7天后每日可赎');
  assert.equal(deriveRule('中银理财-稳富（7天持有期）宁享版'), '持有7天后每日可赎');
  assert.equal(deriveRule('某产品（14天最低持有）D'), '持有14天后每日可赎');
  assert.equal(deriveRule('某产品（360天最低持有）D'), '持有360天后每日可赎');
});

test('不会把期号误当持有天数', () => {
  // 「持有期8号」中的 8 后面不是天/日，必须保持无法判定
  assert.equal(deriveRule('招银理财招睿添富8号'), null);
  assert.equal(deriveRule('信银理财安盈象持有期333号理财产品'), null);
});

test('中文数字/无期限信息的产品不臆造规则', () => {
  assert.equal(deriveRule('信银理财安盈象固收稳利持有期十四天持有期333号'), null);
  assert.equal(deriveRule('中银理财-悦享天添7号'), null);
  assert.equal(deriveRule(''), null);
  assert.equal(deriveRule(null), null);
});

test('周期性产品按周期归类', () => {
  assert.equal(deriveRule('浦银理财季季鑫最短持有期77号'), '每季可赎');
  assert.equal(deriveRule('某产品双周鑫最短105号'), '持有7天后每日可赎');
  assert.equal(deriveRule('某产品双月鑫最短21号'), '持有60天后每日可赎');
  assert.equal(deriveRule('某产品月月鑫最短145号'), '持有30天后每日可赎');
  assert.equal(deriveRule('某日开产品'), '每日可赎');
  assert.equal(deriveRule('某产品3个月滚动持有'), '每3个月可赎');
});

test('自然日优先于普通天', () => {
  assert.equal(deriveRule('某产品90个自然日持有'), '持有90个自然日后每日可赎');
});