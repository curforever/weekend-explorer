(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OutingFeed = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const HISTORY_KEY = 'curforever.weekend-explorer.history.v1';
  // Editorial labels summarize existing guide steps; details keep all conditions.
  const highlights = {"mall-wanda":["奥乐齐采购","吃顿喜欢的","看场电影"],"mall-wanduhui":["超盒算NB","小份采购","吃饭或电影"],"spot-gucun":["草坪放空","林荫散步","顺路补给"],"spot-chia":["吃饭补给","逛科教文化","顺路顾村"],"spot-songnan":["主步道散步","沿街补给","结束散步"],"spot-miaohang":["骑行到园","随意走走","顺路吃饭"],"spot-wisdom":["工业建筑","3D打印主题","集装箱空间"],"spot-binjiang":["江边散步","开阔江景","留意风力"],"spot-songhu":["抗战史展","临江公园","慢走收尾"],"spot-longhu":["正餐或电影","挑店逛逛","雨天室内"],"spot-glass":["玻璃艺术","慢看展厅","先查票务"],"spot-banshan":["老厂房建筑","展览或市集","一小时轻逛"],"spot-wusong":["湿地步道","沿江慢走","留足半天"],"spot-gonghe":["滨水散步","停留片刻","顺路万渡汇"],"route-sh-hp":["老城厢","豫园外围","尝份小吃"],"route-sh-hk":["鲁迅公园","甜爱路","多伦路"],"route-sh-jd":["南翔老街","古猗园","南翔印象城"],"route-sh-pudong-museum":["当期艺术展","光影展厅","镜厅"],"route-sh-yangpu-ride":["滨江骑行","工业遗存","地铁接驳"],"walk-aquarium-lujiazui":["水族馆主线","陆家嘴短走","商场补给"],"walk-metrocity-yongpingli":["美罗城吃饭","衡山路","永平里短走"],"walk-sml-sinan":["日月光吃饭","思南街区","不赶场慢逛"],"spot-gongjiang-night-market":["夜市小吃","沿街餐饮","超市补给"],"spot-banana-climbing-kerry":["热身签到","新手抱石","休息补水"],"spot-zuishe-longemont":["先确认门店","按菜量点单","热菜配主食"],"spot-shanghai-happy-valley":["挑项目玩","先看等候","园内短休"],"corner-postal":["邮运模型","邮票展厅","明信片体验"],"corner-duolun":["当期展览","细看作品","顺走多伦路"],"corner-tushanwan":["牌楼与宝塔","木作工艺","工艺教育史"],"corner-type":["字体字稿","印刷实物","找笔画细节"],"corner-glasses":["旧式眼镜","材料与造型","光学展品"],"corner-textile":["纺织机器","织物纹样","苏州河短走"],"corner-symphony":["花园洋房","乐谱与唱片","先预约入馆"],"corner-huashan":["国货老包装","品牌设计","预约后参观"],"corner-zhu":["当期画展","色彩笔触","梅花草堂"],"corner-liuhai":["山水与油画","近看笔触","海粟绿地"],"corner-chengshifa":["人物画","衣纹神态","建筑外观"],"corner-hantianheng":["篆刻印面","文房器物","旧工业空间"],"corner-railway":["院内机车","老车票","铁路记忆"],"corner-telecom":["电报设备","老电话","通信变迁"],"corner-craft":["木雕刺绣","玉雕细节","历史建筑"],"corner-industry":["苏州河工业史","旧厂房","实物与复原"],"corner-jiuzi":["弄堂游戏雕塑","苏州河步道","桥边取景"],"corner-zhouqiao":["法华塔周边","老街水巷","尝份小吃"],"corner-jiangwan":["体育场建筑","入口线条","公共区域散步"],"corner-duoyun":["戏剧书架","电影与舞台","街景短走"],"new-natural":["生命长河","非洲狮标本","主题展区"],"new-westbund":["当期艺术展","预约导览","滨江短走"],"new-ifc":["品牌橱窗","逛两层好店","陆家嘴商圈"],"new-qiantan":["石区与木区","开放式建筑","挑店吃饭"],"new-gateway":["品牌陈列","生活方式店","徐家汇短走"],"new-lavenue":["街角建筑","逛两层好店","坐下喝一杯"],"new-takashimaya":["食品区","生活用品","小份采购"],"new-taikoohui":["挑一家好店","中庭展示","街区短走"],"new-plaza":["南京西路","品牌橱窗","餐饮小憩"],"new-iapm":["选两家店","挑顿好饭","淮海路短走"],"new-thousandtrees":["滨河建筑全景","河边慢走","顺路M50"],"new-zhongshan":["草坪树荫","长椅放空","看看城市日常"],"new-gongqing":["林间步道","水面倒影","小火车可选"],"new-fuxing":["花坛园路","树荫停留","顺走思南路"],"new-jinganpark":["池水回廊","八景园细节","树影慢拍"],"new-peace":["综合馆选书","坐下读一会","公园散步"]};
  const brief = card => card.picks?.length === 3 ? card.picks.map(p => p.label) : highlights[card.id] || (card.tags || []).filter(s => s.length <= 12).slice(0, 3);
  function createDeck(cards, resumeId, random = Math.random) {
    const deck = [...new Map(cards.filter(c => c.available && c.photo?.path).map(c => [c.id, c])).values()];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const resumed = deck.findIndex(c => c.id === resumeId);
    // Missing-photo guides stay in the catalog/history, not the photo deck.
    const index = resumed >= 0 ? resumed : 0;
    return index > 0 ? [...deck.slice(index), ...deck.slice(0, index)] : deck;
  }
  function cleanHistory(raw, cards) {
    if (!Array.isArray(raw)) return [];
    const ids = new Set(cards.filter(c => c.available).map(c => c.id)), seen = new Set();
    return raw.filter(v => v && ids.has(v.id) && Number.isFinite(v.seenAt) && v.seenAt > 0)
      .sort((a, b) => b.seenAt - a.seenAt)
      .filter(v => !seen.has(v.id) && seen.add(v.id)).slice(0, 100).map(v => ({ id: v.id, seenAt: v.seenAt }));
  }
  function remember(history, id, cards, now = Date.now()) {
    if (!cards.some(c => c.available && c.id === id)) return cleanHistory(history, cards);
    return cleanHistory([{ id, seenAt: now }, ...history.filter(v => v.id !== id)], cards);
  }
  function photos(card) { return [...new Map([card?.photo, ...(card?.gallery || [])].filter(Boolean).map(p => [p.path,p])).values()].slice(0,5); }
  function gesture(dx,dy) { if(Math.max(Math.abs(dx),Math.abs(dy))<10)return '';if(Math.abs(dx)>Math.abs(dy)*1.2)return 'x';if(Math.abs(dy)>Math.abs(dx)*1.2)return 'y';return ''; }
  function enough(distance,elapsed,size=320) { return Math.abs(distance)>Math.min(80,size*.22)||(Math.abs(distance)>28&&Math.abs(distance)/Math.max(1,elapsed)>.55); }
  return { HISTORY_KEY, createDeck, cleanHistory, remember, brief, photos, gesture, enough };
});
