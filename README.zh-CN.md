<div align="center">

<img src="https://pokecatch-online.app/assets/items/mystery-egg.png" width="88" alt="神秘蛋">

# 孵蛋观星

**蛋还没生出来，就能看到它的蛋号、种类和异色概率。**

[Poke'Catch](https://pokecatch-online.app/) 培育屋助手油猴脚本。只读，不改存档。

[English](README.md) · **简体中文**

<br>

[![安装孵蛋观星](https://img.shields.io/badge/%E5%AE%89%E8%A3%85-%E5%AD%B5%E8%9B%8B%E8%A7%82%E6%98%9F-f4c430?style=for-the-badge&logo=tampermonkey&logoColor=f4c430&labelColor=1c2030)](https://raw.githubusercontent.com/SeaL773/pokecatch-egg-stargazing/main/pokecatch-egg-stargazing.user.js)

![Tampermonkey](https://img.shields.io/badge/Tampermonkey-%E6%94%AF%E6%8C%81-45c4d9?style=flat-square)
![Violentmonkey](https://img.shields.io/badge/Violentmonkey-%E6%94%AF%E6%8C%81-45c4d9?style=flat-square)
![存档只读](https://img.shields.io/badge/%E5%AD%98%E6%A1%A3-%E5%8F%AA%E8%AF%BB-8b7be8?style=flat-square)
[![License](https://img.shields.io/github/license/SeaL773/pokecatch-egg-stargazing?style=flat-square&color=6b7594)](LICENSE)

<br>

<img src="docs/panel-zh.png" width="344" alt="孵蛋观星面板：孵化器、下一颗、下一只异色和接下来 60 颗蛋">

<sub>演示：培育屋里放了百变怪和异色喷火龙。</sub>

</div>

---

## 安装

1. 先装一个油猴管理器：[Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)。
2. 点击 **[安装孵蛋观星](https://raw.githubusercontent.com/SeaL773/pokecatch-egg-stargazing/main/pokecatch-egg-stargazing.user.js)**，在管理器弹出的页面里确认安装。
3. 打开 [Poke'Catch](https://pokecatch-online.app/)，**安装或更新后请刷新页面**。只有版本检查通过后，右下角才会出现蛋形按钮。

之后的更新由管理器自动拉取。

> [!TIP]
> Chrome 或 Edge 装完没反应的话，打开扩展的详情页，开启 **允许用户脚本**（Allow User Scripts）。

## 面板内容

| 区域 | 显示 |
| --- | --- |
| **孵化器** | 孵化器里的每颗蛋：会孵出什么、蛋号、异色状态、还剩多久。 |
| **下一颗** | 培育屋要生的下一颗蛋、里面是什么宝可梦、由哪只父母生。 |
| **下一只异色** | 按现在的培育屋配置，本地异色公式判为异色的下一颗蛋是几号、还要再生几颗。 |
| **接下来 60 颗** | 之后 60 个蛋号的格子，按异色档位上色。带星标的蛋按现在的配置在公式下是异色。 |
| **服务器对照** | 仅限绑定账号的存档：你孵出的宝可梦里，服务器给出的异色结果与本地公式是否一致。 |

只有孵化器里某颗蛋的结果已经确定是异色时，右下角的蛋形按钮才会亮起星标：要么服务器已经给出结果，要么是未绑定账号的存档在本地抽签。拖动标题栏可以移动面板，顶栏可以在 **中** 和 **EN** 之间切换。

## 服务器孵蛋

从游戏 v0.5.192 起，绑定账号的存档在开蛋时由服务器决定带编号的蛋是不是异色。脚本无法提前知道服务器的规则，所以对绑定账号的存档：

- 面板顶部显示提示，所有异色标记都标为本地公式预测（「预测异色」/「预测普通」），不保证结果；
- 只有游戏已经存下服务器对某颗蛋的结果后，孵化器里才显示「异色」或「普通」；
- 把服务器孵出的每只宝可梦和本地公式对照。游戏会在孵出的宝可梦上保留蛋号，所以对照只需要读存档；脚本从不开蛋，也不访问服务器；
- 一旦有一只服务器结果和公式不符，就停用全部异色预测，并列出不一致的记录。

连续一致只是证据，不是证明：服务器随时可能改规则。真正有信息量的是公式判为异色的那些蛋；大多数蛋在任何合理规则下都是普通，普通结果一致说明不了多少。被游戏转成糖果的重复宝可梦不会进入存档，无法对照。未绑定账号的存档和本地孵化仍然使用本地公式，面板里的「本地孵化对照」一行就是这组对照。

游戏 v0.5.1922 修复了两处孵蛋计时问题：短暂断线后，已到时间的蛋不再受云存档重试退避的等待限制；长时间离线回来后，新补出的蛋需要正常孵化四小时，不再一出现就能立即孵化。这不代表可以提前知道绑定账号的异色结果，也不免除等待服务器答复。插件直接读取每颗蛋保存的 `laidAt` 和 `hatchAt` 显示进度与倒计时；「可孵化」仅表示孵化时间已到，不代表服务器已批准开蛋。

## 异色档位

格子和下方汇总栏都用这套颜色。档位描述的是本地公式；绑定账号的存档请看[服务器孵蛋](#服务器孵蛋)。

| 档位 | 骰值低于 | 什么情况下是异色 |
| --- | :---: | --- |
| ![必中](https://img.shields.io/badge/%E5%BF%85%E4%B8%AD-f4c430?style=flat-square) | 1/512 | 不管父母是谁都是异色。 |
| ![喂果](https://img.shields.io/badge/%E5%96%82%E6%9E%9C-8b7be8?style=flat-square) | 1/256 | 百变怪吃了靛莓果。 |
| ![异色父母](https://img.shields.io/badge/%E5%BC%82%E8%89%B2%E7%88%B6%E6%AF%8D-45c4d9?style=flat-square) | 1/16 | 生这颗蛋的父母是异色。异色百变怪不算。 |
| ![父母+果](https://img.shields.io/badge/%E7%88%B6%E6%AF%8D%2B%E6%9E%9C-%20-45c4d9?style=flat-square&labelColor=8b7be8) | 1/8 | 异色父母 **加上** 靛莓果。 |

汇总栏列出每个档位接下来的三个蛋号，方便提前规划。

## 原理

Poke'Catch 生蛋不用 `Math.random()`。每颗蛋都有一个递增的编号 `k`，游戏的本地公式是由你的训练家 ID 和这个编号算出的确定性哈希：

```text
roll   = hash(trainer | "egg" | k | 0)    roll < rate 就是异色
parent = hash(trainer | "egg" | k | 1)    决定第 k 颗蛋由培育屋里哪只宝可梦生

rate   = 1/512                            基础概率
       = 1/16                             生蛋的父母是异色
       x 2                                百变怪的靛莓果次数还没用完
```

结果只取决于你是谁、这颗蛋排到几号，所以脚本在本地重放同一个哈希就能往后看。孵出的种类是生蛋父母往回推到你已解锁地区里最早的进化前形态，和游戏的算法一致。生蛋时的父母和种类仍然这样决定；绑定账号的存档只是把异色结果交给了服务器。

**规划技巧：** 百变怪永远不会是生蛋的那一方。把一只异色宝可梦和百变怪放在一起，所有蛋都由它来生，于是每个「异色父母」蛋号在本地公式下都是异色。对绑定账号的存档，这仍然只是预测，要等服务器对照里出现异色一致的记录才有佐证。

## 隐私

- **存档只读。** 从 `localStorage` 读取存档，从不写入。
- **只用自己的键。** 面板语言、位置、开关状态、缓存的名字列表和服务器对照记录存在 `eggq-*` 键下。对照记录为每只服务器孵出的宝可梦保留一条（蛋号、种类、预测与实际是否异色），放生或交易后对照结果仍在。
- **账号键只看有没有。** 为判断存档是否绑定账号，脚本只检查游戏的 `pokecatch-cloud-user` 和 Supabase 登录键是否存在，不保存、不显示、不发送它们的值。
- **不连第三方。** 宝可梦名字取自游戏站点自己的语言包。没有统计，没有外部请求。
- **范围受限。** `@grant none`，只在 `pokecatch-online.app` 和 `pokecatch-online.pages.dev` 上运行。
- **保留浏览器原生函数。** 不替换浏览器函数，也不修改游戏的检查逻辑。

## 说明

- **v1.4.1 兼容更新。** 对比游戏 v0.5.1922 与 v0.5.1921 后，本地哈希、父母与种类规则、异色概率、服务器结果字段和本地存档格式仍与插件 v1.4.0 兼容。此次仅需更新插件版本号和已验证构建门禁，预测与显示逻辑不变。本地公式预测仍与存下的服务器结果分开显示。本次兼容审查不保证不会被检测或受到账号处罚。
- **版本保护（自 v1.3.5 起）。** 脚本只在顶层页面、于 `document-start` 启动，用 `MutationObserver` 等待实际的外部主脚本插入，最多等 3 分钟。如果游戏自己的脚本预加载列表已显示是别的主脚本或构建，会立即停用。没有游戏启动脚本的页面（如隐私页）会静默跳过。仅对已验证的游戏 **v0.5.1922** 启用：`window.BUILD === '01dd294b96'`，且主脚本为 `https://pokecatch-online.app/bundle/app.f0f2fa4e23.js`（无查询参数或仅 `?r=01dd294b96`）。通过前不创建插件全局变量、不访问存储、不显示界面。
- **无法确认就停用。** 启动时主脚本已存在（注入过晚）、构建标识缺失或不匹配、主脚本 URL 未知或等待超时，都会保持停用：不显示按钮或面板，仅在控制台输出中英双语警告说明原因。安装后请刷新；游戏后续更新需要脚本适配，没有手动放行开关。版本检查不发起网络请求，也不缓存版本。
- **只核对元数据，不验证响应内容。** 检查的是构建标识和脚本 URL/哈希元数据，不对实际执行的响应字节做密码学验证。如果服务端替换内容却保留相同文件名和 `BUILD`，无法检测。
- 预测沿用已验证游戏版本的本地培育屋规则。如果未绑定账号的存档和预测对不上，请[提 issue](https://github.com/SeaL773/pokecatch-egg-stargazing/issues)。
- 旧版本游戏生的蛋，按它们当时的规则判断。存档里已经定下结果的蛋，直接显示那个结果。
- 版本检查通过后，按钮和面板挂载在游戏已有的 `#app` 内，不直接添加到 `body` 或 `html` 下（自 v1.3.4 起）。游戏容器尚未就绪时会等待，挂载后即停止监听。
- 游戏可能记录扩展或用户脚本。此集成方式不保证脚本不会被记录，也不会修改遥测、清除既有记录或更改存档数据。

## 许可证

[MIT](LICENSE) © 2026 [SeaL773](https://github.com/SeaL773)

---

<div align="center">
<sub>作者 <a href="https://github.com/SeaL773">SeaL773</a>。与 Poke'Catch、任天堂、Game Freak 及 The Pokémon Company 无关。</sub>
</div>
