/* ============================================================
 * 雪境乱斗 · Frost Arena — 账号云存档底层（加密 + 免费云存储）
 * ------------------------------------------------------------
 * 设计目标：在「GitHub Pages 纯静态 + 无自建后端 + 不用内网穿透」
 * 的约束下做跨端登录。
 *
 * 1) 加密：账号密码在本机做 PBKDF2-HMAC-SHA256 派生（默认 6 万次），
 *    得到 encKey(加密) / macKey(校验) / verifier(密码指纹)。
 *    存档用 HMAC-SHA256 计数器模式加密 + Encrypt-then-MAC 校验，
 *    云端只看到密文；服务端没有密码，也无法解密。
 * 2) 存储：MantleDB（mantledb.sh）匿名命名空间，无需注册，CORS 全开，
 *    官方说明「数据不会因闲置被删除」，免费额度 100 条 / 单条 64KB。
 *    条目路径 u/<账号ID>，账号ID = SHA-256(小写账号名) 前 32 位十六进制，
 *    因此任意设备输入「账号 + 密码」即可定位并还原存档。
 * 3) 纯 JS 实现，不依赖 WebCrypto，file:// 里的 WebView 也能用。
 * ============================================================ */
(function (root) {
  'use strict';

  var DEFAULT_CFG = {
    base: 'https://mantledb.sh/v2',
    ns: 'frost-arena-acct-x7k2m',
    key: 'dbdabe4af5bbf0ff52db90042a1d4cffa9625633cab659aabcc271f28e2064b6',
    timeoutMs: 14000,
    iter: 30000,
    tag: 'frost-arena-save-v1'
  };

  /* ---------------- SHA-256 ---------------- */
  var K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }

  function sha256(bytes) {
    var l = bytes.length;
    var total = l + 9;
    var padded = ((total + 63) >> 6) << 6;
    var buf = new Uint8Array(padded);
    buf.set(bytes);
    buf[l] = 0x80;
    var dv = new DataView(buf.buffer);
    var hi = Math.floor(l / 536870912);
    var lo = (l << 3) >>> 0;
    dv.setUint32(padded - 8, hi);
    dv.setUint32(padded - 4, lo);
    var H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    var W = new Uint32Array(64);
    for (var off = 0; off < padded; off += 64) {
      var i;
      for (i = 0; i < 16; i++) W[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var a15 = W[i - 15], a2 = W[i - 2];
        var s0 = (rotr(a15, 7) ^ rotr(a15, 18) ^ (a15 >>> 3)) >>> 0;
        var s1 = (rotr(a2, 17) ^ rotr(a2, 19) ^ (a2 >>> 10)) >>> 0;
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        var ch = ((e & f) ^ ((~e) & g)) >>> 0;
        var t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e;
        e = (d + t1) >>> 0;
        d = c; c = b; b = a;
        a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = new Uint8Array(32);
    for (var j = 0; j < 8; j++) {
      out[j * 4] = (H[j] >>> 24) & 255;
      out[j * 4 + 1] = (H[j] >>> 16) & 255;
      out[j * 4 + 2] = (H[j] >>> 8) & 255;
      out[j * 4 + 3] = H[j] & 255;
    }
    return out;
  }

  function hmacSha256(key, msg) {
    var k = key.length > 64 ? sha256(key) : key;
    var ipad = new Uint8Array(64 + msg.length);
    var opad = new Uint8Array(64 + 32);
    for (var i = 0; i < 64; i++) {
      var kb = i < k.length ? k[i] : 0;
      ipad[i] = kb ^ 0x36;
      opad[i] = kb ^ 0x5c;
    }
    ipad.set(msg, 64);
    opad.set(sha256(ipad), 64);
    return sha256(opad);
  }

  function pbkdf2(password, salt, iter, dkLen) {
    var out = new Uint8Array(dkLen);
    var blocks = Math.ceil(dkLen / 32);
    for (var b = 1; b <= blocks; b++) {
      var block = new Uint8Array(salt.length + 4);
      block.set(salt);
      block[salt.length] = (b >>> 24) & 255;
      block[salt.length + 1] = (b >>> 16) & 255;
      block[salt.length + 2] = (b >>> 8) & 255;
      block[salt.length + 3] = b & 255;
      var u = hmacSha256(password, block);
      var t = new Uint8Array(u);
      for (var n = 1; n < iter; n++) {
        u = hmacSha256(password, u);
        for (var j = 0; j < 32; j++) t[j] ^= u[j];
      }
      var take = Math.min(32, dkLen - (b - 1) * 32);
      out.set(t.subarray(0, take), (b - 1) * 32);
    }
    return out;
  }

  function ctrXor(key, iv, data) {
    var out = new Uint8Array(data.length);
    var block = new Uint8Array(iv.length + 4);
    var counter = 0;
    for (var off = 0; off < data.length; off += 32) {
      block.set(iv);
      block[iv.length] = (counter >>> 24) & 255;
      block[iv.length + 1] = (counter >>> 16) & 255;
      block[iv.length + 2] = (counter >>> 8) & 255;
      block[iv.length + 3] = counter & 255;
      var ks = hmacSha256(key, block);
      var lim = Math.min(32, data.length - off);
      for (var i = 0; i < lim; i++) out[off + i] = data[off + i] ^ ks[i];
      counter++;
    }
    return out;
  }

  /* ---------------- 编码 / 随机 ---------------- */
  function utf8(s) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(s));
    var str = unescape(encodeURIComponent(String(s)));
    var a = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) a[i] = str.charCodeAt(i);
    return a;
  }
  function fromUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(s));
  }
  var B64C = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function b64(bytes) {
    var out = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) {
      var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out += B64C[(n >>> 18) & 63] + B64C[(n >>> 12) & 63] + B64C[(n >>> 6) & 63] + B64C[n & 63];
    }
    var rest = bytes.length - i;
    if (rest === 1) {
      var a = bytes[i] << 16;
      out += B64C[(a >>> 18) & 63] + B64C[(a >>> 12) & 63] + '==';
    } else if (rest === 2) {
      var b2 = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out += B64C[(b2 >>> 18) & 63] + B64C[(b2 >>> 12) & 63] + B64C[(b2 >>> 6) & 63] + '=';
    }
    return out;
  }
  function unb64(str) {
    var s = String(str || '').replace(/[^A-Za-z0-9+/=]/g, '');
    var pad = 0;
    if (s.slice(-2) === '==') pad = 2; else if (s.slice(-1) === '=') pad = 1;
    var len = s.length;
    var bytes = new Uint8Array(Math.max(0, len / 4 * 3 - pad));
    var p = 0;
    for (var i = 0; i < len; i += 4) {
      var c1 = B64C.indexOf(s[i]), c2 = B64C.indexOf(s[i + 1]);
      var c3 = i + 2 < len ? B64C.indexOf(s[i + 2]) : -1;
      var c4 = i + 3 < len ? B64C.indexOf(s[i + 3]) : -1;
      var n = (c1 << 18) | (c2 << 12) | ((c3 < 0 ? 0 : c3) << 6) | (c4 < 0 ? 0 : c4);
      if (p < bytes.length) bytes[p++] = (n >>> 16) & 255;
      if (p < bytes.length) bytes[p++] = (n >>> 8) & 255;
      if (p < bytes.length) bytes[p++] = n & 255;
    }
    return bytes;
  }
  function randBytes(n) {
    var a = new Uint8Array(n);
    var c = root.crypto || (typeof crypto !== 'undefined' ? crypto : null);
    if (c && c.getRandomValues) { c.getRandomValues(a); return a; }
    for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return a;
  }
  function hex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += ('0' + bytes[i].toString(16)).slice(-2);
    return s;
  }

  /* ---------------- 账号派生 ---------------- */
  function normName(name) { return String(name == null ? '' : name).trim(); }
  function accountId(name) {
    return hex(sha256(utf8('frost-arena/acct:' + normName(name).toLowerCase()))).slice(0, 32);
  }
  function deriveKeys(password, saltB64, iter) {
    var salt = unb64(saltB64);
    var it = Math.max(1000, Math.floor(Number(iter) || DEFAULT_CFG.iter));
    var dk = pbkdf2(utf8(password), salt, it, 64);
    var enc = dk.slice(0, 32);
    var mac = dk.slice(32, 64);
    var ver = hmacSha256(mac, utf8('frost-arena/verifier/v1')).slice(0, 16);
    return { enc: enc, mac: mac, ver: ver, iter: it };
  }
  function keysB64(k) { return { enc: b64(k.enc), mac: b64(k.mac), ver: b64(k.ver), iter: k.iter }; }
  function keysFromB64(o) {
    if (!o || !o.enc || !o.mac) return null;
    return { enc: unb64(o.enc), mac: unb64(o.mac), ver: unb64(o.ver || ''), iter: Number(o.iter) || DEFAULT_CFG.iter };
  }

  function sealData(plainObj, keys) {
    var pt = utf8(JSON.stringify({ tag: DEFAULT_CFG.tag, ts: Date.now(), data: plainObj }));
    var iv = randBytes(16);
    var ct = ctrXor(keys.enc, iv, pt);
    var tag = hmacSha256(keys.mac, concat(iv, ct)).slice(0, 16);
    return { iv: b64(iv), ct: b64(ct), tag: b64(tag) };
  }
  function openData(doc, keys) {
    var iv = unb64(doc.iv), ct = unb64(doc.ct), tag = unb64(doc.tag);
    var want = hmacSha256(keys.mac, concat(iv, ct)).slice(0, 16);
    if (!sameBytes(want, tag)) throw err('BAD_TAG', '云端存档校验失败（密码不匹配或数据损坏）');
    var pt = ctrXor(keys.enc, iv, ct);
    var obj;
    try { obj = JSON.parse(fromUtf8(pt)); } catch (e) { throw err('BAD_DATA', '云端存档格式异常'); }
    if (!obj || typeof obj !== 'object') throw err('BAD_DATA', '云端存档格式异常');
    return obj.data;
  }
  function concat(a, b) {
    var out = new Uint8Array(a.length + b.length);
    out.set(a); out.set(b, a.length);
    return out;
  }
  function sameBytes(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }
  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  /* ---------------- 校验 ---------------- */
  var NAME_RE = /^[A-Za-z0-9_\u4e00-\u9fa5-]{2,12}$/;
  function validateName(name) {
    var n = normName(name);
    if (!n) return { ok: false, msg: '请输入账号名' };
    if (n.length < 2) return { ok: false, msg: '账号名至少 2 个字符' };
    if (n.length > 12) return { ok: false, msg: '账号名最多 12 个字符' };
    if (!NAME_RE.test(n)) return { ok: false, msg: '账号名只能用中文、字母、数字、下划线或短横线' };
    return { ok: true, name: n };
  }
  function validatePassword(pwd) {
    var p = String(pwd || '');
    if (p.length < 4) return { ok: false, msg: '密码至少 4 位' };
    if (p.length > 64) return { ok: false, msg: '密码最多 64 位' };
    return { ok: true };
  }

  /* ---------------- 云存储（MantleDB 分片命名空间） ---------------- */
  function cfg() {
    var c = (root.FROST_CONFIG && root.FROST_CONFIG.CLOUD) || {};
    var shards = Array.isArray(c.shards) ? c.shards.filter(function (s) { return s && s.ns && s.key; }) : [];
    return {
      base: c.base || DEFAULT_CFG.base,
      ns: c.ns || DEFAULT_CFG.ns,
      key: c.key || DEFAULT_CFG.key,
      shards: shards,
      timeoutMs: c.timeoutMs || DEFAULT_CFG.timeoutMs,
      iter: c.iter || DEFAULT_CFG.iter,
      tag: DEFAULT_CFG.tag
    };
  }
  // 账号 ID 首位十六进制决定分片，保证同一账号永远落在同一命名空间
  function shardFor(id) {
    var c = cfg();
    if (!c.shards.length) return { ns: c.ns, key: c.key };
    var idx = parseInt(String(id).slice(0, 1) || '0', 16);
    if (isNaN(idx) || idx < 0) idx = 0;
    return c.shards[idx % c.shards.length];
  }
  function entryUrl(id) {
    var sh = shardFor(id);
    return cfg().base + '/' + sh.ns + '/u/' + id;
  }
  function entryKey(id) { return shardFor(id).key; }

  function request(method, url, body, keyOverride) {
    var c = cfg();
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) try { ctrl.abort(); } catch (e) {} }, c.timeoutMs);
    var opts = {
      method: method,
      headers: { 'Content-Type': 'application/json', 'X-Mantle-Key': keyOverride || c.key },
      cache: 'no-store'
    };
    if (ctrl) opts.signal = ctrl.signal;
    if (body !== undefined) opts.body = JSON.stringify(body);
    return fetch(url, opts).then(function (res) {
      return res.text().then(function (txt) {
        var json = null;
        try { json = txt ? JSON.parse(txt) : null; } catch (e) { json = null; }
        return { status: res.status, ok: res.ok, json: json };
      });
    }).then(function (r) {
      clearTimeout(timer);
      return r;
    }, function (e) {
      clearTimeout(timer);
      throw err('NETWORK', '网络不可用');
    });
  }

  function pull(id) {
    return request('GET', entryUrl(id), undefined, entryKey(id)).then(function (r) {
      if (r.status === 404) return { ok: true, found: false, doc: null };
      if (r.ok && r.json) return { ok: true, found: true, doc: r.json };
      if (r.status === 401 || r.status === 403) throw err('DENIED', '云端拒绝访问（服务配置异常）');
      throw err('SERVER', '云端返回异常（' + r.status + '）');
    });
  }
  function push(id, doc) {
    return request('POST', entryUrl(id), doc, entryKey(id)).then(function (r) {
      if (r.ok) return { ok: true };
      if (r.status === 413) throw err('TOO_BIG', '存档太大，超出云端单条限制');
      if (r.status === 429) throw err('RATE', '云端请求太频繁，请稍后再试');
      throw err('SERVER', '云端写入失败（' + r.status + '）');
    });
  }
  function ping() {
    return request('GET', entryUrl('__ping__')).then(function (r) { return { ok: r.ok || r.status === 404, status: r.status }; },
      function () { return { ok: false, status: 0 }; });
  }

  /* ---------------- 导出 ---------------- */
  var api = {
    CFG: DEFAULT_CFG,
    cfg: cfg,
    sha256: sha256,
    sha256Hex: function (s) { return hex(sha256(utf8(s))); },
    hmac: hmacSha256,
    pbkdf2: pbkdf2,
    b64: b64,
    unb64: unb64,
    utf8: utf8,
    fromUtf8: fromUtf8,
    hex: hex,
    randBytes: randBytes,
    normName: normName,
    accountId: accountId,
    deriveKeys: deriveKeys,
    keysB64: keysB64,
    keysFromB64: keysFromB64,
    sealData: sealData,
    openData: openData,
    validateName: validateName,
    validatePassword: validatePassword,
    cloud: { pull: pull, push: push, ping: ping, entryUrl: entryUrl, entryKey: entryKey, shardFor: shardFor }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FrostCloud = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));