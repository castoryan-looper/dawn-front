# Dawn Front 0.27.0 · CrazyGames 桌面版检查记录

提交候选文件为 `Dawn-Front-CrazyGames.zip`，入口是根目录的 `index.html`。这是静态托管的单人版本，包含 24 个阵营、全部地图、单机任务和遭遇战。浏览器从同一目录加载模型、贴图和配音。完整离线及局域网版继续使用 `play.html` 和 `start-lan.cmd`。这份记录只覆盖提交前检查，未向平台提交或勾选声明。

## 提交页六项

| 要求 | 结论 | 证据和限制 |
| --- | --- | --- |
| 桌面 Chrome 在 20 秒内进入游戏且无错误 | 本机通过 | Chrome 158.0.8127.108，全新配置、无缓存、本机 HTTP、1366 × 768 嵌入页。一次完整运行从开始导航到主菜单可用 0.87 秒，到按 D 后电厂可建 10.03 秒。未发现页面异常、控制台错误和请求错误。需在平台预览中复测 CDN 和目标设备。 |
| 适配移动端或标记桌面专用 | 桌面专用 | [主菜单](desktop-023.jpg)标明 Desktop only。支持键鼠。检查了 821 × 462、907 × 510、1077 × 606、1216 × 684 和 1366 × 768 菜单。实际提交时仍需把设备范围设为 Desktop only。 |
| 默认英文 | 通过 | 无偏好时使用 English，菜单可选七种语言。已保存的语言和静音设置不会被覆盖。 |
| 第一分钟能理解目标 | 已实现，需观察真人体验 | Quick Play 直接进入第一关。右侧显示保护总部及交付 1,500 矿石的目标。左上角显示[当前动作](training-023.jpg)，对应按钮高亮，提示可关闭。 |
| 另一名玩家从头玩到结束 | 待完成 | [自动化完整首关](training-finish-023.jpg)覆盖展开、建造、部署、采矿和胜利结算。尚未获得独立玩家的通关反馈。 |
| 原创和全部权利 | 已检查项目记录，待权利人确认 | 有自编玩法、界面、配乐与模型代码。公开源码仓库、署名文件和合成脚本可以追溯部分来源。提交人仍需确认全部贡献、外部素材、生成内容及发行权限。 |

## 包体与音频

按 [CrazyGames 技术要求](https://docs.crazygames.com/requirements/technical/)，未接入 SDK 时按文件总大小检查 50 MB 限制。此版本面向 Basic Launch，未接 SDK 或广告。压缩包共 46 个文件，解包后合计 47,130,919 字节。完整离线单文件约 81 MB，不作为此次提交包。适配依据还包括[设备及英文界面要求](https://docs.crazygames.com/requirements/gameplay/)和[新玩家引导建议](https://docs.crazygames.com/requirements/quality/)。

配乐初始音量 60%。可在 Settings → Music 调整，设为 0 即可静音。主菜单不单列开关。[Chrome 自动播放规则](https://developer.chrome.com/blog/autoplay)可能要求先点击或按键才允许 Web Audio 播放。切至其他标签页时配乐淡出。

## 素材来源复核

- 游戏代码采用 [MIT](LICENSE)。构建时把游戏、Three.js、图标、旗帜和字体的许可文本写入入口 HTML 的 `licenses` 节点。清单见 [NOTICE](NOTICE)、[图标许可](ui/icons/LICENSE)、[旗帜许可](ui/flags/LICENSE)、[得意黑](ui/fonts/OFL-Smiley-Sans.txt)和 [Black Ops One](ui/fonts/OFL-BlackOpsOne.txt)。
- 配乐可从[编曲脚本](audio/score.py)重建。枪声切片在 NOTICE 登记为 kurt 的 [Gunshots](https://opengameart.org/content/gunshots)，标注 CC0。本轮未能直接打开原下载页，建议归档原始许可截图或下载记录。
- 街道与水系取自 [OpenFreeMap](https://openfreemap.org/) 提供的 OpenStreetMap 矢量数据。参阅[衍生数据、署名与许可](maps/CITIES.md)。地形和纹理分别列有 [Mapzen 署名要求](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)、[ESA WorldCover 数据条款](https://esa-worldcover.org/en/data-access)和 [Poly Haven 许可](https://polyhaven.com/license)。主菜单插画和基础地表为生成素材，需要保留生成来源和使用条款。
- [语音制作说明](audio/README.md)记录中文 [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 和其他语言 [Supertonic 3](https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE) 的来源。包内包含生成的语音，未打包模型。模型许可与输出使用条件应分开复核。提交人还需审查装备标识、图案和所有第三方贡献的使用依据。

## 复测

在仓库安装 Node.js 依赖和 Python 3。安装桌面 Chrome 后，从仓库根目录运行以下命令。打包程序把静态目录写入 `dist/portal`，只将本次构建产物打入上级目录的 ZIP 并校验内容。

```powershell
npm.cmd ci
npm.cmd run build:portal
$env:DAWN_PLAYTHROUGH = "1"
npm.cmd run test:portal
```

测试使用真实界面操作首关。省略 DAWN_PLAYTHROUGH 可只跑到第一辆矿车和设置检查。独立试玩时建议找一名没有看过开发过程的玩家，在无讲解的情况下完成第一关，记录首次操作时间、首个卡点、最终结果和设备信息。
