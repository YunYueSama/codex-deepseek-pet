<div align="center">

<img src="build/icon.png" width="96" alt="大肥鱼的头像">

# 蓝色大肥鱼桌宠 · DeepSeek-Pet

[下载免安装版](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.6/DeepSeek-Pet-V2.0.6.exe) · [安装版](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.6/DeepSeek-Pet-V2.0.6-Setup.exe) · [Codex 外观包](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.6/DeepSeek-Pet-V2.0.6.zip)

Windows 10 / 11 x64　·　[正式版 V2.0.6](https://github.com/YunYueSama/codex-deepseek-pet/releases/tag/V2.0.6)

</div>

起因是那张「你这吃白饭的蓝色大肥鱼」。看着看着就想，要是把她放在电脑上，她一天能干点什么？

目前观察下来，她挺忙的。你看代码，她翻词典。你听歌，她跟着哼两句。你把窗口挪开，她还得给自己找个地方落脚。

<p align="center">
  <img src="design/walk-preview.webp" width="420" alt="大肥鱼转身，向右走三步，收脚后向左走回来">
</p>

## 试试看，趁她哼歌的时候点她一下

双击大肥鱼，在控制台的「桌面」页点「哼歌」。等她闭上眼睛，再单击桌面上的她。

她会放下手，头顶冒出一句「咳……刚才哼到哪儿了？」

<p align="center">
  <img src="design/actions-preview.webp" width="600" alt="上排为伸懒腰、得意、哼歌，下排为整理裙摆、鼓脸、星星眼">
  <br>
  <sub>伸懒腰　·　得意　·　哼歌<br>整理裙摆　·　鼓脸　·　星星眼</sub>
</p>

看她走路时，可以盯着踩在窗沿上的那只鞋。另一只脚从后面绕过来，鞋跟落地，它才慢慢踮起来。她一秒走两步。要是半路摸了摸她的头，她会就近收脚，转过身来。

另外补了几组平时看得见的小动作。比如她伸完懒腰，手会先落到两边，再慢慢睁眼。整理裙摆时，她会低头看一眼，提起裙边，轻轻欠身。想逐张看，可以翻翻[原画和制作记录](design/生成说明.md)。

## 桌面上怎么玩

第一次用，下载免安装版，双击 EXE 就行。想在开始菜单里找到她，可以装带 `Setup` 的版本。看到「已经存在一个安装到当前用户的安装」，说明这台电脑上已经装过了。升级前先从系统托盘退出旧版，设置会沿用。

<img src="design/menu.png" align="right" width="190" alt="右键菜单，可直接聊天、喂点心、开关散步或开始专注">

**单击摸头，双击打开控制台。** 右键菜单里可以喂点心、让她安静一会儿，或者开个 25 分钟的专注计时。要改时间，到控制台里填分钟数。

**把她拖到一个窗口的上方再松手。** 她会落在露出来的窗沿上。慢慢挪动窗口试试，再把窗口最小化，看看她会掉到哪儿。

**想看看她还会什么？** 「动作与游戏」里有 24 个可以点的动作。旁边还有一局 30 秒的「接星星」，用鼠标点星星，或聚焦后按回车。

**有点挡手？** 按 `Ctrl + Alt + P` 开启鼠标穿透，再按一次恢复。在「设置」里还能关掉自动散步，或把她缩小。大小调到 0% 就会隐藏，单击托盘图标可以调回来。

<br clear="right">

<p align="center">
  <img src="design/console.png" width="820" alt="控制台桌面页，左边是大肥鱼和饱腹度，右边是专注计时，下方是六个常用动作">
</p>

<details>
<summary>找不到她了？</summary>

右键系统托盘里的头像。如果菜单里有「显示桌宠」，先点它。换过显示器的话，选「回到屏幕内」。还看不见，打开控制台看看「设置 → 桌宠大小」。如果只是点不到她，关掉「鼠标穿透」。

专注、全屏或开着控制台时，她会少做些自己的事。想看她溜达，先关掉控制台，确认「自动散步」已打开。

</details>

## 想聊两句

上面的互动都能离线玩。要聊天，打开「设置 → 聊天服务」，填好地址、模型名称和密钥，点「保存设置」。支持兼容 OpenAI Chat Completions 的服务。

| 服务 | 地址示例 | 要填什么 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | 账户可用的模型名和自己的 API 密钥 |
| 本机模型 | `http://127.0.0.1:1234/v1` | 按实际端口和已加载的模型填写，无需认证时密钥可留空 |

想让她叫你小林，或者看代码时先说哪一行出了问题，写在「聊天偏好」里就行。聊天时按回车发送，`Shift + 回车` 换行。点「停止」可以留下已经收到的半段回复。

<details>
<summary>她看得到什么？聊天记录放在哪里？</summary>

- 应用类别、离开状态和窗口位置在本机判断，可以在「设置」里分别关闭。窗口落脚不需要截图。
- 分享截图默认关闭。开启后可以先预览、移除，点「发送」后所选服务才会收到图片。自动预览也需要手动发送。
- 密钥由系统加密保存在本机。更换服务来源后，旧密钥会移除。
- 默认退出时清空聊天记录。开启保留记录后，本机会保存最近 20 条消息。还可以选择每十轮请模型整理一次偏好。「清空对话」会一并删除整理出的笔记。
- 手写的聊天偏好会随对话发给所选服务，在设置里清空后保存即可删除。聊天、图片和整理笔记可能产生费用，按所选服务计费。

</details>

## 放进 Codex

只想换个外观，下载 [Codex 外观包](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.6/DeepSeek-Pet-V2.0.6.zip)，也可以在桌宠的「设置」里点「导出 Codex 宠物包」。保留 `pet.json` 和两张 WebP 图集，按当前宿主支持的方式加载。外观包能播哪些动作、播多快，由宿主决定。

<details>
<summary>想让她在测试跑完时抬头看看你？</summary>

运行 Windows 桌宠，再把 [MCP 接入程序](packages/host-mcp/stdio.cjs) 加到支持 stdio 的客户端。下面的路径换成你的仓库位置，和已有的配置合并。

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

客户端调用 `pet_notify_state`，传入 `thinking`、`tool_call`、`test_running`、`succeeded` 或 `failed`，桌宠就能跟着做动作。`pet_say` 可以传一句短消息。安装外观包不会自动连接这些事件。专注、安静、离开或打开控制台时，她会忽略任务通知。

</details>

## 画她的时候

<img src="design/character-sheet.png" width="1000" alt="大肥鱼的三视图、表情和实际使用的待机、步行、吃点心、哼歌画面">

[最初的社区图片](assets/你这吃白饭的蓝色大肥鱼.png) · [角色标准图](design/character-standard.png) · [整身原画](design/sources/work-v4/) · [素材与署名](ASSET_LICENSE.md)

这是围绕 DeepSeek 鲸鱼娘做的社区桌宠，与 DeepSeek 官方无隶属关系。你最想看到她在等编译、看视频或者犯困时做什么？欢迎来 [Issues](https://github.com/YunYueSama/codex-deepseek-pet/issues) 留个点子。要是碰到滑步、穿窗或画面抖动，带上版本、Windows 显示缩放、桌宠大小和一小段录屏，会特别有用。

## 从源码运行

在 Windows 上装好 Node.js 22 或更高版本，先从托盘退出正在运行的桌宠。在仓库目录执行下面两行，已有图集可以直接用。

```powershell
npm.cmd ci
npm.cmd start
```

改过动作后，用 `npm.cmd test` 检查逻辑和素材，`node scripts/walk-qa.cjs` 检查实际走动、收步和中断，`node scripts/flow-qa.cjs` 检查画面和点击轮廓。

正式版 Windows 包未使用商业代码签名证书，下载后可以对照 [SHA256SUMS.txt](https://github.com/YunYueSama/codex-deepseek-pet/releases/download/V2.0.6/SHA256SUMS.txt) 核对文件。

## 署名

本项目有权授权的代码、原画、动画和文档允许使用、修改、分享及商用。请注明作者和仓库地址，分发时保留[完整许可](LICENSE)，修改后注明改动。社区参考图、字体和其他第三方材料适用各自的授权，详见[素材说明](ASSET_LICENSE.md)。

```text
作者：YunYueSama
仓库：https://github.com/YunYueSama/codex-deepseek-pet
```
