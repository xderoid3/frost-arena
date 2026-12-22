/* 雪境乱斗 · 部署配置
 * 联机使用公共免费 MQTT-over-WSS 中继（EMQX 公共 Broker），不需要内网穿透或自建服务器。
 * GitHub Pages 负责托管静态页面；房主浏览器作为权威计算端，通过公共中继的房间主题同步状态。
 */
window.FROST_CONFIG = {
  TITLE: '雪境乱斗',
  SUBTITLE: 'FROST ARENA',
  VERSION: '2.10.0',
  PAGES_URL: 'https://xderoid3.github.io/frost-arena/',
  MQTT_URL: 'wss://broker.emqx.io:8084/mqtt',
  MQTT_TOPIC: 'frost-arena/v2/r7k9x3'
};