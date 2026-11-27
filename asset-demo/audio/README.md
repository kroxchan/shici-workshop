# 拾瓷工坊声音模块

当前为第十五版：仅“一般”木管品相改为单簧管 F4 持音，增益为 0.16、弱起 70 毫秒，柔化频率 3.6 kHz；其余品相增益仍为 0.11，音频文件保持原样。五档品质全部保留。品相仍在亮相后 0.84 秒起一次音，长度 0.70 秒、亮相 1.54 秒结束。源码、对照及验证见 `local-modules-v15/`；最新试听为 `../拾瓷工坊-木管品相清晰度试听.html`，默认纯音效，含 86 段、木管逐档主句/旧组合/新组合对照及全部 25 组组合。以下为历史说明。

第六版已接入新增模块：清洗水枪、软头胶笔、牛角刮片、细绒布采用四份不同材质循环，统一走本引擎和音效总线，按有效接触、手速、松手控制。四份换装声只在成功改变装备时触发；购买工具先付款声，再延后280毫秒换装声。柜体皮肤成功保存且确有变化时播放换装声；好友榜和好友册打开用卷纸展开声，设置保存用轻点击声。

`reveal-profile.mjs` 按现有品质与品相规则生成声音时序：开门0.12秒、品质0.18秒、品相0.40秒。五档品质分别编配，普品复用原2.15秒温暖钢琴；五档品相逐步增加暖纸微晕、单扫、光弧、双扫、三扫与柔弦。未知品相不推断档位；减少动态效果时仅保留品质完成声。最终拼合后180毫秒预告对应品质的短片段，抛光完成才播放完整亮相。

自动亮相替代原通用完成声，并抑制同刻入藏声。重播只发声音和展示事件，不触发`artifact-recorded`。切页、隐藏、静音和下一次重播都会取消上一段亮相与尚未开始的声音。47项逻辑资源对应46个独立WAV：原26项保持哈希不变，新增21项逻辑资源。制作源码与25组混音电平记录位于 `local-modules-v6/`。打开 `../拾瓷工坊-新模块与分档音效试听.html` 可离线试听25组、四组工具对比和完整动作串联。

```js
WorkshopAudio.friction({kind:'clean',equipped:'watergun',rubbing:true,speed:300,soil:1});
WorkshopAudio.reveal({batchId:'example',grade:3,condition:96,replay:true,reduced:false});
WorkshopAudio.cancelReveal();
```

第五版重做16项动作音效，保留两段钢琴完成提示和八首背景音乐。拼接是短促的断口咬合；归盘是较低的木托轻落加滑停；举牌用硬纸的两段短弹响；成交用重木单击，接三枚铜钱依次滑落；流拍以纸牌缓落收尾。四种连续摩擦分别模拟湿刷、细料、刮片、软布。`local-effects-v5/整套音效检查.json` 记录默认混音电平与关键音效比较。可打开同目录上一级的 `拾瓷工坊-整套音效对比.html`，在相同配乐和相同动作时序下比较新旧四段混音。下文旧版本的材质设计说明保留作历史。

`engine.mjs` 是整个整合 Demo 的唯一发声入口；`integration.mjs` 安装设置、点击、场景音乐路由及页面生命周期；`collection-bridge.js` 把藏品室动作传给父页。`assets/manifest.json` 列出八首背景音乐及 39 项音效逻辑资源，WAV 原文件用于可重复解码与精确循环。

八首背景音乐为分别编写的原创 MIDI 乐谱，使用免费的 GeneralUser GS v2.0.3 乐器采样在本地渲染。各首采用独立旋律和编配；不是现场真人演奏，也没有使用付费 AI 生成。原四首的 MIDI、乐谱数据、制作检查和采样库许可保存在 `local-v3/`，四市场主题的乐谱和制作检查在 `local-markets-v1/`。18 项互动音效中16项为柔和材质数值合成；工序与整件完成提示现为低中音钢琴采样，替代第三版过轻的木碰声。制作记录在 `local-effects-v3/` 与 `local-effects-v4/`。

## 使用

在工作区执行 `node asset-demo/build.mjs`，即可把音频引擎和所有 WAV 素材内嵌到 `拾瓷工坊-原布局素材接入Demo.html`。单文件可离线打开。首页预先创建音频上下文并解码工坊曲；浏览器允许自动播放时直接起乐，限制自动播放时由首次真实触摸或键盘操作解锁，无需进入修复台或设置。尊重已保存的音乐开关与音量。

`window.WorkshopAudio` 提供：

```js
WorkshopAudio.play('click');
WorkshopAudio.play('gavel', {onceKey: 'sale:' + batchId});
WorkshopAudio.friction({kind:'clean',rubbing:true,speed:300,soil:1});
WorkshopAudio.stopFriction();
WorkshopAudio.setPreferences({music:true,sound:true,musicVolume:.3,effectsVolume:.7});
WorkshopAudio.setScene('market'); // workshop / market / collection / auction
WorkshopAudio.setScene('market_M3'); // market_M1 / market_M2 / market_M3 / market_M4
```

声音失败不会中断游戏。业务成功结果应先提交，再播放提示；读档、重复领取、取消和失败不得触发成功音效。父页只接受当前可见藏品室 iframe 的声音消息。

工坊使用 `bgm`，市场使用 `bgm_market`，藏品室使用 `bgm_collection`，拍卖使用 `bgm_auction`。音乐通过同一上下文交叉淡化约 1.2 秒，最多保留一条退出与一条进入的曲目；已离场的异步解码结果不能覆盖最新场景。暂停或返回场景时保存各曲目的播放位置。

其中 `bgm_market` 用于市场导览；进入实际市场后，`market-experience` 的 `data-audio-market` 标记为 M1～M4，对应 `bgm_market_m1`～`bgm_market_m4`。导览时清除标记，选择地图卡片和付费确认不提前换曲；换摊、查看碎片和包裹继续当前市场主题。

连续摩擦收敛高频，拾取、归盘与拼接采用短促阻尼接触；单片洗净使用布面轻收，入藏采用纸页落印；铜钱与领奖使用哑光轻碰，竞价使用举牌木质轻触。工序完成为0.78秒的短钢琴确认，整件完成为2.15秒的钢琴收尾，最高音为F4，混音均方根电平较第三版分别提高约6.6与9dB。没有恢复旧高音铃声。拼接保持0.18秒，吸附后180毫秒内不叠加工序提示。八首音乐和其他16项音效文件不变。

## 电平与偏好

音乐初始音量为 30%，音效为 70%；引擎另有各声音的混音电平，使音乐低于操作提示。连续操作时，音乐平滑降低约 4 dB，完成提示与落槌也会短暂降低音乐。

设置保存在 `shici-audio-v1`。既有 `shici-feedback-v1.sound` 继续兼容；振动与动态效果仍由原模块控制。非布尔值和 NaN/Infinity 不会写入声音偏好，音量限制为 0～1。

`window.__workshopAudio()` 可以查看上下文、音乐实例、已解码素材、摩擦状态及近期播放计数，供调试使用，不参与经营数值或存档判定。
