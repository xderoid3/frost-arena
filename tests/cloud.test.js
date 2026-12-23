/* 雪境乱斗 · 账号云存档加密自测（node tests/cloud.test.js）
 * 覆盖：SHA-256 / HMAC / PBKDF2 标准向量、Base64 往返、密钥派生确定性、
 *       加密-解密往返、错误密码与篡改拒绝、账号 ID 派生、账号名与密码校验规则、
 *       云存档条目结构（云端只有密文）、跨境同步的文档往返。
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// 把浏览器端的 config.js 注入成全局配置（Node 里没有 window）
const fakeWindow = {};
new Function('window', fs.readFileSync(path.join(__dirname, '../www/js/config.js'), 'utf8'))(fakeWindow);
globalThis.FROST_CONFIG = fakeWindow.FROST_CONFIG;

const Cloud = require('../www/js/cloud.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS  ' + name); }
  catch (e) { console.error('  FAIL  ' + name + '\n' + (e.stack || e)); process.exitCode = 1; }
}

console.log('== 哈希与派生 ==');
test('SHA-256 标准向量（abc / 空串 / UTF-8 长文本）', () => {
  assert.strictEqual(Cloud.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.strictEqual(Cloud.sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  const long = '雪境乱斗'.repeat(300);
  assert.strictEqual(Cloud.sha256Hex(long), crypto.createHash('sha256').update(Buffer.from(long, 'utf8')).digest('hex'));
});
test('SHA-256 跨块边界（55/56/64/65/119/120 字节）与 node 一致', () => {
  [55, 56, 63, 64, 65, 119, 120, 200].forEach((n) => {
    const s = 'a'.repeat(n);
    assert.strictEqual(Cloud.sha256Hex(s), crypto.createHash('sha256').update(s).digest('hex'), '长度 ' + n);
  });
});
test('HMAC-SHA256 与 node 一致（含超 64 字节密钥）', () => {
  ['k', 'key-32-bytes-long-0123456789abcd', 'x'.repeat(100)].forEach((k) => {
    const mine = Cloud.hex(Cloud.hmac(Cloud.utf8(k), Cloud.utf8('frost-arena')));
    const ref = crypto.createHmac('sha256', Buffer.from(k, 'utf8')).update('frost-arena').digest('hex');
    assert.strictEqual(mine, ref, '密钥长度 ' + k.length);
  });
});
test('PBKDF2-HMAC-SHA256 与 node 一致（32 / 64 字节输出）', () => {
  const salt = Cloud.utf8('salt-bytes');
  [32, 64].forEach((len) => {
    const mine = Buffer.from(Cloud.pbkdf2(Cloud.utf8('p@ssw0rd'), salt, 1000, len));
    const ref = crypto.pbkdf2Sync('p@ssw0rd', Buffer.from(salt), 1000, len, 'sha256');
    assert.ok(mine.equals(ref), 'dkLen ' + len);
  });
});

console.log('\n== 编码 ==');
test('Base64 往返（0~64 字节全覆盖）', () => {
  for (let n = 0; n <= 64; n++) {
    const raw = Cloud.randBytes(n);
    const back = Cloud.unb64(Cloud.b64(raw));
    assert.strictEqual(back.length, n, '长度 ' + n);
    assert.ok(Buffer.from(back).equals(Buffer.from(raw)), '内容 ' + n);
  }
});
test('Base64 结果与 node 一致', () => {
  const raw = Cloud.utf8('雪境乱斗 Frost Arena');
  assert.strictEqual(Cloud.b64(raw), Buffer.from(raw).toString('base64'));
});
test('UTF-8 中文往返', () => {
  const s = '尸变剑士1.0 ASD 研究体 · 黑暗半固体';
  assert.strictEqual(Cloud.fromUtf8(Cloud.utf8(s)), s);
});

console.log('\n== 账号密钥 ==');
test('同一密码同一盐派生结果确定（enc / mac / ver）', () => {
  const salt = Cloud.b64(Cloud.randBytes(16));
  const a = Cloud.deriveKeys('abcd1234', salt, 3000);
  const b = Cloud.deriveKeys('abcd1234', salt, 3000);
  assert.ok(Buffer.from(a.enc).equals(Buffer.from(b.enc)));
  assert.ok(Buffer.from(a.mac).equals(Buffer.from(b.mac)));
  assert.ok(Buffer.from(a.ver).equals(Buffer.from(b.ver)));
  assert.strictEqual(a.enc.length, 32);
  assert.strictEqual(a.ver.length, 16);
});
test('不同密码 / 不同盐派生出的密钥与指纹不同', () => {
  const s1 = Cloud.b64(Cloud.randBytes(16)), s2 = Cloud.b64(Cloud.randBytes(16));
  const k1 = Cloud.deriveKeys('abcd1234', s1, 3000);
  const k2 = Cloud.deriveKeys('abcd1234', s2, 3000);
  const k3 = Cloud.deriveKeys('abcd1235', s1, 3000);
  assert.ok(!Buffer.from(k1.enc).equals(Buffer.from(k2.enc)), '换盐应换密钥');
  assert.ok(!Buffer.from(k1.ver).equals(Buffer.from(k3.ver)), '换密码应换指纹');
});
test('keysB64 / keysFromB64 往返', () => {
  const k = Cloud.deriveKeys('abcd1234', Cloud.b64(Cloud.randBytes(16)), 3000);
  const back = Cloud.keysFromB64(Cloud.keysB64(k));
  assert.ok(Buffer.from(back.enc).equals(Buffer.from(k.enc)) && Buffer.from(back.mac).equals(Buffer.from(k.mac)));
  assert.strictEqual(Cloud.keysFromB64(null), null);
});

console.log('\n== 存档加解密 ==');
function makeDoc(save, pwd) {
  const salt = Cloud.b64(Cloud.randBytes(16));
  const keys = Cloud.deriveKeys(pwd, salt, 3000);
  const sealed = Cloud.sealData(save, keys);
  return {
    v: 1, app: 'frost-arena', name: '测试账号', salt: salt, iter: 3000,
    ver: Cloud.b64(keys.ver), iv: sealed.iv, ct: sealed.ct, tag: sealed.tag, ts: Date.now()
  };
}
const SAMPLE = {
  version: 1, gold: 12345, materials: { '装甲': 2, '黑暗半固体': 1 },
  unlocked: ['archer', 'swordsman', 'vanguard', 'snowman', 'armor', 'lava', 'zombie'],
  lineup: ['zombie', 'lava'], rebirths: 3, name: '雪鸮', stats: { runs: 9, kills: 120 },
  equipment: new Array(20).fill({ uid: 'u1', tplId: 't1' })
};

test('加密-解密往返（含中文、材料、装备大对象）', () => {
  const doc = makeDoc(SAMPLE, 'abcd1234');
  const keys = Cloud.deriveKeys('abcd1234', doc.salt, doc.iter);
  assert.deepStrictEqual(Cloud.openData(doc, keys), SAMPLE);
});
test('云端条目里没有明文进度（只有密文与盐）', () => {
  const doc = makeDoc(SAMPLE, 'abcd1234');
  const raw = JSON.stringify(doc);
  assert.ok(raw.indexOf('12345') < 0 && raw.indexOf('雪鸮') < 0 && raw.indexOf('黑暗半固体') < 0, '不应出现明文');
  assert.ok(doc.ct && doc.iv && doc.tag && doc.salt && doc.ver, '应包含 iv/ct/tag/salt/ver');
});
test('密码错误解不开（校验失败）', () => {
  const doc = makeDoc(SAMPLE, 'abcd1234');
  const wrong = Cloud.deriveKeys('abcd1235', doc.salt, doc.iter);
  assert.notStrictEqual(Cloud.b64(wrong.ver), doc.ver, '指纹不同');
  assert.throws(() => Cloud.openData(doc, wrong), (e) => e.code === 'BAD_TAG');
});
test('密文被篡改会被 MAC 拒绝', () => {
  const doc = makeDoc(SAMPLE, 'abcd1234');
  const keys = Cloud.deriveKeys('abcd1234', doc.salt, doc.iter);
  const ct = Cloud.unb64(doc.ct); ct[0] ^= 0xff;
  const bad = Object.assign({}, doc, { ct: Cloud.b64(ct) });
  assert.throws(() => Cloud.openData(bad, keys), (e) => e.code === 'BAD_TAG');
});
test('每次加密的 IV 不同（同样的存档两次密文不同）', () => {
  const k = Cloud.deriveKeys('abcd1234', 'c2FsdA==', 3000);
  const a = Cloud.sealData(SAMPLE, k), b = Cloud.sealData(SAMPLE, k);
  assert.notStrictEqual(a.iv, b.iv);
  assert.notStrictEqual(a.ct, b.ct);
});

console.log('\n== 账号标识与校验 ==');
test('账号 ID 由账号名派生：大小写与首尾空格不敏感', () => {
  assert.strictEqual(Cloud.accountId('SnowMan'), Cloud.accountId('snowman'));
  assert.strictEqual(Cloud.accountId('  雪鸮 '), Cloud.accountId('雪鸮'));
  assert.strictEqual(Cloud.accountId('雪鸮').length, 32);
  assert.ok(/^[0-9a-f]{32}$/.test(Cloud.accountId('雪鸮')));
  assert.notStrictEqual(Cloud.accountId('a1'), Cloud.accountId('a2'));
});
test('账号名校验：2-12 字，中文/字母/数字/下划线/短横线', () => {
  assert.ok(Cloud.validateName('ab').ok);
  assert.ok(Cloud.validateName('雪鸮').ok);
  assert.ok(Cloud.validateName('snow_01').ok);
  assert.ok(Cloud.validateName('a-b').ok);
  assert.ok(!Cloud.validateName('').ok);
  assert.ok(!Cloud.validateName('a').ok);
  assert.ok(!Cloud.validateName('x'.repeat(13)).ok);
  assert.ok(!Cloud.validateName('bad name').ok);
  assert.ok(!Cloud.validateName('名字!').ok);
  assert.ok(Cloud.validateName('  雪鸮  ').name === '雪鸮', '应去掉首尾空格');
});
test('密码校验：4-64 位', () => {
  assert.ok(Cloud.validatePassword('1234').ok);
  assert.ok(!Cloud.validatePassword('123').ok);
  assert.ok(Cloud.validatePassword('x'.repeat(64)).ok);
  assert.ok(!Cloud.validatePassword('x'.repeat(65)).ok);
  assert.ok(!Cloud.validatePassword('').ok);
});
test('云条目 URL 由账号 ID 决定（跨端可定位）并落在固定分片', () => {
  const id = Cloud.accountId('雪鸮');
  const url = Cloud.cloud.entryUrl(id);
  assert.ok(url.indexOf('/u/' + id) > 0, 'URL 应含账号 ID：' + url);
  const sh = Cloud.cloud.shardFor(id);
  assert.ok(url.indexOf(sh.ns) > 0, 'URL 应含分片命名空间');
  assert.ok(sh.key && sh.key.length >= 32, '分片应带访问密钥');
  // 同一账号多次调用分片稳定
  assert.strictEqual(Cloud.cloud.shardFor(id).ns, sh.ns);
});
test('16 个分片按账号 ID 首位十六进制均匀分配（容量 1600 账号）', () => {
  const c = Cloud.cfg();
  assert.strictEqual(c.shards.length, 16, '应有 16 个分片');
  const seen = new Set();
  for (let i = 0; i < 16; i++) {
    const id = i.toString(16) + '0123456789abcdef0123456789abcde';
    const sh = Cloud.cloud.shardFor(id);
    seen.add(sh.ns);
    assert.strictEqual(sh.ns, c.shards[i].ns, '首位 ' + i.toString(16) + ' 应落在第 ' + i + ' 个分片');
  }
  assert.strictEqual(seen.size, 16, '16 个分片都被使用');
  assert.strictEqual(new Set(c.shards.map((s) => s.key)).size, 16, '各分片密钥不同');
});

console.log('\n通过 ' + passed + ' 项测试');