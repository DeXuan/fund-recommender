'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { clsSign, mergeAndDedupe } = require('../news-fetcher.cjs');

const FIXTURE_PARAMS = {
  app: 'CailianpressWeb',
  category: '',
  lastTime: 1700000000,
  os: 'web',
  refresh_type: 1,
  rn: 30,
  sv: '8.4.6',
};

test('clsSign 与招行财联社接口签名算法一致（固定向量）', () => {
  // app=...&category=&lastTime=1700000000&os=web&refresh_type=1&rn=30&sv=8.4.6
  // sha1(query) → md5(hex)
  assert.equal(clsSign(FIXTURE_PARAMS), '6e8409f78b16cd768a56646238d2722e');
});

test('clsSign 参数顺序无关，值变化则签名变化', () => {
  const reordered = {
    sv: '8.4.6', rn: 30, refresh_type: 1, os: 'web',
    lastTime: 1700000000, category: '', app: 'CailianpressWeb',
  };
  assert.equal(clsSign(FIXTURE_PARAMS), clsSign(reordered));
  assert.notEqual(clsSign(FIXTURE_PARAMS), clsSign({ ...FIXTURE_PARAMS, lastTime: 1700000001 }));
});

test('mergeAndDedupe 按标题前 20 字去重，并按时间倒序', () => {
  const mk = (title, timestamp, id) => ({ id, title, timestamp, content: title, source: 'x' });
  const cls = [
    mk('同一个标题重复出现的新闻啊啊啊啊', 300, 'a1'),
    mk('另一条不同的新闻标题内容在这里', 100, 'a2'),
  ];
  const em = [
    mk('同一个标题重复出现的新闻啊啊啊啊', 200, 'b1'),
    mk('第三条新闻标题也不一样的内容', 400, 'b2'),
  ];
  const out = mergeAndDedupe(cls, em);
  assert.equal(out.length, 3);
  assert.deepEqual(out.map((x) => x.id), ['b2', 'a1', 'a2']);
});

test('mergeAndDedupe 最多保留 200 条', () => {
  const items = Array.from({ length: 260 }, (_, i) => ({
    id: String(i), title: `新闻标题-${i}-padding-padding`, timestamp: i, content: '', source: 'x',
  }));
  assert.equal(mergeAndDedupe(items, []).length, 200);
});
test('SSE 连接上限 200：达到上限才拒绝', () => {
  const { shouldRejectSSE, MAX_SSE_CLIENTS } = require('../news-fetcher.cjs');
  assert.equal(MAX_SSE_CLIENTS, 200);
  assert.equal(shouldRejectSSE(0), false);
  assert.equal(shouldRejectSSE(199), false);
  assert.equal(shouldRejectSSE(200), true);
  assert.equal(shouldRejectSSE(201), true);
});
