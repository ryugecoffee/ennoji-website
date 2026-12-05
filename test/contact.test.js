const test = require('node:test');
const assert = require('node:assert');
const handler = require('../api/contact');

function mockRes() {
  return {
    statusCode: 200, body: null, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
  };
}

process.env.LINE_CHANNEL_ACCESS_TOKEN = 'test-token';
process.env.LINE_USER_ID = 'test-user';

let lineCalls = [];
global.fetch = async (url, opts) => {
  lineCalls.push({ url, body: JSON.parse(opts.body) });
  return { ok: true, text: async () => '' };
};

const base = { name: '山田太郎', tel: '0467-00-0000', email: '', type: 'cemetery' };

test('正当なお問い合わせは LINE に送信される', async () => {
  lineCalls = [];
  const res = mockRes();
  await handler({ method: 'POST', body: { ...base, message: '樹木葬の見学をしたいです。', notSales: true } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(lineCalls.length, 1);
  assert.match(lineCalls[0].body.messages[0].text, /種別：墓地分譲について/);
});

test('確認チェックが無い場合は 400', async () => {
  lineCalls = [];
  const res = mockRes();
  await handler({ method: 'POST', body: { ...base, message: '樹木葬の見学をしたいです。' } }, res);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.body.code, 'not_sales_required');
  assert.strictEqual(lineCalls.length, 0);
});

test('文字列のボディ（"true"）も受け付ける', async () => {
  lineCalls = [];
  const res = mockRes();
  await handler({ method: 'POST', body: JSON.stringify({ ...base, message: '法事の相談です。', notSales: 'true' }) }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(lineCalls.length, 1);
});

test('明らかな営業は 422 で拒否され LINE に送信されない', async () => {
  lineCalls = [];
  const res = mockRes();
  await handler({ method: 'POST', body: { ...base, type: 'other', notSales: true,
    message: '突然のご連絡失礼いたします。SEO対策で検索順位を上位表示させるご提案です。初期費用0円。ご興味がございましたらご連絡ください。配信停止はこちら' } }, res);
  assert.strictEqual(res.statusCode, 422);
  assert.strictEqual(res.body.code, 'sales_detected');
  assert.ok(res.body.categories.includes('seo'));
  assert.strictEqual(lineCalls.length, 0);
});

test('GET は 405', async () => {
  const res = mockRes();
  await handler({ method: 'GET' }, res);
  assert.strictEqual(res.statusCode, 405);
});
