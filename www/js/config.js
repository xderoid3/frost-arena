/* 雪境乱斗 · 部署配置
 * 联机使用公共免费 MQTT-over-WSS 中继（EMQX 公共 Broker），不需要内网穿透或自建服务器。
 * GitHub Pages 负责托管静态页面；房主浏览器作为权威计算端，通过公共中继的房间主题同步状态。
 * 账号云存档使用 MantleDB 匿名命名空间（无需注册、CORS 开放、数据不会因闲置被删除）：
 * 按账号 ID 首位十六进制分 16 个分片，每个分片 100 条配额（合计 1600 个账号 / 16MB），
 * 存档在浏览器端用账号密码派生密钥加密后再上传，云端只保存密文。
 */
window.FROST_CONFIG = {
  TITLE: '雪境乱斗',
  SUBTITLE: 'FROST ARENA',
  VERSION: '2.13.0',
  PAGES_URL: 'https://xderoid3.github.io/frost-arena/',
  MQTT_URL: 'wss://broker.emqx.io:8084/mqtt',
  MQTT_TOPIC: 'frost-arena/v2/r7k9x3',
  CLOUD: {
    base: 'https://mantledb.sh/v2',
    timeoutMs: 14000,
    iter: 30000,
    shards: [
      { ns: 'frost-arena-acc-0-r7k9', key: 'df2a5f5214747dee27ebb558ae0fecfef09c2488d16494b804ae276f26bfe90f' },
      { ns: 'frost-arena-acc-1-r7k9', key: 'dafecb72e4a710f9e1880d394d4f5dda260031870e1664a878f880e4fce83d64' },
      { ns: 'frost-arena-acc-2-r7k9', key: '9ff4480fe508590ddd1ee58dbb03fcc59a067ea3a9ad496039c96ddb6ec220c6' },
      { ns: 'frost-arena-acc-3-r7k9', key: 'a0f32feb8117f872a035d074de5c6d8611e4da7f9b264ed79c239b6fe1e4b3dc' },
      { ns: 'frost-arena-acc-4-r7k9', key: '62999f6a782c52e814aef9d96c9a1ca4f13dba39aa43690c95c0413bc6e9a07b' },
      { ns: 'frost-arena-acc-5-r7k9', key: '9462ff668c86cced82429e43b3ee4ae9e7bb5589b26b8e3742f3e16c96a30e4c' },
      { ns: 'frost-arena-acc-6-r7k9', key: '70c79c01c89bbf72aeecce8d5510de3b7bf5f6a00ed8616cda9932fb1bb25f6d' },
      { ns: 'frost-arena-acc-7-r7k9', key: 'bbd30c6b9259c226094c396e0570f3e85a5a518f07822d06b3f3e5fd18849343' },
      { ns: 'frost-arena-acc-8-r7k9', key: '8a4e9b8dc0e3b584fd600bf534247008049db642b7e856dc00878c3e07b0105f' },
      { ns: 'frost-arena-acc-9-r7k9', key: 'f1c0fbfbbf37b202a5e1150e511629b664842d7c7d2128368d06603ca09dbab3' },
      { ns: 'frost-arena-acc-a-r7k9', key: '5a4800deea8bc7d01fd21489fa8c8874e229b2553640eeaf7516d9e8b671028c' },
      { ns: 'frost-arena-acc-b-r7k9', key: '8c779c9d417915d6b40d32cbc791394d9d8ab0b575f96f1d8726822deb0cd5f0' },
      { ns: 'frost-arena-acc-c-r7k9', key: 'c41b09fc8b962178aef193bd6099675946bbbf0e866f052a002d9fb9f503c2d7' },
      { ns: 'frost-arena-acc-d-r7k9', key: '4c9ff0f2170428b56e21f29cd1e340cd10c627fdfc3bb24019c5c4f7c82c62bc' },
      { ns: 'frost-arena-acc-e-r7k9', key: 'b401a957dab860b07311c2533492373069015c113b420d80eb6086be7daa3746' },
      { ns: 'frost-arena-acc-f-r7k9', key: '301770be6d332d2ff92c57d129b995153a99b4c1988150f0268f15c71b5ae47f' }
    ]
  }
};
