# 周末探索

想在上海走半天，或去周边城市玩一天？先挑一个喜欢的画面，也可以按预算和天气筛选。

[打开周末探索](https://curforever.github.io/weekend-explorer/) · [上海出门签](https://curforever.github.io/weekend-explorer/shanghai/) · [旅行路线选择器](https://curforever.github.io/weekend-explorer/routes/) · [网页实验室](https://curforever.github.io/web-lab/)

## 选个玩法

| 入口 | 可以做什么 |
| --- | --- |
| [上海出门签](shanghai/) | 在 100 个精选地点中翻签。全部目录有 129 个去处，可以看历史照片、复制地点、查看行程二维码，给想去的地点加星。 |
| [上海探索](routes/index.html) | 按天气、场景、兴趣、预算和人数，在 32 个地点与组合路线中挑选。两份商超清单可勾选并估算花费。 |
| [周末逃离](routes/escape.html) | 10 座城市各有轻松和充实两条路线，附餐饮、活动、雨天安排和人均预算。 |

游览时长只计算在目的地的活动。周边城市的花费区间包含餐饮、活动与杂费，交通和住宿另计。开放情况、票价、图片、评分与排名均为历史参考，行前请查阅各场馆最新公告。

## 带走自己的记录

数据保存在当前浏览器。两件作品各自使用独立的存储键，换设备、切换浏览器或清除网站数据前请分别导出。

- 出门签在「我的出门相册 → 记录与设置 → 备份与恢复」中导出想去清单、到访、短评、照片和步骤勾选。筛选偏好与浏览历史留在原浏览器。
- 选择器在列表页「我的足迹 → 备份与恢复」中导出市内与周边城市的足迹、日期、星级、简评和购物清单。两个模式共用一份备份。
- 打开目标作品并选择「导入预览」。程序会检查作品标识、格式、版本和记录有效性。收藏与已完成项目合并去重，遇到不同的记录请逐项选择。确认后选中的内容才会替换，页面会刷新。
- 写入前自动在当前浏览器留一份操作前的副本。需要回退时选择「恢复副本」并确认。每次操作只保留上次副本，清除站点数据会一并移除。不要把还原副本当成异地备份。
- 导出的是未加密 JSON。文件上限为 8 MB，实际还受浏览器可用空间限制。请妥善保存，避免分享自己的照片和笔记。同一网站来源的脚本可访问共享浏览器存储，请使用可信的部署。

## 本地运行

静态文件可直接部署。进入仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1` 后，在浏览器打开 [本机页面](http://127.0.0.1:8080/)。同时预览两个仓库时可将它们放在同一父目录，在父目录启用本地服务。出门签首次联网打开后会缓存页面和缩略图，未访问过的大图离线时可能仅显示缩略图。

更新内容后运行 `node tests/check.mjs`。修改出门签资源时运行 `node tests/refresh-cache.mjs` 更新缓存标识，再检查目录、详情页和断网打开。

## 代码和素材

本人有权授权的原创代码按 [MIT](LICENSE) 许可提供。照片、字体、地点与商品数据、评分、文本和第三方代码不包含在此授权中。详见 [素材与数据说明](SOURCES.md)、[上海照片署名](shanghai/CREDITS.md) 和 [周边城市照片署名](routes/CREDITS.md)。

## English

[Weekend Explorer](https://curforever.github.io/weekend-explorer/) is a Chinese-language collection of Shanghai outings and day trips to ten nearby cities. [Draw a card](https://curforever.github.io/weekend-explorer/shanghai/) or [filter routes](https://curforever.github.io/weekend-explorer/routes/). Each app stores saved places and notes locally and supports a separate JSON export, preview and restore. The MIT license covers eligible original code only. See [sources and credits](SOURCES.md) for other material.
