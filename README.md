<div align="center">

<img src="build/icon.png" width="112" alt="大肥鱼的头像">

# 蓝色大肥鱼桌宠 V2.0.5

**DeepSeek-Pet V2.0.5**

「这道题我想明白了。你刚才放在这里的那颗 token……也被我想明白了。」

<img src="design/walk-preview.webp" width="420" alt="大肥鱼先转身，向右走三步，收脚站稳，再向左走回来">

[下载免安装版](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/DeepSeek-Pet-V2.0.5.exe) · [安装版](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/DeepSeek-Pet-V2.0.5-Setup.exe) · [Codex 外观包](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/DeepSeek-Pet-V2.0.5.zip) · [发行说明](https://github.com/YunYueSama/codex-deepseek-pet/releases/tag/V2.0.5)

Windows 10 / 11 x64 · 离线互动 · 自定义模型聊天 · 窗口边缘落脚

</div>

## 她叫大肥鱼

叫她“大肥鱼”，她多半要辩解两句。你再问她吃不吃饭，答案就很干脆了。

她会在窗口边上溜达，等你忙完。偶尔她也会自己找点事做，比如翻翻小词典，偷偷哼一段歌，或者趁你盯着测试结果时，尝一口蓝色的 token。

**想逮她个正着？** 双击她，打开「玩一会儿 → 她的小表情」，选「偷偷哼歌」。趁她闭着眼睛，轻轻点一下桌面上的她。

<p align="center">
  <img src="design/actions-preview.webp" width="600" alt="上排依次为哼歌、吃 token、跳舞，下排依次为查词典、起跳和蜷睡后醒来">
  <br>
  <sub>偷偷哼歌 · 补充口粮 · 即兴跳舞<br>翻词典 · 庆祝一下 · 打盹又醒来</sub>
</p>

### V2.0.5 里，她学会了好好走路

- **一步走多远，脚下就迈多远。** 换了一组 16 张小步走原画。她先转身，再迈步。走到窗口边缘，能站稳才会出发。
- **左脚停，还是右脚停？** 她记得最后落下的是哪只脚。走到一半被你叫住，会先收步再回应。正在往下坐时被叫醒，也会从当时的姿势起身。
- **认得出是同一条鱼。** 挥手、哼歌、跳舞、摆尾和跳跃补了新画面。不同动作按同一张站姿校准发色、明暗和身高，弯腰、屈膝和收腿保留各自的姿势。

页首动图按桌面行走的实际节奏播放，包含往返位移。桌面以 60 FPS 为绘制目标，展示图约每秒采样 30 次。她用的是二维整身原画，动作之间会平移、转动，表情和手脚按画好的姿势切换。

## 把她带回桌面

第一次见面推荐 [免安装版](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/DeepSeek-Pet-V2.0.5.exe)，双击就能跑。想要开始菜单和桌面快捷方式，可以选 [安装版](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/DeepSeek-Pet-V2.0.5-Setup.exe)。两种都自带运行环境，摸摸、喂食、专注和小游戏都可以离线玩。

从旧版升级前，先在托盘菜单中退出旧版。新版本沿用原来的本机设置。Windows 包未使用商业代码签名证书，可以用发行页的 [SHA256SUMS.txt](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/SHA256SUMS.txt) 核对下载文件。

| 想做什么 | 怎么做 |
| --- | --- |
| 摸摸她 | 单击角色，或在角色获得焦点后按空格 |
| 聊天、喂食、看表情 | 双击角色，或单击系统托盘里的鲸鱼图标 |
| 让她站到窗口上 | 拖到窗口上方再松手。她落在可见顶边后会跟着窗口移动 |
| 递一颗 token | 右键「喂一口 token」，或在角色获得焦点后按 F |
| 玩一局接口粮 | 打开「玩一会儿」，在 30 秒内点中尽可能多的蓝色 token |
| 一起专注 | 在「陪伴」页选分钟数，或右键开始 25 分钟专注 |
| 让她安静一会儿 | 选「安静待着」，或在设置里关闭「自由散步」、开启「减少动画」 |
| 临时让鼠标穿过去 | 按 Ctrl + Alt + P，再按一次恢复 |
| 调整大小 | 打开「习惯与设置」，滑动「桌宠大小」，范围为 0–100% |

<details>
<summary>她不见了，或者突然点不到了？</summary>

- 如果大小调到了 0%，单击托盘图标，把滑块往右拖。
- 如果换显示器后找不到她，右键托盘图标，选「回到屏幕内」。手动隐藏过她时，先点「显示大肥鱼」。
- 如果点她没反应，检查托盘菜单里的「鼠标穿透」。全屏、专注和安静模式也会减少主动互动。
- 如果她从窗口上掉下来了，看看窗口顶边是否被挡住、最小化或关闭。可以在设置里关闭窗口落脚，让她留在屏幕底部。

</details>

## 聊点什么

在「习惯与设置 → 聊天伙伴」填好服务地址、模型名称和访问密钥，保存后打开「聊聊天」。她支持兼容 OpenAI Chat Completions 的服务，回复会逐段显示。点「停止」会保留已经收到的文字。

| 想接入的服务 | 服务地址示例 | 模型和密钥 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | 填写账户可用的模型名和自己的 API 密钥 |
| 本机模型服务 | `http://127.0.0.1:1234/v1` | 按实际端口和已加载的模型填写，无认证时密钥可留空 |

可以把偏好写进「我们的约定」，比如“叫我阿月，改代码时先告诉我出错的位置”。约定会随对话发给你选择的模型。

**喂她的 token 和小游戏口粮都不会扣费。** 聊天、发送图片和整理相处笔记会调用你配置的模型服务，费用按服务商规则计算。

<details>
<summary>她看得到什么，会记住什么？</summary>

- 应用类别、离开状态和可见窗口的位置在本机判断。可以分别关闭应用感知和窗口落脚。
- 分享窗口画面默认关闭。启用后先看预览，再决定是否发送。自动预览也需要你点击发送，模型才会收到画面。
- 密钥由系统加密保存在本机。更换服务域名后，旧密钥会移除。
- 聊天记录默认退出清空。开启记录后，可在本机保留最近 20 条消息。另行开启「相处笔记」后，每十轮会请所选模型根据近期对话整理偏好。「清空对话」会同时清除笔记。

</details>

## 带她一起写代码

**想在 Codex 里见到她**，下载 [宠物外观包](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.5/DeepSeek-Pet-V2.0.5.zip)，或在独立桌宠设置里点击「导出 Codex 宠物包」。解压后保留 `pet.json` 和两张 WebP 图集，按宿主版本支持的方式加载。外观包的动作和播放节奏由宿主决定。

**想让桌面上的她回应任务进度**，先运行 Windows 桌宠，再把仓库里的 [MCP 接入程序](packages/host-mcp/stdio.cjs) 接到你的编辑器或 Agent。宿主发来工具调用，她会翻词典。测试还在跑，她会等结果。任务失败，她会重新核对。

<details>
<summary>已经有 Node.js 和支持 stdio 的 MCP 客户端？展开看配置</summary>

将示例路径改成你下载的仓库位置。合并到客户端现有的 MCP 配置中，保留其他服务。

```json
{
  "mcpServers": {
    "deepseek-pet": {
      "command": "node",
      "args": ["D:/Projects/codex-deepseek-pet/packages/host-mcp/stdio.cjs"]
    }
  }
}
```

客户端可以通过 `pet_notify_state` 报告 `thinking`、`tool_call`、`test_running`、`succeeded` 或 `failed`，也可以通过 `pet_say` 传一句短消息。专注、安静、离开或打开面板时，桌宠会忽略这些任务通知。安装外观包不会自动连接这些事件。

</details>

## 她的样子和来历

蓝紫长发、蓝眼睛、深蓝白金女仆裙、围裙上的小鲸鱼，还有一条常常比她先暴露心情的尾巴。

<img src="design/character-sheet.png" width="1000" alt="大肥鱼的角色标准图及站姿、步态、进食和哼歌画面">

灵感来自社区图片「你这吃白饭的蓝色大肥鱼」。这是围绕 DeepSeek 鲸鱼娘创作的社区桌宠，与 DeepSeek 官方无隶属关系。

<details>
<summary>看看最初的灵感图</summary>

<img src="assets/你这吃白饭的蓝色大肥鱼.png" width="560" alt="社区灵感图">

</details>

[角色标准图](design/character-standard.png) · [原画与制作说明](design/生成说明.md) · [社区参考与素材权利](ASSET_LICENSE.md)

## 一起养这条鱼

想给她加个小动作，或者抓到了滑步、穿窗、变形的瞬间？欢迎到 [Issues](https://github.com/YunYueSama/codex-deepseek-pet/issues) 分享。附上桌宠版本、Windows 显示缩放、桌宠大小和当时的操作，一段短录屏尤其有帮助。

<details>
<summary>从源码运行和检查动作</summary>

在 Windows 上安装 Node.js 22，打开仓库目录，执行以下命令。仓库已附可直接运行的图集。

```powershell
npm.cmd ci
npm.cmd start
```

退出桌宠后，运行 `npm.cmd test` 检查动作逻辑和素材。用 `node scripts/walk-qa.cjs` 验证实际窗口的左右走动、收步和中断，用 `node scripts/flow-qa.cjs` 检查画面和点击轮廓。

</details>

本项目有权授权的代码、原画、动画和文档允许使用、修改、分享及商用。**请注明作者和仓库地址**，分发时保留 [完整许可](LICENSE)，修改后注明改动。社区参考图、字体和其他第三方材料适用各自的授权，详见 [素材说明](ASSET_LICENSE.md)。

```text
作者：YunYueSama
仓库：https://github.com/YunYueSama/codex-deepseek-pet
```
