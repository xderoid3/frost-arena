/* 雪境乱斗 · 部署配置
 * 免费公网联机节点：localhost.run SSH 隧道 → 本地 Node 权威服务器（端口 8787）
 * 若隧道重启后域名变化，运行 deploy/update_tunnel.sh 可自动刷新这里的域名并重新部署。
 */
window.FROST_CONFIG = {
  TITLE: '雪境乱斗',
  SUBTITLE: 'FROST ARENA',
  VERSION: '1.0.0',
  PAGES_URL: 'https://xderoid3.github.io/frost-arena/',
  WS_URL: 'wss://fa0268d9463bc7.app.lhr.life/ws',
  HEALTH_URL: 'https://fa0268d9463bc7.app.lhr.life/health',
  TUNNEL_HOST: 'fa0268d9463bc7.app.lhr.life'
};