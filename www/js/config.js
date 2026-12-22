/* 雪境乱斗 · 部署配置（初始/兜底地址）
 * 运行时还会从 GitHub Pages 的 tunnel.json 拉取最新免费隧道域名（隧道重启换域名后 APK 与网页自动跟随）。
 * 本地调试（localhost/127.0.0.1）自动改用 ws://<host>:8787/ws。
 */
window.FROST_CONFIG = {
  TITLE: '雪境乱斗',
  SUBTITLE: 'FROST ARENA',
  VERSION: '1.0.0',
  PAGES_URL: 'https://xderoid3.github.io/frost-arena/',
  WS_URL: 'wss://bab7ad3aef7c60.app.lhr.life/ws',
  HEALTH_URL: 'https://bab7ad3aef7c60.app.lhr.life/health',
  TUNNEL_HOST: 'bab7ad3aef7c60.app.lhr.life'
};